export type WorkoutsTab = 'plans' | 'compare' | 'exercises';

export type WorkoutVolumeMode = 'fractional' | 'direct';

export const WORKOUT_REGION_LABELS: Record<'upper' | 'lower' | 'core', string> = {
  upper: 'Superiores',
  lower: 'Inferiores',
  core: 'Core e lombar',
};

export const WORKOUT_VOLUME_STATUS_META = {
  optimal: {
    label: 'Ideal',
    bar: '#0b8043',
    badge: 'bg-[var(--success-soft)] text-[var(--success)]',
  },
  below: {
    label: 'Abaixo',
    bar: '#c76b00',
    badge: 'bg-[var(--warn-soft)] text-[var(--warn)]',
  },
  above: {
    label: 'Acima',
    bar: '#c92a2a',
    badge: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  },
} as const;
