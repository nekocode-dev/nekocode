import { ease, ledgeStep } from './ledge';
import { holdingArms, holdingArt } from './holdArms';

type Point = { x:number; y:number };
type Grab = Point & { id:number; start:Point; samples:(Point & { t:number })[] };
type Swat = Point & { start:number; wrist:number; left:boolean; tried:boolean; contact:boolean; hop:number };
type Catch = Point & { left:boolean; spin:number; hand:Point; end:number; rise:number; tilt:number };
type Throw = Point & { end:number };
const clamp = (v:number, lo:number, hi:number) => Math.max(lo,Math.min(hi,v));

// All distances are in the garden's own CSS pixels. Only the button captures
// the pointer, so scrolling and tapping elsewhere in the book stay native.
export function setupYarn(mat:HTMLElement, toss:HTMLButtonElement, motion:MediaQueryList,
  onLand:(caught:boolean)=>void) {
  const yarn = mat.querySelector<HTMLButtonElement>('.yarn')!;
  const art = yarn.querySelector('img')!;
  const cat = mat.querySelector<HTMLElement>('.play-cat')!;
  const face = cat.querySelector<HTMLElement>('.pat')!;
  const reachLayer=mat.querySelector<HTMLElement>('.toy-reach')!;
  const swiping=reachLayer.querySelector('i')!;
  let arms:ReturnType<typeof holdingArms>=[];
  let sleeve:HTMLImageElement|undefined;
  const grips = cat.querySelectorAll<HTMLElement>('.catch-paw');
  const spark = mat.querySelector<HTMLImageElement>('.toy-spark')!;
  let w=0, h=0, r=0, size=0, floor=0;
  let x=0, y=0, vx=0, vy=0, spin=0, squash=0;
  let frame=0, last=0, elapsed=0, rest=0;
  let grab:Grab|undefined, swat:Swat|undefined;
  let puzzle:(Point & {start:number; turn:number})|undefined;
  let arc:Throw|undefined, returning:Throw|undefined, hug:Catch|undefined;
  let stride:{from:number; travel:number; progress:number}|undefined;
  let offset=0, intent=0, rise=0, tilt=0;
  const center = () => w/2+offset;
  let caught=false, ignoreClick=false, nextSwat=0;
  const lane = () => w*.94-2*r;
  const side = (fraction:number) => w*.03+r+lane()*fraction;
  const liftRoom = () => Math.min(size*.32,Math.max(0,h*.91-size*.94-4));

  function measure() {
    if(!motion.matches) sleeve=holdingArt(cat);
    w=mat.clientWidth; h=mat.clientHeight;
    r=yarn.offsetWidth/2; size=cat.offsetWidth;
    floor=h*.96-r;
    mat.style.setProperty('--paw',size*.31+'px');
    if(!yarn.dataset.state) { x=side(rest); y=floor; }
  }

  function point(e:PointerEvent) {
    const box=mat.getBoundingClientRect();
    return {
      x:(e.clientX-box.left)*mat.offsetWidth/box.width-mat.clientLeft,
      y:(e.clientY-box.top)*mat.offsetHeight/box.height-mat.clientTop
    };
  }

  function plant() {
    stride=undefined; intent=rise=tilt=0;
    delete cat.dataset.step;
    delete cat.dataset.jump;
    face.style.scale=face.style.translate='';
    grips.forEach(paw=>{ paw.style.translate=''; paw.style.rotate=''; });
  }

  function follow(dt:number) {
    if(!stride) {
      if(swat || arc || mat.dataset.paw) return;
      const direction=Math.sign(x-center());
      const limit=Math.max(0,w/2-size*.56);
      const gap=Math.min(Math.abs(x-center())-size*.2,limit-offset*direction);
      if(gap<size*.06) { intent=0; return; }
      intent=direction*((Math.sign(intent)===direction ? Math.abs(intent) : 0)+dt);
      if(Math.abs(intent)<.07) return;
      stride={from:offset,travel:direction*Math.min(size*.44,gap),progress:0};
      cat.dataset.step=direction<0?'left':'right';
    }
    const {from,travel}=stride;
    const t=stride.progress=Math.min(1,stride.progress+dt/(.215+.16*Math.abs(travel)/size));
    const step=ledgeStep(t,travel,size);
    offset=from+travel*step.body;
    cat.style.setProperty('--shift',offset+'px');
    rise=size*step.rise; tilt=step.tilt;
    grips.forEach((paw,i)=>{
      const {progress,arc,angle}=step.paw(i);
      const dx=from+travel*progress-offset;
      paw.style.translate=dx+'px '+(-.065*size*arc)+'px';
      paw.style.rotate=angle+'deg';
    });
    if(t===1) { plant(); intent=Math.sign(travel)*.07; }
  }

  function look(at:Point, lean=false) {
    // Check the empty paw, tip the head, then find the yarn again.
    const t=puzzle ? (elapsed-puzzle.start)/.7 : 1;
    const glance=puzzle ? ease(t/.17)*(1-ease((t-.33)/.43)) : 0;
    const dx=at.x-center()+(puzzle ? (puzzle.x-at.x)*glance : 0);
    const dy=at.y-(h*.91-size*.44+rise)+(puzzle ? (puzzle.y-at.y)*glance : 0);
    const k=32/Math.max(25,Math.hypot(dx,dy));
    cat.style.setProperty('--x',dx*k+'%');
    cat.style.setProperty('--y',dy*k+'%');
    if(lean) {
      const angle=tilt+clamp(dx/(w*.4),-1,1)*6+(puzzle?.turn ?? 0)*glance*12;
      face.style.transform='translateY('+(rise+clamp(dy*.09,-9,4))+'px) rotate('+angle+'deg)';
    }
  }
  function centerEyes() {
    cat.style.removeProperty('--x'); cat.style.removeProperty('--y');
    face.style.transform='';
  }
  mat.addEventListener('pointermove',e=>{
    if(yarn.dataset.state || motion.matches) return;
    if(!w) measure();
    look(point(e));
  });
  mat.addEventListener('pointerleave',()=>{if(!yarn.dataset.state) centerEyes()});

  function draw() {
    yarn.style.transform='translate3d('+(x-r)+'px,'+(y-floor)+'px,0)';
    yarn.style.setProperty('--drop',floor-y+'px');
    yarn.style.setProperty('--shade',String(1-.75*(floor-y)/h));
    if(motion.matches) return;
    art.style.transform='scale('+(1+squash)+','+(1-squash)+') rotate('+spin+'rad)';
    look({x,y},true);
  }

  function retract() {
    swat=undefined;
    puzzle=undefined;
    delete cat.dataset.puzzled;
    if(cat.dataset.jump) plant();
    arms.forEach(arm=>arm.remove());
    arms=[];
    swiping.style.opacity='';
    grips.forEach(paw=>paw.style.opacity='');
    delete mat.dataset.paw; delete mat.dataset.grip;
    delete cat.dataset.hug;
  }
  function reset(keepPosition=false) {
    cancelAnimationFrame(frame); frame=0;
    const id=grab?.id;
    grab=undefined; arc=undefined; hug=undefined; returning=undefined;
    if(id!==undefined && yarn.hasPointerCapture(id)) yarn.releasePointerCapture(id);
    retract(); centerEyes(); plant();
    if(!keepPosition) {offset=0; cat.style.removeProperty('--shift');}
    spark.getAnimations().forEach(a=>a.cancel());
    delete yarn.dataset.state;
    yarn.style.transform=''; art.style.transform='';
    yarn.style.removeProperty('--drop'); yarn.style.removeProperty('--shade');
    // Save the landing as a fraction, so resizing the book keeps it in bounds.
    yarn.style.left=rest===0?'3%':rest===1?'auto':'calc(3% + (94% - var(--size)) * '+rest+')';
    yarn.style.right=rest===1?'3%':'auto';
    spin=squash=vx=vy=elapsed=nextSwat=0;
    caught=false;
  }
  function finish() {
    const hit=caught;
    rest=clamp((x-side(0))/lane(),0,1);
    reset(true);
    onLand(hit);
  }

  // The open paw pivots on its heart pad until the toes curl around the ball.
  function reachFor(px:number, py:number, wrist:number) {
    const angle=Math.atan2(px-wrist,h*.91-py);
    swiping.style.transform='translate('+(px-size*.155)+'px,'+(py-size*.31*.62)+'px) rotate('+angle+'rad)';
  }

  function aim(target:Point, left:boolean) {
    const wrist=center()+(left?-1:1)*size*.38;
    const dx=target.x-wrist, dy=Math.max(size*.245,h*.91-target.y-r*.52);
    const high=grab && (target.y<h*.34 || dy>size*.74);
    // Leave clearance above the ears and keep the wrist attached to the ledge.
    const hop=high ? Math.max(7,Math.min(size*.19,h*.91-size*.9-12)) : 0;
    const limit=hop ? Math.min(size*.74+hop,h*.91-r*1.78-size*.14) : size*.74;
    const reach=Math.min(1,limit/Math.hypot(dx,dy));
    swat={wrist,left,hop,x:wrist+dx*reach, y:h*.91-dy*reach, start:elapsed,tried:false,contact:false};
    if(hop) cat.dataset.jump='crouch';
    else mat.dataset.paw=left?'left':'right';
  }
  const near=(hand:Point)=>Math.hypot(x-hand.x,y-hand.y)<=r*.78+size*.113;

  function take(hand:Swat) {
    if(!sleeve?.naturalWidth) return;
    arms=holdingArms(reachLayer,sleeve,size*.355);
    // A real catch ends this drag. Do not let the old pointer yank the ball
    // away during the hug or fire a synthetic tap when the finger lifts.
    const end=arc?.end ?? side(center()<w*.46 ? 1 : center()>w*.54 ? 0 : hand.left?0:1);
    hug={x,y,left:hand.left,hand,spin:Math.atan2(Math.sin(spin),Math.cos(spin)),end,rise,tilt};
    plant();
    if(grab) ignoreClick=true;
    grab=undefined; swat=undefined; arc=undefined;
    elapsed=vx=vy=0; caught=true;
    mat.dataset.paw='both'; mat.dataset.grip='';
    yarn.dataset.state='catching';
    hold();
  }

  function strike(hand:Swat) {
    hand.tried=true;
    if(!near(hand) || !sleeve?.naturalWidth) return;
    hand.contact=true;
    mat.dataset.grip='';
    squash=.14;
    const dx=hand.x<x?1:-1;
    spark.style.left=(x+dx*r*.82-13)+'px'; spark.style.top=(y-r*.9-13)+'px';
    spark.animate([
      {transform:'scale(.32)',opacity:0},
      {transform:'scale(1.08) rotate(18deg)',opacity:1,offset:.32},
      {transform:'translateY(-12px) scale(.62) rotate(54deg)',opacity:0}
    ],{duration:340});
    if(!grab) take(hand);
  }

  function jump(hand:Swat,t:number) {
    const air=clamp((t-.14)/.42,0,1);
    const arc=4*air*(1-air);
    const load=Math.sin(Math.PI*clamp(t/.14,0,1))+
      .72*Math.sin(Math.PI*clamp((t-.56)/.14,0,1));
    const side=hand.left?-1:1;
    cat.dataset.jump=t<.14?'crouch':t<.56?'air':'land';
    if(t>=.12) mat.dataset.paw=hand.left?'left':'right';
    rise=.038*size*load-hand.hop*arc;
    tilt=-side*(7*arc-2*load);
    const stretch=.03*arc-.055*load;
    face.style.scale=(1-stretch*.6)+' '+(1+stretch);
    // Lean away from the reaching arm and keep the other paw hooked over the rail.
    face.style.translate=(-side*size*.085*arc)+'px 0';
    const other=grips[hand.left?1:0];
    other.style.translate='0 '+Math.max(-size*.022,rise*.18)+'px';
    other.style.rotate=side*arc*8+'deg';
  }

  function miss(hand:Swat) {
    retract();
    puzzle={x:hand.wrist,y:h*.8,start:elapsed,turn:hand.left?-1:1};
    cat.dataset.puzzled=center()<w/2?'right':'left';
    nextSwat=elapsed+.7;
  }

  function reach() {
    if(puzzle && elapsed>=nextSwat) {
      puzzle=undefined;
      delete cat.dataset.puzzled;
    }
    if(stride || returning) return;
    if(!swat && elapsed>=nextSwat) {
      if(arc) {
        aim({x:center(),y:floor-r*1.5},arc.x<center());
        nextSwat=Infinity;
      } else if(grab) {
        aim({x,y},x<center());
        nextSwat=elapsed+.76;
      } else if(elapsed<1.2 && Math.abs(x-center())<size*.64 && y>floor-size*.64) {
        const ahead=clamp(x+vx*.17,r,w-r);
        aim({x:ahead,y:Math.min(floor,y+vy*.17+.08*h)},ahead<center());
        nextSwat=elapsed+.64;
      }
    }
    if(!swat) return;
    const t=elapsed-swat.start;
    const windup=swat.hop ? .12 : 0;
    if(swat.hop) jump(swat,t);
    if(t>=.58+windup || (!swat.hop && grab && Math.abs(x-center())>size*.62 && !near(swat))) {
      if(swat.hop || (grab && swat.tried)) miss(swat);
      else retract();
      return;
    }
    const swing=Math.max(0,t-windup);
    const amount=swing<.22 ? 1-(1-swing/.22)**3 : swing<.39 ? 1 : Math.cos((swing-.39)/.19*Math.PI*.5);
    const dx=swat.x-swat.wrist, dy=h*.91-swat.y;
    reachFor(swat.wrist+dx*amount,h*.91-dy*amount,swat.wrist);
    if(!swat.tried && swing>=.21) return strike(swat);
    if(swat.contact) {
      if(!near(swat)) { swat.contact=false; delete mat.dataset.grip; }
      else if(swing>=.39) take(swat);
    }
  }

  // Gather the ball against the chest, squeeze, dip and push off with both paws.
  function hold() {
    if(!hug) return;
    const t=elapsed, scoop=ease(t/.23);
    const dip=ease((t-.78)/.14), lift=ease((t-.92)/.14);
    const push=dip-lift;
    const cuddle=Math.sin(Math.PI*clamp((t-.23)/.55,0,1));
    const dir=Math.sign(hug.end-center());
    const targetY=h*.81-r*.96;
    x=hug.x+(center()-hug.x)*scoop+dir*size*(.15*lift-.05*push);
    y=hug.y+(targetY-hug.y)*scoop+size*(.042*push-.19*lift-.025*cuddle);
    spin=hug.spin*(1-scoop)+dir*(.32*lift-.12*push);
    squash=.075*cuddle+.11*push;
    rise=hug.rise*(1-scoop)-liftRoom()*scoop+size*.045*push;
    tilt=hug.tilt*(1-scoop)+dir*(5*cuddle-4*push+6*lift);
    cat.toggleAttribute('data-hug',t>.29 && t<.76);
    if(t>=.23 && yarn.dataset.state==='catching') yarn.dataset.state='holding';
    const caughtBy=hug.left?-1:1, hand=hug.hand;
    const flip=ease(t/.105);
    swiping.style.opacity=String(1-flip);
    arms.forEach(({side,pose},i)=>{
      const first=side===caughtBy;
      const close=first?scoop:ease((t-.045)/.185);
      const wrist=center()+side*size*.38;
      const start=first ? hand : {x:wrist,y:h*.81};
      // The loose thread occupies the right fifth of the sprite. Settle
      // around the round part, then let the thread swing as the ball spins.
      const px=x+r*(side*(1.125-.09*cuddle-.06*push)-.17*scoop);
      const py=y+r*.21;
      const ax=start.x+(px-start.x)*close, ay=start.y+(py-start.y)*close;
      const show=first?flip:ease(close/.64);
      if(first && flip<1)reachFor(ax,ay,wrist);
      pose(ax,ay,-side*(9+6*cuddle)+dir*lift*12,show,.9+.1*close);
      grips[i].style.opacity=String(first?0:1-show);
    });
    if(t>=1.06) {
      returning={x,y,end:hug.end};
      hug=undefined; elapsed=0;
      delete mat.dataset.grip;
      yarn.dataset.state='returning';
    }
  }

  function throwBack(ball:Throw) {
    // Follow through before planting each paw, then chase the return without
    // catching it again. A visitor can grab it at any point in this flight.
    const dir=Math.sign(ball.end-ball.x);
    if(mat.dataset.paw) {
      const settle=ease(elapsed/.28);
      rise=-liftRoom()*(1-settle); tilt=dir*6*(1-settle);
      arms.forEach(({side,pose},i)=>{
        const t=ease((elapsed-(side===dir ? .055 : 0))/.22);
        const open=4*t*(1-t);
        const px=ball.x+r*(side*1.125-.17), py=ball.y+r*.21;
        const show=ease((1-t)/.56);
        pose(px+(center()+side*size*.38-px)*t+side*size*.055*open,
          py+(h*.81-py)*t-size*.04*open,dir*12*(1-t)-side*(9-18*open),show,1-.15*t);
        grips[i].style.opacity=String(1-show);
      });
      if(elapsed>=.28) {retract();rise=tilt=0;}
    }
    const time=clamp(elapsed/1.44,0,1);
    const [from,to,peak]=time<.52?[0,.52,.37]:time<.82?[.52,.82,.14]:[.82,1,.043];
    const u=(time-from)/(to-from);
    const height=4*u*(1-u)*Math.min(peak*h,ball.y-r);
    x=ball.x+(ball.end-ball.x)*(1-(1-time)**1.46);
    y=floor-height-(from===0?(floor-ball.y)*(1-u):0);
    spin=dir*(.32*(1-time)+time*Math.PI*2);
  }

  function tossStep(ball:Throw) {
    // A button toss feeds the kitten at its current spot on the ledge.
    const t=Math.min(1,elapsed/.53);
    x=ball.x+(center()-ball.x)*t;
    y=Math.max(r,ball.y+(floor-r*1.5-ball.y)*t-4*t*(1-t)*h*.44);
    spin=(x-ball.x)/r;
  }

  // Gravity and restitution scale with the garden. Short substeps keep fast
  // flicks from skipping a wall or sinking through the sill on slow frames.
  function bounce(dt:number) {
    const rolling=y>=floor && vy===0;
    vx*=Math.exp(-(rolling?5:.42)*dt);
    x+=vx*dt; spin+=vx*dt/r;
    if(x<r || x>w-r) {
      x=clamp(x,r,w-r); vx*=-.76;
      squash=-Math.min(.14,Math.abs(vx)/w*.09);
    }
    if(rolling) {
      // Let the loose end of the yarn settle at the bottom without a rotational snap.
      spin-=Math.atan2(Math.sin(spin),Math.cos(spin))*(1-Math.exp(-15*dt));
      return;
    }
    vy+=5.6*h*dt; y+=vy*dt;
    if(y<r) { y=r; vy=Math.abs(vy)*.68; }
    if(y>=floor) {
      y=floor; vy*=-.62; vx*=.88;
      squash=Math.min(.18,Math.abs(vy)/h*.09);
      if(Math.abs(vy)<h*.26) vy=0;
    }
  }

  function tick(now:number) {
    frame=0;
    const dt=clamp((now-last)/1000,0,.06);
    elapsed+=dt; last=now;
    squash*=Math.exp(-20*dt);
    if(hug) {
      hold();
    } else if(returning) {
      throwBack(returning);
      follow(dt);
      if(elapsed>=1.44 && !stride) return finish();
    } else if(arc) {
      tossStep(arc);
      if(elapsed>.7) { arc=undefined; yarn.dataset.state='bouncing'; }
    } else if(!grab) {
      const steps=Math.max(1,Math.ceil(dt*120));
      for(let i=0;i<steps;i++) bounce(dt/steps);
      if(!stride && ((y===floor && !vy && Math.abs(vx)<12 && Math.cos(spin)>.998 && !swat) || elapsed>3.2)) return finish();
    }
    if(!hug && !returning) { follow(dt); reach(); }
    draw();
    frame=requestAnimationFrame(tick);
  }
  function start(state:'dragging'|'bouncing'|'tossing',delay:number) {
    yarn.dataset.state=state;
    yarn.style.left='0px'; yarn.style.right='auto';
    last=performance.now(); elapsed=0; nextSwat=delay;
    draw();
    if(!motion.matches) frame=requestAnimationFrame(tick);
  }
  function launch() {
    if(grab || frame) return;
    measure();
    arc={x,y,end:side(x<=w/2?1:0)};
    if(motion.matches) { x=arc.end; return finish(); }
    start('tossing',.32);
  }
  toss.onclick=launch;
  yarn.onclick=e=>{if(!ignoreClick || e.detail===0) launch()};

  yarn.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || grab || hug) return;
    ignoreClick=false;
    measure();
    const p=point(e);
    yarn.setPointerCapture(e.pointerId);
    cancelAnimationFrame(frame); frame=0; arc=undefined; returning=undefined;
    plant();
    retract(); caught=false;
    grab={id:e.pointerId,start:p,x:p.x-x,y:p.y-y,samples:[{x,y,t:e.timeStamp}]};
    yarn.dataset.state='held';
  };
  function move(e:PointerEvent) {
    if(!grab || grab.id!==e.pointerId) return;
    const p=point(e);
    if(yarn.dataset.state==='held') {
      if(Math.hypot(p.x-grab.start.x,p.y-grab.start.y)<5) return;
      ignoreClick=true;
      start('dragging',.08);
    }
    const old=x;
    x=clamp(p.x-grab.x,r,w-r); y=clamp(p.y-grab.y,r,floor);
    spin+=(x-old)/r*.45;
    const samples=grab.samples;
    samples.push({x,y,t:e.timeStamp});
    while(samples.length>1 && samples[0].t<e.timeStamp-90) samples.shift();
    draw();
  }
  yarn.onpointermove=move;
  yarn.onpointerup=e=>{
    if(!grab || grab.id!==e.pointerId) return;
    move(e);
    const sample=grab.samples[0];
    grab=undefined;
    if(yarn.dataset.state==='held') {
      // Native click also handles Enter, Space and assistive technology.
      return;
    }
    if(swat?.contact && near(swat)) { take(swat); return; }
    cancelAnimationFrame(frame); frame=0;
    if(motion.matches) return finish();
    const dt=Math.max(.016,(e.timeStamp-sample.t)/1000);
    vx=clamp((x-sample.x)/dt,-2.6*w,2.6*w);
    vy=clamp((y-sample.y)/dt,-3.1*h,3.1*h);
    if(Math.abs(vx)<w*.18) vx=(x<w/2?1:-1)*w*.55;
    if(floor-y<h*.19 && Math.abs(vy)<h*.8) vy=-h*1.95;
    // Changing from a drag to a free ball must not cut an airborne kitten short.
    if(swat?.hop) swat.start-=elapsed;
    else retract();
    start('bouncing',.1);
  };
  function cancel(e:PointerEvent) {
    if(grab?.id===e.pointerId) { ignoreClick=true; reset(); }
  }
  yarn.onpointercancel=cancel;
  yarn.onlostpointercapture=cancel;
  window.addEventListener('blur',()=>{if(grab) reset()});
  new ResizeObserver(()=>{
    if(!mat.clientWidth) return;
    if(w && (w!==mat.clientWidth || h!==mat.clientHeight)) reset();
    measure();
  }).observe(mat);
  return reset;
}
