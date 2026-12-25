import { Check, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { copyTextToClipboard } from '../../lib/clipboard';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface AiShareItem {
  key: string;
  label: string;
  description: string;
  jsonPath: string;
  mdPath: string;
  supportsActiveOnly: boolean;
}

const AI_ENDPOINTS: AiShareItem[] = [
  {
    key: 'context',
    label: 'Contexto completo',
    description: 'Calendário + Treinos + Dieta consolidados em uma única chamada.',
    jsonPath: '/api/ai/context',
    mdPath: '/api/ai/context.md',
    supportsActiveOnly: true,
  },
  {
    key: 'workouts',
    label: 'Treinos e volume semanal',
    description: 'Planos, camadas de volume, sessões, séries, reps e volume direto/fracionado.',
    jsonPath: '/api/ai/workouts',
    mdPath: '/api/ai/workouts.md',
    supportsActiveOnly: true,
  },
  {
    key: 'diet',
    label: 'Dieta e nutrição',
    description: 'Metas por kg, refeições, opções equivalentes, timeline e macros.',
    jsonPath: '/api/ai/diet',
    mdPath: '/api/ai/diet.md',
    supportsActiveOnly: true,
  },
  {
    key: 'calendar',
    label: 'Calendário e semana',
    description: 'Semana integrada (rotina + treino + dieta) e templates de dia.',
    jsonPath: '/api/ai/calendar',
    mdPath: '/api/ai/calendar.md',
    supportsActiveOnly: false,
  },
];

interface AiShareModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Monta o caminho final da rota de IA acrescentando `?activeOnly=true` quando
 * o filtro de vigentes está ligado e a rota suporta esse parâmetro.
 */
function buildAiPath(basePath: string, activeOnly: boolean, supportsActiveOnly: boolean): string {
  if (!activeOnly || !supportsActiveOnly) return basePath;
  return `${basePath}?activeOnly=true`;
}

export function AiShareModal({ open, onClose }: AiShareModalProps) {
  const { toast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [activeOnly, setActiveOnly] = useState(true);
  const [manualCopyText, setManualCopyText] = useState<{ label: string; text: string } | null>(
    null
  );

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const markCopied = (key: string, message: string) => {
    setCopiedKey(key);
    toast(message);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCopyUrl = async (key: string, label: string, path: string) => {
    const fullUrl = `${origin}${path}`;
    const ok = await copyTextToClipboard(fullUrl);
    if (ok) {
      setManualCopyText(null);
      markCopied(key, 'Link copiado');
    } else {
      setManualCopyText({ label: `Link — ${label}`, text: fullUrl });
      toast('Selecione e copie o link manualmente abaixo.', 'error');
    }
  };

  const handleCopyMarkdown = async (item: AiShareItem) => {
    setLoadingKey(item.key);
    try {
      const path = buildAiPath(item.mdPath, activeOnly, item.supportsActiveOnly);
      const res = await fetch(path);
      if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
      const text = await res.text();
      const ok = await copyTextToClipboard(text);
      if (ok) {
        setManualCopyText(null);
        markCopied(`md:${item.key}`, `Resumo de ${item.label.toLowerCase()} copiado`);
      } else {
        setManualCopyText({ label: item.label, text });
        toast('Cópia automática bloqueada pelo navegador. Copie manualmente abaixo.', 'error');
      }
    } catch (err) {
      toast((err as Error).message || 'Falha ao buscar resumo.', 'error');
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setManualCopyText(null);
          onClose();
        }
      }}
      title="Consultar com IA (somente leitura)"
      subtitle="Copie o link direto (se publicado com HTTPS) ou copie o resumo em Markdown para colar no Gemini ou ChatGPT."
      maxWidth="max-w-xl"
    >
      <div className="space-y-3.5">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>Dica de uso no celular</span>
          </div>
          <p className="mt-1">
            Se o servidor estiver apenas na rede local ou Tailscale privado, use{' '}
            <strong>Copiar resumo</strong> para colar direto no chat. Se expuser com HTTPS
            (Cloudflare Tunnel / Tailscale Funnel), envie o <strong>link .md ou JSON</strong>.
          </p>
        </div>

        {/* Toggle para filtrar apenas treino e dieta vigentes */}
        <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 cursor-pointer select-none">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text)]">
              Apenas treino e dieta vigentes
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Envia somente o plano de treino vigente e a dieta vigente (`?activeOnly=true`).
            </div>
          </div>
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
            className="h-5 w-5 shrink-0 rounded accent-[var(--primary)]"
          />
        </label>

        {manualCopyText && (
          <div className="space-y-1.5 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text)]">
              <span>Cópia manual — {manualCopyText.label}</span>
              <button
                type="button"
                onClick={() => setManualCopyText(null)}
                className="text-[11px] font-medium text-[var(--text-secondary)] hover:underline cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <textarea
              readOnly
              rows={5}
              value={manualCopyText.text}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 font-mono text-xs text-[var(--text)]"
            />
          </div>
        )}

        <div className="space-y-2.5">
          {AI_ENDPOINTS.map((item) => {
            const jsonPath = buildAiPath(item.jsonPath, activeOnly, item.supportsActiveOnly);
            const mdPath = buildAiPath(item.mdPath, activeOnly, item.supportsActiveOnly);
            const mdCopied = copiedKey === `md:${item.key}`;
            const jsonCopied = copiedKey === `json:${item.key}`;
            const urlMdCopied = copiedKey === `urlmd:${item.key}`;

            return (
              <div
                key={item.key}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text)]">{item.label}</div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingKey === item.key}
                    onClick={() => void handleCopyMarkdown(item)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60 cursor-pointer"
                  >
                    {mdCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>
                      {loadingKey === item.key
                        ? 'Copiando...'
                        : mdCopied
                          ? 'Copiado'
                          : 'Copiar resumo'}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-light)] pt-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(`json:${item.key}`, item.label, jsonPath)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    {jsonCopied ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{jsonPath}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(`urlmd:${item.key}`, item.label, mdPath)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    {urlMdCopied ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{mdPath}</span>
                  </button>
                  <a
                    href={mdPath}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[var(--primary)] hover:underline"
                  >
                    <span>Abrir</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
