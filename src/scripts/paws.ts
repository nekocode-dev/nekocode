/** Decorative taps only. Native click handling and page navigation are never delayed. */
export function setupPaws() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-paw-toggle]');
  const template = document.querySelector<HTMLTemplateElement>('#paw-template');
  if (!toggle || !template || !Element.prototype.animate) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'paw-layer';
  layer.setAttribute('aria-hidden','true');
  document.body.append(layer);
  const key = 'nekocode.paws';
  const sprite = new Image();
  sprite.fetchPriority = 'low';
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Storage is optional. */ }
  let last = -Infinity;
  let taps = 0;
  let left = false;

  function clear() {
    layer.replaceChildren();
    last = -Infinity;
    taps = 0;
  }
  const sync = () => {
    clear();
    if (enabled && !motion.matches && !sprite.src) {
      sprite.src = toggle.dataset.base!;
      layer.style.setProperty('--sprite', 'url("' + sprite.src + '")');
    }
    toggle.hidden = motion.matches;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title = enabled ? 'Cat paw effects on · Tap three times for a surprise' : 'Turn on cat paw effects';
  };

  const tap = (x: number, y: number, charged = false) => {
    if (!enabled || motion.matches) return;
    const now = performance.now();
    const combo = now - last < 540;
    taps = combo ? taps + 1 : 1;
    last = now;
    left = combo ? !left : x < innerWidth / 2;
    const bonus = charged || taps % 3 === 0;
    const size = Math.min(86,Math.max(51,innerWidth * .061)) * (bonus ? 1.18 : 1);
    const distance = left ? x : innerWidth - x;
    const rise = Math.min(distance * .38, Math.max(innerHeight - y - size, 0));
    const angle = Math.atan2(Math.max(1,distance),rise) * (left ? 1 : -1);
    const travel = Math.hypot(distance,rise) + size;
    const node = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    node.classList.toggle('bonus', bonus);
    node.classList.toggle('near-top', y < 80);
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.setProperty('--size', size + 'px');
    node.style.setProperty('--angle', angle + 'rad');
    node.style.setProperty('--length', travel + size * 2 + 'px');
    // At most one paw from either side, even during a rapid series of taps.
    const side = left ? 'left' : 'right';
    node.dataset.side = side;
    layer.querySelector('[data-side="'+side+'"]')?.remove();
    layer.append(node);
    const limb = node.querySelector<HTMLElement>('.limb')!;
    const pose = (pixels: number, tilt: number, width=1) =>
      'translateY('+pixels+'px) rotate('+(left?tilt:-tilt)+'deg) scaleX('+width+')';
    const away = pose(travel,0);
    const swipe = limb.animate([
      { transform: away, easing:'cubic-bezier(.18,.63,.35,1)' },
      { transform: pose(-.21*size,0,1.11), offset:.25, easing:'ease-out' },
      { transform: pose(-.05*size,2,.98), offset:.37, easing:'ease-in-out' },
      { transform: pose(-.12*size,-1), offset:.52, easing:'cubic-bezier(.56,.04,.8,.56)' },
      { transform: away }
    ], {duration:560, fill:'both'});
    swipe.onfinish = () => {
      if (bonus) window.setTimeout(() => node.remove(),240);
      else node.remove();
    };
  };

  sync();
  motion.addEventListener('change', sync);
  window.addEventListener('pagehide', clear);
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    enabled = event.newValue !== 'off';
    sync();
  });
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(key,enabled ? 'on' : 'off'); } catch { /* Session only. */ }
    sync();
    if (enabled) {
      const bounds = toggle.getBoundingClientRect();
      tap(bounds.left + bounds.width / 2,bounds.bottom,true);
    }
  });

  // A fast same-site navigation can replace the document before the paw lands.
  // Carry the unfinished tap across one page load, without blocking the link.
  const pendingKey = key + '.pending';
  try {
    const pending = sessionStorage.getItem(pendingKey);
    sessionStorage.removeItem(pendingKey);
    if (pending) {
      const [time, x, y] = JSON.parse(pending);
      if (Date.now() - time < 850 && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        tap(x * innerWidth, y * innerHeight);
      }
    }
  } catch { /* The animation works without storage. */ }

  let down = 0;
  document.addEventListener('pointerdown', () => { down = performance.now(); }, {passive:true});
  document.addEventListener('click', event => {
    if (!enabled || motion.matches || !event.detail || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('form, label, input, textarea, select, [contenteditable], dialog, [data-paw-toggle]')) return;
    if (window.getSelection()?.type === 'Range') return;
    const {clientX:x,clientY:y} = event;
    tap(x,y,down > 0 && performance.now()-down > 480);
    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (link && !link.target && !link.download && link.origin === location.origin && link.pathname !== location.pathname) {
      const start = Date.now();
      window.addEventListener('pagehide', () => {
        if (Date.now() - start >= 160) return;
        try { sessionStorage.setItem(pendingKey, JSON.stringify([start, x / innerWidth, y / innerHeight])); } catch {}
      }, {once:true});
    }
  }, true);
}
