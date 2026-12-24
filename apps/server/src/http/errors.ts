/**
 * Erro de domínio/HTTP com código de status e detalhes opcionais para serialização na API.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/**
 * Cria um `HttpError` com status 400 (Bad Request).
 */
export function badRequest(message: string, details?: unknown): HttpError {
  return new HttpError(400, message, details);
}

/**
 * Cria um `HttpError` com status 401 (Unauthorized).
 */
export function unauthorized(message: string): HttpError {
  return new HttpError(401, message);
}

/**
 * Cria um `HttpError` com status 404 (Not Found).
 */
export function notFound(message: string): HttpError {
  return new HttpError(404, message);
}
