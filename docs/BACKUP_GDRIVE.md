# Backup Automático no Google Drive via Docker (Meu Espaço)

O agendamento de backups off-site roda como um container sidecar dedicado (`meu-espaco-backup`) definido no próprio [docker-compose.yml](../docker-compose.yml), **sem acoplamento ao `systemd` ou cron do sistema operacional hospedeiro**.

## Arquitetura

- **Container:** `meu-espaco-backup` ([Dockerfile.backup](../Dockerfile.backup), baseado em `node:24-alpine` + binário oficial do `rclone`).
- **Volumes compartilhados:**
  - `./data:/app/data` — acessa o SQLite local no mesmo bind-mount.
  - `./data/rclone:/config/rclone` — guarda apenas o `rclone.conf` (ignorado no `.gitignore`).
- **Rotina executada por [scripts/backup-gdrive.sh](../scripts/backup-gdrive.sh):**
  1. Abre o banco com `PRAGMA busy_timeout = 10000` e gera um snapshot atômico via **`VACUUM INTO`** (zero downtime, 100% seguro com WAL).
  2. Valida o snapshot com **`PRAGMA integrity_check`**.
  3. Compacta em `.db.gz` (`gzip -9`).
  4. Envia para o Google Drive:
     - `Backups/meu-espaco/diarios/` — retenção automática dos últimos **30 dias**.
     - `Backups/meu-espaco/mensais/` — preserva **1 cópia fixa por mês** (`meu-espaco-AAAA-MM.db.gz`).
- **Agendamento:** configurado pela variável `BACKUP_CRON` (padrão: `0 22 * * *` — todo dia às **22:00** no fuso `America/Sao_Paulo`).

---

## Configuração inicial (em um novo servidor)

1. Gere o `rclone.conf` com o remote `gdrive` (usando `scope=drive.file` para limitar acesso somente aos arquivos criados pelo backup):
   ```bash
   # Se estiver acessando o servidor por SSH remoto:
   ssh -L 53682:127.0.0.1:53682 usuario@servidor

   # Dentro do servidor:
   rclone config create gdrive drive scope=drive.file
   mkdir -p ./data/rclone
   cp ~/.config/rclone/rclone.conf ./data/rclone/rclone.conf
   chmod 600 ./data/rclone/rclone.conf
   ```
2. Suba a stack inteira com Docker Compose:
   ```bash
   docker compose up -d --build
   ```

---

## Comandos úteis do dia a dia

```bash
# Ver status dos containers (app + agendador de backup)
docker compose ps

# Ver logs do agendador e dos backups executados
docker compose logs -f meu-espaco-backup

# Disparar um backup manual imediato
docker compose exec meu-espaco-backup /app/scripts/backup-gdrive.sh

# Listar arquivos já salvos no Google Drive
docker compose exec meu-espaco-backup rclone lsl gdrive:Backups/meu-espaco
```

### Variáveis de ambiente opcionais (`.env`)
| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `BACKUP_CRON` | `0 22 * * *` | Expressão cron do agendamento (fuso `TZ`) |
| `BACKUP_ON_START` | `false` | Se `true`, executa um backup assim que o container subir |
| `RETENTION_DAYS` | `30` | Quantos dias manter na pasta `diarios/` |
| `RCLONE_REMOTE` | `gdrive` | Nome do remote no `rclone.conf` |
| `RCLONE_DEST_DIR` | `Backups/meu-espaco` | Pasta de destino no Google Drive |
| `RCLONE_CONFIG_DIR` | `./data/rclone` | Diretório onde está o `rclone.conf` |

---

## Como restaurar um backup (em caso de perda do disco/PC)

1. Baixe o último arquivo `.db.gz` de `Backups/meu-espaco/diarios/` (ou `mensais/`) no Google Drive.
2. Pare os containers:
   ```bash
   docker compose down
   ```
3. Substitua o banco e limpe arquivos WAL antigos:
   ```bash
   rm -f data/meu-espaco.db-wal data/meu-espaco.db-shm
   gunzip -c meu-espaco-AAAA-MM-DD_HH-MM-SS.db.gz > data/meu-espaco.db
   ```
4. Suba tudo novamente:
   ```bash
   docker compose up -d
   ```
