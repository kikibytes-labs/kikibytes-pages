// Render on a separate layer so glass, reflections and trails never mask Kiki or Lolo.
// The same projector coordinates work for Home, milestone wins and collection thumbnails.
function rareHeartRenderer(canvas, palette, geometry, brush, { thumbnail = false } = {}) {
  const [name, , , highlight] = palette;
  const ctx = canvas.getContext('2d');
  const res = canvas.width / 515;
  ctx.setTransform(res, 0, 0, res, -347 * res, -219 * res);
  const { cube, gradient, hue: blockHue } = brush(ctx);
  const blocks = name === 'Supernova' ? geometry.map(({ row, col, shape }) => ({ row, col, shape })) : geometry;

  function poly(pts, fill, stroke, width = 1) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  function star(x, y, r, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = tint;
    ctx.shadowBlur = 13;
    poly([[0, -r * 1.3], [r * .23, -r * .23], [r, 0], [r * .23, r * .23], [0, r * 1.3], [-r * .23, r * .23], [-r, 0], [-r * .23, -r * .23]], '#fff', tint, 1.5);
    ctx.restore();
  }

  function orb(x, y, r, colors) {
    const g = ctx.createRadialGradient(x - r * .38, y - r * .38, 1, x, y, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = g;
    ctx.fill();
  }

  function cloud(x, y, width, height, ink, rotation = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(width, height);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, ink);
    g.addColorStop(1, ink.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function orbit(t, front) {
    const a = t * .91 + .15, rx = 211, ry = 77, pi = Math.PI, begin = front ? 0 : pi;
    const opacity = ctx.globalAlpha;
    ctx.save();
    ctx.translate(606, 458);
    ctx.rotate(-.35);
    // Draw one continuous line of constant apparent thickness at the bends.
    ctx.globalAlpha = opacity * (front ? 1 : .76);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, begin, begin + pi);
    const track = gradient(-rx, 0, rx * 2, 0, ['#8196ff', '#84f0ff', '#e3faff', '#ffddf4', '#ff9bd9', '#908cff']);
    for (const [width, ink] of [[12, '#6939ef35'], [7, '#9d86ff76'], [3.8, track], [1.5, '#fcffffc4']]) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    const point = (theta, offset = 0) => {
      const c = Math.cos(theta), s = Math.sin(theta), len = Math.hypot(ry * c, rx * s);
      return [rx * c + offset * ry * c / len, ry * s + offset * rx * s / len];
    };
    for (let k = 0; k < 2; k++) {
      const theta = a + pi * k, z = Math.sin(theta);
      // Draw each comet tail as a pair of continuous curves split at the horizon.
      const len = k ? .61 : .83;
      const head = point(theta), end = point(theta - len);
      const base = Math.floor(theta / pi) * pi;
      for (const split of [base - pi, base]) {
        const from = Math.max(theta - len, split), to = Math.min(theta, split + pi);
        if (from >= to || (Math.sin((from + to) / 2) > 0) !== front)
          continue;
        const tint = k ? '#80faff' : '#ffc3a2';
        const trace = ctx.createLinearGradient(...end, ...head);
        for (const [p, color] of [[0, tint + '00'], [.49, tint + '36'], [.83, tint + 'e1'], [1, '#fff8cc']])
          trace.addColorStop(p, color);
        const edge = (i, side) => {
          const v = from + (to - from) * i / 28;
          const u = 1 - (theta - v) / len;
          return point(v, side * u * u * (k ? 6 : 8));
        };
        ctx.beginPath();
        for (let i = 0; i <= 28; i++)
          ctx.lineTo(...edge(i, 1));
        for (let i = 28; i >= 0; i--)
          ctx.lineTo(...edge(i, -1));
        ctx.closePath();
        ctx.fillStyle = trace;
        ctx.fill();
      }
      if ((z > 0) !== front)
        continue;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(...head);
      const r = (k ? 10.4 : 16.8) + z * 3.4;
      cloud(0, 0, r * 1.56, r * 1.56, k ? '#41feffac' : '#ffad64ab');
      orb(0, 0, r, k ? ['#fff', '#75eeff', '#4086fd', '#443698'] : ['#fff7c8', '#ffc673', '#ff8749', '#e3396b', '#71205b']);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, pi * 2);
      ctx.clip();
      ctx.rotate(k ? -.43 : .33);
      if (!k)
        for (const [y, dy, w, ink] of [[-.4, .28, .16, '#fff1b3b3'], [.02, .32, .22, '#cb275d8a'], [.35, .27, .12, '#ffd994d9']]) {
          ctx.beginPath();
          ctx.moveTo(-r, y * r);
          ctx.quadraticCurveTo(0, (y + dy) * r, r, y * r);
          ctx.strokeStyle = ink;
          ctx.lineWidth = w * r;
          ctx.stroke();
        }
      cloud(-r * .42, -r * .45, r * .62, r * .4, k ? '#feffffba' : '#fff8ccba');
      ctx.restore();
    }
    ctx.restore();
  }

  function galaxy(t) {
    ctx.save();
    ctx.beginPath();
    for (const { shape: [x, y, w, h] } of blocks)
      ctx.roundRect(x + 1.8, y + 1.8, w - 3.6, h - 3.6, 3.2);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(610, 454);
    ctx.rotate(.49 + .08 * Math.cos(t * .51));
    ctx.scale(1, .55);
    for (let i = 0; i < 2; i++)
      for (let k = 0; k < 33; k++) {
        const d = 9 + 6.2 * k, a = i * Math.PI + t * .18 + Math.log(1 + d * .09) * 1.83;
        const x = d * Math.cos(a), y = d * Math.sin(a);
        const width = 21 + k * .53;
        cloud(x, y, width * 1.9, width, i ? '#ae4ff946' : '#247fff4c', a + 1);
        cloud(x + 4 * Math.sin(k), y + 4 * Math.cos(k), width, width * .54, i ? '#ff72c855' : '#29efff54', a + 1);
      }
    cloud(0, 0, 84, 45, '#e97fffaa');
    cloud(0, 0, 42, 23, '#ffe4c3d9');
    ctx.restore();
    star(610, 454, 11 + 3 * Math.cos(t * 2), '#ffcbff');
  }
  // Individual hot cores seen through the glass on the assembled heart.
  function fireGlass(x, y, w, h, r, c, t, amount) {
    if (amount < .01)
      return;
    const seed = r * 2.614 + c * 3.81;
    const spin = t * 1.36 + seed, phase = t * 1.78 + seed * 2.55;
    const pulse = .5 + .5 * Math.sin(spin);
    const edge = Math.hypot(c - 3, r - 2) > 2;
    const flame = edge ? '#ff43ca' : '#ff6535';
    ctx.save();
    ctx.globalAlpha *= amount;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.roundRect(3, 3, w - 6, h - 6, 4);
    ctx.clip();
    ctx.fillStyle = gradient(0, 0, w * .44, h, ['#1a054759', '#5f003538', '#28005a9b']);
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'screen';
    const cx = w * (.5 + .16 * Math.cos(spin)), cy = h * (.52 + .16 * Math.sin(phase * .69));
    cloud(cx, cy, w * .67, h * .6, flame + 'cd', spin);
    cloud(cx, cy, w * .38, h * .29, (edge ? '#ffa0ef' : '#ffea7e') + 'eb', spin);
    for (let j = 0; j < 2; j++) {
      const a = spin + Math.PI * j;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-3, 1);
      ctx.bezierCurveTo(7, 1, 16, -14 + 4 * Math.sin(phase), w * .78, 8 * Math.cos(phase));
      ctx.bezierCurveTo(16, -7 + 3 * Math.sin(phase), 9, 6, -3, 1);
      ctx.fillStyle = gradient(0, 0, 33, 0, ['#fff6aece', flame + '92', flame + '00']);
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 4; i++) {
      const v = (t * .2 + i * .248 + seed) % 1;
      const u = 1 - v;
      ctx.fillStyle = 'rgba(255,243,198,' + (.87 * Math.sin(Math.PI * u)) + ')';
      ctx.fillRect(7 + (w - 15) * (.5 + .42 * Math.sin(i * 3.92 + seed + u)), h * u, 2.1, 2.1);
    }
    if (pulse > .34)
      star(cx, cy, (pulse - .34) * 9, edge ? '#ff9dff' : '#ffd474');
    ctx.restore();
  }
  // Map the original blocks to a second, hollow heart. A pair of cubic arcs
  // gives the top a deep cleft and leaves space for the stellar core.
  const outline = [];
  if (name === 'Supernova') {
    let length = 0;
    function curve(a, b, c, d, s) {
      for (let i = 0; i < 72; i++) {
        const u = i / 71, v = 1 - u;
        const sample = k => v * v * v * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u * u * u * d[k];
        const x = 607 + s * sample(0), y = sample(1), last = outline.at(-1);
        if (last)
          length += Math.hypot(x - last.x, y - last.y);
        outline.push({ x, y, length });
      }
    }
    const notch = [0, 366], a = [66, 270], b = [176, 303], end = [176, 391], d = [176, 468], e = [74, 536], point = [0, 605];
    curve(notch, a, b, end, 1);
    curve(end, d, e, point, 1);
    curve(point, e, d, end, -1);
    curve(end, b, a, notch, -1);
    const sorted = blocks.slice().sort((a, b) => Math.atan2(a.col - 3, 1.9 - a.row) - Math.atan2(b.col - 3, 1.9 - b.row));
    sorted.forEach((block, i) => block.dest = outline.find(p => p.length >= ((i + 13) % sorted.length) / sorted.length * length));
  }

  function step(u) { return .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u))); }

  function state(t) {
    const age = t % 5.6;
    const g = (peak, w) => Math.exp(-(((age - peak) / w) ** 2));
    const charge = step((age - .36) / .79) * (1 - step((age - 1.12) / .41));
    const blast = g(1.39, .28), heat = g(1.75, .64);
    const open = step((age - 1.22) / .7) * (1 - step((age - 2.67) / .76));
    const wave = Math.max(0, Math.min(1, (age - 1.15) / 1.54));
    return { age, charge, blast, heat, open, wave };
  }

  function trail(x, y, angle, len, width, tint, shine) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    poly([[-len, 0], [-3, -width], [2, 0], [-3, width]], gradient(-len, 0, len, 0, [tint + '00', tint + '7c', shine]), null);
    ctx.restore();
  }

  function corona(t) {
    const { age, charge, blast, heat, open, wave } = state(t);
    ctx.save();
    ctx.translate(607, 454);
    const size = 1 - .41 * charge;
    cloud(0, 0, 219 * size, 162 * size, '#cc207ee3');
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = .8 - .62 * open;
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4 + t * .06;
      const r = (143 + Math.sin(i * 7.44) * 25 + heat * 39) * size;
      const k = Math.cos(a) * r, l = Math.sin(a) * r * .77;
      trail(k, l, Math.atan2(l, k) + .11, r, 5 + i % 7, '#ff4654', '#ffe3a500');
    }
    if (charge > .01) {
      ctx.globalAlpha = charge;
      for (let j = 0; j < 16; j++) {
        const a = j * 2.4 + charge * .71;
        const d = 194 - 136 * charge + Math.sin(j * 2.9) * 15;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * .75;
        trail(x, y, Math.atan2(y, x) + Math.PI - .38, 42, 2.4, '#c967ff', '#fffad6');
        star(x, y, 3 + j % 5, '#ffc181');
      }
    }
    if (open > .01) {
      ctx.save();
      ctx.globalAlpha = open;
      ctx.scale(1, .76);
      ctx.rotate(age * .86);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(2 * Math.PI / 3);
        for (let j = 0; j < 16; j++) {
          const a = .13 * j, r = 9 + 7.9 * j;
          cloud(r * Math.cos(a), r * Math.sin(a), 17 + j * 2.1, 12 + j * 1.21, i % 2 ? '#ff7a1f95' : '#e52eff82', a + .68);
        }
      }
      ctx.restore();
      ctx.globalAlpha = open;
      for (let j = 0; j < 90; j++) {
        const a = 2.4 * j + t * .08, d = 22 + 114 * ((j * .618) % 1);
        const x = Math.cos(a) * d, y = Math.sin(a) * d * .66;
        ctx.fillStyle = 'rgba(255,244,210,' + (.55 + .4 * Math.cos(j + t * 5)) + ')';
        ctx.fillRect(x, y, 1.1 + j % 3, 1.1 + j % 3);
      }
    }
    ctx.restore();
  }

  function novaBlock(t, b) {
    const { age, charge, heat } = state(t);
    const { row, col, shape: [x, y, w, h, depth, lift], dest } = b;
    const dx = x + w / 2 - 607, dy = y + h / 2 - 454, dist = Math.hypot(dx, dy);
    const a = step((age - 1.15 - .00048 * dist) / .63);
    const z = step((age - 2.78 - .00066 * dist) / .72);
    const f = a * (1 - z);
    const closing = step((age - .5) / .68) * (1 - a);
    const pop = Math.sin(f * Math.PI);
    const normal = 1 - .63 * closing;
    const rot = .52 * closing + pop * (z > 0 ? -.33 : .42);
    const bx = dx * normal * (1 - f) + (dest.x - 607) * f;
    const by = dy * normal * (1 - f) + (dest.y - 454) * f;
    const xp = 607 + bx * Math.cos(rot) - by * Math.sin(rot);
    const yp = 454 + bx * Math.sin(rot) + by * Math.cos(rot);
    const scale = 1 - .65 * closing - .79 * f + .046 * Math.exp(-(((age - 3.7) / .16) ** 2));
    const shade = 408 - dist * .86 + Math.sin(2.6 * t + col - row) * 8 + heat * 30;
    ctx.save();
    ctx.translate(xp, yp);
    ctx.rotate(rot + f * .78);
    ctx.scale(scale, scale);
    cube(-w * .5, -h * .5, w, h, depth, lift, shade, .57 - dist * .008 - .44 * charge, .22 * closing + .5 * f + .21 * heat);
    fireGlass(-w * .5, -h * .5, w, h, row, col, t, (1 - f) * (1 - closing) * .9);
    ctx.restore();
    if (f > .01) {
      ctx.save();
      ctx.globalAlpha = f;
      const size = 6 + 3 * Math.sin(4 * t + col * 4 + row);
      cloud(xp, yp, 22, 22, '#ff98f4bb');
      star(xp, yp, size * 1.5, '#fff2d6');
      ctx.restore();
    }
  }

  function flare(t) {
    const { age, charge, blast, heat, open, wave } = state(t);
    if (open > 0) {
      ctx.save();
      ctx.globalAlpha = open;
      ctx.beginPath();
      for (const { x, y } of outline)
        ctx.lineTo(x, y);
      ctx.closePath();
      for (const [w, color] of [[20, '#ed26c350'], [10, '#f756b0af'], [4.3, '#fff7d3']]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      for (let j = 0; j < 2; j++) {
        const lead = step((age - 1.75) / 1.02) * .5;
        const { x, y } = outline[Math.round((j ? 1 - lead : lead) * (outline.length - 1))];
        star(x, y, 12, '#ffe198');
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(607, 454);
    const energy = Math.sin(wave * Math.PI) ** .72;
    if (energy > .01) {
      const radius = 15 + 181 * (1 - (1 - wave) ** 4);
      ctx.save();
      ctx.scale(1, .775);
      const g = ctx.createRadialGradient(0, 0, radius * .57, 0, 0, radius * 1.1);
      for (const [p, col] of [[0, '#ffa90000'], [.42, '#ff265e16'], [.71, '#fd5c4842'], [.81, '#ffeba6be'], [.85, '#fff4ced1'], [1, '#a025fd00']])
        g.addColorStop(p, col);
      ctx.globalAlpha = .66 * energy * (1 - step((wave - .24) / .39));
      ctx.fillStyle = g;
      ctx.fillRect(-220, -220, 440, 440);
      ctx.restore();
      for (let j = 0; j < 40; j++) {
        const a = j * 2.39996 + wave * .12, k = (j * 13 % 31) / 31;
        const d = (141 + 60 * k) * (1 - (1 - wave) ** (4 + k));
        const x = Math.cos(a) * d, y = Math.sin(a) * d * .755;
        ctx.globalAlpha = energy * (1 - .85 * open);
        trail(x, y, Math.atan2(y, x), d * (1 - wave) * .85, 2 + 4 * k, j % 2 ? '#ff8136' : '#ff4a9b', '#fff5cc');
        if (j % 3 === 1)
          star(x, y, 4 + 5 * k, '#ffb368');
      }
      ctx.globalAlpha = 1;
    }
    const power = blast * 1.06 + .15 * open + .26 * heat;
    const radius = 60 + 50 * power - 16 * charge;
    cloud(0, 0, radius * 1.15, radius, '#ff7737ed');
    ctx.globalCompositeOperation = 'screen';
    ctx.save();
    ctx.rotate(-.14 + .14 * Math.sin(t * 1.7) + .55 * open);
    for (let i = 0; i < 12; i++) {
      const len = Math.min(145, (i % 3 === 0 ? 79 : 35) * (1 + power - .5 * charge));
      ctx.rotate(Math.PI / 6);
      poly([[0, -4 - 10 * power], [len, 0], [0, 4 + 10 * power]], gradient(0, 0, len, 0, ['#fffefd', '#ffda80dc', '#ff6f2500']));
    }
    ctx.restore();
    cloud(0, 0, 155 + 52 * blast, 5 + 6 * blast, '#fff6e6ff');
    const size = 21 + 20 * power - 10 * charge + 3 * Math.sin(3 * t);
    ctx.rotate(.15 * Math.cos(t * 1.7) + .55 * open);
    star(0, 0, size, '#ffef93');
    ctx.rotate(Math.PI / 4);
    star(0, 0, size * .62, '#ffefbe');
    ctx.restore();
  }

  function polished(x, y, w, h, c, r, t) {
    const yaw = Math.sin(t * .91 + .27), pitch = Math.sin(t * 1.35 - .76);
    const slope = .22 + .11 * yaw;
    const horizon = 448 + 64 * pitch + (x - 608) * slope + 6 * Math.cos(c * .97 + r * .86 + t);
    const mirror = ctx.createLinearGradient(x, horizon - 185, x - 370 * slope, horizon + 185);
    for (const [p, ink] of [
      [0, '#f8a51a'], [.10, '#ffce39'], [.24, '#ffeb8c'], [.307, '#fff3a1'], [.312, '#fffef1'],
      [.382, '#fff6b4'], [.394, '#ffe25c'], [.479, '#ffcd31'], [.496, '#fff07c'],
      [.502, '#b96006'], [.532, '#e78306'], [.545, '#ffc42c'], [.576, '#ffdd5b'], [.585, '#ec8903'],
      [.72, '#ffbe24'], [.81, '#ffeb7c'], [.827, '#fff9ba'], [.88, '#fff8ad'], [.91, '#ffda35'], [1, '#fa9c0a']
    ])
      mirror.addColorStop(p, ink);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 3.7, y + 3.7, w - 7.4, h - 7.4, 1.2);
    ctx.clip();
    ctx.fillStyle = mirror;
    ctx.fillRect(x, y, w, h);
    // A pair of reflected light panels travels across the faces of the bars.
    const sx = 600 + 176 * yaw + (y - 455) * .4 + 4 * Math.cos(c + r * .5);
    const boxes = ctx.createLinearGradient(sx - 260, y, sx + 245, y - 202);
    for (const [p, ink] of [[0, '#fffbda00'], [.12, '#fff29c00'], [.124, '#ffffffba'], [.164, '#fff6a855'], [.17, '#fff69300'], [.36, '#ffbb0000'], [.41, '#db760238'], [.42, '#fc9b0055'], [.434, '#fff9b4cc'], [.499, '#fffffff1'], [.505, '#fffdeb22'], [.519, '#fff9d711'], [.524, '#fffce0f2'], [.55, '#fff7c881'], [.558, '#fac03100'], [.79, '#f59b0307'], [.81, '#fcad1738'], [.825, '#fffec880'], [.87, '#fff4a300'], [1, '#ffffff00']])
      boxes.addColorStop(p, ink);
    ctx.fillStyle = boxes;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    // The bevel catches the light at a different angle from the mirror.
    const line = gradient(x, y + 9 * yaw, w * .89, h, ['#ffffff', '#ffbd22', '#fffad5', '#ec9200', '#ffe575']);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 3.6, y + 3.6, w - 7.2, h - 7.2);
    ctx.fillStyle = gradient(x, y, 0, h, ['#fffbea80', '#fff4aa00', '#ffad00a3']);
    ctx.fillRect(x + 1, y + 1, 2.5, h - 2);
  }

  function pulsePath(x) {
    const pts = [[393, 454], [444, 454], [467, 433], [484, 454], [518, 454], [541, 488], [577, 338], [614, 558], [650, 406], [668, 454], [707, 454], [731, 424], [747, 454], [820, 454]];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1], [c, d] = pts[i];
      if (x <= c)
        return b + (d - b) * (x - a) / (c - a);
    }
    return 454;
  }

  function traceLine(at) {
    const power = step(at / .24) * (1 - step((at - .97) / .34));
    if (!power)
      return;
    const limit = 393 + 427 * step((at - .12) / .92);
    ctx.save();
    ctx.globalAlpha = power;
    ctx.beginPath();
    for (let x = Math.max(393, limit - 325); x < limit; x += 2)
      ctx.lineTo(x, pulsePath(x));
    ctx.lineTo(limit, pulsePath(limit));
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [w, col] of [[22, '#3258ff78'], [11, '#06edffa6'], [5, '#ffffff']]) {
      ctx.strokeStyle = gradient(limit - 325, 0, 325, 0, [col.slice(0, 7) + '00', col, col]);
      ctx.lineWidth = w;
      ctx.stroke();
    }
    const y = pulsePath(limit);
    cloud(limit, y, 36, 36, '#61ffffee');
    star(limit, y, 14, '#85ffff');
    ctx.restore();
  }

  function shutter(at, b) {
    const { shape: [x, y, w, h] } = b;
    const X = x + w / 2, Y = y + h / 2, dx = X - 618, dy = Y - 460;
    let u, size, px, py, spin = 0;
    if (name === 'Overdrive') {
      const hit = .12 + .92 * Math.acos(1 - 2 * (X - 393) / 427) / Math.PI;
      u = (at - hit + .042) / .28;
      if (u <= 0)
        return false;
      if (u >= 1)
        return true;
      const k = 1 - (1 - u) ** 3 + .17 * Math.sin(u * Math.PI) ** 2;
      px = X;
      py = pulsePath(X) + (Y - pulsePath(X)) * k;
      size = k;
    } else {
      const d = Math.hypot(dx, dy);
      u = (at - .72 - d * .00073) / .45;
      if (u <= 0)
        return false;
      if (u >= 1)
        return true;
      const k = 1 - (1 - u) ** 3 + .11 * Math.sin(u * Math.PI) ** 2;
      px = 618 + dx * k;
      py = 460 + dy * k - 22 * Math.sin(u * Math.PI) ** 2;
      size = step(u / .85);
      spin = .32 * Math.sign(dx) * (1 - k);
    }
    ctx.globalAlpha = step(u / .24);
    ctx.translate(px, py);
    ctx.rotate(spin);
    ctx.scale(size, size);
    ctx.translate(-X, -Y);
    return true;
  }

  function coin(at) {
    if (at <= 0 || at > .96)
      return;
    const u = step(at / .78), y = 685 - 319 * (1 - (1 - u) ** 3) + 91 * u ** 6;
    const s = step(at / .34) * (1 - step((at - .73) / .23));
    const phase = u * 2 * Math.PI, wide = Math.abs(Math.cos(phase));
    ctx.save();
    ctx.translate(605, y);
    ctx.rotate(.29 * Math.sin(phase));
    ctx.scale(s, s);
    cloud(0, 0, 153, 138, '#ffbe1ad9');
    for (let j = 0; j <= 8; j++) {
      ctx.beginPath();
      ctx.ellipse((j - 4) * 2.1 * Math.abs(Math.sin(phase)), 0, Math.max(1, 81 * wide), 81, 0, 0, Math.PI * 2);
      ctx.fillStyle = gradient(0, -81, 0, 162, ['#fffad1', '#ffab0b', '#ffe476', '#b35b06', '#ffac03']);
      ctx.fill();
    }
    ctx.translate(8.4 * Math.abs(Math.sin(phase)), 0);
    ctx.scale(Math.max(.008, wide), 1);
    for (const [r, colors] of [[79, ['#ffa814', '#fff6ad', '#ffd235', '#fffbbe', '#fd9404']], [69, ['#af6209', '#ffca35', '#fff4a8']], [64, ['#ffd541', '#ffec9d', '#ffac09', '#ffde44']]]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = gradient(-61, -40, 112, 100, colors);
      ctx.fill();
    }
    for (const layer of [4, 0])
      for (const b of blocks) {
        const x = (b.col - 3.5) * 13, y = (b.row - 3) * 13;
        ctx.fillStyle = layer ? '#b56607' : '#fff7c5';
        ctx.fillRect(x, y + layer, 13.9, 13.9);
      }
    star(-57, -49, 15, '#fff2a6');
    ctx.restore();
  }

  function glints(at) {
    const s = .75;
    for (let i = 0; i < 16; i++) {
      const u = (at - s - .028 * (i % 4)) / .44;
      if (u < 0 || u >= 1)
        continue;
      const a = i * 2.4, d = 1 - (1 - u) ** 3, dx = Math.cos(a), dy = Math.sin(a);
      const x = 605 + 212 * d * dx, y = 455 + 170 * d * dy;
      ctx.save();
      ctx.globalAlpha = Math.sin(u * Math.PI);
      trail(x, y, Math.atan2(dy * .8, dx), 81 * (1 - u), 5, '#ff9e12', '#ffffcc');
      star(x, y, 6 + i % 6, '#fff1a8');
      ctx.restore();
    }
  }

  function flashCut(x, y, s) {
    if (s < .03)
      return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    cloud(0, 0, 47, 36, '#ffbf37b9');
    cloud(0, 0, 70, 4, '#fffdcd');
    ctx.save();
    ctx.rotate(.57);
    star(0, 0, 9, '#ffde6a');
    ctx.restore();
    star(0, 0, 18, '#fff1ab');
    ctx.restore();
  }

  function goldSweep(t) {
    ctx.save();
    const phase = ((t + .155) % 3.52);
    const u = step(phase / 1.06);
    if (u > 0 && u < 1) {
      const cx = 246 + 710 * u;
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const line = ctx.createLinearGradient(cx - 97, 453, cx + 97, 535);
      for (const [p, ink] of [[0, '#ffbd2200'], [.21, '#fff3a02a'], [.32, '#fff2a08f'], [.37, '#fffde1b9'], [.49, '#fffffff7'], [.51, '#fffef9df'], [.6, '#fff5b51f'], [.66, '#fff9cb03'], [.68, '#fffce79a'], [.71, '#fffffd90'], [.75, '#fff9c921'], [1, '#ffaf0000']])
        line.addColorStop(p, ink);
      ctx.fillStyle = line;
      ctx.fillRect(385, 292, 430, 366);
      ctx.restore();
      for (const [x, y, size] of [[444, 380, .98], [543, 496, .77], [594, 640, .93], [544, 323, 1.27], [693, 437, 1.12], [742, 322, .96], [792, 495, 1.29]]) {
        const d = x - cx + (y - 494) * .423;
        flashCut(x, y, size * Math.exp(-(d * d) / 4100));
      }
    } else if (phase > 1.06) {
      for (const [x, y, at] of [[743, 322, 1.65], [493, 544, 2.4], [643, 378, 3.06]]) {
        const d = (phase - at) / .154;
        flashCut(x, y, .78 * Math.exp(-d * d));
      }
    }
    ctx.restore();
  }

  function lift(t, b, number) {
    const { shape: [x, y, w, h], col: c, row: r } = b;
    const X = x + w / 2, Y = y + h / 2;
    const dx = X - 607, dy = Y - 452, dist = Math.hypot(dx, dy);
    const side = c === 3 ? (r % 2 ? 1 : -1) : Math.sign(c - 3);
    let px, py, angle, scale, twist;
    if (name === 'Holographic') {
      // The centre leads each row by a fraction, keeping the two lobes together.
      const u = Math.max(0, Math.min(1, (t - .18 - (5 - r) * .101 - Math.abs(c - 3) * .024) / .63));
      if (u === 0)
        return false;
      if (u === 1)
        return true;
      const k = 1 - (1 - u) ** 2.3;
      const flare = Math.sin(u * Math.PI) ** 2;
      px = 604 + (X - 604) * k + side * Math.abs(c - 3) * 6 * flare;
      py = 703 + (Y - 703) * step(u);
      angle = (c - 3) * .075 * flare;
      scale = .065 + .935 * step(u);
      ctx.globalAlpha = step(u / .23);
      trail(px, py, Math.atan2(py - 696, px - 604), 54 * flare + .001, 5 * flare, ['#a398ff', '#8fffff', '#ffb0fe'][c % 3], '#fffaff');
    } else if (name === 'Cosmic') {
      // Opposing arms rise on the paths of the orange and blue moons.
      const u = (t - .16 - Math.floor(number * .5) * .036) / .81;
      if (u <= 0)
        return false;
      if (u >= 1)
        return true;
      const strand = number % 2 === 0 ? 1 : -1;
      const a = 6.1 * u - .9, k = step((u - .42) / .58), width = 12 + 156 * step(u / .77);
      const tx = 605 + strand * width * Math.cos(a), ty = 740 - 293 * step(u / .8) + strand * width * .28 * Math.sin(a);
      px = tx + (X - tx) * k;
      py = ty + (Y - ty) * k;
      scale = .085 + .915 * step((u - .22) / .78);
      angle = strand * .84 * (1 - k);
      ctx.globalAlpha = step(u / .18);
      if (u < .78) {
        const ink = strand > 0 ? '#ffb89b' : '#82dfff';
        const size = 10 * (1 - k);
        cloud(px, py, 2.2 * size, 2.2 * size, ink + 'c9');
      }
    } else {
      // Crystals bud off a central prism and catch the light as they lock in.
      const u = (t - .56 - dist * .00154) / .54;
      if (u <= 0)
        return false;
      if (u >= 1)
        return true;
      const f = 1 - (1 - u) ** 2.6;
      const p = f + .13 * Math.sin(Math.PI * u) ** 2;
      px = 611 + dx * p;
      py = 452 + dy * p - 26 * Math.sin(Math.PI * u) ** 2;
      angle = side * (1 - step(u)) * .78;
      scale = .14 + .86 * step(u);
      ctx.globalAlpha = step(u / .2);
      const g = Math.sin(Math.PI * u) ** 2;
      if (g > .04)
        trail(px, py, Math.atan2(py - 452, px - 611), dist * .36 * g + .01, 5 * g, '#82caff', '#f9ffff');
    }
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.translate(-X, -Y);
    return true;
  }

  function ascent(t) {
    const fade = step(t / .23) * (1 - step((t - .72) / .64));
    if (fade <= 0)
      return;
    ctx.save();
    ctx.globalAlpha = fade;
    cloud(606, 705, 82, 24, highlight + 'b5');
    if (name === 'Holographic') {
      const u = step(t / .79);
      // Shimmering sheets of foil split from a single shaft of projected light.
      const inks = ['#8f86ff', '#64e6ff', '#bcfff9', '#ffe3ff', '#ff9bff', '#986bff'];
      for (const [j, ink] of inks.entries()) {
        const bend = (j - 2.5) * 60;
        const y = 701 - 365 * u + Math.abs(bend) * .28;
        const x = 608 + bend * u;
        ctx.beginPath();
        ctx.moveTo(595, 708);
        ctx.bezierCurveTo(597, 712 - 200 * u, x - 42 * u, y + 93 * u, x - 38 * u, y);
        ctx.lineTo(x + 38 * u, y);
        ctx.bezierCurveTo(x + 40 * u, y + 90 * u, 615, 712 - 200 * u, 615, 708);
        ctx.fillStyle = gradient(604, 710, 0, y - 711, [ink + '00', ink + 'ab', ink + '54', ink + '00']);
        ctx.fill();
        if (t > .15 && t < .79)
          star(x, y + 16, 8 * Math.sin(Math.PI * u), ink);
      }
    } else if (name === 'Cosmic') {
      for (const side of [-1, 1]) {
        const ink = side === 1 ? '#ffac7d' : '#73edff';
        const tip = Math.min(1, Math.max(0, (t - .12) / .81)), base = Math.min(1, Math.max(0, (t - .61) / .81));
        if (tip <= 0 || base === 1)
          continue;
        const track = u => {
          const a = 6.1 * u - .9, w = 12 + 156 * step(u / .77);
          return [605 + .885 * side * w * Math.cos(a), 454 + .885 * (286 - 293 * step(u / .8) + side * w * .28 * Math.sin(a))];
        };
        const [endX, endY] = track(tip);
        ctx.save();
        ctx.globalAlpha = fade * step(tip / .18);
        ctx.shadowColor = ink;
        ctx.shadowBlur = 12;
        ctx.lineJoin = ctx.lineCap = 'round';
        const [sx, sy] = track(base);
        const hue = gradient(sx, sy, endX - sx, endY - sy, [ink + '00', ink + '5a', ink + '9f', ink]);
        ctx.beginPath();
        for (let n = 0; n <= 46; n++)
          ctx.lineTo(...track(base + (tip - base) * n / 46));
        ctx.lineWidth = 5;
        ctx.strokeStyle = hue;
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = gradient(sx, sy, endX - sx, endY - sy, [ink + '00', ink, '#ffffff']);
        ctx.stroke();
        star(endX, endY, 10, ink);
        ctx.restore();
      }
    } else {
      const u = step((t - .07) / .53), cy = 701 - 249 * u;
      const power = step(t / .29) * (1 - step((t - .55) / .42));
      if (u > 0 && u < 1) {
        ctx.save();
        ctx.globalAlpha *= Math.sin(u * Math.PI);
        poly([[586, 708], [610, cy], [627, 708]], gradient(600, cy, 0, 710 - cy, ['#fff', '#8ceaff9c', '#ea95ff14']));
        ctx.restore();
      }
      cloud(610, cy, 124, 118, '#578affbc');
      ctx.save();
      ctx.translate(610, cy);
      ctx.scale(power, power);
      ctx.rotate((1 - u) * 1.7);
      const top = [0, -74], bot = [0, 76], l = [-44, 0], r = [44, 0], a = [-17, 5], b = [17, 5];
      for (const [j, pts] of [[l, top, a], [a, top, b], [b, top, r], [l, a, bot], [a, b, bot], [b, r, bot]].entries()) {
        const ink = ['#55b4ff', '#ffffff', '#a1faff', '#8ceaff', '#b59bff', '#5676fb'][j];
        poly(pts, gradient(-25, -37, 52, 92, ['#f0ffff', ink, '#4489ff']), '#edffff', 2.2);
      }
      star(0, -68, 19, '#93ffff');
      ctx.restore();
      if (t > .5 && t < 1.18) {
        const s = (t - .5) / .68;
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6 + .13;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const reach = 202 * (1 - (1 - s) ** 3);
          trail(610 + reach * dx, 453 + .74 * reach * dy, Math.atan2(dy * .74, dx), reach * (1 - s), 6 * Math.sin(s * Math.PI), i % 2 ? '#6ecaff' : '#e4bbff', '#ffffff');
        }
      }
    }
    ctx.restore();
  }
  // Build the special projection from separate pieces. The lens is at y=720.
  function cast(t, b, number) {
    if (name === 'Overdrive' || name === 'Golden')
      return shutter(t, b);
    if (name !== 'Supernova')
      return lift(t, b, number);
    const { shape: [x, y, w, h], col: c, row: r } = b;
    const ctr = x + w * .5, cy = y + h * .5, side = c < 3 ? -1 : c > 3 ? 1 : r % 2 ? 1 : -1;
    const dist = Math.hypot(ctr - 610, cy - 454);
    const delay = .79 - dist * .0026;
    const f = Math.min(1, Math.max(0, (t - delay) / .53));
    if (f === 0)
      return false;
    if (f === 1)
      return true;
    const q = step(f), arc = Math.sin(Math.PI * f), tilt = f * 2 * Math.PI + number * 2.4;
    const X = 607 + (ctr - 607) * q + Math.sin(tilt) * arc * 49;
    const Y = 455 + (cy - 455) * q + arc * Math.cos(tilt) * 46;
    const turn = side * arc * 1.02;
    const size = .08 + .92 * q + .125 * arc * arc;
    ctx.globalAlpha = step(f / .3);
    if (f < .85) {
      const tail = Math.min(92, Math.hypot(X - 607, Y - 455)) * (1 - step(f / .85));
      trail(X, Y, Math.atan2(Y - 455, X - 607), tail, 6 * arc, highlight, '#ffffff');
    }
    ctx.translate(X, Y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    ctx.translate(-ctr, -cy);
    return true;
  }

  function sourceLight(t) {
    if (name === 'Overdrive')
      return;
    if (name === 'Golden')
      return coin(t);
    if (name === 'Holographic' || name === 'Cosmic' || name === 'Diamond')
      return ascent(t);
    const gain = step(t / .28) * (1 - step((t - .84) / .58));
    if (gain < .001)
      return;
    const tint = highlight;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = gain;
    cloud(599, 712, 88, 25, tint + 'd8');
    const limit = 454;
    const top = 700 - (700 - limit) * step((t - .02) / .49);
    const beam = gradient(600, 714, 0, top - 714, ['#fff2', tint + '74', tint + '35', tint + '00']);
    const span = 48 * gain;
    poly([[583, 715], [600 - span, top], [600 + span, top], [617, 715]], beam);
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      for (let j = 0; j <= 54; j++) {
        const v = j / 54, y = 694 + (top - 694) * v;
        const x = 600 + s * (13 + v * span) * Math.sin(9 * v - t * 13);
        ctx.lineTo(x, y);
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = beam;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
    cloud(607, top, 67, 63, '#ff5148ff');
    star(607, top, 28, tint);
    ctx.restore();
  }

  function sheen(x, y, w, h, t, c, r) {
    const u = c - 3, v = r - 2;
    const theta = .41 + .42 * Math.sin(t * .72) + u * .11;
    const shift = Math.sin(t * .91) * 109 + 38 * Math.cos(t * 1.03 + v * .83) + 17 * Math.sin(t * .94 + u * .86);
    const angle = theta + Math.sin(t * .58 + v * .45) * .32;
    const d = 210;
    const k = 1 + .15 * Math.sin(t * .73 + v);
    const f = (x + w / 2 - 618) * Math.cos(theta) + (y + h / 2 - 452) * Math.sin(theta);
    const start = shift - f;
    const vx = Math.cos(angle), vy = Math.sin(angle);
    const g = ctx.createLinearGradient(x + w / 2 + (start - d) * vx, y + h / 2 + (start - d) * vy, x + w / 2 + (start + d * k) * vx, y + h / 2 + (start + d * k) * vy);
    const colors = [[0, '#7438ea'], [.1, '#497bff'], [.2, '#66f4fd'], [.26, '#d4fff7'], [.32, '#76a0ff'], [.39, '#7043ec'], [.45, '#eb73f6'], [.5, '#ffc5e4'], [.525, '#fffce5'], [.56, '#9efffa'], [.635, '#4dd7ff'], [.74, '#6751ed'], [.81, '#c19eff'], [.91, '#ffb2fa'], [1, '#8be8ff']];
    for (const [p, color] of colors)
      g.addColorStop(p, color);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 1.6, y + 1.5, w - 3.3, h - 3.1, 4);
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = gradient(x, y, -4, h, ['#ffffff38', '#ffffff00', '#4515ac54']);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = gradient(x, y, w * .86, h * .78, ['#ffffffe6', '#ffffff26', '#ffffff00', '#ffffff00', '#bffaff40']);
    ctx.fillRect(x, y, w, h);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff99';
    ctx.beginPath();
    ctx.moveTo(x + 2.6, y + h * .55);
    ctx.lineTo(x + 2.6, y + 3);
    ctx.lineTo(x + w * .68, y + 3);
    ctx.stroke();
    ctx.strokeStyle = '#e3ffff85';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + h - 2.5);
    ctx.lineTo(x + w - 2.5, y + h - 2.5);
    ctx.lineTo(x + w - 2.5, y + h * .82);
    ctx.stroke();
    ctx.restore();
  }

  function gold(x, y, w, h, c, r, t) {
    // Continuous reflections across the block faces with separately lit chamfers.
    const d = 28, l = r < 3 ? 15 : 11, u = .5 + .5 * Math.cos(t * .86 + c * .65 + r * .34);
    const ambient = gradient(435, 307, 164, 334, ['#ffda53', '#fff0a1', '#ffce39', '#ffbf22', '#ffe171', '#ffc136']);
    const left = gradient(x - d, y - l - 5 + 9 * Math.sin(t * 1.26 + r), -d * .85, h * 1.55, ['#fff6aa', '#ffbe19', '#d37103', '#ffdb4e', '#fff7ab', '#ffad0a', '#cd6504']);
    const top = gradient(x - d + 8 * Math.sin(t * 1.76 + c * .83), y - l, w + d, l, ['#ffcb36', '#fff3a0', '#fffff2', '#ffdc58', '#ffb113', '#ffe774', '#fffde7']);
    const rim = '#f4a321';
    poly([[x, y], [x - d, y - l], [x - d, y + h - l], [x, y + h]], left, rim, 1.7);
    poly([[x, y], [x - d, y - l], [x + w - d, y - l], [x + w, y]], top, '#fff2a5', 1.8);
    poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ambient, rim, 1.7);
    const m = 4;
    poly([[x, y], [x + w, y], [x + w - m, y + m], [x + m, y + m]], '#fff3a6');
    poly([[x, y], [x + m, y + m], [x + m, y + h - m], [x, y + h]], '#ffe96f');
    poly([[x, y + h], [x + m, y + h - m], [x + w - m, y + h - m], [x + w, y + h]], '#e49510');
    poly([[x + w, y], [x + w - m, y + m], [x + w - m, y + h - m], [x + w, y + h]], '#f9b914');
    const face = gradient(x, y, w * .27, h, ['#fff3ac', '#ffdc4c', '#ffcc35', '#ffbf19', '#ffe46a']);
    ctx.save();
    ctx.globalAlpha *= .35 + u * .4;
    ctx.fillStyle = face;
    ctx.fillRect(x + m, y + m, w - 2 * m, h - 2 * m);
    ctx.restore();
    ctx.strokeStyle = '#fff9cba5';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + m + .5, y + m + .5, w - 2 * m - 1, h - 2 * m - 1);
  }

  function cutEdges(x, y, w, h, r, c, t) {
    const d = 28, l = r < 3 ? 15 : 11;
    const phase = t * 1.79 - .68 * c + .55 * r;
    function plane(points, center, inks, base) {
      const [a, b, e, f] = points;
      const mid = (p, q) => [(p[0] + q[0]) * .5, (p[1] + q[1]) * .5];
      const m = mid(a, b), n = mid(e, f);
      const faces = [[a, m, center], [m, b, center], [b, e, center], [e, n, center], [n, f, center], [f, a, center]];
      for (let i = 0; i < faces.length; i++) {
        const facets = faces[i];
        const light = Math.max(0, Math.cos(phase + base + i * 1.31)) ** 10;
        const [a, b, p] = facets;
        const ink = gradient(...a, p[0] - a[0], p[1] - a[1], [inks[i], inks[i], base < 1 ? '#416ed5' : '#b1ecff']);
        poly(facets, ink, '#d5fbff9e', .87);
        if (light > .02)
          poly(facets, 'rgba(255,255,255,' + light * (base < 1 ? .49 : .8) + ')');
      }
      poly(points, null, '#e5fcffe0', 1.3);
    }
    ctx.save();
    ctx.translate(x, y);
    const lt = [-d, -l], o = [0, 0];
    plane([lt, [-d, h - l], [0, h], o], [-d * .48, h * .43 - l * .47], ['#81dfff', '#2350bc', '#3849af', '#64bdff', '#167bdf', '#99f5ff'], .28);
    plane([lt, [w - d, -l], [w, 0], o], [w * .55 - d * .46, -l * .46], ['#a7abff', '#f8feff', '#84dfff', '#ddf9ff', '#88c5ff', '#b9fbff'], 2.9);
    ctx.restore();
  }

  function facets(x, y, w, h, r, c, t) {
    cutEdges(x, y, w, h, r, c, t);
    ctx.save();
    ctx.translate(x + 1.1, y + 1.1);
    ctx.scale(w - 2.2, h - 2.2);
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const tilt = .037 * Math.sin(r * 3.8 + c * 5.1);
    const table = [[.21 + tilt, .21], [.78, .18 - tilt], [.78 - tilt, .75], [.18, .74 + tilt]];
    const tones = ['#ffffffda', '#2895efa8', '#464ce5ab', '#86f1ffc7'];
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      const p = table[i], q = table[n], a = corners[i], b = corners[n];
      const u = Math.max(0, Math.cos(t * 2.1 - c * .91 + r * .65 + i * 1.57)) ** 10;
      const mid = [(a[0] + b[0]) * .5, (a[1] + b[1]) * .5];
      poly([a, p, mid], tones[(i + c + r) % 4], '#edffffab', .018);
      poly([mid, q, b], tones[(i + 2 + r) % 4], '#edffffab', .018);
      poly([mid, p, q], gradient(...p, q[0] - p[0], q[1] - p[1], ['#ffffffcc', '#a2ecff86', '#939bff97']), '#ffffffa1', .017);
      if (u > .02)
        poly([a, b, q, p], 'rgba(255,255,255,' + u * .76 + ')');
    }
    const v = .5 + .5 * Math.sin(t * 1.38 + c * .94 - r * .7);
    poly(table, gradient(.22, .2, .44, .56, ['#ffffff', '#b1f6ff', 'hsl(' + (196 + v * 26) + ' 100% ' + (59 + 18 * v) + '%)', '#c4baff']), '#f2ffffcc', .02);
    poly([table[0], table[1], table[3]], 'rgba(255,255,255,' + (.12 + v * .25) + ')');
    ctx.restore();
  }

  function arc(x1, y1, x2, y2, t, power, seed) {
    if (power < .02)
      return;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.ceil(len / 16);
    ctx.save();
    ctx.globalAlpha = Math.min(1, power);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const dz = Math.sin(u * Math.PI) * (Math.sin(t * 17 + j * 23.9 + seed) * 10 + Math.sin(j * 3.25 + t * 9 + seed) * 5);
      ctx.lineTo(x1 + u * (x2 - x1) - (y2 - y1) / len * dz, y1 + u * (y2 - y1) + (x2 - x1) / len * dz);
    }
    for (const [width, ink] of [[11, '#1325e98c'], [6, '#2dfcffc4'], [2.65, '#fff']]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();
  }

  function turbo(t) {
    const p = (t + .43) % 3.45;
    const zap = (time, w) => Math.exp(-(((p - time) / w) ** 2));
    const left = zap(.66, .22), right = zap(1.4, .22), both = zap(2.25, .24);
    const charge = zap(1.04, .29);
    const x = 455 + 305 * Math.max(0, Math.min(1, (p - .64) / .8));
    if (charge > .045 && x > 457) {
      arc(449, 445, x, 435, t, charge, 7);
      star(x, 435, 15 * charge, '#81fcff');
    }
    const energy = Math.max(zap(2.16, .19), zap(2.46, .185));
    arc(449, 445, 760, 445, t, energy, 3);
    arc(450, 445, 760, 445, t, .63 * energy, 1);
    for (const side of [-1, 1]) {
      const surge = (side < 0 ? left : right) + both;
      const x = 605 + side * (154 + 9 * surge), y = 439 - 15 * surge + Math.sin(t * 3.64 + side * .34) * 4;
      arc(x, y - 15, 605 + side * 81, 322, t, .17 + .81 * surge, side);
      arc(x, y + 25, 605 + side * 74, 550, t, .17 + .81 * surge, side * 2);
      bolt(x, y, surge, side);
    }
  }

  function bolt(x, y, surge, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-side, 1);
    ctx.rotate(-.12 - .18 * surge);
    ctx.scale(1 + .14 * surge, 1 + .14 * surge);
    cloud(0, 0, 62, 82, '#20faffe8');
    const pts = [[0, -61], [38, -61], [8, -11], [37, -11], [-24, 62], [-9, 8], [-35, 8]];
    ctx.save();
    ctx.translate(0, 5);
    poly(pts, '#fa8527', '#2648b4', 7);
    ctx.restore();
    poly(pts, gradient(3, -56, 0, 119, ['#fff9ba', '#ffe539', '#ffab12']), '#fffddd', 4);
    poly([[-3, -53], [25, -53], [-24, 2]], '#fffcc4');
    poly([[-7, 2], [27, -6], [-16, 45]], '#ffcb16');
    star(31, -58, 4 + surge * 11, '#fff4a1');
    for (let j = 0; j < 3; j++) {
      ctx.save();
      ctx.globalAlpha = surge;
      ctx.rotate((j - 1) * .52 + .1);
      ctx.strokeStyle = '#fff596';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-32, -10);
      ctx.lineTo(-42, -10);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function effect(t, arrival) {
    if (name === 'Overdrive') {
      ctx.globalAlpha = 1;
      if (arrival < 1.31)
        traceLine(arrival);
      const k = step((arrival - .92) / .38);
      if (k > 0) {
        ctx.save();
        ctx.translate(605, 440);
        ctx.scale(k, k);
        ctx.translate(-605, -440);
        turbo(Math.max(0, t - .36));
        ctx.restore();
      }
    }
    if (name === 'Golden') {
      ctx.globalAlpha = 1;
      if (arrival < 1.28)
        glints(arrival);
      if (arrival > .9)
        goldSweep(Math.max(0, t - .1));
    }
    if (name === 'Cosmic') {
      const opacity = ctx.globalAlpha;
      if (opacity > .001)
        galaxy(t);
      ctx.restore();
      ctx.globalAlpha = opacity;
      orbit(t, true);
    }
    if (name === 'Diamond') {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const scan = 260 + ((t * .29 + .18) % 1) * 750;
      ctx.fillStyle = gradient(scan - 46, 480, 92, -47, ['#fff0', '#a4afff44', '#86ffff91', '#ffffffd1', '#ffcefa72', '#f093ff45', '#fff0']);
      ctx.fillRect(385, 286, 455, 360);
      ctx.restore();
    }
    if (name === 'Holographic') {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const cx = 605 + 248 * Math.sin(t * .89 - .31);
      ctx.translate(cx, 465);
      ctx.rotate(.61 + .19 * Math.sin(t * .6));
      ctx.globalAlpha *= .59;
      const glint = gradient(-70, 0, 140, 0, ['#de67ff00', '#ec80ff21', '#ff9fd459', '#ffedb486', '#fffff9b7', '#e6fffe87', '#89ffef70', '#61e3ff31', '#89b9ff00']);
      ctx.fillStyle = glint;
      ctx.fillRect(-70, -345, 140, 690);
      ctx.restore();
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39, phase = (t * .26 + i * .618) % 1, bright = Math.sin(Math.PI * phase) ** 2;
        const x = 605 + Math.cos(a) * (183 + 24 * Math.sin(i * 4)) + Math.sin(i + t) * 6;
        const y = 465 + Math.sin(a) * 128 - phase * 75;
        ctx.save();
        ctx.globalAlpha *= .95 * bright;
        ctx.translate(x, y);
        const size = 5 + 9 * bright;
        ctx.scale(size, size);
        ctx.lineJoin = 'round';
        poly([[0, -1.4], [.28, -.3], [1, 0], [.28, .3], [0, 1.4], [-.28, .3], [-1, 0], [-.28, -.3]], '#edfeff39', i % 2 ? '#a8fbff' : '#f9c3ff', .19);
        ctx.restore();
      }
    }
    if (name === 'Supernova')
      flare(t);
    if (name === 'Holographic' || name === 'Diamond')
      for (const [j, [x, y]] of [[420, 360], [704, 332], [765, 525], [496, 536], [542, 409], [707, 456], [643, 567]].entries()) {
        const wave = name === 'Diamond' ? (.5 + .5 * Math.cos(t * 2.65 - j * 1.84)) ** 8 : (.5 + .5 * Math.sin(t * 2.6 + j * 13.98)) ** 3;
        if (wave > .045)
          star(x, y, 2 + wave * (name === 'Diamond' ? 18 : 16), highlight);
      }
  }
  return (elapsed, still = false) => {
    const arrival = still ? 2 : elapsed;
    const t = still ? (name === 'Supernova' ? 4.2 : .65) : Math.max(0, elapsed - .86);
    ctx.clearRect(347, 219, 515, 533);
    const entering = arrival < 1.5, opacity = step((arrival - .84) / .55);
    ctx.save();
    if (entering)
      sourceLight(arrival);
    if (name === 'Cosmic') {
      ctx.save();
      ctx.globalAlpha = opacity;
      orbit(t, false);
      ctx.restore();
      ctx.save();
      // The collection fits the full cube grid inside the existing orbit.
      if (!thumbnail) {
        ctx.translate(605, 454);
        ctx.scale(.885, .885);
        ctx.translate(-605, -454);
      }
    }
    if (name === 'Supernova') {
      ctx.save();
      ctx.globalAlpha = opacity;
      corona(t);
      ctx.restore();
    }
    for (const [i, b] of blocks.entries()) {
      const { row: r, col: c, shape, warmth } = b;
      if (entering) {
        ctx.save();
        if (!cast(arrival, b, i)) {
          ctx.restore();
          continue;
        }
      }
      const [x, y, w, h] = shape, m = c + r * .62, phase = t * 1.95 + m;
      let hue, light = warmth, shine = 0;
      if (name === 'Overdrive') {
        const p = (t + .43) % 3.45;
        const e = Math.exp(-(((p - .64 - .128 * c) / .20) ** 2)) + Math.exp(-(((p - 2.19 - .085 * Math.abs(r - 2)) / .23) ** 2));
        hue = blockHue(palette, b);
        // Keep the gold pulse saturated while the surrounding blue cubes flash.
        if (hue > 180) {
          hue += Math.sin(phase) * 6 - e * 22;
          light -= .5;
          shine = .59 * e;
        } else {
          light = .22;
          shine = .34 * e;
        }
        ctx.save();
        ctx.translate(0, -7 * e);
      }
      if (name === 'Holographic') {
        hue = 234 + 44 * Math.cos(m * .81 + t * .91);
        light += .55;
        shine = .28;
      }
      if (name === 'Cosmic') {
        hue = 228 + r * 9 + c * 2 + Math.sin(phase * .4) * 9;
        light = .12 * warmth - .99;
        shine = .24 * Math.max(0, Math.cos(m * .96 - t * .67)) ** 3;
      }
      if (name === 'Diamond') {
        hue = 183 + Math.abs(3 - c) * 8 + r * 3;
        light += .55;
        shine = .42;
      }
      if (name === 'Supernova') {
        novaBlock(t, b);
        if (entering)
          ctx.restore();
        continue;
      }
      if (name === 'Golden') {
        gold(x, y, w, h, c, r, t);
        polished(x, y, w, h, c, r, t);
      } else
        cube(...shape, hue, light, shine);
      if (name === 'Overdrive')
        ctx.restore();
      if (name === 'Holographic')
        sheen(x, y, w, h, t, c, r);
      if (name === 'Diamond')
        facets(x, y, w, h, r, c, t);
      if (name === 'Cosmic') {
        for (let j = 0; j < 6; j++) {
          const angle = c * 22.56 + r * 156.71 + j * 67;
          ctx.fillStyle = 'rgba(225,242,255,' + (.58 + .38 * Math.sin(angle + t * 2.2)) + ')';
          ctx.fillRect(x + 6 + Math.abs(Math.sin(angle)) * 36, y + 5 + Math.abs(Math.cos(4 * angle)) * 34, 1.6 + j % 3 * .49, 1.6 + j % 3 * .49);
        }
        if ((c + r * 7) % 3 === 1)
          star(x + w * .53, y + h * .52, 6 + 3 * Math.sin(phase), '#efe1ff');
      }
      if (entering)
        ctx.restore();
    }
    const core = ctx.createRadialGradient(604, 479, 0, 604, 479, 120);
    core.addColorStop(0, name === 'Cosmic' ? '#af7dff44' : name === 'Supernova' ? '#ffffff11' : name === 'Golden' ? '#fffcc01a' : name === 'Holographic' ? '#ffffff27' : name === 'Diamond' ? '#ffffff14' : '#ffffff77');
    core.addColorStop(1, '#ffffff00');
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = core;
    ctx.fillRect(470, 350, 266, 260);
    ctx.restore();
    ctx.globalAlpha = opacity;
    effect(t, arrival);
    ctx.restore();
    return canvas;
  };
}

// Remix the switch recording on demand, retaining at most one cue per heart.
const rareCues = new Map();
function rareHeartCue(context, original, id) {
  if (rareCues.has(id)) return rareCues.get(id);
  const sr = original.sampleRate;
  const out = context.createBuffer(2, Math.round(sr * (id === 5 ? 5.5 : 3.65)), sr);
  const L = out.getChannelData(0), R = out.getChannelData(1), tau = 2 * Math.PI;
  const source = original.getChannelData(0);
  for (let n = 0; n < .264 * sr; n++)
    L[n] = R[n] = source[n] * Math.min(1, (.264 - n / sr) * 63);
  let seed = 781 + id;
  const noise = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 2147483648 - 1; };

  function voice(at, duration, pan, level, tick) {
    const offset = Math.floor(at * sr), len = Math.ceil(duration * sr);
    for (let j = 0; j < len && offset + j < L.length; j++) {
      const u = j / len;
      const amp = level * Math.min(1, j / (sr * .003), (len - j) / (sr * .018));
      const v = tick(j / sr, u) * amp;
      L[offset + j] += v * (1 - .53 * pan);
      R[offset + j] += v * (1 + .53 * pan);
    }
  }

  function wind(at, duration, lo, hi, gain, pan, peak = .62) {
    let a = 0, b = 0;
    voice(at, duration, pan, gain, (t, u) => {
      const cut = lo + (hi - lo) * u * u;
      const v = noise();
      a += (v - a) * Math.min(.91, tau * cut / sr);
      b += (a - b) * tau * cut * .32 / sr;
      const env = u < peak ? u / peak : (1 - u) / (1 - peak);
      return (a - b) * (.5 - .5 * Math.cos(Math.PI * env));
    });
  }

  function hit(at, hz, to, dur, vol, pan = 0) {
    let phase = 0;
    voice(at, dur, pan, vol, (t, u) => {
      phase += tau * (to + (hz - to) * Math.exp(-10 * u)) / sr;
      return Math.exp(-5 * u) * (Math.sin(phase) + .24 * Math.sin(phase * 2));
    });
  }

  function chime(at, f, dur, vol, pan = 0, metal = 0) {
    voice(at, dur, pan, vol, (t, u) => {
      const p = f * t * tau;
      return Math.exp(-5 * u) * (Math.sin(p) + .33 * Math.sin(p * 1.004) + (.29 * Math.sin(p * (2 + .68 * metal)) + .12 * Math.sin(4.12 * p)) * Math.exp(-16 * u));
    });
  }

  function sweep(at, duration, f1, f2, gain, pan) {
    let phase = 0;
    voice(at, duration, pan, gain, (t, u) => {
      phase += tau * f1 * Math.pow(f2 / f1, u) / sr;
      return Math.sin(Math.PI * u) ** 2 * (.74 * Math.sin(phase) + .24 * Math.sin(phase * 2));
    });
  }
  // Air drawn back into the projector, then a different material breaks free.
  wind(.18, .58, 2400, 380, .19, 0, .4);
  if (id === 0) {
    for (let i = 0; i < 11; i++) {
      let at = .46 + i * .068 + .024 * noise();
      hit(at, 1380 + i * 74, 140 + i * 18, .079, .033, i / 6 - .8);
      wind(at, .084, 4700, 700, .19, i / 6 - .8, .14);
    }
    sweep(.45, .49, 125, 620, .057, -.49);
    sweep(.78, .49, 231, 1244, .043, .5);
    hit(1.24, 585, 91, .58, .12);
    wind(1.218, .44, 5100, 186, .29, 0, .09);
    chime(1.29, 739.99, .73, .039);
  } else if (id === 1) {
    wind(.31, 1.36, 610, 3500, .155, 0, .56);
    for (let i = 0; i < 7; i++) {
      const f = [587, 740, 880, 1109, 1318.5, 1760, 2217][i];
      const sign = i % 2 ? 1 : -1;
      sweep(.29 + i * .092, .68, f * .68, f, .022, sign * .65);
      chime(.81 + i * .088, f, 1.12, .021, sign * .48);
    }
    hit(1.2, 480, 148, .47, .062);
  } else if (id === 2) {
    // A quick rim click and three differently damped modes of a spinning coin.
    function clink(at, pitch, pan, level) {
      wind(at, .033, 5400, 1800, level * 1.25, pan, .09);
      voice(at, .38, pan, level, t => {
        const phase = tau * pitch * t;
        return Math.sin(phase) * Math.exp(-15 * t)
          + .54 * Math.sin(phase * 1.52) * Math.exp(-24 * t)
          + .31 * Math.sin(phase * 2.71) * Math.exp(-49 * t);
      });
    }
    clink(.31, 1318.51, -.42, .067);
    clink(.38, 1975.53, -.22, .043);
    clink(.63, 1567.98, .36, .061);
    clink(.71, 2093, .18, .034);
    clink(.91, 1975.53, -.17, .042);
    hit(1.255, 255, 92, .65, .1);
    chime(1.256, 523.25, 1.65, .055, -.26, .64);
    chime(1.271, 1572, 1.21, .023, .32, .85);
    chime(1.305, 1048.5, 1, .027, .2, .47);
  } else if (id === 3) {
    wind(.22, 1.54, 460, 1140, .24, 0, .57);
    sweep(.31, 1.16, 118, 370, .069, -.65);
    sweep(.5, 1.23, 126, 376, .053, .65);
    sweep(.89, 1.57, 740, 363, .023, .26);
    hit(1.22, 394, 82, .94, .097);
    chime(1.29, 1108.73, 1.65, .024, -.5);
    chime(1.52, 1661, 1.32, .016, .5);
  } else if (id === 4) {
    wind(.39, 1.03, 1200, 4300, .12, .04);
    for (let i = 0; i < 14; i++) {
      const f = [1975.5, 1568, 1174.7, 2349.4, 1318.51, 1760, 2637][(i * 4) % 7];
      chime(.55 + i * .058 + .027 * noise(), f, .31 + .36 * i / 14, .015 + .005 * noise(), .7 * noise(), .1);
    }
    chime(1.25, 784, 1.65, .055, .16, .03);
    chime(1.28, 1174.66, 1.48, .038, -.32);
    hit(1.24, 870, 256, .28, .052);
  } else {
    // The collapse starts one second after the switch. Let a chord gather
    // above the projector, leave a breath, then release it with the core.
    wind(.25, .98, 420, 2100, .13, 0);
    const chord = [293.66, 440, 587.33, 739.99];
    chord.forEach((hz, i) => {
      const pan = (i % 2 ? 1 : -1) * .48;
      voice(.4 + i * .14, 1.82 - i * .14, pan, .025, (t, u) => {
        const phase = tau * hz * t;
        const rise = u * u * (3 - 2 * u);
        return Math.sin(Math.PI * u) * ((1 - rise) * Math.sin(phase)
          + rise * Math.sin(2 * phase) + .26 * Math.sin(phase * 3.004));
      });
    });
    wind(1.18, 1.06, 480, 5100, .14, -.25, .83);
    wind(1.32, .91, 690, 3800, .12, .26, .81);
    hit(2.31, 249, 73.42, .73, .15);
    hit(2.32, 440, 146.83, .45, .065);
    wind(2.31, .66, 2950, 170, .26, 0, .06);
    // Spread the bright overtones out from the center as the stars fly out.
    [587.33, 880, 1174.66, 1479.98, 1760, 2217.46].forEach((hz, i) => {
      chime(2.34 + i * .047, hz, 1.56 - .08 * i, .043 - .005 * i, (i % 2 ? 1 : -1) * i / 6);
    });
    wind(3.65, .87, 2100, 470, .095, 0, .64);
    chime(4.32, 880, .94, .023, .23);
    chime(4.46, 1174.66, 1, .027, -.22);
  }
  const lag = Math.floor(sr * .119);
  let peak = 0;
  for (let i = sr * .32 | 0; i < L.length; i++) {
    const fade = Math.min(1, (L.length - i) / (.15 * sr));
    L[i] = (L[i] + R[i - lag] * .18) * fade;
    R[i] = (R[i] + L[i - lag] * .18) * fade;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const gain = Math.min(1.27, .245 / peak);
  for (let i = sr * .27 | 0; i < L.length; i++) {
    L[i] *= gain;
    R[i] *= gain;
  }
  rareCues.set(id, out);
  return out;
}
