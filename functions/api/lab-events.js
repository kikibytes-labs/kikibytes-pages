import { configured, day, schema, summarize } from '../../studio/metrics.js';

const upsert = `INSERT INTO lab_daily (day, metric, n, total, peak)
  SELECT ?, value ->> 0, value ->> 1, value ->> 2, value ->> 3 FROM json_each(?) WHERE true
  ON CONFLICT(day, metric) DO UPDATE SET
    n = n + excluded.n, total = total + excluded.total, peak = max(peak, excluded.peak)`;

function reply(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return reply(405);
  if (!configured(env)) return reply(204);
  const { origin, hostname } = new URL(request.url);
  const allowed = ['https://www.kikibytes.com', 'https://kikibytes.com'].includes(origin) ||
    ['localhost', '127.0.0.1'].includes(hostname);
  if (!allowed || request.headers.get('Origin') !== origin) return reply(403);
  if (request.headers.get('Content-Type') !== 'application/json') return reply(415);
  const bytes = Number(request.headers.get('Content-Length'));
  if (!(bytes > 0 && bytes <= 2048)) return reply(413);
  const totals = summarize(await request.json().catch(() => null));
  if (!totals) return reply(400);

  // Bound database work per edge location without assigning a key to a visitor.
  if (env.LAB_WRITE_LIMIT) {
    const { success } = await env.LAB_WRITE_LIMIT.limit({ key: 'lab-events' });
    if (!success) return reply(429);
  }
  const db = env.LAB_STATS;
  const now = Date.now();
  await db.batch([
    db.prepare(schema),
    db.prepare(upsert).bind(day(1, now), JSON.stringify(totals)),
    db.prepare('DELETE FROM lab_daily WHERE day < ?').bind(day(90, now))
  ]);
  return reply(204);
}
