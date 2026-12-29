import { configured, day, schema } from '../../studio/metrics.js';
import { dashboard } from '../../studio/report.js';

function reply(status, html = null) {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; style-src 'self'; img-src 'self'; font-src 'self'"
  });
  if (status === 401) headers.set('WWW-Authenticate', 'Basic realm="KikiBytes Studio"');
  return new Response(html, { status, headers });
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (!configured(env) || (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))) {
    return reply(404);
  }
  if (request.method !== 'GET') return reply(405);
  const encoder = new TextEncoder();
  const supplied = encoder.encode(request.headers.get('Authorization') || '');
  const expected = encoder.encode('Basic ' + btoa('studio:' + env.STUDIO_PASSWORD));
  if (supplied.length !== expected.length || !crypto.subtle.timingSafeEqual(supplied, expected)) {
    return reply(401);
  }

  const days = [1, 7, 30, 90].find(n => String(n) === url.searchParams.get('days')) || 7;
  const db = env.LAB_STATS;
  const now = Date.now();
  const [, result] = await db.batch([
    db.prepare(schema),
    db.prepare(`SELECT metric, sum(n) AS n, sum(total) AS total, max(peak) AS peak
      FROM lab_daily WHERE day >= ? GROUP BY metric`).bind(day(days, now))
  ]);
  return reply(200, dashboard(result.results, days, now));
}
