// One collection for Kiki's button and From Lolo, With Love. The first fourteen levels
// introduce the regular hearts. The fifth field marks a rare heart's debut.
function createHeartCollection() {
  const colors = [
    // Name, hue at the crown and base, highlight color for the projector.
    ['Aqua', 201, 170, '#46fff5'],
    ['Mint', 173, 137, '#5affc7'],
    ['Amethyst', 282, 255, '#c894ff'],
    ['Amber', 14, 46, '#ffc33a'],
    ['Lime', 142, 79, '#baff4b'],
    ['Lemon', 66, 54, '#fff565'],
    ['Sapphire', 246, 200, '#6fbbff'],
    ['Bubblegum', 287, 343, '#ff83ed'],
    ['Glacier', 187, 221, '#a3faff'],
    ['Sunset', 325, 402, '#ff9657'],
    ['Nebula', 225, 316, '#c892ff'],
    ['Ruby', 355, 369, '#ff5957'],
    ['Aurora', 153, 262, '#73f5ff'],
    ['Rainbow', 0, 300, '#fff4d5']
  ];
  const rare = [
    ['Overdrive', 186, 246, '#61e3ff', 15],
    ['Holographic', 210, 295, '#d9adff', 25],
    ['Golden', 46, 42, '#ffdc7e', 50],
    ['Cosmic', 236, 308, '#bc99ff', 75],
    ['Diamond', 187, 211, '#a8f6ff', 100],
    ['Supernova', 14, -57, '#ff9076', 150]
  ];
  const all = [...colors, ...rare];
  const found = new Set();
  const key = 'kiki-hearts-v1';
  let cleared = 0;
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (Number.isSafeInteger(data?.cleared) && data.cleared < Number.MAX_SAFE_INTEGER) {
        cleared = Math.max(cleared, data.cleared);
      }
      if (Array.isArray(data?.found)) {
        // Preserve unlocks from before the palette changes, including merged saves.
        if (data.found.includes('Peach')) found.add('Amethyst');
        if (data.found.includes('Strawberry')) found.add('Lemon');
        for (const [name] of all) if (data.found.includes(name)) found.add(name);
      }
    } catch { /* Keep playing in memory when storage is unavailable. */ }
  }
  restore();

  function record([name], level = 0) {
    if (found.has(name) && level <= cleared) return;
    restore();
    if (!found.has(name) && rare.some(entry => entry[0] === name)) {
      globalThis.reportLabEvent?.('rare:' + name);
    }
    found.add(name);
    cleared = Math.max(cleared, level);
    try {
      localStorage.setItem(key, JSON.stringify({ cleared, found: [...found] }));
      globalThis.dispatchEvent?.(new Event('lab-progress'));
    } catch { /* This visit still keeps its progress. */ }
  }

  function levelHeart(level) {
    const debut = rare.find(entry => entry[4] === level);
    if (debut) return debut;
    // After Supernova, bring back one special every 25 levels in order.
    if (level > 150 && level % 25 === 0) return rare[((level - 175) / 25) % rare.length];
    return colors[(level - 1) % colors.length];
  }

  function stageFor(level) {
    // Faster routes and narrower lanes ease toward playable limits.
    const early = Math.min(level - 1, 13);
    const late = 1 - Math.exp(-Math.max(0, level - 14) / 56);
    return {
      palette: levelHeart(level),
      sections: 5 + [3, 6, 10, 15, 25].filter(at => level >= at).length,
      speed: .23 + early * .012 + late * .09,
      assist: .44 - early * .011 - late * .045,
      width: 34 - early * .8 - late * 3.5,
      drift: Math.min(32, Math.max(0, level - 2) * 5) + late * 9,
      bombWidth: 19 + early * .4 + late * 3
    };
  }

  function hue([name, crown, base], { col = 3, row }) {
    const mix = row == null ? 1 : name === 'Rainbow' ? (col + row * .65) / 8 : row / 5;
    return crown + (base - crown) * mix + (col - 3) * 2;
  }
  return { colors, rare, all, found, record, restore, stageFor, levelHeart, hue, get cleared() { return cleared; } };
}
