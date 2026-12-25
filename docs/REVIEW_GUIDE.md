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
