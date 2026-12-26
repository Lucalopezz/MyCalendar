import { describe, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '../../lib/clipboard';

describe('Unit (web) — lib/clipboard', () => {
  it('uses navigator.clipboard.writeText when in a secure context', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const ok = await copyTextToClipboard('Resumo do treino');
    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Resumo do treino');
  });

  it('falls back to document.execCommand("copy") over HTTP / insecure context', async () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true });

    const ok = await copyTextToClipboard('Texto LAN HTTP');
    expect(ok).toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
  });
});
