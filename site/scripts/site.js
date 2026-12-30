document.documentElement.classList.remove('no-js');
document.documentElement.classList.add('js');

// Older Android installs still launch at / until Chrome updates their manifest.
const launch = document.getElementById('launch');
if (launch && !document.referrer && !location.hash && !location.search &&
    matchMedia('(display-mode: standalone)').matches &&
    performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
  launch.classList.add('launching');
}

// Saves never depend on reporting. Keep only unsent counters in memory.
function setupLabReporting() {
  if (!['https://www.kikibytes.com', 'https://kikibytes.com'].includes(location.origin) ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' || !window.fetch) return;

  const pending = [];
  let timer;
  function flush() {
    clearTimeout(timer);
    if (!pending.length) return;
    fetch('/api/lab-events', {
      method: 'POST', credentials: 'omit', mode: 'same-origin', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pending.splice(0)), keepalive: true
    }).catch(() => { /* Drop failed batches without interrupting play or retrying. */ });
  }

  let opened = false;
  window.reportLabEvent = (metric, value = 1) => {
    if (!pending.length) timer = setTimeout(flush, 15000);
    if (!opened && metric.startsWith('open:')) {
      opened = true;
      try {
        if (!sessionStorage.getItem('lab-session')) {
          const returning = localStorage.getItem('lab-played') === '1';
          sessionStorage.setItem('lab-session', '1');
          localStorage.setItem('lab-played', '1');
          pending.push(['session', Number(returning)]);
        }
      } catch { /* Skip session counting when storage is unavailable. */ }
    }
    pending.push([metric, value]);
    if (pending.length >= 31) flush();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}
setupLabReporting();

// Ordinary visits converge on www. Only the initial import and older installed
// apps on the bare host need a connection to the other origin.
function syncLabProgress(keys) {
  const primary = 'https://www.kikibytes.com';
  const alternate = 'https://kikibytes.com';
  if (![primary, alternate].includes(location.origin) || window !== top) return;
  const canonical = location.origin === primary;
  const redirect = !canonical && matchMedia('(display-mode: browser)').matches;
  const marker = 'lab-imported-v1';
  const installed = !canonical && !redirect;
  function goHome() {
    const url = new URL(location.href);
    url.hostname = 'www.kikibytes.com';
    location.replace(url.href);
  }
  function snapshot() {
    const records = keys.map(key => localStorage.getItem(key));
    records[0] ||= sessionStorage.getItem(keys[0]);
    return records;
  }
  try {
    const imported = localStorage.getItem(marker) === '1';
    if (canonical && imported) return;
    if (redirect && (imported || !snapshot().some(Boolean))) return goHome();
  } catch { return; }

  const peer = canonical ? alternate : primary;
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'KikiBytes game saves';
  frame.referrerPolicy = 'no-referrer';
  frame.src = peer + '/lab-storage/';
  let pending;
  function send() {
    if (pending) return;
    try {
      pending = snapshot();
      frame.contentWindow.postMessage({ labSaves: pending }, peer);
    } catch { /* Keep the local copy when browser storage is unavailable. */ }
  }
  function receive(event) {
    if (event.origin !== peer || event.source !== frame.contentWindow || !pending) return;
    const merged = event.data?.labMerged;
    if (!Array.isArray(merged) || merged.length !== keys.length ||
        !merged.every(value => value === null || typeof value === 'string')) return;
    try {
      const local = snapshot();
      const sent = pending;
      pending = null;
      if (local.some((value, i) => value !== sent[i])) return send();
      const changed = [];
      merged.forEach((value, i) => {
        if (!value || value === local[i]) return;
        localStorage.setItem(keys[i], value);
        changed.push(keys[i]);
      });
      localStorage.setItem(marker, '1');
      if (changed.length) window.dispatchEvent(new CustomEvent('lab-restored', { detail: changed }));
      if (redirect) goHome();
    } catch { /* Retry on a later visit. Never clear existing saves. */ }
    if (!installed) {
      window.removeEventListener('message', receive);
      frame.remove();
    }
  }
  window.addEventListener('message', receive);
  frame.addEventListener('load', () => {
    send();
    if (!installed) return;
    // Leaving the scope of an older installed app would open a separate tab.
    window.addEventListener('lab-progress', send);
    window.addEventListener('pageshow', event => { if (event.persisted) send(); });
  }, { once: true });
  document.body.append(frame);
}

syncLabProgress(['lab-discoveries', 'kiki-hearts-v1', 'kiki-lab-dash-best', 'kiki-circuit-v1', 'kiki-mail-v1']);

const menuToggle = document.querySelector('.menu-toggle');
const siteMenu = document.querySelector('#site-menu');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

if (menuToggle && siteMenu) {
  const menuToggleLabel = menuToggle.querySelector('.sr-only');
  const setMenuOpen = (isOpen, restoreFocus = false) => {
    siteMenu.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    if (menuToggleLabel) {
      menuToggleLabel.textContent = isOpen ? 'Close navigation' : 'Open navigation';
    }
    if (restoreFocus) menuToggle.focus();
  };

  menuToggle.addEventListener('click', () => {
    setMenuOpen(!siteMenu.classList.contains('is-open'));
  });

  siteMenu.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('a')) return;
    setMenuOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!siteMenu.classList.contains('is-open') || !(event.target instanceof Node)) return;
    if (siteMenu.contains(event.target) || menuToggle.contains(event.target)) return;
    setMenuOpen(false);
  });

  document.addEventListener('focusin', (event) => {
    if (siteMenu.contains(event.target) || menuToggle.contains(event.target)) return;
    if (siteMenu.classList.contains('is-open')) setMenuOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !siteMenu.classList.contains('is-open')) return;
    setMenuOpen(false, true);
  });

  window.matchMedia('(min-width: 801px)').addEventListener('change', (event) => {
    if (event.matches) setMenuOpen(false);
  });
  window.addEventListener('pagehide', () => setMenuOpen(false));
}

const contents = document.querySelector('.legal-toc details');
if (contents) {
  const wide = window.matchMedia('(min-width: 1001px)');
  contents.open = wide.matches;
  wide.addEventListener('change', () => { contents.open = wide.matches; });

  const closeOutside = (event) => {
    if (!wide.matches && !contents.contains(event.target)) contents.open = false;
  };
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  contents.addEventListener('click', (event) => {
    if (!wide.matches && event.target.closest('a')) contents.open = false;
  });
  contents.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !contents.open) return;
    contents.open = false;
    contents.querySelector('summary').focus();
  });
}

// Fade the project backdrop while the browser loads the next page. Keep
// navigation native so even a fast response never waits for the animation.
if (window.navigation && document.body.matches('.skitch-page')) {
  const restore = () => document.documentElement.classList.remove('is-leaving');
  window.navigation.addEventListener('navigate', event => {
    if (event.destination.sameDocument || event.downloadRequest != null ||
        new URL(event.destination.url).origin !== location.origin) return;
    document.documentElement.classList.add('is-leaving');
    event.signal.addEventListener('abort', restore, { once: true });
  });
  window.addEventListener('pageshow', restore);
}

// Deal every entry once, keeping the last pick out of the first slot next time.
function shuffledRound(entries, previous) {
  const order = entries.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order[0] === previous) order.push(order.shift());
  return order;
}

function playOnceInView(element, play, threshold = 0) {
  if (!('IntersectionObserver' in window) || reducedMotionQuery.matches) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < threshold) return;
    observer.disconnect();
    if (!reducedMotionQuery.matches) play();
  }, { threshold });
  observer.observe(element);
}

const noHover = window.matchMedia('(hover: none)');
function introduce(button, delay = 680) {
  if (!noHover.matches) return;
  playOnceInView(button, () => {
    if (button.matches('.is-playing, :focus-visible')) return;
    const visible = { opacity: 1 };
    if (button.matches('.skyline-trigger')) visible.pointerEvents = 'auto';
    button.querySelector('.play-hint').animate([
      { opacity: 0 }, visible, visible, { opacity: 0 }
    ], { delay, duration: 2400 });
  }, .8);
}

// Keep the illustrations static unless the browser can run the short effects.
function illustrationTarget(scene, className, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.classList.add('play-target', className);
  button.setAttribute('aria-label', label);
  const hint = document.createElement('span');
  hint.className = 'play-hint';
  hint.textContent = label;
  button.append(hint);
  scene.append(button);

  if (className === 'zap') introduce(button, 3500);
  else if (className === 'tune') introduce(button, 4400);
  else if (className === 'spark-shot') introduce(button, 3600);
  else if (!['lamp', 'mail-tube', 'robot-ear', 'pet', 'trail-target', 'scan-target', 'wake-flies'].includes(className)) introduce(button);
  return button;
}

function addIllustrationButton(scene, className, label, play) {
  const button = illustrationTarget(scene, className, label);
  const hint = button.querySelector('.play-hint');

  let reset;
  let prompt = label;
  // Let feedback fade with its text intact. Restore the prompt on a fresh visit.
  function restorePrompt() {
    if (!button.classList.contains('hint-dismissed')) return;
    hint.textContent = prompt;
    button.classList.remove('hint-dismissed');
  }
  button.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') restorePrompt();
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) restorePrompt();
  });
  button.addEventListener('click', (event) => {
    const bounds = button.getBoundingClientRect();
    const x = event.detail ? event.clientX - bounds.left : bounds.width / 2;
    const y = event.detail ? event.clientY - bounds.top : bounds.height / 2;
    window.clearTimeout(reset);
    hint.getAnimations().forEach(animation => animation.cancel());
    button.classList.remove('hint-dismissed');
    button.classList.add('is-playing');
    const answer = play(button, x, y);
    if (className === 'lamp') prompt = answer;
    hint.textContent = answer || prompt;
    reset = window.setTimeout(() => {
      button.classList.remove('is-playing');
      if (hint.textContent !== prompt && !button.classList.contains('hamster-signal')) {
        button.classList.add('hint-dismissed');
      }
    }, 1200);
  });
  return button;
}

// Consume notebook shortcuts once. Opening a game doesn't count as finding
// its hidden control, and reloading after exit should show the regular page.
function openNotebookGame(name, open) {
  const url = new URL(location.href);
  if (url.searchParams.get('play') !== name) return;
  url.searchParams.delete('play');
  history.replaceState(history.state, '', url);
  open();
}

// Keep each game's instructions beside its monitor and the original intro
// intact for exit, including links and any interactive controls.
function monitorPanel(scene) {
  const hero = scene.closest('.studio-hero');
  const intro = hero.querySelector('.studio-copy');
  const pageTitle = hero.getAttribute('aria-labelledby');
  const panel = hero.querySelector('.monitor-panel');
  const title = panel.querySelector('h2');
  const guide = panel.querySelector('.game-guide');
  const stats = panel.querySelector('.game-progress');

  return (instructions, progress) => {
    const playing = Boolean(instructions);
    if (panel.hidden === playing) {
      intro.hidden = playing;
      panel.hidden = !playing;
      hero.setAttribute('aria-labelledby', playing ? title.id : pageTitle);
    }
    if (!playing) return;
    if (guide.textContent !== instructions) guide.textContent = instructions;
    if (stats.textContent !== progress) stats.textContent = progress;
  };
}

const studioHero = document.querySelector('.lab-scene');
if (studioHero && Element.prototype.animate) {
  const lamp = addIllustrationButton(studioHero, 'lamp', 'Lights out', (button) => {
    const night = studioHero.classList.toggle('night');
    button.setAttribute('aria-pressed', String(!night));
    return night ? 'Lights on' : 'Lights out';
  });
  lamp.setAttribute('aria-label', 'Hanging lamp');
  lamp.setAttribute('aria-pressed', 'true');
  if (noHover.matches) {
    playOnceInView(lamp, () => {
      const timer = setTimeout(() => lamp.classList.add('suggest'), 3300);
      lamp.addEventListener('click', () => {
        clearTimeout(timer);
        lamp.classList.remove('suggest');
      }, { once: true });
    }, .8);
  }

  const envelope = studioHero.querySelector('.envelope');
  if (envelope && studioHero.querySelector('.mailroom')) {
    // Let the first delivery finish before showing the touch hint.
    introduce(envelope, 5300);
    const stream = document.querySelector('.mail-stream');
    const stationery = studioHero.querySelector('#stationery').content.children;
    const flash = studioHero.querySelector('.tube-flash');
    // Exit position across the window, upward kick, size, and time in the air.
    const paths = [
      [1.24, .30, 1.05, 1850], [-.21, .287, .84, 2140], [.74, .13, .92, 1840],
      [.407, .03, 1.07, 1700], [1.09, .21, .82, 2300], [.07, .14, .96, 2140],
      [.92, .03, 1.12, 1590], [-.18, .23, .87, 1810], [.53, .28, .86, 2230]
    ];
    const inlet = studioHero.querySelector('.inlet');
    const rear = studioHero.querySelector('.rear-tubes');
    const display = studioHero.querySelector('.mail-display');
    const packet = display.querySelector('.mail-packet');
    const route = display.querySelector('.mail-route');
    const flag = display.querySelector('.mail-flag');
    const confirmation = display.querySelector('.mail-confirm');
    const ready = display.querySelector('.mail-ready');

    // The packet reaches the box as the last sheet leaves the chute.
    function routeMail(delay, travel) {
      packet.animate([
        { transform: 'translate(0,0)', opacity: 1 },
        { transform: 'translate(-12px,4px)', offset: .16 },
        { transform: 'translate(125px,-16px)', opacity: 1, offset: .72 },
        { transform: 'translate(237px,4px)', opacity: 0 }
      ], { delay, duration: travel });
      route.animate([{ opacity: 1 }, { opacity: 0, offset: .32 }, { opacity: 0 }], { delay, duration: travel });
      const arrival = { delay: delay + travel, duration: 1250, easing: 'ease-out' };
      packet.animate([
        { transform: 'translateX(-25px)', opacity: 0 },
        { opacity: 0, offset: .38 },
        { transform: 'translateX(0)', opacity: 1 }
      ], arrival);
      flag.animate([
        { transform: 'rotate(-8deg)', offset: .16 },
        { transform: 'rotate(0deg)', offset: .72 }
      ], arrival);
      confirmation.animate([
        { transform: 'translateY(17px)', opacity: 0 },
        { transform: 'translateY(-14px)', opacity: 1, offset: .34 },
        { transform: 'translateY(-24px)', opacity: 1, offset: .64 },
        { transform: 'translateY(-30px)', opacity: 0 }
      ], arrival);
      ready.animate([{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 0 }], arrival);
    }
    const bend = [
      [294, -44, 16], [294, -17, 15], [295, 10, 12], [299, 37, 6],
      [308, 62, -4], [322, 86, -16], [340, 106, -28], [364, 124, -34],
      [391, 139, -39], [416, 155, -39], [442, 171, -39]
    ];
    // Follow the glass in painting coordinates. The clip hides mail behind the collars and Kiki.
    const sorterPipe = [
      [236, 410, -50], [237, 368, -45], [258, 336, -16], [299, 319, 4], [335, 301, -17],
      [350, 263, -44], [350, 220, -57], [350, 177, -57], [350, 134, -57],
      [350, 91, -57], [350, 48, -57], [350, 5, -57], [350, -40, -57]
    ];
    const consolePipe = [
      [1408, -40, -64], [1408, 47, -64], [1408, 135, -64], [1408, 223, -64],
      [1408, 312, -64], [1408, 398, -64], [1378, 462, -22], [1297, 478, 15],
      [1209, 478, 15], [1121, 478, 15], [1033, 478, 15], [945, 478, 15],
      [857, 478, 15], [773, 489, -20], [755, 569, -65]
    ];
    const rightPipe = [
      [1800, 296, 16], [1747, 296, 16], [1702, 308, -25], [1694, 359, -70],
      [1694, 411, -70], [1694, 463, -70], [1694, 515, -70], [1694, 567, -70], [1694, 619, -70]
    ];

    function inTube(pipe, route, model, width, delay, duration) {
      const carrier = document.createElementNS(pipe.namespaceURI, 'g');
      const paper = model.cloneNode(true);
      const view = model.viewBox.baseVal;
      const height = width * view.height / view.width;
      paper.setAttribute('x', -width / 2);
      paper.setAttribute('y', -height / 2);
      paper.setAttribute('width', width);
      paper.setAttribute('height', height);
      carrier.append(paper);
      pipe.append(carrier);
      const frames = route.map(([x, y, turn]) => ({
        transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + turn + 'deg)'
      }));
      const travel = carrier.animate(frames, { delay, duration, fill: 'backwards' });
      travel.onfinish = travel.oncancel = () => carrier.remove();
      return travel;
    }

    // Start the kicks at the nozzle so the wait behind the letters never eats the animation.
    function paddle(hamster, delay, duration) {
      const timing = { delay, duration, fill: 'backwards' };
      hamster.querySelectorAll('.flight-paw').forEach((paw, i) => {
        paw.animate({ transform: ['rotate(-32deg)', 'rotate(21deg)'] }, {
          ...timing, duration: duration / 7, iterations: 7,
          direction: i ? 'alternate-reverse' : 'alternate', easing: 'ease-in-out'
        });
      });
      hamster.querySelectorAll('.flight-foot').forEach((foot, i) => {
        foot.animate({ transform: ['translateY(-5px) rotate(-13deg)', 'translateY(6px) rotate(12deg)'] }, {
          ...timing, duration: duration / 9, iterations: 9,
          direction: i ? 'alternate' : 'alternate-reverse', easing: 'ease-in-out'
        });
      });
      hamster.querySelector('.flight-head').animate({
        transform: ['rotate(9deg)', 'rotate(-7deg)', 'rotate(5deg)', 'rotate(-4deg)', 'rotate(6deg)'],
        easing: 'ease-in-out'
      }, timing);
      const smile = { offset: [0, .23, .59, 1], easing: 'step-end' };
      hamster.querySelector('.mechanic-eyes').animate({ ...smile, opacity: [1, 0, 1, 1] }, timing);
      hamster.querySelector('.mechanic-grin').animate({ ...smile, opacity: [0, 1, 0, 0] }, timing);
    }

    // Hamster follows the last envelope through the same glass bend and collar.
    function deliverHamster(x, y, drop, delay, transit, collar) {
      const hamster = studioHero.querySelector('#flying-hamster').content.firstElementChild.cloneNode(true);
      stream.append(hamster);
      const width = hamster.getBoundingClientRect().width;
      const right = Math.min(studioHero.clientHeight * .58, stream.clientWidth - x - width * .55);
      const still = reducedMotionQuery.matches;
      const duration = still ? 1800 : 2100;
      const release = still ? 0 : delay + transit + collar;
      const frames = still ? Array(2).fill({
        transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%, 28%)'
      }) : Array.from({ length: 41 }, (_, i) => {
        const t = i / 40;
        const launch = 1 - (1 - t) ** 4;
        const left = x + right * (.55 * launch + .45 * t);
        const top = y + width * (.88 * launch - .3 * Math.sin(t * Math.PI)) + drop * t ** 3;
        const tilt = -30 + 44 * launch - 18 * Math.sin(t * Math.PI * 2);
        const scale = .29 + .71 * (1 - (1 - t) ** 10) + .05 * Math.sin(t * Math.PI);
        return {
          transform: 'translate(' + left + 'px,' + top + 'px) translate(-50%,-50%) rotate(' + tilt + 'deg) scale(' + scale + ')',
          opacity: Math.min(1, t * 18)
        };
      });
      if (!still) {
        inTube(inlet, bend, hamster, 95, delay, transit);
        paddle(hamster, release, duration);
      }
      const flight = hamster.animate(frames, { duration, delay: release, fill: 'backwards' });
      flight.onfinish = flight.oncancel = () => hamster.remove();
    }

    const deliveryInterval = 30_000;
    let automaticDeliveryAt = 0;
    let available = 0;
    let nextDelivery;
    let lastTap = -Infinity;
    function scatter(more = false, withHamster = false) {
      clearTimeout(nextDelivery);
      if (document.hidden) return;
      const mouth = flash.getBoundingClientRect();
      const layer = stream.getBoundingClientRect();
      const x = mouth.left + mouth.width / 2 - layer.left;
      const y = mouth.top + mouth.height / 2 - layer.top;
      const drop = Math.max(innerHeight - layer.top - y, studioHero.clientHeight * .8) + 125;
      if (mouth.top < 0 || mouth.bottom > innerHeight || document.activeElement?.closest('form')) return;
      if (reducedMotionQuery.matches) {
        if (withHamster) {
          stream.replaceChildren();
          window.playSiteSound?.('mail-air');
          deliverHamster(x, y, drop);
        }
        return;
      }
      const now = performance.now();
      automaticDeliveryAt = now + deliveryInterval;
      nextDelivery = setTimeout(scatter, deliveryInterval);
      if (now - lastTap < 900 || stream.querySelector('.flying-hamster')) return;
      if (more) lastTap = now;
      // Each sheet clears the bend, crosses the opaque brass collar, then
      // leaves the nozzle. Queue extra mail behind any sheets still in the pipe.
      const first = more && stream.children.length > 3 ? 5 : 0;
      const batch = paths.slice(first, more ? paths.length : 5);
      const interval = 164;
      const wait = Math.max(available - now, more ? 0 : 630);
      const transit = 510;
      const collar = 55;
      const release = wait + transit + collar;
      const afterLetters = wait + batch.length * interval + 80;
      available = now + (withHamster ? afterLetters + transit : wait + batch.length * interval);
      window.playSiteSound?.('mail-air', 1, wait / 1000);
      inTube(rear, sorterPipe, stationery[0], 61, 0, 710);
      inTube(rear, consolePipe, stationery[2], 59, 80, 1550);
      inTube(rear, rightPipe, stationery[1], 32, 140, 790);
      flash.animate([{ opacity: 0 }, { opacity: .84 }, { opacity: .3 }, { opacity: .66 }, { opacity: 0 }], {
        delay: release - 130, duration: batch.length * interval + 170
      });
      routeMail(wait, transit + collar + (batch.length - 1) * interval);
      batch.forEach(([exit, lift, size, duration], i) => {
        const model = stationery[(first + i) % stationery.length];
        const travel = inTube(inlet, bend, model, 78, wait + i * interval, transit);
        const letter = model.cloneNode(true);
        const turn = i % 2 ? -1 : 1;
        const dx = (exit + (Math.random() - .5) * .08) * layer.width - x;
        const rise = studioHero.clientHeight * lift * (layer.width <= 600 ? 1.35 : 1);
        const frames = Array.from({ length: 41 }, (_, step) => {
          const t = step / 40;
          const flutter = Math.sin((t * 3.3 + i) * Math.PI);
          // The paper unfurls at the mouth before the air carries it sideways.
          const travel = t * (1 - Math.pow(1 - t, 12));
          const left = x + dx * (1 - Math.pow(1 - travel, 2.25)) + 21 * travel * flutter;
          const top = y + drop * travel * travel - rise * 4 * travel * (1 - travel);
          const scale = size * Math.min(1, .12 + 10 * t) * (1 + .13 * Math.sin(t * Math.PI));
          const roll = turn * (19 * flutter + t * (i % 3 === 1 ? 110 : 39));
          const pitch = 46 * Math.sin(t * 13 + i);
          return {
            transform: 'translate(' + left + 'px,' + top + 'px) translate(-50%,-50%) ' +
              'rotate(' + roll + 'deg) rotateX(' + pitch + 'deg) scale(' + scale + ')',
            opacity: Math.min(1, t * 16)
          };
        });
        stream.append(letter);
        const flight = letter.animate(frames, { duration, delay: release + i * interval, fill: 'backwards' });
        // Wait for the first sheet to clear the bend, even on a slow or queued delivery.
        if (i === 0) travel.addEventListener('finish', () => {
          if (!letter.isConnected || document.hidden || reducedMotionQuery.matches) return;
          const outlet = flash.getBoundingClientRect();
          if (outlet.top < 0 || outlet.bottom > innerHeight) return;
          // Start the rustle as the sheet unfolds, just before it becomes fully visible.
          const rustle = release + duration * .038;
          window.playSiteSound?.('mail', 1, Math.max(0, rustle - flight.currentTime) / 1000, letter);
        });
        flight.onfinish = flight.oncancel = () => letter.remove();
      });
      if (withHamster) deliverHamster(x, y, drop, afterLetters, transit, collar);
    }

    function silenceMail() {
      window.playSiteSound?.stop('mail-air');
      for (const letter of stream.children) window.playSiteSound?.stop(letter);
    }

    let specialDelivery = false;
    function scheduleMail() {
      clearTimeout(nextDelivery);
      if (studioHero.dataset.catch || reducedMotionQuery.matches || document.hidden) {
        silenceMail();
        available = 0;
        for (const layer of [stream, inlet, rear]) layer.replaceChildren();
        for (const layer of [flash, packet, route, flag, confirmation, ready]) {
          layer.getAnimations().forEach(animation => animation.cancel());
        }
      } else {
        // Returning to the chute shouldn't restart the opening delivery.
        const delay = specialDelivery ? 430 : Math.max(230, automaticDeliveryAt - performance.now());
        nextDelivery = setTimeout(() => {
          scatter(specialDelivery);
          specialDelivery = false;
        }, delay);
      }
    }
    reducedMotionQuery.addEventListener('change', scheduleMail);
    document.addEventListener('visibilitychange', scheduleMail);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio >= .8) scheduleMail();
        else {
          clearTimeout(nextDelivery);
          silenceMail();
        }
      }, { threshold: .8 }).observe(flash);
    } else scheduleMail();

    addIllustrationButton(studioHero, 'mail-tube', 'More mail', () => {
      scatter(true, true);
      return 'Special delivery!';
    });

    window.setupMailGame?.(studioHero, exited => {
      specialDelivery = exited && !reducedMotionQuery.matches;
      scheduleMail();
    });

    // Only a new delivery can sound the stamp. Returning to an existing
    // postmark, restoring a URL or leaving the textarea should stay quiet.
    const postmark = document.querySelector('.contact-form .postmark');
    let awaitingStamp = false;
    postmark?.addEventListener('animationstart', event => {
      if (event.animationName !== 'stamp' || !awaitingStamp) return;
      awaitingStamp = false;
      // Contact is at 70% of the .42s animation.
      window.playSiteSound?.('postmark', 1, .28);
    });
    postmark?.addEventListener('animationcancel', () => {
      awaitingStamp = false;
      window.playSiteSound?.stop('postmark');
    });
    // Let the native anchor handle scrolling and focus while the letter flies to the form.
    envelope.addEventListener('click', event => {
      if (reducedMotionQuery.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!document.querySelector('#message-title:target') && postmark?.matches('textarea:placeholder-shown ~ .postmark')) {
        window.playSiteSound?.unlock?.();
        awaitingStamp = true;
      }
      const page = envelope.closest('main');
      const point = element => {
        const box = element.getBoundingClientRect();
        const parent = page.getBoundingClientRect();
        return [box.left + box.width / 2 - parent.left - 17, box.top + box.height / 2 - parent.top - 17];
      };
      const [x, y] = point(envelope);
      const [endX, endY] = point(page.querySelector('#message-title span'));
      const letter = page.querySelector('.contact-email svg').cloneNode(true);
      letter.classList.add('flying-letter');
      page.append(letter);
      const at = (left, top, turn, size) =>
        'translate(' + left + 'px, ' + top + 'px) rotate(' + turn + 'deg) scale(' + size + ')';
      const flight = letter.animate([
        { transform: at(x, y, -16, .9), opacity: 0 },
        { transform: at(x - 28, y + 8, -28, 1.2), opacity: 1, offset: .15 },
        { transform: at(x - 44, y + (endY - y) * .62, 8, 1.05), offset: .45 },
        { transform: at(endX, endY - 33, 18, .95), opacity: 1, offset: .83 },
        { transform: at(endX, endY, 0, .36), opacity: 0 }
      ], { duration: 740, easing: 'ease-in-out' });
      flight.onfinish = flight.oncancel = () => {
        awaitingStamp = false;
        letter.remove();
      };
    });
  }

  const visor = studioHero.querySelector('.robot-display');
  if (visor) {
    const faces = ['bashful', 'signal', 'glitch', ''];
    const messages = ['Caught me!', 'Music on!', 'Scan time!', 'Hello!'];
    const surprises = {
      glitch: { sound: 'signal', description: 'Tap the hamster’s scanner to X-ray Kiki.' },
      bashful: { sound: 'xray-scan', description: 'An X-ray reveals a hamster powering the robot.' },
    };
    let face = 0;
    let hatchTimer;
    const earpiece = addIllustrationButton(studioHero, 'robot-ear', 'Change expression', changeFace);
    studioHero.addEventListener('prepare-scanner', () => {
      if (studioHero.dataset.face === 'arcade') return;
      face = faces.indexOf('glitch');
      changeFace(earpiece);
    });
    function changeFace(button) {
      if (button.classList.contains('guided')) face = faces.indexOf('bashful');
      window.playSiteSound?.('servo');
      studioHero.classList.toggle('powering-down', faces[face] === 'signal' && !reducedMotionQuery.matches);
      studioHero.classList.toggle('tuning-in', faces[face] === 'signal');
      if (faces[face]) studioHero.dataset.face = faces[face];
      else delete studioHero.dataset.face;
      const message = messages[face];
      const surprise = surprises[faces[face]];
      window.playSiteSound?.stop('robot-effect');
      clearTimeout(hatchTimer);
      if (surprise) window.playSiteSound?.(surprise.sound, 1, .18, 'robot-effect');
      if (faces[face] === 'glitch') {
        const openHatch = () => {
          if (studioHero.dataset.face !== 'glitch') return;
          studioHero.dataset.face = 'scanner';
          window.playSiteSound?.('hamster-hatch', 1, 0, 'robot-effect');
        };
        if (reducedMotionQuery.matches) openHatch();
        else hatchTimer = setTimeout(openHatch, 960);
      }
      button.setAttribute('aria-label', (surprise?.description || message) + ' Tap the earpiece again');
      face = (face + 1) % faces.length;
      if (!reducedMotionQuery.matches && studioHero.dataset.face && studioHero.dataset.face !== 'signal') {
        visor.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 140 });
      }
      return message;
    }
  }
}

// Two copies of the signal keep the scrolling trace seamless at the screen edge.
function oscilloscope(parent) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const scope = document.createElementNS(svgNS, 'svg');
  scope.classList.add('scope-screen');
  scope.setAttribute('viewBox', '0 0 128 100');
  scope.setAttribute('preserveAspectRatio', 'none');
  scope.setAttribute('aria-hidden', 'true');
  const strip = document.createElementNS(svgNS, 'g');
  const trace = document.createElementNS(svgNS, 'path');
  const wave = 'c11 -26 21 -26 32 0s21 26 32 0'.repeat(2);
  trace.setAttribute('d', 'M0 50' + wave.repeat(2));
  strip.append(trace);
  scope.append(strip);
  parent.append(scope);
  const sweep = strip.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-128px)' }], {
    duration: parent.closest('.error-page') ? 2400 : 3700, iterations: Infinity
  });

  if (parent.matches('.about-page .lab-scene')) {
    const signals = [
      ['Aqua wave', '#3cffff', wave],
      ['Pink heartbeat', '#ff639c', 'h15l8 -9 9 18 10 -9h13l9 -33 12 60 9 -27h10l8 -10 10 10h15'],
      ['Gold triangles', '#ffd54d', 'l16 -26 32 52 16 -26'.repeat(2)],
      ['Violet steps', '#c68aff', 'h8v-22h32v44h32v-44h32v22h24'],
      ['Mint ripples', '#63ffab', 'q8 -17 16 0t16 0q8 -49 16 0t16 0q8 -49 16 0t16 0q8 -17 16 0t16 0'],
      ['Hamster', '#ffc267', null]
    ];
    const hamster = document.createElementNS(svgNS, 'g');
    hamster.classList.add('hamster-trace');
    for (const x of [0, 128]) {
      const face = document.createElementNS(svgNS, 'use');
      face.setAttribute('href', '#hamster-trace');
      face.setAttribute('x', x);
      face.setAttribute('width', 128);
      face.setAttribute('height', 100);
      hamster.append(face);
    }
    let index = 0;
    let pulse;
    reducedMotionQuery.addEventListener('change', () => pulse?.cancel());
    addIllustrationButton(parent, 'tune', 'Change the signal', button => {
      index = (index + 1) % signals.length;
      const launch = index === 0 && window.openCircuit;
      if (!launch) window.playSiteSound?.('signal', [1, 1.12, .9, 1.2, .82, 1.32][index]);
      const [name, color, path] = signals[index];
      const isHamster = path === null;
      const signal = isHamster ? hamster : trace;
      if (!isHamster) trace.setAttribute('d', 'M0 50' + path.repeat(2));
      if (strip.firstChild !== signal) strip.replaceChildren(signal);
      scope.setAttribute('color', color);
      button.setAttribute('aria-label', 'Change the signal. Now showing ' + name);
      button.classList.toggle('hamster-signal', isHamster);
      if (launch) {
        launch();
        return name;
      }
      if (!reducedMotionQuery.matches) {
        sweep.currentTime = 0;
        pulse?.cancel();
        pulse = signal.animate([
          { transform: 'scaleY(.2)' }, { transform: 'scaleY(1.12)' }, { transform: 'scaleY(1)' }
        ], { duration: 300, easing: 'ease-out' });
      }
      if (isHamster && window.openCircuit) {
        button.setAttribute('aria-label', 'Hamster! Tap once more to tune in to Channel 7.');
        return 'One more time…';
      }
      return name;
    });
  }
  return sweep;
}

// Fireflies stay in the illustrated headers.
for (const scene of document.querySelectorAll('.studio-hero')) {
  if (!Element.prototype.animate) continue;
  const layer = document.createElement('div');
  layer.className = 'fireflies';
  layer.setAttribute('aria-hidden', 'true');
  scene.append(layer);

  const flies = Array.from({ length: 16 }, (_, i) => {
    const spot = document.createElement('i');
    layer.append(spot);
    const direction = i % 2 ? 1 : -1;
    const span = (13 + i % 5 * 4) * direction;
    const flight = spot.animate([
      { transform: 'translate(0, 0) scale(.65)', opacity: .14 },
      { transform: 'translate('+span+'px, -18px) scale(1)', opacity: .95 },
      { transform: 'translate('+span*1.2+'px, -36px) scale(.75)', opacity: .32 },
      { transform: 'translate('+span*.36+'px, -42px) scale(1)', opacity: .88 },
      { transform: 'translate('+-span*.42+'px, -17px) scale(.5)', opacity: .23 },
      { transform: 'translate(0, 0) scale(.65)', opacity: .14 }
    ], { duration: 8500 + i % 7 * 1350, delay: -i * 3601, iterations: Infinity, easing: 'ease-in-out' });
    return {spot, flight};
  });
  const ambient = flies.map(({ flight }) => flight);
  // A few more lift off on a tap, then fade back into the scenery.
  const visitors = Array.from({ length: 4 }, () => layer.appendChild(document.createElement('i')));
  const lab = scene.querySelector('.lab-scene');
  if (lab && scene.closest('.about-page, .error-page')) ambient.push(oscilloscope(lab));
  let visible = !('IntersectionObserver' in window);
  function updateDrift() {
    scene.classList.toggle('at-rest', !visible || document.hidden);
    for (const flight of ambient) {
      if (reducedMotionQuery.matches) flight.cancel();
      else if (visible && !document.hidden) flight.play();
      else flight.pause();
    }
  }
  if ('IntersectionObserver' in window) {
    const headerHeight = document.querySelector('.site-header')?.offsetHeight || 0;
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateDrift();
    }, { rootMargin: '-' + headerHeight + 'px 0px 0px' }).observe(lab || scene.querySelector('.metro-scene') || scene);
  }
  reducedMotionQuery.addEventListener('change', updateDrift);
  document.addEventListener('visibilitychange', updateDrift);
  updateDrift();
  function wake(x) {
    const rect = scene.getBoundingClientRect();
    const still = reducedMotionQuery.matches;
    visitors.forEach((spot, index) => {
      spot.glow?.cancel();
      const drift = index % 2 ? 1 : -1;
      spot.glow = spot.animate([
        { opacity: 0, transform: 'none' },
        { opacity: 1, transform: still ? 'none' : 'translate(' + drift * 12 + 'px, -19px)', offset: .32 },
        { opacity: .82, transform: still ? 'none' : 'translate(' + drift * 6 + 'px, -37px)', offset: .66 },
        { opacity: 0, transform: still ? 'none' : 'translate(' + drift * 18 + 'px, -58px)' }
      ], { duration: still ? 1000 : 2400 + index * 120, delay: still ? 0 : index * 105, easing: 'ease-in-out' });
    });
    for (const {spot} of flies) {
      const distance = Math.abs(spot.getBoundingClientRect().left - x);
      if (distance > rect.width * .45 && Math.abs(x - rect.left - rect.width / 2) > 45) continue;
      spot.glow?.cancel();
      spot.glow = spot.animate(still ? [{opacity:1}, {opacity:1}] : [
        {opacity: .55, filter: 'brightness(1)', translate: '0 0'},
        {opacity: 1, filter: 'brightness(2) drop-shadow(0 0 6px #ffde53)', translate: '0 -8px', offset:.26},
        {opacity: 1, filter:'brightness(1.6)', translate: '0 -14px', offset:.62},
        {opacity: .5, filter: 'brightness(1)', translate: '0 0'}
      ], { duration: still ? 800 : 2100, delay: still ? 0 : distance*.65, easing:'ease-in-out' });
    }
  }
  scene.addEventListener('click',event=>{
    if (event.target.closest('.lamp, .wake-flies')) {
      const bounds = scene.getBoundingClientRect();
      wake(bounds.left + bounds.width / 2);
    } else if (!event.target.closest('button, a, form, input, textarea, label')) {
      wake(event.clientX);
    }
  });
}

const emailLink = document.querySelector('.contact-email a');
const copyEmail = document.querySelector('.copy-email');
const copyStatus = document.querySelector('.copy-status');
if (emailLink && copyEmail && copyStatus && navigator.clipboard?.writeText) {
  let clearMessage;
  copyEmail.hidden = false;
  copyEmail.addEventListener('click', async () => {
    window.clearTimeout(clearMessage);
    try {
      await navigator.clipboard.writeText(emailLink.textContent.trim());
      copyStatus.textContent = 'Email address copied.';
    } catch {
      copyStatus.textContent = 'Select and copy the address.';
    }
    clearMessage = window.setTimeout(() => { copyStatus.textContent = ''; }, 3000);
  });
}

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  const message = contactForm.querySelector('#message');
  const counter = contactForm.querySelector('.message-count');
  if (message && counter) {
    const updateCount = () => {
      const remaining = message.maxLength - message.value.length;
      counter.hidden = !message.value && document.activeElement !== message;
      counter.textContent = `${remaining.toLocaleString('en-US')} left`;
    };
    for (const event of ['input', 'focus', 'blur']) message.addEventListener(event, updateCount);
    contactForm.addEventListener('reset', () => queueMicrotask(updateCount));
    window.addEventListener('pageshow', updateCount);
  }

  const submitButton = contactForm.querySelector('button[type="submit"]');
  const submitLabel = submitButton?.querySelector('.submit-label') ?? submitButton;
  const formStatus = contactForm.querySelector('.form-status');
  const honeypot = contactForm.querySelector('input[name="_honey"]');
  const fields = contactForm.querySelectorAll('.form-field input, .form-field textarea');
  const cooldownMs = 60_000;
  const cooldownKey = 'kikibytes-contact-last-submission';
  let lastSendInTab = 0;

  if (submitButton && formStatus && honeypot) {
    const showStatus = (state, message) => {
      contactForm.dataset.state = state;
      formStatus.textContent = message;
    };
    const showSuccess = () => {
      contactForm.reset();
      submitButton.disabled = true;
      submitLabel.textContent = 'Message sent';
      showStatus('sent', 'Thanks — your message was submitted to KikiBytes Labs.');
    };

    contactForm.addEventListener('input', () => {
      if (contactForm.dataset.state !== 'sent') return;
      submitButton.disabled = false;
      submitLabel.textContent = 'Send message';
      showStatus('editing', '');
    });

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitButton.disabled || !contactForm.reportValidity()) return;

      // This browser-side cooldown improves the experience; it is not an abuse-prevention boundary.
      let lastSubmission = lastSendInTab;
      try {
        lastSubmission = Math.max(lastSendInTab, Number(window.localStorage.getItem(cooldownKey)) || 0);
      } catch {
        // Private browsing or strict browser settings can block local storage.
      }
      const timeRemaining = cooldownMs - (Date.now() - lastSubmission);
      if (timeRemaining > 0) {
        showStatus('cooldown', `Please wait ${Math.ceil(timeRemaining / 1000)} seconds before sending another message.`);
        return;
      }

      if (honeypot.value) {
        showSuccess();
        return;
      }

      submitButton.disabled = true;
      fields.forEach(field => { field.readOnly = true; });
      submitLabel.textContent = 'Sending…';
      showStatus('sending', 'Sending your message…');

      const controller = new AbortController();
      const requestTimer = window.setTimeout(() => controller.abort(), 12_000);

      try {
        const response = await fetch('https://formsubmit.co/ajax/hello@kikibytes.com', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(contactForm))),
          signal: controller.signal,
        });
        const payload = await response.json();
        const submissionSucceeded = payload?.success === true || payload?.success === 'true';
        if (!response.ok || !submissionSucceeded) throw new Error('Form submission failed');

        lastSendInTab = Date.now();
        try {
          window.localStorage.setItem(cooldownKey, String(lastSendInTab));
        } catch {
          // Submission succeeds even when the optional browser-side cooldown cannot persist.
        }
        showSuccess();
      } catch (error) {
        submitButton.disabled = false;
        submitLabel.textContent = 'Send message';
        showStatus('error', error?.name === 'AbortError'
          ? 'Sending timed out. Please try again, or email hello@kikibytes.com directly.'
          : 'Your message couldn’t be sent. Please try again, or email hello@kikibytes.com directly.');
      } finally {
        window.clearTimeout(requestTimer);
        fields.forEach(field => { field.readOnly = false; });
      }
    });
  }
}
