# Orientações para Agentes — Meu Espaço

## Contexto e estado atual

O **Meu Espaço** é um hub pessoal self-hosted para home lab que integra quatro módulos em um único aplicativo web responsivo (desktop e celular):

1. **Calendário & Rotinas**: templates de dias (treino, cardio, descanso, estudo), comparação lado a lado, planejamento semanal, banco de tarefas arrastáveis, resumo e impressão A4 paisagem.
2. **Treinos**: planos e divisões semanais, marcação de treino **Vigente**, camadas de escalabilidade de volume, sessões, catálogo offline de exercícios, cálculo de volume semanal **Total Fracionado** (`1.0×` primário + `0.5×` secundário) e **Só Direto** (`1.0×`), faixas alvo editáveis por grupamento e comparação seletiva entre divisões.
3. **Dieta & Nutrição**: templates de dieta (com marcação **Vigente**), refeições com opções equivalentes/substitutivas, timeline de progressões com restauração, busca instantânea offline via SQLite FTS5 na Tabela TACO (4ª Ed., 597 alimentos) + alimentos complementares com fonte oficial citada (TBCA USP / rótulo do fabricante), receitas/marmitas compostas, metas por kg corporal, comparador de dietas e tabela de substituições automáticas.
4. **Perfil Corporal & Monitoramento de Peso**: cálculo de gasto energético via fórmula de Mifflin-St Jeor como fonte única da verdade, registro diário de peso (com jejum, observações e importação em lote) e gráfico interativo de evolução/média móvel de 7 dias.

Consulte [README.md](README.md), [docs/ROADMAP.md](docs/ROADMAP.md), [docs/BACKUP_GDRIVE.md](docs/BACKUP_GDRIVE.md), [docs/REVIEW_GUIDE.md](docs/REVIEW_GUIDE.md) e [docs/versionamento.md](docs/versionamento.md) conforme a tarefa.

## Arquitetura do monorepo

- **`packages/shared`**: contratos TypeScript e schemas Zod compartilhados entre backend e frontend (`calendar.ts`, `workouts.ts`, `diet.ts`, `profile.ts`, `integration.ts`, `ai.ts`). Toda definição de tipo de entrada (`*Input`), filtro (`*Filters`, `*Options`) e DTO de domínio vive aqui.
- **`apps/server`**: API HTTP nativa em Node 24 + TypeScript + SQLite (`node:sqlite`, WAL, FTS5) + SSE (`/api/events`), organizada em camadas estritas:
  - `src/routes/`: registro declarativo de rotas HTTP.
  - `src/controllers/`: parsing/validação de entrada com Zod (`parseBody`), delegação ao service, emissão SSE e resposta HTTP.
  - `src/services/`: regras de negócio e orquestração entre repositórios. **Cada arquivo `*Service.ts` deve conter apenas a classe `*Service`**, sem funções utilitárias soltas no topo.
  - `src/utils/`: funções puras, parsers de horário/data, cálculos de estatísticas, volume semanal, gasto energético, peso, hidratação/cálculo nutricional, formatadores (ex.: Markdown) e helpers FTS5 (`time.ts`, `calendar.ts`, `workoutVolume.ts`, `nutrition.ts`, `energy.ts`, `weight.ts`, `aiFormat.ts`, `fts.ts`).
  - `src/repositories/`: acesso exclusivo ao SQLite (queries, transações e mapeamento de linhas).
  - `src/http/`: infraestrutura HTTP (`router.ts`, `errors.ts`, `sse.ts`, `utils.ts`).
  - `src/db/`: conexão, migrações, backup `VACUUM INTO`, importação legada e seeds idempotentes.
- **`apps/web`**: SPA em React 19 + TypeScript + Vite + Tailwind CSS v4 + Radix Dialog, servida em produção pelo próprio servidor Node, organizada por responsabilidade:
  - `src/hooks/`: custom hooks que concentram estado, chamadas de API, efeitos de sincronização e handlers (`useCalendarModule.ts`, `useWorkoutsModule.ts`, `useDietModule.ts`, `useEnergyProfile.ts`, `useWeightTracker.ts`).
  - `src/lib/`: cliente HTTP (`api.ts`) e funções puras de formatação, cálculo, gráfico e utilitários (`time.ts`, `energy.ts`, `weightChart.ts`, `workoutLayers.ts`, `workoutVolumeMeta.ts`, `dietHelpers.ts`, `clipboard.ts`).
  - `src/components/<modulo>/`: componentes visuais coesos (`calendar/`, `workouts/`, `diet/`, `profile/`, `ui/`) seguindo rigorosamente o padrão de **um componente/página por arquivo**.
- **Infraestrutura**: Docker multi-stage (`Dockerfile` + `Dockerfile.backup` + `docker-compose.yml`), rodando na porta `8095` com persistência em `./data:/app/data` e container sidecar `meu-espaco-backup` para backup diário automático no Google Drive via `rclone`.

## Escolhas do produto e domínio

- **Idioma e texto**: documentação, comentários de código e toda a interface são em **português (pt-BR)**. Identificadores de código (variáveis, tipos, funções, rotas) usam inglês.
- **Capitalização na interface**: iniciar títulos, rótulos, botões e mensagens com letra maiúscula usando capitalização de frase, sem abusar de `ALL CAPS` ou rótulos truncados.
- **Desktop e mobile-first**: toda tela deve ser confortável no celular (sem rolagem horizontal involuntária, alvos de toque confortáveis, modais como bottom sheet no mobile, sub-barra recolhível e navegação inferior dedicada em telas pequenas) sem perder a densidade produtiva no desktop.
- **Dados reais preservados em produção**: nunca sobrescrever nem descartar os dados do usuário em `data/routines.json` ou `data/meu-espaco.db`, nem reintroduzir dados fictícios no banco local em produção. Alterações de seed/migração devem ser cirúrgicas e idempotentes.
- **Privacidade em documentação, exemplos e placeholders**: **nunca incluir dados pessoais reais do usuário** (nome próprio, usuário de sistema, endereço Tailscale/IP real, rotina pessoal específica, anotações pessoais de peso ou nomes próprios de terceiros) em arquivos versionados de documentação (`README.md`, `docs/*.md`, `AGENTS.md`), exemplos (`data/routines.example.json`, `.env.example`) ou placeholders de interface. Use sempre dados coringa/fictícios (ex.: `usuario@servidor`, `Seu nome`, `Dia de Treino`, `75.0 kg`, `jantar fora ontem`), mantendo dados reais apenas no banco local em produção (e mocks/testes conforme necessário).
- **Catálogo de exercícios sem imagens externas**: exibir apenas nome, grupamento primário/secundário, equipamento e notas — nunca buscar imagens da internet.
- **Fontes nutricionais citadas**: todo alimento usado nas dietas deve existir na Tabela TACO offline ou possuir fonte oficial explicitamente citada no campo `notes` (ex.: TBCA USP com código de registro ou rótulo oficial do fabricante).

## Regras de código, tipagem e organização

### Separação de responsabilidades
- **Nunca misturar funções auxiliares, parsers, formatadores ou cálculos puros dentro de arquivos de Service ou Controller.** Extraia essas funções para módulos dedicados em `apps/server/src/utils/` (ou `apps/web/src/lib/` no frontend) e importe-as onde forem usadas.
- **No frontend React, mantenha rigorosamente um componente/página por arquivo** e separe a lógica de estado/orquestração/API em custom hooks (`apps/web/src/hooks/`) e cálculos puros em `apps/web/src/lib/`. Os arquivos `*Module.tsx` devem atuar apenas como composição limpa de layout, subcomponentes e modais.

### Tipagem nomeada (sem objetos inline grandes)
- **Sempre crie um tipo ou interface nomeada** quando um método, função, cliente de API ou callback de componente receber um objeto com vários atributos (ou estrutura aninhada).
- Tipos de entrada da API e filtros compartilhados ficam em `packages/shared/src/` (ex.: `PutStateInput`, `CreateRoutineInput`, `UpdateWorkoutPlanInput`, `FoodSearchOptions`, `UpdateWeekDayIntegrationInput`).
- Payloads e props específicos de componentes/hooks React ficam exportados como interfaces nomeadas no próprio arquivo (ex.: `SaveBlockPayload`, `MoveOrResizeBlockOptions`, `SaveSessionPayload`).
- Evite repetir assinaturas inline como `(body: { ... })` ou `onSave: (payload: { ... }) => void`.

### Docblocks e comentários
- **Todas as funções auxiliares, utilitárias, parsers, formatadores, mappers, hooks customizados e métodos privados devem ter um docblock JSDoc (`/** ... */`) em português** imediatamente acima da declaração explicando claramente o que fazem, entradas/saídas relevantes e invariantes.
- **Métodos simples de rota ou CRUD óbvios** (ex.: `listRoutines`, `getPlan`, `deleteTask`) **não precisam** de docblock repetitivo. Adicione docblock em métodos de service/repository quando houver regra de negócio, precedência, clonagem com remapeamento ou operação transacional não óbvia.
- Comentários inline devem explicar o **porquê** de decisões não evidentes (ex.: mesclagem de intervalos sobrepostos, preservação de metadados em `replaceFullState`, precedência de dieta por dia) — nunca repetir o que o código já diz literalmente.

### Formatação e legibilidade
- Priorize leitura clara: quebre objetos, assinaturas, condicionais e JSX extensos em múltiplas linhas bem indentadas.
- Antes de concluir qualquer alteração, valide obrigatoriamente:
  - `pnpm typecheck`
  - `pnpm build`
  - `pnpm test`

## Fluxo de mudanças, commits e releases

A branch `main` representa a versão estável de produção. Toda entrega entra na `main` via Pull Request — evite push direto na `main` (o workflow de release espera PR associado ao merge commit).

1. Trabalhe em uma branch descritiva (`feat/...`, `fix/...`, `refactor/...`).
2. Faça **commits granulares** (uma intenção coesa e revisável por commit), usando **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
3. Mantenha testes junto ao bloco que protegem e faça push incremental para acompanhamento.
4. Ao mergear na `main`, o workflow `.github/workflows/publicar-release.yml` cria automaticamente a tag e a GitHub Release seguindo SemVer (`X.Y.Z`, iniciando em `v1.0.0`). Veja detalhes em [docs/versionamento.md](docs/versionamento.md).
5. Não mergeie na `main` nem crie tags manualmente sem autorização explícita do usuário.
6. Não comite arquivos locais de planilha/dados pessoais soltos na raiz (como planilhas `.xlsx` de referência), `.env`, `data/rclone/` nem `data/*.db`.

## Entrega e revisão

- Na resposta final de uma entrega, apresente primeiro o resultado pronto e validado.
- Liste os arquivos relevantes em ordem lógica de revisão com links clicáveis (`file://`), explicando o que mudou e por quê.
- Informe os comandos realmente executados (`pnpm typecheck`, `pnpm build`, `pnpm test`, status do Docker e verificação na API ao vivo) e seus resultados.
