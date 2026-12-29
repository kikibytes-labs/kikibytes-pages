// The gold brackets and envelope use the painted monitor's SVG coordinates.
// Each target at a stop is one letter. Offset targets line up with the steps
// used by the reduced-motion version of the game.
function createMailRoute() {
  const stops = [
    { name: 'Kiki’s desk', stamp: 'paw', speed: 1240, targets: [0] },
    { name: 'Potion lab', stamp: 'flask', speed: 1080, targets: [-92.5], reverse: true, drift: 50 },
    { name: 'Robot workshop', stamp: 'bot', speed: 990, targets: [92.5, -92.5], slots: 2 },
    { name: 'Power station', stamp: 'bolt', speed: 930, targets: [-92.5, 92.5], express: true },
    { name: 'Orbital post', stamp: 'planet', speed: 900, targets: [0, 0], drift: 122 },
    { name: 'Special delivery', stamp: 'love', speed: 890, targets: [92.5, -92.5, 0], slots: 3, express: true }
  ];
  // Derive the itinerary from the route number so reloading never moves a
  // half-finished delivery. The special delivery always closes the route.
  function itinerary(lap) {
    if (lap === 1) return stops.map(stop => ({ ...stop, gold: false }));
    const order = stops.slice(0, -1);
    const shift = (lap - 1) % order.length;
    order.push(...order.splice(0, shift));
    if (lap % 2 === 0) order.push(...order.splice(1).reverse());
    order.push(stops.at(-1));
    const sorting = mailSeals(lap).length > 0;
    return order.map((stop, i) => {
      const mirror = (lap + i) % 2 === 0;
      return {
        ...stop,
        gold: false,
        speed: stop.speed * (1 - Math.min(.18, (lap - 1) * .03)),
        slots: stop.express && lap >= 3 ? 3 : stop.slots,
        drift: sorting ? Math.min(stop.drift || 0, 30) : stop.stamp === 'paw' ? 45 : stop.drift,
        express: !sorting || stop.express,
        reverse: Boolean(stop.reverse) !== mirror,
        targets: stop.targets.map(x => mirror ? -x : x)
      };
    });
  }
  const key = 'kiki-mail-v1';
  const limit = 3;
  // Unrecovered misses are saved across stops. The separate per-stop
  // attempt count still records every miss for gold stamps.
  let misses = 0, restarts = 0;
  let lap = 1, levels = itinerary(lap), index = 0, caught = 0, tries = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const savedLap = saved?.lap ?? 1;
    const route = Number.isSafeInteger(savedLap) && savedLap > 0 ? itinerary(savedLap) : null;
    if (route && Number.isInteger(saved?.index) && route[saved.index] &&
        Number.isInteger(saved.caught) && saved.caught >= 0 && saved.caught < route[saved.index].targets.length &&
        Number.isSafeInteger(saved.tries) && saved.tries >= saved.caught) {
      lap = savedLap;
      levels = route;
      ({ index, caught, tries } = saved);
      if (Number.isSafeInteger(saved.restarts) && saved.restarts >= 0) restarts = saved.restarts;
      if (Number.isInteger(saved.misses) && saved.misses >= 0 && saved.misses < limit) {
        misses = saved.misses;
      }
      if (Array.isArray(saved.gold)) {
        for (const stop of levels.slice(0, index)) stop.gold = saved.gold.includes(stop.stamp);
      }
    }
  } catch { /* Storage is optional. */ }

  function stop(success) {
    tries++;
    if (success) {
      caught++;
      misses = Math.max(0, misses - 1);
    } else misses++;
    const failed = misses === limit;
    const delivered = caught === levels[index].targets.length;
    const complete = delivered && index === levels.length - 1;
    globalThis.reportLabEvent?.('mail:attempt', Number(success));
    if (complete) globalThis.reportLabEvent?.('mail:route', lap);
    const attempts = tries;
    if (delivered) {
      levels[index].gold = tries === caught;
      index++;
    }
    if (complete || failed) {
      index = 0;
      misses = 0;
      if (complete) lap++;
      // A real restart must supersede the old, further-along stop.
      restarts = complete ? 0 : restarts + 1;
      levels = itinerary(lap);
    }
    if (delivered || failed) {
      caught = 0;
      tries = 0;
    }
    try {
      const gold = levels.filter(stop => stop.gold).map(stop => stop.stamp);
      localStorage.setItem(key, JSON.stringify({ lap, restarts, index, caught, tries, misses, gold }));
      globalThis.dispatchEvent?.(new Event('lab-progress'));
    } catch { /* Keep the current delivery in memory. */ }
    return { attempts, state: failed ? 'failed' : !success ? 'miss' : complete ? 'win' : delivered ? 'delivered' : 'caught' };
  }
  return {
    stop, total: stops.length, limit,
    get remaining() { return limit - misses; },
    get lap() { return lap; },
    get levels() { return levels; },
    get level() { return levels[index]; },
    get number() { return index + 1; },
    get caught() { return caught; }
  };
}

// Change addresses only at the ends of the rail. A whole crossing always
// has one valid destination, even on the fastest express routes.
function mailSeals(lap) {
  if (lap % 3 === 1) return [];
  return lap % 3 === 2 ? ['heart', 'star'] : ['heart', 'star', 'diamond'];
}

function mailPass(route, still) {
  const { level, caught, lap, number } = route;
  const target = level.targets[caught];
  const seals = mailSeals(lap);
  if (still && !seals.length) return { positions: [target], width: 1, singleTry: false };
  const singleTry = lap > 1 || number >= 3;
  const width = Math.max(.70, 1 - (number - 1) * .046 - (lap - 1) * .025);
  let positions = [target];
  if (level.slots === 2) positions = [target, -target];
  if (level.slots === 3) {
    const side = Math.sign(target) || (lap % 2 ? 1 : -1);
    positions = target ? [side * 120, 0, -side * 120] : [0, side * 120, -side * 120];
  }
  if (seals.length) {
    // Each pass has exactly one matching box. All boxes change places together.
    const lanes = seals.length === 2 ? [-92.5, 92.5] : [-120, 0, 120];
    const sealIndex = (lap + number + caught) % seals.length;
    const first = Math.floor(Math.random() * lanes.length);
    const steps = still ? 1 : Math.min(positions.length, lanes.length);
    const boxes = seals.map((_, i) => ({
      seal: seals[(sealIndex + i) % seals.length],
      positions: Array.from({ length: steps }, (_, j) => lanes[(first + i + j) % lanes.length])
    }));
    return { boxes, positions: boxes[0].positions, width: still ? 1 : width, singleTry: !still };
  }
  return { positions, width, singleTry };
}

function mailFits(envelope, slot) {
  // Each seal spans ±20 SVG units. The rails at ±55 have an 8-unit stroke.
  // Both transforms include the current animation position and artwork scale.
  return Math.abs(envelope.e - slot.e) + 20 * Math.abs(envelope.a) <= 51 * Math.abs(slot.a);
}

function setupMailGame(scene, schedule) {
  const monitor = scene.querySelector('.mail-monitor');
  if (!monitor) return;
  let route = createMailRoute();
  window.addEventListener('lab-restored', event => {
    if (!event.detail.includes('kiki-mail-v1')) return;
    route = createMailRoute();
    if (scene.dataset.catch) {
      stopMotion();
      show('intro');
    }
  });
  const info = monitorPanel(scene);
  const leave = scene.querySelector('.leave-mail');
  const mute = scene.querySelector('.mail-mute');
  const music = window.playSiteSound?.gameMusic?.(scene.closest('.mail-stage'),
    document.getElementById('mail-music'), mute, 0);
  const letter = scene.querySelector('.catch-letter');
  const envelope = letter.querySelector('use');
  const gate = scene.querySelector('.catch-zone');
  const brackets = gate.querySelector('use');
  const slots = scene.querySelector('.sorting-slots');
  const stamp = scene.querySelector('.post-icon');
  const panel = scene.closest('.studio-hero').querySelector('.monitor-panel');
  const rules = panel.querySelector('.game-guide').textContent;
  const cue = scene.querySelector('.mail-cue');
  const chances = scene.querySelector('.mail-attempts path');
  const strip = panel.querySelector('.postmarks');
  const routeNumber = panel.querySelector('.mail-route-number');
  const stopNumber = panel.querySelector('.mail-stop');
  const itinerary = scene.querySelector('.mail-itinerary');
  const stamps = route.levels.map(() => {
    const item = document.createElement('li');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('aria-hidden', 'true');
    const art = document.createElementNS(icon.namespaceURI, 'use');
    icon.append(art);
    item.append(icon);
    strip.append(item);
    const badge = document.createElementNS(icon.namespaceURI, 'g');
    const frame = document.createElementNS(icon.namespaceURI, 'use');
    frame.setAttribute('href', '#post-frame');
    const symbol = art.cloneNode();
    symbol.setAttribute('x', '-8');
    symbol.setAttribute('y', '-8');
    badge.append(frame, symbol);
    itinerary.append(badge);
    return { item, art, badge, symbol };
  });
  const result = scene.querySelector('.mail-result');
  const title = monitor.getAttribute('aria-label');
  const glides = [];
  let flight, timer, pass, returnFrame, missedPass, press;

  function markRoute(state, stops) {
    const completed = state === 'win' ? route.total : route.number - 1;
    stamps.forEach(({ item, art }, index) => {
      const stop = stops[index];
      art.setAttribute('href', '#post-' + stop.stamp);
      const current = state !== 'delivered' && index === completed;
      const earned = index < completed;
      item.classList.toggle('earned', earned);
      item.classList.toggle('gold', earned && !!stop.gold);
      item.classList.toggle('current', current);
      const status = earned ? (stop.gold ? 'gold stamp' : 'delivered') : current ? 'current stop' : 'upcoming';
      item.setAttribute('aria-label', stop.name + ', ' + status);
      if (state === 'win' && !reducedMotionQuery.matches) {
        item.animate([{ translate: '0 0' }, { translate: '0 -22%' }, { translate: '0 0' }],
          { delay: 400 + index * 85, duration: 340, easing: 'ease-in-out' });
      }
    });
  }

  function previewRoute(routeLabel) {
    scene.dataset.catch = 'itinerary';
    pixels(scene.querySelector('.mail-route-title'), routeLabel.toUpperCase());
    stamps.forEach(({ badge, symbol }, index) => {
      const x = -170 + index * 340 / (stamps.length - 1);
      const scale = index ? 1.85 : 2.2;
      badge.setAttribute('transform', 'translate(' + x + ' 0) scale(' + scale + ')');
      symbol.setAttribute('href', '#post-' + route.levels[index].stamp);
      if (!reducedMotionQuery.matches) {
        badge.animate([
          { opacity: 0, transform: 'translate(' + x + 'px, -12px) scale(2.6) rotate(-12deg)' },
          { opacity: 1, transform: 'translateX(' + x + 'px) scale(1.6)', offset: .7 },
          { opacity: 1, transform: 'translateX(' + x + 'px) scale(' + scale + ')' }
        ], { delay: index * 85, duration: 260, easing: 'ease-out', fill: 'backwards' });
      }
    });
  }

  function pixels(line, word) {
    let path = '';
    const write = pixelWriter((x, y) => { path += 'M' + x + ' ' + y + 'h1v1h-1Z'; });
    const width = write(word, 0, 0, 1);
    // Keep longer route numbers between the decorations on the glass.
    const scale = line.dataset.fit ? Math.min(1, Number(line.dataset.fit) / width) : 1;
    line.setAttribute('d', path);
    line.setAttribute('transform', line.dataset.origin + ' scale(' + scale + ' 1) translate(' + (-width / 2) + ' 0)');
  }
  for (const line of scene.querySelectorAll('[data-pixels]')) {
    line.dataset.origin = line.getAttribute('transform');
    if (line.dataset.pixels) pixels(line, line.dataset.pixels);
  }
  monitor.hidden = false;
  introduce(monitor, 8100);

  function stopMotion() {
    clearTimeout(timer);
    cancelAnimationFrame(returnFrame);
    missedPass = null;
    scene.classList.remove('mail-returning');
    press = null;
    flight?.cancel();
    for (const glide of glides) glide.cancel();
    glides.length = 0;
  }
  function close() {
    stopMotion();
    music?.stop();
    delete scene.dataset.catch;
    info();
    monitor.setAttribute('aria-label', title);
    result.textContent = '';
    if (document.activeElement === leave || document.activeElement === mute) monitor.focus({ preventScroll: true });
    leave.hidden = mute.hidden = true;
    schedule(true);
  }
  function showTries(remaining) {
    pixels(chances, remaining + (remaining === 1 ? ' TRY' : ' TRIES'));
  }

  function show(state, stops = route.levels) {
    scene.dataset.catch = state === 'miss' ? 'round' : state;
    const { lap, number, total, caught, level } = route;
    const finished = state === 'delivered' || state === 'win';
    const position = state === 'win' ? total : finished ? number - 1 : number;
    const destination = stops[position - 1];
    const count = destination.targets.length;
    const routeLabel = 'Route ' + (state === 'win' ? lap - 1 : lap);
    const remaining = state === 'failed' ? 0 : route.remaining;
    showTries(remaining);
    let heading = destination.name;
    let progress = (finished ? count : caught) + ' / ' + count + (count === 1 ? ' letter' : ' letters');
    routeNumber.textContent = routeLabel;
    stopNumber.textContent = 'Stop ' + position + ' / ' + total;
    if (state !== 'miss') markRoute(state, stops);
    let guide;
    if (state === 'intro') {
      const resume = number > 1 || caught > 0 || remaining < route.limit;
      if (!resume && lap > 1) previewRoute(routeLabel);
      else pixels(scene.querySelector('.mail-start'), resume ? '▶ RESUME' : '▶ START');
      const seals = mailSeals(lap);
      if (resume) guide = seals.length ? 'Tap to resume. Match the seal on each letter to its slot.'
        : 'Tap to resume. Fit the whole heart between the gold brackets.';
      else if (lap > 1) {
        heading = seals.length === 2 ? 'Double sort' : seals.length === 3 ? 'Triple sort' : 'Express run';
        guide = seals.length ? 'Match the seal on each letter to one of ' + seals.length + ' slots. First stop, ' + level.name + '.'
          : 'The mail speeds up in the middle. One tap per pass, starting at ' + level.name + '.';
      } else guide = 'Tap to send your first letter. Each delivery restores one try, up to three. Collect all six stamps to finish the route.';
    } else if (state === 'failed') {
      guide = 'Out of attempts. Tap to restart ' + routeLabel + ' at ' + level.name + '.';
    } else if (state === 'miss') {
      pixels(cue, pass.singleTry ? 'RETURN TO SENDER' : 'TRY AGAIN');
      guide = pass.singleTry ? 'Return to sender! Try again when the letter turns around.'
        : pass.boxes ? 'Try again! Aim for the ' + pass.boxes[0].seal + ' slot.'
        : 'Just missed! Fit the whole heart inside the gold slot.';
    } else if (state === 'win') {
      const gold = stops.filter(stop => stop.gold).length;
      heading = gold === total ? 'Perfect route!' : 'Route complete!';
      progress = gold + ' / ' + total + ' gold';
      pixels(scene.querySelector('.mail-tally'), gold + '/' + total);
      pixels(scene.querySelector('.mail-next-route'), '▶ ROUTE ' + lap);
      guide = 'All six stamps collected! ' + (gold === total ? 'Every letter landed on the first try.' : 'Each stop without a miss earned gold.');
    } else if (state === 'delivered') {
      scene.querySelector('.catch-success').classList.toggle('gold', destination.gold);
      pixels(scene.querySelector('.mail-delivery'), count === 1 ? 'DELIVERED!' : 'ALL DELIVERED!');
      guide = (destination.gold ? 'Gold stamp for a perfect stop!' : 'Stamp earned!') + ' Next stop, ' + level.name + '.';
    } else {
      if (pass.boxes) guide = 'Fit the whole ' + pass.boxes[0].seal + ' in its matching slot.' +
        (pass.positions.length > 1 ? ' Slots swap at each turn.' : pass.singleTry ? ' One tap per pass.' : '');
      else if (lap === 1 && number === 1) guide = 'Tap when the whole heart fits inside the gold brackets. Get it in one try to earn gold.';
      else if (reducedMotionQuery.matches) guide = 'Tap when the whole heart fits between the gold brackets.';
      else if (pass.positions.length > 1) guide = level.express
        ? 'Express mail! Track the switching gold slot. One tap per pass.'
        : 'Follow the gold slot as it switches sides. One tap per pass.';
      else if (level.express) guide = 'The letter speeds up at the center. One tap per pass.';
      else if (level.drift) guide = pass.singleTry
        ? 'Track the moving gold slot. One tap per pass.'
        : 'Follow the gold brackets. Tap when the whole heart fits inside.';
      else guide = 'Tap when the whole heart fits between the gold brackets.';
    }
    // Keep the surrounding copy stable. The glass carries the live cues.
    info(rules, progress);
    if (!finished && remaining) guide += ' ' + remaining + (remaining === 1 ? ' attempt left.' : ' attempts left.');
    const action = { intro: 'Start', round: 'Stop the letter', miss: 'Stop the letter', caught: 'Send another letter', delivered: 'Continue to ' + level.name, win: 'Next route', failed: 'Retry route' };
    monitor.setAttribute('aria-label', action[state] + '. ' + guide);
    result.textContent = heading + '. ' + routeLabel + ', stop ' + position + ' of ' + total + '. '
      + guide + ' ' + progress;
  }
  function fromRight() {
    return Boolean(route.level.reverse) !== Boolean(route.caught % 2);
  }
  function send() {
    stopMotion();
    const { level } = route;
    const still = reducedMotionQuery.matches;
    pass = mailPass(route, still);
    const { positions, boxes, width } = pass;
    const from = fromRight() ? 185 : -185;
    const range = still ? 0 : level.drift || 0;
    slots.replaceChildren();
    const scale = 'scale(' + width + ' .78)';
    brackets.setAttribute('transform', scale);
    const across = x => ({ transform: 'translateX(' + x + 'px)' });
    function moveSlot(element, locations) {
      const at = locations[0];
      element.setAttribute('transform', 'translate(' + at + ' 0)');
      if (locations.length > 1) {
        const sequence = [...locations, at].map(x => ({ ...across(x), easing: 'steps(1, end)' }));
        glides.push(element.animate(sequence, {
          duration: level.speed * locations.length, iterations: Infinity
        }));
      } else if (range) {
        glides.push(element.animate([across(at - range), across(at + range)], {
          duration: Math.max(920, level.speed * 1.1), iterations: Infinity, direction: 'alternate', easing: 'ease-in-out'
        }));
      }
    }
    const seal = '#pixel-' + (boxes ? boxes[0].seal : 'heart');
    scene.querySelector('.letter-seal').setAttribute('href', seal);
    const marker = gate.querySelector('.slot-seal');
    marker.removeAttribute('href');
    if (boxes) {
      marker.setAttribute('href', seal);
      for (const box of boxes.slice(1)) {
        const other = gate.cloneNode(true);
        other.removeAttribute('class');
        other.setAttribute('color', '#ffbd44');
        other.querySelector('.slot-seal').setAttribute('href', '#pixel-' + box.seal);
        slots.append(other);
        moveSlot(other, box.positions);
      }
    } else if (positions.length > 1) {
      for (const x of positions) {
        const slot = brackets.cloneNode();
        slot.setAttribute('transform', 'translate(' + x + ' 0) ' + scale);
        slots.append(slot);
      }
    }
    moveSlot(gate, positions);
    pass.instruction = boxes ? 'MATCH THE ' + boxes[0].seal.toUpperCase()
      : still ? 'TAP WHEN INSIDE'
      : positions.length > 1 ? 'SWITCHING SLOTS'
      : level.express ? 'EXPRESS MAIL'
      : range ? 'MOVING SLOT' : 'TAP WHEN INSIDE';
    pixels(cue, pass.instruction);
    show('round');
    const path = level.express && !still
      ? [across(from), { ...across(from * .58), offset: .32 }, { ...across(-from * .58), offset: .68 }, across(-from)]
      : [across(from), across(-from)];
    const steps = boxes?.length === 3 ? 7 : 5;
    flight = letter.animate(path, {
      duration: still ? steps * 360 : level.speed, easing: still ? 'steps(' + steps + ', jump-none)' : 'linear',
      iterations: Infinity, direction: 'alternate'
    });
  }

  function awaitReturn() {
    if (flight.effect.getComputedTiming().currentIteration === missedPass) {
      returnFrame = requestAnimationFrame(awaitReturn);
      return;
    }
    missedPass = null;
    scene.classList.remove('mail-returning');
    pixels(cue, pass.instruction);
    show('round');
  }

  function freeze(animation) {
    // pause() alone can advance one more frame before the browser applies it.
    const time = animation.currentTime;
    animation.pause();
    animation.currentTime = time;
  }

  function samplePress() {
    const blocked = missedPass !== null;
    const iteration = flight.effect.getComputedTiming().currentIteration;
    const inside = !blocked && mailFits(envelope.getScreenCTM(), brackets.getScreenCTM());
    if (inside) {
      freeze(flight);
      glides.forEach(freeze);
    }
    return { blocked, iteration, inside };
  }

  function cancelPress() {
    if (press?.inside) {
      flight.play();
      for (const glide of glides) glide.play();
    }
    press = null;
  }

  function recordPress() {
    press = scene.dataset.catch === 'round' ? samplePress() : null;
  }

  function catchLetter() {
    const attempt = press ?? samplePress();
    press = null;
    if (missedPass !== null || attempt.blocked) return;
    if (!attempt.inside) {
      if (route.stop(false).state === 'failed') {
        stopMotion();
        mailGameSound('failed');
        show('failed');
        return;
      }
      // Keep the same pass in motion, including any moving target.
      mailGameSound('miss');
      if (pass.singleTry) {
        if (attempt.iteration !== flight.effect.getComputedTiming().currentIteration) {
          show('round');
          return;
        }
        missedPass = attempt.iteration;
        scene.classList.add('mail-returning');
        awaitReturn();
      }
      show('miss');
      return;
    }
    // Leave the captured frame in place while the result sound plays.
    pixels(cue, pass.instruction);
    stamp.setAttribute('href', '#post-' + route.level.stamp);
    const stops = route.levels;
    const { state } = route.stop(true);
    mailGameSound(state);
    if (state === 'caught') {
      // Keep the same frozen frame and update only the delivery progress.
      show(state);
      timer = setTimeout(send, 1000);
      return;
    }
    scene.dataset.catch = 'held';
    showTries(route.remaining);
    timer = setTimeout(() => {
      stopMotion();
      show(state, stops);
      if (state === 'win') timer = setTimeout(() => show('intro'), 2500);
    }, 360);
  }

  // Judge the press once. Wait for click so a cancelled gesture never scores.
  monitor.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) recordPress();
  });
  monitor.addEventListener('pointercancel', cancelPress);
  monitor.addEventListener('blur', cancelPress);
  window.addEventListener('blur', cancelPress);
  document.addEventListener('pointerup', event => {
    if (press && event.isPrimary && event.button === 0 && !monitor.contains(event.target)) cancelPress();
  });
  monitor.addEventListener('keydown', event => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      recordPress();
    }
  });
  function openGame() {
    globalThis.reportLabEvent?.('open:mail');
    monitor.querySelector('.play-hint').getAnimations().forEach(animation => animation.cancel());
    leave.hidden = mute.hidden = false;
    show('intro');
    schedule(false);
    const lastNote = mailGameSound('intro');
    music?.setVolume(.15, lastNote);
  }
  openNotebookGame('postmark-panic', () => {
    openGame();
    monitor.focus({ preventScroll: true });
  });
  monitor.addEventListener('click', event => {
    const state = scene.dataset.catch;
    if (!state) {
      openGame();
    } else if (state === 'round') {
      // A tap to skip the pause can finish just after the automatic launch.
      if (press || !event.detail) catchLetter();
    } else if (state === 'win') {
      clearTimeout(timer);
      show('intro');
    } else if (state !== 'held') send();
  });
  leave.addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && scene.dataset.catch) close();
  });
  reducedMotionQuery.addEventListener('change', () => {
    if (scene.dataset.catch === 'round') send();
  });

  function mailGameSound(cue) {
    if (document.hidden) return;
    const audio = window.playSiteSound?.unlock?.();
    if (!audio) return;
    const now = audio.currentTime;
    function note(hz, endHz, delay, length, volume) {
      const start = now + delay;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(hz, start);
      tone.frequency.exponentialRampToValueAtTime(endHz, start + length);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + .004);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + length);
      return tone;
    }
    if (cue === 'intro') {
      note(494, 659, 0, .15, .06);
      return note(988, 988, .105, .32, .055);
    }
    // A short latch on every stop, then a rising delivery jingle on a catch.
    note(660, 180, 0, .075, .085);
    if (cue === 'caught' || cue === 'delivered') {
      note(660, 660, .06, .18, .055);
      note(cue === 'caught' ? 784 : 988, 988, .15, .24, .05);
    } else if (cue === 'failed') {
      note(392, 330, .07, .16, .055);
      note(262, 165, .22, .34, .05);
    } else if (cue === 'win') {
      [523, 659, 784, 1047].forEach((hz, i) => {
        note(hz, hz, .09 + i * .09, i === 3 ? .42 : .23, .07);
      });
    }
  }
}
