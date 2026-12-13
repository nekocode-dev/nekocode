import { startPeek } from './neko';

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
  const closed = new Image();
  closed.fetchPriority = 'low';
  closed.onload = () => layer.style.setProperty('--closed-paw', 'url("' + closed.src + '")');
  const ink = new Image();
  ink.fetchPriority = 'low';
  const kitten = new Image();
  kitten.fetchPriority = 'low';
  let hunt: ReturnType<typeof startPeek> | undefined;
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Storage is optional. */ }
  let last = -Infinity;
  let taps = 0;
  let left = false;
  const pawWidth = () => Math.min(86,Math.max(51,innerWidth * .061));

  function clear() {
    hunt?.stop();
    hunt = undefined;
    layer.replaceChildren();
    last = -Infinity;
    taps = 0;
  }
  const sync = () => {
    clear();
    if (enabled && !motion.matches && !sprite.src) {
      sprite.src = toggle.dataset.base!;
      layer.style.setProperty('--sprite', 'url("' + sprite.src + '")');
      closed.src = new URL('paw-press.webp',sprite.src).href;
      ink.src = new URL('paw-print.webp',sprite.src).href;
    }
    toggle.hidden = motion.matches;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title = enabled ? 'Cat paw effects on · Tap twice to meet Neko' : 'Turn on cat paw effects';
  };

  // A print outlives the arm, so a new swipe can start before the previous print fades.
  function leavePrint(x: number, y: number, size: number, fromLeft: boolean) {
    const prints = layer.querySelectorAll('.paw-print');
    if (prints.length >= 6) prints[prints.length - 1].remove();
    const mark = ink.cloneNode() as HTMLImageElement;
    mark.className = 'paw-print';
    mark.alt = '';
    mark.style.left = x + 'px';
    mark.style.top = y + 'px';
    mark.style.width = size * .8 + 'px';
    mark.style.rotate = fromLeft ? '16deg' : '-16deg';
    layer.prepend(mark);
    mark.animate([
      {opacity:0, transform:'scale(.38)'},
      {opacity:.96, transform:'scale(.76)', offset:.18},
      {opacity:1, transform:'scale(1.08)', offset:.32},
      {opacity:.94, transform:'scale(1)', offset:.46},
      {opacity:.83, transform:'scale(1)', offset:.61},
      {opacity:0, transform:'scale(.77) translateY(-6px)'}
    ],{duration:1080,fill:'both',easing:'ease-in-out'}).onfinish = () => mark.remove();
  }

  const tap = (x: number, y: number, charged = false) => {
    if (!enabled || motion.matches) return;
    const now = performance.now();
    if (hunt?.active && hunt.pet(x,y)) return;
    const combo = now - last < 620 || (taps === 2 && hunt?.active);
    taps = combo ? taps + 1 : 1;
    last = now;
    left = combo ? !left : x < innerWidth / 2;
    // Load the face only for visitors who use the paw.
    if (!kitten.src) kitten.src = new URL('neko-peek.webp',sprite.src).href;
    if (combo) {
      if (!hunt?.active) {
        hunt?.stop();
        hunt = startPeek(layer,kitten,pawWidth(),!left,x,y,(px,py) => swipe(px,py,true,true));
      } else {
        hunt.aim(x,y);
      }
    }
    const pouncing = taps % 3 === 0;
    swipe(x,y,charged || pouncing,pouncing);
  };

  const swipe = (x: number, y: number, bonus: boolean, pouncing: boolean) => {
    const hunter = pouncing ? hunt : undefined;
    const fromLeft = hunter?.fromLeft ?? left;
    const size = pawWidth() * (bonus ? 1.18 : 1);
    const distance = fromLeft ? x : innerWidth - x;
    const rise = hunter ? hunter.shoulderY - y : Math.min(distance * .38, Math.max(innerHeight - y - size, 0));
    const angle = Math.atan2(Math.max(1,distance),rise) * (fromLeft ? 1 : -1);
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
    const side = fromLeft ? 'left' : 'right';
    node.dataset.side = side;
    layer.querySelector('[data-side="'+side+'"]')?.remove();
    layer.append(node);
    const limb = node.querySelector<HTMLElement>('.limb')!;
    const pose = (pixels: number, tilt: number, width=1) =>
      'translateY('+pixels+'px) rotate('+(fromLeft?tilt:-tilt)+'deg) scaleX('+width+')';
    const away = pose(travel,0);
    const windup = hunter ? 185 : 0;
    const impact = windup + 140;
    node.style.setProperty('--impact-time',impact+'ms');
    hunter?.pounce(node,x,y,size * .68,impact);
    window.setTimeout(() => {
      if (node.isConnected && !node.classList.contains('dodged')) leavePrint(x,y,size,fromLeft);
    },impact);
    const swing = limb.animate([
      { transform: away, easing:'cubic-bezier(.18,.63,.35,1)' },
      { transform: pose(-.4*size,0,1.06), offset:140/640, easing:'ease-out' },
      { transform: pose(-.33*size,2,.98), offset:.36, easing:'ease-in-out' },
      { transform: pose(-.38*size,-1), offset:.54, easing:'cubic-bezier(.56,.04,.8,.56)' },
      { transform: away }
    ], {duration:640, delay:windup, fill:'both'});
    swing.onfinish = () => {
      if (bonus) window.setTimeout(() => node.remove(),240);
      else node.remove();
    };
  };

  sync();
  motion.addEventListener('change', sync);
  window.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  window.addEventListener('resize', clear, {passive:true});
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
    if (!(target instanceof Element) || target.closest('[data-paw-toggle]')) return;
    if (target.closest('form, label, input, textarea, select, [contenteditable], dialog')) {
      clear();
      return;
    }
    if (event.detail === 1 && window.getSelection()?.type === 'Range') return;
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
