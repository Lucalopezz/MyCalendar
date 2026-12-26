# Guia de Revisão — Refatoração do Frontend, Documentação de Backup e Privacidade

Este guia organiza a refatoração arquitetural do frontend (`apps/web`), a documentação dos comandos de backup automático em Docker e a higienização de dados pessoais em documentação e exemplos.

---

## 1. Regras e Documentação

1. [AGENTS.md](../AGENTS.md)
   - Registra a regra permanente de **privacidade em documentação, exemplos e placeholders** (usar sempre dados coringa/fictícios em arquivos versionados).
   - Documenta o padrão de organização do frontend: `hooks/` (estado e lógica), `lib/` (funções puras) e `components/<modulo>/` (**um componente por arquivo**).
2. [README.md](../README.md)
   - Adiciona a seção **Backup Automático no Google Drive (Docker)** com todos os comandos de operação diária (`docker compose ps`, `logs -f`, backup manual e `rclone lsl`).
   - Remove exemplos pessoais e atualiza o resumo de recursos com camadas de volume, dieta evolutiva, perfil Mifflin-St Jeor e monitoramento de peso.
3. [data/routines.example.json](../data/routines.example.json)
   - Substituído por um template de exemplo 100% genérico (*Dia de Treino*, *Dia de Cardio*, *Dia de Descanso*, *Fim de Semana*), mantendo os dados reais locais em `data/meu-espaco.db` intactos.

---

## 2. Separação de Lógica em Hooks e Utilitários Puros

Todos os hooks customizados e funções puras possuem docblocks JSDoc em português e tipagem nomeada:

- [apps/web/src/lib/weightChart.ts](../apps/web/src/lib/weightChart.ts) — Formatação de datas, série diária com média móvel de 7 dias e filtro por período (`14d/30d/90d/all`).
- [apps/web/src/lib/workoutVolumeMeta.ts](../apps/web/src/lib/workoutVolumeMeta.ts) — Constantes e tipos de modo/região/status de volume semanal.
- [apps/web/src/lib/dietHelpers.ts](../apps/web/src/lib/dietHelpers.ts) — Conversão de refeições para payload da API e cálculo puro da prévia diária com refeições equivalentes.
- [apps/web/src/hooks/useWeightTracker.ts](../apps/web/src/hooks/useWeightTracker.ts) — Estado, carregamento, registro, importação em lote e exclusão de pesagens.
- [apps/web/src/hooks/useEnergyProfile.ts](../apps/web/src/hooks/useEnergyProfile.ts) — Estado, cálculo em tempo real (Mifflin-St Jeor) e persistência sincronizada do perfil.
- [apps/web/src/hooks/useWorkoutsModule.ts](../apps/web/src/hooks/useWorkoutsModule.ts) — Estado, seleção de comparação, camadas de volume e CRUD completo de Treinos.
- [apps/web/src/hooks/useDietModule.ts](../apps/web/src/hooks/useDietModule.ts) — Estado, busca FTS5 com debounce, equivalentes, timeline de progressões e CRUD completo de Dieta.
- [apps/web/src/hooks/useCalendarModule.ts](../apps/web/src/hooks/useCalendarModule.ts) — Estado, pilha de desfazer (`Ctrl+Z`), drag-and-drop de templates/tarefas e persistência do Calendário.

---

## 3. Um Componente por Arquivo por Módulo

### Perfil & Peso (`apps/web/src/components/profile/`)
Movidos de `components/ui/` para um módulo dedicado:
- [ProfileMenu.tsx](../apps/web/src/components/profile/ProfileMenu.tsx)
- [ProfileModal.tsx](../apps/web/src/components/profile/ProfileModal.tsx)
- [WeightModal.tsx](../apps/web/src/components/profile/WeightModal.tsx)
- [WeightTrackerPanel.tsx](../apps/web/src/components/profile/WeightTrackerPanel.tsx) (composição limpa)
- [WeightStatsCards.tsx](../apps/web/src/components/profile/WeightStatsCards.tsx)
- [WeightEvolutionChart.tsx](../apps/web/src/components/profile/WeightEvolutionChart.tsx) (extraído para arquivo próprio)
- [WeightLogForm.tsx](../apps/web/src/components/profile/WeightLogForm.tsx)
- [WeightBulkImportForm.tsx](../apps/web/src/components/profile/WeightBulkImportForm.tsx)
- [WeightHistoryList.tsx](../apps/web/src/components/profile/WeightHistoryList.tsx)

### Treinos (`apps/web/src/components/workouts/`)
`WorkoutsModule.tsx` reduzido de **~1.090 para ~205 linhas**, delegando para:
- [WorkoutsModule.tsx](../apps/web/src/components/workouts/WorkoutsModule.tsx)
- [WorkoutPlanSelectorBar.tsx](../apps/web/src/components/workouts/WorkoutPlanSelectorBar.tsx)
- [WorkoutVolumeLayersBar.tsx](../apps/web/src/components/workouts/WorkoutVolumeLayersBar.tsx)
- [WorkoutWeekScheduleCard.tsx](../apps/web/src/components/workouts/WorkoutWeekScheduleCard.tsx)
- [WorkoutSessionsGrid.tsx](../apps/web/src/components/workouts/WorkoutSessionsGrid.tsx)
- [WorkoutVolumePanel.tsx](../apps/web/src/components/workouts/WorkoutVolumePanel.tsx)
- [WorkoutCompareTab.tsx](../apps/web/src/components/workouts/WorkoutCompareTab.tsx)
- [CreateWorkoutPlanModal.tsx](../apps/web/src/components/workouts/CreateWorkoutPlanModal.tsx)

### Dieta (`apps/web/src/components/diet/`)
`DietModule.tsx` reduzido de **~1.770 para ~225 linhas**, delegando para:
- [DietModule.tsx](../apps/web/src/components/diet/DietModule.tsx)
- [DietTemplateBar.tsx](../apps/web/src/components/diet/DietTemplateBar.tsx)
- [DietMacroSummaryCard.tsx](../apps/web/src/components/diet/DietMacroSummaryCard.tsx)
- [DietMealCard.tsx](../apps/web/src/components/diet/DietMealCard.tsx)
- [DietCompareTab.tsx](../apps/web/src/components/diet/DietCompareTab.tsx)
- [DietFoodsCatalogTab.tsx](../apps/web/src/components/diet/DietFoodsCatalogTab.tsx)
- [DietRecipesTab.tsx](../apps/web/src/components/diet/DietRecipesTab.tsx)
- [DietTemplateModal.tsx](../apps/web/src/components/diet/DietTemplateModal.tsx)
- [CreateMealModal.tsx](../apps/web/src/components/diet/CreateMealModal.tsx)
- [CreateMealAlternativeModal.tsx](../apps/web/src/components/diet/CreateMealAlternativeModal.tsx)

### Calendário (`apps/web/src/components/calendar/`)
`CalendarModule.tsx` reduzido de **~1.050 para ~210 linhas**, delegando para:
- [CalendarModule.tsx](../apps/web/src/components/calendar/CalendarModule.tsx)
- [CalendarSidebar.tsx](../apps/web/src/components/calendar/CalendarSidebar.tsx)

---

# Novas alterações para revisão — Pastas (árvore de 1 nível) e ativação explícita em Treinos e Dieta

Esta entrega separa completamente **visualizar/navegar** de **marcar como ativo** nos módulos de Treinos e Dieta, adiciona organização em **pastas de 1 nível de profundidade** em ambos os módulos e reorganiza a interface em uma árvore lateral recolhível (desktop) / gaveta deslizante (celular).

---

## 1. Contratos compartilhados e migração do banco

1. [packages/shared/src/workouts.ts](../packages/shared/src/workouts.ts)
   - Adiciona schemas e tipos de pastas de treino (`WorkoutFolder`, `CreateWorkoutFolderInput`, `UpdateWorkoutFolderInput`) e o campo `folderId: string | null` em `WorkoutPlanSchema`, `CreateWorkoutPlanSchema` e `UpdateWorkoutPlanSchema`.
2. [packages/shared/src/diet.ts](../packages/shared/src/diet.ts)
   - Adiciona schemas e tipos de pastas de dieta (`DietFolder`, `CreateDietFolderInput`, `UpdateDietFolderInput`) e o campo `folderId: string | null` em `DietTemplateSchema`, `CreateDietTemplateSchema` e `UpdateDietTemplateSchema`.
3. [apps/server/src/db/migrations.ts](../apps/server/src/db/migrations.ts)
   - Adiciona a migração `009_folders_workouts_and_diet`, criando `workout_folders` e `diet_folders` e adicionando a coluna anulável `folder_id` (com `ON DELETE SET NULL` e índice) em `workout_plans` e `diet_templates`, preservando integralmente todos os dados existentes.

---

## 2. API de pastas no backend (`apps/server`)

1. **Treinos**
   - [apps/server/src/repositories/workoutsRepo.ts](../apps/server/src/repositories/workoutsRepo.ts) — CRUD de `workout_folders` (`deleteFolder` move planos de volta para `folder_id = NULL` em transação) e leitura/gravação de `folder_id` nos planos.
   - [apps/server/src/services/workoutsService.ts](../apps/server/src/services/workoutsService.ts) — Orquestração de pastas, validação de `folderId` existente e preservação de `folderId` ao duplicar plano.
   - [apps/server/src/controllers/workoutsController.ts](../apps/server/src/controllers/workoutsController.ts) e [apps/server/src/routes/workoutsRoutes.ts](../apps/server/src/routes/workoutsRoutes.ts) — Endpoints `GET/POST /api/workouts/folders` e `PATCH/PUT/DELETE /api/workouts/folders/:id`.
2. **Dieta**
   - [apps/server/src/repositories/dietRepo.ts](../apps/server/src/repositories/dietRepo.ts) e [apps/server/src/utils/nutrition.ts](../apps/server/src/utils/nutrition.ts) — CRUD de `diet_folders`, gravação/leitura de `folder_id` e hidratação do campo em `DietTemplate`.
   - [apps/server/src/services/dietService.ts](../apps/server/src/services/dietService.ts) — Orquestração de pastas, validação de `folderId` e preservação de `folderId` ao duplicar dieta.
   - [apps/server/src/controllers/dietController.ts](../apps/server/src/controllers/dietController.ts) e [apps/server/src/routes/dietRoutes.ts](../apps/server/src/routes/dietRoutes.ts) — Endpoints `GET/POST /api/diet/folders` e `PATCH/PUT/DELETE /api/diet/folders/:id`.
3. **Testes automatizados**
   - [apps/server/src/__tests__/api.test.ts](../apps/server/src/__tests__/api.test.ts) — Cobre criação, renomeação, vínculo de planos/dietas a pastas, validação de `folderId` inválido, exclusão de pasta preservando os itens na raiz e ativação atômica de dieta + etapa.

---

## 3. Componentes compartilhados de árvore de pastas e estilo (`apps/web`)

1. [apps/web/src/index.css](../apps/web/src/index.css)
   - Adiciona tokens `--success-solid` e `--success-solid-hover` para o botão verde **Marcar como ativo** com alto contraste nos temas claro e escuro.
2. [apps/web/src/lib/api.ts](../apps/web/src/lib/api.ts)
   - Adiciona métodos de pastas em `workoutsApi` e `dietApi`.
3. [apps/web/src/lib/workoutLayers.ts](../apps/web/src/lib/workoutLayers.ts)
   - Adiciona `computePlanVolumeFromSessions` para calcular instantaneamente o volume semanal da camada pré-visualizada sem alterar a camada ativa no servidor.
4. [apps/web/src/components/ui/FolderTreeSidebar.tsx](../apps/web/src/components/ui/FolderTreeSidebar.tsx)
   - Explorador em árvore de 1 nível (barra lateral recolhível no desktop e gaveta no celular) com expandir/recolher pastas, indicador verde **Ativo**, criação de itens dentro da pasta e suporte a arrastar e soltar itens entre pastas e a raiz ("Sem pasta").
5. [apps/web/src/components/ui/FolderModal.tsx](../apps/web/src/components/ui/FolderModal.tsx)
   - Modal reutilizável para criar, renomear ou excluir pastas (deixando claro que os itens internos são preservados).

---

## 4. Reorganização da interface e ativação explícita em Treinos

1. [apps/web/src/hooks/useWorkoutsModule.ts](../apps/web/src/hooks/useWorkoutsModule.ts)
   - Separa `viewedLayerId` (pré-visualização local) de `plan.active` / `plan.activeLayerId` (persistido). Clicar em um plano ou em uma camada de volume nunca altera o treino ativo; apenas `handleMarkAsActive` grava `{ active: true, activeLayerId: viewedLayerId }`.
   - Integra CRUD de pastas, movimentação de planos entre pastas e edição de metadados do plano.
2. [apps/web/src/components/workouts/WorkoutsModule.tsx](../apps/web/src/components/workouts/WorkoutsModule.tsx)
   - Reorganiza a aba **Planos e volume** em layout de 2 painéis (`FolderTreeSidebar` à esquerda + área de trabalho à direita), botão para recolher/exibir a barra no desktop e gatilho rápido **Pastas e treinos** no celular.
3. [apps/web/src/components/workouts/WorkoutPlanSelectorBar.tsx](../apps/web/src/components/workouts/WorkoutPlanSelectorBar.tsx)
   - Transformado em cabeçalho limpo do treino selecionado com seletor rápido de pasta, badge de estado (**Ativo** ou **Visualizando**) e o botão verde **Marcar como ativo**.
4. [apps/web/src/components/workouts/WorkoutVolumeLayersBar.tsx](../apps/web/src/components/workouts/WorkoutVolumeLayersBar.tsx), [WorkoutSessionsGrid.tsx](../apps/web/src/components/workouts/WorkoutSessionsGrid.tsx) e [WorkoutVolumePanel.tsx](../apps/web/src/components/workouts/WorkoutVolumePanel.tsx)
   - Refletem a camada pré-visualizada (`viewedLayer` / `viewedVolume`), destacando com selo verde **Ativa** qual camada está realmente vigente.
5. [apps/web/src/components/workouts/CreateWorkoutPlanModal.tsx](../apps/web/src/components/workouts/CreateWorkoutPlanModal.tsx)
   - Estendido para criar e editar nome, descrição e pasta de um plano de treino.

---

## 5. Reorganização da interface e ativação explícita em Dieta

1. [apps/web/src/hooks/useDietModule.ts](../apps/web/src/hooks/useDietModule.ts)
   - Separa `viewedRevisionId` (pré-visualização local da etapa) de `template.active` / `template.activeRevisionId` (persistido). Clicar em uma dieta ou em uma etapa da progressão apenas exibe `displayedTpl` localmente; apenas `handleMarkAsActive` grava `{ active: true, activeRevisionId }`.
   - Integra CRUD de pastas e movimentação de dietas entre pastas.
2. [apps/web/src/components/diet/DietModule.tsx](../apps/web/src/components/diet/DietModule.tsx)
   - Reorganiza a aba **Dietas** em layout de 2 painéis (`FolderTreeSidebar` + área de trabalho), controle de recolhimento no desktop e gatilho rápido **Pastas e dietas** no celular.
3. [apps/web/src/components/diet/DietTemplateBar.tsx](../apps/web/src/components/diet/DietTemplateBar.tsx)
   - Transformado em cabeçalho da dieta selecionada com estratégia, seletor rápido de pasta, indicador **Ativo / Visualizando** e o botão verde **Marcar como ativo**.
4. [apps/web/src/components/diet/DietStagesBar.tsx](../apps/web/src/components/diet/DietStagesBar.tsx), [DietMacroSummaryCard.tsx](../apps/web/src/components/diet/DietMacroSummaryCard.tsx) e [DietMealCard.tsx](../apps/web/src/components/diet/DietMealCard.tsx)
   - Exibem pré-visualização instantânea da etapa selecionada (com selo verde **Ativa** na etapa vigente) e protegem contra edição acidental quando o usuário está apenas pré-visualizando uma etapa não ativa (modo leitura com simulação de equivalentes liberada).
5. [apps/web/src/components/diet/DietTemplateModal.tsx](../apps/web/src/components/diet/DietTemplateModal.tsx)
   - Adiciona o seletor de **Pasta** na criação e edição de templates de dieta.

---

## 6. Higienização dos seeds iniciais do repositório (para novos clones)

Para que novas pessoas clonando o projeto comecem com modelos genéricos limpos (sem treinos/dietas pessoais versionados no código) mantendo 100% intacto o banco de produção já existente:

1. [apps/server/src/db/seedWorkouts.ts](../apps/server/src/db/seedWorkouts.ts)
   - Mantém os 16 grupamentos musculares e o catálogo offline de 139 exercícios, substituindo os 4 planos pessoais e a função legada `replaceWrong2024SplitsWithNov2026` por um único plano inicial genérico (`Upper / Lower (Exemplo)`), populado apenas quando o banco está vazio.
2. [apps/server/src/db/seedDiet.ts](../apps/server/src/db/seedDiet.ts)
   - Mantém a Tabela TACO (597 alimentos) e os alimentos complementares com fonte TBCA/rótulo, substituindo os 4 templates pessoais por uma única dieta inicial de referência (`Dieta Cutting Base (Exemplo)`), populada apenas quando o banco está vazio.
3. [apps/server/src/db/index.ts](../apps/server/src/db/index.ts)
   - Remove as rotinas legadas específicas de migração de seeds pessoais (`upgradeLegacyPlaceholderSeeds`, `replaceWrong2024SplitsWithNov2026` e `consolidateCutting1DietProgressions`), deixando a inicialização limpa e idempotente.
4. [apps/server/src/utils/weight.ts](../apps/server/src/utils/weight.ts) e [apps/server/src/__tests__/api.test.ts](../apps/server/src/__tests__/api.test.ts)
   - Higieniza exemplos de comentários e fixtures de teste para usar dados genéricos e validar os novos seeds iniciais.
