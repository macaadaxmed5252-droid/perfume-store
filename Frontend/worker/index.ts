/**
 * Serves the site and passes /api/* to the backend on Render.
 * The browser only ever talks to this address, so the login cookie stays first-party.
 */
interface Env { ASSETS: { fetch(r: Request): Promise<Response> }; BACKEND_URL: string; PROXY_SECRET?: string }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const secret = env.PROXY_SECRET?.trim();
    if (!secret) return Response.json({ error: { code: 'NOT_CONFIGURED', message: 'PROXY_SECRET is not set on this Cloudflare Worker.' } }, { status: 503 });
    const headers = new Headers(request.headers);
    // The backend knows one site address; a request from another page must still look foreign to it.
    headers.set('x-proxy-secret', secret);
    headers.set('x-client-ip', request.headers.get('cf-connecting-ip') ?? 'unknown');
    headers.delete('host');
    try {
      return await fetch(new URL(url.pathname + url.search, env.BACKEND_URL), {
        method: request.method, headers, redirect: 'manual', signal: AbortSignal.timeout(90_000),
        ...(!['GET', 'HEAD'].includes(request.method) && { body: await request.arrayBuffer() }),
      });
    } catch {
      return Response.json({ error: { code: 'WAKING_UP', message: 'The store is waking up. Please try again in a moment.' } }, { status: 503 });
    }
  },
};
