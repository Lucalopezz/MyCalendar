# Meu Espaço

Hub pessoal self-hosted para home lab (via Docker Compose) que integra **Calendário & Rotinas + Treinos + Dieta (Tabela TACO & TBCA) + Perfil & Peso + API somente-leitura para IA + Backup automático no Google Drive** em um único aplicativo web responsivo (desktop e celular), offline-first e sincronizado em tempo real (SSE).

---

## Módulos

### 1. Calendário & Rotinas
- **Templates de dia:** crie cenários recorrentes (*Dia de Treino*, *Dia de Cardio*, *Dia de Estudo*, *Dia de Descanso*, *Fim de Semana*) com horários, categorias e vínculo de dieta padrão.
- **Comparar:** coloque vários templates lado a lado no mesmo eixo de horário, com barra proporcional por categoria e cálculo preciso de horas ocupadas vs. tempo livre.
- **Semana (Seg–Dom):** arraste templates diretamente sobre qualquer dia da semana (ou clique na barra superior para aplicar em **Hoje**), com badges do treino e da dieta vinculados.
- **Edição direta:** drag & drop de blocos (vertical e entre colunas), `Alt` + arrastar para duplicar, redimensionamento pelas bordas, **Banco de Tarefas** arrastável, blocos opcionais tracejados, `Ctrl+Z`, **Resumo & Matriz** com cópia em Markdown e **PDF / Imprimir** em A4 paisagem.
- **Visão Unificada do Dia:** abra o painel integrado de qualquer dia da semana com grade de horários, sessão de treino e refeições/macros da dieta (com overrides rápidos por dia).

### 2. Treinos (Planejamento, Camadas de Volume e Comparação)
- **Catálogo offline:** catálogo completo de exercícios sem dependência de imagens externas, com busca, filtros por grupamento e edição livre.
- **16 grupamentos musculares:** Peito, Dorsais, Upper Back / Trapézio, Deltóides (Ant/Lat/Post), Bíceps, Tríceps, Antebraço, Quadríceps, Posterior, Glúteos, Adutores, Panturrilha, Abdômen e Lombar — com **faixas-alvo semanais editáveis**.
- **Planos, marcação Vigente e comparador seletivo:** monte, duplique e selecione divisões específicas para comparar (*Upper / Lower*, *PPL + Upper*, *Full Body*, *ABC*), marcando qual divisão está **Vigente** e sincronizando direto com o Calendário.
- **Camadas de escalabilidade de volume:** escale séries ou adicione exercícios em camadas (`Camada 1 — Base`, `Camada 2`, ...) dentro do mesmo plano, acompanhando os deltas por músculo sem duplicar a rotina.
- **Volume semanal inteligente:** primário = `1.0×` série e secundário = `0.5×` série por padrão (editável por exercício), com alternância instantânea entre **Total Fracionado (1.0 + 0.5)** e **Só Direto (1.0)**.

### 3. Dieta & Nutrição (Tabela TACO + TBCA + Substituições + Timeline)
- **Tabela TACO (4ª Edição — UNICAMP) 100% offline:** **597 alimentos oficiais** no SQLite com busca instantânea **FTS5 sem acento** (ex.: buscar `feijao carioca` encontra *Feijão, carioca, cozido*).
- **Fontes complementares citadas:** suporte a alimentos complementares (ex.: **TBCA USP/FCF** ou rótulo do fabricante) e **Receitas / Marmitas compostas**.
- **Dieta Vigente, refeições equivalentes e timeline:** marque a dieta **Vigente**, cadastre opções substitutivas/equivalentes na mesma refeição (sem somar duplicado nos totais diários) e registre progressões/aportes em uma **Timeline** com restauração de etapas anteriores.
- **Conversão automática de alimentos:** aba dedicada para calcular substituições equivalentes de carboidratos, proteínas, frutas, laticínios e gorduras em tempo real.

### 4. Perfil Corporal (Mifflin-St Jeor) & Monitoramento de Peso
- **Menu de Perfil no cabeçalho:** acesso separado para **Monitoramento de peso** (uso diário) e **Gasto energético e metas** (configuração periódica).
- **Fórmula de Mifflin-St Jeor como base única:** calcula TMB, GET/TDEE, auxilia na escolha do fator de atividade (treinos/sem, cardios/sem, passos/dia) e sincroniza peso e metas calóricas em toda a aplicação.
- **Monitoramento diário de peso com gráfico:** registro com flag *Em jejum*, observações do dia anterior, suporte a dias sem pesagem, importação em lote (`DD/MM - peso - observação`), média móvel de 7 dias e gráfico interativo de **Área + Tendência 7d + Pontos diários**.

### 5. Interface Desktop & Mobile-first + Consulta para IA
- **Pronto para celular:** navegação inferior dedicada no mobile, sub-barra recolhível para liberar espaço de leitura, foco de dia/template único sem rolagem horizontal involuntária e modais em formato bottom sheet.
- **Consulta somente-leitura para IA (`/api/ai/*`):** endpoints enxutos em **JSON** e **Markdown** (`.md` / `?format=markdown`), com suporte a `?activeOnly=true` para enviar apenas o treino e a dieta vigentes, além do botão **IA** com cópia segura inclusive em HTTP na rede local/Tailscale.

---

## Arquitetura & Stack

Monorepo com **pnpm workspaces**:

- **`packages/shared`** — schemas **Zod** e contratos TypeScript compartilhados (`*Input`, `*Filters`, `*Options`, DTOs de domínio e contratos `/api/ai/*`).
- **`apps/server`** — **Node.js 24 + TypeScript** (HTTP nativo sem framework pesado), camadas estritas (`routes` → `controllers` → `services` → `repositories` + `utils` puros), **SQLite** via `node:sqlite` com `FTS5`, migrations versionadas, backups periódicos (`VACUUM INTO`) em `data/backups/` e **SSE** (`/api/events`).
- **`apps/web`** — **React 19 + TypeScript + Vite + Tailwind CSS v4** + Radix Dialog, organizado com **um componente por arquivo** (`components/<modulo>/`), estado e orquestração em **custom hooks** (`hooks/`) e helpers puros em `lib/`.

---

## Como rodar no Home Lab (Docker Compose)

```bash
git clone git@github.com:Lucalopezz/meu-espaco.git
cd meu-espaco
cp .env.example .env
docker compose up -d --build
```

Acesse `http://localhost:8095` (ou o IP / Tailscale do seu home lab).

- Os dados ficam persistidos no volume `./data/meu-espaco.db` (com snapshots locais automáticos em `./data/backups/`).
- Se existir um arquivo legado `./data/routines.json` na primeira execução, ele é importado automaticamente para o SQLite.
- Caso exponha a aplicação com HTTPS público (Cloudflare Tunnel / Tailscale Funnel) para consulta externa por IA, defina `AI_READ_TOKEN` no `.env` para proteger as rotas `/api/ai/*` com `Authorization: Bearer <token>` ou `?token=<token>`.

---

## Backup Automático no Google Drive (Docker)

O [docker-compose.yml](docker-compose.yml) inclui o container sidecar **`meu-espaco-backup`** ([Dockerfile.backup](Dockerfile.backup)), desacoplado do `systemd` do host. Ele gera snapshots consistentes com `VACUUM INTO` + `PRAGMA integrity_check`, compacta em `.db.gz` e envia automaticamente para o Google Drive (padrão às **22:00**, configurável via `BACKUP_CRON` no `.env`), mantendo **30 dias** de backups diários + **1 cópia fixa por mês**.

### Comandos úteis de backup

```bash
# Ver status dos containers (app + agendador de backup)
docker compose ps

# Acompanhar os logs do agendador e dos backups executados
docker compose logs -f meu-espaco-backup

# Disparar um backup manual imediato para o Google Drive
docker compose exec meu-espaco-backup /app/scripts/backup-gdrive.sh

# Listar arquivos de backup já salvos no Google Drive
docker compose exec meu-espaco-backup rclone lsl gdrive:Backups/meu-espaco
```

Para configuração inicial do `rclone` (incluindo via túnel SSH) e passo a passo de restauração completa em outro servidor, consulte [docs/BACKUP_GDRIVE.md](docs/BACKUP_GDRIVE.md).

---

## Desenvolvimento local (Node 24+ e `pnpm`)

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
pnpm start
```

Para desenvolvimento com hot-reload do frontend:
```bash
pnpm dev:server   # terminal 1 (porta 8095)
pnpm dev:web      # terminal 2 (porta 5173 com proxy para /api)
```

---

## API REST (Resumo)

Todos os endpoints de escrita disparam eventos em tempo real via `GET /api/events` (SSE).

| Módulo | Endpoints Principais |
|---|---|
| **Sistema** | `GET /api/health` · `GET /api/events` (SSE) |
| **Calendário** | `GET/PUT /api/state` · `GET /api/export/summary` · `GET/POST/PATCH/DELETE /api/routines` · `POST /api/routines/:id/duplicate` · `POST/PATCH/DELETE /api/routines/:id/blocks` · `GET/POST/DELETE /api/tasks` · `PUT /api/week` · `PUT /api/settings` |
| **Treinos** | `GET /api/workouts/muscles` · `PUT /api/workouts/muscles/targets` · `GET/POST/PATCH/DELETE /api/workouts/exercises` · `GET/POST/PATCH/DELETE /api/workouts/plans` · `GET /api/workouts/plans/:id/volume` · `POST /api/workouts/plans/:id/duplicate` · `POST/PATCH/DELETE /api/workouts/plans/:planId/layers` · `POST/PATCH/DELETE /api/workouts/plans/:planId/sessions` · `PATCH/DELETE /api/workouts/sessions/:sessionId` |
| **Dieta** | `GET/POST/PATCH/DELETE /api/diet/foods` (FTS5 `?q=...`) · `GET /api/diet/foods/categories` · `GET/POST/PATCH/DELETE /api/diet/recipes` · `GET/PUT /api/diet/goals` · `GET/POST/PATCH/DELETE /api/diet/templates` · `POST /api/diet/templates/:id/duplicate` · `POST /api/diet/templates/:id/progressions` · `POST /api/diet/templates/:id/revisions/:revisionId/restore` |
| **Perfil & Peso** | `GET/PUT /api/profile` · `GET/POST /api/profile/weights` · `POST /api/profile/weights/import` · `PATCH/DELETE /api/profile/weights/:id` |
| **Integração** | `GET /api/integration/week` · `GET/PATCH /api/integration/day/:dayKey` · `POST /api/integration/week/sync-workout-plan` |
| **Consulta IA (somente leitura)** | `GET /api/ai` · `GET /api/ai/context(.md)` · `GET /api/ai/workouts(.md)` · `GET /api/ai/diet(.md)` · `GET /api/ai/calendar(.md)` (`?format=markdown`, `?activeOnly=true`, `?includeCatalog=true`, `AI_READ_TOKEN` opcional) |

---

## Documentação Adicional

- [AGENTS.md](AGENTS.md) — Convenções de arquitetura, tipagem, docblocks, privacidade e fluxo de entregas.
- [docs/BACKUP_GDRIVE.md](docs/BACKUP_GDRIVE.md) — Configuração e restauração do backup automático via Docker + Google Drive.
- [docs/ROADMAP.md](docs/ROADMAP.md) — Visão, decisões arquiteturais e etapas.
- [docs/REVIEW_GUIDE.md](docs/REVIEW_GUIDE.md) — Guia passo a passo para revisão de código.
- [docs/versionamento.md](docs/versionamento.md) — Política de versionamento semântico e releases automáticas na `main`.

## Licença

MIT
