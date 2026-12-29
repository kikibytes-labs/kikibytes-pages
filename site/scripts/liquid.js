// The lab and workbench use the same glass highlights, liquid surface and bubbles.
// Each illustration supplies the vessel outline in its own painting coordinates.
const labLiquid = (() => {
  const { max, min } = Math;
  const TAU = 2 * Math.PI;

  function halo(p, x, y, rx, ry, col, opacity) {
    p.save();
    p.translate(x, y);
    p.scale(rx, ry);
    p.globalAlpha *= opacity;
    const g = p.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, col);
    g.addColorStop(1, col + '00');
    p.fillStyle = g;
    p.fillRect(-1, -1, 2, 2);
    p.restore();
  }

  function bead(p, x, y, r, color, deep, light) {
    if (r < .7)
      return;
    p.save();
    p.translate(x, y);
    const glaze = p.createRadialGradient(-r * .3, -r * .42, 0, 0, 0, r);
    glaze.addColorStop(0, light + 'b0');
    glaze.addColorStop(.35, color + '61');
    glaze.addColorStop(.68, deep + '40');
    glaze.addColorStop(.88, color + 'af');
    glaze.addColorStop(1, light + 'ce');
    p.fillStyle = glaze;
    p.beginPath();
    p.arc(0, 0, r, 0, TAU);
    p.fill();
    p.lineWidth = max(.8, r * .081);
    p.strokeStyle = light + '98';
    p.stroke();
    p.fillStyle = '#fffef1';
    p.beginPath();
    p.ellipse(-.36 * r, -.44 * r, .29 * r, .15 * r, -.67, 0, TAU);
    p.fill();
    if (r > 6) {
      p.beginPath();
      p.arc(r * .03, -r * .63, r * .081, 0, TAU);
      p.fill();
      p.strokeStyle = light + '96';
      p.lineWidth = r * .13;
      p.lineCap = 'round';
      p.beginPath();
      p.arc(0, 0, r * .79, .49, 1.69);
      p.stroke();
    }
    p.restore();
  }
  // Render the rear surface, liquid body and edge highlights inside the painted glass.
  function potion(p, mask, x, y, base, radius, width, swash, colors, scale, paint) {
    const [col, shade, light] = colors;
    const depth = base - y;
    const top = u => y + swash(u);
    const curve = u => Math.sqrt(max(0, 1 - (u / width) ** 2)) * min(width * .095, 10 * scale);
    const surface = (u, side) => top(u) + side * curve(u);
    const reach = radius + 3;
    p.save();
    p.clip(mask);
    p.translate(x, 0);
    const body = new Path2D();
    body.moveTo(-reach, base + 6);
    for (let u = -reach; u <= reach; u += 2)
      body.lineTo(u, surface(u, -1));
    body.lineTo(reach, base + 6);
    body.closePath();
    const fill = p.createLinearGradient(0, y - 6 * scale, 0, base);
    fill.addColorStop(0, light);
    fill.addColorStop(.1, col);
    fill.addColorStop(.21, shade);
    fill.addColorStop(.63, shade);
    fill.addColorStop(.93, col);
    fill.addColorStop(1, light);
    p.fillStyle = fill;
    p.fill(body);
    p.save();
    p.clip(body);
    halo(p, 0, y + depth * .83, radius * .94, depth * .72, col, .93);
    halo(p, -radius * .12, base - 8 * scale, radius * .76, depth * .55, light, .93);
    const side = p.createLinearGradient(-radius, 0, radius, 0);
    side.addColorStop(0, light + '8a');
    side.addColorStop(.08, shade + '8e');
    side.addColorStop(.32, shade + '00');
    side.addColorStop(.71, shade + '00');
    side.addColorStop(.92, shade + '99');
    side.addColorStop(1, light + 'ba');
    p.fillStyle = side;
    p.fillRect(-reach, y - 25, reach * 2, depth + 30);
    p.translate(-x, 0);
    p.lineWidth = 9 * scale;
    p.strokeStyle = col + 'af';
    p.stroke(mask);
    p.lineWidth = 3 * scale;
    p.strokeStyle = light + 'ea';
    p.stroke(mask);
    p.restore();
    const meniscus = new Path2D();
    meniscus.moveTo(-width, surface(-width, 1));
    for (let u = -width; u < width; u += 2)
      meniscus.lineTo(u, surface(u, -1));
    for (let u = width; u >= -width; u -= 2)
      meniscus.lineTo(u, surface(u, 1));
    meniscus.closePath();
    const gleam = p.createLinearGradient(-width, 0, width, 0);
    gleam.addColorStop(0, col);
    gleam.addColorStop(.25, light);
    gleam.addColorStop(.52, col);
    gleam.addColorStop(.85, light);
    gleam.addColorStop(1, col);
    p.globalAlpha = .83;
    p.fillStyle = gleam;
    p.fill(meniscus);
    p.globalAlpha = 1;
    p.strokeStyle = light + 'da';
    p.lineWidth = 1.7 * scale;
    p.stroke(meniscus);
    p.beginPath();
    for (let u = -width; u <= width; u += 2)
      p.lineTo(u, surface(u, 1));
    p.lineWidth = 2.5 * scale;
    p.strokeStyle = light;
    p.stroke();
    paint(top, depth);
    p.restore();
  }

  return { halo, bead, potion };
})();
