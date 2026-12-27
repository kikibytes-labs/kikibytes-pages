// The painted heart remains the fallback. Render the lit facets only on a color change.
(() => {
  const projection = document.querySelector('.home-page .projection');
  if (!projection || !Element.prototype.animate) return;
  const scene = projection.parentElement;
  const palettes = [
    // Name, hue at the crown and base, highlight color for the projector.
    ['Aqua', 201, 170, '#46fff5'],
    ['Strawberry', 332, 357, '#ff639d'],
    ['Lime', 142, 79, '#baff4b'],
    ['Nebula', 225, 316, '#c892ff'],
    ['Peach', 5, 46, '#ffac68'],
    ['Sapphire', 246, 200, '#6fbbff'],
    ['Mint', 173, 137, '#5affc7'],
    ['Bubblegum', 287, 343, '#ff83ed'],
    ['Sunset', 325, 402, '#ff9657'],
    ['Glacier', 187, 221, '#a3faff'],
    ['Ruby', 355, 369, '#ff5957'],
    ['Aurora', 153, 262, '#73f5ff'],
    ['Rainbow', 0, 300, '#fff4d5'],
    ['Amber', 14, 46, '#ffc33a']
  ];

  function render([name, crown, base]) {
    const layer = document.createElement('canvas');
    layer.className = 'crystal-heart';
    layer.width = 896;
    layer.height = 928;
    layer.setAttribute('aria-hidden', 'true');
    const ctx = layer.getContext('2d');
    if (!ctx) return null;
    ctx.scale(2, 2);
    ctx.translate(-384, -288);
    const color = (hue, light) => 'hsl(' + hue + ' 100% ' + light + '%)';
    function gradient(x, y, width, height, stops) {
      const fill = ctx.createLinearGradient(x, y, x + width, y + height);
      stops.forEach((stop, i) => fill.addColorStop(i / (stops.length - 1), stop));
      return fill;
    }

    // Draw the projected top, left and front planes in back-to-front order.
    function cube(x, y, w, h, depth, lift, hue, warmth) {
      const shade = color(hue + 9, 25);
      const rim = color(hue - 6, 77);
      const bright = color(hue, 94);
      const light = 42 + warmth * 22;
      ctx.save();
      ctx.translate(x, y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      function plane(points, fill, edge) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = edge;
        ctx.stroke();
      }
      plane([[0,0],[-depth,-lift],[-depth,h-lift],[0,h]],
        gradient(-depth, 0, depth, h, [color(hue, 46), shade, color(hue, 45)]), rim);
      plane([[0,0],[-depth,-lift],[w-depth,-lift],[w,0]],
        gradient(-depth, -lift, w, lift, [bright, color(hue, 66), rim]), bright);
      plane([[0,0],[w,0],[w,h],[0,h]],
        gradient(0, 0, w * .35, h, [color(hue, light + 10), color(hue, light - 3), color(hue - 8, light + 5)]), rim);
      // The inset face leaves a rounded bevel along each seam.
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(2.2, 2.2, w - 4.4, h - 4.4, 5);
      else ctx.rect(2.2, 2.2, w - 4.4, h - 4.4);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = gradient(0, 0, w * .35, h, ['#ffffff84', '#ffffff0d', '#22054546']);
      ctx.stroke();
      // Thin polished edges catch light from the lamp and the projector.
      ctx.strokeStyle = bright;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(1, h * .78);
      ctx.lineTo(1, 5);
      ctx.quadraticCurveTo(1, 1, 6, 1);
      ctx.lineTo(w * .91, 1);
      ctx.stroke();
      ctx.fillStyle = gradient(0, 0, w * .8, h * .52, ['#ffffff5c', '#ffffff00']);
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(w * .69, 2);
      ctx.quadraticCurveTo(w * .46, h * .32, 2, h * .75);
      ctx.fill();
      ctx.restore();
    }

    const rows = [
      ' ## ## ',
      '#######',
      '#######',
      ' ##### ',
      '  ###  ',
      '   #   '
    ];
    // Draw the farthest blocks first so neighboring faces occlude one another.
    const width = 50;
    for (let row = rows.length - 1; row >= 0; row--) {
      const y = 322 + Math.min(row, 3) * 58 + Math.max(row - 3, 0) * 48;
      for (let col = rows[row].length - 1; col >= 0; col--) {
        if (rows[row][col] === ' ') continue;
        const x = 618 + (col - 3.5) * width;
        const mix = name === 'Rainbow' ? (col + row * .65) / 8 : row / 5;
        const hue = crown + (base - crown) * mix + (col - 3) * 2;
        const warmth = Math.max(0, 1 - Math.hypot(col - 3, row - 2.72) / 3.6);
        cube(x, y, width + .5, row < 3 ? 58.3 : 48.3, 28, row < 3 ? 15 : 11, hue, warmth);
      }
    }
    cube(548, 651, 21, 23, 9, 6, base, .65);
    cube(632, 665, 16, 18, 8, 5, base, .45);
    cube(590, 694, 22, 24, 10, 6, base, .7);
    const core = ctx.createRadialGradient(604, 508, 4, 604, 508, 124);
    core.addColorStop(0, '#ffffffbe');
    core.addColorStop(.43, '#ffffff37');
    core.addColorStop(1, '#ffffff00');
    ctx.fillStyle = core;
    ctx.fillRect(480, 384, 248, 248);
    // A soft halo follows the silhouette without tinting the cat or the blue beam.
    ctx.globalCompositeOperation = 'destination-over';
    ctx.shadowColor = color((crown + base) * .5, 60);
    ctx.shadowBlur = 38;
    ctx.drawImage(layer, 384, 288, 448, 464);
    return layer;
  }

  let current = palettes[palettes.length - 1];
  let remaining = [];
  let heart = render(current);
  if (!heart) return;
  projection.before(heart);
  let previous;
  const press = projection.querySelector('.button-press');
  const paw = press.querySelector('.pressing-paw');
  function pressButton(start, contact) {
    // Flex only the sleeve below the lapel. Paw and cap travel together behind the rim.
    const duration = contact + 330;
    const travel = [
      { offset: 0, y: start, easing: 'cubic-bezier(.35,0,.55,.93)' },
      { offset: contact / duration, y: 24, easing: 'ease-out' },
      { offset: (contact + 52) / duration, y: 26, easing: 'cubic-bezier(.3,0,.18,1)' },
      { offset: 1, y: 0 }
    ];
    press.animate([
      { opacity: start ? 1 : 0 }, { offset: .05, opacity: 1 },
      { offset: .9, opacity: 1 }, { opacity: 0 }
    ], duration);
    press.querySelector('.sleeve').animate(travel.map(({ y, ...frame }) => ({
      ...frame, transform: 'translateY(604px) scaleY(' + (1 + y / 56) + ') translateY(-604px)'
    })), duration);
    paw.animate(travel.map(({ y, ...frame }) => ({
      ...frame, transform: 'translateY(' + y + 'px)'
    })), duration);
    projection.querySelector('.switch-light').animate([
      { opacity: 0 }, { opacity: .8, offset: .19 }, { opacity: 0 }
    ], { delay: contact - 25, duration: 310, easing: 'ease-out' });
  }

  function finishSweep() {
    for (const effect of projection.getAnimations({ subtree: true })) effect.cancel();
    heart.getAnimations().forEach(animation => animation.cancel());
    previous?.remove();
  }
  function keepVisibleColor() {
    // If the next press interrupts a sweep, retain the colors above the scan line.
    const progress = heart.getAnimations()[0]?.effect.getComputedTiming().progress;
    if (!previous?.isConnected || progress == null) return;
    const height = Math.round(heart.height * Math.min(1, 1.03 - 1.06 * progress));
    if (height <= 0) return;
    const ctx = heart.getContext('2d');
    ctx.save();
    ctx.resetTransform();
    ctx.shadowColor = 'transparent';
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, heart.width, height);
    ctx.drawImage(previous, 0, 0, heart.width, height, 0, 0, heart.width, height);
    ctx.restore();
  }
  reducedMotionQuery.addEventListener('change', finishSweep);
  const label = 'Press the button';
  addIllustrationButton(scene, 'experiment', label, button => {
    // A second tap picks up from the current height, even mid-release.
    const transform = getComputedStyle(paw).transform;
    const start = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).f;
    keepVisibleColor();
    finishSweep();
    if (!remaining.length) remaining = shuffledRound(palettes, current);
    current = remaining.shift();
    const [name, , , highlight] = current;
    const next = render(current);
    if (!next) return label;
    // One cue keeps the switch, cable current and color sweep in sync.
    const contact = reducedMotionQuery.matches ? 0 : Math.round(148 - 3.5 * start);
    window.playSiteSound?.('heart', reducedMotionQuery.matches ? 1.2 : 1, contact / 1000);
    previous = heart;
    heart = next;
    projection.before(heart);
    scene.dataset.tone = name.toLowerCase();
    projection.setAttribute('color', highlight);
    button.setAttribute('aria-label', label + '. Now glowing ' + name);
    if (reducedMotionQuery.matches) {
      previous.remove();
    } else {
      pressButton(start, contact);
      const sweep = { delay: contact + 285, duration: 745, easing: 'cubic-bezier(.33, 0, .35, 1)', fill: 'backwards' };
      const reveal = heart.animate([
        { clipPath: 'inset(103% 0 0)' }, { clipPath: 'inset(-3% 0 0)' }
      ], sweep);
      const old = previous;
      reveal.onfinish = () => old.remove();
      projection.querySelector('.cable').animate([
        { strokeDashoffset: 28, opacity: 0 },
        { strokeDashoffset: 0, opacity: 1, offset: .18 },
        { strokeDashoffset: -94, opacity: 1, offset: .87 },
        { strokeDashoffset: -105, opacity: 0 }
      ], { delay: contact, duration: 310 });
      projection.querySelector('.beam').animate([
        { opacity: 0 }, { opacity: .85, offset: .22 }, { opacity: .33, offset: .61 }, { opacity: 0 }
      ], { delay: contact + 200, duration: 950 });
      projection.querySelector('.scan').animate([
        { transform: 'translate(584px,765px) scaleX(.38)', opacity: 0 },
        { transform: 'translate(591px,716px) scaleX(.47)', opacity: .96, offset: .1 },
        { transform: 'translate(603px,420px) scaleX(1)', opacity: .88, offset: .7 },
        { transform: 'translate(603px,274px) scaleX(.88)', opacity: 0 }
      ], sweep);
    }
    return name + '!';
  });
})();
