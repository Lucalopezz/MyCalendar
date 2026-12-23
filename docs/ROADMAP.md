# Roadmap & Próximos Passos

Este documento registra a visão de evolução do projeto para o futuro. A ideia central é deixar de ser apenas um calendário de rotinas e evoluir para um **hub pessoal self-hosted** no home lab, conectando **Rotina (Calendário) + Treino + Dieta** em um único lugar.

> **Status:** Ideias registradas para planejamento futuro. Antes de iniciar a implementação de cada módulo, os detalhes serão refinados em uma sessão interativa (`/grill-me`).

---

## 1. Renomear o Projeto e Repositório

- **Mudança de identidade:** renomear `MyCalendar` para um nome que represente o ecossistema completo (ex.: **Meu Espaço**, *MySpace*, *LifeHub* ou nome definitivo a escolher).
- **Navegação por módulos (abas principais):**
  1. **Calendário / Rotinas** *(implementado)* — grade estilo Google Calendar, comparação lado a lado, templates arrastáveis para a semana e exportação em PDF.
  2. **Treinos** *(futuro)* — montagem de templates de treino e análise de volume por grupamento muscular.
  3. **Dieta** *(futuro)* — templates alimentares com base TACO e visão de macros/calorias por refeição.

---

## 2. Módulo de Treinos (Planejamento e Volume)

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

## 3. Módulo de Dieta (Templates + Tabela TACO)

**Foco:** montar, visualizar e comparar **estratégias alimentares** completas com precisão nutricional, sem depender de serviços externos pagos.

### Ideias principais
- **Base de alimentos (Tabela TACO):**
  - Integrar uma base local (JSON/SQLite) ou API da **Tabela TACO (UNICAMP)** rodando diretamente no servidor/home lab, garantindo busca instantânea e 100% offline.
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

## 4. Integração entre Calendário ↔ Treino ↔ Dieta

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
  - Manter todos os novos módulos expostos na **API REST** + armazenamento JSON/local legível com **SSE**, permitindo continuar criando/editando treinos, dietas e rotinas diretamente via chat.

---

## 5. Pontos para Definir na Próxima Fase (`/grill-me`)

Questões abertas para alinhar antes de codar os novos módulos:

1. **Nome definitivo** do projeto, repositório e serviço no home lab.
2. **Contagem de volume muscular:** como pontuar músculos secundários (ex.: `0.5` série por exercício composto ou apenas contagem direta no músculo primário).
3. **Fonte da Tabela TACO:** baixar dataset aberto em JSON diretamente no repositório/servidor para zero dependência externa vs. consumir API.
4. **Nível de acoplamento entre Dieta e Calendário:** vínculo manual por template de dia, vínculo por refeição ↔ bloco de horário, ou regras automáticas simples (ex.: "se treino = manhã, pós-treino = refeição X").
5. **Ordem de implementação:** começar pelo módulo de **Treinos** ou pelo módulo de **Dieta** primeiro.
