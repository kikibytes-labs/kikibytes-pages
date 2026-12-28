// Shared by the lab notebook and Skitch's passport. The lower corner lifts
// first, then the crease straightens as it approaches the binding.
function turnPaper({ pages, front, reverse, single, forward, opening = false, binding, channel, finish }) {
  const still = reducedMotionQuery.matches || !pages.animate;
  if (!opening || navigator.userActivation?.isActive) {
    const delay = still ? 0 : (opening ? .145 : 0) + (single ? .05 : .08);
    window.playSiteSound?.('notebook-page', 1, delay, channel);
  }
  if (still) return null;
  const left = !single && !forward;
  const dir = left ? -1 : 1;
  const w = pages.clientWidth / (single ? 1 : 2);
  const h = pages.clientHeight;
  const motions = [];
  const animate = (el, frames, timing) => {
    const motion = el.animate(frames, { ...timing, fill: 'both' });
    motions.push(motion);
    return motion;
  };
  const curl = document.createElement('div');
  curl.className = 'paper-curl';
  curl.setAttribute('aria-hidden', 'true');
  const light = document.createElement('div');
  curl.append(light);
  const shadow = document.createElement('div');
  shadow.className = 'paper-shadow';
  shadow.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('div');
  shadow.append(shade);
  let margin;
  if (single) {
    margin = document.createElement('div');
    margin.className = 'paper-margin';
    margin.setAttribute('aria-hidden', 'true');
    reverse = document.createElement('div');
    reverse.className = 'paper-verso';
    margin.append(reverse);
    pages.append(margin);
  } else if (binding) {
    pages.append(binding);
  }
  reverse.append(curl);
  curl.classList.toggle('on-left', left);
  shadow.classList.toggle('on-left', left);
  shadow.classList.toggle('single', single);
  pages.append(shadow);

  const frontFrames = [], backFrames = [], highlights = [], shadows = [];
  const timing = {
    duration: single ? 545 : 640,
    delay: opening ? 145 : 0,
    easing: 'cubic-bezier(.3,.08,.36,1)'
  };
  // Extend the free edges beyond the paper so they cast a soft shadow.
  const cut = (top, bottom, pad = 0) => {
    const edge = left ? w + pad : -pad;
    const delta = (top-bottom) * pad / h;
    const start = left ? w-top-delta : top+delta;
    const end = left ? w-bottom+delta : bottom-delta;
    return `polygon(${edge}px ${-pad}px, ${start}px ${-pad}px, ${end}px ${h+pad}px, ${edge}px ${h+pad}px)`;
  };
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = single && !forward ? 1 - i/steps : i/steps;
    // On a phone, sweep the fold past the binding.
    const overhang = single ? .12 * w * t ** 3 : 0;
    // Keep the top corner near the book as the lower corner peels up.
    const curlDepth = (single ? .21 : .16) * (1-t);
    const top = w * (1-t) * (1 + curlDepth * (1-t)) - overhang;
    const bottom = w * (1-t) * (1 - curlDepth * t) - overhang;
    const angle = dir * Math.atan((top-bottom) / h);
    const lift = Math.sin(t * Math.PI);
    const rotation = `rotate(${2 * angle}rad)`;
    // Both sides meet at the same line, including the light along its edge.
    frontFrames.push({ clipPath: cut(top, bottom), zIndex: 1 });
    const x = dir * top * (1 + Math.cos(2 * angle));
    const y = dir * top * Math.sin(2 * angle);
    backFrames.push({
      clipPath: cut(w-top, w-bottom, 36 * lift),
      transform: `translate(${x}px, ${y}px) ${rotation}`,
      transformOrigin: left ? '0 0' : '100% 0',
      boxShadow: `inset ${-dir*12}px 0 16px -7px #a8693440,
        ${-dir*6*lift}px ${5*lift}px ${15*lift}px rgba(58,27,9,${.26*lift})`,
      zIndex: 3
    });
    const opacity = Math.min(1, lift * 2.4);
    highlights.push({ transform: `translateX(${-dir*top}px) rotate(${-angle}rad) scaleX(${dir})`, opacity });
    shadows.push({ transform: `translateX(${dir*top}px) rotate(${angle}rad) scaleX(${dir})`, opacity });
  }
  if (binding && !single) {
    // Follow the crease across the spine without fading metal through paper.
    const covered = left ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
    animate(binding, [
      { clipPath: covered, offset: 0 },
      { clipPath: covered, offset: .81 },
      { clipPath: 'inset(0 0% 0 0%)' }
    ], { ...timing, easing: 'linear' });
  }
  animate(front, frontFrames, timing);
  animate(reverse, backFrames, timing);
  animate(light, highlights, timing);
  const last = animate(shade, shadows, timing);
  last.onfinish = finish;
  return () => {
    last.onfinish = null;
    for (const motion of motions) motion.cancel();
    binding?.remove();
    margin?.remove();
    curl.remove();
    shadow.remove();
  };
}
