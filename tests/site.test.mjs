import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { inflateSync } from 'node:zlib';
import worker, { onRequest } from '../functions/projects/lucky-hall-bingo/[[path]].js';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const siteRoot = resolve(repositoryRoot, 'site');

function filesWithExtension(directory, extension) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return filesWithExtension(path, extension);
    return entry.name.endsWith(extension) ? [path] : [];
  });
}

function filesRecursively(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return filesRecursively(path);
    return [path];
  });
}

function displayPath(path) {
  return relative(repositoryRoot, path) || '.';
}

function read(path) {
  return readFileSync(path, 'utf8');
}

function openHearts(localStorage) {
  const script = read(resolve(siteRoot, 'scripts/heart-collection.js'));
  return runInNewContext(script + '\ncreateHeartCollection()', { localStorage });
}

test('Every lab game has a hidden introduction, progress, and an accessible exit', () => {
  for (const [route, name, exit] of [
    ['', 'From Lolo, With Love', 'spark-exit'],
    ['about', 'Hamster’s Great Escape', 'leave-circuit'],
    ['projects', 'Kiki’s Lab Dash', 'leave-arcade'],
    ['contact', 'Postmark Panic', 'leave-mail']
  ]) {
    const html = read(resolve(siteRoot, route, 'index.html'));
    const hero = html.match(/<section class="studio-hero[^]*?<\/section>/)?.[0];
    assert.ok(hero, route);
    assert.match(hero, /<div class="studio-copy">\s*<h1/);
    assert.ok(hero.replace(/<[^>]+>/g, '').includes(name), name);
    assert.match(hero, /<div class="game-panel [^"]+" hidden>\s*<h2/);
    for (const part of ['game-guide', 'game-progress']) {
      assert.ok(hero.includes(part), name + ' needs ' + part);
    }
    const button = hero.match(new RegExp('<button class="' + exit + '"[^>]*>'))?.[0];
    assert.ok(button?.includes('aria-label="Close'), name);
  }
});

test('Lab saves combine collectibles and keep entire games with the most progress', () => {
  const source = read(resolve(siteRoot, 'scripts/lab-storage.js'));
  const merge = runInNewContext(source + '\nmergeLabRecords', { window: null, parent: null });
  const first = ['pet,lamp', '{"found":["Mint","Aqua"],"cleared":2}', '54',
    '{"level":3,"score":225,"current":{"moves":2},"recent":[]}', '{"lap":1,"index":4,"tries":1,"caught":1}'];
  const second = ['lamp,tune', '{"found":["Mint","Cosmic"],"cleared":6}', '23',
    '{"level":4,"score":345,"current":{"moves":1},"recent":[]}', '{"lap":1,"index":2,"tries":0,"caught":0}'];
  const merged = merge(first, second);
  assert.deepEqual([...merged], ['lamp,pet,tune', '{"cleared":6,"found":["Aqua","Cosmic","Mint"]}', '54', second[3], first[4]]);
  assert.deepEqual([...merge(second, first)], [...merged]);
  assert.deepEqual([...merge(merged, first)], [...merged]);
  const reset = '{"lap":1,"restarts":1,"index":0,"tries":0,"caught":0}';
  assert.equal(merge(first, [null, null, null, 'bad', reset])[4], reset);
  assert.equal(merge(first, [null, null, null, 'bad', reset])[3], first[3]);
});

test('Returning visitors skip migration and bare browser links preserve their route', () => {
  const code = read(resolve(siteRoot, 'scripts/site.js'));
  const setup = code.slice(code.indexOf('function syncLabProgress('), code.indexOf('const menuToggle'));
  function visit(url, saved, browser = true) {
    const location = new URL(url);
    const storage = { getItem: key => saved[key] || null };
    const window = { addEventListener() {} };
    let result = null;
    location.replace = href => { result = href; };
    runInNewContext(setup, {
      location, URL, window, top: window,
      document: {
        getElementById: () => null, createElement: () => ({ addEventListener() {} }),
        body: { append: frame => { result = frame.src; } }
      },
      matchMedia: () => ({ matches: browser }), localStorage: storage, sessionStorage: storage
    });
    return result;
  }
  const original = 'https://kikibytes.com/about/?ref=search#find-flask';
  const primary = 'https://www.kikibytes.com/';
  assert.equal(visit(original, {}), primary + 'about/?ref=search#find-flask');
  assert.equal(visit(primary, {}), 'https://kikibytes.com/lab-storage/');
  assert.equal(visit(primary, { 'lab-imported-v1': '1' }), null);
  assert.equal(visit(original, { 'lab-discoveries': 'pet' }), primary + 'lab-storage/');
  assert.equal(visit(original, {}, false), primary + 'lab-storage/');
  assert.equal(visit('http://localhost:8000/', {}), null);
});

function escapePuzzles() {
  const shared = read(resolve(siteRoot, 'scripts/site.js'));
  const game = read(resolve(siteRoot, 'scripts/circuit.js'));
  // Exercise the actual generator, save format and hint solver without the canvas.
  const source = [
    shared.slice(shared.indexOf('function shuffledRound('), shared.indexOf('function playOnceInView(')),
    game.slice(game.indexOf('  const { sin'), game.indexOf('  const cyan')),
    game.slice(game.indexOf('  const turn = mask'), game.indexOf('  function slot(')),
    '({ generate, bestRoute, flow, turn, resume(level, current) { campaign = { level, score: 0, current, recent: [] }; return board(); } })'
  ].join('\n');
  const math = Object.create(Math);
  let seed = 6789;
  math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  return runInNewContext(source, { Math: math, localStorage: { setItem() {} }, window: { dispatchEvent() {} }, Event });
}

test('Hamster adds a playable tile each Expert level and hints solve the boards at par', () => {
  const game = escapePuzzles();
  for (const level of [...Array.from({ length: 24 }, (_, i) => i + 1), 50, 250, 1000]) {
    const s = game.resume(level, null);
    const tiles = level < 3 ? 8 : level < 6 ? 12 : level < 10 ? 15 : Math.min(28, level + 6);
    assert.equal(s.tiles.filter(Boolean).length, tiles);
    assert.ok(s.x >= 16 && s.y >= 15 && s.y + s.h * s.size <= 108);
    assert.equal(s.turns, 0);
    assert.ok(s.par > 0 && s.par <= 3 * tiles);
    assert.equal(s.flow.complete, false);
    if (level >= 10) assert.ok(s.paths.every(route => route.path.length >= tiles - (level <= 22 ? 2 : 5)));
    for (let left = s.par; left > 0; left--) {
      const hint = game.bestRoute(s);
      assert.equal(hint.cost, left);
      assert.ok(s.tiles[hint.next]);
      s.tiles[hint.next] = game.turn(s.tiles[hint.next]);
    }
    assert.equal(game.flow(s).complete, true);
  }
});

test('Started Expert puzzles survive the change in board size', () => {
  const game = escapePuzzles();
  for (const level of [9, 10, 13, 22]) {
    const s = game.generate(level);
    const k = game.bestRoute(s).next;
    s.tiles[k] = game.turn(s.tiles[k]);
    s.moves++;
    const saved = { ...s, paths: undefined };
    const resumed = game.resume(Math.max(10, level), saved);
    assert.deepEqual([...resumed.tiles], [...s.tiles]);
    assert.equal(resumed.moves, 1);
    assert.equal(game.bestRoute(resumed).cost, s.par - 1);
    if (level === 9) assert.equal(game.resume(10, { ...saved, moves: 0 }).w, 6);
  }
});

test('Postmark Panic requires both edges of the seal inside the gold rails', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  const fits = runInNewContext(script + '\nmailFits');
  for (const zoom of [.5, 1, 2]) {
    for (const side of [-1, 1]) {
      const seal = x => ({ e: 160 + side * x * zoom, a: .7 * zoom });
      const slot = { e: 160, a: zoom };
      assert.ok(fits(seal(37), slot));
      assert.ok(!fits(seal(38), slot));
      slot.a *= .7;
      assert.ok(fits(seal(21), slot));
      assert.ok(!fits(seal(22), slot));
    }
  }
});

test('Postmark Panic narrows the target, switches slots and keeps reduced-motion stops reachable', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  const { createMailRoute, mailPass } = runInNewContext(script + '\n({ createMailRoute, mailPass })');
  const route = createMailRoute();
  let lastWidth = 1;
  while (route.lap <= 10) {
    const pass = mailPass(route, false);
    assert.equal(pass.singleTry, route.lap > 1 || route.number >= 3);
    assert.ok(pass.width >= .7 && pass.width <= lastWidth);
    lastWidth = pass.width;
    const slots = route.level.stamp === 'bot' ? 2 :
      route.level.stamp === 'love' || (route.lap >= 3 && route.level.stamp === 'bolt') ? 3 : 1;
    const lanes = route.lap % 3 === 2 ? 2 : 3;
    assert.equal(new Set(pass.positions).size, Math.min(slots, lanes));
    for (const x of pass.positions) assert.ok(Math.abs(x) + (route.level.drift || 0) < 185);
    const still = mailPass(route, true);
    assert.equal(still.singleTry, false);
    assert.equal(still.positions.length, 1);
    const step = still.boxes?.length === 3 ? 185 / 3 : 92.5;
    const nearest = Math.round(still.positions[0] / step) * step;
    assert.ok(Math.abs(nearest - still.positions[0]) + 14 <= 51);
    if (route.stop(true).state === 'win') lastWidth = 1;
  }
});

test('Postmark Panic gives each seal its own slot on every crossing', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  const { createMailRoute, mailPass } = runInNewContext(script + '\n({ createMailRoute, mailPass })');
  const route = createMailRoute();
  const contact = read(resolve(siteRoot, 'contact/index.html'));
  while (route.lap <= 7) {
    const seals = [ ['heart', 'star', 'diamond'], [], ['heart', 'star'] ][route.lap % 3];
    for (const still of [false, true]) {
      const pass = mailPass(route, still);
      const boxes = pass.boxes || [];
      assert.deepEqual(Array.from(boxes, box => box.seal).sort(), seals.slice().sort());
      if (!boxes.length) continue;
      assert.equal(pass.positions, boxes[0].positions);
      for (const box of boxes) {
        assert.ok(contact.includes('id="pixel-' + box.seal + '"'));
        assert.equal(box.positions.length, pass.positions.length);
      }
      for (let step = 0; step < pass.positions.length; step++) {
        const lanes = boxes.map(box => box.positions[step]).sort((a, b) => a - b);
        for (let i = 1; i < lanes.length; i++) assert.ok(lanes[i] - lanes[i - 1] >= 118 * pass.width);
      }
    }
    route.stop(true);
  }
});

test('Postmark Panic awards gold per clean stop, restores it and clears it for a new route', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  let saved;
  const localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  const resume = () => runInNewContext(script + '\ncreateMailRoute()', { localStorage });
  let route = resume();
  route.stop(true);
  route.stop(false);
  route.stop(true);
  route.stop(true);
  route.stop(false);
  route = resume();
  assert.equal(route.caught, 1);
  route.stop(true);
  assert.deepEqual(Array.from(route.levels.slice(0, 3), stop => stop.gold), [true, false, false]);
  const completed = route.levels;
  while (route.lap === 1) route.stop(true);
  assert.equal(completed.filter(stop => stop.gold).length, 4);
  assert.ok(!route.levels.some(stop => stop.gold));
  assert.ok(!resume().levels.some(stop => stop.gold));
});

test('Postmark Panic restores one try per letter, including mid-stop, without restoring gold', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  let saved;
  const localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  const resume = () => runInNewContext(script + '\ncreateMailRoute()', { localStorage });
  let route = resume();
  route.stop(true);
  route.stop(true);
  assert.equal(route.remaining, 3);
  route.stop(false);
  route.stop(false);
  assert.equal(route.remaining, 1);
  assert.equal(route.stop(true).state, 'caught');
  route = resume();
  assert.equal(route.remaining, 2);
  assert.equal(route.stop(true).state, 'delivered');
  assert.equal(route.remaining, 3);
  assert.equal(route.levels[2].gold, false);
});

test('Postmark Panic resets only the current route when the last try is spent', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  let saved;
  const localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  const resume = () => runInNewContext(script + '\ncreateMailRoute()', { localStorage });
  let route = resume();
  for (const lap of [1, 2]) {
    const first = route.level.stamp;
    assert.equal(route.remaining, 3);
    route.stop(true);
    assert.equal(route.stop(false).state, 'miss');
    assert.equal(route.remaining, 2);
    route.stop(true);
    assert.equal(route.remaining, 3);
    route.stop(false);
    route.stop(false);
    route = resume();
    assert.equal(route.remaining, 1);
    assert.ok(route.number > 1 && route.levels[0].gold);
    assert.equal(route.stop(false).state, 'failed');
    route = resume();
    assert.equal(route.lap, lap);
    assert.equal(route.level.stamp, first);
    assert.equal(route.number, 1);
    assert.equal(route.caught, 0);
    assert.equal(route.remaining, 3);
    assert.ok(route.levels.every(stop => !stop.gold));
    route.stop(false);
    while (route.lap === lap) route.stop(true);
    assert.equal(resume().remaining, 3);
  }
});

test('Postmark Panic resumes partial deliveries and keeps serving new routes', () => {
  const script = read(resolve(siteRoot, 'scripts/mail-game.js'));
  const saved = new Map();
  const localStorage = {
    getItem: key => saved.get(key),
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key)
  };
  const resume = () => runInNewContext(script + '\ncreateMailRoute()', { localStorage });
  let route = resume();
  assert.equal(route.total, 6);
  const stamps = new Set(route.levels.map(level => level.stamp));
  assert.equal(stamps.size, route.total, 'each stop earns a different stamp');
  const contact = read(resolve(siteRoot, 'contact/index.html'));
  for (const stamp of stamps) assert.ok(contact.includes(`id="post-${stamp}"`));
  for (let i = 1; i <= route.total; i++) {
    assert.equal(route.number, i);
    const count = route.level.targets.length;
    for (let n = 1; n <= count; n++) {
      const firstMiss = i === 3 && n === 2;
      if (firstMiss) assert.equal(route.stop(false).state, 'miss');
      route = resume();
      assert.equal(route.caught, n - 1);
      assert.equal(route.number, i);
      const result = route.stop(true);
      assert.equal(result.attempts, n + Number(firstMiss));
      assert.equal(result.state, n < count ? 'caught' : i === route.total ? 'win' : 'delivered');
    }
  }
  for (let lap = 2; lap <= 100; lap++) {
    route = resume();
    assert.equal(route.lap, lap);
    assert.equal(route.number, 1);
    assert.equal(route.caught, 0);
    assert.equal(route.levels.at(-1).stamp, 'love');
    assert.deepEqual(new Set(route.levels.map(level => level.stamp)), stamps);
    if (lap === 2) assert.notEqual(route.level.stamp, 'paw');
    for (const level of route.levels) {
      assert.ok(level.speed >= 720);
      for (let i = 0; i < level.targets.length; i++) {
        assert.equal(route.level.stamp, level.stamp);
        assert.equal(route.caught, i);
        route.stop(true);
      }
    }
  }
  assert.equal(resume().lap, 101);
  // Saves from before the route counter was added still resume in place.
  saved.set('kiki-mail-v1', JSON.stringify({ index: 2, caught: 1, tries: 2 }));
  route = resume();
  assert.equal(route.lap, 1);
  assert.equal(route.number, 3);
  assert.equal(route.caught, 1);
});

test('From Lolo, With Love introduces every color, awards rare milestones and continues past Supernova', () => {
  const hearts = openHearts({ getItem: () => null });
  const expected = new Map([
    [15, 'Overdrive'], [25, 'Holographic'], [50, 'Golden'], [75, 'Cosmic'],
    [100, 'Diamond'], [150, 'Supernova'], [175, 'Overdrive'], [300, 'Supernova']
  ]);
  const colors = new Set();
  let previous;
  for (let level = 1; level <= 1000; level++) {
    const stage = hearts.stageFor(level);
    const [name, , , , milestone] = stage.palette;
    if (level <= 14) colors.add(name);
    if (expected.has(level)) assert.equal(name, expected.get(level));
    if (level <= 150) assert.equal(Boolean(milestone), expected.has(level));
    else assert.equal(Boolean(milestone), level % 25 === 0);
    assert.notEqual(name, previous?.palette[0]);
    assert.equal(stage.sections, 5 + [3, 6, 10, 15, 25].filter(n => level >= n).length);
    assert.ok(stage.width >= 20 && stage.speed < .5 && stage.bombWidth < 28);
    if (previous) {
      assert.ok(stage.width <= previous.width);
      assert.ok(stage.speed >= previous.speed);
    }
    previous = stage;
  }
  assert.equal(colors.size, 14);
  assert.equal(new Set(Array.from(hearts.all, entry => entry[0])).size, 20);
});

test('Home discoveries and From Lolo, With Love progress survive reloads without overwriting each other', () => {
  const store = new Map();
  const storage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
  const home = openHearts(storage);
  const game = openHearts(storage);
  home.record(home.levelHeart(50));
  assert.equal(openHearts(storage).cleared, 0);
  game.record(game.levelHeart(1), 1);
  home.record(home.levelHeart(15));
  const restored = openHearts(storage);
  assert.equal(restored.cleared, 1);
  assert.deepEqual([...restored.found].sort(), ['Amber', 'Golden', 'Overdrive']);
  assert.match(read(resolve(siteRoot, 'privacy/index.html')), /highest completed level in From Lolo, With Love/);
});

test('The new heart order preserves unlocks across old and merged collections', () => {
  let save = JSON.stringify({ cleared: 6, found: ['Peach', 'Amber', 'Strawberry', 'Ruby'] });
  const storage = { getItem: () => save, setItem: (_, value) => { save = value; } };
  const hearts = openHearts(storage);
  assert.equal(hearts.levelHeart(1)[0], 'Amber');
  assert.equal(hearts.levelHeart(3)[0], 'Lemon');
  assert.equal(hearts.levelHeart(4)[0], 'Aqua');
  assert.equal(hearts.levelHeart(6)[0], 'Amethyst');
  assert.equal(hearts.levelHeart(12)[0], 'Ruby');
  assert.equal(hearts.cleared, 6);
  assert.deepEqual([...hearts.found].sort(), ['Amber', 'Amethyst', 'Lemon', 'Ruby']);
  hearts.record(hearts.levelHeart(7), 7);
  const updated = JSON.parse(save);
  assert.deepEqual(updated.found.sort(), ['Amber', 'Amethyst', 'Lemon', 'Ruby', 'Sapphire']);
  updated.found.push('Peach', 'Strawberry');
  save = JSON.stringify(updated);
  assert.equal(openHearts(storage).found.size, 5);
  save = JSON.stringify({ cleared: 3, found: ['Aqua', 'Mint', 'Amethyst'] });
  const previous = openHearts(storage);
  assert.equal(previous.cleared, 3);
  assert.deepEqual([...previous.found].sort(), ['Amber', 'Amethyst', 'Aqua', 'Lemon', 'Mint']);
  save = JSON.stringify({ cleared: 0, found: ['Amethyst', 'Aqua'] });
  assert.deepEqual([...openHearts(storage).found].sort(), ['Amethyst', 'Aqua']);
});

test('Invalid or disabled storage leaves From Lolo, With Love playable', () => {
  for (const data of ['bad json', '{"cleared":-2,"found":["unknown"]}', '{"cleared":1.5}']) {
    const hearts = openHearts({
      getItem: () => data,
      setItem: () => { throw new Error('Disabled'); }
    });
    assert.equal(hearts.cleared, 0);
    assert.equal(hearts.found.size, 0);
    hearts.record(hearts.levelHeart(1), 1);
    assert.equal(hearts.cleared, 1);
    assert.ok(hearts.found.has('Amber'));
  }
});

// The isolated storage document has no navigation, analytics or visible UI.
const storageFrame = resolve(siteRoot, 'lab-storage/index.html');
const pages = filesWithExtension(siteRoot, '.html').filter(file => file !== storageFrame);
const stylesheets = filesWithExtension(siteRoot, '.css');
const scripts = filesWithExtension(siteRoot, '.js');
const assetRoot = resolve(siteRoot, 'assets');
const assets = filesRecursively(assetRoot);
const publicPages = pages.filter((page) => page.endsWith(`${sep}index.html`));

function canonicalUrlFor(page) {
  const route = relative(siteRoot, dirname(page)).split(sep).join('/');
  return `https://www.kikibytes.com/${route ? `${route}/` : ''}`;
}

function assertBalancedMarkup(page, html) {
  const voidElements = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
    'meta', 'param', 'source', 'track', 'wbr',
  ]);
  const markup = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const stack = [];

  for (const match of markup.matchAll(/<(\/)?([a-z][\w:-]*)\b[^>]*(\/?)>/gi)) {
    const [, closing, rawName, selfClosing] = match;
    const name = rawName.toLowerCase();
    const closedSvgElement = (name === 'svg' || stack.includes('svg')) && match[0].endsWith('/>');
    if (voidElements.has(name) || selfClosing || closedSvgElement) continue;

    if (!closing) {
      stack.push(name);
      continue;
    }

    const openName = stack.pop();
    assert.equal(
      openName,
      name,
      `${displayPath(page)} closes </${name}> while <${openName ?? 'nothing'}> is open`,
    );
  }

  assert.deepEqual(stack, [], `${displayPath(page)} contains unclosed elements: ${stack.join(', ')}`);
}

function isRemoteOrDocumentReference(value) {
  return value.startsWith('#')
    || value.startsWith('//')
    || /^[a-z][a-z\d+.-]*:/i.test(value);
}

function localTarget(source, value) {
  const pathname = value.split(/[?#]/, 1)[0];
  let decodedPathname;

  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    assert.fail(`${displayPath(source)} contains an invalid encoded path: ${value}`);
  }

  const target = decodedPathname.startsWith('/')
    ? resolve(siteRoot, decodedPathname.slice(1))
    : resolve(dirname(source), decodedPathname);
  const targetRelativeToSite = relative(siteRoot, target);

  assert.ok(
    targetRelativeToSite !== '..'
      && !targetRelativeToSite.startsWith(`..${sep}`)
      && !isAbsolute(targetRelativeToSite),
    `${displayPath(source)} references a path outside site/: ${value}`,
  );

  return target;
}

function htmlReferences(html) {
  const references = [];
  const attributePattern = /\b(src|href|action|poster)\s*=\s*(["'])(.*?)\2/gi;
  const srcsetPattern = /\bsrcset\s*=\s*(["'])(.*?)\1/gi;

  for (const match of html.matchAll(attributePattern)) {
    references.push({ attribute: match[1].toLowerCase(), value: match[3].trim() });
  }

  // Include platform tiles and social images referenced only in metadata.
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attribute = htmlAttribute(tag, 'property') ?? htmlAttribute(tag, 'name');
    if (attribute === 'msapplication-TileImage') {
      references.push({ attribute, value: htmlAttribute(tag, 'content') });
      continue;
    }
    if (attribute !== 'og:image' && attribute !== 'twitter:image') continue;
    const url = new URL(htmlAttribute(tag, 'content'));
    assert.equal(url.origin, 'https://www.kikibytes.com', 'Social images must be self-hosted');
    references.push({ attribute, value: url.pathname });
  }

  for (const match of html.matchAll(srcsetPattern)) {
    for (const candidate of match[2].split(',')) {
      const value = candidate.trim().split(/\s+/, 1)[0];
      references.push({ attribute: 'srcset', value });
    }
  }

  return references;
}

function cssReferences(css) {
  const pattern = /url\(\s*(?:(["'])(.*?)\1|([^)'"\s][^)]*))\s*\)/gi;
  return [...css.matchAll(pattern)].map((match) => (match[2] ?? match[3]).trim());
}

function imageDimensions(imagePath) {
  const image = readFileSync(imagePath);
  if (image.subarray(1, 4).toString() === 'PNG') {
    return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
  }

  if (image.subarray(0, 4).toString() !== 'RIFF' || image.subarray(8, 12).toString() !== 'WEBP') {
    assert.fail(`${displayPath(imagePath)} uses an unsupported image format`);
  }

  let offset = 12;
  while (offset + 8 <= image.length) {
    const chunkType = image.subarray(offset, offset + 4).toString();
    const chunkSize = image.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;

    if (chunkType === 'VP8X') {
      return {
        width: image.readUIntLE(dataOffset + 4, 3) + 1,
        height: image.readUIntLE(dataOffset + 7, 3) + 1,
      };
    }
    if (chunkType === 'VP8 ') {
      return {
        width: image.readUInt16LE(dataOffset + 6) & 0x3fff,
        height: image.readUInt16LE(dataOffset + 8) & 0x3fff,
      };
    }
    if (chunkType === 'VP8L') {
      const packedDimensions = image.readUInt32LE(dataOffset + 1);
      return {
        width: (packedDimensions & 0x3fff) + 1,
        height: ((packedDimensions >>> 14) & 0x3fff) + 1,
      };
    }

    offset = dataOffset + chunkSize + (chunkSize % 2);
  }

  assert.fail(`${displayPath(imagePath)} has no recognizable WebP image chunk`);
}

function pngAlphaValues(png, label) {
  assert.equal(png.subarray(1, 4).toString(), 'PNG', `${label} must be a PNG`);
  assert.equal(png[24], 8, `${label} must use 8-bit channels`);
  assert.equal(png[25], 6, `${label} must use RGBA color`);
  assert.equal(png[28], 0, `${label} must not be interlaced`);

  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const rowLength = width * 4;
  const idatChunks = [];
  let chunkOffset = 8;

  while (chunkOffset < png.length) {
    const chunkLength = png.readUInt32BE(chunkOffset);
    const chunkType = png.toString('ascii', chunkOffset + 4, chunkOffset + 8);
    if (chunkType === 'IDAT') {
      idatChunks.push(png.subarray(chunkOffset + 8, chunkOffset + 8 + chunkLength));
    }
    if (chunkType === 'IEND') break;
    chunkOffset += chunkLength + 12;
  }

  const scanlines = inflateSync(Buffer.concat(idatChunks));
  let inputOffset = 0;
  let previousRow = Buffer.alloc(rowLength);
  const alphaValues = new Set();

  const paeth = (left, above, upperLeft) => {
    const estimate = left + above - upperLeft;
    const leftDistance = Math.abs(estimate - left);
    const aboveDistance = Math.abs(estimate - above);
    const upperLeftDistance = Math.abs(estimate - upperLeft);
    if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) return left;
    if (aboveDistance <= upperLeftDistance) return above;
    return upperLeft;
  };

  for (let y = 0; y < height; y += 1) {
    const filter = scanlines[inputOffset];
    inputOffset += 1;
    const row = Buffer.alloc(rowLength);

    for (let x = 0; x < rowLength; x += 1) {
      const raw = scanlines[inputOffset + x];
      const left = x >= 4 ? row[x - 4] : 0;
      const above = previousRow[x];
      const upperLeft = x >= 4 ? previousRow[x - 4] : 0;
      let value;

      if (filter === 0) value = raw;
      else if (filter === 1) value = raw + left;
      else if (filter === 2) value = raw + above;
      else if (filter === 3) value = raw + Math.floor((left + above) / 2);
      else if (filter === 4) value = raw + paeth(left, above, upperLeft);
      else assert.fail(`${label} uses an unsupported PNG filter`);

      row[x] = value & 255;
    }

    for (let x = 3; x < rowLength; x += 4) alphaValues.add(row[x]);
    previousRow = row;
    inputOffset += rowLength;
  }

  return alphaValues;
}

function htmlAttribute(tag, attribute) {
  return tag.match(new RegExp(`\\b${attribute}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2];
}

function assertLocalReferenceResolves(source, value) {
  assert.notEqual(value, '', `${displayPath(source)} contains an empty local reference`);
  if (isRemoteOrDocumentReference(value)) return;

  const target = localTarget(source, value);
  assert.ok(existsSync(target), `${displayPath(source)} references missing local path ${value}`);
  assert.ok(
    statSync(target).isFile() || statSync(target).isDirectory(),
    `${displayPath(source)} references unsupported local target ${value}`,
  );
}

test('the deployment root contains discoverable HTML, CSS, and JavaScript', () => {
  assert.ok(pages.length > 0, 'site/ must contain at least one HTML page');
  assert.ok(stylesheets.length > 0, 'site/ must contain at least one stylesheet');
  assert.ok(scripts.length > 0, 'site/ must contain at least one JavaScript file');
  assert.ok(pages.includes(resolve(siteRoot, 'index.html')), 'site/index.html is required');
});

test('every page has essential metadata and accessible document landmarks', () => {
  for (const page of pages) {
    const html = read(page);
    const pageName = displayPath(page);

    assert.match(html, /<!doctype html>/i, `${pageName} is missing an HTML doctype`);
    assert.match(html, /<html\b[^>]*\bclass=["'][^"']*no-js[^"']*["'][^>]*\blang=["']en["']/i, `${pageName} must start in the no-js state and declare lang="en"`);
    assert.match(html, /<meta\b[^>]*\bcharset=["']?utf-8["']?/i, `${pageName} must declare UTF-8`);
    assert.match(html, /<meta\b[^>]*\bname=["']viewport["']/i, `${pageName} is missing viewport metadata`);
    assert.match(html, /<meta\b(?=[^>]*\bname=["']description["'])(?=[^>]*\bcontent=["'][^"']+["'])[^>]*>/i, `${pageName} is missing a meta description`);
    assert.match(html, /<title>\s*[^<]+\s*<\/title>/i, `${pageName} is missing a document title`);
    assert.match(html, /<link\b(?=[^>]*\brel=["'][^"']*\bicon\b[^"']*["'])[^>]*>/i, `${pageName} is missing a favicon`);
    assert.match(html, /<link\b(?=[^>]*\brel=["']icon["'])(?=[^>]*\bhref=["']\/favicon\.ico["'])(?=[^>]*\btype=["']image\/x-icon["'])(?=[^>]*\bsizes=["']16x16 32x32 48x48 96x96["'])[^>]*>/i, `${pageName} must reference the root multi-size ICO`);
    assert.match(html, /<link\b(?=[^>]*\brel=["']icon["'])(?=[^>]*\btype=["']image\/png["'])(?=[^>]*\bhref=["']\/assets\/icons\/kiki-heart-192\.png["'])[^>]*>/i, `${pageName} must use the Android launcher artwork for its PNG fallback`);
    assert.match(html, /<link\b(?=[^>]*\brel=["']apple-touch-icon["'])(?=[^>]*\bhref=["']\/apple-touch-icon\.png["'])[^>]*>/i, `${pageName} must include the Apple touch icon`);
    assert.match(html, /<link\b(?=[^>]*\brel=["']manifest["'])(?=[^>]*\bhref=["']\/site\.webmanifest["'])[^>]*>/i, `${pageName} must include the web app manifest`);
    assert.match(html, /<meta\b(?=[^>]*\bname=["']msapplication-TileImage["'])(?=[^>]*\bcontent=["']\/assets\/icons\/kiki-heart-192\.png["'])[^>]*>/i, `${pageName} must include the Windows tile icon`);
    assert.match(html, /<main\b[^>]*\bid=["']main-content["'][^>]*>/i, `${pageName} is missing the main landmark`);
    assert.match(html, /<a\b(?=[^>]*\bclass=["'][^"']*\bskip-link\b[^"']*["'])(?=[^>]*\bhref=["']#main-content["'])[^>]*>/i, `${pageName} is missing a skip link to #main-content`);
    assert.equal((html.match(/<h1\b/gi) ?? []).length, 1, `${pageName} must contain exactly one h1`);
    assert.doesNotMatch(html, /\b(?:href|src)\s*=\s*["']\s*javascript:/i, `${pageName} must not use javascript: URLs`);

    const ids = [...html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/gi)].map((match) => match[2]);
    assert.equal(new Set(ids).size, ids.length, `${pageName} contains duplicate id attributes`);
    assertBalancedMarkup(page, html);

    const logos = [...html.matchAll(/<img\b[^>]*\bsrc=["']\/assets\/icons\/cat-head\.webp["'][^>]*>/gi)];
    assert.equal(logos.length, 2, `${pageName} must include the shared brand logo`);
    for (const [logo] of logos) {
      assert.match(logo, /\bwidth=["']121["']/i, `${pageName} has an incorrect logo width`);
      assert.match(logo, /\bheight=["']100["']/i, `${pageName} has an incorrect logo height`);
    }

    assert.equal((html.match(/<footer\b/gi) ?? []).length, 1, `${pageName} must contain one footer`);
    assert.equal((html.match(/class=["'][^"']*footer-heading[^"']*["']/gi) ?? []).length, 2, `${pageName} must include Navigation and Connect footer headings`);
    assert.equal((html.match(/class=["'][^"']*social-icon-link[^"']*["']/gi) ?? []).length, 3, `${pageName} must include all three shared social links`);
    assert.match(html, /<script\b[^>]*\bdefer\b[^>]*\bsrc=["']https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js["'][^>]*\bdata-cf-beacon=/i, `${pageName} must load the shared analytics beacon`);

    const head = html.split('</head>')[0];
    const stylesheetOrder = [...head.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)]
      .map((match) => match[1].replace(/\?v=\d+$/, ''));
    assert.deepEqual(
      stylesheetOrder,
      ['/styles/tokens.css', '/styles/base.css', '/styles/components.css', '/styles/pages.css'],
      `${pageName} must load the shared style layers in canonical order`,
    );
  }
});

test('shared header and footer markup cannot drift between routes', () => {
  function normalizedFragment(page, element) {
    const fragment = read(page).match(new RegExp(`<${element}\\b[\\s\\S]*?<\\/${element}>`, 'i'))?.[0];
    assert.ok(fragment, `${displayPath(page)} is missing its ${element}`);
    return fragment
      .replace(/ class=["']is-active["']/g, '')
      .replace(/ aria-current=["']page["']/g, '')
      .replace(/>\s+</g, '><')
      .replace(/\s+/g, ' ')
      .trim();
  }

  for (const element of ['header', 'footer']) {
    const expected = normalizedFragment(pages[0], element);
    for (const page of pages.slice(1)) {
      assert.equal(normalizedFragment(page, element), expected, `${displayPath(page)} has drifted shared ${element} markup`);
    }
  }
});

test('jump links land on real sections, including links to sections on other pages', () => {
  for (const page of pages) {
    for (const { attribute, value } of htmlReferences(read(page))) {
      if (attribute !== 'href' || !value.includes('#') || !/^(?:#|\/(?!\/))/.test(value)) continue;
      const [path, fragment] = value.split('#');
      const target = path ? localTarget(page, path) : page;
      const html = read(statSync(target).isDirectory() ? resolve(target, 'index.html') : target);
      assert.ok(fragment && html.includes(`id="${fragment}"`), `${displayPath(page)} links to missing ${value}`);
    }
  }
});

test('public routes expose consistent search and social metadata', () => {
  const canonicalUrls = new Set();

  for (const page of publicPages) {
    const html = read(page);
    const pageName = displayPath(page);
    const canonicalUrl = canonicalUrlFor(page);
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex|<title>[^<]*mockup/i);

    assert.match(html, new RegExp(`<link\\b[^>]*\\brel=["']canonical["'][^>]*\\bhref=["']${canonicalUrl.replaceAll('/', '\\/')}["']`, 'i'), `${pageName} has an incorrect canonical URL`);
    assert.match(html, /<meta\b[^>]*\bproperty=["']og:title["'][^>]*\bcontent=["'][^"']+["']/i, `${pageName} is missing og:title`);
    assert.match(html, /<meta\b[^>]*\bproperty=["']og:description["'][^>]*\bcontent=["'][^"']+["']/i, `${pageName} is missing og:description`);
    assert.match(html, new RegExp(`<meta\\b[^>]*\\bproperty=["']og:url["'][^>]*\\bcontent=["']${canonicalUrl.replaceAll('/', '\\/')}["']`, 'i'), `${pageName} has an incorrect og:url`);
    assert.match(html, /<meta\b[^>]*\bproperty=["']og:image["'][^>]*\bcontent=["']https:\/\/www\.kikibytes\.com\/assets\/[^"']+["']/i, `${pageName} is missing a local Open Graph image`);
    assert.match(html, /<meta\b[^>]*\bname=["']twitter:card["'][^>]*\bcontent=["']summary_large_image["']/i, `${pageName} is missing its Twitter card type`);
    assert.ok(!canonicalUrls.has(canonicalUrl), `${canonicalUrl} is used by more than one page`);
    canonicalUrls.add(canonicalUrl);
  }

  const notFoundPage = read(resolve(siteRoot, '404.html'));
  assert.match(notFoundPage, /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["']noindex["']/i);

  const robots = read(resolve(siteRoot, 'robots.txt'));
  const sitemap = read(resolve(siteRoot, 'sitemap.xml'));
  assert.match(robots, /Sitemap: https:\/\/www\.kikibytes\.com\/sitemap\.xml/);
  for (const canonicalUrl of canonicalUrls) {
    assert.match(sitemap, new RegExp(`<loc>${canonicalUrl.replaceAll('/', '\\/')}<\\/loc>`), `sitemap.xml is missing ${canonicalUrl}`);
  }
});

test('The storage frame only loads the local save helper and stays out of search', () => {
  const html = read(storageFrame);
  assertBalancedMarkup(storageFrame, html);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.deepEqual(htmlReferences(html).map(item => item.value), ['/scripts/lab-storage.js?v=1', '/']);
  const headers = read(resolve(siteRoot, '_headers'));
  assert.ok(headers.includes("frame-ancestors 'none'; frame-src https://kikibytes.com/lab-storage/ https://www.kikibytes.com/lab-storage/;"));
  assert.ok(headers.includes("/lab-storage/\n  ! Content-Security-Policy\n  Content-Security-Policy: default-src 'none'; script-src 'self'; frame-ancestors https://kikibytes.com https://www.kikibytes.com;"));
});

test('all local HTML and CSS references stay inside site/ and resolve', () => {
  for (const page of [...pages, storageFrame]) {
    for (const { value } of htmlReferences(read(page))) {
      assertLocalReferenceResolves(page, value);
    }
  }

  for (const stylesheet of stylesheets) {
    for (const value of cssReferences(read(stylesheet))) {
      assertLocalReferenceResolves(stylesheet, value);
    }
  }
});

test('every image reserves its intrinsic aspect ratio', () => {
  for (const page of pages) {
    for (const match of read(page).matchAll(/<img\b[^>]*>/gi)) {
      const tag = match[0];
      const source = htmlAttribute(tag, 'src');
      const width = Number(htmlAttribute(tag, 'width'));
      const height = Number(htmlAttribute(tag, 'height'));

      assert.notEqual(htmlAttribute(tag, 'alt'), undefined, `${displayPath(page)} contains an image without alt text`);
      assert.ok(width > 0 && height > 0, `${displayPath(page)} contains an image without positive width and height`);
      if (!source || isRemoteOrDocumentReference(source)) continue;

      const target = localTarget(page, source);
      if (!/\.(?:png|webp)$/i.test(target)) continue;
      assert.deepEqual(
        { width, height },
        imageDimensions(target),
        `${displayPath(page)} declares the wrong intrinsic dimensions for ${source}`,
      );
    }
  }
});

test('studio scenes reserve the full painting for the aligned interactive controls', () => {
  for (const route of ['index.html', 'about/index.html', 'projects/index.html', 'contact/index.html']) {
    const page = resolve(siteRoot, route);
    const scene = read(page).match(/<img\b[^>]*class="studio-scene"[^>]*>/)?.[0];
    assert.ok(scene, route);
    assert.equal(htmlAttribute(scene, 'fetchpriority'), 'high');
    assert.notEqual(htmlAttribute(scene, 'loading'), 'lazy');
    const target = localTarget(page, htmlAttribute(scene, 'src'));
    assert.deepEqual(imageDimensions(target), {
      width: Number(htmlAttribute(scene, 'width')),
      height: Number(htmlAttribute(scene, 'height')),
    });
  }
});

test('project cards offer smaller images and hall thumbnails retain full-size views', () => {
  for (const route of ['index.html', 'projects/index.html']) {
    const page = resolve(siteRoot, route);
    const previews = read(page).match(/<img\b[^>]*src="[^"]+\/preview\.webp[^"]*"[^>]*>/g);
    assert.ok(previews?.length, route);
    for (const img of previews) {
      assert.equal(htmlAttribute(img, 'loading'), 'lazy');
      assert.ok(htmlAttribute(img, 'sizes'));
      const full = localTarget(page, htmlAttribute(img, 'src'));
      const [small, width] = htmlAttribute(img, 'srcset').split(',')[0].split(' ');
      const asset = localTarget(page, small);
      assert.equal(width, imageDimensions(asset).width + 'w');
      assert.ok(statSync(asset).size < statSync(full).size);
    }
  }
  const page = resolve(siteRoot, 'projects/lucky-hall-bingo/index.html');
  const halls = read(page).matchAll(/<details name="hall"([^>]*)>([\s\S]*?)<\/details>/g);
  for (const [, attributes, content] of halls) {
    if (/\bopen\b/.test(attributes)) continue;
    const [thumb, full] = [...content.matchAll(/<img src="([^"]+)"/g)].map(match => localTarget(page, match[1]));
    assert.equal(thumb, full.replace(/\.webp$/, '-thumb.webp'));
    assert.ok(statSync(thumb).size < statSync(full).size);
  }
});

test('Lucky Hall keeps the game page and its styles within the shared navigation', () => {
  const html = read(resolve(siteRoot, 'projects/lucky-hall-bingo/index.html'));
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.doesNotMatch(main, /<iframe\b|<script\b|lhb-screenshot-link/i);
  assert.match(main, /<template shadowrootmode="open">/);
  assert.match(main, /<link rel="stylesheet" href="\/projects\/lucky-hall-bingo\/about\.css(?:\?v=\d+)?">/);
  assert.match(main, /<div class="game-content hall-guide">/);
  assert.match(main, /Ask <span>Lucky\.<\/span>/);
  assert.match(main, /cannot be exchanged for cash or real-world prizes/);
  for (const route of ['', 'about/', 'support/', 'privacy/', 'terms/']) {
    assert.ok(main.includes(`href="https://luckyhallbingo.com/${route}"`), `Missing game link to /${route}`);
  }
  assert.match(main, /href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.luckyhallbingo\.lucky_hall_bingo/);
  assert.equal(main.match(/<details name="hall"/g)?.length, 6);
  assert.equal(main.match(/data-card-src="/g)?.length, 6);
  assert.equal(main.match(/data-ball-src="/g)?.length, 6);
  assert.equal(main.match(/class="call-slot"/g)?.length, 3);
  const halls = [...main.matchAll(/data-hall="([^"]+)"/g)].map(match => match[1]);
  const music = [...html.matchAll(/<audio data-hall-music="([^"]+)" src="[^"]+" preload="none" loop>/g)];
  assert.equal(new Set(halls).size, 6);
  assert.ok(halls.includes('royal-riches'));
  assert.deepEqual(music.map(match => match[1]).sort(), halls.sort());
  assert.equal(main.match(/<details name="dauber"/g)?.length, 3);
  for (const name of ['sample-card', 'collection charms', 'collection tickets', 'bingo-cage', 'lucky-seven', 'lucky-bottle']) {
    assert.ok(main.includes('class="' + name + '"'), name);
  }
  for (const script of ['hall-play.js', 'collectibles.js']) {
    assert.ok(html.includes('src="/scripts/' + script));
  }
});

test('Lucky Hall uses a fixed upstream and returns local content when unavailable', async (t) => {
  const base = 'https://www.kikibytes.com/projects/lucky-hall-bingo/';
  const env = { ASSETS: { fetch: async url => new Response(new URL(url).pathname) } };
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  t.mock.method(console, 'warn', () => {});
  const request = new Request(base + '?preview=1', { headers: { Cookie: 'example=private' } });
  const page = await worker.fetch(request, env);
  assert.equal(await page.text(), '/projects/lucky-hall-bingo/');
  const [url, options] = upstream.mock.calls[0].arguments;
  assert.equal(url, 'https://luckyhallbingo.com/about/');
  assert.equal(options.headers, undefined);
  assert.equal(options.redirect, 'manual');

  const css = await onRequest({ request: new Request(base + 'about.css'), env });
  assert.equal(await css.text(), '/projects/lucky-hall-bingo/about.css');
  const logo = await worker.fetch(new Request(base + 'media/brand/luckyhall-logo-v2.webp'), env);
  assert.equal(await logo.text(), '/assets/projects/lucky-hall/logo.webp');
  const previousCalls = upstream.mock.callCount();
  for (const path of ['media/brand/example.js', 'media/unrelated/example.webp', 'media//example.com/test.webp']) {
    const response = await worker.fetch(new Request(base + path), env);
    assert.equal(response.status, 404);
  }
  assert.equal(upstream.mock.callCount(), previousCalls);
});

test('the interactive fallback stays styled while the older game page is live', async (t) => {
  const request = new Request('https://www.kikibytes.com/projects/lucky-hall-bingo/about.css');
  const env = { ASSETS: { fetch: async () => new Response('local styles') } };
  t.mock.method(globalThis, 'fetch', async () => new Response('.hall-guide .window-sky, .hall-actions svg, .celestial-angelic-ball { position: absolute; }', {
    headers: { 'Content-Type': 'text/css' },
  }));
  t.mock.method(console, 'warn', () => {});
  assert.equal(await (await worker.fetch(request, env)).text(), 'local styles');
});

test('live game styles stay isolated and keep the studio security headers', async (t) => {
  const request = new Request('https://www.kikibytes.com/projects/lucky-hall-bingo/about.css');
  const headers = { 'Content-Type': 'text/css', 'Content-Security-Policy': "default-src 'self'" };
  const env = { ASSETS: { fetch: async () => new Response('fallback', { headers }) } };
  t.mock.method(globalThis, 'fetch', async url => new Response(url.endsWith('about.css')
    ? '.hall-guide .window-sky, .hall-name b, .card-frame, .call-slot { position: absolute; } main { color: green; }' : ':root { --ink: green; } body { margin: 0; }', { headers }));
  const response = await worker.fetch(request, env);
  assert.equal(response.headers.get('Content-Security-Policy'), headers['Content-Security-Policy']);
  const css = await response.text();
  assert.match(css, /:host \{ --ink: green; \}/);
  assert.match(css, /\.game-content \{ color: green; \}/);
  assert.match(css, /\.about-page \{ margin: 0; \}/);
});

test('the contact form preserves its fallback, abuse controls, and AJAX endpoint', () => {
  const contactPage = read(resolve(siteRoot, 'contact/index.html'));
  const script = read(resolve(siteRoot, 'scripts/site.js'));

  assert.match(contactPage, /<form\b(?=[^>]*\bclass=["'][^"']*\bcontact-form\b[^"']*["'])(?=[^>]*\baction=["']https:\/\/formsubmit\.co\/hello@kikibytes\.com["'])(?=[^>]*\bmethod=["']post["'])[^>]*>/i);
  assert.match(contactPage, /<button class="button button-primary" type="submit">/);
  assert.match(contactPage, /\bname=["']_honey["']/i);
  assert.match(script, /fetch\(["']https:\/\/formsubmit\.co\/ajax\/hello@kikibytes\.com["']/);
  assert.match(script, /cooldownMs\s*=\s*60_000/);
  assert.doesNotMatch(script, /\.innerHTML\s*=/i);
});

test('Cloudflare headers and redirects preserve deployment contracts', () => {
  const headersPath = resolve(siteRoot, '_headers');
  const redirectsPath = resolve(siteRoot, '_redirects');
  assert.ok(existsSync(headersPath), 'site/_headers is required in the deployment root');
  assert.ok(existsSync(redirectsPath), 'site/_redirects is required in the deployment root');

  const headers = read(headersPath);
  for (const header of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy',
  ]) {
    assert.match(headers, new RegExp(`^\\s+${header}:`, 'm'), `site/_headers is missing ${header}`);
  }
  assert.match(headers, /^\s+Content-Security-Policy:.*\bscript-src\b.*https:\/\/static\.cloudflareinsights\.com/m);
  assert.match(headers, /^\s+Content-Security-Policy:.*\bconnect-src\b.*https:\/\/formsubmit\.co/m);
  assert.match(headers, /^\s+Content-Security-Policy:.*\bform-action\b.*https:\/\/formsubmit\.co/m);
  assert.doesNotMatch(headers, /\bimmutable\b/, 'non-fingerprinted assets must not be cached as immutable');

  for (const page of pages) {
    const html = read(page);
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => JSON.parse(match[1]), `${displayPath(page)} contains invalid JSON-LD`);
      const hash = createHash('sha256').update(match[1]).digest('base64');
      assert.ok(headers.includes(`'sha256-${hash}'`), `${displayPath(page)} JSON-LD is not allowed by the Content Security Policy`);
    }
  }

  const redirectSources = new Set();
  const redirectLines = read(redirectsPath)
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+#.*$/, '').trim())
    .filter(Boolean);

  assert.ok(redirectLines.length > 0, 'site/_redirects must define at least one redirect');
  for (const line of redirectLines) {
    const fields = line.split(/\s+/);
    assert.ok(fields.length === 2 || fields.length === 3, `invalid redirect rule: ${line}`);
    const [source, destination, status = '301'] = fields;
    assert.ok(source.startsWith('/'), `redirect source must start with /: ${line}`);
    assert.notEqual(source, destination, `redirect must not loop to itself: ${line}`);
    assert.ok(/^\d{3}(?:!)?$/.test(status), `invalid redirect status: ${line}`);
    assert.ok(!redirectSources.has(source), `duplicate redirect source: ${source}`);
    redirectSources.add(source);

    if (!isRemoteOrDocumentReference(destination) && !/[*:]/.test(destination)) {
      const target = localTarget(redirectsPath, destination);
      assert.ok(existsSync(target), `redirect destination does not resolve: ${line}`);
    }
  }
});

test('older Android launch URLs and shortcuts resolve to the current heart artwork', () => {
  const oldIcon = '/assets/icons/cat-head-favicon-192.png';
  const manifest = JSON.parse(read(resolve(siteRoot, 'site.webmanifest')));
  const icon = manifest.icons.find(item => item.sizes === '192x192').src;
  assert.ok(!existsSync(localTarget(siteRoot, oldIcon)));
  assert.ok(read(resolve(siteRoot, '_redirects')).split(/\r?\n/).includes(`${oldIcon} ${icon} 301`));
  for (const page of pages) {
    const html = read(page);
    assert.ok(!html.includes(oldIcon), displayPath(page));
    const shortcut = html.match(/<link\b[^>]*rel="shortcut icon"[^>]*>/i);
    assert.equal(htmlAttribute(shortcut[0], 'href'), icon, displayPath(page));
  }
  const launch = read(resolve(siteRoot, 'styles/pages.css')).match(/\.lab-launch:is\([^{]+\{([^}]+)\}/);
  assert.ok(launch[1].includes('background: ' + manifest.background_color + ';'));
});

test('referenced content images use WebP, with explicit favicon exceptions', () => {
  const sources = [...pages, ...stylesheets, ...scripts].map(read).join('\n');
  const legacyImages = [...sources.matchAll(/assets\/[^\s"')]+\.(?:png|jpe?g)/gi)]
    .map((match) => match[0])
    .filter((path) => ![
      'assets/icons/kiki-heart-192.png',
      'assets/icons/kiki-heart-512.png',
    ].some((allowedPath) => path.endsWith(allowedPath)));

  assert.deepEqual(legacyImages, []);
});

test('legal pages stay aligned with the current website and its data flows', () => {
  const privacy = read(resolve(siteRoot, 'privacy/index.html'));
  const terms = read(resolve(siteRoot, 'terms/index.html'));
  const contact = read(resolve(siteRoot, 'contact/index.html'));

  for (const [name, html] of [['privacy', privacy], ['terms', terms]]) {
    assert.match(html, /Effective and last updated: August 12, 2026/, `${name} must show its current effective date`);
    const contents = html.match(/<nav class="legal-toc"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const links = [...contents.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
    const sections = [...html.matchAll(/<h2 id="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, sections, `${name} must link to every policy section in reading order`);
  }

  for (const disclosure of [
    /Cloudflare Web Analytics/,
    /unsampled Web Analytics data for seven days/,
    /aggregated dashboard metrics available for six months/,
    /FormSubmit states[^<]*<\/a> that it retains submissions for 30 days/,
    /Google reCAPTCHA/,
    /one-minute browser-side cooldown/,
    /Do Not Track/,
    /Global Privacy Control/,
    /do not sell personal information/,
    /Children under 13 should not use the contact form/,
    /single response and then promptly delete it/,
    /Privacy appeal/,
    /does not automatically apply to a future KikiBytes app or game/,
  ]) {
    assert.match(privacy, disclosure, `privacy policy is missing required disclosure ${disclosure}`);
  }

  for (const protection of [
    /doing business as KikiBytes Labs/,
    /These Terms do not automatically govern a future app, game/,
    /parent or legal guardian who reviews and agrees/,
    /public-search indexing consistent with our robots\.txt file/,
    /does not apply to personal information, support requests/,
    /release dates are illustrative and informational/,
    /fraud or fraudulent misrepresentation/,
    /gross negligence/,
    /nonwaivable protections/,
  ]) {
    assert.match(terms, protection, `terms are missing required protection ${protection}`);
  }

  assert.match(contact, /By submitting, you agree to our <a href="\/terms\/">terms of service<\/a> and acknowledge our <a href="\/privacy\/">privacy policy<\/a>/);
});

test('the repository contains no duplicate, orphaned, or misplaced public assets', () => {
  const referencedAssets = new Set();

  const manifest = resolve(siteRoot, 'site.webmanifest');
  const { icons, id, start_url } = JSON.parse(read(manifest));
  assert.equal(id, '/', 'Keep the original installed app identity');
  assert.equal(start_url, '/#launch');
  assert.match(read(resolve(siteRoot, 'index.html')), /id="launch" class="lab-launch"/);
  for (const size of [192, 512]) {
    const icon = icons.find(item => item.sizes === size + 'x' + size);
    assert.ok(icon?.purpose.includes('maskable'), 'Android needs a maskable ' + size + 'px icon');
    assert.equal(icon.src, '/assets/icons/kiki-heart-' + size + '.png');
    const target = localTarget(manifest, icon.src);
    const data = readFileSync(target);
    assert.equal(data.subarray(1, 4).toString(), 'PNG');
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
    referencedAssets.add(target);
  }

  for (const page of pages) {
    for (const { value } of htmlReferences(read(page))) {
      if (isRemoteOrDocumentReference(value)) continue;
      const target = localTarget(page, value);
      if (target.startsWith(`${assetRoot}${sep}`)) referencedAssets.add(target);
    }
  }

  for (const stylesheet of stylesheets) {
    for (const value of cssReferences(read(stylesheet))) {
      if (isRemoteOrDocumentReference(value)) continue;
      const target = localTarget(stylesheet, value);
      if (target.startsWith(`${assetRoot}${sep}`)) referencedAssets.add(target);
    }
  }

  // The Pages Function can serve a local fallback when a remote image fails.
  const handler = read(resolve(repositoryRoot, 'functions/projects/lucky-hall-bingo/[[path]].js'));
  for (const [, asset] of handler.matchAll(/['"](\/assets\/[^'"]+\.webp)['"]/g)) {
    const path = localTarget(siteRoot, asset);
    assert.ok(existsSync(path), 'Missing local media fallback ' + asset);
    referencedAssets.add(path);
  }

  const intentionalSupportFiles = new Set([resolve(assetRoot, 'fonts/LICENSE.txt')]);
  for (const asset of assets) {
    assert.ok(
      referencedAssets.has(asset) || intentionalSupportFiles.has(asset),
      `${displayPath(asset)} is not referenced by the site`,
    );
  }

  const hashes = new Map();
  for (const asset of assets.filter((path) => !path.endsWith('.txt'))) {
    const hash = createHash('sha256').update(readFileSync(asset)).digest('hex');
    const existingAsset = hashes.get(hash);
    if (existingAsset) {
      assert.fail(`${displayPath(asset)} duplicates ${displayPath(existingAsset)}`);
    }
    hashes.set(hash, asset);
  }

  const rootFiles = readdirSync(repositoryRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
  assert.deepEqual(rootFiles.filter((name) => /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(name)), [], 'public images do not belong at the repository root');
  assert.ok(!existsSync(resolve(repositoryRoot, '.DS_Store')), '.DS_Store must not exist at the repository root');
  assert.ok(!existsSync(resolve(siteRoot, 'README.md')), 'repository documentation must not be deployed from site/');
  assert.deepEqual(filesRecursively(siteRoot).filter((path) => path.endsWith(`${sep}.DS_Store`)), [], '.DS_Store files must not be deployed');

  const touchIcon = readFileSync(resolve(siteRoot, 'apple-touch-icon.png'));
  assert.equal(touchIcon.subarray(1, 4).toString(), 'PNG', 'apple-touch-icon.png must be a PNG');
  assert.equal(touchIcon.readUInt32BE(16), 180, 'apple-touch-icon.png must be 180px wide');
  assert.equal(touchIcon.readUInt32BE(20), 180, 'apple-touch-icon.png must be 180px tall');
  const touchIconAlpha = pngAlphaValues(touchIcon, 'apple-touch-icon.png');
  assert.ok(touchIconAlpha.has(0), 'apple-touch-icon.png must keep a transparent background');
  assert.ok(touchIconAlpha.has(255), 'apple-touch-icon.png must keep opaque artwork');

  const icoFavicon = readFileSync(resolve(siteRoot, 'favicon.ico'));
  assert.equal(icoFavicon.readUInt16LE(0), 0, 'favicon.ico has an invalid header');
  assert.equal(icoFavicon.readUInt16LE(2), 1, 'favicon.ico must contain icon images');
  const icoImageCount = icoFavicon.readUInt16LE(4);
  assert.equal(icoImageCount, 4, 'favicon.ico must contain the four browser-focused icon sizes');

  const icoSizes = [];
  for (let index = 0; index < icoImageCount; index += 1) {
    const entryOffset = 6 + index * 16;
    const width = icoFavicon.readUInt8(entryOffset) || 256;
    const height = icoFavicon.readUInt8(entryOffset + 1) || 256;
    const imageOffset = icoFavicon.readUInt32LE(entryOffset + 12);
    const imageLength = icoFavicon.readUInt32LE(entryOffset + 8);
    icoSizes.push(width);

    assert.equal(height, width, `favicon.ico ${width}px image must be square`);
    assert.equal(icoFavicon.readUInt16LE(entryOffset + 4), 1, `favicon.ico ${width}px image must use one color plane`);
    assert.equal(icoFavicon.readUInt16LE(entryOffset + 6), 32, `favicon.ico ${width}px image must retain 32-bit alpha`);
    assert.equal(icoFavicon.readUInt32LE(imageOffset), 40, `favicon.ico ${width}px image must use a browser-compatible bitmap header`);
    assert.equal(icoFavicon.readInt32LE(imageOffset + 4), width, `favicon.ico ${width}px bitmap width is invalid`);
    assert.equal(icoFavicon.readInt32LE(imageOffset + 8), height * 2, `favicon.ico ${width}px bitmap height must include its transparency mask`);
    assert.ok(imageOffset + imageLength <= icoFavicon.length, `favicon.ico ${width}px image exceeds the file boundary`);

    const alphaValues = [];
    const pixelStart = imageOffset + 40;
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      alphaValues.push(icoFavicon[pixelStart + pixel * 4 + 3]);
    }
    assert.ok(alphaValues.includes(0), `favicon.ico ${width}px image needs transparent background pixels`);
    assert.ok(alphaValues.includes(255), `favicon.ico ${width}px image needs opaque artwork pixels`);
  }
  assert.deepEqual(icoSizes, [16, 32, 48, 96], 'favicon.ico must provide crisp standard browser sizes');
});

test('legacy implementations are not retained alongside current components', () => {
  const css = stylesheets.map(read).join('\n');
  const html = pages.map(read).join('\n');

  assert.doesNotMatch(css, /body:has\(/, 'use stable page classes rather than relational legacy selectors');
  assert.doesNotMatch(css, /about\.png/, 'obsolete asset-coupled About selectors must not return');
  assert.doesNotMatch(css, /\.section-title-label\s+h2/, 'section titles use the shared class directly');
  assert.doesNotMatch(css, /inter-semibold/, 'the unused semibold font must not return');
  assert.doesNotMatch(html, /\b(?:src|href)=["']\.\.?\//, 'shared internal paths must remain root-relative');
  assert.doesNotMatch(html, /\bdata-lightbox=/, 'retired gallery markup must not return');
});
