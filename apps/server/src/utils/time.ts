/**
 * Converte um horário em string ("HH:MM") ou número já em minutos para
 * o total de minutos desde 00:00 (0 a 1440). Retorna null se inválido.
 */
export function parseTimeToMinutes(value: string | number): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(1440, Math.round(value)));
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (h >= 0 && h <= 24 && m >= 0 && m < 60) {
        return Math.min(1440, h * 60 + m);
      }
    }
  }
  return null;
}

/**
 * Formata um total de minutos desde 00:00 no padrão "HH:MM" (limitado a 00:00–24:00).
 */
export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formata uma duração em minutos para exibição legível (ex.: "45min", "2h", "1h30").
 */
export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}
