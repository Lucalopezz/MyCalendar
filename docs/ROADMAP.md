# Roadmap & Arquitetura — Meu Espaço

Este documento registra a arquitetura definitiva e o plano de entregas do **Meu Espaço** (evolução do antigo `MyCalendar`) — um **hub pessoal self-hosted** no home lab conectando **Calendário/Rotinas + Treinos + Dieta** em uma única aplicação leve, offline-first e integrável via API REST + SSE.

---

## Decisões Arquiteturais Fechadas

| Dimensão | Decisão |
|---|---|
| **Identidade** | **Meu Espaço** (`meu-espaco`) — single-user sem login (rede local / Tailscale) |
| **Repositório** | Monorepo leve com **pnpm workspaces** (`packages/shared`, `apps/server`, `apps/web`) |
| **Backend** | **Node.js 24 + TypeScript** (HTTP nativo sem framework pesado) + **Zod** + SSE (`/api/events`) |
| **Banco de Dados** | **SQLite** via `node:sqlite` nativo (zero dependências compiladas, `FTS5` nativo) em `data/meu-espaco.db` |
| **Migração & Backup** | Importação automática única de `data/routines.json` no 1º boot + backups periódicos automáticos (`VACUUM INTO`) em `data/backups/` |
| **Frontend** | **React + TypeScript + Vite + Tailwind CSS** + primitivos acessíveis (Radix) — build estático servido pelo próprio backend |
| **Deploy (Home Lab)** | **Docker Compose** (Node 24 Alpine + `pnpm`), porta `8095` (configurável via `.env`), volume persistente em `./data` |

---

## Etapas de Entrega (MVP Completo)

### Etapa 1 — Base Modular & Calendário (Paridade 100%)
- Monorepo `pnpm` (`packages/shared`, `apps/server`, `apps/web`).
- Backend modular em `routes/`, `controllers/`, `services/`, `repositories/` e `db/` (migrations SQL versionadas).
- 100% de paridade funcional com o `MyCalendar`:
  - **Comparar** (templates lado a lado, barras por categoria, tempo ocupado/livre, duplicação rápida).
  - **Semana** (Seg–Dom com indicador *HOJE*, barra de templates arrastáveis e clique para aplicar em Hoje).
  - **Resumo** (cards, matriz comparativa e cópia em Markdown).
  - Drag & drop de blocos (mover, `Alt` para duplicar, resize top/bottom, encaixe 5/10/15/30 min, zoom, blocos opcionais tracejados, Banco de Tarefas, `Ctrl+Z`, tema Claro/Escuro, impressão/PDF A4 paisagem).
  - API REST retrocompatível + SSE em tempo real.
- Shell de navegação principal por abas: **Calendário**, **Treinos**, **Dieta**.

### Etapa 2 — Módulo de Treinos (Planejamento e Volume)
- **Foco:** planejamento e análise estrutural de volume semanal (complementar a apps de registro ao vivo de séries/cargas).
- **Grupamentos musculares granulares (hipertrofia):** Peito, Dorsais, Upper Back / Trapézio, Deltóide Anterior, Deltóide Lateral, Deltóide Posterior, Bíceps, Tríceps, Antebraço, Quadríceps, Posterior de Coxa, Glúteos, Adutores, Panturrilha, Abdômen e Lombar — todos com **faixas-alvo semanais editáveis**.
- **Catálogo de exercícios pré-populado:** lista consolidada do histórico de treinos (~119 exercícios entre já realizados e adicionais), sem dependência de imagens externas, com músculo primário (`1.0`), músculos secundários (`0.5` padrão, editável por exercício), carga base, séries e faixa de repetições.
- **Planos / Divisões & Sessões:** criar, duplicar e comparar divisões (*Upper/Lower*, *ABC*, *Deload*) com sessões (*Treino A/B/C...*) alocadas na semana.
- **Análise de Volume:** cálculo automático por sessão e total semanal por músculo, com alternância na interface entre **"Total Fracionado (1.0 + 0.5)"** e **"Só Direto (1.0)"**.
- *Fora do MVP:* estimativa de gasto calórico por sessão.

### Etapa 3 — Módulo de Dieta (Tabela TACO + Receitas + Templates)
- **Base nutricional offline:** **Tabela TACO (4ª edição — UNICAMP, 597 alimentos)** embarcada e indexada com SQLite `FTS5` para busca instantânea 100% offline.
- **Alimentos personalizados & Receitas/Marmitas compostas:** cadastro de itens fora da TACO (ex.: *Whey*, suplementos) e receitas compostas que somam automaticamente macros/kcal dos ingredientes.
- **Perfil & Metas:** peso corporal e metas diárias em `kcal` e `g/kg` (proteína, carboidrato, gordura, fibras).
- **Múltiplos templates comparáveis:** *Cutting*, *Reverse Diet*, *Manutenção*, *Bulking*, estruturados em refeições nomeadas com gramagens, macros por refeição e comparação lado a lado.

### Etapa 4 — Integração Calendário ↔ Treino ↔ Dieta (Híbrido Pragmático)
- Cada **Template de Dia** (Calendário) pode definir `dayType` (*Treino*, *Cardio*, *Descanso*, *Personalizado*) e uma **dieta padrão**.
- Na aba **Semana**, cada dia (Seg–Dom) pode vincular a **sessão de treino específica** (ex.: Seg = *Treino A*, Qua = *Treino B*, Sex = *Treino C*) e opcionalmente sobrescrever a dieta do dia.
- Cada refeição aceita horário sugerido para compor a **Visão Unificada do Dia** (grade de horários + treino do dia + refeições organizadas por horário + resumo de preparo).
- Tudo exposto via API REST + SSE.
