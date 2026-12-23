# Roadmap & Próximos Passos

Este documento registra a visão de evolução do projeto para o futuro. A ideia central é deixar de ser apenas um calendário de rotinas e evoluir para um **hub pessoal self-hosted** no home lab, conectando **Rotina (Calendário) + Treino + Dieta** em um único lugar.

> **Status:** Ideias registradas para planejamento futuro. Antes de iniciar a implementação de cada etapa, os detalhes serão refinados em uma sessão interativa (`/grill-me`).

---

## 1. Refatoração de Arquitetura (Base para Escalar)

Antes de adicionar os novos módulos (Treinos e Dieta), evoluir a estrutura atual (`server.js` único + JSON + Vanilla JS) para uma base modular, tipada e sustentável a longo prazo:

- **Backend em TypeScript (sem framework pesado):**
  - Manter a filosofia leve usando **Node.js + TypeScript** puro (API HTTP nativa sem frameworks pesados), porém organizado em módulos claros por domínio e responsabilidade:
    - `src/routes/` — roteamento HTTP e SSE por módulo (`calendar`, `workouts`, `diet`)
    - `src/controllers/` — validação de entrada/saída HTTP
    - `src/services/` — regras de negócio (cálculo de volume muscular, macros, estatísticas de rotina, integração treino ↔ dieta)
    - `src/repositories/` — acesso isolado ao banco de dados
    - `src/shared/` — tipos TypeScript compartilhados entre backend e frontend
- **Banco de Dados (sugestão principal: SQLite):**
  - Substituir o `routines.json` único por um banco relacional de verdade para suportar relacionamentos complexos (*Exercício ↔ Grupamentos*, *Dieta → Refeições → Alimentos TACO*, *Dia da Semana → Rotina + Treino + Dieta*).
  - **Recomendação para o home lab:** **SQLite** (arquivo único `.db`, zero container extra, baixíssimo consumo de RAM, backup trivial, suporte a migrations SQL e `FTS5` para busca instantânea na Tabela TACO).
  - **Alternativa futura:** PostgreSQL (caso um dia queira multiusuário ou centralizar com outros serviços do servidor — a camada `repositories/` facilita essa troca).
- **Frontend (sugestão: React + TypeScript + Vite):**
  - Migrar a interface para **React + TypeScript** (gerando build estático servido pelo próprio backend Node), facilitando o gerenciamento de estado reativo das 3 abas, gráficos/barras de volume de treino, busca instantânea de alimentos da TACO e reuso de tipos com o backend.

---

## 2. Renomear o Projeto e Repositório

- **Mudança de identidade:** renomear `MyCalendar` para um nome que represente o ecossistema completo (ex.: **Meu Espaço**, *MySpace*, *LifeHub* ou nome definitivo a escolher).
- **Navegação por módulos (abas principais):**
  1. **Calendário / Rotinas** *(implementado)* — grade estilo Google Calendar, comparação lado a lado, templates arrastáveis para a semana e exportação em PDF.
  2. **Treinos** *(futuro)* — montagem de templates de treino e análise de volume por grupamento muscular.
  3. **Dieta** *(futuro)* — templates alimentares com base TACO e visão de macros/calorias por refeição.

---

## 3. Módulo de Treinos (Planejamento e Volume)

**Foco:** ferramenta de **planejamento e análise estrutural** de treinos — **não** tem como objetivo substituir apps de registro ao vivo na academia (como o Hevy). O foco é montar a ficha, comparar divisões e enxergar rapidamente como o volume está distribuído.

### Ideias principais
- **Catálogo de exercícios:**
  - Cadastro de exercícios (manual pela interface ou via API/assistente a partir de uma lista).
  - Associação de cada exercício a **grupamento muscular primário** e **secundário(s)** (ex.: *Remada curvada* → Costas primário, Bíceps/Posterior de ombro secundário).
  - Campo de **carga base** de referência, séries e faixa de repetições.
- **Templates de treino:**
  - Criar, duplicar e comparar diferentes divisões/blocos (ex.: *Upper/Lower*, *ABC*, *Treino A/B/C/D*, *Semana de Deload*).
- **Análise de volume por agrupamento muscular:**
  - Resumo automático por treino e **volume semanal total** por músculo (ex.: quantas séries semanais de *Costas*, *Peito*, *Quadríceps*, *Posterior*, *Ombro*, *Braços*, etc.).
  - Destaque visual para músculos com volume abaixo ou acima da faixa-alvo.
- **Estimativa de gasto energético *(opcional / baixa prioridade)*:**
  - Estimativa aproximada de calorias gastas por sessão com base nos exercícios, séries e carga base — mantido como recurso complementar, não prioritário.

---

## 4. Módulo de Dieta (Templates + Tabela TACO)

**Foco:** montar, visualizar e comparar **estratégias alimentares** completas com precisão nutricional, sem depender de serviços externos pagos.

### Ideias principais
- **Base de alimentos (Tabela TACO):**
  - Importar a **Tabela TACO (UNICAMP)** diretamente para o banco de dados local (com busca instantânea `FTS5`), garantindo consultas rápidas e 100% offline no home lab.
  - Suporte a **alimentos/itens personalizados** que não estão na TACO (ex.: *Whey protein específico*, suplementos, receitas próprias e marmitas compostas).
- **Múltiplos templates de dieta comparáveis:**
  - Exemplos de uso:
    - *Dieta Cutting 1*, *Dieta Cutting 2*
    - *Reverse Diet 1*, *Reverse Diet Increase 2*
    - *Manutenção* / *Bulking*
  - Comparação lado a lado entre templates (total de kcal, proteínas, carboidratos, gorduras, fibras e g/kg corporal).
- **Estrutura por refeições:**
  - Organizar cada dieta em refeições nomeadas (ex.: *Pré-treino*, *Café da manhã / Pós-treino*, *Almoço*, *Café da tarde*, *Jantar*) com lista de alimentos, gramagens e macros por refeição.

---

## 5. Integração entre Calendário ↔ Treino ↔ Dieta

O grande diferencial de reunir os três módulos no mesmo sistema é **conectar o horário do dia com o treino e a alimentação**:

- **Vínculo com o horário do treino:**
  - Ajustar a distribuição das refeições conforme a janela de treino no calendário.
  - *Exemplo real:* se o template do dia coloca o treino de manhã cedo (`05:40–07:00`), o pós-treino já encaixa **Whey** pela manhã; se à tarde não há tempo para preparar outra refeição sólida, a dieta do dia contempla uma opção prática/segunda dose conforme a rotina daquele dia.
- **Associação no template de dia (Calendário):**
  - Cada template de dia (ex.: *Dia de Treino*, *Dia de Cardio*, *Dia de Descanso*, *Falta da Faculdade*) poderá referenciar opcionalmente:
    - Um **template de treino** (ou *Descanso / Cardio*)
    - Um **template de dieta** (ex.: dias de treino com mais carboidrato vs. dias de descanso)
- **Visão unificada do dia:**
  - Ao olhar para um dia da semana, enxergar os horários, qual treino acontece naquele dia e como as refeições se encaixam nas janelas livres (inclusive ajudando no bloco de *Preparar comidas do próximo dia*).
- **Continuidade AI-friendly:**
  - Manter todos os novos módulos expostos na **API REST** + **SSE**, permitindo continuar criando/editando rotinas, treinos e dietas diretamente via chat.

---

## 6. Pontos para Definir na Próxima Fase (`/grill-me`)

Questões abertas para alinhar antes de codar o refactor e os novos módulos:

1. **Banco de dados definitivo:** confirmar SQLite (nativo `node:sqlite` / `better-sqlite3`) vs. PostgreSQL (Docker).
2. **Frontend definitivo:** confirmar React + TypeScript + Vite (servido como estático pelo próprio backend Node) e biblioteca de estilo/componentes (se haverá ou CSS próprio).
3. **Nome definitivo** do projeto, repositório e serviço no home lab.
4. **Contagem de volume muscular:** como pontuar músculos secundários (ex.: `0.5` série por exercício composto ou apenas contagem direta no músculo primário).
5. **Nível de acoplamento entre Dieta e Calendário:** vínculo manual por template de dia, vínculo por refeição ↔ bloco de horário, ou regras automáticas simples (ex.: "se treino = manhã, pós-treino = refeição X").
6. **Ordem de implementação após o refactor:** começar pelo módulo de **Treinos** ou pelo módulo de **Dieta** primeiro.
