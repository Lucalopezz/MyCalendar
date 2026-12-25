#!/usr/bin/env bash
# Backup automático e consistente do SQLite do Meu Espaço para o Google Drive via rclone.
# Funciona tanto dentro do container sidecar `meu-espaco-backup` quanto diretamente no host.
# Gera snapshot atômico (`VACUUM INTO`), valida `PRAGMA integrity_check`, compacta em `.db.gz`,
# envia para `diarios/` (retenção de 30 dias) e preserva 1 cópia fixa por mês em `mensais/`.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${PROJECT_DIR:-$(cd "${SCRIPT_DIR}/.." && pwd)}"
DATA_DIR="${DATA_DIR:-${PROJECT_DIR}/data}"
DB_PATH="${DB_PATH:-${DATA_DIR}/meu-espaco.db}"
BACKUP_TMP_DIR="${DATA_DIR}/backups"
CONTAINER_NAME="${CONTAINER_NAME:-meu-espaco}"
RCLONE_BIN="${RCLONE_BIN:-$(command -v rclone || echo "${HOME}/.local/bin/rclone")}"
RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive}"
RCLONE_DEST_DIR="${RCLONE_DEST_DIR:-Backups/meu-espaco}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
SKIP_UPLOAD="${SKIP_UPLOAD:-0}"

if [[ "${1:-}" == "--local-only" ]]; then
  SKIP_UPLOAD=1
fi

if [[ "${SKIP_UPLOAD}" != "1" ]]; then
  if [[ -z "${RCLONE_BIN}" || ! -x "${RCLONE_BIN}" ]]; then
    echo "[backup] ERRO: rclone não encontrado." >&2
    exit 1
  fi
  if ! "${RCLONE_BIN}" listremotes | grep -qx "${RCLONE_REMOTE}:"; then
    echo "[backup] ERRO: remote '${RCLONE_REMOTE}:' não configurado no rclone (${RCLONE_CONFIG:-padrão})." >&2
    exit 1
  fi
fi

if [[ ! -f "${DB_PATH}" ]]; then
  echo "[backup] ERRO: banco SQLite não encontrado em '${DB_PATH}'." >&2
  exit 1
fi

STAMP="$(date '+%Y-%m-%d_%H-%M-%S')"
MONTH_STAMP="$(date '+%Y-%m')"
TMP_DIR="$(mktemp -d)"
TMP_SNAPSHOT_DB="${BACKUP_TMP_DIR}/.offsite-snapshot-${STAMP}.db"
ARCHIVE_NAME="meu-espaco-${STAMP}.db.gz"
ARCHIVE_PATH="${TMP_DIR}/${ARCHIVE_NAME}"

cleanup() {
  rm -rf "${TMP_DIR}"
  rm -f "${TMP_SNAPSHOT_DB}" 2>/dev/null || true
}
trap cleanup EXIT

echo "[backup] Iniciando snapshot consistente (${STAMP})..."

# 1. Gera snapshot atômico via VACUUM INTO com busy_timeout e valida integridade
mkdir -p "${BACKUP_TMP_DIR}"
if [[ -f "/.dockerenv" ]] || [[ -w "${DB_PATH}" ]]; then
  node -e "
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(process.argv[1]);
    db.exec('PRAGMA busy_timeout = 10000');
    db.exec(\"VACUUM INTO '\" + process.argv[2].replace(/'/g, \"''\") + \"'\");
    db.close();
    const checkDb = new DatabaseSync(process.argv[2], { readOnly: true });
    const row = checkDb.prepare('PRAGMA integrity_check').get();
    checkDb.close();
    if (!row || row.integrity_check !== 'ok') {
      throw new Error('Falha na verificação de integridade: ' + JSON.stringify(row));
    }
  " "${DB_PATH}" "${TMP_SNAPSHOT_DB}"
elif command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
  CONTAINER_TMP="/app/data/backups/.offsite-snapshot-${STAMP}.db"
  docker exec "${CONTAINER_NAME}" node -e "
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync('/app/data/meu-espaco.db');
    db.exec('PRAGMA busy_timeout = 10000');
    db.exec(\"VACUUM INTO '${CONTAINER_TMP}'\");
    db.close();
    const checkDb = new DatabaseSync('${CONTAINER_TMP}', { readOnly: true });
    const row = checkDb.prepare('PRAGMA integrity_check').get();
    checkDb.close();
    if (!row || row.integrity_check !== 'ok') {
      throw new Error('Falha na verificação de integridade: ' + JSON.stringify(row));
    }
  "
else
  echo "[backup] ERRO: sem permissão de leitura/escrita em '${DB_PATH}' e container '${CONTAINER_NAME}' indisponível." >&2
  exit 1
fi

if [[ ! -s "${TMP_SNAPSHOT_DB}" ]]; then
  echo "[backup] ERRO: snapshot SQLite não foi gerado ou está vazio." >&2
  exit 1
fi

# 2. Compacta com gzip -9
gzip -9 -c "${TMP_SNAPSHOT_DB}" > "${ARCHIVE_PATH}"
SIZE_HUMAN="$(du -h "${ARCHIVE_PATH}" | cut -f1)"
echo "[backup] Snapshot validado (PRAGMA integrity_check = ok) e compactado: ${ARCHIVE_NAME} (${SIZE_HUMAN})"

if [[ "${SKIP_UPLOAD}" == "1" ]]; then
  echo "[backup] Modo --local-only ativo: envio ao Google Drive ignorado com sucesso."
  exit 0
fi

# 3. Envia para a pasta de backups diários no Google Drive
DAILY_REMOTE="${RCLONE_REMOTE}:${RCLONE_DEST_DIR}/diarios"
MONTHLY_REMOTE="${RCLONE_REMOTE}:${RCLONE_DEST_DIR}/mensais"

echo "[backup] Enviando para ${DAILY_REMOTE}/${ARCHIVE_NAME}..."
"${RCLONE_BIN}" copyto "${ARCHIVE_PATH}" "${DAILY_REMOTE}/${ARCHIVE_NAME}"

# 4. Garante 1 snapshot mensal preservado por mês (YYYY-MM)
MONTHLY_FILE="meu-espaco-${MONTH_STAMP}.db.gz"
if ! "${RCLONE_BIN}" lsf "${MONTHLY_REMOTE}" 2>/dev/null | grep -qx "${MONTHLY_FILE}"; then
  echo "[backup] Salvando cópia mensal em ${MONTHLY_REMOTE}/${MONTHLY_FILE}..."
  "${RCLONE_BIN}" copyto "${ARCHIVE_PATH}" "${MONTHLY_REMOTE}/${MONTHLY_FILE}"
fi

# 5. Rotação: remove backups diários mais antigos que RETENTION_DAYS
echo "[backup] Aplicando retenção de ${RETENTION_DAYS} dias em ${DAILY_REMOTE}..."
"${RCLONE_BIN}" delete "${DAILY_REMOTE}" --min-age "${RETENTION_DAYS}d"

echo "[backup] Concluído com sucesso em $(date '+%Y-%m-%d %H:%M:%S')."
