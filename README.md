# Meu Espaço

Um **hub pessoal self-hosted** para rodar no seu **home lab** (via Docker Compose) reunindo **Calendário / Rotinas + Treinos + Dieta (Tabela TACO)** em uma única interface leve, responsiva, offline-first e 100% integrável via API REST + sincronização em tempo real (SSE).

---

## Módulos

### 1. Calendário / Rotinas
- **Templates de Dia:** crie cenários recorrentes (*Dia de Treino*, *Dia de Cardio*, *Quarta c/ Psicólogo*, *Dia de Descanso*, *Falta da Faculdade*, *Fim de Semana*) com horários, categorias e vínculo de dieta padrão.
- **Comparar:** coloque vários templates lado a lado no mesmo eixo de horário, com barra proporcional por categoria e cálculo preciso de horas ocupadas vs. tempo livre.
- **Semana (Seg–Dom):** arraste templates de dia diretamente sobre qualquer dia da semana (ou clique na barra superior para aplicar em **Hoje**), com badges do treino e da dieta vinculados.
- **Edição direta:** drag & drop de blocos (vertical e entre colunas), `Alt` + arrastar para duplicar, redimensionamento pelas bordas, **Banco de Tarefas** arrastável, blocos opcionais tracejados, `Ctrl+Z`, **Resumo & Matriz** com cópia em Markdown e **PDF / Imprimir** em A4 paisagem.
- **Visão Unificada do Dia:** clique em **Dia** na aba Semana para abrir o painel integrado com grade de horários + sessão de treino do dia + refeições e macros da dieta (com overrides rápidos por dia).

### 2. Treinos (Planejamento e Análise de Volume)
- **Catálogo pré-populado:** **127 exercícios** (70 já realizados do histórico Hevy + 57 adicionais para novas fichas), sem dependência de imagens externas, com busca, filtros e edição completa.
- **16 Grupamentos Musculares Granulares:** Peito, Dorsais, Upper Back / Trapézio, Deltóides (Ant/Lat/Post), Bíceps, Tríceps, Antebraço, Quadríceps, Posterior, Glúteos, Adutores, Panturrilha, Abdômen e Lombar — com **faixas-alvo semanais editáveis**.
- **Planos / Divisões & Sessões:** monte, duplique e compare divisões (*Upper/Lower 4x*, *Push/Pull/Legs*, *Deload*), alocando sessões nos dias da semana e sincronizando direto com o Calendário.
- **Volume Semanal Inteligente:** primário = `1.0` série e secundário = `0.5` série por padrão (editável por exercício), com alternância instantânea entre **Total Fracionado (1.0 + 0.5)** e **Só Direto (1.0)**.

### 3. Dieta (Tabela TACO + Receitas + Templates)
- **Tabela TACO (4ª Edição — UNICAMP) 100% offline:** **597 alimentos oficiais** no SQLite com busca instantânea **FTS5 sem acento** (ex.: buscar `feijao carioca` encontra *Feijão, carioca, cozido*).
- **Alimentos Personalizados & Receitas / Marmitas Compostas:** cadastre suplementos (*Whey*, *Creatina*, etc.) e monte marmitas compostas somando ingredientes (macros calculados por porção e por 100g).
- **Templates Comparáveis & Metas:** compare múltiplos planos (*Cutting*, *Reverse Diet*, *Manutenção*, *Bulking*) contra seu peso corporal e metas em `kcal` e `g/kg`.

---

## Arquitetura & Stack

Monorepo leve com **pnpm workspaces**:

- **`packages/shared`** — schemas **Zod** e tipos TypeScript compartilhados entre backend e frontend.
- **`apps/server`** — **Node.js 24 + TypeScript** (HTTP nativo sem framework pesado), **SQLite** via `node:sqlite` nativo com `FTS5` embutido, migrations SQL versionadas, importação automática de `data/routines.json`, backups periódicos (`VACUUM INTO`) em `data/backups/` e **SSE** (`/api/events`).
- **`apps/web`** — **React 19 + TypeScript + Vite + Tailwind CSS v4** + primitivos Radix, compilado em build estático servido pelo próprio backend Node.

---

## Como rodar no Home Lab (Docker Compose)

```bash
git clone git@github.com:Lucalopezz/meu-espaco.git
cd meu-espaco
cp .env.example .env
docker compose up -d --build
```

Acesse `http://localhost:8095` (ou o IP / Tailscale do seu home lab).

- Os dados ficam persistidos no volume `./data/meu-espaco.db` (com backups automáticos em `./data/backups/`).
- Se existir um arquivo legado `./data/routines.json` na primeira execução, ele é importado automaticamente para o SQLite.

### Desenvolvimento local (com `pnpm` e Node 24+)

```bash
pnpm install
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
| **Treinos** | `GET /api/workouts/muscles` · `PUT /api/workouts/muscles/targets` · `GET/POST/PATCH/DELETE /api/workouts/exercises` · `GET/POST/PATCH/DELETE /api/workouts/plans` · `GET /api/workouts/plans/:id/volume` · `POST /api/workouts/plans/:id/duplicate` · `POST /api/workouts/plans/:planId/sessions` · `PATCH/DELETE /api/workouts/sessions/:sessionId` |
| **Dieta** | `GET/POST/PATCH/DELETE /api/diet/foods` (FTS5 `?q=...`) · `GET /api/diet/foods/categories` · `GET/POST/PATCH/DELETE /api/diet/recipes` · `GET/PUT /api/diet/goals` · `GET/POST/PATCH/DELETE /api/diet/templates` · `POST /api/diet/templates/:id/duplicate` |
| **Integração** | `GET /api/integration/week` · `GET/PATCH /api/integration/day/:dayKey` · `POST /api/integration/week/sync-workout-plan` |
| **Consulta IA (somente leitura)** | `GET /api/ai` · `GET /api/ai/context(.md)` · `GET /api/ai/workouts(.md)` · `GET /api/ai/diet(.md)` · `GET /api/ai/calendar(.md)` (suporta `?format=markdown`, `?activeOnly=true`, `?includeCatalog=true` e proteção opcional via `AI_READ_TOKEN`) |

---

## Documentação Adicional

- [AGENTS.md](AGENTS.md) — Convenções de arquitetura, tipagem, docblocks e fluxo de entregas.
- [docs/ROADMAP.md](docs/ROADMAP.md) — Visão, decisões arquiteturais e etapas.
- [docs/REVIEW_GUIDE.md](docs/REVIEW_GUIDE.md) — Guia passo a passo para revisar todo o código.
- [docs/versionamento.md](docs/versionamento.md) — Política de versionamento semântico e releases automáticas.

## Licença

MIT
