import { Check, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface AiShareItem {
  key: string;
  label: string;
  description: string;
  jsonPath: string;
  mdPath: string;
}

const AI_ENDPOINTS: AiShareItem[] = [
  {
    key: 'workouts',
    label: 'Treinos e volume semanal',
    description: 'Planos, sessões, séries, reps e volume direto/fracionado.',
    jsonPath: '/api/ai/workouts',
    mdPath: '/api/ai/workouts.md',
  },
  {
    key: 'diet',
    label: 'Dieta e nutrição',
    description: 'Metas por kg, templates de dieta, refeições e macros.',
    jsonPath: '/api/ai/diet',
    mdPath: '/api/ai/diet.md',
  },
  {
    key: 'calendar',
    label: 'Calendário e semana',
    description: 'Semana integrada (rotina + treino + dieta) e templates de dia.',
    jsonPath: '/api/ai/calendar',
    mdPath: '/api/ai/calendar.md',
  },
  {
    key: 'context',
    label: 'Contexto completo',
    description: 'Tudo consolidado em uma única chamada (Calendário + Treinos + Dieta).',
    jsonPath: '/api/ai/context',
    mdPath: '/api/ai/context.md',
  },
];

interface AiShareModalProps {
  open: boolean;
  onClose: () => void;
}

export function AiShareModal({ open, onClose }: AiShareModalProps) {
  const { toast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const markCopied = (key: string, message: string) => {
    setCopiedKey(key);
    toast(message);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCopyUrl = async (key: string, path: string) => {
    const fullUrl = `${origin}${path}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      markCopied(key, 'Link copiado');
    } catch {
      toast('Não foi possível copiar o link.', 'error');
    }
  };

  const handleCopyMarkdown = async (item: AiShareItem) => {
    setLoadingKey(item.key);
    try {
      const res = await fetch(item.mdPath);
      if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      markCopied(`md:${item.key}`, `Resumo de ${item.label.toLowerCase()} copiado`);
    } catch (err) {
      toast((err as Error).message || 'Falha ao copiar resumo.', 'error');
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Consultar com IA (somente leitura)"
      subtitle="Copie o link direto (se publicado com HTTPS) ou copie o resumo em Markdown para colar no Gemini ou ChatGPT."
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>Dica de uso no celular</span>
          </div>
          <p className="mt-1">
            Se o servidor estiver apenas na rede local ou Tailscale privado, o Gemini e o ChatGPT na
            nuvem não alcançam o IP privado — use <strong>Copiar resumo</strong> para colar direto
            no chat. Se expuser com HTTPS (Cloudflare Tunnel / Tailscale Funnel), basta enviar o{' '}
            <strong>link .md ou JSON</strong>.
          </p>
        </div>

        <div className="space-y-2.5">
          {AI_ENDPOINTS.map((item) => {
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
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60 cursor-pointer"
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
                    onClick={() => void handleCopyUrl(`json:${item.key}`, item.jsonPath)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    {jsonCopied ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{item.jsonPath}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(`urlmd:${item.key}`, item.mdPath)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    {urlMdCopied ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{item.mdPath}</span>
                  </button>
                  <a
                    href={item.mdPath}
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
