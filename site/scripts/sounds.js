// Decode on demand, with one active voice per channel. A gesture unlocks audio
// for effects that land later, such as a jackpot or a charm level change.
window.playSiteSound = (() => {
  const clips = new Map();
  const voices = new Map();
  const levels = { ball: .75, peel: .25, 'ticket-lift': .48, 'dauber-swap': .4, 'mail-air': .65, mail: .65, 'notebook-page': .5 };
  let context;

  function unlock() {
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    } catch {
      // Media playback can be unavailable in embedded browsers.
    }
  }

  function stop(name) {
    voices.get(name)?.();
    voices.delete(name);
  }

  function stopAll() {
    for (const name of voices.keys()) stop(name);
  }
  play.unlock = unlock;
  // Keep the chosen volume for another third of a screen. A quick scroll
  // past that point also gets a short hold before the fade starts.
  play.followMusic = (element, update) => {
    if (!('IntersectionObserver' in window)) return;
    let level = 1, frame, hold;
    const margin = Math.round(innerHeight / 3);
    new IntersectionObserver(entries => {
      const target = entries.at(-1).isIntersecting ? 1 : 0;
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      if (level === target) return;
      const from = level;
      const duration = target ? 750 : 6000;
      function startFade() {
        const start = performance.now();
        function fade(now) {
          const t = Math.min(1, Math.max(0, (now - start) / duration));
          // Ease into the fade, then taper the last few percent down to silence.
          level = target
            ? from + (1 - from) * (1 - Math.cos(Math.PI * t)) / 2
            : from * (1 - t * t) ** 3;
          update(level);
          if (t < 1) frame = requestAnimationFrame(fade);
        }
        frame = requestAnimationFrame(fade);
      }
      if (target) startFade();
      else hold = setTimeout(startFade, 1200);
    }, { rootMargin: margin + 'px 0px' }).observe(element);
  };
  play.stop = stop;
  play.stopPreview = () => {
    for (const name of ['level-up', 'mastery', 'win', 'jackpot', 'peel']) stop(name);
  };
  window.addEventListener('pagehide', stopAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAll();
  });

  // Callers can await the end of a cue before starting another track.
  async function play(name, rate = 1, delay = 0, channel = name, remix) {
    const audio = document.querySelector('audio[data-effect="' + name + '"]');
    if (!audio || document.hidden) return;
    const volume = levels[name] ?? 1;
    stop(channel);
    unlock();
    if (!context) {
      audio.currentTime = 0;
      audio.volume = .55 * volume;
      audio.playbackRate = rate;
      return new Promise(resolve => {
        const start = () => audio.play().catch(done);
        const timer = delay ? setTimeout(start, delay * 1000) : null;
        function done() {
          clearTimeout(timer);
          audio.removeEventListener('ended', done);
          audio.removeEventListener('error', done);
          if (voices.get(channel) === cancel) voices.delete(channel);
          resolve();
        }
        function cancel() {
          audio.pause();
          done();
        }
        voices.set(channel, cancel);
        audio.addEventListener('ended', done);
        audio.addEventListener('error', done);
        if (!delay) start();
      });
    }
    const start = context.currentTime + delay;
    // A replay or dismissal can arrive while the first download is still in flight.
    let source;
    const cancel = () => source?.stop();
    voices.set(channel, cancel);
    try {
      if (!clips.has(name)) {
        clips.set(name, fetch(audio.src)
          .then(response => response.arrayBuffer())
          .then(data => context.decodeAudioData(data)));
      }
      const buffer = await clips.get(name);
      if (voices.get(channel) !== cancel) return;
      // A blocked automatic delivery must not replay when a later tap unlocks audio.
      const blocked = context.state === 'suspended' && !navigator.userActivation?.isActive;
      if (blocked || document.hidden || context.currentTime - start > .55) {
        voices.delete(channel);
        return;
      }
      source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = remix ? remix(context, buffer) : buffer;
      source.playbackRate.value = rate;
      gain.gain.value = .6 * volume;
      source.connect(gain).connect(context.destination);
      await new Promise(resolve => {
        source.onended = resolve;
        source.start(Math.max(context.currentTime, start));
      });
      if (voices.get(channel) === cancel) voices.delete(channel);
    } catch {
      if (voices.get(channel) === cancel) voices.delete(channel);
      clips.delete(name);
    }
  }
  return play;
})();
