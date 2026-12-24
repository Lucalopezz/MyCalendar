import { ArrowRightLeft } from 'lucide-react';
import { useState } from 'react';

interface ConversionGroup {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  baseName: string;
  baseAmount: number;
  baseUnit: string;
  items: Array<{
    name: string;
    ratioPerBase: number;
    unit: string;
    note?: string;
  }>;
}

const CONVERSION_GROUPS: ConversionGroup[] = [
  {
    id: 'carbs',
    title: 'Conversão de carboidratos',
    subtitle: 'Equivalências práticas baseadas em arroz branco cozido',
    accent: '#c76b00',
    baseName: 'Arroz branco cozido',
    baseAmount: 100,
    baseUnit: 'g',
    items: [
      { name: 'Batata doce (pesada crua)', ratioPerBase: 1.1, unit: 'g' },
      { name: 'Batata doce cozida', ratioPerBase: 1.4, unit: 'g' },
      { name: 'Batata inglesa (pesada crua)', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Batata inglesa cozida', ratioPerBase: 2.4, unit: 'g' },
      { name: 'Abóbora (pesada crua)', ratioPerBase: 3.2, unit: 'g' },
      { name: 'Feijão cozido', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Pão de forma', ratioPerBase: 0.02, unit: 'fatia(s)', note: '2 fatias / 100g arroz' },
      { name: 'Pão francês (tamanho normal)', ratioPerBase: 0.01, unit: 'unid.', note: '1 unid. / 100g arroz' },
      { name: 'Milho de pipoca (pesado cru)', ratioPerBase: 0.4, unit: 'g' },
      { name: 'Macarrão cozido', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Mandioca cozida', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Tapioca (goma hidratada)', ratioPerBase: 0.5, unit: 'g' },
    ],
  },
  {
    id: 'proteins',
    title: 'Conversão de proteínas',
    subtitle: 'Equivalências baseadas em peito de frango grelhado (pesados prontos)',
    accent: '#1a73e8',
    baseName: 'Frango grelhado',
    baseAmount: 120,
    baseUnit: 'g',
    items: [
      { name: 'Filé mignon suíno', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Maminha sem gordura', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Músculo sem gordura', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Bacalhau', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Sardinha natural', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Atum fresco ou em conserva (sem óleo)', ratioPerBase: 1.25, unit: 'g' },
      { name: 'Patinho', ratioPerBase: 0.87, unit: 'g' },
      { name: 'Contra filé sem gordura', ratioPerBase: 0.87, unit: 'g' },
      { name: 'Whey Protein', ratioPerBase: 0.4, unit: 'g' },
      { name: 'Tilápia', ratioPerBase: 1.25, unit: 'g' },
      { name: 'Proteína texturizada de soja (crua)', ratioPerBase: 0.6, unit: 'g' },
    ],
  },
  {
    id: 'fats',
    title: 'Conversão de gorduras',
    subtitle: 'Equivalências baseadas em pasta de amendoim',
    accent: '#7c3aed',
    baseName: 'Pasta de amendoim',
    baseAmount: 20,
    baseUnit: 'g',
    items: [
      { name: 'Castanha do Pará', ratioPerBase: 0.9, unit: 'g' },
      { name: 'Castanha de Caju', ratioPerBase: 0.9, unit: 'g' },
      { name: 'Amêndoa', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Abacate', ratioPerBase: 4.0, unit: 'g' },
      { name: 'Amendoim', ratioPerBase: 0.75, unit: 'g' },
      { name: 'Coco', ratioPerBase: 1.75, unit: 'g' },
    ],
  },
  {
    id: 'fruits',
    title: 'Conversão de frutas',
    subtitle: 'Equivalências baseadas em abacaxi',
    accent: '#0b8043',
    baseName: 'Abacaxi',
    baseAmount: 100,
    baseUnit: 'g',
    items: [
      { name: 'Mamão', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Maçã', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Mexerica', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Uva', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Laranja', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Pêra', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Goiaba', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Amora', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Pêssego', ratioPerBase: 1.0, unit: 'g' },
      { name: 'Morango', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Melão', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Melancia', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Acerola', ratioPerBase: 2.0, unit: 'g' },
      { name: 'Banana', ratioPerBase: 0.5, unit: 'g' },
      { name: 'Abacate', ratioPerBase: 0.5, unit: 'g' },
    ],
  },
];

/**
 * Formata uma quantidade equivalente na tabela de substituições, arredondando
 * gramas para inteiro e unidades/fatias/ml para uma casa decimal.
 */
function fmtVal(n: number, unit: string): string {
  if (unit === 'g') return `${Math.round(n)} g`;
  const rounded = Math.round(n * 10) / 10;
  return `${rounded} ${unit}`;
}

export function ConversionsTab() {
  const [amounts, setAmounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(CONVERSION_GROUPS.map((g) => [g.id, g.baseAmount]))
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[var(--text)]">
          Conversão automática de alimentos
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Baseado na sua planilha de substituições. Digite a quantidade base em gramas para calcular cada equivalente na hora.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {CONVERSION_GROUPS.map((group) => {
          const current = amounts[group.id] ?? group.baseAmount;
          return (
            <section
              key={group.id}
              className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs"
              style={{ borderTopWidth: 4, borderTopColor: group.accent }}
            >
              <div className="flex flex-col gap-3 border-b border-[var(--border-light)] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="inline-flex items-center gap-2 text-base font-bold text-[var(--text)]">
                    <ArrowRightLeft className="h-4.5 w-4.5" style={{ color: group.accent }} />
                    {group.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{group.subtitle}</p>
                </div>

                <label className="flex items-center gap-2 self-start rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm sm:self-auto">
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={current}
                    onChange={(e) =>
                      setAmounts((prev) => ({
                        ...prev,
                        [group.id]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="min-h-[36px] w-20 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1 text-center text-base font-bold tabular-nums text-[var(--text)]"
                  />
                  <span className="font-medium text-[var(--text-secondary)]">
                    {group.baseUnit} {group.baseName}
                  </span>
                </label>
              </div>

              <div className="divide-y divide-[var(--border-light)] px-5 py-1">
                {group.items.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--text)]">{item.name}</span>
                      {item.note && (
                        <span className="ml-2 text-xs text-[var(--text-muted)]">({item.note})</span>
                      )}
                    </div>
                    <strong
                      className="shrink-0 rounded-lg bg-[var(--bg-subtle)] px-3 py-1 text-sm font-bold tabular-nums"
                      style={{ color: group.accent }}
                    >
                      {fmtVal(current * item.ratioPerBase, item.unit)}
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
