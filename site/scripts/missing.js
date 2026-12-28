// The lens and the trail run independently, even if both are tapped together.
(() => {
  const scene = document.querySelector('.error-page .lab-scene');
  if (!scene || !Element.prototype.animate) return;

  const lens = document.createElement('div');
  lens.className = 'search-lens';
  lens.setAttribute('aria-hidden', 'true');
  const detail = scene.querySelector('.studio-scene').cloneNode();
  detail.removeAttribute('class');
  detail.alt = '';
  const reflection = document.createElement('span');
  lens.append(detail, reflection);
  scene.append(lens);

  const steps = [...scene.querySelectorAll('.print-steps use')];
  const main = scene.closest('main');
  const home = main.querySelector('.lab-return');
  const lolo = home.querySelector('.return-lolo');
  const eyes = lolo.querySelector('.lolo-eyes');
  const result = document.createElement('span');
  result.className = 'sr-only';
  result.setAttribute('role', 'status');
  home.append(result);
  let reveal;
  const svg = tag => document.createElementNS(steps[0].namespaceURI, tag);
  const trail = svg('svg');
  trail.classList.add('return-trail');
  trail.setAttribute('aria-hidden', 'true');

  function clearTrail() {
    clearTimeout(reveal);
    window.playSiteSound?.stop('scurry');
    window.playSiteSound?.stop('peek');
    result.textContent = '';
    for (const part of [...steps, lolo, eyes]) {
      part.getAnimations().forEach(animation => animation.cancel());
    }
    trail.replaceChildren();
    trail.remove();
  }

  window.addEventListener('resize', () => {
    if (trail.isConnected) clearTrail();
  });
  reducedMotionQuery.addEventListener('change', () => {
    clearTrail();
    for (const part of [detail, reflection]) {
      part.getAnimations().forEach(animation => animation.cancel());
    }
  });

  function inspect() {
    if (lens.getAnimations({ subtree: true }).length) return;
    window.playSiteSound?.('zoom');
    if (reducedMotionQuery.matches) {
      reflection.animate([{ opacity: .65 }, { opacity: .65 }], 650);
      return;
    }
    // Both ends match the painting exactly. Never crossfade two different
    // magnifications or restart mid-zoom when the glass is tapped again.
    detail.animate([
      { opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.32,0,.22,1)' },
      { opacity: 1, transform: 'scale(1.45)', offset: .39 },
      { opacity: 1, transform: 'scale(1.45)', offset: .58, easing: 'cubic-bezier(.48,0,.26,1)' },
      { opacity: 1, transform: 'scale(1)' }
    ], 1550);
    reflection.animate([
      { translate: '-23% 0', opacity: 0 },
      { translate: '0 0', opacity: .68 },
      { translate: '23% 0', opacity: 0 }
    ], { delay: 130, duration: 890, easing: 'ease-in-out' });
  }

  // Continue from the last desk print, skirting the copy and both links.
  function layTrail() {
    const bounds = main.getBoundingClientRect();
    const start = steps.at(-1).getScreenCTM();
    const deskWidth = Math.hypot(start.a, start.c);
    const deskHeight = Math.hypot(start.b, start.d);
    const x = start.e - bounds.left;
    const y = start.f - bounds.top;
    const button = home.getBoundingClientRect();
    const left = button.left - bounds.left;
    const bottom = home.parentElement.getBoundingClientRect().bottom - bounds.top;
    const path = svg('path');
    const mobile = matchMedia('(max-width: 700px)').matches;
    const end = left + button.width * .5 + 20;
    const lane = bottom + (mobile ? 26 : 32);
    if (mobile) {
      const edge = bounds.width * .968;
      path.setAttribute('d', `M${x} ${y} C${x + 85} ${y + 8} ${edge} ${y - 30} ${edge} ${y + 68}
        V${lane - 50} Q${edge} ${lane} ${edge - 48} ${lane}
        Q${end + 22} ${lane + 8} ${end} ${bottom}`);
    } else {
      const turn = x + scene.clientWidth * .34;
      const curve = Math.min(bounds.height - 24, Math.max(y + 68, lane));
      const radius = (curve - y) / 2;
      path.setAttribute('d', `M${x} ${y} H${turn - radius} a${radius} ${radius} 0 0 1 0 ${2 * radius}
        C${x - 180} ${curve} ${end + 60} ${lane + 27} ${end} ${bottom}`);
    }

    // Start with the desk print's actual size and perspective. As the trail
    // leaves the painting, narrow the stride along with the footprints.
    const scale = Math.min(28, bounds.width * (mobile ? .043 : .03)) / 50;
    const length = path.getTotalLength();
    const stride = Math.max(scale * 100, length / 24);
    const prints = [];
    let distance = 0;
    for (let i = 1; ; i++) {
      const taper = Math.min(1, i / 6);
      const sx = deskWidth + (scale - deskWidth) * taper;
      const sy = deskHeight + (scale - deskHeight) * taper;
      distance += stride + Math.max(0, sx - scale) * 54;
      if (distance > length - stride * .52) break;
      const point = path.getPointAtLength(distance);
      const next = path.getPointAtLength(distance + 1);
      const angle = Math.atan2(next.y - point.y, next.x - point.x) * 180 / Math.PI + 90;
      const side = i % 2 ? -6 : 6;
      const foot = svg('g');
      foot.setAttribute('transform', `translate(${point.x} ${point.y}) scale(${sx} ${sy}) rotate(${angle}) translate(${side} 0)`);
      const print = svg('use');
      print.setAttribute('href', '#paw-print');
      foot.append(print);
      trail.append(foot);
      prints.push(print);
    }
    main.append(trail);
    return prints;
  }

  function follow() {
    if (lolo.getAnimations().length) return;
    const still = reducedMotionQuery.matches;
    let delay = 0;
    const duration = 2550;
    const peek = .17;
    if (!still) {
      const prints = layTrail();
      for (const step of steps) {
        step.animate([
          {}, { fill: '#fff', transform: 'scale(1.14)', offset: .24 }, {}
        ], { delay, duration: 460 });
        delay += 145;
      }
      for (const print of prints) {
        print.animate([
          { opacity: 0, transform: 'scale(1.18)' },
          { opacity: 1, transform: 'scale(.94)', offset: .09 },
          { opacity: 1, transform: 'scale(1)', offset: .2 },
          { opacity: .8, transform: 'scale(1)', offset: .48 },
          { opacity: 0, transform: 'scale(1)' }
        ], { delay, duration: 730 });
        delay += 89;
      }
      // Let the ears peek out first, then lean out to see who followed.
      lolo.animate([
        { translate: '0 -100%', easing: 'ease-out' },
        { translate: '0 -65%', offset: .1 },
        { translate: '0 -65%', offset: peek, easing: 'cubic-bezier(.2,.75,.3,1)' },
        { translate: '0 0', transform: 'rotate(0)', offset: .34, easing: 'ease-in-out' },
        { translate: '4px 0', transform: 'rotate(-10deg)', offset: .49, easing: 'ease-in-out' },
        { translate: '0 0', transform: 'rotate(0)', offset: .67 },
        { translate: '0 0', transform: 'rotate(0)', offset: .82, easing: 'ease-in' },
        { translate: '0 -100%' }
      ], { delay, duration });
      eyes.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.12)' }, { transform: 'scaleY(1)' }],
        { delay: delay + 1640, duration: 180 });
    }
    // Match the patter to the trail length as it wraps around the page.
    window.playSiteSound?.('scurry', still ? 1 : Math.min(1.4, Math.max(.75, 1700 / delay)));
    window.playSiteSound?.('peek', 1, still ? 0 : (delay + duration * peek) / 1000);
    lolo.animate([
      { opacity: 1 }, { opacity: 1 }
    ], { delay, duration }).onfinish = clearTrail;
    reveal = window.setTimeout(() => {
      result.textContent = 'You found Lolo, the lab assistant!';
    }, delay);
  }

  addIllustrationButton(scene, 'lens-target', 'Take a closer look', inspect);
  addIllustrationButton(scene, 'trail-target', 'Follow the prints', follow);
})();
