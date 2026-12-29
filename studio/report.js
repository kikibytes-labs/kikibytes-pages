import { clues, games, hearts, milestones, day } from './metrics.js';

const number = value => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
const sum = rows => rows.reduce((total, [, count]) => total + count, 0);

function ranking(rows) {
  const top = Math.max(1, ...rows.map(([, count]) => count));
  return `<ul>${rows.map(([label, count]) => `
    <li><span>${label}</span><meter min="0" max="${top}" value="${count}" aria-hidden="true"></meter>
      <strong>${number(count)}</strong></li>`).join('')}
  </ul>`;
}

function card(title, fields) {
  return `<article><h3>${title}</h3><dl>${fields.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></article>`;
}

// Labels come from the fixed metric catalog. No request data becomes markup.
export function dashboard(rows, days, now) {
  const metrics = new Map(rows.map(row => [row.metric, row]));
  const count = key => metrics.get(key)?.n || 0;
  const total = key => metrics.get(key)?.total || 0;
  const peak = key => count(key) ? number(metrics.get(key).peak) : '—';
  const average = (key, percent = false) => count(key) ?
    number(total(key) / count(key) * (percent ? 100 : 1)) + (percent ? '%' : '') : '—';
  const ranked = (prefix, labels) => Object.entries(labels)
    .map(([key, label]) => [label, count(prefix + key)]).sort((a, b) => b[1] - a[1]);
  const opens = ranked('open:', games);
  const secrets = ranked('clue:', clues);
  const rare = ranked('rare:', Object.fromEntries(hearts.map(name => [name, name])));
  const overview = [
    ['Game opens', sum(opens)], ['Play sessions', count('session')],
    ['Returning sessions', total('session')], ['Secrets found', sum(secrets)]
  ];

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Game activity — KikiBytes Labs</title>
    <meta name="description" content="Private studio report for game results and discoveries.">
    <link rel="icon" href="/favicon.ico">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="stylesheet" href="/styles/tokens.css">
    <link rel="stylesheet" href="/styles/base.css">
    <link rel="stylesheet" href="/styles/studio.css">
  </head>
  <body class="studio">
    <a class="skip-link" href="#main-content">Skip to report</a>
    <header class="container">
      <img src="/assets/icons/cat-head.webp" width="121" height="100" alt="">
      <strong>KikiBytes <span>Labs</span></strong>
      <span>Private report</span>
    </header>
    <main id="main-content" class="container">
      <div class="toolbar">
        <h1>Game <span>activity</span></h1>
        <nav aria-label="Report period">${[1, 7, 30, 90].map(n =>
          `<a href="?days=${n}"${days === n ? ' aria-current="page"' : ''}>${n === 1 ? 'Today' : n + ' days'}</a>`).join('')}</nav>
      </div>
      <p>${days === 1 ? '' : day(days, now) + ' to '}${day(1, now)} UTC</p>
      ${rows.length ? '' : '<p class="empty">No activity reported for this period. New results appear here after a game or discovery.</p>'}
      <dl class="overview">${overview.map(([label, value]) =>
        `<div><dt>${label}</dt><dd>${number(value)}</dd></div>`).join('')}</dl>
      <section aria-labelledby="games">
        <h2 id="games">Game results</h2>
        <div class="grid">
          ${card(games.dash, [
            ['Highest score', peak('dash:score')], ['Average score', average('dash:score')],
            ['Finished runs', number(count('dash:score'))]
          ])}
          ${card(games.heart, [
            ['Highest level cleared', peak('heart:level')], ['Levels cleared', number(count('heart:level'))],
            ['Rare hearts collected', number(sum(rare))]
          ])}
          ${card(games.escape, [
            ['Highest total score', peak('escape:score')], ['Highest level cleared', peak('escape:level')],
            ['Perfect escapes', number(total('escape:perfect')) + ' of ' + number(count('escape:perfect'))]
          ])}
          ${card(games.mail, [
            ['Highest route cleared', peak('mail:route')], ['Routes completed', number(count('mail:route'))],
            ['Delivery accuracy', average('mail:attempt', true)]
          ])}
        </div>
      </section>
      <div class="grid breakdown">
        <div>
          <section aria-labelledby="opens"><h2 id="opens">Game opens</h2>${ranking(opens)}</section>
          <section aria-labelledby="dash"><h2 id="dash">Lab Dash milestones</h2>
            <p>Finished runs reaching each score</p>
            ${ranking(milestones.map(score => [number(score) + ' points', count('dash:' + score)]))}
          </section>
          <section aria-labelledby="hearts"><h2 id="hearts">Rare hearts</h2>${ranking(rare)}</section>
        </div>
        <section aria-labelledby="secrets"><h2 id="secrets">Lab secrets</h2>
          <p>First discoveries in each browser save</p>${ranking(secrets)}
        </section>
      </div>
      <p class="note">A play session begins with the first game opened in a tab. Returning sessions come from a browser that has played before. Counts include your own play and can include automated activity. Scores are reported by browsers.</p>
    </main>
  </body>
</html>`;
}
