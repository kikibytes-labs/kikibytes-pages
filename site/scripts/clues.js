// The Home monitor and the notebook share one set of clues. Each lead comes
// from the hamster. Lolo connects it to a control in the illustrations.
const labClues = (() => {
  const delivery = {
    route: '/contact/', mood: 'bashful',
    message: 'Tap the mail chute on Contact for a special delivery. Then tap the glowing envelope to see who stamped it.'
  };
  const clues = [
    {
      id: 'scan-target', route: '/projects/', mood: 'scanner', label: 'Scan Kiki',
      sketch: 'fish',
      lead: 'Three fish vanished from the fridge.',
      question: 'Did you ask Kiki?',
      detail: 'She said no. Then she hiccupped.',
      reply: 'Tap the purple scanner to see what Kiki ate.',
      verdict: 'Three little skeletons. One very full tabby.',
      message: 'Three fish went missing from the lab fridge. Tap the hamster’s scanner on Projects to see what Kiki had for lunch.'
    },
    {
      id: 'flask', route: '/about/', mood: 'goggles', label: 'Heat the flask',
      sketch: 'flask',
      lead: 'I added a pinch of fizz to Kiki’s flask.',
      question: 'How big a pinch?',
      detail: 'Two paws full. Should it be bubbling?',
      reply: 'Tap the flask on the burner. Each tap changes the color and keeps it bubbling!',
      verdict: 'Next time, a smaller scoop.',
      message: 'Tap the flask on About to start a reaction. Keep tapping to keep the burner hot.'
    },
    {
      ...delivery, id: 'mail-tube', label: 'Send the mail',
      sketch: 'mail',
      lead: 'I sent Kiki a letter. Why’s the tube rattling?',
      question: 'Which button did you press?',
      detail: 'The one marked Send All.',
      reply: 'Tap the open tube above Kiki. I’ll catch the letters!',
      verdict: 'That’s the last one. Wait, there’s one behind your ear!'
    },
    {
      id: 'mail-monitor', route: '/contact/', mood: 'postage', label: 'Postmark Panic',
      sketch: 'mail',
      lead: 'My letter keeps racing past the mailbox!',
      question: 'Did you put a stamp on it?',
      detail: 'Yes. And two tiny wheels.',
      reply: 'Tap the screen by Kiki’s feet. Catch the heart between the gold brackets.',
      verdict: 'Special delivery. Next time, try brakes.',
      message: 'There’s a game on the little monitor by Kiki’s feet on Contact. Tap when the envelope’s heart is between the gold brackets!'
    },
    {
      id: 'experiment', route: '/', mood: 'love', label: 'Try the button',
      sketch: 'heart',
      lead: 'A tiny planet just flew past my nose!',
      question: 'Was it circling Kiki’s heart?',
      detail: 'Yes! How did you know?',
      reply: 'That’s Cosmic! Press Kiki’s red button to look for six special hearts.',
      verdict: 'One tiny planet. One very big discovery.',
      message: 'I hid six special hearts in Kiki’s projector. Keep pressing the red button. Can you find the one with a tiny planet?'
    },
    {
      id: 'spark-shot', route: '/', mood: 'spark', label: 'Play From Lolo, With Love',
      sketch: 'heart',
      lead: 'Kiki left me a blueprint for a heart.',
      question: 'Where are the pieces?',
      detail: 'I can build them out of light!',
      reply: 'Tap the glowing heart. When my spark turns green, press Kiki’s red button.',
      verdict: 'Five good shots and a little teamwork.',
      message: 'Tap the glowing heart to play From Lolo, With Love. When my spark turns green, press Kiki’s red button!'
    },
    {
      id: 'robot-ear', route: '/projects/', mood: 'wink', label: 'See inside',
      sketch: 'bolt',
      lead: 'The robot runs on batteries. Case closed.',
      question: 'Then why did it order sunflower seeds?',
      detail: 'For the batteries.',
      reply: 'Tap the robot’s blue ear to see who’s powering it.',
      verdict: 'The batteries have whiskers.',
      message: 'A tiny hamster runs the robot on Projects. He’s got great taste in music, too! Tap the earpiece to meet him.'
    },
    {
      id: 'pet', route: '/', mood: 'bliss', label: 'Pet Kiki',
      sketch: 'heart',
      lead: 'Something’s rumbling. Should I stop the wheel?',
      question: 'Where’s the noise coming from?',
      detail: 'Kiki. It gets louder when I pet her.',
      reply: 'Tap between Kiki’s ears. Listen for a purr!',
      verdict: 'A purr. No repairs needed.',
      message: 'A gentle stroke between Kiki’s ears earns a little heart. A tap works, too.'
    },
    {
      id: 'tune', route: '/about/', mood: 'excited', label: 'Tune the TV',
      sketch: 'bolt',
      lead: 'Lolo? Can you see me on Channel 7?',
      question: 'How did you get inside the TV?',
      detail: 'I took a shortcut through the tubes.',
      reply: 'Tap the blue wave on About until Hamster appears. Tap once more to help him out!',
      verdict: 'Those tubes need a few turns!',
      message: 'Hamster took a wrong turn in the lab tubes! On About, tap the blue wave until you see his face. One more tap tunes in to Channel 7.'
    },
    {
      id: 'zap', route: '/', mood: 'shock', label: 'Test the wire',
      sketch: 'bolt',
      lead: 'My whiskers are standing straight up!',
      question: 'Where did you nap?',
      detail: 'On a curly wire by the little blue screen.',
      reply: 'Tap that wire at the bottom of the page. Watch for sparks!',
      verdict: 'That would explain the new hairstyle.',
      message: 'Tap the coiled wire beside the little blue screen at the bottom of the page for a jolt.'
    },
    {
      id: 'mix', route: '/', mood: 'dizzy', label: 'Mix the colors',
      sketch: 'flask',
      lead: 'I labeled the blue beaker. Now it’s pink.',
      question: 'Did you mix the colors?',
      detail: 'Just once. Want to see?',
      reply: 'Tap the beakers at the bottom of the page. I’ll stand back.',
      verdict: 'Found the blue stuff. It’s on the ceiling.',
      message: 'Mix the colors in the glassware at the bottom of the page. Stand back for the boom!'
    },
    {
      id: 'lamp', route: '/', mood: 'nap', label: 'Lights out',
      sketch: 'bolt',
      lead: 'I fixed the lamp. Now there are twelve.',
      question: 'Are you sure they’re lamps?',
      detail: 'One just flew past my ear.',
      reply: 'On Home, tap the hanging lamp beside the crystals to see what glows in the dark.',
      verdict: 'A whole swarm of fireflies. Zero loose wires.',
      message: 'Tap the hanging lamp. The fireflies love the dark.'
    },
    {
      id: 'robot', route: '/projects/', mood: 'shades', label: 'Play Lab Dash',
      sketch: 'bolt',
      lead: 'Kiki’s running across the robot’s screen!',
      question: 'Is she chasing something?',
      detail: 'A little wind-up bot. How do I play?',
      reply: 'Tap the red antenna to start. Tap the robot’s screen to jump.',
      verdict: 'So that’s where she’s been getting her steps in.',
      message: 'A game hides inside the robot on Projects. Tap the red antenna to start, then tap the visor to jump.'
    },
    {
      ...delivery, id: 'envelope', label: 'Find the stamp',
      sketch: 'mail',
      lead: 'Someone signed my letter for me.',
      question: 'What’s on the envelope?',
      detail: 'A red seal. Very official.',
      reply: 'Tap that envelope. Check the note for a paw print.',
      verdict: 'Four little toes. That’s Kiki’s signature.'
    },
    {
      id: 'wake-flies', route: '/', mood: 'stars', label: 'Find fireflies',
      sketch: 'heart',
      lead: 'A tiny light just landed on my nose.',
      question: 'Is it blinking?',
      detail: 'Yes. I blinked back. Was that rude?',
      reply: 'That’s hello! Tap the wall beside Kiki to wake the fireflies.',
      verdict: 'You’ve got a whole fan club.',
      message: 'Tap an empty spot on the lab wall to wake up the nearby fireflies.'
    },
    {
      id: 'skyline-trigger', route: '/projects/skitch-transit-passport/', mood: 'skyline', label: 'Visit Skitch',
      sketch: 'bolt',
      lead: 'A giant ape waved at my train!',
      question: 'Did you wave back?',
      detail: 'I dropped my ticket trying. Where’d he go?',
      reply: 'Tap the tallest tower on the left to bring him back.',
      verdict: 'One silverback on the day shift. Bats on the night shift.',
      message: 'Tap Skitch’s tallest tower to meet a silverback. Tap the train for a night ride, then touch the moon to wake the bats.'
    },
    {
      id: 'lucky-seven', route: '/projects/lucky-hall-bingo/', mood: 'lucky', label: 'Paint Lucky',
      sketch: 'heart',
      lead: 'Lucky went in green and came out pink.',
      question: 'Did you see a rainbow?',
      detail: 'Yes. It poured right into his dauber!',
      reply: 'Hold the 7. Let go, then tap the glowing dauber.',
      verdict: 'The rainbow did it. And now I want a turn.',
      message: 'A rainbow sleeps inside Lucky’s 7. Hold it, then let go. Tap the glowing star on the dauber to cast a color spell on Lucky.'
    }
  ].map(clue => ({ ...clue, url: clue.route + '#find-' + clue.id }));

  const count = document.querySelector('[data-expression-count]');
  if (count) count.textContent = new Set(['happy', ...clues.map(clue => clue.mood)]).size;

  const storageKey = 'lab-discoveries';
  const solved = new Set();
  const book = document.getElementById('casebook');
  const hall = document.querySelector('.game-site')?.shadowRoot;
  let guide, current, activeId;
  const lolo = document.createElement('span');
  lolo.className = 'little-lolo';
  lolo.setAttribute('aria-hidden', 'true');
  function refresh() {
    try {
      const saved = (localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey) || '').split(',');
      for (const { id } of clues) if (saved.includes(id)) solved.add(id);
    } catch { /* Keep this page playable when storage is disabled. */ }
    if (solved.has(activeId)) dismiss();
    if (!book) return;
    book.querySelector('.case-progress').textContent =
      solved.size === clues.length ? 'All cases solved!' : solved.size + ' of ' + clues.length + ' found';
    if (!book.hidden && solved.size === clues.length) {
      showComplete();
    } else if (current && solved.has(current.id)) {
      book.querySelector('.case-answer').textContent = '“' + current.verdict + '”';
      book.querySelector('.case-follow').hidden = true;
    }
  }
  function homeRound(previous) {
    // The chute and stamp share a face. The monitor has its own clue.
    const mailTarget = solved.has('mail-tube') && !solved.has('envelope') ? 'envelope' : 'mail-tube';
    const tips = clues.filter(clue => clue.mood !== delivery.mood || clue.id === mailTarget);
    return shuffledRound(tips, previous);
  }
  function openCases(previous) {
    const unsolved = clues.filter(clue => !solved.has(clue.id));
    return unsolved.length ? shuffledRound(unsolved, previous) : [];
  }
  function writeCase({ sketch, lead, question, detail, reply }) {
    book.querySelector('.case-dialogue').dataset.sketch = sketch;
    for (const [name, line] of Object.entries({ lead, question, detail, answer: reply })) {
      book.querySelector('.case-' + name).textContent = '“' + line + '”';
    }
  }
  function showComplete() {
    current = null;
    writeCase({
      sketch: 'fish',
      lead: 'Every case solved! What’s for lunch?',
      question: 'Where did you leave the sandwiches?',
      detail: 'Right here. Next to Kiki.',
      reply: 'I think we have one more case.'
    });
    const follow = book.querySelector('.case-follow');
    follow.hidden = false;
    follow.textContent = 'Revisit lab secrets →';
    follow.href = '/#studio-title';
    book.querySelector('.case-next').hidden = true;
  }
  // Hop outside the target so a moving button or closing visor can't clip Lolo.
  function hopAway() {
    if (reducedMotionQuery.matches || !lolo.animate) return;
    const box = lolo.getBoundingClientRect();
    if (!box.width || box.bottom <= 0 || box.top >= innerHeight) return;
    const copy = lolo.cloneNode(false);
    copy.classList.add('hopping');
    document.body.append(copy);
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const button = guide.getBoundingClientRect();
    const side = x < button.left + button.width / 2 ? -1 : 1;
    const travel = side * Math.min(box.width * 1.7, side < 0 ? x : innerWidth - x);
    const lift = Math.min(box.height * 1.35, Math.max(18, box.top - 76));
    const pose = (dx, dy, tilt, scale) =>
      `translate(${x + travel * dx}px, ${y + dy}px) rotate(${side * tilt}deg) scale(${scale})`;
    // A quick crouch, then constant sideways speed through the arc.
    const frames = [{ transform: pose(0, 0, 0, 1), opacity: 1, offset: 0 }];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const fall = Math.max(0, 2 * t - 1);
      const scale = i ? 1.04 - .85 * fall ** 2 : '1.1,.8';
      const yOffset = box.height * (.1 + .3 * t) - 4 * lift * t * (1 - t);
      frames.push({
        transform: pose(t, yOffset, 40 * t - 6, scale),
        opacity: 1 - fall ** 2, offset: .15 + .85 * t
      });
    }
    const hop = copy.animate(frames, { duration: 560 });
    hop.onfinish = hop.oncancel = () => copy.remove();
  }

  function dismiss() {
    lolo.remove();
    if (guide?.matches('.wake-flies')) guide.remove();
    else guide?.classList.remove('guided');
    guide = activeId = null;
  }
  function found(id, handoff = false) {
    if (activeId === id) {
      if (!handoff) hopAway();
      dismiss();
    }
    // A restored tab may have missed a discovery made on another page.
    refresh();
    if (solved.has(id)) return;
    solved.add(id);
    globalThis.reportLabEvent?.('clue:' + id);
    try {
      localStorage.setItem(storageKey, [...solved].join(','));
      window.dispatchEvent(new Event('lab-progress'));
      sessionStorage.removeItem(storageKey);
    } catch { /* In memory only. */ }
    refresh();
  }

  window.addEventListener('storage', event => {
    if (event.key === storageKey) refresh();
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('lab-restored', refresh);

  // Only the actual discovery counts. Hints, automatic mail and the other
  // robot expressions should never check off a secret.
  document.addEventListener('click', event => {
    if (event.target.closest('.spark-open') && !event.target.closest('.spark-shot')) return;
    const target = event.target.closest('.play-target');
    if (!target) {
      if (event.target.closest('.home-page .studio-hero') && !event.target.closest('button,a,form')) found('wake-flies');
      return;
    }
    const clue = clues.find(item => target.classList.contains(item.id));
    if (!clue) return;
    if (clue.id === 'tune' && !target.classList.contains('hamster-signal')) return;
    if (clue.id === 'robot-ear' && studioHero.dataset.face !== 'bashful') return;
    if (clue.id === 'robot' && studioHero.dataset.face !== 'arcade') return;
    if (clue.id === 'scan-target' && !studioHero.classList.contains('scanning')) return;
    if (clue.id === 'lamp' && !studioHero.classList.contains('night')) return;
    const showLetter = activeId === 'mail-tube' && clue.id === activeId && !solved.has('envelope');
    found(clue.id, showLetter);
    if (showLetter) {
      const letter = document.querySelector('.play-target.envelope');
      if (letter) {
        activeId = 'envelope';
        mark(letter);
      }
    }
  });

  function mark(target) {
    guide?.classList.remove('guided');
    guide = target;
    target.classList.add('guided');
    target.append(lolo);
  }
  if (hall) {
    lolo.part.add('little-lolo');
    document.addEventListener('lucky-filled', () => {
      if (activeId === 'lucky-seven') mark(hall.querySelector('.lucky-dauber'));
    });
    document.addEventListener('lucky-painted', () => found('lucky-seven'));
  }
  function pointToClue() {
    dismiss();
    const clue = clues.find(item => location.hash === '#find-' + item.id);
    if (!clue) return;
    const help = !solved.has(clue.id);
    let target;
    if (clue.id === 'lucky-seven') {
      target = hall?.querySelector('.lucky-dauber.is-filled') || hall?.querySelector('.lucky-seven button');
    } else if (clue.id === 'wake-flies' && document.querySelector('.home-page .lab-scene')) {
      target = help ? illustrationTarget(studioHero, 'wake-flies', 'Wake the fireflies') : studioHero;
    } else {
      target = document.querySelector('.play-target.' + clue.id);
    }
    if (!target) return;
    if (clue.id === 'scan-target') studioHero.dispatchEvent(new Event('prepare-scanner'));
    if (help) {
      activeId = clue.id;
      mark(target);
    }
    const area = target.closest('.lab-scene, .lab-bench, .metro-scene, .welcome-painting') || target;
    area.scrollIntoView({ block: 'center', inline: 'nearest' });
    // Pointer navigation should never pop open a keyboard tooltip.
    if (document.activeElement?.matches('a:focus-visible')) {
      if (clue.id === 'scan-target' && !reducedMotionQuery.matches) {
        target.addEventListener('animationend', () => {
          if (document.activeElement?.matches('.case-follow')) target.focus({ preventScroll: true });
        }, { once: true });
      } else target.focus({ preventScroll: true });
    }
  }
  function refreshPage(event) {
    refresh();
    if (!event.persisted) pointToClue();
  }
  window.addEventListener('hashchange', pointToClue);
  window.addEventListener('pageshow', refreshPage);
  // A second visit to the same fragment does not fire hashchange.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href*="#find-"]');
    if (link?.href === location.href && !event.metaKey && !event.ctrlKey) pointToClue();
  });

  if (book) {
    const ask = document.querySelector('.ask-lolo');
    const follow = book.querySelector('.case-follow');
    let deck = [];
    const lens = document.querySelector('.looking-glass');
    function showClue() {
      writeCase(current);
      follow.hidden = false;
      follow.textContent = current.label + ' →';
      follow.href = current.url;
    }

    function next(delay = 0) {
      deck = deck.filter(item => !solved.has(item.id));
      if (!deck.length) deck = openCases(current);
      current = deck.shift();
      if (!current) return showComplete();
      showClue();
      window.playSiteSound?.('lolo-peek', 1, delay / 1000, 'detective');
      if (reducedMotionQuery.matches || !book.animate) return;
      for (const motion of book.getAnimations({ subtree: true })) motion.cancel();
      lens.getAnimations().forEach(motion => motion.cancel());
      lens.animate([
        { transform: 'translate(-3px, 3px) rotate(-18deg)' },
        { transform: 'translate(2px, -1px) rotate(8deg)' },
        { transform: 'none' }
      ], { duration: 460, delay: 190, easing: 'ease-out' });
      const pop = [{ transform: 'translateY(8px) rotate(-5deg)' }, { transform: 'translateY(-4px) rotate(3deg)' }, { transform: 'none' }];
      book.querySelector('.case-hamster').animate(pop, { duration: 420, delay, fill: 'backwards', easing: 'ease-out' });
      for (const [index, line] of book.querySelectorAll('p').entries()) {
        line.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }],
          { duration: 220, delay: delay + index * 195, fill: 'backwards', easing: 'ease-out' });
      }
    }
    const notebook = book.closest('.lab-notebook');
    const title = document.getElementById('build-process-title');
    const entries = notebook.querySelector('.notebook-entries');
    const originalTitle = title.textContent;
    function tearSheet() {
      // Leave the real controls and heading in place. Only the ink on the
      // outgoing sheet travels with it, beneath the rings and the monitor.
      const layer = document.createElement('div');
      layer.className = 'paper-turn';
      layer.inert = true;
      layer.setAttribute('aria-hidden', 'true');
      const sheet = document.createElement('div');
      sheet.className = 'torn-sheet';
      const heading = document.createElement('div');
      heading.className = 'lab-notes-title';
      const copy = document.createElement('h2');
      copy.textContent = originalTitle;
      heading.append(copy);
      sheet.append(heading, entries.cloneNode(true));
      layer.append(sheet);
      notebook.append(layer);
      const finish = event => {
        if (event.animationName === 'tear-sheet') layer.remove();
      };
      sheet.addEventListener('animationend', finish);
      sheet.addEventListener('animationcancel', finish);
    }

    function toggle(restored = null) {
      const animate = !restored && !reducedMotionQuery.matches && !!book.animate;
      notebook.querySelector('.paper-turn')?.remove();
      if (animate && book.hidden) tearSheet();
      book.hidden = !book.hidden;
      title.textContent = book.hidden ? originalTitle : 'Detective Lolo';
      ask.setAttribute('aria-expanded', String(!book.hidden));
      ask.setAttribute('aria-label', book.hidden ? 'Ask Detective Lolo for a clue' : 'Close Detective Lolo’s casebook');
      if (book.hidden) window.playSiteSound?.stop('detective');
      if (book.hidden && history.state?.labCase) {
        history.replaceState({ ...history.state, labCase: null }, '');
      }
      if (restored) {
        current = restored;
        showClue();
        refresh();
      } else if (!book.hidden) {
        deck = openCases(current);
        const scanner = clues.find(clue => clue.id === 'scan-target');
        if (!current && !solved.has(scanner.id)) deck = [scanner, ...deck.filter(item => item !== scanner)];
        next(animate ? 420 : 0);
      }
      if (animate && book.hidden) {
        entries.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
          { duration: 320, easing: 'ease-out' });
      }
    }
    ask.hidden = false;
    ask.addEventListener('click', () => toggle());
    // Restore this page of the notebook on Back, even without the page cache.
    follow.addEventListener('click', () => {
      if (current) history.replaceState({ ...history.state, labCase: current.id }, '');
    });
    const restored = clues.find(clue => clue.id === history.state?.labCase);
    if (restored) toggle(restored);
    book.querySelector('.case-next').addEventListener('click', () => next());
    book.querySelector('.case-close').addEventListener('click', () => {
      toggle();
      ask.focus({ preventScroll: true });
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !book.hidden && event.target.closest('.lab-notebook')) {
        toggle();
        ask.focus();
      }
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
  });
  refresh();
  return { homeRound, found };
})();
