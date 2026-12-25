import crypto from 'node:crypto';
import type {
  AiCalendarSnapshot,
  AiDietSnapshot,
  AiFullContextSnapshot,
  AiManifest,
  AiWorkoutsSnapshot,
} from '@meu-espaco/shared';

const STATUS_LABELS: Record<'below' | 'optimal' | 'above', string> = {
  below: 'abaixo',
  optimal: 'na faixa',
  above: 'acima',
};

/**
 * Compara o token recebido com o token esperado em tempo constante para evitar
 * vazamento por timing attack. Quando `expected` está vazio, o acesso é livre.
 */
export function isAiTokenAuthorized(expected: string, provided: string | null): boolean {
  if (!expected) return true;
  if (!provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Formata o manifesto de endpoints de leitura para IA em Markdown legível.
 */
export function formatAiManifestMarkdown(manifest: AiManifest): string {
  const lines: string[] = [
    `# ${manifest.service} — API de Consulta para IA (${manifest.mode})`,
    `Versão: ${manifest.version} | Gerado em: ${manifest.generatedAt}`,
    '',
    '## Endpoints disponíveis',
  ];

  for (const ep of manifest.endpoints) {
    lines.push(`- **${ep.name}**: ${ep.description}`);
    lines.push(`  - JSON: ${ep.jsonUrl}`);
    lines.push(`  - Markdown: ${ep.markdownUrl}`);
  }

  lines.push('', '## Notas de uso');
  for (const note of manifest.usageNotes) {
    lines.push(`- ${note}`);
  }

  return lines.join('\n');
}

/**
 * Formata o snapshot de treinos (planos, camadas de volume, sessões, séries,
 * volume semanal direto e fracionado, e catálogo opcional) em Markdown enxuto.
 */
export function formatAiWorkoutsMarkdown(snapshot: AiWorkoutsSnapshot): string {
  const lines: string[] = [
    '# Treinos — Meu Espaço',
    `Atualizado em: ${snapshot.generatedAt}`,
    `Plano vigente: ${snapshot.activePlanName ?? 'Nenhum'} | Planos cadastrados: ${snapshot.plansCount} | Catálogo: ${snapshot.catalogSummary.totalExercises} exercícios (${snapshot.catalogSummary.performedInHistory} do histórico Hevy)`,
    '',
  ];

  for (const plan of snapshot.plans) {
    lines.push(
      `## ${plan.name}${plan.active ? ' [VIGENTE]' : ''}${plan.subtitle ? ` — ${plan.subtitle}` : ''}`
    );
    const layerLabel = plan.activeLayerName ?? 'Camada 1 (Base)';
    lines.push(
      `Camada ativa: ${layerLabel} | Frequência: ${plan.sessionsPerWeek} sessões/semana | Total séries diretas: ${plan.totalDirectSetsPerWeek}/semana`
    );

    if (plan.volumeLayers.length > 0) {
      const layerList = plan.volumeLayers
        .map((l) => `${l.name}${l.active ? ' [ativa]' : ''}`)
        .join(' → ');
      lines.push(`Camadas de volume configuradas: Camada 1 (Base) → ${layerList}`);
    }

    const schedEntries = Object.entries(plan.weekSchedule)
      .filter(([, name]) => Boolean(name))
      .map(([day, name]) => `${day.toUpperCase()}: ${name}`);
    if (schedEntries.length > 0) {
      lines.push(`Agenda semanal: ${schedEntries.join(' · ')}`);
    }
    lines.push('');

    for (const session of plan.sessions) {
      const days = session.scheduledDays.length ? ` (${session.scheduledDays.join(', ')})` : '';
      lines.push(`### ${session.name}${days} — ${session.totalSets} séries`);
      if (session.subtitle) lines.push(`_${session.subtitle}_`);
      for (const ex of session.exercises) {
        const load = ex.baseLoadKg !== null ? ` · ${ex.baseLoadKg} kg` : '';
        const sec = ex.secondaryMuscles.length ? ` | sec: ${ex.secondaryMuscles.join(', ')}` : '';
        const notes = ex.notes ? ` — ${ex.notes}` : '';
        lines.push(
          `- ${ex.name}: ${ex.sets}× ${ex.repRange}${load} [${ex.primaryMuscle}${sec}]${notes}`
        );
      }
      lines.push('');
    }

    const activeMuscles = plan.weeklyVolumeByMuscle.filter(
      (m) => m.directSets > 0 || m.totalFractionalSets > 0
    );
    if (activeMuscles.length > 0) {
      lines.push('### Volume semanal por grupamento');
      lines.push('| Músculo | Direto (1.0×) | Fracionado (1.0+0.5×) | Faixa alvo | Status (frac.) |');
      lines.push('| --- | ---: | ---: | :---: | :---: |');
      for (const m of activeMuscles) {
        lines.push(
          `| ${m.muscle} | ${m.directSets} | ${m.totalFractionalSets} | ${m.targetRange} | ${STATUS_LABELS[m.statusTotal]} |`
        );
      }
      lines.push('');
    }
  }

  if (snapshot.exerciseCatalog && snapshot.exerciseCatalog.length > 0) {
    lines.push(`## Catálogo de exercícios (${snapshot.exerciseCatalog.length})`);
    for (const ex of snapshot.exerciseCatalog) {
      const hist = ex.performedBefore ? ' [Hevy]' : '';
      const sec = ex.secondaryMuscles.length ? ` (sec: ${ex.secondaryMuscles.join(', ')})` : '';
      lines.push(`- ${ex.name}${hist} — ${ex.primaryMuscle}${sec}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Formata o snapshot de dieta (metas corporais, dieta vigente, templates com
 * refeições, opções equivalentes/substitutivas e timeline de progressões) em Markdown.
 */
export function formatAiDietMarkdown(snapshot: AiDietSnapshot): string {
  const g = snapshot.goals;
  const p = snapshot.profile;
  const wt = snapshot.weightTracking;
  const lines: string[] = [
    '# Dieta & Nutrição — Meu Espaço',
    `Atualizado em: ${snapshot.generatedAt}`,
    `Dieta vigente: ${snapshot.activeDietName ?? 'Nenhuma'} | Templates cadastrados: ${snapshot.templatesCount}`,
    ...(p
      ? [
          `Perfil (Mifflin-St Jeor): ${p.sex === 'male' ? 'Masculino' : 'Feminino'}, ${p.age} anos, ${p.heightCm} cm, ${p.bodyWeightKg} kg | Fator atividade: ${p.activityFactor} (${p.weeklyWorkouts} treinos/sem, ${p.weeklyCardioSessions} cardios/sem, ~${p.dailySteps} passos/dia) | TMB: ${p.bmrKcal} kcal | GET (TDEE): ${p.tdeeKcal} kcal | Objetivo: ${p.goalMode} (${p.suggestedGoalKcal} kcal)`,
        ]
      : []),
    ...(wt && wt.latestWeightKg !== null
      ? [
          `Evolução de peso: último ${wt.latestWeightKg} kg (${wt.latestDate}) | média 7d: ${wt.rollingAvg7d ?? '—'} kg | variação semanal: ${wt.weeklyDeltaKg !== null ? `${wt.weeklyDeltaKg > 0 ? '+' : ''}${wt.weeklyDeltaKg} kg` : '—'} | faixa: ${wt.minWeightKg}–${wt.maxWeightKg} kg`,
        ]
      : []),
    `Metas da Dieta: ${g.bodyWeightKg} kg | Meta ${g.targetKcal} kcal | Prot ${g.targetProteinG}g (${g.proteinPerKg} g/kg) | Carb ${g.targetCarbsG}g (${g.carbsPerKg} g/kg) | Gord ${g.targetFatG}g (${g.fatPerKg} g/kg) | Fibras ${g.fiberG}g`,
    '',
  ];

  if (wt && wt.recentLogs.length > 0) {
    lines.push('## Histórico recente de peso');
    for (const log of wt.recentLogs) {
      const weightTxt = log.weightKg !== null ? `${log.weightKg} kg` : 'sem pesagem';
      const fastingTxt = log.weightKg !== null ? (log.fasting ? ' (jejum)' : ' (sem jejum)') : '';
      const notesTxt = log.notes ? ` — ${log.notes}` : '';
      lines.push(`- ${log.logDate}: ${weightTxt}${fastingTxt}${notesTxt}`);
    }
    lines.push('');
  }

  for (const tpl of snapshot.templates) {
    const stage = tpl.currentStageLabel ? ` · Etapa atual: ${tpl.currentStageLabel}` : '';
    lines.push(
      `## ${tpl.name}${tpl.active ? ' [VIGENTE]' : ''}${tpl.subtitle ? ` — ${tpl.subtitle}` : ''}`
    );
    lines.push(
      `Objetivo: ${tpl.goalType}${stage} | Total: **${tpl.totals.kcal} kcal** (${tpl.perKg.kcal} kcal/kg) · Prot ${tpl.totals.proteinG}g (${tpl.perKg.proteinG} g/kg) · Carb ${tpl.totals.carbsG}g (${tpl.perKg.carbsG} g/kg) · Gord ${tpl.totals.fatG}g (${tpl.perKg.fatG} g/kg) · Fibra ${tpl.totals.fiberG}g`
    );
    if (tpl.notes) lines.push(`Obs.: ${tpl.notes}`);
    lines.push('');

    for (const meal of tpl.meals) {
      const time = meal.suggestedTime ? ` (${meal.suggestedTime})` : '';
      lines.push(
        `### ${meal.name}${time} — ${meal.totals.kcal} kcal (P ${meal.totals.proteinG}g · C ${meal.totals.carbsG}g · G ${meal.totals.fatG}g)`
      );
      for (const item of meal.items) {
        const qty =
          item.itemType === 'recipe' && item.servings
            ? `${item.servings} porção(ões) (${item.grams}g)`
            : `${item.grams}g`;
        lines.push(
          `- ${qty} ${item.name} — ${item.kcal} kcal (P ${item.proteinG}g · C ${item.carbsG}g · G ${item.fatG}g)`
        );
      }

      for (const alt of meal.alternatives) {
        lines.push(
          `  - **Opção equivalente — ${alt.name}** (substitui a refeição acima; não soma no total): ${alt.totals.kcal} kcal (P ${alt.totals.proteinG}g · C ${alt.totals.carbsG}g · G ${alt.totals.fatG}g)`
        );
        for (const item of alt.items) {
          const qty =
            item.itemType === 'recipe' && item.servings
              ? `${item.servings} porção(ões) (${item.grams}g)`
              : `${item.grams}g`;
          lines.push(
            `    - ${qty} ${item.name} — ${item.kcal} kcal (P ${item.proteinG}g · C ${item.carbsG}g · G ${item.fatG}g)`
          );
        }
      }
      lines.push('');
    }

    if (tpl.revisionsTimeline.length > 0) {
      lines.push('### Histórico / Timeline de progressões desta dieta');
      for (const rev of tpl.revisionsTimeline) {
        const dateLabel = rev.createdAt.slice(0, 10);
        const notes = rev.notes ? ` — ${rev.notes}` : '';
        lines.push(
          `- Etapa #${rev.versionNumber} (${dateLabel}) **${rev.label}**: ${rev.kcal} kcal (P ${rev.proteinG}g · C ${rev.carbsG}g · G ${rev.fatG}g)${notes}`
        );
      }
      lines.push('');
    }
  }

  if (snapshot.recipes.length > 0) {
    lines.push('## Receitas / Marmitas compostas');
    for (const rec of snapshot.recipes) {
      lines.push(
        `- **${rec.name}** (${rec.servings} porções, ${rec.totalGrams}g total) — Por porção: ${rec.perServing.kcal} kcal (P ${rec.perServing.proteinG}g · C ${rec.perServing.carbsG}g · G ${rec.perServing.fatG}g)`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Formata o snapshot de calendário e semana integrada (rotina + treino + dieta
 * por dia da semana e blocos de cada template) em Markdown legível para IAs.
 */
export function formatAiCalendarMarkdown(snapshot: AiCalendarSnapshot): string {
  const lines: string[] = [
    '# Calendário & Rotinas — Meu Espaço',
    `Atualizado em: ${snapshot.generatedAt}`,
    `Janela acordado: ${snapshot.wakeTime}–${snapshot.sleepTime}`,
    '',
    '## Semana integrada',
    '| Dia | Rotina | Treino | Dieta |',
    '| --- | --- | --- | --- |',
  ];

  for (const day of snapshot.weekOverview) {
    const workout = day.workoutSession
      ? `${day.workoutSession}${day.workoutPlan ? ` (${day.workoutPlan})` : ''}`
      : 'Descanso';
    const diet = day.dietTemplate
      ? `${day.dietTemplate}${day.dietKcal ? ` (${day.dietKcal} kcal)` : ''}`
      : '—';
    lines.push(`| ${day.dayLabel} | ${day.routineName} | ${workout} | ${diet} |`);
  }

  lines.push('', '## Templates de dia');
  for (const rt of snapshot.routines) {
    lines.push(`### ${rt.name}${rt.subtitle ? ` — ${rt.subtitle}` : ''}`);
    lines.push(`Tipo: ${rt.dayType} | Ocupado: ${rt.occupiedFormatted} | Livre: ${rt.freeAwakeFormatted}`);
    for (const blk of rt.blocks) {
      const opt = blk.optional ? ' [Opcional]' : '';
      const notes = blk.notes ? ` — ${blk.notes}` : '';
      lines.push(`- ${blk.start}–${blk.end} | **${blk.title}** (${blk.category})${opt}${notes}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Formata o contexto completo (Calendário + Treinos + Dieta) em um único
 * documento Markdown estruturado para consulta direta por modelos de IA.
 */
export function formatAiFullContextMarkdown(snapshot: AiFullContextSnapshot): string {
  return [
    `# Contexto Completo — ${snapshot.service} (v${snapshot.version})`,
    `Gerado em: ${snapshot.generatedAt} | Modo: somente leitura`,
    '',
    '---',
    '',
    formatAiCalendarMarkdown(snapshot.calendar),
    '---',
    '',
    formatAiWorkoutsMarkdown(snapshot.workouts),
    '---',
    '',
    formatAiDietMarkdown(snapshot.diet),
  ].join('\n');
}
