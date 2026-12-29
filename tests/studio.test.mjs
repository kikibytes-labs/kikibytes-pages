import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import worker from '../worker.js';
import { day, schema, summarize, clues, hearts } from '../studio/metrics.js';
import { dashboard } from '../studio/report.js';

const origin = 'https://www.kikibytes.com';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const site = read('site/scripts/site.js');
const setup = site.slice(site.indexOf('function setupLabReporting'), site.indexOf('// Ordinary visits'));
const env = { STUDIO_PASSWORD: randomBytes(32).toString('hex'), LAB_STATS: {} };
const report = origin + '/studio/stats';
function post(events, options = {}, bindings = env) {
  const body = JSON.stringify(events);
  return worker.fetch(new Request(origin + '/api/lab-events', {
    body, method: 'POST', headers: {
      Origin: origin, 'Content-Type': 'application/json', 'Content-Length': String(body.length), ...options
    }
  }), bindings);
}

test('The studio has no public copy or navigation link and fails closed', async () => {
  const config = JSON.parse(read('wrangler.jsonc'));
  assert.equal(config.main, 'worker.js');
  for (const path of ['/studio/stats', '/api/lab-events', '/projects/lucky-hall-bingo/*']) {
    assert.ok(config.assets.run_worker_first.includes(path));
  }
  assert.doesNotMatch(read('site/index.html') + read('site/sitemap.xml'), /studio\/stats|STUDIO_PASSWORD/);
  assert.match(read('site/privacy/index.html'), /daily totals and high scores/);
  for (const missing of [{}, { ...env, STUDIO_PASSWORD: 'short' }, { ...env, LAB_STATS: null }]) {
    assert.equal((await worker.fetch(new Request(report), missing)).status, 404);
    assert.equal((await post([['open:dash', 1]], {}, missing)).status, 204);
  }
  const locked = await worker.fetch(new Request(report), env);
  assert.equal(locked.status, 401);
  assert.match(locked.headers.get('www-authenticate'), /^Basic/);
  assert.match(locked.headers.get('cache-control'), /no-store/);
  assert.equal(await locked.text(), '');
  assert.equal((await worker.fetch(new Request(origin + '/api/lab-events'), env)).status, 405);
});

test('Reject cross-origin, oversized and unknown events before database access', async () => {
  assert.equal((await post([], { Origin: 'https://elsewhere.test' })).status, 403);
  assert.equal((await post([], { 'Content-Length': '2049' })).status, 413);
  assert.equal((await post([], { 'Content-Type': 'text/plain' })).status, 415);
  const busy = { ...env, LAB_WRITE_LIMIT: { limit: async () => ({ success: false }) } };
  assert.equal((await post([['open:mail', 1]], {}, busy)).status, 429);
  for (const events of [null, [], [['clue:unknown', 1]], [['session', 2]], [['open:mail', 1, 'name']],
    [['dash:score', -1]], [['heart:level', 2.5]], [['mail:attempt', '1']], Array(33).fill(['open:dash', 1])]) {
    assert.equal((await post(events)).status, 400);
  }
});

test('No requests on page load, opt-out, previews or save restoration. Batch only new activity', () => {
  const requests = [];
  const saved = new Map();
  const storage = map => ({ getItem: key => map.get(key), setItem: (k, v) => map.set(k, v) });
  function tab(navigator = {}, host = origin, session = new Map()) {
    const context = {
      location: { origin: host }, navigator, document: { addEventListener() {} },
      addEventListener(type, fn) { this[type] = fn; },
      fetch(path, options) {
        assert.equal(path, '/api/lab-events');
        assert.equal(options.credentials, 'omit');
        requests.push(JSON.parse(options.body));
        return Promise.resolve();
      },
      setTimeout() {}, clearTimeout() {}, localStorage: storage(saved), sessionStorage: storage(session)
    };
    context.window = context;
    runInNewContext(setup, context);
    return context;
  }
  assert.equal(tab({ globalPrivacyControl: true }).reportLabEvent, undefined);
  assert.equal(tab({ doNotTrack: '1' }).reportLabEvent, undefined);
  assert.equal(tab({}, 'http://localhost:8000').reportLabEvent, undefined);
  const session = new Map();
  const context = tab({}, origin, session);
  const collection = () => runInNewContext(read('site/scripts/heart-collection.js') + '\ncreateHeartCollection()', context);
  assert.deepEqual(collection().rare.map(entry => entry[0]).join(), hearts.join());
  assert.deepEqual(Array.from(read('site/scripts/clues.js').matchAll(/\bid: '([\w-]+)'/g), m => m[1]), Object.keys(clues));
  const first = collection();
  first.record(first.rare[0]);
  collection().record(first.rare[0]);
  context.reportLabEvent('open:heart');
  assert.equal(requests.length, 0);
  context.pagehide();
  context.pagehide();
  assert.deepEqual(requests, [[['rare:Overdrive', 1], ['session', 0], ['open:heart', 1]]]);
  const next = tab({}, origin, session);
  next.reportLabEvent('open:mail');
  const route = runInNewContext(read('site/scripts/mail-game.js') + '\ncreateMailRoute()', next);
  route.stop(false);
  while (route.lap === 1) route.stop(true);
  next.pagehide();
  assert.equal(requests[1].some(([key]) => key === 'session'), false);
  assert.deepEqual(requests[1].at(-1), ['mail:route', 1]);
  assert.deepEqual(requests[1][1], ['mail:attempt', 0]);
  const back = tab();
  back.reportLabEvent('open:dash');
  back.pagehide();
  assert.deepEqual(requests[2], [['session', 1], ['open:dash', 1]]);
});

test('Counts include completed runs of zero and each Lab Dash milestone reached', () => {
  const data = summarize([['dash:score', 0], ['dash:score', 68], ['dash:score', 150]]);
  const map = new Map(data.map(([key, ...values]) => [key, values]));
  assert.deepEqual(map.get('dash:score'), [3, 218, 150]);
  assert.equal(map.get('dash:67')[0], 2);
  assert.equal(map.get('dash:150')[0], 1);
  assert.equal(map.has('dash:200'), false);
  const html = dashboard(data.map(([metric, n, total, peak]) => ({ metric, n, total, peak })), 1, Date.now());
  assert.match(html, /Average score<\/dt><dd>72\.7/);
  assert.doesNotMatch(html, /<script|NaN|Infinity/);
  assert.match(dashboard([], 7, Date.now()), /No activity reported/);
});

test('D1 statements aggregate across batches, filter UTC dates and prune old data', {
  skip: !process.getBuiltinModule?.('node:sqlite')
}, async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  Object.defineProperty(crypto.subtle, 'timingSafeEqual', { value: timingSafeEqual, configurable: true });
  t.after(() => { delete crypto.subtle.timingSafeEqual; });
  const bindings = { ...env, LAB_STATS: {
    prepare(sql) {
      return { sql, values: [], bind(...values) { return { sql, values }; } };
    },
    batch(statements) {
      return statements.map(({ sql, values }) => ({ results: db.prepare(sql).all(...values) }));
    }
  } };
  const view = (days, secret = env.STUDIO_PASSWORD) => worker.fetch(new Request(report + '?days=' + days, {
    headers: { Authorization: 'Basic ' + btoa('studio:' + secret) }
  }), bindings);
  assert.equal((await view(1, 'w'.repeat(64))).status, 401);
  db.exec(schema);
  for (const days of [8, 90, 91]) {
    db.prepare("INSERT INTO lab_daily VALUES (?, 'dash:score', 1, ?, ?)").run(day(days), days, days);
  }
  for (const score of [25, 75]) {
    assert.equal((await post([['dash:score', score], ['mail:attempt', 0], ['mail:attempt', 1]], {}, bindings)).status, 204);
  }
  const response = await view(7);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const html = await response.text();
  assert.match(html, /Highest score<\/dt><dd>75/);
  assert.match(html, /Average score<\/dt><dd>50/);
  assert.match(html, /Delivery accuracy<\/dt><dd>50%/);
  assert.match(await (await view(30)).text(), /Finished runs<\/dt><dd>3/);
  assert.equal(db.prepare('SELECT min(day) AS oldest FROM lab_daily').get().oldest, day(90));
});
