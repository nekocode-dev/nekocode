import { bond, friends } from './cozy/bond';
import type { Toy } from './cozy/ledgeToys';
import { ledgeStep } from './ledge';
import { availableChick, stageChase } from './chickChase';
import { prepareMouse, stageMouse } from './mouseChase';
import { mouseDrag } from './mouseDrag';

function kitten(template: HTMLTemplateElement) {
  const cat = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  cat.dataset.mood = 'watch';
  cat.dataset.mouth = 'smile';
  return cat;
}

function decodeArt(cat: HTMLElement) {
  // A late reaction sprite should never prevent the kitten from appearing.
  const body = cat.querySelectorAll<HTMLImageElement>('.neko-face img, .grip, .neko-tail img');
  return Promise.all(Array.from(body, img => img.decode()));
}

// Test the moving head in screen coordinates without blocking the underlying page.
function strokeHead(cat: HTMLElement, px: number, py: number) {
  if (!cat.isConnected || cat.style.visibility === 'hidden') return false;
  const width = parseFloat(getComputedStyle(cat).fontSize);
  const [a,b] = Array.from(cat.querySelectorAll('.eye'), e => e.getBoundingClientRect());
  const cx = (a.left+a.right+b.left+b.right)/4;
  const cy = (a.top+a.bottom+b.top+b.bottom)/4;
  const ears = Array.from(cat.querySelectorAll('.ear'));
  if (Math.hypot(px-cx,py-cy) > width * .43 && !ears.some(ear => {
    const box = ear.getBoundingClientRect();
    return Math.hypot(px-box.x-box.width/2,py-box.y-box.height/2) < width*.19;
  })) return false;
  bond('pat');
  cat.dataset.mood = 'petted';
  ears.forEach((ear,i) => {
    ear.getAnimations().forEach(animation => animation.cancel());
    ear.animate([0,-9,3,-4,0].map(angle => ({
      transform: 'rotate(' + (i ? -angle : angle) + 'deg)',
    })),{duration:470,delay:i*75,easing:'ease-in-out'});
  });
  return true;
}

export type Cursor = { x: number; y: number };

/** Idle peeks and head pats stay silent. */
export function idlePeek(
  layer: HTMLElement, template: HTMLTemplateElement, grips: HTMLTemplateElement, cursor?: Cursor,
  mode: 'idle' | 'mouse' | 'called' = 'idle', toy?:Toy,
) {
  const cat = kitten(template);
  cat.classList.add('idle');
  cat.querySelector('.tail-root')!.remove();
  cat.append(grips.content.cloneNode(true));
  const slide = cat.querySelector<HTMLElement>('.neko-slide')!;
  const reach = cat.querySelector<HTMLElement>('.idle-reach')!;
  const eyes = cat.querySelectorAll<HTMLElement>('.eye');
  const paws = cat.querySelectorAll<HTMLElement>('.grip');
  let middle: number, bottom: number, width: number, limit: number;
  let offset = 0, lastFrame = 0, intent = 0;
  let pull: { from:number; travel:number; duration:number; phase:number } | undefined;
  let playing = false, allowed = false;
  let recover = 0, frame = 0, impact = 0, release = 0;
  let moved = false;
  let previousAim: Cursor | undefined;
  let swing: Animation | undefined;
  let chase: ReturnType<typeof stageChase | typeof stageMouse | typeof mouseDrag> | undefined;
  let drag: ReturnType<typeof mouseDrag> | undefined;
  let ledge: HTMLElement | undefined;
  const contact = 265;
  const mind=friends();
  cat.dataset.temper=mind.neko;
  // Vary the whole expression together. Both eyes always share a blink.
  const blink=(mind.neko==='sleepy'?3.2:2.1)+Math.random()*.85;
  cat.style.setProperty('--blink',blink+'s');
  // Faster after a dodge, slower on a sleepy evening. Keep the real paw
  // contact frame unchanged so anticipation can still be beaten by a feint.
  const reaction = mind.neko==='sleepy' ? .156 : mind.neko==='playful' ? .09 : .12-.05*mind.drive;
  let pats=0,lastPat=-Infinity;
  let lastPoint:Cursor|undefined, lastSeen=0, velocity=0;

  function measure() {
    releaseGrip();
    // Use the actual fixed layer to account for scrollbars and mobile toolbars.
    const bounds = layer.getBoundingClientRect();
    middle = bounds.left + bounds.width / 2;
    bottom = bounds.bottom - (chase?.lift ?? 0);
    width = parseFloat(getComputedStyle(cat).fontSize);
    limit = Math.max(0, bounds.width / 2 - width * .68);
    position(offset);
  }

  function position(x: number) {
    offset = Math.min(limit, Math.max(-limit, x));
    cat.style.setProperty('--ledge-x',offset+'px');
  }

  function ready() {
    const phase = slide.getAnimations()[0]?.effect?.getComputedTiming().progress ?? 0;
    return phase >= .33 && phase < .85;
  }

  function linger() {
    playing = true;
    cat.classList.add('engaged');
    clearTimeout(release);
    release = window.setTimeout(() => {
      playing = false;
      intent = 0;
      previousAim = undefined;
      cat.classList.remove('engaged');
    }, 2700);
  }

  function releaseGrip() {
    pull = undefined;
    intent = 0;
    cat.classList.remove('climbing');
    cat.style.removeProperty('--tilt');
    slide.style.removeProperty('translate');
    for (const paw of paws) {
      paw.parentElement!.style.removeProperty('transform');
      paw.style.removeProperty('rotate');
      paw.style.removeProperty('scale');
    }
  }

  function pursue(x: number, dt: number, clearance = .29) {
    if (!pull) {
      if (swing || cat.dataset.mood === 'petted') return;
      const delta = x - middle - offset;
      const direction = Math.sign(delta);
      const gap = Math.min(Math.abs(delta)-clearance*width,limit-direction*offset);
      if (gap < .065*width) { intent = 0; return; }
      // Watch a quick change of direction before letting go of the ledge.
      intent = direction * ((Math.sign(intent) === direction ? Math.abs(intent) : 0) + dt);
      if (Math.abs(intent) < reaction) return;
      const travel = direction * Math.min(gap,.54*width);
      pull = {from:offset,travel,duration:.275 + .1*Math.max(0,1-gap/width),phase:0};
      cat.classList.add('climbing');
    }
    const {from,travel,duration} = pull;
    const t = pull.phase = Math.min(1,pull.phase + dt/duration);
    const step = ledgeStep(t,travel,width);
    position(from + travel*step.body);
    paws.forEach((paw,i)=>{
      const {progress,arc,angle} = step.paw(i);
      const dx = from + travel*progress - offset;
      paw.parentElement!.style.transform = 'translate('+dx+'px,'+(-.036*arc)+'em)';
      paw.style.rotate = 'calc(var(--slope, 0deg) + '+angle+'deg)';
      paw.style.scale = (1-.08*arc)+' '+(1+.18*arc);
    });
    slide.style.translate = '0 '+step.rise+'em';
    cat.style.setProperty('--tilt',step.tilt+'deg');
    if (t===1) {
      releaseGrip();
      intent = Math.sign(travel) * .12;
    }
  }

  function swat(aim: Cursor, kind: 'try'|'miss'|'bat'|'tease'|'laser'|'plane' = 'try') {
    const duration = 720;
    const center = middle + offset;
    const left = aim.x < center;
    const grip = paws[left ? 0 : 1].getBoundingClientRect();
    const wrist = grip.x + grip.width / 2;
    const x = aim.x - center;
    // A high mouse gets a short spring and an outstretched paw. The gaze
    // still follows the real mouse, even when it is well beyond reach.
    const high = (kind==='tease' || kind==='laser' || kind==='plane') && bottom-aim.y>width*.78;
    if (high) cat.querySelector('.neko-bob')!.animate([
      {translate:'0 0'}, {translate:'0 .05em',offset:.14},
      {translate:'0 -.14em',offset:.39}, {translate:'0 .02em',offset:.8}, {translate:'0 0'}
    ],{duration:650,easing:'ease-in-out'});
    const y = Math.max(high ? -width*.97 : -Infinity,Math.min(aim.y - bottom, -.055 * width));
    const angle = Math.atan2(aim.x - wrist, width * .16 - y);
    const pose = (dx: number, dy: number, turn: number) =>
      'translate(' + dx + 'px,' + dy + 'px) rotate(' + turn + 'rad)';
    const tucked = pose(wrist - center, width * .11, 0);
    reach.style.setProperty('--impact-time',contact + 'ms');
    cat.dataset.swat = left ? 'left' : 'right';
    previousAim = aim;
    swing = reach.animate([
      {transform:tucked, offset:0},
      {transform:tucked, offset:72/duration, easing:'cubic-bezier(.22,.65,.32,1)'},
      {transform:pose(x,y,angle), offset:contact/duration, easing:'ease-out'},
      {transform:pose(x,y + width * .018,angle), offset:410/duration, easing:'ease-in-out'},
      {transform:tucked, offset:1},
    ],{duration,fill:'both'});
    // Lock the aim at launch. The eyes keep tracking a last-second dodge.
    impact = window.setTimeout(() => {
      const caught = kind==='bat' ||
        (kind==='plane' && flight()?.control.contact(aim)) ||
        (kind==='laser' && chase && 'laser' in chase && chase.laser?.contact(aim)) ||
        (kind==='tease' && drag?.withinReach(aim) && bottom-aim.y<width*.98) ||
        (kind==='try' && cursor && Math.hypot(cursor.x-aim.x,cursor.y-aim.y) < width * .14);
      if(kind==='try'&&!caught) window.dispatchEvent(new CustomEvent('neko-miss',{detail:aim.x}));
      cat.dataset.mood = caught ? 'caught' : 'missed';
      recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, caught ? 420 : 920);
    },contact);
    swing.onfinish = () => {
      delete cat.dataset.swat;
      swing?.cancel();
      swing = undefined;
    };
  }

  let takeover = 0;
  function enableDrag(node:HTMLElement,stopPaper?:()=>void) {
    const press=()=>{
      clearTimeout(takeover);
      takeover=0;
      moved=false;
    };
    drag=mouseDrag(node,cat,layer,press,()=>{
      press();
      stopPaper?.();
      clearTimeout(release);
      clearTimeout(impact);
      clearTimeout(recover);
      swing?.cancel();
      swing=undefined;
      delete cat.dataset.swat;
      playing=allowed=false;
      previousAim=undefined;
      delete cat.dataset.escape;
      cat.style.removeProperty('--duck');
      cat.dataset.chase='mumo';
      cat.dataset.mood='watch';
      cat.dataset.mouth='smile';
      if(chase && 'laser' in chase)chase.laser?.dispose();
      if(chase && 'plane' in chase)chase.plane?.dismount();
      chase=drag;
      if (!frame && !cat.hidden) frame=requestAnimationFrame(track);
    },()=>{
      const box=node.querySelector('.mm-rump')!.getBoundingClientRect();
      greetMouse(box.left+box.width/2,box.top+box.height/2);
    });
  }

  // Let Mumo join an existing peek without resetting the grips or eye line.
  let joining:HTMLElement|undefined;
  async function inviteToy(name:Toy){
    const available=()=>cat.isConnected && !cat.hidden && !chase && mode==='idle'
      && !playing && !pull && !swing && !moved && ready();
    if(joining || !available())return false;
    const node=joining=prepareMouse(layer,name);
    try{
      await Promise.all(Array.from(node.querySelectorAll('img'),img=>img.decode()));
      if(!node.isConnected || !available())return false;
      runner=node;
      chase=stageMouse(node,cat,layer);
      enableDrag(node);
      cat.classList.add('engaged');
      if(!frame)frame=requestAnimationFrame(track);
      return true;
    }catch{return false}
    finally{
      if(runner!==node)node.remove();
      joining=undefined;
    }
  }

  function leaveChase() {
    joining?.remove();
    clearTimeout(takeover);
    takeover=0;
    if (cat.hidden) mode = 'called';
    if (!chase) return;
    drag?.dispose();
    drag=undefined;
    chase.finish(false);
    chase = undefined;
    previousAim = undefined;
    cat.classList.remove('engaged');
    measure();
  }

  function track(time: number) {
    frame = 0;
    if (!cat.isConnected || cat.hidden) return;
    if (drag?.pending) {
      frame=requestAnimationFrame(track);
      return;
    }
    if (chase && 'laser' in chase && chase.laser?.active){
      // Keep control through the drop and pickup, even on a quick flick.
      clearTimeout(takeover);
      takeover=0;
      moved=false;
    }
    if (chase && (moved || !chase.active())) leaveChase();
    const point = chase?.target(time) ?? cursor;
    if (!point) {
      if (pull) {
        pursue(middle+offset,Math.min(.05,(time-lastFrame)/1000));
        lastFrame = time;
        frame = requestAnimationFrame(track);
      }
      cat.classList.remove('tracking');
      return;
    }
    const dt = Math.min(.05, (time - lastFrame) / 1000);
    lastFrame = time;
    if (moved && (playing || ready())) {
      moved = false;
      linger();
    }
    if (chase) {
      const up = ready();
      if (up && (pull || !chase.searching(time))) pursue(point.x, dt, 'clearance' in chase ? chase.clearance : .71);
      chase.update(time,up,!pull && !swing && cat.dataset.mood === 'watch',
        (kind?:'tag'|'bat'|'tease'|'laser'|'plane')=>kind==='tag' ? drag?.scoop(time,point.x) : swat(point,kind ?? 'miss'));
    } else if (playing || pull) {
      const distance = Math.hypot(Math.abs(point.x-middle-offset)-width*.47,bottom-point.y);
      if (distance > width) previousAim = undefined;
      const fresh = !previousAim || Math.hypot(point.x-previousAim.x,point.y-previousAim.y) > width*.38;
      if (playing && allowed && !pull && !swing && cat.dataset.mood === 'watch' &&
          distance < width*.88 && fresh) {
        const lead=Math.max(-width*.12,Math.min(width*.12,velocity*(.032+.084*mind.drive)));
        swat({...point,x:point.x+(time-lastSeen<100?lead:0)});
      } else pursue(point.x, dt);
    }
    const a = eyes[0].getBoundingClientRect(), b = eyes[1].getBoundingClientRect();
    const cx = (a.left+a.right+b.left+b.right)/4, cy = (a.top+a.bottom+b.top+b.bottom)/4;
    const dx = point.x - cx, dy = point.y - cy;
    // Use the eye line as a local axis, including while the head is tilting.
    const angle = Math.atan2(b.top+b.bottom-a.top-a.bottom,b.left+b.right-a.left-a.right);
    const c = Math.cos(angle), s = Math.sin(angle);
    const scale = 34 / Math.max(width * .32, Math.hypot(dx,dy));
    cat.style.setProperty('--look-x',(dx*c + dy*s)*scale + '%');
    cat.style.setProperty('--look-y',(dy*c - dx*s)*scale + '%');
    cat.classList.add('tracking');
    // A tag can hand off to the drag controller during this very frame.
    if (!frame) frame = requestAnimationFrame(track);
  }

  function greetMouse(x:number,y:number,tap=true) {
    if (!chase || !('greet' in chase) || !chase.greet(x,y,tap)) return false;
    clearTimeout(takeover);
    takeover=0;
    return true;
  }

  const flight=()=>chase && 'plane' in chase ? chase.plane : undefined;
  function follow(point?: Cursor, canSwat = false, motion = !!point) {
    if (chase && 'laser' in chase && chase.laser?.active)return;
    if (drag && (drag.pressed || chase===drag)) {
      if (!frame && cat.isConnected && !cat.hidden) frame=requestAnimationFrame(track);
      return;
    }
    const now=performance.now();
    const elapsed=(now-lastSeen)*.001;
    // A direction reversal or a stop cancels the prediction immediately.
    const dx=point && lastPoint ? point.x-lastPoint.x : 0;
    const speed=canSwat && elapsed>0 && elapsed<.12 ? dx/elapsed : 0;
    velocity=speed*velocity>0 ? .55*velocity+.45*speed : speed*.25;
    lastSeen=now;lastPoint=point;
    cursor = point;
    allowed = canSwat;
    const plane=flight();
    if (plane) {
      // The changing air is part of the flight. Keep the pilot on screen
      // when the player moves a pointer over the page.
      if(point && motion && canSwat)plane.wind(point);
      moved=false;
      if(!frame && cat.isConnected && !cat.hidden)frame=requestAnimationFrame(track);
      return;
    }
    if (point && motion && chase && 'greet' in chase) {
      // Give the pointer time to reach Mumo before handing control to Neko.
      if (!greetMouse(point.x,point.y,false) && !takeover) {
        takeover=window.setTimeout(()=>{ takeover=0; moved=true; },850);
      }
      return;
    }
    moved = motion;
    if (!cursor && !chase) {
      intent = 0;
      cat.classList.remove('tracking');
    }
    else if (!frame && cat.isConnected && !cat.hidden) frame = requestAnimationFrame(track);
  }

  function playAt(x: number, y: number) {
    if (!cat.isConnected || cat.hidden || (!playing && !ready()) || (!playing && y < bottom - width * 1.3)) return false;
    follow({x,y},true);
    return true;
  }

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(takeover);
    drag?.dispose();
    drag=undefined;
    chase?.finish(document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches);
    chase = undefined;
    ledge?.remove();
    joining?.remove();
    runner?.remove();
    swing?.cancel();
    clearTimeout(impact);
    clearTimeout(release);
    clearTimeout(recover);
    cat.remove();
  }
  function pet(x: number, y: number) {
    if (cat.hidden || !strokeHead(cat,x,y)) return false;
    leaveChase();
    cat.dataset.mood='petted';
    if (ready()) linger();
    moved = allowed = false;
    // A deliberate pat takes priority over a swat that is still winding up.
    if (swing && swing.playbackRate > 0 && Number(swing.currentTime) < contact) swing.reverse();
    clearTimeout(impact);
    clearTimeout(recover);
    const now=performance.now();
    pats=now-lastPat<1450?pats+1:1;
    lastPat=now;
    const knead=pats%3===0;
    if(knead){
      // Keep lift-head and the grip animation clocks intact while kneading.
      paws.forEach((paw,i)=>paw.parentElement!.animate([
        {translate:'0 0'}, {translate:'0 -.069em',rotate:i?'7deg':'-7deg'},
        {translate:'0 .012em',scale:'1.07 .92'}, {translate:'0 0'}
      ],{duration:495,iterations:3,delay:i*240,easing:'ease-in-out'}));
    }
    recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, knead?1790:1250);
    return true;
  }
  // Start the animation only once both paws and every face layer are ready.
  paws[1].addEventListener('animationend',stop,{once:true});
  // WebKit starts image loads for cloned template images when connected to the DOM.
  cat.hidden = true;
  layer.append(cat);
  let runner = mode === 'mouse' ? prepareMouse(layer,toy) : undefined;
  const pieces = runner ? Array.from(runner.querySelectorAll('img'),img=>img.decode()) : [];
  const shown=Promise.all([decodeArt(cat),...pieces]).then(() => {
    if (!cat.isConnected) return;
    cat.hidden = false;
    if (runner && (!moved || toy==='plane') && mode === 'mouse') {
      moved=false;
      chase = stageMouse(runner,cat,layer);
      enableDrag(runner);
    } else {
      runner?.remove();
      const bird = mode === 'idle' && !moved && availableChick();
      if (bird) {
        const chick = stageChase(bird,cat,layer);
        ledge = chick.ledge;
        chase = chick;
      }
    }
    measure();
    if(!chase && mode==='idle' && (mind.neko==='sleepy'||mind.neko==='cuddly')){
      // A slow blink if nobody asks for a game during the peek.
      eyes.forEach(eye=>eye.animate([{scale:'1'},{scale:'1 .22',offset:.38},
        {scale:'1 .16',offset:.59},{scale:'1'}],{delay:1890,duration:mind.neko==='sleepy'?990:640,easing:'ease-in-out'}));
    }
    if (chase && 'initial' in chase) position(chase.initial);
    follow(cursor,allowed,moved);
  }).catch(stop);
  return { shown, stop, pet, playAt, flight, greetMouse, inviteToy, enableDrag, follow, measure, leaveChase, get active() { return cat.isConnected; } };
}

/** One short-lived hunt. All positions are viewport pixels. */
export function startPeek(
  layer: HTMLElement, template: HTMLTemplateElement, pawWidth: number, fromLeft: boolean,
  x: number, y: number, chase: (x: number, y: number) => void,
) {
  const cat = kitten(template);
  // The first tap decides which way the face leans. The tail needs the space
  // around the actual shoulders, which can move well past that initial tap.
  const available = Math.max(y,innerHeight-y);
  const width = Math.min(3.25 * pawWidth, innerWidth * .43, innerHeight * .45, available / 1.7);
  const sign = fromLeft ? 1 : -1;
  const lean = width * .46;
  const eyeX = fromLeft ? lean : innerWidth - lean;
  const margin = width * .63;
  const bound = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
  const above = y >= Math.min(innerHeight / 2, width * 2.05);
  const room = Math.min(width*1.18,innerHeight*.49);
  const anchor = bound(y + (above ? -.88 : .88) * width, margin, innerHeight-margin);
  const root=cat.querySelector<HTMLElement>('.tail-root')!;
  let tailUp=anchor>innerHeight/2;
  cat.style.setProperty('--tail-side',tailUp?'1':'-1');
  const tail = cat.querySelector<HTMLElement>('.neko-tail')!;
  let pointerX = x, pointerY = y, eyeY = anchor;
  let frame = 0, hide = 0, remove = 0, stalk = 0, contact = 0, recover = 0, release = 0;
  let canChase = true;

  cat.dataset.edge = fromLeft ? 'left' : 'right';
  cat.style.fontSize = width + 'px';
  cat.style.setProperty('--lean',lean + 'px');
  // Reveal the complete face together, including on a cold cache.
  cat.style.visibility = 'hidden';

  function curlTail(target:number) {
    // Leave a dead band at mid-height. Tuck the curl outside the edge before
    // reversing it, so a pointer crossing the middle never pops it through Neko.
    const band=Math.min(width*.13,innerHeight/2-room);
    const up=target>innerHeight/2+(tailUp?-band:band);
    if(up===tailUp) return;
    const old=tailUp?1:-1, next=-old;
    tailUp=up;
    cat.style.setProperty('--tail-side',up?'1':'-1');
    if(cat.style.visibility==='hidden') return;
    const curl=(side:number,shift:number)=>({
      scale:'1 '+side,translate:shift+'em '+(-.06*side)+'em'
    });
    root.animate([
      curl(old,0), {...curl(old,-1),offset:.42,easing:'step-end'},
      {...curl(next,-1),offset:.51}, curl(next,0)
    ],{duration:355,easing:'ease-in-out'});
  }

  function look() {
    frame = 0;
    const travel = bound((pointerY - y) * .43, -width, width);
    // Keep the neck next to the outstretched arm. The eyes can keep tracking a dodge.
    if (!release) {
      const target=anchor+travel;
      curlTail(target);
      eyeY=bound(target,tailUp?room:margin,innerHeight-(tailUp?margin:room));
    }
    const dx = (pointerX - eyeX) * sign;
    const dy = pointerY - eyeY;
    const angle = Math.atan2(dy, Math.max(width,dx));
    const tilt = (above ? 1.35 : 1.15) + bound(angle * .23,-.10,.14);
    // Rotate the gaze into face coordinates so pupils follow the cursor on either edge.
    const scale = 34 / Math.max(width * .54, Math.hypot(dx,dy));
    const c = Math.cos(tilt), s = Math.sin(tilt);
    cat.style.transform = 'translateY(' + eyeY + 'px) scaleX(' + sign + ')';
    cat.style.setProperty('--tilt',tilt + 'rad');
    cat.style.setProperty('--look-x',(dx*c + dy*s)*scale + '%');
    cat.style.setProperty('--look-y',(dy*c - dx*s)*scale + '%');
  }

  function stop() {
    clearTimeout(hide);
    clearTimeout(remove);
    cancelChase();
    cancelAnimationFrame(frame);
    document.removeEventListener('pointermove', follow);
    cat.remove();
  }

  function linger() {
    clearTimeout(hide);
    hide = window.setTimeout(() => {
      document.removeEventListener('pointermove', follow);
      cat.classList.add('retreat');
      remove = window.setTimeout(stop, 330);
    }, 2100);
  }

  // After a double tap, moving the cursor can bait one extra swat.
  function follow(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(look);
    if (!canChase || stalk || event.buttons || Math.hypot(pointerX-x,pointerY-y) < 40) return;
    linger();
    stalk = window.setTimeout(() => {
      canChase = false;
      const target = document.elementFromPoint(pointerX,pointerY);
      if (!target || target.closest('form,dialog,button,a,input,select,textarea,[contenteditable]')) return;
      chase(pointerX,pointerY);
    }, 420);
  }

  function aim(px: number, py: number) {
    pointerX = px;
    pointerY = py;
    cancelAnimationFrame(frame);
    look();
    linger();
  }

  function cancelChase() {
    canChase = false;
    clearTimeout(stalk);
    stalk = 0;
    clearTimeout(contact);
    clearTimeout(recover);
    clearTimeout(release);
    release = 0;
  }

  function tickle(px: number, py: number) {
    // A third tap in the same spot always finishes the combo, even if the tail
    // has swung underneath it. Measure the moving fur, ignoring empty pixels.
    if (cat.style.visibility === 'hidden' || Math.hypot(px-x,py-y) < 18) return false;
    const touched = Array.from(tail.querySelectorAll('i')).some(point => {
      const box = point.getBoundingClientRect();
      return Math.hypot(px-box.left-box.width/2,py-box.top-box.height/2) < width*.145;
    });
    if (!touched) return false;
    cancelChase();
    linger();
    cat.dataset.mood = 'watch';
    tail.animate([
      {transform:'rotate(0)'}, {transform:'rotate(-10deg)'}, {transform:'rotate(9deg)'},
      {transform:'rotate(-5deg)'}, {transform:'rotate(3deg)'}, {transform:'rotate(0)'}
    ],{duration:660,easing:'ease-out'});
    canChase = true;
    bond('play');
    return true;
  }

  // Hit-test the moving face without putting a clickable layer over the page.
  function pet(px: number, py: number) {
    if (!strokeHead(cat,px,py)) return false;
    cancelChase();
    linger();
    recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, 1650);
    return true;
  }

  function mouth(time: number) {
    const pose = time < .055 || time >= .51 ? 'smile' : time < .14 || time > .38 ? 'chirp' : 'meow';
    if (cat.dataset.mouth !== pose) cat.dataset.mouth = pose;
  }

  function pounce(node: HTMLElement, px: number, py: number, radius: number, delay: number) {
    cancelChase();
    aim(px,py);
    cat.dataset.mood = 'ready';
    release = window.setTimeout(() => {
      release = 0;
      look();
    }, delay + 390);
    contact = window.setTimeout(() => {
      if (!node.isConnected) {
        cat.dataset.mood = 'watch';
        return;
      }
      // Aim is locked when the paw launches. A last-moment dodge can fool Neko.
      const missed = Math.hypot(pointerX-px,pointerY-py) > radius;
      node.classList.toggle('dodged', missed);
      if(missed)window.dispatchEvent(new CustomEvent('neko-miss',{detail:fromLeft?0:innerWidth}));
      cat.dataset.mood = missed ? 'missed' : 'caught';
      recover = window.setTimeout(() => { cat.dataset.mood = 'watch'; }, missed ? 940 : 390);
    }, delay);
  }

  look();
  layer.append(cat);
  decodeArt(cat)
    .then(() => { cat.style.visibility = 'visible'; })
    .catch(stop);
  cat.style.transition = 'transform .32s cubic-bezier(.22,.7,.3,1)';
  document.addEventListener('pointermove',follow,{passive:true});
  linger();
  return {
    fromLeft, aim, pounce, pet, tickle, stop, mouth,
    get active() { return cat.isConnected && !cat.classList.contains('retreat'); },
    // Reach past the nearer cheek, including when the cursor crosses eye level.
    get shoulderY() { return eyeY + (pointerY >= eyeY ? .29 : -.40) * width; },
  };
}
