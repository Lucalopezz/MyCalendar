/**
 * Sanitiza uma string de busca digitada pelo usuário e monta uma expressão
 * FTS5 segura com correspondência por prefixo em todos os termos ("termo"* AND ...).
 * Retorna null quando não há tokens pesquisáveis.
 */
export function buildFtsPrefixQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .replace(/["'*():^]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 1);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}
