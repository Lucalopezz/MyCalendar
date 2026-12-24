import type { IncomingMessage, ServerResponse } from 'node:http';

export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  params: Record<string, string>;
}

export type RouteHandler = (ctx: RouteContext) => Promise<void> | void;

interface CompiledRoute {
  method: string;
  regex: RegExp;
  paramNames: string[];
  handler: RouteHandler;
}

export class Router {
  private readonly routes: CompiledRoute[] = [];

  register(method: string, pattern: string, handler: RouteHandler): void {
    const paramNames: string[] = [];
    const regexStr = pattern.replace(/:([a-zA-Z0-9_]+)/g, (_m, name: string) => {
      paramNames.push(name);
      return '([^/]+)';
    });
    this.routes.push({
      method: method.toUpperCase(),
      regex: new RegExp(`^${regexStr}$`),
      paramNames,
      handler,
    });
  }

  get(pattern: string, handler: RouteHandler): void {
    this.register('GET', pattern, handler);
  }
  post(pattern: string, handler: RouteHandler): void {
    this.register('POST', pattern, handler);
  }
  put(pattern: string, handler: RouteHandler): void {
    this.register('PUT', pattern, handler);
  }
  patch(pattern: string, handler: RouteHandler): void {
    this.register('PATCH', pattern, handler);
  }
  delete(pattern: string, handler: RouteHandler): void {
    this.register('DELETE', pattern, handler);
  }

  async dispatch(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    const method = (req.method || 'GET').toUpperCase();
    for (const r of this.routes) {
      if (r.method !== method) continue;
      const match = url.pathname.match(r.regex);
      if (!match) continue;
      const params: Record<string, string> = {};
      r.paramNames.forEach((name, idx) => {
        params[name] = decodeURIComponent(match[idx + 1] ?? '');
      });
      await r.handler({ req, res, url, params });
      return true;
    }
    return false;
  }
}
