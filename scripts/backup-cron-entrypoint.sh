#!/usr/bin/env bash
# Entrypoint do container sidecar `meu-espaco-backup`.
# Configura o cron do BusyBox com o agendamento `BACKUP_CRON` e direciona a saída para `docker logs`.

set -euo pipefail

BACKUP_CRON="${BACKUP_CRON:-0 22 * * *}"
BACKUP_ON_START="${BACKUP_ON_START:-false}"
RCLONE_CONFIG="${RCLONE_CONFIG:-/config/rclone/rclone.conf}"

echo "[backup-scheduler] Iniciando agendador Docker (TZ=${TZ:-America/Sao_Paulo}, cron='${BACKUP_CRON}')."

if [[ ! -f "${RCLONE_CONFIG}" ]]; then
  echo "[backup-scheduler] AVISO: arquivo '${RCLONE_CONFIG}' ainda não encontrado."
  echo "[backup-scheduler] Coloque seu rclone.conf em ./data/rclone/rclone.conf para ativar o envio ao Google Drive."
fi

if [[ "${BACKUP_ON_START}" == "true" && -f "${RCLONE_CONFIG}" ]]; then
  echo "[backup-scheduler] BACKUP_ON_START=true — executando backup inicial..."
  /app/scripts/backup-gdrive.sh || echo "[backup-scheduler] Aviso: backup inicial falhou; o cron seguirá ativo."
fi

printf '%s /app/scripts/backup-gdrive.sh >> /proc/1/fd/1 2>&1\n' "${BACKUP_CRON}" > /etc/crontabs/root
echo "[backup-scheduler] Crontab ativo: $(cat /etc/crontabs/root)"

exec crond -f -l 2
