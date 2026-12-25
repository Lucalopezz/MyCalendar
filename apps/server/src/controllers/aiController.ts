import { unauthorized } from '../http/errors.js';
import type { RouteContext } from '../http/router.js';
import { sendJson, sendText } from '../http/utils.js';
import type { AiService } from '../services/aiService.js';
import {
  formatAiCalendarMarkdown,
  formatAiDietMarkdown,
  formatAiFullContextMarkdown,
  formatAiManifestMarkdown,
  formatAiWorkoutsMarkdown,
  isAiTokenAuthorized,
} from '../utils/aiFormat.js';

export class AiController {
  constructor(
    private readonly service: AiService,
    private readonly aiReadToken: string
  ) {}

  getManifest = (ctx: RouteContext): void => {
    this.assertAuthorized(ctx);
    const baseUrl = this.resolveBaseUrl(ctx);
    const manifest = this.service.getManifest(baseUrl, Boolean(this.aiReadToken));
    if (this.wantsMarkdown(ctx)) {
      sendText(ctx.res, 200, formatAiManifestMarkdown(manifest), 'text/markdown; charset=utf-8');
      return;
    }
    sendJson(ctx.res, 200, manifest);
  };

  getFullContext = (ctx: RouteContext): void => {
    this.assertAuthorized(ctx);
    const opts = {
      activeOnly: this.wantsActiveOnly(ctx),
      includeCatalog: ctx.url.searchParams.get('includeCatalog') === 'true',
    };
    const snapshot = this.service.getFullContext(opts);
    if (this.wantsMarkdown(ctx)) {
      sendText(
        ctx.res,
        200,
        formatAiFullContextMarkdown(snapshot),
        'text/markdown; charset=utf-8'
      );
      return;
    }
    sendJson(ctx.res, 200, snapshot);
  };

  getWorkouts = (ctx: RouteContext): void => {
    this.assertAuthorized(ctx);
    const opts = {
      activeOnly: this.wantsActiveOnly(ctx),
      includeCatalog: ctx.url.searchParams.get('includeCatalog') === 'true',
    };
    const snapshot = this.service.getWorkoutsSnapshot(opts);
    if (this.wantsMarkdown(ctx)) {
      sendText(ctx.res, 200, formatAiWorkoutsMarkdown(snapshot), 'text/markdown; charset=utf-8');
      return;
    }
    sendJson(ctx.res, 200, snapshot);
  };

  getDiet = (ctx: RouteContext): void => {
    this.assertAuthorized(ctx);
    const snapshot = this.service.getDietSnapshot({
      activeOnly: this.wantsActiveOnly(ctx),
    });
    if (this.wantsMarkdown(ctx)) {
      sendText(ctx.res, 200, formatAiDietMarkdown(snapshot), 'text/markdown; charset=utf-8');
      return;
    }
    sendJson(ctx.res, 200, snapshot);
  };

  getCalendar = (ctx: RouteContext): void => {
    this.assertAuthorized(ctx);
    const snapshot = this.service.getCalendarSnapshot();
    if (this.wantsMarkdown(ctx)) {
      sendText(ctx.res, 200, formatAiCalendarMarkdown(snapshot), 'text/markdown; charset=utf-8');
      return;
    }
    sendJson(ctx.res, 200, snapshot);
  };

  /**
   * Valida o token somente-leitura (`AI_READ_TOKEN`) quando configurado no servidor,
   * aceitando tanto `Authorization: Bearer <token>` quanto query string `?token=<token>`.
   */
  private assertAuthorized(ctx: RouteContext): void {
    if (!this.aiReadToken) return;
    const authHeader = ctx.req.headers.authorization || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : null;
    const queryToken = ctx.url.searchParams.get('token');
    const provided = bearer || queryToken;
    if (!isAiTokenAuthorized(this.aiReadToken, provided)) {
      throw unauthorized(
        'Token inválido ou ausente. Informe Authorization: Bearer <AI_READ_TOKEN> ou ?token=<AI_READ_TOKEN>.'
      );
    }
  }

  /**
   * Indica se a requisição solicitou filtragem apenas para o treino e/ou dieta vigentes
   * (aceita `?activeOnly=true`, `?currentOnly=true` ou `?vigente=true`).
   */
  private wantsActiveOnly(ctx: RouteContext): boolean {
    return (
      ctx.url.searchParams.get('activeOnly') === 'true' ||
      ctx.url.searchParams.get('currentOnly') === 'true' ||
      ctx.url.searchParams.get('vigente') === 'true'
    );
  }

  /**
   * Determina se o cliente solicitou resposta em Markdown (via sufixo `.md`,
   * parâmetro `?format=markdown|md` ou cabeçalho `Accept`).
   */
  private wantsMarkdown(ctx: RouteContext): boolean {
    if (ctx.url.pathname.endsWith('.md')) return true;
    const fmt = (ctx.url.searchParams.get('format') || '').toLowerCase();
    if (fmt === 'md' || fmt === 'markdown' || fmt === 'text') return true;
    const accept = (ctx.req.headers.accept || '').toLowerCase();
    return (
      (accept.includes('text/markdown') || accept.includes('text/plain')) &&
      !accept.includes('application/json')
    );
  }

  /**
   * Reconstrói a URL base pública/local respeitando cabeçalhos de proxy reverso
   * (`X-Forwarded-Proto` e `X-Forwarded-Host`) usados em Cloudflare Tunnel e Tailscale Funnel.
   */
  private resolveBaseUrl(ctx: RouteContext): string {
    const protoHeader = ctx.req.headers['x-forwarded-proto'];
    const hostHeader = ctx.req.headers['x-forwarded-host'] || ctx.req.headers.host;
    const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : 'http';
    const host = typeof hostHeader === 'string' ? hostHeader.split(',')[0].trim() : 'localhost:8095';
    return `${proto}://${host}`;
  }
}
