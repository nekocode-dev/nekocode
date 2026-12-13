// The title fryer uses Sarsa's soft steam cells, phase offsets and counter scale.
// Coordinates are in the same 1848 × 853 space as the counter and canopy.
const sources = [
  [437, 592, 0.5],
  [494, 583, 1.87],
  [543, 570, 3.24],
] as const;
const scale = .85;
const amount = .7;
const startTime = .95;
const lifetime = 1.7;
const puffSize = scale * (.75 + .25 * amount);
const stillPhases = [.38, .7];
const hash = (k: number) => {
  const n = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return n - Math.floor(n);
};
const smooth = (lo: number, hi: number, phase: number) => {
  const t = Math.min(1, Math.max(0, (phase - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function sprite(cycle: number, i: number, seed: number) {
  const pick = hash(cycle * 7.31 + i * 3.7 + seed);
  if (hash(cycle * 4.1 + i + seed) < .6) {
    return hash(cycle + i * 9) < .7 ? 5 + Math.floor(pick * 7) % 2 : 7;
  }
  // Cell 3 is a smooth sphere and isn't used by the game.
  return [0, 1, 2, 4][Math.floor(pick * 4)];
}

export function drawSteam(ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, time: number, still: boolean, mobile: boolean) {
  const count = still || mobile ? 2 : 3;
  const cell = atlas.naturalWidth / 4;
  const zoom = ctx.canvas.width / 230;
  ctx.setTransform(zoom, 0, 0, zoom, -380 * zoom, -430 * zoom);
  ctx.clearRect(380, 430, 230, 190);
  for (const [x, y, seed] of sources) {
    for (let i = count - 1; i >= 0; i--) {
      const offset = hash(seed * 3.17 + i * 1.61) * .35;
      const clock = still ? stillPhases[i] : time / lifetime + i / count + offset + seed * .137;
      const cycle = Math.floor(clock);
      const t = clock - cycle;
      const alpha = smooth(0, .2, t) * (1 - smooth(.5, 1, t)) * .55 * (.55 + .45 * amount);
      if (alpha <= .01) continue;

      const side = hash(cycle * 1.93 + i * 5.1 + seed * 2.3) - .5;
      const sway = Math.sin(t * Math.PI * 1.7 + seed + i * 2.1) * 7 * scale * t;
      const cx = x + side * 20 * puffSize * .7 + sway + 10 * scale * t;
      const cy = y - 6 * scale - 74 * .82 * scale * (1 - (1 - t) ** 1.7);
      const diameter = (44 - 24 * (1 - t) ** 2) * puffSize
        * (.86 + .28 * hash(cycle * 2.7 + i)) * (.55 + .45 * smooth(0, .16, t));
      const frame = sprite(cycle, i, seed);
      ctx.globalAlpha = alpha;
      ctx.drawImage(atlas, frame % 4 * cell, Math.floor(frame / 4) * cell, cell, cell,
        cx - diameter / 2, cy - diameter / 2, diameter, diameter);
    }
  }
}

export function fryerSteam(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  const sheet = canvas.querySelector('img')!;
  const mobile = matchMedia('(pointer: coarse)');
  let time = startTime;
  let previous = 0;
  let frame = 0;
  let still = false;
  let playing = false;
  const paint = () => {
    if (ctx && sheet.naturalWidth && sheet.complete) drawSteam(ctx, sheet, time, still, mobile.matches);
  };
  const tick = (stamp: number) => {
    if (previous) time += (stamp - previous) / 1000;
    previous = stamp;
    paint();
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!ctx || !sheet.complete || !sheet.naturalWidth) return;
    paint();
    if (playing && !still) frame = requestAnimationFrame(tick);
  };
  sheet.addEventListener('load', sync, {once:true});
  return (active: boolean, reduced: boolean) => {
    playing = active;
    still = reduced;
    sync();
  };
}
