// Decode on demand, with one active voice per channel. A gesture unlocks audio
// for effects that land later, such as a jackpot or a charm level change.
window.playSiteSound = (() => {
  const clips = new Map();
  const voices = new Map();
  const levels = { ball: .75, 'mail-air': .65, mail: .65 };
  let context;

  function unlock() {
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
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
  play.stop = stop;
  play.stopPreview = () => {
    for (const name of ['level-up', 'mastery', 'win', 'jackpot', 'peel']) stop(name);
  };
  window.addEventListener('pagehide', stopAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAll();
  });

  async function play(name, rate = 1, delay = 0, channel = name) {
    const audio = document.querySelector('audio[data-effect="' + name + '"]');
    if (!audio || document.hidden) return;
    const volume = levels[name] ?? 1;
    stop(channel);
    unlock();
    if (!context) {
      audio.currentTime = 0;
      audio.volume = .55 * volume;
      audio.playbackRate = rate;
      const start = () => audio.play().catch(() => {});
      const timer = delay ? setTimeout(start, delay * 1000) : null;
      voices.set(channel, () => {
        clearTimeout(timer);
        audio.pause();
      });
      if (!delay) start();
      return;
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
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.value = .6 * volume;
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        if (voices.get(channel) === cancel) voices.delete(channel);
      };
      source.start(Math.max(context.currentTime, start));
    } catch {
      if (voices.get(channel) === cancel) voices.delete(channel);
      clips.delete(name);
    }
  }
  return play;
})();
