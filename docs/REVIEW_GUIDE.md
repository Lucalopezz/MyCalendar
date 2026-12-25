# Guia Passo a Passo de Revisão — Issues #2 a #8 (Branch Local `feat/v1.1-issues-2-to-8`)

Este guia substitui o roteiro da v1.0 e organiza **todas as alterações locais (ainda sem commit)** que resolvem as 7 issues abertas no GitHub (`#2`, `#3`, `#4`, `#5`, `#6`, `#7` e `#8`), em ordem recomendada de leitura para sua revisão.

---

## Mapa rápido: Issue → Onde revisar

| Issue | Título | Arquivos principais |
|---|---|---|
| **#3** | Erro ao copiar contexto/links da API de IA em HTTP | `apps/web/src/lib/clipboard.ts`, `AiShareModal.tsx`, `SummaryView.tsx` |
| **#6** | Marcação de **Vigente** padronizada para Treinos e Dieta | `migrations.ts`, `db/index.ts`, `dietRepo.ts`, `dietService.ts`, `WorkoutsModule.tsx`, `DietModule.tsx` |
| **#4** | Opção na API de contexto IA para retornar apenas vigentes | `shared/src/ai.ts`, `aiService.ts`, `aiController.ts`, `aiFormat.ts`, `AiShareModal.tsx` |
| **#2** | Seleção de treinos para comparação | `apps/web/src/components/workouts/WorkoutsModule.tsx` |
| **#5** | Camadas de escalabilidade de volume dentro do mesmo treino | `shared/src/workouts.ts`, `migrations.ts`, `workoutVolume.ts`, `workoutsRepo.ts`, `workoutsService.ts`, `workoutsController.ts`, `workoutsRoutes.ts`, `workoutLayers.ts`, `VolumeLayersModal.tsx`, `WorkoutsModule.tsx` |
| **#7** | Refeições equivalentes (substitutivas) dentro da mesma dieta | `shared/src/diet.ts`, `migrations.ts`, `dietRepo.ts`, `nutrition.ts`, `dietService.ts`, `DietModule.tsx` |
| **#8** | Escalabilidade e histórico/timeline de progressões na mesma dieta | `shared/src/diet.ts`, `migrations.ts`, `dietRepo.ts`, `nutrition.ts`, `dietService.ts`, `dietController.ts`, `dietRoutes.ts`, `DietProgressionModal.tsx`, `DietTimelineModal.tsx`, `DietModule.tsx` |
| **Perfil** | Perfil corporal + Mifflin-St Jeor + monitoramento diário de peso + importação em lote | `shared/src/profile.ts`, `migrations.ts` (`005`, `006`), `utils/energy.ts`, `utils/weight.ts`, `profileRepo.ts`, `profileService.ts`, `profileController.ts`, `profileRoutes.ts`, `web/lib/energy.ts`, `ProfileModal.tsx`, `WeightTrackerPanel.tsx`, `App.tsx` |

---

## Passo 1 — Contratos Compartilhados (`packages/shared`)

Comece conferindo os tipos e schemas Zod que definem o contrato entre backend e frontend:

1. [packages/shared/src/workouts.ts](../packages/shared/src/workouts.ts) — Novos schemas e tipos de **Camadas de Volume** (`WorkoutLayerAction`, `WorkoutLayerItem`, `WorkoutVolumeLayer`, `CreateWorkoutLayerInput`, `UpdateWorkoutLayerInput`), campo `activeLayerId` em `WorkoutPlan` e `baseVolume` + `activeLayerName` em `WorkoutPlanWithVolume` (**#5**).
2. [packages/shared/src/diet.ts](../packages/shared/src/diet.ts) — Campo `active` (dieta vigente, **#6**), `DietMealAlternative` com `deltaFromPrimary` (**#7**), `DietTemplateRevision` com `deltaFromPrevious`, `CreateDietProgressionInput`, `RestoreDietRevisionInput` e `currentStageLabel` (**#8**).
3. [packages/shared/src/ai.ts](../packages/shared/src/ai.ts) — Filtros `AiDietQueryOptions` e `AiContextQueryOptions` (`activeOnly`, **#4**), resumo do perfil (`AiProfileSummary`) e resumos de camadas de volume, dieta vigente, refeições equivalentes e timeline nos snapshots de IA.
4. [packages/shared/src/profile.ts](../packages/shared/src/profile.ts) — Contratos do perfil corporal (`UserProfile`, `UpdateUserProfileInput`, `CalorieGoalSuggestion`) e presets compartilhados de fator de atividade (`ACTIVITY_LEVEL_PRESETS`).

---

## Passo 2 — Banco de Dados SQLite & Migration `004`

1. [apps/server/src/db/migrations.ts](../apps/server/src/db/migrations.ts) — Nova migration **`004_vigente_layers_diet_evolution`**, 100% aditiva e segura para o seu banco `data/meu-espaco.db` existente:
   - `workout_plans.active_layer_id`, `workout_plan_layers` e `workout_layer_items` (**#5**).
   - `diet_templates.active` e `diet_templates.current_stage_label` (**#6**, **#8**).
   - `diet_meal_alternatives` e `diet_meal_alternative_items` (**#7**).
   - `diet_template_revisions` com snapshot JSON imutável e totais indexados (**#8**).
   - Migration **`005_user_profile_mifflin`**: cria tabela `user_profile` (sexo, idade, altura, fator de atividade, objetivo, treinos/sem, cardios/sem, passos/dia), mantendo `nutrition_goals.body_weight_kg` como fonte única de peso corporal em transação.
   - Migration **`006_weight_logs`**: cria tabela `weight_logs` (`log_date`, `weight_kg` opcional/nullable, `fasting` em jejum, `notes` descrição do dia anterior) para monitoramento diário e importação em lote.
2. [apps/server/src/db/index.ts](../apps/server/src/db/index.ts) — Helper `ensureActiveDietTemplate(db)` garante que bancos já existentes tenham uma dieta vigente marcada automaticamente após migrar (priorizando `dt_inc2` caso nenhuma esteja marcada, **#6**).

---

## Passo 3 — Backend: Utilitários Puros, Repositories, Services, Controllers e Rotas

Seguindo o [AGENTS.md](../AGENTS.md), toda lógica pura de cálculo e formatação está em `apps/server/src/utils/` com docblocks JSDoc, mantendo os Services limpos:

### Treinos — Camadas de Volume (#5)
1. [apps/server/src/utils/workoutVolume.ts](../apps/server/src/utils/workoutVolume.ts) — Nova função pura `applyVolumeLayersToPlan(plan, targetLayerId)` que aplica cumulativamente as camadas (somando séries em exercícios da base com `add_sets` e inserindo exercícios extras com `add_exercise`) sem duplicar a rotina base.
2. [apps/server/src/repositories/workoutsRepo.ts](../apps/server/src/repositories/workoutsRepo.ts) — Carregamento em lote `loadAllLayersMap`, persistência de `active_layer_id` e CRUD de camadas (`createLayer`, `updateLayer`, `deleteLayer` limpando `active_layer_id` quando a camada ativa é excluída).
3. [apps/server/src/services/workoutsService.ts](../apps/server/src/services/workoutsService.ts) — Hidratação de `volume` (camada ativa) + `baseVolume` (Camada 1 Base) + `activeLayerName`, validação de `createLayer`/`updateLayer` e clonagem das camadas em `duplicatePlan`.
4. [apps/server/src/controllers/workoutsController.ts](../apps/server/src/controllers/workoutsController.ts) e [apps/server/src/routes/workoutsRoutes.ts](../apps/server/src/routes/workoutsRoutes.ts) — Novas rotas:
   - `POST /api/workouts/plans/:planId/layers`
   - `PATCH/PUT/DELETE /api/workouts/layers/:layerId`
   - `GET /api/workouts/plans/:id/volume?layerId=base|<id>`

### Dieta — Vigente (#6), Refeições Equivalentes (#7) e Timeline de Progressões (#8)
1. [apps/server/src/utils/nutrition.ts](../apps/server/src/utils/nutrition.ts) — `diffNutrients`, `hydrateMealItems` reutilizado entre principal e alternativas (garantindo que **alternativas nunca somam nos totais diários**), `deltaFromPrimary` e `hydrateRevisions` com `deltaFromPrevious` cronológico.
2. [apps/server/src/repositories/dietRepo.ts](../apps/server/src/repositories/dietRepo.ts) — Ordenação por `active DESC`, exclusividade de apenas 1 dieta vigente por transação, persistência de `diet_meal_alternatives`/`diet_meal_alternative_items` e `addRevision`/`deleteRevision`.
3. [apps/server/src/services/dietService.ts](../apps/server/src/services/dietService.ts) — `createProgression` (salva automaticamente a Etapa #1 base antes de gravar a nova etapa caso seja a primeira progressão), `restoreRevision` (restaura refeições + alternativas criando uma nova entrada na timeline sem apagar o histórico) e preservação de alternativas quando `PATCH` omite o campo `alternatives`.
4. [apps/server/src/controllers/dietController.ts](../apps/server/src/controllers/dietController.ts) e [apps/server/src/routes/dietRoutes.ts](../apps/server/src/routes/dietRoutes.ts) — Novas rotas:
   - `POST /api/diet/templates/:id/progressions`
   - `POST /api/diet/templates/:id/revisions/:revisionId/restore`
   - `DELETE /api/diet/templates/:id/revisions/:revisionId`

### Perfil Corporal, Gasto Energético (Mifflin-St Jeor) & Monitoramento de Peso
1. [apps/server/src/utils/energy.ts](../apps/server/src/utils/energy.ts) — Funções puras `calculateMifflinStJeorBmr`, `calculateTdee`, `buildCalorieGoalSuggestions` (6 objetivos com calorias e `g/kg`) e `recommendActivityFactor`.
2. [apps/server/src/utils/weight.ts](../apps/server/src/utils/weight.ts) — Parser puro `parseWeightLogLine` / `parseWeightLogsBulkText` (formato `DD/MM - peso - observação` e dias sem pesagem) + `computeWeightStats` (média móvel 7d, tendência semanal, mín/máx).
3. [apps/server/src/repositories/profileRepo.ts](../apps/server/src/repositories/profileRepo.ts) — Persistência transacional sincronizando `user_profile` + `nutrition_goals` + CRUD/importação em lote de `weight_logs`.
4. [apps/server/src/services/profileService.ts](../apps/server/src/services/profileService.ts), [profileController.ts](../apps/server/src/controllers/profileController.ts) e [profileRoutes.ts](../apps/server/src/routes/profileRoutes.ts) — Rotas `/api/profile` e `/api/profile/weights` (`/import`, `PATCH`, `DELETE`) emitindo SSE.

### API de Consulta para IA — Vigentes & Novos Campos (#4)
1. [apps/server/src/services/aiService.ts](../apps/server/src/services/aiService.ts) — Suporte a `activeOnly` em `getDietSnapshot` e `getFullContext`, aplicando também a camada de volume ativa em `getWorkoutsSnapshot` e expondo equivalentes + timeline da dieta.
2. [apps/server/src/utils/aiFormat.ts](../apps/server/src/utils/aiFormat.ts) — Markdown atualizado com tags `[VIGENTE]`, camada de volume ativa, seções de *Opção equivalente* e *Histórico / Timeline de progressões*.
3. [apps/server/src/controllers/aiController.ts](../apps/server/src/controllers/aiController.ts) — Aceita `?activeOnly=true`, `?currentOnly=true` ou `?vigente=true` em `/api/ai/context(.md)`, `/api/ai/workouts(.md)` e `/api/ai/diet(.md)`.

---

## Passo 4 — Frontend React (`apps/web`)

### Perfil Corporal & Mifflin-St Jeor no Cabeçalho
1. [apps/web/src/lib/energy.ts](../apps/web/src/lib/energy.ts) — Espelho puro do cálculo de Mifflin-St Jeor no cliente para feedback instantâneo enquanto edita.
2. [apps/web/src/components/ui/ProfileMenu.tsx](../apps/web/src/components/ui/ProfileMenu.tsx) — Menu suspenso no ícone **Perfil** em [App.tsx](../apps/web/src/App.tsx) separando o acesso rápido a **Monitoramento de peso** (`WeightModal`) e **Gasto energético e metas** (`ProfileModal`).
3. [apps/web/src/components/ui/ProfileModal.tsx](../apps/web/src/components/ui/ProfileModal.tsx) — Modal focado em dados corporais, guia prático de fator de atividade, cálculo Mifflin-St Jeor e 6 sugestões de objetivo.
4. [apps/web/src/components/ui/WeightModal.tsx](../apps/web/src/components/ui/WeightModal.tsx) e [WeightTrackerPanel.tsx](../apps/web/src/components/ui/WeightTrackerPanel.tsx) — Modal dedicado ao monitoramento diário de peso com KPIs, gráfico interativo de **Área + Tendência (média 7d) + Pontos diários** (com filtro `14d/30d/90d/Tudo` e inspeção por toque), registro rápido com peso opcional/em jejum e importação em lote (`DD/MM - peso - nota`).
5. [apps/web/src/components/ui/MobileCollapsibleToolbar.tsx](../apps/web/src/components/ui/MobileCollapsibleToolbar.tsx) — Sub-navbar recolhível no celular (`< md`) aplicada em Treinos, Dieta e Calendário com botão *"Recolher barra"* / *"Opções"* para liberar espaço vertical de leitura.

### Clipboard seguro em HTTP (#3) e Modal IA (#4)
1. [apps/web/src/lib/clipboard.ts](../apps/web/src/lib/clipboard.ts) — Helper `copyTextToClipboard`: usa `navigator.clipboard.writeText` apenas em contexto seguro (`HTTPS` / `localhost`) e faz fallback automático com `<textarea>` + `document.execCommand('copy')` em acesso via IP HTTP da rede local/Tailscale.
2. [apps/web/src/components/ui/AiShareModal.tsx](../apps/web/src/components/ui/AiShareModal.tsx) — Usa `copyTextToClipboard` com área de cópia manual de último recurso + toggle **"Apenas treino e dieta vigentes"** (`?activeOnly=true`, ligado por padrão).
3. [apps/web/src/components/calendar/SummaryView.tsx](../apps/web/src/components/calendar/SummaryView.tsx) — Também migrado para `copyTextToClipboard`.
4. [apps/web/src/lib/api.ts](../apps/web/src/lib/api.ts) — Novos métodos de API tipados para camadas (`createLayer`, `updateLayer`, `deleteLayer`) e progressões/revisões (`createProgression`, `restoreRevision`, `deleteRevision`).

### Treinos — Seleção de Comparação (#2), Camadas de Volume (#5) e Vigente (#6)
1. [apps/web/src/lib/workoutLayers.ts](../apps/web/src/lib/workoutLayers.ts) — Helper puro `buildEffectiveSessionsForPlan` que monta as sessões da camada ativa com metadados visuais (`setsDeltaFromBase`, `addedByLayerName`).
2. [apps/web/src/components/workouts/VolumeLayersModal.tsx](../apps/web/src/components/workouts/VolumeLayersModal.tsx) — Modal para criar/editar/excluir camadas de volume dentro do plano (somar séries em exercícios da base ou adicionar exercícios extras por sessão).
3. [apps/web/src/components/workouts/WorkoutsModule.tsx](../apps/web/src/components/workouts/WorkoutsModule.tsx):
   - **#2:** Barra de seleção de divisões na aba **Comparar divisões** (chips selecionáveis, atalhos *"Selecionar todas"* / *"Apenas 2"* e aviso se < 2 selecionadas).
   - **#5:** Barra **Camadas de volume desta rotina** (`Camada 1 — Base` + camadas criadas + `+ Nova camada`), badges `+Xs` / nome da camada nas sessões e deltas `+X` ao lado de cada grupamento muscular no painel de volume.
   - **#6:** Terminologia padronizada para **Vigente** e *"Definir como vigente"*.

### Dieta — Vigente (#6), Refeições Equivalentes (#7) e Timeline (#8)
1. [apps/web/src/components/diet/DietProgressionModal.tsx](../apps/web/src/components/diet/DietProgressionModal.tsx) — Modal **"Nova progressão / aporte"** que salva automaticamente a etapa anterior na timeline e abre a nova etapa dentro da mesma dieta.
2. [apps/web/src/components/diet/DietTimelineModal.tsx](../apps/web/src/components/diet/DietTimelineModal.tsx) — Modal **Timeline de progressões** com histórico cronológico, deltas `Δ kcal / P / C / G` entre etapas, expansão de detalhes e botão **Restaurar**.
3. [apps/web/src/components/diet/DietModule.tsx](../apps/web/src/components/diet/DietModule.tsx):
   - **#6:** Badge **Vigente** + botão *"Definir como vigente"* (alinhado com Treinos).
   - **#7:** Abas por refeição (`Principal` | `Opção equivalente` | `+ Equivalente`), delta de calorias em relação à principal, edição independente de itens na opção equivalente e banner de simulação do dia sem somar em duplicidade.
   - **#8:** Botões **Nova progressão** e **Timeline (N)** + badge da etapa atual.

---

## Passo 5 — Testes Automatizados

- [apps/server/src/__tests__/api.test.ts](../apps/server/src/__tests__/api.test.ts) — Suíte ampliada para **11 testes** cobrindo:
  - Monitoramento de peso, dias sem pesagem, flag `fasting` (em jejum), importação em lote no formato `DD/MM - peso - observação`, sincronização com peso atual do Perfil e exposição no `/api/ai/diet.md`.
  - Cálculo exato da fórmula Mifflin-St Jeor, sincronização `user_profile` ↔ `nutrition_goals` (fonte única) e exposição na API de IA.
  - Criação/ativação/cálculo/exclusão de camadas de volume (**#5**).
  - Troca exclusiva de dieta vigente (**#6**).
  - Filtros `/api/ai/diet?activeOnly=true` e `/api/ai/context?currentOnly=true` (**#4**).
  - Refeições equivalentes sem inflar totais diários (**#7**).
  - Criação de progressão com snapshot automático da base, cálculo de `deltaFromPrevious` e restauração preservando a timeline (**#8**).

---

## Checklist Prático para Testar Amanhã

1. **Issue #3 (Clipboard via HTTP):** acesse via `http://<ip-do-homelab>:8095` no PC ou celular, abra **IA** no topo e clique em **Copiar resumo** e nos botões de copiar link — deve copiar sem erro `navigator.clipboard is undefined`.
2. **Issue #6 (Vigente em Treinos e Dieta):** marque um treino e uma dieta como **Vigente** e confirme o destaque visual consistente nos dois módulos.
3. **Issue #4 (API IA só vigentes):** no modal **IA**, deixe marcado *"Apenas treino e dieta vigentes"*, clique em **Abrir** em `Contexto completo` e confirme que vêm apenas o treino vigente e a dieta vigente.
4. **Issue #2 (Comparar treinos selecionados):** em **Treinos → Comparar divisões**, desmarque e marque divisões específicas nos chips do topo.
5. **Issue #5 (Camadas de volume):** em **Treinos → Planos e volume**, clique em `+ Nova camada`, some `+1` série em um exercício da base e adicione um exercício extra; alterne entre `Camada 1 — Base` e `Camada 2` e veja as sessões e os deltas de volume recalcularem na hora.
6. **Issue #7 (Refeições equivalentes):** em **Dieta → Dietas**, clique em `+ Equivalente` dentro de uma refeição, adicione alimentos e confirme que o total principal da dieta não dobra, enquanto o banner mostra a simulação com a substituição selecionada.
7. **Issue #8 (Timeline de progressões):** em **Dieta → Dietas**, clique em **Nova progressão**, registre uma nova etapa, altere algum alimento, registre outra etapa e abra **Timeline** para ver os deltas cronológicos e testar o **Restaurar**.
8. **Perfil (Mifflin-St Jeor):** clique no ícone **Perfil** no cabeçalho, preencha seus dados + treinos/cardios/passos, veja o fator sugerido, escolha um objetivo (ex.: Cutting moderado ou Manutenção), salve com *"Aplicar sugestão"* marcado e confirme na aba **Dieta** e no modal **IA** que peso, meta calórica, TMB e GET estão 100% sincronizados.
