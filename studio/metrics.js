export const games = {
  dash: 'Kiki’s Lab Dash', heart: 'From Lolo, With Love', escape: 'Hamster’s Great Escape', mail: 'Postmark Panic'
};
export const clues = {
  'scan-target': 'Scan Kiki', flask: 'Heat the flask', 'mail-tube': 'Send the mail',
  'mail-monitor': 'Postmark Panic', experiment: 'Try the button', 'spark-shot': 'Play From Lolo, With Love',
  'robot-ear': 'See inside', pet: 'Pet Kiki', tune: 'Tune the TV', zap: 'Test the wire',
  mix: 'Mix the colors', lamp: 'Lights out', robot: 'Play Lab Dash', envelope: 'Find the stamp',
  'wake-flies': 'Find fireflies', 'skyline-trigger': 'Visit Skitch', 'lucky-seven': 'Paint Lucky'
};
export const hearts = ['Overdrive', 'Holographic', 'Golden', 'Cosmic', 'Diamond', 'Supernova'];
export const milestones = [50, 67, 100, 150, 200, 250, 500, 1000];

const counters = new Set([
  ...Object.keys(games).map(id => 'open:' + id),
  ...Object.keys(clues).map(id => 'clue:' + id),
  ...hearts.map(id => 'rare:' + id)
]);
const limits = new Map([
  ['session', [0, 1]], ['dash:score', [0, 1000000]], ['heart:level', [1, 1000000]],
  ['escape:level', [1, 1000000]], ['escape:score', [100, 150000000]], ['escape:perfect', [0, 1]],
  ['mail:attempt', [0, 1]], ['mail:route', [1, 1000000]]
]);

// Only known counters and bounded integers can become database values.
export function summarize(events) {
  if (!Array.isArray(events) || !events.length || events.length > 32) return null;
  const totals = new Map();
  function add(key, value) {
    const [count, sum, peak] = totals.get(key) || [0, 0, 0];
    totals.set(key, [count + 1, sum + value, Math.max(peak, value)]);
  }
  for (const event of events) {
    if (!Array.isArray(event) || event.length !== 2) return null;
    const [key, value] = event;
    if (!Number.isSafeInteger(value)) return null;
    const range = limits.get(key);
    if (range ? value < range[0] || value > range[1] : !counters.has(key) || value !== 1) return null;
    add(key, value);
    if (key === 'dash:score') {
      for (const threshold of milestones) if (value >= threshold) add('dash:' + threshold, 1);
    }
  }
  return Array.from(totals, ([key, values]) => [key, ...values]);
}

export function day(days = 1, now = Date.now()) {
  return new Date(now - (days - 1) * 86400000).toISOString().slice(0, 10);
}

export function configured(env) {
  return env.LAB_STATS && /^[!-~]{24,128}$/.test(env.STUDIO_PASSWORD || '');
}

export const schema = `CREATE TABLE IF NOT EXISTS lab_daily (
  day TEXT NOT NULL, metric TEXT NOT NULL, n INTEGER NOT NULL, total INTEGER NOT NULL,
  peak INTEGER NOT NULL, PRIMARY KEY (day, metric)
) WITHOUT ROWID`;
