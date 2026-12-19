/**
 * Cloudflare Pages Function — same-origin API proxy.
 *
 * Why this exists: when the frontend (Cloudflare) and backend (Railway) are on
 * different domains, the auth refresh cookie is a THIRD-PARTY cookie, which modern
 * browsers block. The result is "logged out on every refresh" and failed API calls.
 *
 * This proxies every /api/* request from the frontend's own origin to the backend,
 * so the refresh cookie becomes FIRST-PARTY and survives refreshes.
 *
 * Setup (Cloudflare Pages → Settings → Environment variables):
 *   BACKEND_URL = https://your-backend.up.railway.app   (no trailing slash, no /api)
 * And set the frontend to use the same-origin API:
 *   VITE_API_BASE_URL = /api      (or leave it unset — it defaults to /api)
 */
export async function onRequest(context) {
  const { request, env } = context;
  const backend = (env.BACKEND_URL || '').replace(/\/$/, '');
  if (!backend) {
    return new Response(
      JSON.stringify({ success: false, error: { message: 'BACKEND_URL env var is not set on Cloudflare Pages.' } }),
      { status: 500, headers: { 'content-type': 'application/json' } },
    );
  }

  const url = new URL(request.url);
  // url.pathname already starts with /api, and the backend serves routes under /api.
  const target = backend + url.pathname + url.search;

  // Clone headers, drop host so fetch sets the correct one for the backend.
  const headers = new Headers(request.headers);
  headers.delete('host');

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  const resp = await fetch(target, init);

  // Pass the response straight back, INCLUDING Set-Cookie (now first-party).
  const outHeaders = new Headers(resp.headers);
  // Cloudflare's fetch already decodes the body, so the upstream content-encoding and
  // content-length no longer match what we send. Leaving them makes the browser try to
  // gunzip plain JSON (→ "Something went wrong" on every call). Strip them.
  outHeaders.delete('content-encoding');
  outHeaders.delete('content-length');
  outHeaders.delete('transfer-encoding');
  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: outHeaders,
  });
}
