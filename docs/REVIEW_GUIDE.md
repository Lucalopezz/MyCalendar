# Guia Passo a Passo de Revisão de Código — Meu Espaço (v2)

Este guia foi montado para você revisar com calma tudo o que foi construído na branch `feat/meu-espaco-v2`, seguindo uma ordem lógica de leitura — da fundação e contratos até o banco, backend, frontend e Docker.

---

## Ordem Recomendada de Revisão

### Passo 1 — Estrutura do Monorepo e Configurações
Comece entendendo como os 3 pacotes (`shared`, `server`, `web`) se conversam via `pnpm workspaces`:

- [AGENTS.md](../AGENTS.md) — Regras de arquitetura, tipagem nomeada, separação `services`/`utils`, docblocks, commits e fluxo de PR/release.
- [docs/versionamento.md](versionamento.md) — Política de versionamento semântico (`v1.0.0`) e automação na `main`.
- [package.json](../package.json) — Scripts globais (`build`, `typecheck`, `test`, `start`, `dev:server`, `dev:web`).
- [pnpm-workspace.yaml](../pnpm-workspace.yaml) — Declaração dos workspaces (`packages/*`, `apps/*`) e `onlyBuiltDependencies: [esbuild]`.
- [tsconfig.base.json](../tsconfig.base.json) — Configuração strict compartilhada do TypeScript.
- [.env.example](../.env.example) e [.gitignore](../.gitignore) — Variáveis padrão (`PORT=8095`, `DATA_DIR=./data`) e proteção dos seus dados pessoais (`data/meu-espaco.db`, `data/routines.json`, `data/backups/`).

---

### Passo 2 — Contratos & Schemas Compartilhados (`packages/shared`)
Todo payload que entra na API é validado por **Zod** e os mesmos tipos TypeScript são consumidos no React:

- [packages/shared/src/calendar.ts](../packages/shared/src/calendar.ts) — Schemas de `Routine`, `RoutineBlock`, `Category`, `TaskBankItem`, `CalendarSettings`, `WeekPlan` e validações de horário (`HH:MM`).
- [packages/shared/src/workouts.ts](../packages/shared/src/workouts.ts) — Schemas de `MuscleGroup`, `Exercise` (com `secondaryMuscles` + `factor`), `WorkoutPlan`, `WorkoutSession` e `PlanVolumeSummary`.
- [packages/shared/src/diet.ts](../packages/shared/src/diet.ts) — Schemas de `Food` (TACO/custom), `Recipe`, `NutritionGoals`, `DietTemplate`, `DietMeal` e `Nutrients`.
- [packages/shared/src/integration.ts](../packages/shared/src/integration.ts) — Schemas de `UnifiedWeekOverview` e `UnifiedDayView` (Calendário + Treino + Dieta).
- [packages/shared/src/index.ts](../packages/shared/src/index.ts) — Re-export central.

---

### Passo 3 — Banco de Dados SQLite (`node:sqlite` + `FTS5`), Migrations & Seeds
Aqui está toda a camada de persistência rodando sem dependências C++ externas:

1. [apps/server/src/config.ts](../apps/server/src/config.ts) — Resolução de caminhos (`DATA_DIR`, `meu-espaco.db`, `taco.json`, `apps/web/dist`).
2. [apps/server/src/db/connection.ts](../apps/server/src/db/connection.ts) — Conexão `DatabaseSync` nativa do Node 24 (`WAL`, `foreign_keys = ON`, `busy_timeout`) e helper `withTransaction`.
3. [apps/server/src/db/migrations.ts](../apps/server/src/db/migrations.ts) — 3 migrations SQL versionadas:
   - `001_calendar_core`: `settings`, `categories`, `routines`, `routine_blocks`, `task_bank`, `week_plan`.
   - `002_workouts_module`: `muscle_groups`, `exercises`, `exercise_secondary_muscles`, `workout_plans`, `workout_sessions`, `workout_session_exercises`, `workout_plan_schedule`.
   - `003_diet_taco_module`: `foods`, tabela virtual **`foods_fts` (FTS5 com `remove_diacritics 2`)** + triggers de sincronização automática, `recipes`, `recipe_ingredients`, `nutrition_goals`, `diet_templates`, `diet_meals`, `diet_meal_items`.
4. [apps/server/src/db/backup.ts](../apps/server/src/db/backup.ts) — Backup atômico periódico com `VACUUM INTO` em `data/backups/` (mantendo os 20 últimos).
5. [apps/server/src/db/importLegacy.ts](../apps/server/src/db/importLegacy.ts) — Importa automaticamente seu `data/routines.json` (ou `data/routines.example.json`) na 1ª inicialização.
6. [apps/server/src/db/seedWorkouts.ts](../apps/server/src/db/seedWorkouts.ts) — Seed dos **16 grupamentos musculares**, todos os **139 exercícios** (82 já realizados no Hevy marcados com `performed: true` + 57 adicionais) e os 4 splits reais de 2026 (*Upper/Lower Atual Dez 2026*, *Variação Aielo*, *PPL + Upper Nov 2026* e *Upper/Lower Especialização Costas Nov 2026*).
7. [apps/server/src/db/seedDiet.ts](../apps/server/src/db/seedDiet.ts) + [apps/server/data/taco.json](../apps/server/data/taco.json) — Seed offline dos **597 alimentos da Tabela TACO 4ª Ed.**, 6 alimentos complementares com fontes oficiais citadas (TBCA USP / Growth Supplements) e os 4 templates reais de progressão de dieta (*Cutting 1*, *Incremento 1*, *Redistribuição de Proteína* e *Reverse — Incremento 2*).
8. [apps/server/src/db/index.ts](../apps/server/src/db/index.ts) — Orquestrador `initDatabase()`.

---

### Passo 4 — Infraestrutura HTTP, Repositories, Services, Controllers & Routes
Arquitetura em camadas limpas com **Node HTTP nativo** (sem Express/Fastify):

- **Camada HTTP (`apps/server/src/http/`):**
  - [apps/server/src/http/router.ts](../apps/server/src/http/router.ts) — Roteador leve com parâmetros `:id`.
  - [apps/server/src/http/sse.ts](../apps/server/src/http/sse.ts) — Hub Server-Sent Events (`/api/events`) com keep-alive.
  - [apps/server/src/http/utils.ts](../apps/server/src/http/utils.ts) — `parseBody` com Zod, respostas JSON/CORS e entrega do build estático do React (com SPA fallback).
  - [apps/server/src/http/errors.ts](../apps/server/src/http/errors.ts) — `HttpError`, `badRequest`, `notFound`.
- **Repositories (`apps/server/src/repositories/` — SQL isolado):**
  - [calendarRepo.ts](../apps/server/src/repositories/calendarRepo.ts) · [workoutsRepo.ts](../apps/server/src/repositories/workoutsRepo.ts) · [dietRepo.ts](../apps/server/src/repositories/dietRepo.ts) · [integrationRepo.ts](../apps/server/src/repositories/integrationRepo.ts)
- **Utilitários & Cálculos Puros (`apps/server/src/utils/` — separados dos Services):**
  - [time.ts](../apps/server/src/utils/time.ts) — Parse/formatação de horários e durações.
  - [calendar.ts](../apps/server/src/utils/calendar.ts) — Normalização de blocos, cálculo de tempo ocupado/livre e formatador Markdown.
  - [workoutVolume.ts](../apps/server/src/utils/workoutVolume.ts) — Classificação de faixa alvo e cálculo de volume semanal (`directSets` 1.0× + `secondarySets` fracionado).
  - [nutrition.ts](../apps/server/src/utils/nutrition.ts) — Operações de nutrientes e hidratação de receitas e templates de dieta (`g/kg`).
  - [fts.ts](../apps/server/src/utils/fts.ts) — Sanitização e construção de queries de prefixo para SQLite FTS5.
- **Services (`apps/server/src/services/` — orquestração e regras de negócio):**
  - [calendarService.ts](../apps/server/src/services/calendarService.ts) — Gestão de estado, rotinas, blocos, tarefas e delegação dos cálculos para `utils/calendar.ts`.
  - [workoutsService.ts](../apps/server/src/services/workoutsService.ts) — Gestão de músculos, exercícios, planos, clonagem de splits e sessões.
  - [dietService.ts](../apps/server/src/services/dietService.ts) — Gestão de alimentos, receitas, metas e templates de dieta.
  - [integrationService.ts](../apps/server/src/services/integrationService.ts) — Resolução híbrida (template de dia + override semanal de sessão de treino e dieta).
- **Controllers & Routes:**
  - Controllers: [calendarController.ts](../apps/server/src/controllers/calendarController.ts) · [workoutsController.ts](../apps/server/src/controllers/workoutsController.ts) · [dietController.ts](../apps/server/src/controllers/dietController.ts) · [integrationController.ts](../apps/server/src/controllers/integrationController.ts)
  - Routes: [calendarRoutes.ts](../apps/server/src/routes/calendarRoutes.ts) · [workoutsRoutes.ts](../apps/server/src/routes/workoutsRoutes.ts) · [dietRoutes.ts](../apps/server/src/routes/dietRoutes.ts) · [integrationRoutes.ts](../apps/server/src/routes/integrationRoutes.ts)
- **Bootstrap & Testes:**
  - [apps/server/src/app.ts](../apps/server/src/app.ts) e [apps/server/src/index.ts](../apps/server/src/index.ts)
  - [apps/server/src/__tests__/api.test.ts](../apps/server/src/__tests__/api.test.ts) — Testes automatizados (`node:test`) cobrindo os 4 módulos.

---

### Passo 5 — Frontend React + TypeScript + Vite + Tailwind (`apps/web`)

- **Base & Shell:**
  - [apps/web/src/index.css](../apps/web/src/index.css) — Variáveis de tema Claro/Escuro, estilos da grade de calendário e `@media print` em A4 paisagem.
  - [apps/web/src/lib/api.ts](../apps/web/src/lib/api.ts) — Cliente REST tipado + hook `useLiveSync` (SSE).
  - [apps/web/src/lib/time.ts](../apps/web/src/lib/time.ts) — Helpers de horário, duração, estatísticas e algoritmo de colunas sobrepostas estilo Google Calendar.
  - [apps/web/src/components/ui/Modal.tsx](../apps/web/src/components/ui/Modal.tsx) (Radix Dialog) e [Toast.tsx](../apps/web/src/components/ui/Toast.tsx).
  - [apps/web/src/App.tsx](../apps/web/src/App.tsx) — Topbar principal (*Meu Espaço*), alternância Claro/Escuro, indicador SSE e lazy loading das abas *Calendário*, *Treinos* e *Dieta*.
- **Módulo Calendário (`apps/web/src/components/calendar/`):**
  - [CalendarModule.tsx](../apps/web/src/components/calendar/CalendarModule.tsx) — Estado, pilha de Undo (`Ctrl+Z`), barra lateral (templates, banco de tarefas, grade) e drag de templates/tarefas.
  - [CalendarGrid.tsx](../apps/web/src/components/calendar/CalendarGrid.tsx) — Grade de horários (Comparar + Semana), Pointer Events (arrastar, `Alt` copiar, redimensionar), barra de templates na Semana e badges de Treino/Dieta por dia.
  - [DayUnifiedDrawer.tsx](../apps/web/src/components/calendar/DayUnifiedDrawer.tsx) — Painel lateral da **Visão Unificada do Dia** (Rotina + Treino + Dieta com seletores de override).
  - [SummaryView.tsx](../apps/web/src/components/calendar/SummaryView.tsx), [BlockModal.tsx](../apps/web/src/components/calendar/BlockModal.tsx), [RoutineModal.tsx](../apps/web/src/components/calendar/RoutineModal.tsx), [TaskModal.tsx](../apps/web/src/components/calendar/TaskModal.tsx).
- **Módulo Treinos (`apps/web/src/components/workouts/`):**
  - [WorkoutsModule.tsx](../apps/web/src/components/workouts/WorkoutsModule.tsx) — Sub-abas *Planos & Volume*, *Comparar Divisões*, *Catálogo*, distribuição semanal, toggle *Total Fracionado vs Só Direto* e botão *Sincronizar c/ Calendário*.
  - [SessionModal.tsx](../apps/web/src/components/workouts/SessionModal.tsx), [ExercisesCatalog.tsx](../apps/web/src/components/workouts/ExercisesCatalog.tsx), [ExerciseModal.tsx](../apps/web/src/components/workouts/ExerciseModal.tsx), [MuscleTargetsModal.tsx](../apps/web/src/components/workouts/MuscleTargetsModal.tsx).
- **Módulo Dieta (`apps/web/src/components/diet/`):**
  - [DietModule.tsx](../apps/web/src/components/diet/DietModule.tsx) — Sub-abas *Templates & Refeições*, *Comparar Dietas*, *Tabela TACO & Alimentos* e *Receitas / Marmitas*.
  - [FoodPickerModal.tsx](../apps/web/src/components/diet/FoodPickerModal.tsx) (busca instantânea FTS5 na TACO + receitas), [FoodModal.tsx](../apps/web/src/components/diet/FoodModal.tsx), [RecipeModal.tsx](../apps/web/src/components/diet/RecipeModal.tsx), [GoalsModal.tsx](../apps/web/src/components/diet/GoalsModal.tsx).

---

### Passo 6 — Containerização Docker
- [Dockerfile](../Dockerfile) — Build multi-stage em `node:24-alpine` com `pnpm` e `HEALTHCHECK`.
- [docker-compose.yml](../docker-compose.yml) — Volume persistente `./data:/app/data`, porta `8095` e `restart: unless-stopped`.
- [.dockerignore](../.dockerignore)

---

## Checklist Prático para Testar no Navegador (`http://localhost:8095`)

1. **Calendário:**
   - Verifique que suas rotinas atuais foram migradas para o SQLite.
   - Em **Comparar**: arraste um bloco, segure `Alt` ao arrastar para copiar, redimensione uma borda, teste `Ctrl+Z` e clique em **PDF / Imprimir**.
   - Em **Semana**: arraste um template para um dia, clique em um template da barra superior para aplicar em **Hoje** e clique no botão **Dia** de qualquer coluna para abrir a **Visão Unificada do Dia**.
2. **Treinos:**
   - Em **Planos & Volume**: alterne entre **Total Fracionado (1.0 + 0.5)** e **Só Direto (1.0)**, mude um dia na distribuição semanal e veja o volume recalcular na hora; teste **Sincronizar c/ Calendário**.
   - Em **Comparar Divisões**: compare *Upper/Lower 4x* vs *Push/Pull/Legs*.
   - Em **Catálogo (127)**: filtre por *Já realizados (70)* vs *Adicionais (57)* e abra um exercício para ajustar os pesos dos músculos secundários.
3. **Dieta:**
   - Em **Templates & Refeições**: clique em `+ Item` em uma refeição e pesquise sem acento (ex.: `feijao`, `frango peito`, `pao`) para testar a busca `FTS5` da Tabela TACO.
   - Em **Comparar Dietas**: compare *Dia de Treino* vs *Dia de Descanso* contra sua meta de kcal e `g/kg`.
   - Em **Receitas / Marmitas**: abra a *Marmita Frango + Arroz + Feijão* ou crie uma nova receita composta.
4. **Tema & Tempo Real:**
   - Alterne Claro/Escuro no canto superior direito e teste abrir duas abas lado a lado para ver o SSE atualizar automaticamente.
