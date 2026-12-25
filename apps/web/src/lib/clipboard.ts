/**
 * Copia um texto para a área de transferência funcionando tanto em contextos
 * seguros (HTTPS / localhost via `navigator.clipboard`) quanto em contextos
 * HTTP de rede local ou Tailscale (via fallback com `<textarea>` temporário).
 * Retorna `true` se a cópia foi bem-sucedida e `false` caso o navegador bloqueie ambos.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Continua para o fallback legado caso a permissão da Clipboard API seja negada.
    }
  }

  if (typeof document === 'undefined') return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
