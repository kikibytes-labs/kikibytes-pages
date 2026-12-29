// The earpiece and Lab Dash both change the face on the Projects robot.
(() => {
  const stage = document.querySelector('.robot-stage');
  if (!stage) return;
  const scene = stage.querySelector('.lab-scene');
  const signal = document.getElementById('robot-signal');
  const radio = document.getElementById('robot-static');
  function channel(context, media, level = 0, output = context.destination) {
    const gain = context.createGain();
    gain.gain.value = level;
    context.createMediaElementSource(media).connect(gain).connect(output);
    return gain;
  }

  if (signal && radio) {
    const volume = .18;
    const staticVolume = .52;
    const fadeIn = .58;
    let tuned = false;
    let context, song, noise, output;
    let visibility = 1, mediaSong = 0, mediaNoise = 0;
    let transition = 0;
    let stopSong, stopNoise;

    function showMusicFace() {
      scene.classList.remove('tuning-in');
    }

    function cancelMix() {
      transition++;
      clearTimeout(stopSong);
      clearTimeout(stopNoise);
      if (!context) return;
      for (const gain of [song, noise]) {
        const level = gain.value;
        gain.cancelScheduledValues(context.currentTime);
        gain.setValueAtTime(level, context.currentTime);
      }
    }

    function silence() {
      cancelMix();
      showMusicFace();
      radio.pause();
      signal.pause();
      if (!tuned && signal.currentTime) signal.currentTime = 0;
    }

    function applyVolume() {
      if (output) output.gain.value = visibility;
      else {
        signal.volume = visibility * mediaSong;
        radio.volume = visibility * mediaNoise;
      }
    }

    // Embedded browsers may only allow playback through the audio elements.
    function tuneMedia(entering) {
      const id = transition;
      const from = signal.paused ? 0 : mediaSong;
      mediaSong = from;
      radio.currentTime = 0;
      if (entering) {
        mediaNoise = staticVolume;
        applyVolume();
        radio.play().catch(() => {});
        signal.play().catch(() => {}).then(() => {
          if (id === transition) showMusicFace();
        });
      } else {
        radio.pause();
      }
      const start = performance.now();
      function mix(now) {
        if (id !== transition) return;
        const elapsed = (now - start) / 1000;
        const t = Math.min(1, Math.max(0, elapsed / (entering ? fadeIn : .16)));
        mediaNoise = staticVolume * Math.cos(t * Math.PI / 2);
        mediaSong = entering ? from + (volume - from) * Math.sin(t * Math.PI / 2)
          : from * (1 - t);
        applyVolume();
        if (t < 1) requestAnimationFrame(mix);
        else if (entering) radio.pause();
        else silence();
      }
      requestAnimationFrame(mix);
    }

    async function tune(entering) {
      cancelMix();
      if (!context) {
        context = window.playSiteSound?.unlock?.();
        if (!context) return tuneMedia(entering);
        // The scroll fade is independent of the static-to-song crossfade.
        output = context.createGain();
        output.connect(context.destination);
        applyVolume();
        song = channel(context, signal, 0, output).gain;
        noise = channel(context, radio, 0, output).gain;
      }

      const id = transition;
      const start = context.currentTime;
      if (entering) {
        radio.currentTime = 0;
        noise.linearRampToValueAtTime(staticVolume, start + .035);
        radio.play().catch(() => {});
        await signal.play().catch(() => {});
        if (transition !== id) return;
        const from = song.value;
        const at = context.currentTime;
        showMusicFace();
        song.setValueAtTime(from, at);
        noise.setValueAtTime(staticVolume, at);
        for (let i = 1; i <= 12; i++) {
          const angle = i * Math.PI / 24;
          const time = at + i * fadeIn / 12;
          song.linearRampToValueAtTime(from + (volume - from) * Math.sin(angle), time);
          noise.linearRampToValueAtTime(staticVolume * Math.cos(angle), time);
        }
        stopNoise = setTimeout(() => radio.pause(), fadeIn * 1000 + 40);
      } else {
        // The scanner supplies the static as the radio switches off.
        radio.pause();
        noise.setValueAtTime(0, start);
        song.linearRampToValueAtTime(0, start + .16);
        stopSong = setTimeout(() => {
          signal.pause();
          signal.currentTime = 0;
        }, 180);
      }
    }

    function syncSignal() {
      if (scene.classList.contains('powering-down')) {
        signal.preload = 'auto';
        radio.preload = 'auto';
        return;
      }
      const wasTuned = tuned;
      tuned = scene.dataset.face === 'signal';
      if (scene.dataset.face === 'arcade' || document.hidden || !visibility) {
        silence();
      } else if (wasTuned !== tuned) {
        tune(tuned);
      } else if (tuned && signal.paused) {
        if (song) song.value = volume;
        else {
          mediaSong = volume;
          applyVolume();
        }
        signal.play().catch(() => {});
      }
    }
    function endFlicker(event) {
      if (event.animationName !== 'motor-shutdown' || !event.target.matches('.motor-window')) return;
      if (!scene.classList.contains('powering-down')) return;
      scene.classList.remove('powering-down');
      syncSignal();
    }
    scene.addEventListener('animationend', endFlicker);
    scene.addEventListener('animationcancel', endFlicker);
    const changes = new MutationObserver(syncSignal);
    changes.observe(scene, { attributes: true, attributeFilter: ['data-face'] });
    window.playSiteSound?.followMusic(stage, level => {
      const wasVisible = visibility > 0;
      visibility = level;
      if (output || tuned) applyVolume();
      if (wasVisible !== (level > 0)) syncSignal();
    });
    window.addEventListener('pagehide', silence);
    window.addEventListener('pageshow', syncSignal);
    document.addEventListener('visibilitychange', syncSignal);
  }

  // Both arcs start on the electrode. The violet group mirrors these coordinates.
  const arcs = [...scene.querySelectorAll('.plasma')].map((group, index) => ({
    main: group.firstElementChild, forks: group.lastElementChild, next: 0, high: !!index
  }));
  if (arcs.length) {
    const hero = stage.closest('.studio-hero');
    const random = (min, max) => Math.round(min + Math.random() * (max - min));
    let timer;

    function discharge(arc, now) {
      // Alternate between the shoulder of the tube and its crown.
      if (now >= arc.next) {
        arc.high = !arc.high;
        arc.x = arc.high ? random(40, 69) : random(24, 35);
        arc.y = arc.high ? random(216, 242) : random(249, 278);
        arc.next = now + random(330, 630);
        arc.bend = random(-10, 9);
      }
      const points = [[74, 344]];
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        const x = 74 + (arc.x - 74) * t + arc.bend * Math.sin(Math.PI * t);
        points.push([Math.round(x + random(-4, 4)), Math.round(344 + (arc.y - 344) * t)]);
      }
      points.push([arc.x, arc.y]);
      arc.main.setAttribute('d', 'M' + points.join('L'));

      // Strike from actual bends so the finer threads stay attached.
      function fork(i, endX, endY) {
        const [x, y] = points[i];
        const midX = Math.round((x + endX) / 2);
        const midY = Math.round((y + endY) / 2);
        return 'M' + points[i] + 'L' + [midX, midY + 4] + ' ' + [midX + random(-5, 5), midY - 4] + ' ' + [endX, endY];
      }
      const side = arc.high ? fork(5, 24, 254) : fork(5, 65, 247);
      const spark = now > arc.next - 180 ? fork(3, 26, 286) : '';
      arc.forks.setAttribute('d', side + spark + fork(7, arc.high ? 33 : 52, Math.max(229, arc.y - 7)));
    }

    function syncCoil() {
      clearTimeout(timer);
      if (reducedMotionQuery.matches || document.hidden || hero.classList.contains('at-rest') ||
          stage.classList.contains('is-open')) return;
      const now = performance.now();
      for (const arc of arcs) discharge(arc, now);
      timer = setTimeout(syncCoil, 90);
    }
    const watcher = new MutationObserver(syncCoil);
    for (const element of [hero, stage]) watcher.observe(element, { attributeFilter: ['class'] });
    reducedMotionQuery.addEventListener('change', syncCoil);
    syncCoil();
  }

  // Speed up the existing stride and wheel together, keeping their positions.
  const xray = scene.querySelector('.robot-xray');
  let sprintFrame, sprintSpeed = 1;
  addIllustrationButton(scene, 'hamster-boost', 'Poke the hamster', () => {
    window.playSiteSound?.('turbo-wheel', 1 + (sprintSpeed - 1) * .06, 0, 'robot-effect');
    if (reducedMotionQuery.matches) return 'Turbo power!';
    cancelAnimationFrame(sprintFrame);
    const moving = xray.getAnimations({ subtree: true })
      .filter(animation => animation.effect.getTiming().iterations === Infinity);
    const start = performance.now();
    const from = sprintSpeed;
    const peak = Math.min(4, from + 1.75);
    function sprint(now) {
      const t = Math.max(0, now - start);
      const coast = Math.min(1, Math.max(0, (t - 1600) / 950));
      const active = scene.dataset.face === 'bashful' && !reducedMotionQuery.matches && coast < 1;
      const speed = t < 160 ? from + (peak - from) * t / 160 : 1 + (peak - 1) * (1 - coast) ** 2;
      if (sprintSpeed !== speed || !active) {
        sprintSpeed = active ? speed : 1;
        for (const animation of moving) animation.updatePlaybackRate(sprintSpeed);
      }
      if (active) sprintFrame = requestAnimationFrame(sprint);
    }
    sprintFrame = requestAnimationFrame(sprint);
    return 'Turbo power!';
  });

  // Keep the scanner and hamster within a single tap target on phones.
  const scanner = illustrationTarget(scene, 'scan-target', 'Scan Kiki');
  const hint = scanner.querySelector('.play-hint');
  const film = scene.querySelector('.kiki-film');
  const joints = scene.querySelectorAll('.mechanic-arm, .scanner-grip, .hamster-lean');
  const beam = scene.querySelector('.scan-beam');
  const sweep = beam.querySelector('.scan-sweep');
  let settling = [];
  function endScan() {
    for (const motion of settling) motion.cancel();
    settling = [];
    scene.classList.remove('scan-ending');
  }
  function setScan(on) {
    endScan();
    const fading = !on && scene.classList.contains('scanning') && !reducedMotionQuery.matches && typeof beam.animate === 'function';
    // Sample before dropping the sweep keyframes, even halfway through the first pass.
    if (fading) {
      const angles = Array.from(joints, joint => getComputedStyle(joint).rotate);
      const opacity = getComputedStyle(beam).opacity;
      const transform = getComputedStyle(sweep).transform;
      const ease = 'cubic-bezier(.32, 0, .2, 1)';
      joints.forEach((joint, index) => {
        settling.push(joint.animate([{ rotate: angles[index] }, { rotate: '0deg' }],
          { duration: 380, easing: ease }));
      });
      settling.push(
        beam.animate([{ opacity }, { opacity: 0 }], { duration: 165, easing: 'ease-in' }),
        sweep.animate([{ transform }, { transform: 'scale(.02)' }], { duration: 175, easing: ease })
      );
    }
    scene.classList.toggle('scan-ending', fading);
    scene.classList.toggle('scanning', on);
    hint.textContent = on ? 'Switch it off' : 'Scan Kiki';
    scanner.setAttribute('aria-label', on ? 'Three fish in Kiki’s belly. Switch off the X-ray' : 'Scan Kiki');
  }
  scanner.addEventListener('click', () => {
    if (scene.dataset.face !== 'scanner') return;
    hint.getAnimations().forEach(animation => animation.cancel());
    const on = !scene.classList.contains('scanning');
    window.playSiteSound?.(on ? 'xray-scan' : 'xray-off', 1, 0, 'robot-effect');
    setScan(on);
  });
  film.addEventListener('animationend', event => {
    if (event.animationName === 'motor-shutdown') endScan();
  });
  new MutationObserver(() => {
    if (scene.dataset.face === 'arcade') endScan();
    else if (scene.dataset.face !== 'scanner' && scene.classList.contains('scanning')) setScan(false);
  }).observe(scene, { attributes: true, attributeFilter: ['data-face'] });
  reducedMotionQuery.addEventListener('change', endScan);

  // Kiki’s Lab Dash lives inside the visor.
  const arcade = scene.querySelector('.visor-arcade');
  const hop = arcade.querySelector('.hop');
  const showDashInfo = monitorPanel(scene);
  const bestLabel = stage.closest('.studio-hero').querySelector('.dash-best');
  const close = arcade.querySelector('.leave-arcade');
  const status = arcade.querySelector('#hop-status');
  const music = document.getElementById('dash-music');
  const mute = arcade.querySelector('.dash-mute');
  const ctx = hop.querySelector('canvas').getContext('2d', { alpha: false });
  if (!ctx || !Element.prototype.animate) return;

  const antenna = illustrationTarget(scene, 'robot', 'Pull antenna');
  antenna.setAttribute('aria-label', 'Pull the red antenna');
  // The notebook points directly to the game, independent of Lolo's clue progress.
  let hintTimer;
  function hideAntennaHint() {
    clearTimeout(hintTimer);
    antenna.classList.remove('is-playing');
  }
  function showAntennaHint() {
    hideAntennaHint();
    if (!scene.matches(':target') || !arcade.hidden) return;
    antenna.classList.add('is-playing');
    hintTimer = setTimeout(hideAntennaHint, 3600);
  }
  window.addEventListener('hashchange', showAntennaHint);
  window.addEventListener('pageshow', showAntennaHint);
  const switches = scene.querySelectorAll('.play-target');
  const ground = 107;
  const runner = 32;
  const jumpTime = .78;
  const companionScore = 50;
  const turboScore = 100;
  const loloScore = 200, partyScore = 250;
  const stops = [150, loloScore, partyScore, 500, 1000];
  const milestones = [companionScore, 67, turboScore, ...stops];
  const cruiseSpeed = 180;
  const turboSpeed = 234;
  // Distance covered during the one-second acceleration at 100.
  const turboRampDistance = (cruiseSpeed + turboSpeed) / 2;
  const followGap = 28;
  const sixSevenDuration = .55;
  const trailColors = ['#ff5079', '#40ffc2', '#41aaff'];
  const rainbow = ['#ff5079', '#ff9832', '#ffe46c', '#40ffc2', '#41caff', '#bd91ff'];
  const trailLength = 28;
  const trailPath = [];
  let phase = 'closed';
  let face;
  let distance, jump, score, speed, hurdles, cleared, bonusTime;
  let charge, nextDrop, boltsDue, sixSeven, celebrated, landingTime;
  let hamsterStart, hamsterJump, followDelay, turboStart;
  let rooms, lineup, deck, lastObstacle, opening, sections, moves;
  const bestKey = 'kiki-lab-dash-best';
  let best = 0;
  function readBest() {
    try {
      const saved = Number(localStorage.getItem(bestKey));
      if (Number.isSafeInteger(saved) && saved > best) best = saved;
    } catch { /* A blocked store leaves the best score in memory. */ }
  }
  window.addEventListener('storage', event => {
    if (event.key === bestKey) readBest();
  });
  window.addEventListener('lab-restored', () => {
    readBest();
    if (phase !== 'closed') updateDashInfo();
  });
  let frame, lastTime;

  let pixelScale = 1;
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    if (pixelScale !== 1) {
      // Snap enlarged rocket pixels to the visor grid.
      const left = Math.round(x*pixelScale), top = Math.round(y*pixelScale);
      ctx.fillRect(left, top, Math.round((x+w)*pixelScale)-left, Math.round((y+h)*pixelScale)-top);
    } else ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  const label = pixelWriter(rect);

  const kitten = [
    '     o        o ', '     oo      oo ', '     opoososoop ', '     oooososooo ',
    '    ooooooooooo ', '    soobbbobbbob', '    ooobwbobwbob', '    sooobbbbbbo ',
    ' w  oowwwwbwwww ', ' o   owwwwwwww  ', ' s   cccccc     ', ' ooowwwwwww o   ',
    '   swccwwwwwo   ', '    wccwwww     ', '     s  o       '
  ];
  const fur = { o: '#ff9832', s: '#d55324', p: '#ffbdb4', b: '#181337', w: '#fffadb', c: '#49dffc' };
  // Keep the ears and glasses inside the visor.
  const astronaut = [
    '      gwwwwwwg   ',
    '    gwcoaaaaoag  ',
    '   gwgoooosooopg ',
    '   gwoooososooocg',
    '   gsooooooooooag',
    '   gooobbbobbbobg',
    '   gooobwbobwbobg',
    '   gsooobbbbbbocg',
    '    goowwwbwwwcg ',
    '     gwwwwwwwwg  ',
    '    dccccccccd   ',
    '   ugwwwgddgwww  ',
    '   cwgwgdyydggw  ',
    '   dwggggbbgwg   ',
    '     bwwb wwwb   '
  ];
  const suit = { ...fur, g: '#9aceff', a: '#236bc4', d: '#293b89', y: '#ffbb21', u: '#ff623e' };
  // Pan over as Lolo beams in, keeping every hitbox in course space.
  function formation() {
    if (score < loloScore) return 0;
    if (reducedMotionQuery.matches || eventScore !== loloScore) return 1;
    const t = Math.max(0, Math.min(1, age() / .6));
    return t * t * (3 - 2 * t);
  }
  function turboOffset() {
    if (score < turboScore) return 0;
    const t = reducedMotionQuery.matches ? 1 : Math.min(1, (distance - turboStart) / 108);
    return Math.round(18 * t * t * (3 - 2 * t) + 33 * formation());
  }
  // Sample by distance so the ribbons follow both jumps at any frame rate.
  function rememberTrail(height) {
    trailPath.push({ distance, cat: height, hamster: hamsterHeight() });
    while (trailPath.length > 1 && trailPath[1].distance <= distance - trailLength) trailPath.shift();
  }
  function trailSpark(x, y, phase) {
    const progress = phase % 1;
    const glow = Math.sin(progress * Math.PI) ** 2;
    x += 3 - 6 * progress;
    ctx.globalAlpha = glow;
    if (glow > .55) {
      rect(x - 2, y, 5, 1, '#fff2a3');
      rect(x, y - 3, 1, 7, '#fff2a3');
    }
    rect(x - 1, y - 1, 3, 3, '#fffdf2');
  }
  function turboTrail(x, y, runnerKey, length) {
    const travel = distance - turboStart;
    const width = reducedMotionQuery.matches ? length : Math.min(length, travel / 3);
    const follower = trailPath.at(-1)?.hamster ?? 0;
    const phase = travel / 176 + (runnerKey === 'cat' ? 0 : .25);
    let index = trailPath.length - 1;
    ctx.save();
    for (let i = 0; i < width; i += 2) {
      const at = distance - i;
      while (index > 0 && trailPath[index].distance > at) index--;
      const start = trailPath[index];
      const end = trailPath[index + 1];
      let height = end ? start[runnerKey] + (end[runnerKey] - start[runnerKey]) *
        (at - start.distance) / (end.distance - start.distance) : start?.[runnerKey] ?? 0;
      // Keep the end of Kiki's ribbon behind the hamster, even mid-jump.
      if (runnerKey === 'cat') height += (follower - 2 - height) * (i / length) ** 2;
      const top = y - height + Math.sin((travel - i) / 13) * i / 18;
      ctx.globalAlpha = Math.min(.9, (width - i) / 12);
      for (let band = 0; band < rainbow.length; band++) {
        if (i + (band % 3) * 2 < width) {
          rect(x - i - 2, top + band * 2, 2, 2, rainbow[band]);
        }
      }
      if (!reducedMotionQuery.matches && width === length) {
        if (i === 10) trailSpark(x - i, top - 2, phase);
        if (i === length - 10) trailSpark(x - i, top + 12, phase + .5);
      }
    }
    ctx.restore();
  }
  function tabby(height) {
    const stride = (!height || lift===1) && Math.floor(distance / 12) % 2;
    const baseline = ground - height;
    const top = baseline - 32 - stride;
    if (score >= turboScore) {
      turboTrail(runner + 10, ground - 18 - stride, 'cat', trailLength);
    } else if (height) {
      trailColors.forEach((color, i) => {
        const trail = (score >= companionScore ? 2 : 3) * (i + 1);
        rect(runner - 1 - trail, top + 18 + i * 4, trail, 2, color);
      });
    }
    ctx.save();
    if (powers.ghost) ctx.globalAlpha = .5;
    if (powers.fish) {
      const pivot = lift > .5 ? top : baseline;
      ctx.translate(runner + 16, pivot);
      ctx.scale(.625, .625);
      ctx.translate(-runner - 16, -pivot);
    }
    if(lift > 0 && !jump) {
      ctx.save();
      ctx.translate(runner+16,top+16);
      ctx.scale(1, lift > .5 ? -1 : 1);
      ctx.translate(-runner-16,-top-16);
    }
    sprite(kitten, runner, top, fur);
    rect(runner + (stride ? 11 : 7), baseline - 3, 6, 3, fur.w);
    rect(runner + (height || stride ? 18 : 21), baseline - 4, 6, 4, fur.w);
    if(lift > 0 && !jump)ctx.restore();
    ctx.restore();
  }

  const equipmentColors = {
    w: '#edfcff', g: '#94dfff', b: '#388aff', d: '#141344', a: '#37417c',
    t: '#38ffbf', h: '#bdffdd', s: '#0a977d', c: '#4afbff',
    y: '#ffbd38', l: '#fff29c', o: '#db6418',
    p: '#efbaff', v: '#b577ff', k: '#663bd2',
    f: '#ffb5b9', r: '#ff4768', u: '#be174c'
  };
  const flask = [
    '   wwww   ',
    '   wdag   ',
    '   wdag   ',
    '   wdag   ',
    '  wdddag  ',
    '  wdddag  ',
    ' whhhhhhg ',
    ' wwtttttg ',
    'whtttttttg',
    'gssssssssg',
    ' gggggggg '
  ];
  const bot = [
    '  wwwwww  ',
    ' wggggggg ',
    ' wddddddg ',
    'bgdcddcdgb',
    'bgdcddcdgb',
    ' gddddddg ',
    '  bbbbbb  '
  ];
  function sprite(rows, x, y, palette = equipmentColors) {
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j++) {
        const color = palette[row[j]];
        if (color) rect(x + j * 2, y + i * 2, 2, 2, color);
      }
    });
  }

  const hamster = [
    '  oo    oo ',
    ' oppo  oppo',
    ' opoooooopo',
    '  oooowooo ',
    ' ooobowwobo',
    ' ooobwwwobo',
    ' oopwwbwwpw',
    'wowwwwwwwww',
    ' soowwwwww ',
    '  sowwwww  '
  ];
  function hamsterHeight() {
    if (hamsterLift) return 42 * hamsterLift;
    return jumpHeight(hamsterJump) * .9;
  }
  function drawHamster(offset) {
    const travel = distance - hamsterStart;
    const cycle = travel % 1550;
    const slip = !rocket && !flipMode() && score >= 150 && !reducedMotionQuery.matches && cycle > 1040 && cycle < 1210 ?
      Math.sin(Math.PI*(cycle-1040)/170) ** 2 : 0;
    const enter = reducedMotionQuery.matches ? 1 : Math.min(1, travel / 82);
    const x = runner + 17 - Math.round(slip*4) - followGap - Math.round(Math.min(offset,18) / 2) - 11 - 34 * (1 - enter) ** 2;
    const height = Math.round(hamsterHeight());
    const stride = (!height || hamsterLift === 1) && Math.floor(travel / 9) % 2;
    const feet = ground - height - (score>=150?5:0);
    if (rocket > 0) {
      const u = rocket * rocket * (3 - 2 * rocket);
      ctx.save();
      ctx.translate(Math.round(x + 11 + 107 * u), Math.round(ground - 16 - 8*u - 33*Math.sin(Math.PI*u)));
      pixelScale = 1 + .5*u;
      for (let i=0;i<7;i++) {
        const length = Math.round((14+8*Math.sin(travel/14+i))*u);
        rect(-14-length,i*2-6,length,2,i===3?'#fffac5':sparks[i%3]);
      }
      wheel(0,16,stride);
      sprite(hamster,-11,-11,fur);
      rect(-6+stride*3,8,5,3,fur.p);
      rect(3-stride*3,8,5,3,fur.p);
      pixelScale = 1;
      ctx.restore();
      return;
    }
    if(score>=150) {
      const forming=eventScore===150&&!reducedMotionQuery.matches?Math.min(1,age()*2.6):1;
      ctx.save();
      ctx.translate(Math.round((1-forming)*-28),0);
      if (hamsterLift > .5) {
        ctx.translate(0, 2*(feet-11));
        ctx.scale(1,-1);
      }
      wheel(x+11,feet+5,Math.floor(travel/9)%2);
      ctx.restore();
    }
    if(slip>.3 && score < loloScore) {
      rect(x+9,feet-34,3,5,'#ffcb4e');rect(x+9,feet-27,3,2,'#ffcb4e');
    }
    if (score >= turboScore) turboTrail(x + 5, ground - 16 - stride, 'hamster', 20);
    if (hamsterLift > .5) {
      ctx.save();
      ctx.translate(0, 2*(feet-11));
      ctx.scale(1,-1);
    }
    sprite(hamster, x, feet - hamster.length * 2 - 2 - stride, fur);
    rect(x + (stride ? 7 : 4), feet - 3, 4, 3, fur.p);
    rect(x + (stride ? 13 : 16), feet - 3, 4, 3, fur.p);
    if (hamsterLift > .5) ctx.restore();
    if (!reducedMotionQuery.matches && travel >= 60 && travel < 215) {
      const y = feet - 36 - (travel - 60) / 17;
      rect(x + 5, y, 4, 4, '#ff7898');
      rect(x + 11, y, 4, 4, '#ff7898');
      rect(x + 5, y + 2, 10, 4, '#ff547e');
      rect(x + 7, y + 6, 6, 2, '#ff547e');
      rect(x + 9, y + 8, 2, 2, '#ff547e');
    }
  }

  function drawFlask(x, y, beat) {
    sprite(flask, x, y);
    rect(x + 6, ground - 5 - beat % 5, 2, 2, '#fff');
    rect(x + 12, ground - 5 - (beat + 2) % 4, 2, 2, '#bdffdd');
    rect(x + 7, y - 4 - beat % 7, 2, 2, '#38ffbf');
    rect(x + 11, y - 4 - (beat + 3) % 7, 2, 2, '#bdffdd');
  }

  function drawSpring(x, y, beat) {
    // Compress the upper coil without lifting the base off the workbench.
    const flex = [0, 1, 2, 1, 0, -1][beat % 6];
    for (let i = 0; i < 2; i++) {
      const top = y + 4 + i * 6 + (i ? 0 : flex);
      rect(x + 4, top, 12, 2, '#677ad7');
      rect(x + 11, top + 1, 5, 2, '#a0ceff');
      rect(x + 7, top + 2, 6, 2, '#edfcff');
      rect(x + 3, top + 4, 6, 2, '#edfcff');
    }
    for (const cap of [y + flex, ground - 4]) {
      rect(x, cap, 20, 2, '#ff6c93');
      rect(x + 2, cap + 2, 16, 2, '#cd285f');
      rect(x + 3, cap, 5, 2, '#ffdbd9');
    }
  }

  function drawBot(x, y, beat) {
    // The key turns edge-on and the wheels alternate as the bot rolls.
    const spread = [4, 2, 0, 2][beat % 4];
    rect(x + 9, y + 2, 2, 5, '#ff9e29');
    rect(x + 10 - spread, y + 2, spread * 2, 2, '#ffbe39');
    for (const offset of [-spread, spread]) {
      rect(x + 8 + offset, y, 4, 4, '#ffbe39');
      rect(x + 9 + offset, y + 1, 2, 2, '#542e49');
    }
    sprite(bot, x, y + 6);
    rect(x + 4, ground - 2, 5, 2, beat % 2 ? '#ffb444' : '#fff4b3');
    rect(x + 11, ground - 2, 5, 2, beat % 2 ? '#fff4b3' : '#ffb444');
  }

  const gear = [
    '  yyyy  ',
    ' yyllly ',
    'yyooooly',
    'ylo  oly',
    'ylo  oly',
    'ylooooyy',
    ' yyylly ',
    '  oooo  '
  ];
  const crystals = [
    '    w     ',
    '   wpv    ',
    '   wpv    ',
    '   wpvk  p',
    'p  wpvk pv',
    'wp pvvkpvk',
    'wpvpvvkpvk',
    ' pvppvkvk ',
    ' pvvpvvvk ',
    '  kkvvkk  '
  ];
  const magnet = [
    'www    www',
    'ggg    ggg',
    'frr    frr',
    'fru    fru',
    'fru    fru',
    'fru    fru',
    ' fru  fru ',
    ' frrrrrru ',
    '  ruuuuu  '
  ];
  function drawGear(x, y) {
    // Round each tooth to a screen pixel to keep the turning cog crisp.
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 - distance / 24;
      rect(x + 8 + Math.cos(angle) * 8, y + 8 + Math.sin(angle) * 8, 4, 4, '#ffb835');
    }
    sprite(gear, x + 2, y + 2);
  }

  function drawCrystals(x, y, beat) {
    sprite(crystals, x, y);
    const glint = beat % 10;
    if (glint < 4) {
      rect(x + 7, y + 2 + glint, 5, 1, '#fff');
      rect(x + 9, y + glint, 1, 5, '#fff');
    }
  }

  function drawMagnet(x, y, beat) {
    sprite(magnet, x, y);
    if (beat % 6 < 4) {
      const lift = beat % 3;
      rect(x + 4, y - 2, 4, 2, '#4afbff');
      rect(x + 7, y - 4 - lift, 2, 4 + lift, '#4afbff');
      rect(x + 9, y - 4 - lift, 3, 2, '#edfcff');
      rect(x + 11, y - 2 - lift, 2, 2 + lift, '#4afbff');
      rect(x + 12, y - 2, 4, 2, '#4afbff');
    }
  }

  function drawCell(x, y, beat) {
    rect(x + 3, y + 4, 14, 20, '#6840bf');
    rect(x + 5, y + 4, 2, 20, '#efbaff');
    rect(x + 13, y + 4, 2, 20, '#b577ff');
    for (let i = 0; i < 3; i++) {
      const level = y + 19 - i * 6;
      rect(x + 7, level, 6, 3, beat % 4 >= i ? '#fff29c' : '#472095');
    }
    for (const top of [y, y + 24]) {
      rect(x, top, 20, 4, '#388aff');
      rect(x + 2, top, 14, 2, '#94dfff');
      rect(x + 3, top, 4, 2, '#edfcff');
    }
  }

  // Three small escaped specimens squash and stretch in a wave.
  function drawSlimes(x, y, beat) {
    for (let i = 0; i < 3; i++) {
      const left = x + 2 + i * 18;
      const top = y + [0, 1, 3, 1][(beat + i) % 4];
      rect(left + 3, top, 10, 3, '#ffbed9');
      rect(left + 1, top + 2, 14, ground - top - 3, '#fc559f');
      rect(left, ground - 3, 16, 3, '#bb3577');
      rect(left + 1, ground - 4, 14, 2, '#fc559f');
      rect(left + 3, top + 4, 2, 4, '#321441');
      rect(left + 8, top + 4, 2, 4, '#321441');
      rect(left + 10, top + 2, 3, 2, '#ffe5f1');
    }
  }

  // Decorative fizz and arcs don't count as collisions.
  const obstacles = [
    { draw: drawFlask, height: 22 },
    { draw: drawGear, height: 20 },
    { draw: drawSpring, height: 20 },
    { draw: drawCrystals, height: 20 },
    { draw: drawBot, height: 22 },
    { draw: drawMagnet, height: 18 },
    { draw: drawCell, height: 28 }
  ];

  const pickupColors = {
    P: '#e29dff', V: '#b25bff', I: '#7b40e8', w: '#fffce7', p: '#ffd3ef',
    n: '#1c1747', l: '#cfacff', v: '#9862fc', h: '#c0fffe', c: '#58dfff',
    t: '#52ffdf', b: '#4581ff', s: '#137eae', Q: '#ffc698', U: '#ffab54',
    O: '#ff8833', T: '#ff701e', Z: '#e4581b', m: '#ff75c8', 9: '#ffffff',
    5: '#bcff98', 6: '#62fa76', 7: '#0ac35f', 8: '#047955', r: '#fa4856',
    a: '#fff596', o: '#ff9024', y: '#ffcf31', e: '#c5ff71', 1: '#ff8dd8',
    2: '#ffd1ef', 3: '#ff458f', 4: '#d7236d', A: '#ff9184', R: '#ff5a6c',
    F: '#de2862'
  };
  const pickups = {
    fish: {
      name: 'Tiny Fish', color: '#b676ff', description: 'Shrink for 6 seconds and slip past tight spots.',
      art: [
        '     PPV      ', '    PVVVI     ', '  wPPpPPVV  P ',
        ' pPPpwpVVVIPV ', 'pPnVVwPVVVPVV ', 'PVVVVwPVVVIVI ',
        ' VVVPwpVIIIVI ', '  IVVPIII   I ', '     II       '
      ]
    },
    warp: {
      name: 'Time Warp', color: '#be97ff', description: 'Slow obstacles for 5 seconds while Kiki keeps her speed.',
      art: [
        'wwllllllllw', ' vvvvvvvvv ', ' wh     hc ',
        ' cctttttcb ', '  cctttcb  ', '   cctcb   ',
        '    ctb    ', '   cctcb   ', '  cc t cb  ',
        ' cc ttt cb ', ' ctttttttb ', ' wllllllll ',
        'vvvvvvvvvvv'
      ]
    },
    double: {
      name: 'Double Up', color: '#48fbe9', description: 'Double the points for your next 5 obstacles.',
      art: [
        '        hhhh ', '       httttt', '       tt  tt',
        'h   h      tt', ' t t      tt ', '  t      tt  ',
        ' t t    tt   ', 't   t  tttttt', '       ssssss'
      ]
    },
    paw: {
      name: 'Paw Print', color: '#ff7622', description: 'Collect 5 bonus coins instantly.',
      announcement: 'Paw Print +5 coins',
      art: [
        '   ww   QQ   ', '  QUOO QUOO  ', '  UOOT OOTT  ',
        'QQ TT   ZZ QU', 'OOO  QQQ  UOO', 'OTT QUOOO OTT',
        ' Z QUOOOOO Z ', '  QUOOOOOOO  ', '  UOOOOOOOT  ',
        '  OTTTTTTTZ  ', '   ZZ   ZZ   '
      ]
    },
    ghost: {
      name: 'Ghost Mode', color: '#8aabff', description: 'Pass through obstacles for 4 seconds.',
      art: [
        '    wwww    ', '  wwhhhhc   ', ' whhhhhhhc  ',
        ' whhhnhhnc  ', ' whhhnhhnc  ', ' whhhhhhhc  ',
        ' whhmhhhhmc ', ' chhhhhhhc  ', ' chhhhhhhcc ',
        'chhccchchhcb', 'ccb bcb bccb', 'b    b    b '
      ]
    },
    mystery: {
      name: 'Mystery Box', color: '#4cff6a', description: 'Get a surprise power-up.',
      art: [
        '  955555555  ', ' 96666666665 ', '5677999997768',
        '5679977799768', '5677777799768', '5677777997768',
        '5677779977768', '5677777777768', '5677779977768',
        '5677779977768', ' 67777777778 ', '  888888888  '
      ]
    },
    star: {
      name: 'Rainbow Star', color: '#ff84b3', description: 'Take unlimited hits for 4 seconds.',
      announcement: 'Rainbow Star Dash!',
      art: [
        '      w      ', '     wmp     ', '     mmm     ',
        '    wrrrr    ', 'wwaaooooooooo', ' wayyyyyyyyy ',
        '  weeeeeeee  ', '   ttttttt   ', '  hcccccccb  ',
        '  cbbb bbbb  ', '  vvl   vvv  ', '  l       v  '
      ]
    },
    heart: {
      name: 'Nine Lives', color: '#ff54a4', description: 'Block one hit without losing your shield.',
      art: [
        ' 1         1 ', ' 12       21 ', ' 122     221 ',
        ' 12211 11221 ', ' 12ww1112131 ', '12ww133133131',
        '12w1333333334', ' 11333333334 ', '  133333334  ',
        '   3333334   ', '    33334    ', '     334     ',
        '      4      '
      ]
    },
    feather: {
      name: 'Feather', color: '#ff6472', description: 'Tap again in midair to double jump for 8 seconds.',
      art: [
        '        wwQQQ', '      wQQQAAR', '     wQAAAaRR',
        '    QAAARaRR ', '   QAAARaR   ', '   AA RaRRRF ',
        '  QAARaRRRF  ', '  ARRaRR     ', '  RRaRRRF    ',
        '  RaRRF      ', '  aFF        ', ' ay          ',
        'y            '
      ]
    },
    crown: {
      name: 'Royal Crown', color: '#ffca22', description: 'Turn the next 3 obstacles into bonus coins.',
      art: [
        '      w      ', '     way     ', 'w    ayo    a',
        'ay  aayyo  ay', 'ayyayyyyyoayo', 'ayyaayyyyyyyo',
        ' ayyayyyaayo ', ' ayyyrmryyyo ', ' ayyyraryyyo ',
        ' ooooooooooo ', ' waayyyyyyyo ', '  ooooooooo  '
      ]
    }
  };
  const pickupKeys = Object.keys(pickups);
  const durations = { fish: 6, warp: 5, ghost: 4, star: 4, feather: 8 };
  const powerGuide = document.getElementById('dash-powers');
  const viewPowers = stage.closest('.studio-hero').querySelector('.dash-view');
  let powers, pickupDeck, lastPickup, notice, secondJump;

  // Share a single pixel-perfect rendering between the track and the guide.
  function pickupImage(power) {
    if (power.image) return power.image;
    const image = document.createElement('canvas');
    image.width = image.height = 46;
    image.setAttribute('aria-hidden', 'true');
    const pen = image.getContext('2d');
    const glow = pen.createRadialGradient(23, 23, 3, 23, 23, 23);
    glow.addColorStop(0, power.color + 'aa');
    glow.addColorStop(.6, power.color + '44');
    glow.addColorStop(1, power.color + '00');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 46, 46);
    const rows = power.art;
    const colors = power.palette ?? pickupColors;
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j++) {
        if (row[j] === ' ') continue;
        pen.fillStyle = colors[row[j]];
        pen.fillRect(23 - rows[0].length + j * 2, 23 - rows.length + i * 2, 2, 2);
      }
    });
    power.image = image;
    return image;
  }

  viewPowers.addEventListener('click', () => {
    pause();
    const list = powerGuide.querySelector('ul');
    if (!list.childElementCount) {
      // Bolts charge the shield separately from the randomized power-up deck.
      const chargeBolt = {
        name: 'Bolt', description: 'Collect three bolts to earn a shield.',
        art: bolt, palette: equipmentColors, color: '#ffcf32'
      };
      for (const power of [chargeBolt, ...Object.values(pickups)]) {
        const row = document.createElement('li');
        const copy = document.createElement('span');
        const title = document.createElement('strong');
        title.textContent = power.name;
        copy.append(title, power.description);
        row.append(pickupImage(power), copy);
        list.append(row);
      }
    }
    powerGuide.showModal();
    list.scrollTop = 0;
  });
  powerGuide.addEventListener('click', event => {
    if (event.target !== powerGuide) return;
    const box = powerGuide.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) powerGuide.close();
  });
  powerGuide.addEventListener('close', () => {
    if (phase !== 'closed') viewPowers.focus({ preventScroll: true });
  });

  function available(key) {
    return !powers[key] && (key !== 'feather' || score < 490);
  }
  function dropInterval() {
    return charge === 3 ? 6 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 2);
  }
  function nextPickup() {
    // The sequence advances on appearance, even when the player misses a bolt.
    if (charge < 3 && boltsDue) {
      boltsDue--;
      return 'bolt';
    }
    boltsDue = 2;
    // Deal each design once before reshuffling. Don't offer a second stored hit.
    pickupDeck = pickupDeck.filter(available);
    if (!pickupDeck.length) pickupDeck = shuffle(pickupKeys.filter(available), lastPickup);
    lastPickup = pickupDeck.shift();
    return lastPickup;
  }
  function drawPickup(key, x, baseline) {
    if (key === 'bolt') return drawBolt(x, baseline);
    const pulse = Math.sin(distance / 17);
    const y = baseline + Math.round(pulse * 2);
    const power = pickups[key];
    ctx.drawImage(pickupImage(power), Math.round(x) - 23, y - 23);
    for (const side of [-1, 1]) {
      const size = 2 + Math.round(side * pulse);
      rect(x + side * 17 - size, y - side * 6, size * 2 + 1, 1, power.color);
      rect(x + side * 17, y - side * 6 - size, 1, size * 2 + 1, '#fffce7');
    }
  }
  const noticeDuration = 1.25;
  function announce(key, message, mystery = false) {
    notice = { key, message, mystery, time: noticeDuration, visibility: 1 };
    status.textContent = message;
  }
  function collect(item) {
    let key = item.pickup;
    item.pickup = null;
    if (key === 'bolt') {
      charge = Math.min(3, charge + 1);
      bonusTime = .48;
      status.textContent = addScore(2);
      if (charge === 3) announce('bolt', 'Shield ready!');
      window.playSiteSound?.('dash-point', 1.5);
      return;
    }
    const mystery = key === 'mystery';
    if (mystery) {
      const choices = pickupKeys.filter(k => k !== 'mystery' && available(k));
      key = choices[Math.floor(Math.random() * choices.length)];
    }
    if (key === 'paw') addScore(5);
    else if (key === 'double') powers.double = 5;
    else if (key === 'crown') powers.crown = 3;
    else if (key === 'heart') powers.heart = 1;
    else powers[key] = durations[key];
    const power = pickups[key];
    announce(key, power.announcement ?? power.name + '!', mystery);
    updateDashInfo();
    status.textContent = (mystery ? 'Mystery Box! ' : '') + power.name + '. ' + power.description;
    melody(key === 'paw' ? [784, 1175] : [659, 988, 1319]);
  }
  function absorbHit(item) {
    if (powers.ghost) {
      item.phased = true;
      return true;
    }
    if (!powers.star) {
      if (powers.heart) {
        powers.heart = 0;
        announce('heart', 'Hit saved!');
      } else if (charge === 3) {
        charge = 0;
        announce('bolt', 'Shield used!');
      } else return false;
    }
    item.broken = true;
    window.playSiteSound?.('dash-point', powers.star ? 1.25 : .65);
    return true;
  }
  function turnToCoin(item) {
    if (!powers.crown || item.coin || item.broken) return;
    powers.crown--;
    item.coin = true;
  }
  const coin = [
    '  lll  ', ' wlyly ', 'llyoyyo', 'lyooyyo', 'lyyoyyo',
    'lyyoyyo', 'lyoooyo', ' yylyo ', '  ooo  '
  ];
  function drawCoin(x, y) {
    sprite(coin, x - 7, y - 9);
    const shine = Math.round(Math.sin(distance / 32) * 5);
    rect(x + shine, y - 5, 1, 10, '#fffad99c');
  }
  function takeCoin(item) {
    item.taken = true;
    addScore(1);
    announce('crown', 'Coin +1');
    window.playSiteSound?.('dash-point', 1.7);
  }
  function advancePowers(dt) {
    if (notice) {
      notice.time -= dt;
      if (notice.time <= 0) notice = null;
    }
    for (const key in durations) {
      if (powers[key]) powers[key] = Math.max(0, powers[key] - dt);
    }
  }
  function revealMystery(power) {
    const text = power.name.toUpperCase();
    const half = 22 + text.length * 6 - (text.includes(' ') ? 2 : 0);
    const elapsed = noticeDuration - notice.time;
    const enter = Math.min(1, elapsed / .12);
    // Clear the view as the next hazard approaches, without pausing the run.
    const next = flight ? flight.objects.find(item => item.x > pilotX + 22) :
      hurdles.find(item => !item.broken && item.x > runner + 27);
    const ahead = next ? next.x + (flight ? 0 : turboOffset()) : Infinity;
    const visibility = Math.max(0, Math.min(notice.visibility, (ahead - 139) / 48, notice.time / .25));
    notice.visibility = visibility;
    if (!visibility) return;
    ctx.save();
    ctx.translate(120, 64 + Math.round(7 * (1 - enter) ** 2 - 5 * (1 - visibility)));
    ctx.globalAlpha = enter * visibility;
    rect(-half + 3, -17, half * 2 - 6, 34, power.color);
    rect(-half, -14, half * 2, 28, power.color);
    rect(-half + 4, -16, half * 2 - 8, 32, '#111435');
    rect(-half + 1, -13, half * 2 - 2, 26, '#111435');
    ctx.drawImage(pickupImage(power), -half - 5, -23);
    label(text, -half + 36, -7, 2, '#fff9e7');
    for (const side of [-1, 1]) {
      const x = side * (half + 3 + 5 * enter);
      const y = -side * 11;
      rect(x - 3, y, 7, 1, power.color);
      rect(x, y - 3, 1, 7, '#fffce7');
    }
    ctx.restore();
  }
  function drawPowers() {
    if (notice?.mystery) revealMystery(pickups[notice.key]);
    if (notice && (!notice.mystery || notice.key === 'star' || notice.key === 'paw')) {
      const text = notice.message.toUpperCase();
      const x = 120 - text.length * 3;
      rect(x - 5, 114, 250 - 2 * x, 14, '#101333');
      label(text, x, 117, 1, pickups[notice.key]?.color || '#6dffde');
      return;
    }
    const active = pickupKeys.filter(key => powers[key]);
    if (!active.length) return;
    const start = 120 - active.length * 18;
    rect(start, 114, active.length * 36, 16, '#111333');
    active.forEach((key, i) => {
      const x = start + i * 36;
      const power = pickups[key];
      ctx.drawImage(pickupImage(power), x, 111, 22, 22);
      if (key !== 'heart') label(String(Math.ceil(powers[key])), x + 22, 118, 1, '#fff9eb');
      if (durations[key]) rect(x + 4, 129, Math.ceil(26 * powers[key] / durations[key]), 1, power.color);
    });
  }

  function drawShield(x, y) {
    if (charge !== 3 && !powers.star && !powers.heart) return;
    const radius = powers.fish ? 16 : 23;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = '#53ffd91f';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = powers.heart ? '#ff79c9' : '#6dffde';
    if (!powers.star) ctx.stroke();
    else rainbow.forEach((color, i) => {
      const angle = distance / 38 + i * Math.PI / 3;
      ctx.beginPath();
      ctx.arc(x, y, radius, angle, angle + Math.PI / 3 + .04);
      ctx.strokeStyle = color;
      ctx.stroke();
    });
  }

  const bolt = [
    '   llw', '  lly ', ' lly  ', ' lyyyy',
    'yylyy ', '  yo  ', ' yo   ', ' o    '
  ];
  const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 18);
  halo.addColorStop(0, '#ffcf3299');
  halo.addColorStop(.58, '#ffb21a55');
  halo.addColorStop(1, '#ff9f1500');
  function drawBolt(x, baseline = 37) {
    const pulse = Math.sin(distance / 17);
    const y = baseline + Math.round(pulse * 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + pulse * .09, 1 + pulse * .09);
    rect(-18, -18, 36, 36, halo);
    ctx.restore();
    sprite(bolt, x - 6, y - 8);
    for (const side of [-1, 1]) {
      const size = 1 + Math.round(1 + side * pulse);
      rect(x + side * 10 - size, y + side * 4, 2 * size + 1, 1, '#fff29c');
      rect(x + side * 10, y + side * 4 - size, 1, 2 * size + 1, '#fffde8');
    }
  }

  function drawClaw(x, y, beat) {
    const reach = [0, 1, 2, 1][beat % 4];
    rect(x + 7, 29, 6, y - 29, '#6275ab');
    rect(x + 9, 29, 2, y - 29, '#c5eaff');
    rect(x + 2, 27, 16, 4, '#5362aa');
    rect(x, y, 20, 9, '#ec7730');
    rect(x, y, 20, 3, '#ffe393');
    for (let i = 0; i < 3; i++) rect(x + 2 + i * 6, y + 4, 4, 3, '#55265e');
    for (const side of [-1, 1]) {
      const arm = x + 8 + side * (10 + reach);
      rect(x + 8 + side * 8, y + 9, 4, 4, '#94dfff');
      rect(arm, y + 11, 4, 7, '#388aff');
      rect(arm + side * 2, y + 11, 2, 6, '#edfcff');
      rect(arm + side * -3, y + 17, 5, 3, '#94dfff');
    }
  }

  function drawDrone(x, base, beat) {
    const y = base + beat % 3;
    const blade = beat % 2 ? 13 : 8;
    rect(x + 8, y - 5, 3, 6, '#b4c7ff');
    rect(x + 9 - blade, y - 6, blade * 2, 2, '#ffb3d0');
    sprite(bot, x, y);
    rect(x + 5, y + 6, 10, 3, '#ff346a');
    rect(x + 7, y + 6, 4, 2, '#fff5db');
    for (const offset of [2, 14]) {
      rect(x + offset, y + 12, 4, 4, '#ff5376');
      rect(x + offset + 1, y + 16, 2, beat % 2 ? 4 : 2, '#ffb444');
    }
  }

  // Rotate through banks of computers, bubbling tanks and power coils.
  function scenery() {
    const scroll = distance * .38;
    for (let i = 0; i < 8; i++) {
      const n = Math.floor(scroll / 40) + i;
      const x = i * 40 - scroll % 40 - 36;
      const room = rooms[Math.floor(n / 10) % rooms.length];
      const y = ground - 10 - (n * 13 % 22);
      if (room === 0) {
        for (const offset of [0, 19]) {
          const top = y - offset / 2;
          rect(x + offset, top, 17, ground - top, '#191c52');
          rect(x + offset + 3, top + 3, 11, 3, '#393880');
          rect(x + offset + 3, top + 9, 4, 2, '#545294');
        }
      } else if (room === 1) {
        rect(x + 5, 54, 26, 53, '#12305a');
        rect(x + 8, y - 5, 20, ground - y + 5, '#125367');
        rect(x + 2, 49, 32, 6, '#385482');
        rect(x + 2, 101, 32, 6, '#385482');
        for (let j = 0; j < 3; j++) {
          rect(x + 11 + j * 5, 98 - (j * 12 + scroll * .4) % 38, 3, 3, '#369695');
        }
      } else {
        rect(x + 13, y - 8, 10, ground - y + 8, '#362456');
        for (let j = 0; j < 4; j++) rect(x + 6, y - 12 + j * 6, 24, 3, '#763c79');
        rect(x + 10, y - 18, 16, 6, '#ac609c');
      }
    }
  }

  const sky = ctx.createLinearGradient(0, 0, 0, 132);
  sky.addColorStop(0, '#11112a');
  sky.addColorStop(.5, '#161748');
  sky.addColorStop(.82, '#32307b');
  sky.addColorStop(1, '#0f112c');
  const extras = [
    ['Rocket Rush', 'Hamster races ahead and smashes through three obstacles. The wheel recharges as you run.', [523,659,784,1047]],
    ['Lolo Incoming', 'Lolo beams in and zaps an obstacle every few jumps. Watch for her pink beam.', [659,988,1319,1175,1319]],
    ['Party Mode', 'The disco ball drops! Each obstacle you clear sets off a burst of confetti.', [523,659,784,988,1047]],
    ['Gravity Flip', 'Tap to run on the ceiling. Tap again to drop to the floor. Hamster and Lolo follow Kiki!', [392,587,784,988,1175]],
    ['Lab Legend', 'Fly through space with Hamster and Lolo. Tap to rise, then tap again to dive past asteroids and satellites.', [523,659,784,1047,988,1319,1568]]
  ];
  let eventAt = -10000, eventScore = 0, nextZap = 0, zap = null;
  let rushLeft = 0, nextRush = Infinity, rocket = 0, impact = null;
  let inverted = false, lift = 0, hamsterLift = 0, loloLift = 0, pulseAt = -200;
  const flipMode = () => score >= 500 && score < 1000;
  const age = () => (distance - eventAt) / turboSpeed;
  function melody(notes) {
    if (document.hidden || !inView) return;
    const audio = window.playSiteSound?.unlock();
    if (!audio) return;
    notes.forEach((hz,i)=>{
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + .085*i;
      osc.type = i%2 ? 'triangle' : 'sine';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(.074, at+.009);
      gain.gain.exponentialRampToValueAtTime(.0001, at+.24);
      osc.connect(gain).connect(audio.destination);
      osc.start(at); osc.stop(at+.25);
    });
  }
  function unlockLevel(n) {
    eventAt = distance;
    eventScore = n;
    const info = extras[stops.indexOf(n)];
    melody(info[2]);
    if (n === 150 && !reducedMotionQuery.matches) rushLeft = 3;
    if (n === loloScore) nextZap = cleared + 1;
    if (n === 500) {
      // Give the player a clear stretch before the first switch.
      rushLeft = 0;
      powers.feather = 0;
      nextZap = cleared + 4;
      hop.setAttribute('aria-label', 'Flip gravity');
    }
    if (n === 1000) {
      inverted = false;
      startFlight();
      hop.setAttribute('aria-label', flightAction());
    }
  }
  function crown(x,y) {
    sprite(['y  y  y','lylylyl','yylrlyy',' oyyyy '],x,y);
  }
  function line(x,y,u,v,color,size=1) {
    const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)));
    for(let i=0;i<=n;i++)rect(x+(u-x)*i/(n||1),y+(v-y)*i/(n||1),size,size,color);
  }
  function ring(x,y,r,color,thickness=1) {
    for(let i=0;i<80;i++) rect(x+r*Math.cos(i*Math.PI/40),y+r*Math.sin(i*Math.PI/40),thickness,thickness,color);
  }
  const sparks = ['#ff6d32','#ffbf35','#fff9a9'];
  function wheel(x,bottom,beat) {
    const y=bottom-16;
    const t=distance/19;
    for(let i=0;i<9;i++) {
      const d=(i*7+distance*.42)%24;
      rect(x-13-d,y+Math.sin(i*7)*d*.33+3, i%3+1,2,sparks[i%3]);
    }
    for(let i=0;i<4;i++){
      const a=t+i*Math.PI/2;
      line(x,y,x+14*Math.cos(a),y+14*Math.sin(a),'#8b5328',2);
    }
    ring(x,y,15,'#ff801d',2);
    ring(x,y,14,'#ffd95a');
    for(let i=0;i<6;i++) {
      const a=t+i*Math.PI/3;
      rect(x+14*Math.cos(a)-1,y+14*Math.sin(a)-1,3,3,'#fff8c7');
    }
    rect(x-20,y+2,10,6,'#da4835');
    rect(x-19,y+2,8,2,'#ffe29f');
    rect(x-22-beat*3,y+3,5+beat*3,3,'#ffda59');
  }
  // Lolo is the whole monitor. The whiskers and vents use single pixels.
  const monitorShell = [
    '  cc          cc  ',
    ' cbgb        bgbc ',
    ' cbygb  gy  bgybc ',
    'cboyygbbggbbgyyobc',
    ' cggggggggggggggc ',
    'cgbybbbbbbbbbbybgc',
    'cbbddddddddddddbbc',
    'cbbddddddddddddbbc',
    'cbbddddddddddddbbc',
    'cbbddddddddddddbbc',
    'cbbddddddddddddbbc',
    'cbbddddddddddddbbc',
    'cbggggggggggggggbc',
    ' baaaaaaaaaayryab ',
    ' caaaaaaaaaayryac ',
    '  aaaaaaaaaaaaaa  ',
    '  abb        bba  '
  ];
  const enamel = {
    c:'#32eaff', b:'#1056df', g:'#35a0ff', a:'#152f75', d:'#040d29',
    y:'#ffb22a', o:'#ff712b', r:'#ff493a'
  };
  function monitorSprite(x,y,firing,flip) {
    ctx.save();
    ctx.translate(x,y);
    pixelScale = .8;
    if (flip) {
      ctx.translate(0,27);
      ctx.scale(1,-1);
    }
    // A bent cable with a gold collar curls up beside her switch.
    const tip = reducedMotionQuery.matches ? 0 : Math.round(1.5 * Math.sin(distance/43));
    rect(34,25,8,3,enamel.b);
    rect(39,22,5,4,enamel.a);
    rect(41,18+tip,3,6-tip,enamel.g);
    rect(38,17+tip,5,3,enamel.b);
    rect(37,18+tip,3,3,enamel.g);
    rect(41,21,3,2,enamel.y);
    rect(35,25,2,3,enamel.y);
    sprite(monitorShell,0,0,enamel);
    rect(16,5,4,3,'#fc8426');
    rect(17,5,2,2,'#fff784');
    rect(5,8,26,1,'#82f6ff');
    rect(5,11,26,12,enamel.d);
    for (const px of [11,14,17,20]) rect(px,27,1,3,'#ffae3e');
    rect(25,25,5,7,enamel.y);
    rect(24,26,7,5,enamel.y);
    rect(25,26,5,5,firing?'#ffc9ea':'#fd3525');
    rect(26,26,2,1,'#fffbdc');
    const blink = !reducedMotionQuery.matches && Math.floor(distance/22)%31===0;
    for (const eye of [9,23]) {
      rect(eye,blink?17:13,4,blink?1:5,'#68fff6');
      if (!blink) rect(eye,13,2,1,'#dfffff');
      rect(eye,19,4,2,'#ff849e');
    }
    for (const side of [6,28]) {
      rect(side,19,2,1,'#95eaff');
      rect(side,21,2,1,'#95eaff');
    }
    for(const px of [14,17,20])rect(px,19,2,2,'#68fff6');
    rect(15,21,2,1,'#68fff6');
    rect(19,21,2,1,'#68fff6');
    pixelScale = 1;
    ctx.restore();
  }
  function lolo() {
    const t=age();
    const following = flipMode();
    const bob = reducedMotionQuery.matches ? 0 : Math.round(2 * Math.sin(distance / 65));
    let y = 53 + bob;
    const beaming=eventScore===loloScore && t<1 && !reducedMotionQuery.matches;
    if(beaming){
      ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI);
      rect(9,27,36,72,'#5bfcff45');
      for(let i=0;i<6;i++)rect(10+i*6,28+(t*115+i*49)%65,2,6,'#b3ffff');
      ctx.restore();
      y-=Math.max(0,1-t*1.6)*67;
      if(y<27)return;
    }
    const left = 7;
    const flipped = following && loloLift > .5;
    if (following) {
      const settle = eventScore === 500 && !reducedMotionQuery.matches ? Math.min(1, t * 2) : 1;
      y += Math.round((23 - 40 * loloLift) * settle);
    }
    const emitterX = left + 22;
    const emitterY = y + (flipped ? 5 : 22);
    monitorSprite(left,y,zap && distance-zap.at<38,flipped);
    if(zap){
      const time=(distance-zap.at)/speed;
      if(time<.41){
        const x=zap.x-(distance-zap.at);
        const z=zap.y;
        if(time<.16) {
          const bend=Math.round(Math.sin(distance*.54)*5);
          const cornerX = following ? 49 : (x+emitterX)/2;
          const cornerY = following ? (flipped ? 98 : 40) + bend : (z+emitterY)/2 + bend;
          for (const [ink,r] of [['#fc4cac',4],['#ffecfb',1]]) {
            line(emitterX,emitterY,cornerX,cornerY,ink,r);
            line(cornerX,cornerY,x,z,ink,r);
          }
        }
        for(let i=0;i<13;i++){
          const r=time*(44+(i%4)*10);
          rect(x+r*Math.cos(i*7.8),z+r*Math.sin(i*7.8)+time*time*68,3,3,rainbow[i%6]);
        }
      }
    }
  }
  // Mirror rows narrow toward the poles. Longitude moves under two fixed
  // highlights, so the reflections travel from facet to facet as it spins.
  const silver = ['#293655','#435377','#62769b','#879bbc','#a2b6cd',
    '#c6d3e0','#dce7f4','#f2f7ff','#ffffff'];
  function mirrorBall(x,y,t) {
    rect(x-1,26,2,Math.max(0,y-26),silver[4]);
    rect(x-3,y-17,7,3,silver[2]);
    rect(x-2,y-17,3,2,silver[7]);
    for (let j=-15; j<=15; j++) {
      const r=Math.round(Math.sqrt(235-j*j));
      rect(x-r,y+j,2*r+1,1,j<-6?silver[7]:silver[1]);
    }
    for (let row=-4;row<=4;row++) {
      const lat=row*Math.PI/10;
      const width=14*Math.cos(lat);
      const top=y+Math.round(14*Math.sin(lat-Math.PI/20));
      const bottom=y+Math.round(14*Math.sin(lat+Math.PI/20));
      const tiles=Math.max(8,Math.round(width*1.45));
      const step=2*Math.PI/tiles;
      for(let i=0;i<tiles;i++) {
        const lon=(i*step+t*1.8)%(Math.PI*2)-Math.PI;
        if(Math.abs(lon)>Math.PI/2+step*.5)continue;
        const x1=Math.round(width*Math.sin(Math.max(-Math.PI/2,lon-step*.5)));
        const x2=Math.round(width*Math.sin(Math.min(Math.PI/2,lon+step*.5)));
        if(x2<=x1)continue;
        const light=3.8+1.35*Math.cos(lon)-1.45*Math.sin(lat)
          +1.75*Math.cos(lon*5+lat*1.7)+1.4*Math.sin(i*29+row*11);
        const shine=Math.exp(-8*(lon+.48)**2-9*(lat+.42)**2)
          +Math.exp(-9*(lon-.76)**2-8*(lat-.34)**2);
        const level=Math.min(8,Math.max(1,Math.round(light+shine*6)));
        rect(x+x1,top,x2-x1,bottom-top,silver[Math.max(0,level-3)]);
        rect(x+x1,top,Math.max(1,x2-x1-1),Math.max(1,bottom-top-1),silver[level]);
      }
    }
    for (const [dx,dy,phase] of [[-9,-9,0],[10,4,2.1],[-5,11,4.2]]) {
      const size=Math.round(5*Math.max(0,Math.cos(t*3.7+phase))**3);
      if (!size) continue;
      rect(x+dx-size,y+dy,size*2+1,1,'#fff');
      rect(x+dx,y+dy-size-1,1,size*2+3,'#fff');
      if(size>2)rect(x+dx-1,y+dy-1,3,3,'#fff');
    }
  }
  function partyLab() {
    const t = reducedMotionQuery.matches ? 0 : distance / turboSpeed;
    const hue = t * 92;
    const beat = .5 + .5*Math.sin(t*7.1);
    const burst = (distance-pulseAt)/turboSpeed;
    const ballX = 126+Math.round(16*Math.sin(t*2.2));
    const dropping = eventScore===partyScore && !reducedMotionQuery.matches;
    const ballY = dropping ? 48 - Math.round(39*Math.max(0,1-(age()-1.34)*1.8)) : 48;
    rect(0,27,240,80,'hsla('+hue+',94%,40%,'+(.12+.14*beat)+')');
    // Soft, offset light sweeps keep the course visible between beats.
    for (let i=0; i<5; i++) {
      const lamp = i*56+10;
      const end = lamp + 72*Math.sin(t*3.1+i);
      const ink = (hue+i*72)%360;
      ctx.fillStyle = 'hsla('+ink+',95%,64%,'+(.15+.14*beat)+')';
      ctx.beginPath();
      ctx.moveTo(lamp-5,30);ctx.lineTo(lamp+5,30);
      ctx.lineTo(end+28,106);ctx.lineTo(end-28,106);ctx.fill();
      rect(lamp-7,28,14,3,'hsl('+ink+',100%,75%)');
    }
    for(let i=0; i<24; i++) {
      const n = 2 + Math.floor(5*(1+Math.sin(t*4+i*.81)*Math.cos(i*.34+t)));
      for (let j=0; j<n; j++) {
        rect(10*i,101-5*j,8,3,'hsla('+(hue+11*i+3*j)+',91%,64%,'+(j===n-1?.54:.23)+')');
      }
    }
    // Rotating mirrored tiles, glints and a pair of confetti fans.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,27,240,80);
    ctx.clip();
    if (!reducedMotionQuery.matches && burst<1.15) {
      for(let i=0;i<32;i++) {
        const x=(43+(i%16)*8)*burst;
        const y=102-(132+i*13%95)*burst+164*burst*burst;
        if(y>=29 && y<106)rect(i%2?x:240-x,y,2+i%3,3,rainbow[(cleared+i)%6]);
      }
    }
    for(let i=0;i<34;i++) {
      const x = (i*47+244-t*25%244)%244;
      const y = 31+(i*29+t*(9+i%4))%70;
      rect(x,y,2+i%2,3,rainbow[i%6]);
    }
    mirrorBall(ballX,ballY,t);
    ctx.restore();
  }
  function danceFloor() {
    const wave = distance - pulseAt;
    for (let i=0;i<16;i++) {
      const x = i*16-distance%16;
      const crest = Math.max(0,1-Math.abs(x-54-wave*1.1)/42);
      const hue = (i*24 + 75*cleared + distance*.28)%360;
      rect(x,ground,15,3,'hsl('+hue+',100%,78%)');
      rect(x,ground+4,15,5,'hsl('+hue+',88%,'+(44+crest*37)+'%)');
      rect(x-3,ground+10,15,6,'hsl('+hue+',85%,'+(27+crest*31)+'%)');
    }
  }
  function flipRails() {
    rect(0,27,240,4,'#8763e2');
    rect(0,31,240,2,'#dfbbff');
    for(let i=0;i<11;i++) {
      const x=i*24-distance%24;
      rect(x,28,9,2,'#f2dcff');
      rect(x,108,9,2,'#9ffaff');
    }
    const up=lift<.5;
    const y=up?55:78;
    for(let i=0;i<3;i++) {
      const v=y+(up?1:-1)*i*6;
      line(122,v,127,v+(up?-5:5),'#b6a2fc',2);
      line(127,v+(up?-5:5),132,v,'#b6a2fc',2);
    }
  }
  function shatter() {
    const t = (distance-impact.at)/turboSpeed;
    if (t>.46) return;
    for(let i=0;i<18;i++) {
      const a=i*2.4, r=(36+i%4*13)*t;
      const x=impact.x-t*74+r*Math.cos(a);
      const y=impact.y+r*Math.sin(a)+t*t*62;
      const size=t<.19?4:2;
      rect(x,y,size,size,sparks[i%3]);
    }
    if(t<.13)ring(impact.x,impact.y,8+135*t,'#ffec81',2);
  }
  const orbitSky = ctx.createLinearGradient(0,20,0,132);
  orbitSky.addColorStop(0,'#0b1040');orbitSky.addColorStop(.6,'#3d2072');orbitSky.addColorStop(1,'#713570');
  function cosmos(legend) {
    const d=distance*.034;
    for(let i=0;i<64;i++){
      const x=(727+i*197-d*(1+i%3)%250)%250;
      const y=26+(i*43)%(legend ? 106 : 78);
      rect(x,y,1+(i%2),1+(i%2),i%4?'#7976cf':'#e1e8ff');
      if(!(i%9)) {rect(x-2,y,5,1,'#9dd6ff');rect(x,y-2,1,5,'#9dd6ff');}
    }
    if(!legend){
      // Lab windows and weightless samples.
      for(let i=0;i<4;i++){
        const x=i*85-distance*.12%85;
        rect(x,28,5,79,'#364786');rect(x+1,30,1,74,'#5c79be');
        rect(x-4,97,13,10,'#363265');
        for(let j=0;j<4;j++)rect(x+12+j*14,98,9,2,'#5864ae');
      }
      for(let i=0;i<4;i++){
        const x=270-((distance*.21+i*73)%292);
        const y=49+Math.sin(distance/90+i*4)*12;
        ctx.save();ctx.globalAlpha=.57;ctx.translate(Math.round(x),Math.round(y));
        ctx.rotate(Math.round((distance/120+i)*8)*Math.PI/16);
        rect(-3,-10,6,16,'#7c9de9');rect(-2,-3,4,8,i%2?'#f488ff':'#71ffff');
        rect(-5,-11,10,3,'#afa6fd');
        ctx.restore();
      }
      return;
    }
    ctx.save();
    ctx.globalAlpha = .53;
    const x=161+Math.cos(d/55)*32;
    const y=58;
    for(let i=-22;i<=22;i++) {
      const w=Math.round(Math.sqrt(484-i*i));
      const ink=i<-14?'#ffe2ae':i<-6?'#ffb57a':i<2?'#fc7f72':i<9?'#e85784':'#ad3f82';
      rect(x-w,y+i,2*w,1,ink);
      if(i>6)rect(x-w,y+i,Math.floor(w*.52),1,'#90417b');
    }
    for(let i=-40;i<=40;i++){
      const s=8*Math.sqrt(1-(i/40)**2);
      if(Math.abs(i)>21)rect(x+i,y-i*.27-s,1,3,'#cca0ec');
      rect(x+i,y-i*.27+s,1,4,'#ffdf9d');
      rect(x+i,y-i*.27+s+3,1,2,'#c982d8');
    }
    ctx.restore();
  }
  function launch() {
    if(age()>1.55 || reducedMotionQuery.matches)return;
    const t=age()/1.55;
    for(let i=0;i<22;i++){
      const x=i*12-8;
      const delay=Math.abs(i-5)*.021;
      const dy=Math.max(0,t-delay);
      const y=28+dy*dy*168;
      rect(x,y,11,7,'#4460ad');rect(x,y,11,2,'#8cddff');
      if(dy>0) rect(x+Math.sin(i)*dy*38,y-21*dy,4,5,i%2?'#ffcc7d':'#9490ff');
    }
    for(let i=0;i<12;i++)rect(9+i*21,32+(i*41+t*122)%69,1,Math.round(18*(1-t)),'#efe7ff');
  }

  // In orbit only Kiki can collide. Her companions trace the same path
  // with a short delay so a safe turn stays safe for the entire crew.
  const pilotX = 94;
  const asteroid = [
    '    lyyyy   ', '  llyyoooo  ', ' lyyoouuooor', 'lyooouduooor',
    'lyuuoouuoorr', 'youdooooorrd', 'youuoooourrd', ' yooooruudrd',
    ' roorrruurdd', '  rrrrrrudd ', '    uuuudd  '
  ];
  const satellite = [
    '       r       ', '       w       ', '      www      ',
    'gggg gwggg gggg', 'bvbv wdddg vbvb', 'gggggwdrdgggggg',
    'bvbv wdddg vbvb', 'gggg abbbb gggg', '      aaa      ',
    '      yoy      '
  ];
  let flight;
  function flightAction() {
    if (reducedMotionQuery.matches) return 'Pass the next object';
    return flight.direction < 0 ? 'Dive' : 'Rise';
  }
  function spaceObject(x, lane, art = Math.random() < .5 ? asteroid : satellite) {
    return { x, lane, art, y: lane, phase: Math.random() * Math.PI * 2 };
  }
  function startFlight() {
    const y = reducedMotionQuery.matches ? 78 : ground - jumpHeight() - 16;
    flight = {
      y, hamster: y, lolo: y, direction: 0, nextGap: 1008, obstacleTime: 0,
      objects: reducedMotionQuery.matches ? [spaceObject(174, 96)] :
        [spaceObject(398, 92, asteroid), spaceObject(535, 58, satellite)]
    };
    nextDrop = cleared + 4;
  }
  function advanceFlight(dt, obstacleDt) {
    distance += dt * turboSpeed;
    flight.obstacleTime += obstacleDt;
    const speed = Math.min(126, 98 + (score - 1000) * .65);
    // Hover until the first tap, then coast at either edge until reversed.
    const target = flight.direction ? flight.y + flight.direction * dt * 96 :
      flight.y + (78 + 3 * Math.sin(age() * 3) - flight.y) * dt * 5;
    const drift = 2 * Math.sin(age() * 3);
    flight.y = Math.max(52 + drift, Math.min(106 + drift, target));
    flight.hamster += (flight.y - flight.hamster) * dt * 8;
    flight.lolo += (flight.hamster - flight.lolo) * dt * 7;
    const objects = flight.objects;
    for (const item of objects) {
      item.x -= obstacleDt * speed;
      item.y = item.lane + Math.sin(flight.obstacleTime * 2.4 + item.phase) * (item.pair ? 2 : 5);
      if (item.passed) continue;
      const dx = item.x - pilotX;
      if (dx > 0) turnToCoin(item);
      if (item.pickup && Math.hypot(dx, flight.y - item.pickupY) < 16) collect(item);
      const dy = Math.abs(flight.y - item.y);
      const nearest = item.pair ? Math.min(dy, Math.abs(flight.y - item.y - 80)) : dy;
      if (item.coin) {
        if (!item.taken && Math.hypot(dx, dy) < 20) takeCoin(item);
      } else if (!item.phased && Math.hypot(dx, nearest) < (powers.fish ? 14 : 20) && !absorbHit(item)) {
        window.playSiteSound?.('dash-over');
        setPhase('over', 'Game over. Score ' + score + '. Best ' + best + '. Tap to play again.');
        return;
      }
      if (item.broken || dx < -20) {
        item.passed = true;
        point();
      }
    }
    if (objects[0].x < -18) objects.shift();
    const last = objects.at(-1);
    if (last.x < 159) {
      // At least a second between objects, enough to cross the whole visor.
      const side = last.lane < 80 ? 1 : -1;
      const lane = 79 + side * (Math.random() < .8 ? 1 : -1) * (9 + Math.random() * 17);
      const item = spaceObject(last.x + speed * (1.05 + Math.random() * .34), lane);
      // Keep the middle open for the player and any scheduled pickup.
      if (score >= flight.nextGap) {
        item.pair = true;
        item.lane = item.y = 39;
        item.x += 26;
        flight.nextGap = score + 6 + Math.floor(Math.random() * 5);
      }
      if (cleared >= nextDrop) {
        item.pickup = nextPickup();
        item.pickupY = item.pair ? 79 : lane < 80 ? 106 : 51;
        nextDrop = cleared + dropInterval();
      }
      objects.push(item);
    }
  }
  function drawFlight() {
    rect(0, 0, 240, 132, orbitSky);
    cosmos(true);
    launch();
    for (const item of flight.objects) {
      if (item.broken) continue;
      ctx.save();
      if (item.passed) ctx.globalAlpha = Math.max(0, (item.x - 30) / 48);
      const x = Math.round(item.x), y = Math.round(item.y);
      if (item.pickup) drawPickup(item.pickup, x, item.pickupY);
      if (item.coin) {
        if (!item.taken) drawCoin(x, y);
        ctx.restore();
        continue;
      }
      if (item.art === asteroid) {
        for (let i = 0; i < 5; i++) {
          const tail = (distance / 4 + i * 8) % 21;
          rect(x + 7 + tail, y - 6 + i * 3, 5, 2, sparks[i % 3]);
        }
      }
      sprite(item.art, x - item.art[0].length, y - item.art.length);
      if (item.pair) sprite(satellite, x - 15, y + 70);
      ctx.restore();
    }
    const y = Math.round(flight.y);
    const hamsterY = Math.round(flight.hamster + 3 * Math.sin(age() * 3 - 1));
    const monitorY = Math.round(flight.lolo + 4 * Math.sin(age() * 3 - 2));
    for (let i = 0; i < 24; i += 2) {
      const wave = y + 5 + (hamsterY - y) * i / 24 + Math.sin(distance / 19 - i / 7);
      rainbow.forEach((ink, j) => rect(pilotX - 12 - i, wave + j, 2, 1, ink));
    }
    monitorSprite(5, monitorY - 14, false, false);
    ring(56, hamsterY, 14, '#95efff', 2);
    sprite(hamster, 45, hamsterY - 10, fur);
    rect(45, hamsterY + 10, 23, 4, suit.a);
    rect(47, hamsterY + 10, 19, 2, suit.c);
    rect(46, hamsterY - 10, 6, 2, '#fff');
    ctx.save();
    if (powers.ghost) ctx.globalAlpha = .5;
    if (powers.fish) {
      ctx.translate(pilotX, y);
      ctx.scale(.625, .625);
      ctx.translate(-pilotX, -y);
    }
    sprite(astronaut, pilotX - 20, y - 15, suit);
    crown(pilotX - 7, y - 22);
    ctx.restore();
    drawShield(pilotX, y);
    if (!flight.direction && !reducedMotionQuery.matches && age() < 3.2) {
      rect(47, 113, 146, 14, '#111039');
      label('TAP TO RISE THEN TO DIVE', 53, 116, 1, '#affaff');
    }
  }

  function drawTrack(offset) {
    const party=score>=partyScore && score<500;
    const space=score>=500;
    rect(0, 0, 240, 132,party?'#231043':sky);
    for (let i = 0; i < 22; i++) {
      const x = (i * 47 + 240 - (distance * .08 % 240)) % 240;
      const y = 13 + i * 31 % 79;
      if (y < 27 || (phase === 'ready' && x > 35 && x < 207 && y < 73)) continue;
      rect(x, y, 2, 2, '#6f75bf');
      if (i % 5 === 0) {
        rect(x - 2, y, 6, 2, '#afd4ff');
        rect(x, y - 2, 2, 6, '#afd4ff');
      }
    }
    if(space)cosmos(false);
    else if(party)partyLab();
    else scenery();
    rect(0,ground,240,3,party?'#fa6cc0':'#86faff');
    rect(0,ground+3,240,4,party?'#a52d96':'#257eda');
    rect(0, ground + 7, 240, 18, '#111333');
    for (let x = -((distance - offset) % 24); x < 240; x += 24) {
      rect(x, ground + 3, 4, 4, '#154986');
      rect(x + 4, ground + 11, 11, 3, '#263467');
    }
    if(party) danceFloor();
    if(flipMode()) flipRails();
    if(impact) shatter();
    const items = phase === 'ready' ? lineup.map((item, i) => ({ x: 74 + i * 23, ...item })) : hurdles;
    const beat = Math.floor(distance / 13);
    for (const item of items) {
      if (item.broken) continue;
      const x = Math.round(item.x) + offset;
      if (item.pickup) drawPickup(item.pickup, x + item.span / 2 + 8, item.pickup === 'bolt' ? 37 : 46);
      if (item.coin) {
        if (!item.taken) drawCoin(x + item.span / 2 + 8, ground - 15);
        continue;
      }
      if (item.overhead) rect(x - 3, ground - 2, 22, 2, '#0909219e');
      if(score>=loloScore){
        const glow = item.overhead?'#ff447e55':'#b958ee65';
        ctx.save();
        ctx.translate(x+8+item.span/2,ground-item.height+12);
        const aura=ctx.createRadialGradient(0,0,3,0,0,21);
        aura.addColorStop(0,glow);aura.addColorStop(1,'#c35aff00');
        rect(-22,-22,44,44,aura);ctx.restore();
      }
      item.draw(x - 2, ground - item.height, beat);
      if (item.partner) item.partner.draw(x + item.span - 2, ground - item.partner.height, beat);
    }
    if (bonusTime > 0) {
      const y = 33 + bonusTime * 26;
      rect(72 + offset, y + 5, 10, 2, '#ffe46c');
      rect(76 + offset, y + 1, 2, 10, '#ffe46c');
      label('2', 85 + offset, y, 2, '#ffe46c');
    }
  }
  function jumpHeight(remaining) {
    if (remaining === undefined) {
      if (!jump) return lift * 42;
      if (secondJump !== null) {
        // Continue from the current height, with the apex below the score.
        const t = jump / jumpTime;
        const rise = Math.sqrt(49 - secondJump) + 7;
        return 49 - (7 - rise * t) ** 2;
      }
      return jumpHeight(jump);
    }
    const t = remaining / jumpTime;
    return 45 * 4 * t * (1 - t);
  }
  // The celebration covers the track only after Kiki has landed.
  function drawSixSeven() {
    const elapsed = sixSevenDuration - sixSeven;
    const beat = reducedMotionQuery.matches ? 1 : Math.sin(elapsed * 2 * Math.PI / sixSevenDuration);
    const tilt = Math.round(beat * 3);
    rect(0, 0, 240, 132, '#15143d');
    for (let i = 0; i < 24; i++) {
      const x = 12 + i * 79 % 215;
      const y = (i * 47 + elapsed * 50) % 132;
      rect(x, y, 3, 5, trailColors[i % 3]);
    }
    // Kiki leans into each paw, alternating which number is higher.
    rect(98, 85, 44, 47, fur.o);
    rect(106, 91, 28, 41, fur.w);
    for (let side of [-1, 1]) {
      const x = 120 + side * 62;
      const y = 79 + side * tilt * 5;
      for (let i = 0; i <= 10; i++) {
        rect(x - 9 - side * i * 4, y + (101 - y) * i / 10, 18, 18, fur.o);
      }
      rect(x - 21, y, 42, 10, fur.w);
      rect(x - 16, y + 10, 32, 4, fur.w);
      for (const dx of [-17, -3, 11]) rect(x + dx, y - 3, 7, 4, fur.w);
      const digit = side < 0 ? '6' : '7';
      label(digit, x - 16, y - 49, 7, '#6a3e88');
      label(digit, x - 18, y - 53, 7, side < 0 ? '#ffbe49' : '#68f7ef');
    }
    kitten.slice(0, 11).forEach((row, j) => {
      for (let i = 4; i < row.length; i++) {
        if (fur[row[i]]) rect(60 + tilt + i * 6, 29 + j * 6, 6, 6, fur[row[i]]);
      }
    });
  }

  function drawRunners() {
    const offset = turboOffset();
    drawTrack(offset);
    ctx.save();
    ctx.translate(offset, 0);
    const height = Math.round(jumpHeight());
    tabby(height);
    drawShield(runner + 17, ground - height - (powers.fish ? (lift > .5 ? 22 : 10) : 16));
    if (score >= companionScore) drawHamster(offset);
    ctx.restore();
    if (score >= loloScore) lolo();
  }
  function draw() {
    const celebrating = sixSeven > 0 && phase === 'running';
    const revealTime = .14;
    if (celebrating && (sixSeven >= revealTime || reducedMotionQuery.matches)) return drawSixSeven();
    if (flight) drawFlight();
    else drawRunners();
    if (phase !== 'ready') {
      const wide=score>=1000;
      if(wide)rect(28,5,184,21,'#110f36');
      if(eventScore && !flight?.direction && age()<(eventScore===150?1.22:1.67) && !reducedMotionQuery.matches) {
        const name=extras[stops.indexOf(eventScore)][0].toUpperCase();
        const x=120-name.length*6;
        rect(x-5,30,name.length*12+10,22,'#0c1136ec');
        label(name,x,34,2,eventScore===1000?'#ffe688':'#8affef');
        for(let i=0;i<12;i++){
          const a=age()*2+i*5;
          rect(120+Math.cos(a)*(83+age()*25),48+Math.sin(a)*(17+age()*24),3,3,rainbow[i%6]);
        }
      }
      drawCoin(41, 18);
      label(String(score).padStart(2, '0'), 53, 11, 2, '#fff5ce');
      if (!reducedMotionQuery.matches) {
        for (let i = 0; i < 3; i++) {
          rect((wide?102:91) + 7 * i, 12, 5, 12, i < charge ? '#59ff91' : '#414677');
        }
      }
      const turboIntro = reducedMotionQuery.matches ? score === turboScore : distance - turboStart < turboRampDistance;
      if (score >= turboScore && turboIntro && phase === 'running') {
        for (let i = 0; i < 5; i++) label('TURBO'[i], 127 + i * 12, 11, 2, rainbow[i]);
      } else {
        if(best>=1000 || wide){
          crown(131,14);
          label(String(best),150,11,2,'#7cecff');
        } else label('BEST ' + best, 115, 11, 2, '#7cecff');
      }
    }
    if (phase === 'running' && !celebrating) drawPowers();
    if (celebrating) {
      const progress = 1 - sixSeven / revealTime;
      ctx.save();
      ctx.translate(0, -Math.round(132 * progress * progress));
      drawSixSeven();
      ctx.restore();
    }
    if (phase === 'running') return;
    if (phase === 'ready') {
      const touch = noHover.matches;
      if (best>=1000) crown(76,10);
      if (best) label('BEST ' + best, 106 - 3 * String(best).length, 11, 1, '#7cecff');
      label('KIKI’S LAB DASH', 35, 28, 2, '#4b2852', 3);
      label('KIKI’S', 35, 25, 2, '#ffbd49', 3);
      label('LAB DASH', 115, 25, 2, '#68f7ef', 3);
      const action = touch ? 'TAP' : hop.matches(':focus-visible') ? 'SPACE' : 'CLICK';
      label(action + ' TO JUMP', touch ? 59 : 47, 55, 2, '#fffadb');
    } else {
      rect(0, 30, 240, 48, '#10102bee');
      const paused = phase === 'paused';
      label(paused ? 'PAUSED' : 'GAME OVER', paused ? 68 : 44, 33, 3, paused ? '#8afbf7' : '#ffbf59');
      label(paused ? 'RESUME' : 'TRY AGAIN', paused ? 85 : 69, 61, 2, '#fffadb');
    }
  }

  function shuffle(items, previous) {
    const order = items.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order[0] === previous) [order[0], order[1]] = [order[1], order[0]];
    return order;
  }
  function equipment() {
    if (!deck.length) deck = shuffle(obstacles, lastObstacle);
    lastObstacle = deck.shift();
    return lastObstacle;
  }
  // Shuffle short runs so the rhythm changes along with the equipment.
  const courses = [
    ['single', 'quick', 'quick', 'drone'],
    ['pair', 'claw', 'single'],
    ['drone', 'slimes', 'quick', 'single'],
    ['slimes', 'single', 'claw', 'pair'],
    ['claw', 'single', 'quick', 'pair', 'drone']
  ];
  function challenge(index, previous) {
    if (!moves.length) {
      if (!sections.length) sections = shuffle(courses);
      moves = sections.shift().slice();
    }
    let move = moves.shift();
    // Reserve the gap before it comes into view and keep the last hurdle single.
    const milestone = milestones.find(target => target > score) ?? Infinity;
    const remaining = milestone - score - (previous.partner ? 2 : 1);
    if ((milestone===150 && remaining<=0) || rushLeft>0) move='single';
    if (milestone===500 && remaining<=0) move='single';
    if (flipMode() && index%3===0 && !previous.overhead) move='drone';
    const overhead = move === 'drone' || move === 'claw';
    // Measure gaps from the trailing edge so even wide groups allow a landing.
    let gap = move === 'quick' ? .97 : 1.11 + Math.random() * .42;
    if (overhead && previous.overhead) gap = .62;
    // Space obstacles by time so turbo still leaves room to land between jumps.
    const pace = score >= turboScore ? turboSpeed : Math.min(cruiseSpeed, speed + 4);
    let spacing = pace * (gap+(score>=500?.25:0));
    if (remaining <= 0) {
      if (milestone === companionScore) spacing += cruiseSpeed;
      if (stops.includes(milestone)) spacing = pace * 3.26;
      if (milestone === 67) spacing = cruiseSpeed * 3;
      if (milestone === turboScore) spacing = turboRampDistance + turboSpeed * gap;
    }
    if (milestone===150 && remaining<=0) spacing=pace*2.63;
    if (rushLeft>0) spacing=pace*1.12;
    const x = Math.max(ctx.canvas.width + 16, previous.x + previous.span + spacing);
    if (remaining === 1) return { x, span: 0, ...equipment() };
    if (overhead) {
      const drone = previous.overhead ? previous.draw === drawClaw : move === 'drone';
      return { x, span: 0, overhead, draw: drone ? drawDrone : drawClaw, height: 62 };
    }
    const item = move === 'slimes'
      ? { x, span: 36, draw: drawSlimes, height: 14 }
      : { x, span: 0, ...equipment() };
    if (move === 'pair') {
      item.partner = equipment();
      item.span = 26;
    }
    if (index >= nextDrop && !reducedMotionQuery.matches && !rushLeft) {
      item.pickup = nextPickup();
      nextDrop = index + dropInterval();
    }
    return item;
  }
  function reset() {
    flight = null;
    powers = {};
    pickupDeck = [];
    lastPickup = notice = secondJump = null;
    eventScore=0;eventAt=-10000;zap=null;nextZap=0;
    rushLeft=rocket=lift=hamsterLift=loloLift=0;
    pulseAt=-200;impact=null;nextRush=Infinity;inverted=false;
    score = distance = jump = cleared = bonusTime = charge = sixSeven = landingTime = 0;
    hamsterStart = hamsterJump = followDelay = turboStart = 0;
    trailPath.length = 0;
    celebrated = false;
    speed = 128;
    rooms = shuffle([0, 1, 2], rooms?.[0]);
    lineup = shuffle(obstacles, lineup?.[0]);
    deck = lineup.slice();
    sections = shuffle(courses, opening);
    opening = sections[0];
    moves = [];
    boltsDue = 0;
    nextDrop = 3 + Math.floor(Math.random() * 2);
    const first = { x: 89 + Math.random() * 15, span: 0, ...equipment() };
    hurdles = [first, challenge(1, first)];
  }
  function addScore(points) {
    // A bonus can cross a milestone after its approach has already been laid
    // out. Keep the next obstacle out of the landing and celebration window.
    const crossed = milestones.find(n => score < n && score + points >= n);
    if (crossed && crossed !== 1000 && !reducedMotionQuery.matches) {
      const gap = crossed === 67 ? 3 : crossed === 150 ? 2.63 : crossed <= turboScore ? 2 : 3.26;
      const minimum = runner + (crossed < turboScore ? cruiseSpeed : turboSpeed) * gap;
      const next = hurdles.find(item => !item.cleared && item.x > runner + 27);
      if (next && next.x < minimum) next.x = minimum;
    }
    const joined = crossed === companionScore;
    const turbo = crossed === turboScore;
    if (joined) hamsterStart = distance;
    if (turbo) turboStart = distance;
    const unlock = stops.includes(crossed) ? crossed : null;
    score += points;
    if (unlock) unlockLevel(unlock);
    if (score > best) {
      best = score;
      try {
        localStorage.setItem(bestKey, String(best));
        window.dispatchEvent(new Event('lab-progress'));
      } catch { /* Keep playing offline. */ }
    }
    updateDashInfo();
    if (unlock) {
      const [title, description] = extras[stops.indexOf(unlock)];
      if (reducedMotionQuery.matches) return 'Score ' + score + '. ' + title + ' unlocked.';
      return 'Score ' + score + '. ' + title + '. ' + description;
    }
    const message = joined ? ' The hamster joined Kiki!' : turbo ? ' Turbo mode! Rainbow trails unlocked.' : '';
    return 'Score ' + score + '.' + message;
  }
  function point(points = 1) {
    if (powers.double) {
      const extra = Math.min(powers.double, points);
      powers.double -= extra;
      points += extra;
    }
    const message = addScore(points);
    cleared++;
    pulseAt=distance;
    if (cleared>=nextRush && score<500) {
      rushLeft=3;
      nextRush=Infinity;
      melody([392,523,784]);
    }
    if (!intro && age()>.5) window.playSiteSound?.('dash-point', score % 5 === 0 ? 1.25 : 1, reducedMotionQuery.matches ? .2 : 0);
    if (score < turboScore) speed = Math.min(cruiseSpeed, 128 + cleared * 4);
    if (!reducedMotionQuery.matches) status.textContent = message;
    return message;
  }
  function startSixSeven() {
    celebrated = true;
    sixSeven = sixSevenDuration;
    status.textContent = 'Six seven! Kiki is balancing the numbers on her paws.';
    window.playSiteSound?.('dash-67');
  }
  let inView = true;
  let dashVolume = 1;
  let intro, musicGain;
  async function playIntro() {
    const cue = window.playSiteSound?.('dash-tune');
    intro = cue;
    await cue;
    // An exit or reopen can replace the cue while it plays.
    if (intro !== cue) return;
    intro = null;
    syncMusic();
  }
  function syncMusic() {
    if (!music) return;
    if (intro || phase === 'closed' || document.hidden || !dashVolume ||
        ((phase === 'paused' || !inView) && music.paused)) {
      music.pause();
      return;
    }
    const level = dashVolume * (phase === 'over' ? .22 : 1);
    if (musicGain) musicGain.gain.setTargetAtTime(level, musicGain.context.currentTime, .08);
    else music.volume = level;
    if (music.paused) music.play().catch(() => {});
  }
  function updateDashInfo() {
    const step = reducedMotionQuery.matches;
    let guide = 'Jump for power-ups. Stay low under drones. Three bolts earn a shield.';
    if (phase === 'ready') {
      guide = step ? 'Tap or press Space to clear one obstacle at a time.' :
        'Tap the screen or press Space to jump. Stay low when a drone flies by.';
    } else if (phase === 'over') {
      guide = 'Tap the screen or press Space for another lap.';
    } else {
      const milestone = stops.findLastIndex(n => score >= n);
      if (milestone >= 0) guide = extras[milestone][1];
      if (charge === 3 && milestone < 0) guide = 'Shield ready! Jump for power-ups and stay low under drones and claws.';
      if (powers.feather) guide = 'Tap again or press Space in midair to double jump.';
      if (step) guide = 'Tap or press Space to clear the next obstacle.';
    }
    showDashInfo(guide, 'Score ' + score);
    bestLabel.textContent = 'Best ' + best;
  }

  function setPhase(next, description) {
    cancelAnimationFrame(frame);
    if (next === 'over' && phase !== 'over') globalThis.reportLabEvent?.('dash:score', score);
    phase = next;
    updateDashInfo();
    syncMusic();
    status.textContent = description;
    hop.setAttribute('aria-label', {
      ready: reducedMotionQuery.matches ? 'Start and clear the first hurdle' : 'Start and jump',
      running: flight ? flightAction() : reducedMotionQuery.matches ? 'Clear next hurdle' : flipMode() ? 'Flip gravity' : 'Jump',
      paused: 'Resume game', over: 'Play again'
    }[phase]);
    draw();
    if (phase === 'running' && (!reducedMotionQuery.matches || sixSeven > 0)) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    // Cap a late frame so a slow device cannot skip a collision or a landing.
    const dt = Math.min(.04, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (sixSeven > 0) {
      // Run only the joke's clock. Redraw the exact landing frame before
      // the next tick advances the runner, scenery or obstacles.
      sixSeven = Math.max(0, sixSeven - dt);
      if (!sixSeven) status.textContent = 'Score ' + score + '. Back to the lab!';
      if (!reducedMotionQuery.matches || !sixSeven) draw();
      if (!reducedMotionQuery.matches || sixSeven) frame = requestAnimationFrame(tick);
      return;
    }
    const hadFeather = powers.feather;
    // Only hazards and their attached pickups use the slower clock.
    const obstacleDt = dt - .34 * Math.min(dt, powers.warp || 0);
    advancePowers(dt);
    if (hadFeather && !powers.feather) updateDashInfo();
    if (flight) {
      advanceFlight(dt, obstacleDt);
      if (phase !== 'running') return;
      draw();
      frame = requestAnimationFrame(tick);
      return;
    }
    if (score >= turboScore) speed = Math.min(turboSpeed, speed + (turboSpeed - cruiseSpeed) * dt);
    if (!jump && (flipMode() || lift)) {
      lift = Math.max(0,Math.min(1,lift+(inverted?1:-1)*dt*4.3));
    }
    // Follow Kiki's path about a third of a stride later, even if the player
    // reverses the flip before reaching the rail.
    if (flipMode() && !jump) {
      const previous = trailPath.find(sample => sample.distance >= distance - 16);
      hamsterLift = Math.min(1, (previous?.cat || 0) / 42);
      loloLift = Math.min(1, (previous?.hamster || 0) / 42);
    } else {
      hamsterLift = loloLift = 0;
    }
    if (rushLeft && (rocket > 0 || (age() > 1.19 && !jump && !hamsterJump))) rocket=Math.min(1,rocket+dt*2);
    if (!rushLeft && rocket && (!impact || distance-impact.at>54)) rocket=Math.max(0,rocket-dt*1.8);
    const step = speed * obstacleDt;
    distance += speed * dt;
    // Echo each takeoff one body length later, even on back-to-back jumps.
    // Only Kiki's height is used for collisions and pickups.
    hamsterJump = Math.max(0, hamsterJump - dt);
    if (jump > jumpTime - followDelay && jump - dt <= jumpTime - followDelay) {
      hamsterJump = jump + followDelay - dt;
    }
    jump = Math.max(0, jump - dt);
    bonusTime = Math.max(0, bonusTime - dt);
    for (const item of hurdles) {
      if (item.cleared || item.broken) continue;
      if (item.x > runner + 27 && !rushLeft) turnToCoin(item);
      if (item.coin) continue;
      if (rushLeft && item.x<=139 && item.x>60) {
        item.broken=true;
        impact={x:item.x+8+turboOffset(),y:ground-item.height+8,at:distance};
        melody([659,988+110*(3-rushLeft)]);
        rushLeft--;
        if (!rushLeft) nextRush=cleared+12;
        continue;
      }
      if(!rushLeft && score>=loloScore && cleared>=nextZap && item.x+turboOffset()<203 && item.x>100 && !item.pickup){
        zap={x:item.x+8+turboOffset(),y:ground-item.height+8,at:distance};
        item.broken=true;nextZap=cleared+4;
        melody([1320,784,392]);
      }
    }
    const height = jumpHeight();
    // Leave a little room around the tail, ears and feet.
    function hits(x, obstacle, span = 0) {
      if (powers.fish) {
        if (x >= runner + 23 || x + span + 15 <= runner + 12) return false;
        return obstacle.overhead ? height > 24 : height < obstacle.height - 5;
      }
      if (x >= runner + 27 || x + span + 15 <= runner + 9) return false;
      return obstacle.overhead ? height > 12 : height < obstacle.height - 3;
    }
    for (const item of hurdles) {
      if (flight) break;
      item.x -= step;
      if (item.broken) {
        if(!item.cleared && item.x+item.span+15<=runner+9){
          item.cleared=true;point(item.partner?2:1);
        }
        continue;
      }
      const dx = item.x + item.span / 2 + 8 - (runner + 19);
      if (item.coin) {
        if (!item.taken && Math.abs(dx) < 16 && height < 24) takeCoin(item);
      } else if (!item.phased && (hits(item.x, item, item.partner ? 0 : item.span) ||
          (item.partner && hits(item.x + item.span, item.partner)))) {
        if (!absorbHit(item)) {
          window.playSiteSound?.('dash-over');
          setPhase('over', 'Game over. Score ' + score + '. Best ' + best + '. Tap to play again.');
          return;
        }
        if (item.broken) continue;
      }
      if (item.pickup && Math.abs(dx) < 11 && height >= (flipMode() ? 40 : 42)) collect(item);
      // A slowed pair or slime can take longer than a jump to pass. Once Kiki
      // clears its midpoint, let her land without clipping its trailing edge.
      if (powers.warp && !item.overhead && dx <= 0 && height >= Math.max(item.height, item.partner?.height || 0) - 3) {
        item.phased = true;
      }
      const end = item.x + item.span;
      if (!item.cleared && end + 15 <= runner + 9) {
        item.cleared = true;
        point(item.partner ? 2 : 1);
      }
    }
    if (!flight && hurdles[0].x + hurdles[0].span + turboOffset() < -20) {
      hurdles.shift();
      hurdles.push(challenge(cleared + 1, hurdles[0]));
    }
    if (!flight && score >= turboScore && step > 0) rememberTrail(height);
    draw();
    if (!celebrated && score >= 67 && !jump) {
      landingTime += dt;
      if (landingTime >= .12) startSixSeven();
    }
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    if (phase !== 'running') return;
    // Scrolling pauses the course first. Let its music follow the visible visor.
    if (inView) music?.pause();
    setPhase('paused', 'Paused. Tap to resume.');
  }
  function play() {
    if (phase === 'closed') return;
    if (phase === 'over') {
      window.playSiteSound?.stop('dash-over');
      reset();
    }
    if (!reducedMotionQuery.matches && phase === 'paused') {
      setPhase('running', 'Resumed.');
      return;
    }
    if (sixSeven > 0) {
      if (reducedMotionQuery.matches) {
        sixSeven = 0;
        setPhase('running', 'Score ' + score + '. Tap to clear the next hurdle.');
      }
      return;
    }
    if (flight) {
      if (reducedMotionQuery.matches) {
        const item = flight.objects[0];
        flight.y = flight.hamster = flight.lolo = item.lane < 80 ? 105 : 53;
        flight.objects = [spaceObject(174, item.lane < 80 ? 96 : 60)];
        setPhase('running', point() + ' Tap to pass the next object.');
      } else {
        flight.direction = flight.direction < 0 ? 1 : -1;
        hop.setAttribute('aria-label', flightAction());
        window.playSiteSound?.('dash-jump', flight.direction < 0 ? 1.2 : .85);
      }
      return;
    }
    if (flipMode() && !reducedMotionQuery.matches && phase==='running' && !jump) {
      inverted=!inverted;
      melody(inverted?[440,659]:[659,440]);
      status.textContent=inverted?'Running on the ceiling.':'Running on the floor.';
      return;
    }
    if (rushLeft && !reducedMotionQuery.matches) return;
    if (!celebrated && score >= 67) return;
    if (jump > 0) {
      if (!powers.feather || secondJump !== null) return;
      secondJump = jumpHeight();
    } else secondJump = null;
    // An early tap still jumps immediately. Let the opening cue finish on its own.
    if (!intro) {
      if (phase === 'ready' || phase === 'over') window.playSiteSound?.('dash-start', 1, .11);
      else window.playSiteSound?.('dash-jump', secondJump === null ? 1 : 1.35);
    }
    if (reducedMotionQuery.matches) {
      // Untimed mode advances one hurdle at a time with no scrolling.
      jump = 0;
      const next = hurdles[1];
      next.x = 108;
      hurdles = [next, challenge(cleared + 2, next)];
      const message = point();
      if (!celebrated && score >= 67) startSixSeven();
      setPhase('running', sixSeven ? 'Six seven!' : message + (flight ? ' Tap to pass the next object.' : ' Tap to clear the next hurdle.'));
      return;
    }
    jump = jumpTime;
    followDelay = (followGap + Math.round(Math.min(turboOffset(),18) / 2)) / speed;
    if (phase !== 'running') setPhase('running', 'Jump over equipment and slimes. Run under drones and claws. Collect three glowing bolts for a shield.');
  }

  function openGame() {
    globalThis.reportLabEvent?.('open:dash');
    hideAntennaHint();
    readBest();
    window.playSiteSound?.stop('servo');
    window.playSiteSound?.stop('robot-effect');
    playIntro();
    scene.classList.remove('powering-down', 'tuning-in');
    if (music && !musicGain) {
      const context = window.playSiteSound?.unlock?.();
      if (context) musicGain = channel(context, music, 1);
    }
    face = scene.dataset.face === 'glitch' ? 'scanner' : scene.dataset.face;
    for (const button of switches) button.disabled = true;
    for (const hint of scene.querySelectorAll('.play-hint')) {
      hint.getAnimations().forEach(animation => animation.cancel());
    }
    scene.dataset.face = 'arcade';
    stage.classList.add('is-open');
    arcade.hidden = false;
    reset();
    stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    inView = true;
    hop.focus({ preventScroll: true });
    const action = reducedMotionQuery.matches ? 'clear one hurdle at a time' : 'jump over the lab equipment';
    setPhase('ready', (best ? 'Best ' + best + '. ' : '') + 'Tap or press Space to ' + action + '. Escape closes the game.');
  }
  // Touch browsers can retarget a nearby tap to the antenna. Check the
  // original press before the browser adjusts the click coordinates.
  let pressedAntenna = true;
  scene.addEventListener('pointerdown', event => {
    pressedAntenna = document.elementFromPoint(event.clientX, event.clientY) === antenna;
  });
  antenna.addEventListener('click', event => {
    if (!event.detail || pressedAntenna) openGame();
    pressedAntenna = true;
  });

  function finish() {
    intro = null;
    if (music) {
      music.pause();
      music.currentTime = 0;
    }
    for (const cue of ['dash-tune', 'dash-start', 'dash-jump', 'dash-point', 'dash-67', 'dash-over']) window.playSiteSound?.stop(cue);
    cancelAnimationFrame(frame);
    phase = 'closed';
    showDashInfo();
    arcade.hidden = true;
    stage.classList.remove('is-open');
    if (face === 'signal') scene.classList.add('tuning-in');
    if (face) scene.dataset.face = face;
    else delete scene.dataset.face;
    // Restore the last expression without replaying the reveal.
    for (const panel of scene.querySelectorAll('.robot-hatch, .robot-bashful, .robot-xray, .kiki-xray')) {
      for (const animation of panel.getAnimations({ subtree: true })) {
        if (animation.effect.getTiming().iterations !== Infinity) animation.finish();
      }
    }
    for (const button of switches) button.disabled = false;
    antenna.focus({ preventScroll: true });
  }
  hop.addEventListener('click', play);
  hop.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) play();
    }
  });
  close.addEventListener('click', finish);
  if (mute && music) {
    mute.addEventListener('mousedown', event => event.preventDefault());
    mute.addEventListener('click', event => {
      music.muted = !music.muted;
      mute.setAttribute('aria-pressed', String(music.muted));
      if (event.detail) hop.focus({ preventScroll: true });
      syncMusic();
    });
  }
  arcade.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      finish();
    }
  });
  arcade.addEventListener('focusout', event => {
    if (!arcade.contains(event.relatedTarget)) pause();
  });
  window.playSiteSound?.followMusic(hop, level => {
    dashVolume = level;
    syncMusic();
  });
  if ('IntersectionObserver' in window) {
    // The part of the track behind the sticky navigation isn't playable.
    const header = document.querySelector('.site-header')?.offsetHeight || 0;
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .7;
      if (!inView) pause();
      syncMusic();
    }, { threshold: .7, rootMargin: '-' + header + 'px 0px 0px' }).observe(hop);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    syncMusic();
  });
  window.addEventListener('pagehide', () => {
    pause();
    music?.pause();
  });
  window.addEventListener('pageshow', syncMusic);
  openNotebookGame('lab-dash', openGame);
  reducedMotionQuery.addEventListener('change', () => {
    if (phase === 'running' || phase === 'paused') {
      reset();
      setPhase('ready', 'Motion preference changed. Tap or press Space to start.');
    }
  });
})();
