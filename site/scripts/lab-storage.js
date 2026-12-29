// Only the two KikiBytes origins can exchange these five local game records.
// Never accept a storage key, destination or URL from a message.
function mergeLabRecords(a, b) {
  const parse = value => {
    try { return JSON.parse(value); } catch { return null; }
  };
  const validNumber = n => Number.isSafeInteger(n) && n >= 0;
  const names = (list, pattern) => list.filter(value => typeof value === 'string' && pattern.test(value));
  const union = (left, right) => [...new Set([...left, ...right])].sort();
  const clues = value => names((value || '').split(','), /^[a-z-]{1,40}$/);
  const secrets = union(clues(a[0]), clues(b[0])).join(',');
  const hearts = [a[1], b[1]].map(parse).filter(s => validNumber(s?.cleared) && Array.isArray(s.found));
  const collection = hearts.length && JSON.stringify({
    cleared: Math.max(...hearts.map(s => s.cleared)),
    found: names(union(hearts[0].found, hearts[1]?.found || []), /^[A-Za-z]{1,40}$/)
  });
  const best = Math.max(0, ...[Number(a[2]), Number(b[2])].filter(validNumber));

  // Keep an entire playable save. Never splice two different boards together.
  function choose(index, rank) {
    const left = rank(parse(a[index]));
    const right = rank(parse(b[index]));
    if (!left) return right ? b[index] : null;
    if (!right) return a[index];
    for (let i = 0; i < left.length; i++) {
      if (left[i] !== right[i]) return left[i] > right[i] ? a[index] : b[index];
    }
    return a[index]; // Prefer the canonical copy for ties.
  }
  const puzzle = choose(3, s => s?.level > 0 && validNumber(s.level) && validNumber(s.score) &&
    Array.isArray(s.recent) && [s.level, s.score, s.current?.moves || 0]);
  const post = choose(4, s => s && validNumber(s.lap ?? 1) && validNumber(s.index) && s.index < 6 &&
    validNumber(s.caught) && validNumber(s.tries) &&
    [s.lap ?? 1, s.restarts || 0, s.index, s.caught, s.tries]);
  return [secrets || null, collection || null, best ? String(best) : null, puzzle, post];
}

(() => {
  const primary = 'https://www.kikibytes.com';
  const alternate = 'https://kikibytes.com';
  if (parent === window || ![primary, alternate].includes(location.origin)) return;
  const canonical = location.origin === primary;
  const peer = canonical ? alternate : primary;
  const keys = ['lab-discoveries', 'kiki-hearts-v1', 'kiki-lab-dash-best', 'kiki-circuit-v1', 'kiki-mail-v1'];
  window.addEventListener('message', event => {
    if (event.origin !== peer || event.source !== parent) return;
    const records = event.data?.labSaves;
    if (!Array.isArray(records) || records.length !== keys.length ||
        !records.every(value => value === null || typeof value === 'string')) return;
    try {
      const local = keys.map(key => localStorage.getItem(key));
      const merged = canonical ? mergeLabRecords(local, records) : mergeLabRecords(records, local);
      // When www is doing a one-time import, leave the original copy intact.
      if (canonical) {
        merged.forEach((value, index) => {
          if (value && local[index] !== value) localStorage.setItem(keys[index], value);
        });
        localStorage.setItem('lab-imported-v1', '1');
      }
      parent.postMessage({ labMerged: merged }, peer);
    } catch { /* A blocked store must not mark a migration as complete. */ }
  });
})();
