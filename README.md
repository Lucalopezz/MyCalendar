# MyCalendar

Um planejador e comparador de rotinas **self-hosted** estilo Google Calendar, feito para rodar no seu **home lab** e ser acessado do computador ou celular.

Diferente de um calendário tradicional focado em eventos pontuais, o **MyCalendar** foi pensado para quem precisa **organizar, testar e comparar rotinas do dia a dia** — criando **templates específicos de dia** e arrastando esses templates diretamente para a sua semana sempre que a rotina muda.

## Por que o MyCalendar?

No dia a dia real (faculdade, trabalho/estágio, treino, descanso, imprevistos), nem todo dia segue o mesmo cronograma. Com o MyCalendar você pode manter templates prontos para cenários recorrentes, como:

- **Dia de Treino** (academia + faculdade + estágio)
- **Dia de Cardio** (corrida/cardio matinal + compromissos)
- **Dia de Descanso** (sem treino, +1h de sono)
- **Falta da Faculdade** (manhã livre para projetos, estudo ou descanso)
- **Falta do Serviço / Folga** (tarde livre reorganizada em segundos)
- **Compromissos quinzenais** (ex.: quarta-feira com psicólogo e saída antecipada)
- **Fim de Semana**

Basta **arrastar o template desejado para o dia atual (ou qualquer dia da semana)** para reorganizar seu cronograma inteiro em um movimento, ou colocar vários templates **lado a lado** no mesmo eixo de horário para comparar como seu tempo está sendo distribuído.

## Funcionalidades

- **Grade estilo Google Calendar:** visualização hora a hora (configurável), encaixe de 5/10/15/30 min, linha de horário atual, marcadores de *Acordar* e *Dormir*, e layout automático para blocos sobrepostos.
- **Comparação de rotinas lado a lado (`Comparar`):** marque ou desmarque templates na barra lateral para comparar cronogramas no mesmo eixo de horário, ou duplique uma rotina para testar variações (*Plano A vs. Plano B*).
- **Templates arrastáveis na Semana (`Semana`):** arraste qualquer template de dia (da barra superior ou da barra lateral) diretamente sobre *Segunda* a *Domingo* — ou clique em um template na barra para aplicar instantaneamente em **Hoje**.
- **Edição direta com Drag & Drop:**
  - Arraste blocos verticalmente para mudar o horário ou horizontalmente para mover entre rotinas (segure `Alt` ao arrastar para **copiar**).
  - Puxe a borda superior ou inferior para redimensionar a duração.
  - Arraste blocos prontos do **Banco de Tarefas** (ex.: *Estudar 1h/2h*, *Academia*, *Cardio*, *Marmitas*) para dentro de qualquer janela livre.
  - Marque blocos como **Opcional** (exibidos com borda tracejada, ideal para estudos em semana de prova).
  - Histórico de **Desfazer (`Ctrl+Z`)**.
- **Resumo & Comparação (`Resumo`):** cards e matriz comparando total de horas por categoria e tempo livre em cada rotina, com cópia rápida em Markdown.
- **Exportação para PDF / Impressão:** botão **PDF / Imprimir** com layout dedicado em paisagem (A4), mantendo cores, legenda e alinhamento exato da grade.
- **Tema Claro e Escuro** + interface responsiva para celular e desktop.
- **API REST + Sincronização em Tempo Real (SSE):** altere rotinas via API, scripts ou assistente de IA e veja a página aberta no PC e no celular atualizar ao vivo sem recarregar.

## Stack e Arquitetura

Construído propositalmente com **zero dependências externas** para ser ultra leve (~50 MB RAM), rápido e fácil de manter em qualquer servidor ou home lab:

- **Backend:** Node.js (v18+, testado no v22) usando apenas módulos nativos (`node:http`, `node:fs`, `node:path`, `node:crypto`).
- **Armazenamento:** arquivo JSON legível em `data/routines.json` (criado automaticamente a partir de `data/routines.example.json` na primeira execução), com gravação atômica e backups periódicos em `data/backups/`.
- **Tempo real:** Server-Sent Events (`GET /api/events`).
- **Frontend:** HTML5 + CSS3 + JavaScript (Vanilla), Pointer Events para drag/resize e variáveis CSS para sincronizar zoom e impressão em PDF.

## Como rodar no seu Home Lab

### 1. Clonar e iniciar

```bash
git clone git@github.com:Lucalopezz/MyCalendar.git
cd MyCalendar
PORT=8095 node server.js
```

Acesse `http://localhost:8095` (ou o IP / Tailscale do seu servidor).

> Na primeira execução, `data/routines.example.json` é copiado automaticamente para `data/routines.json` (ignorado pelo Git para não misturar seus horários pessoais com o código).

### 2. Rodar como serviço `systemd` (Linux)

Crie `~/.config/systemd/user/rotinas.service`:

```ini
[Unit]
Description=MyCalendar - Planejador e Comparador de Rotinas
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=%h/Programacao/rotinas
Environment=PORT=8095
Environment=HOST=0.0.0.0
ExecStart=/usr/bin/node %h/Programacao/rotinas/server.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
```

Ative e inicie:

```bash
systemctl --user daemon-reload
systemctl --user enable --now rotinas.service
```

## API REST

Todos os endpoints de escrita notificam automaticamente os clientes conectados via SSE (`/api/events`).

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/health` | Status do serviço |
| `GET` | `/api/state` | Estado completo (rotinas + estatísticas, categorias, banco de tarefas, semana e configurações) |
| `PUT` | `/api/state` | Substitui o estado completo |
| `GET` | `/api/export/summary` | Resumo em Markdown de todas as rotinas |
| `GET` | `/api/routines` | Lista templates de rotina com horas calculadas por categoria |
| `POST` | `/api/routines` | Cria um novo template de rotina |
| `PATCH` | `/api/routines/:id` | Atualiza metadados ou blocos de uma rotina |
| `DELETE` | `/api/routines/:id` | Remove uma rotina |
| `POST` | `/api/routines/:id/duplicate` | Duplica uma rotina (`{"name": "..."}`) |
| `POST` | `/api/routines/:id/blocks` | Adiciona bloco (`{"title","start":"05:40","end":"07:00","categoryId","notes","optional"}`) |
| `PATCH` | `/api/routines/:id/blocks/:blockId` | Edita um bloco (ou move entre rotinas com `targetRoutineId`) |
| `DELETE` | `/api/routines/:id/blocks/:blockId` | Remove um bloco |
| `GET` / `POST` / `DELETE` | `/api/tasks` / `/api/tasks/:id` | Gerencia o banco de tarefas arrastáveis |
| `PUT` | `/api/week` | Define qual template aplica em cada dia (`seg`..`dom`) |
| `PUT` | `/api/settings` | Atualiza grade (`startHour`, `endHour`, `wakeTime`, `sleepTime`, `snapMinutes`, `hourHeight`) |
| `GET` | `/api/events` | Stream SSE (`state-updated`) |

### Exemplo rápido com `curl`

```bash
# Aplicar o template "Dia de Cardio" na quinta-feira
curl -X PUT http://localhost:8095/api/week \
  -H 'Content-Type: application/json' \
  -d '{"qui": "rt_cardio"}'

# Adicionar um bloco de estudo na rotina padrão
curl -X POST http://localhost:8095/api/routines/rt_padrao/blocks \
  -H 'Content-Type: application/json' \
  -d '{"title":"Revisão de Prova","start":"19:30","end":"21:00","categoryId":"estudo","optional":true}'
```

## Próximos Passos (Roadmap)

O projeto tem planos de evoluir para um hub pessoal integrado no home lab (com possível renomeação para **Meu Espaço**), adicionando abas de **Treinos** (planejamento e análise de volume muscular) e **Dieta** (templates nutricionais com Tabela TACO conectados aos horários de treino no calendário).

Veja todas as ideias e decisões em aberto em [docs/ROADMAP.md](docs/ROADMAP.md).

## Licença

MIT
