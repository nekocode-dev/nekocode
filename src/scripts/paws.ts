import { idlePeek, startPeek, type Cursor } from './neko';
import { availableChick } from './chickChase';
import { mouse } from './mouse';
import { isToy, nextToy, rememberToy } from './cozy/ledgeToys';
import { earn } from './stickers';
import { bond, greeted, pickStory, sawStory, welcomeDue, type ShortId } from './cozy/bond';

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
  const soundKey = 'nekocode.sounds';
  const soundButton = document.querySelector<HTMLButtonElement>('[data-neko-sound]')!;
  const meow = document.querySelector<HTMLAudioElement>('[data-neko-meow]')!;
  let soundOn = true;
  try { soundOn = localStorage.getItem(soundKey) !== 'off'; } catch { /* Session only. */ }
  function playMeow() {
    if (!soundOn || document.hidden || !meow.paused) return;
    meow.currentTime = 0;
    void meow.play().catch(() => { /* The effect works even when playback is blocked. */ });
  }
  function syncSound() {
    soundButton.hidden = !enabled || motion.matches;
    soundButton.setAttribute('aria-pressed', String(soundOn));
    soundButton.title = soundOn ? 'Mute Neko' : 'Unmute Neko';
    if (!soundOn) meow.pause();
  }
  const sprite = new Image();
  sprite.fetchPriority = 'low';
  const closed = new Image();
  closed.fetchPriority = 'low';
  closed.onload = () => layer.style.setProperty('--closed-paw', 'url("' + closed.src + '")');
  const ink = new Image();
  ink.fetchPriority = 'low';
  const spark = new Image();
  spark.fetchPriority = 'low';
  const face = document.querySelector<HTMLTemplateElement>('#neko-template')!;
  const grips = document.querySelector<HTMLTemplateElement>('#neko-grips')!;
  const art: HTMLImageElement[] = [];
  let hunt: ReturnType<typeof startPeek> | undefined;
  let visitor: ReturnType<typeof idlePeek> | undefined;
  let paperFrame=0;
  function endPaper(){
    cancelAnimationFrame(paperFrame);
    paperFrame=0;
    layer.querySelector('.paper-dash')?.remove();
  }
  let cursor: Cursor | undefined;
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Storage is optional. */ }
  let last = -Infinity;
  let taps = 0;
  const pawWidth = () => Math.min(86,innerHeight * .115,Math.max(51,innerWidth * .061));

  // Use the media clock so slow audio loading, pauses and early pats stay in sync.
  let mouthFrame = 0;
  function syncMouth() {
    cancelAnimationFrame(mouthFrame);
    const singing = !meow.paused && !meow.ended && hunt?.active;
    hunt?.mouth(singing ? meow.currentTime : 0);
    if (singing) mouthFrame = requestAnimationFrame(syncMouth);
  }
  meow.addEventListener('playing',syncMouth);
  meow.addEventListener('pause',syncMouth);
  meow.addEventListener('ended',syncMouth);

  const idleDelay = 8000;
  let idleTimer = 0;
  let encore = 0, joinTimer = 0, farmVisits = 0;
  let lastActivity = 0;
  let take:AbortController|undefined;
  let slot=0, visits=0, mouseVisits=0, dozed=false;
  const pickleCourt = document.querySelector('.pk-hero');
  let match: AbortController | undefined;
  let matchNumber = 0;
  async function playMatch() {
    const job = take = match = new AbortController();
    const host = document.createElement('div');
    host.className = 'pickle-ledge';
    layer.append(host);
    try {
      const { playPickleball } = await import('./cozy/pickleball');
      if (!job.signal.aborted) {
        const played = await playPickleball(host, face, job.signal, matchNumber);
        if (played) matchNumber++;
      }
    } catch { /* A missing decorative asset must never block the page. */ }
    finally {
      job.abort();
      host.remove();
      if (take === job) take = undefined;
      if (match === job) match = undefined;
    }
  }
  let backgroundAt=0, lastSurprise=-Infinity;
  function endStory(){
    clearTimeout(slot);
    take?.abort();
    take=undefined;
  }
  function free(join=false){
    return enabled && !motion.matches && !document.hidden && !take && (join || !visitor?.active) && !hunt?.active &&
      !document.activeElement?.closest('form,input,textarea,select,[contenteditable]') &&
      !document.querySelector('dialog[open],[aria-modal=true]:not([hidden]),.side-guest:not([hidden]),[data-farm].still,[data-cameo][data-phase=playing]');
  }
  async function story(id:ShortId){
    if(!free())return;
    const job=take=new AbortController();
    const stage=document.createElement('div');
    stage.className='ledge-story';
    layer.append(stage);
    job.signal.addEventListener('abort',()=>stage.remove(),{once:true});
    try{
      const {playShort}=await import('./cozy/shorts');
      if(job.signal.aborted)return;
      if(id==='welcome')greeted();
      sawStory(id);
      await playShort(stage,id,job.signal);
    } catch { /* A missing decorative chunk leaves the normal ledge available. */ }
    finally {stage.remove();if(take===job)take=undefined}
  }
  function surprise(id:ShortId){
    clearTimeout(slot);
    slot=window.setTimeout(()=>{
      if(!free())return;
      if(id==='caught')lastSurprise=Date.now();
      void story(id);
    },id==='welcome'?1450:360);
  }
  function waitForIdle(mouseTurn = false) {
    idleTimer = 0;
    const remaining = lastActivity + idleDelay - performance.now();
    if (remaining > 0) {
      idleTimer = window.setTimeout(waitForIdle, Math.ceil(remaining));
      return;
    }
    if (!enabled || motion.matches || document.hidden || hunt?.active ||
        document.activeElement?.closest('form,input,textarea,select,[contenteditable]') ||
        document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return;
    if (mouseTurn && document.querySelector('[data-farm].still')) return;
    if (take || visitor?.active || (mouseTurn && document.querySelector('.side-guest:not([hidden])'))) {
      // The eggshell invitation can outlast the chick's leap on a slow frame.
      encore = window.setTimeout(() => waitForIdle(true), mouseTurn ? 2000 : 24000);
      return;
    }
    // Share the ledge between the farm, solo peeks, toys and short stories.
    if(welcomeDue() && free()){
      void story('welcome');
      encore=window.setTimeout(()=>waitForIdle(mouseTurn),11300);return;
    }
    // A fresh idle spell on Pikolbol starts on court. Between matches
    // leave a turn for the usual ledge visitors and toys.
    if (pickleCourt && !mouseTurn && free() && !pickleCourt.classList.contains('paused')) {
      void playMatch();
      encore = window.setTimeout(() => waitForIdle(true), 19000 + Math.random()*4000);
      return;
    }
    const farm = !!availableChick();
    if(!farm && free() && (mouseTurn ? ++mouseVisits%3===2 : ++visits%3===0)){
      const nap=mouseTurn&&!dozed && performance.now()-lastActivity>=30000;
      if(nap)dozed=true;
      void story(nap?'nap':pickStory());
      encore=window.setTimeout(()=>waitForIdle(true),15500+Math.random()*9000);return;
    }
    const toy=mouseTurn && free() && (farm ? ++farmVisits%2===0 : mouseVisits%3===0) ? nextToy() : undefined;
    const current=visitor=idlePeek(layer,face,grips,cursor,mouseTurn ? 'mouse' : 'idle',toy);
    if(toy)rememberToy(toy);
    if(!farm && !mouseTurn && visits%3===1){
      // A player who starts petting or moving during the peek owns this visit.
      const quietSince=lastActivity;
      void current.shown.then(()=>{
        if(quietSince!==lastActivity || visitor!==current || !current.active)return;
        joinTimer=window.setTimeout(async()=>{
          if(visitor!==current || !free(true) || availableChick())return;
          const toy=nextToy();
          if(!await current.inviteToy(toy))return;
          rememberToy(toy);
          clearTimeout(encore);
          encore=window.setTimeout(()=>waitForIdle(true),18000+Math.random()*6000);
        },1950);
      });
    }
    const delay = farm ? 16000 + Math.random()*4000
      : mouseTurn ? 16000 + Math.random()*8000 : 7000 + Math.random()*4000;
    encore = window.setTimeout(() => waitForIdle(!((farm || pickleCourt) && mouseTurn)), delay);
  }
  function activity() {
    match?.abort();
    clearTimeout(joinTimer);
    clearTimeout(encore);
    if (!enabled || motion.matches || document.hidden) return;
    lastActivity = performance.now();
    if (!idleTimer) idleTimer = window.setTimeout(waitForIdle,idleDelay);
  }
  function dismiss() {
    endStory();
    endPaper();
    visitor?.stop();
    visitor = undefined;
    activity();
  }
  function clear() {
    endStory();
    endPaper();
    cursor = undefined;
    clearTimeout(encore);
    clearTimeout(joinTimer);
    clearTimeout(idleTimer);
    idleTimer = 0;
    visitor?.stop();
    visitor = undefined;
    cancelAnimationFrame(mouthFrame);
    meow.pause();
    hunt?.stop();
    hunt = undefined;
    layer.replaceChildren();
    last = -Infinity;
    taps = 0;
  }
  const sync = () => {
    clear();
    activity();
    if (enabled && !motion.matches && !sprite.src) {
      sprite.src = toggle.dataset.base!;
      layer.style.setProperty('--sprite', 'url("' + sprite.src + '")');
      closed.src = new URL('paw-press.webp?v=closed-toes',sprite.src).href;
      ink.src = new URL('paw-print.webp',sprite.src).href;
      spark.src = template.content.querySelector('img.spark')!.getAttribute('src')!;
    }
    toggle.hidden = motion.matches;
    syncSound();
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title = enabled ? 'Cat paw effects on · Tap twice to meet Neko' : 'Turn on cat paw effects';
  };

  // A print outlives the arm, so a new swipe can start before the previous print fades.
  function leavePrint(x: number, y: number, size: number, angle: number, facing: boolean) {
    const prints = Array.from(layer.querySelectorAll<HTMLElement>('.paw-print'));
    // Repeated clicks at one spot should leave a single crisp impression.
    for (const old of prints) {
      if (Math.hypot(parseFloat(old.style.left)-x,parseFloat(old.style.top)-y) < size*.4) old.remove();
    }
    if (prints.length >= 6) prints[prints.length - 1].remove();
    const mark = ink.cloneNode() as HTMLImageElement;
    mark.className = 'paw-print';
    mark.alt = '';
    mark.style.left = x + 'px';
    mark.style.top = y + 'px';
    mark.style.width = size * (facing ? .92 : .75) + 'px';
    mark.style.rotate = angle + 'rad';
    layer.prepend(mark);
    mark.animate([
      {opacity:0, transform:facing ? 'scale(1)' : 'scale(.38)'},
      {opacity:.96, transform:facing ? 'scale(.96)' : 'scale(.76)', offset:.18},
      {opacity:1, transform:'scale(1.08)', offset:.32},
      {opacity:.94, transform:'scale(1)', offset:.46},
      {opacity:.83, transform:'scale(1)', offset:.61},
      {opacity:0, transform:'scale(.77) translateY(-6px)'}
    ],{duration:1080,fill:'both',easing:'ease-in-out'}).onfinish = () => mark.remove();
  }

  const tap = (x: number, y: number, charged = false) => {
    if (!enabled || motion.matches) return;
    activity();
    if (visitor?.pet(x,y)) {
      earn('neko');
      return;
    }
    if (visitor?.playAt(x,y)) return;
    dismiss();
    const now = performance.now();
    if (hunt?.active) {
      if (hunt.pet(x,y)) {
        earn('neko');
        return;
      }
      if (hunt.tickle(x,y)) {
        taps = 2;
        last = now;
        return;
      }
    }
    const combo = now - last < 620 || (taps === 2 && hunt?.active);
    taps = combo ? taps + 1 : 1;
    last = now;
    // Warm the unique sprite layers on the first tap, ahead of the double tap.
    if (!art.length) {
      const sources = Array.from(face.content.querySelectorAll('img'), img => img.getAttribute('src')!);
      sources.push(new URL('neko-reach.webp',sprite.src).href);
      for (const src of new Set(sources)) {
        const image = new Image();
        image.src = src;
        art.push(image);
      }
    }
    if (hunt?.active) {
      hunt.aim(x,y);
    } else if (combo) {
      hunt?.stop();
      hunt = startPeek(layer,face,pawWidth(),x < innerWidth / 2,x,y,(px,py) => swipe(px,py,true,true));
      playMeow();
    }
    const pouncing = taps % 3 === 0;
    swipe(x,y,charged || pouncing,pouncing);
  };

  const swipe = (x: number, y: number, bonus: boolean, pouncing: boolean) => {
    const hunter = hunt?.active ? hunt : undefined;
    const fromLeft = hunter?.fromLeft ?? (x < innerWidth / 2);
    const size = pawWidth() * (bonus ? 1.18 : 1);
    const distance = fromLeft ? x : innerWidth - x;
    const rise = hunter ? hunter.shoulderY - y : Math.min(distance * .38, Math.max(innerHeight - y - size, 0));
    const angle = Math.atan2(Math.max(1,distance),rise) * (fromLeft ? 1 : -1);
    const travel = Math.hypot(distance,rise) + size;
    const node = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    // The 460px stamp starts 18px above the 500px sprite. Align its
    // center at impact so all three toes and the heel register together.
    const pad = size * (hunter ? .424 : .41);
    node.classList.toggle('facing',!!hunter);
    node.classList.toggle('bonus', bonus);
    node.classList.toggle('near-top', y < 80);
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.setProperty('--size', size + 'px');
    node.style.setProperty('--pad',pad+'px');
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
    const windup = pouncing ? 185 : 0;
    const impact = windup + 140;
    node.style.setProperty('--impact-time',impact+'ms');
    if (pouncing) hunter?.pounce(node,x,y,size * .68,impact);
    window.setTimeout(() => {
      if (node.isConnected && !node.classList.contains('dodged')) leavePrint(x,y,size,angle,!!hunter);
    },impact);
    const swing = limb.animate([
      { transform: away, easing:'cubic-bezier(.18,.63,.35,1)' },
      { transform: pose(-pad,0,hunter ? 1 : 1.06), offset:140/640, easing:'ease-out' },
      { transform: pose(-pad,0,.98), offset:.36, easing:'ease-in-out' },
      { transform: pose(-pad,0), offset:.56, easing:'cubic-bezier(.56,.04,.8,.56)' },
      { transform: away }
    ], {duration:640, delay:windup, fill:'both'});
    swing.onfinish = () => {
      if (bonus) window.setTimeout(() => node.remove(),240);
      else node.remove();
    };
  };

  sync();
  window.addEventListener('neko-book-open',clear);
  window.addEventListener('neko-book-close',activity);
  window.addEventListener('neko-paper',event=>{
    if(!enabled || motion.matches || document.hidden || document.querySelector('dialog[open]'))return;
    clear();
    const west=(event as CustomEvent<boolean>).detail;
    const cat=visitor=idlePeek(layer,face,grips,undefined,'called');
    const runner=document.createElement('div');
    runner.className='paper-dash';
    runner.innerHTML=mouse+'<img src="/assets/arcade/arrow.webp" alt="">';
    const mumo=runner.querySelector<HTMLElement>('.mumo')!;
    const arrow=runner.querySelector<HTMLImageElement>('.paper-dash > img')!;
    const assets=Array.from(runner.querySelectorAll('img'));
    layer.append(runner);
    const paperHeight=mumo.offsetHeight/2+9;
    let start=0;
    function run(time:number){
      if(!cat.active||!runner.isConnected)return endPaper();
      if(runner.hasAttribute('data-pressed')) {
        paperFrame=requestAnimationFrame(run);
        return;
      }
      start ||= time;
      const t=(time-start)/1000;
      const ease=(v:number)=>{const u=Math.min(1,Math.max(0,v));return u*u*(3-2*u)};
      // Pick up the paper near the ledge, reverse past the paw, then drop it.
      const pointerX=innerWidth*(west?.28:.72);
      const from=west?-76:innerWidth+76;
      const pickup=ease(t/1.1),cross=ease((t-1.28)/2.1),exit=ease((t-3.6)/1.25);
      const end=innerWidth-pointerX;
      const x=from+(pointerX-from)*pickup+(end-pointerX)*cross+(from-end)*exit;
      const hop=Math.sin(Math.PI*Math.min(1,Math.max(0,(t-1.72)/.96)));
      const height=hop*Math.min(190,innerWidth*.39);
      const left=west===(t>3.55);
      const arrowX=t<1.1?pointerX:t<3.55?x+(left?-25:25):end;
      const arrowY=paperHeight+height;
      const position='translate('+x+'px,'+-height+'px) translateX(-50%) scaleX('+(left?-1:1)+')';
      mumo.style.transform=position;
      mumo.classList.toggle('running',t<1.1||t>1.28);
      mumo.style.setProperty('--my',String(-hop));
      arrow.style.transform='translate('+arrowX+'px,'+-arrowY+'px) translate(-50%,50%) rotate('+(cross*36)+'deg)';
      cat.follow({x:arrowX,y:innerHeight-arrowY},t>1.1);
      if(t>4.9)runner.style.opacity=String(Math.max(0,1-(t-4.9)*2));
      if(t>5.42){endPaper();cat.follow(cursor);activity();return}
      paperFrame=requestAnimationFrame(run);
    }
    Promise.all(assets.map(img=>img.decode())).then(()=>{
      if(!runner.isConnected)return;
      cat.enableDrag(runner,()=>{cancelAnimationFrame(paperFrame);paperFrame=0;});
      paperFrame=requestAnimationFrame(run);
    }).catch(()=>runner.remove());
  });
  window.addEventListener('neko-toy',event=>{
    const toy=(event as CustomEvent).detail;
    if(!isToy(toy) || !enabled || motion.matches || document.hidden || document.querySelector('dialog[open]'))return;
    clear();
    visitor=idlePeek(layer,face,grips,undefined,'mouse',toy);
    activity();
  });
  window.addEventListener('mumo-call',()=>{
    if(!enabled || motion.matches || document.hidden || document.querySelector('dialog[open]')) return;
    clear();
    bond('mouse');
    visitor=idlePeek(layer,face,grips,undefined,'mouse');
    activity();
  });
  window.addEventListener('neko-call',()=>{
    if(!enabled || motion.matches || document.hidden) return;
    clear();
    visitor=idlePeek(layer,face,grips,undefined,'called');
    playMeow();
    activity();
  });
  motion.addEventListener('change', sync);
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', activity);
  if(welcomeDue())surprise('welcome');
  document.addEventListener('visibilitychange', () => {
    if(document.hidden){backgroundAt=Date.now();clear();return}
    activity();
    if(welcomeDue())surprise('welcome');
    else if(backgroundAt && Date.now()-backgroundAt>1800 && Date.now()-lastSurprise>90000)surprise('caught');
    backgroundAt=0;
  });
  let viewportWidth=innerWidth;
  window.addEventListener('resize', () => {
    // Mobile browser chrome can change the viewport height during a scroll.
    if (visitor?.active) {
      if(!visitor.flight() || innerWidth!==viewportWidth)visitor.leaveChase();
      visitor.measure();
    }
    else if(!take)clear();
    viewportWidth=innerWidth;
    activity();
  }, {passive:true});
  document.addEventListener('pointermove',event => {
    // Let the pointer approach the moving pickleball. A click elsewhere,
    // scrolling or another explicit action still dismisses the match.
    if (!match) activity();
    if (!enabled || motion.matches || !event.isPrimary || event.pointerType === 'touch') return;
    cursor = {x:event.clientX,y:event.clientY};
    visitor?.follow(cursor,!event.buttons && !(event.target instanceof Element &&
      event.target.closest('form,dialog,button,a,input,select,textarea,[contenteditable]')));
  },{passive:true});
  document.addEventListener('pointerleave',() => {
    cursor = undefined;
    visitor?.follow();
  });
  // Keep the current visit attached to the viewport while scrolling. Only delay
  // the next visit, so the paws unhook naturally after the head slips away.
  document.addEventListener('scroll',()=>{
    if(!visitor?.flight())visitor?.leaveChase();
    activity();
  },{capture:true,passive:true});
  const scrollKeys = new Set(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ']);
  document.addEventListener('keydown',event => {
    if (scrollKeys.has(event.key)) activity();
    else dismiss();
  });
  document.addEventListener('focusin',event => {
    if (event.target instanceof Element && event.target.closest('form,input,textarea,select,[contenteditable]')) dismiss();
  });
  document.addEventListener('focusout',activity);
  window.addEventListener('storage', event => {
    if (event.key === soundKey) {
      soundOn = event.newValue !== 'off';
      syncSound();
      return;
    }
    if (event.key !== key) return;
    enabled = event.newValue !== 'off';
    sync();
  });
  soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    try { localStorage.setItem(soundKey,soundOn ? 'on' : 'off'); } catch { /* Session only. */ }
    syncSound();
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
  document.addEventListener('pointerdown', () => { down = performance.now(); activity(); }, {passive:true});
  document.addEventListener('click', event => {
    if (!enabled || motion.matches || !event.detail || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('.neko-controls,.mouse-visit,.paper-dash')) return;
    if (target.closest('[data-no-paws]')) {
      visitor?.leaveChase();
      return;
    }
    if (target.closest('form, label, input, textarea, select, [contenteditable], dialog')) {
      clear();
      return;
    }
    if (event.detail === 1 && window.getSelection()?.type === 'Range') return;
    const {clientX:x,clientY:y} = event;
    if (!target.closest('a,button,[role="button"]')) {
      if(visitor?.greetMouse(x,y))return;
      const plane=visitor?.flight();
      if(plane){
        plane.boost();
        return;
      }
    }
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
