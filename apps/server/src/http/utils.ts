import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { ZodTypeAny, z } from 'zod';
import { badRequest } from './errors.js';

/**
 * Gera um identificador curto e único com prefixo semântico (ex.: `rt_a1b2c3d4`).
 */
export function makeId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

/**
 * Arredonda um número para duas casas decimais (usado em séries fracionadas e macros).
 */
export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/**
 * Envia uma resposta HTTP em JSON UTF-8 sem cache e com cabeçalhos CORS.
 */
export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(data));
}

/**
 * Envia uma resposta HTTP em texto plano (ou tipo MIME customizado) sem cache.
 */
export function sendText(
  res: ServerResponse,
  status: number,
  text: string,
  contentType = 'text/plain; charset=utf-8'
): void {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    ...CORS_HEADERS,
  });
  res.end(text);
}

/**
 * Envia uma resposta HTTP 204 No Content com cabeçalhos CORS (usado em preflight OPTIONS).
 */
export function sendNoContent(res: ServerResponse): void {
  res.writeHead(204, CORS_HEADERS);
  res.end();
}

/**
 * Lê e faz parse do corpo JSON de uma requisição HTTP com proteção de tamanho máximo (4 MB).
 */
export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 4 * 1024 * 1024) {
        reject(badRequest('Payload muito grande (limite 4MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(badRequest('JSON inválido no corpo da requisição.'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Lê o corpo JSON da requisição e valida contra um schema Zod, lançando
 * `HttpError(400)` com mensagem amigável indicando o primeiro campo inválido.
 */
export async function parseBody<S extends ZodTypeAny>(req: IncomingMessage, schema: S): Promise<z.infer<S>> {
  const raw = await readJsonBody(req);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path?.join('.');
    const msg = field ? `Campo "${field}": ${issue.message}` : (issue?.message ?? 'Dados inválidos.');
    throw badRequest(msg, parsed.error.flatten());
  }
  return parsed.data;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

/**
 * Serve arquivos estáticos gerados pelo Vite com proteção contra path traversal,
 * cabeçalhos de cache adequados e fallback para `index.html` em rotas da SPA.
 */
export function serveStaticSpa(res: ServerResponse, webDistDir: string, pathname: string): void {
  if (!fs.existsSync(webDistDir)) {
    sendText(res, 503, 'Frontend build não encontrado. Execute "pnpm build:web".');
    return;
  }

  let requested = pathname === '/' ? '/index.html' : pathname;
  requested = path.normalize(requested).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(webDistDir, requested);

  if (!fullPath.startsWith(webDistDir)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    // SPA fallback to index.html for client-side routes
    fullPath = path.join(webDistDir, 'index.html');
    if (!fs.existsSync(fullPath)) {
      sendText(res, 404, 'Not Found');
      return;
    }
  }

  const ext = path.extname(fullPath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html' ? 'no-cache' : fullPath.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=300';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(fullPath).pipe(res);
}
