type Point = { x:number; y:number };
type Grab = Point & { id:number; start:Point; samples:(Point & { t:number })[] };
type Swat = Point & { start:number; wrist:number; tried:boolean };
const clamp = (v:number, lo:number, hi:number) => Math.max(lo,Math.min(hi,v));

// All distances are in the garden's own CSS pixels. Only the button captures
// the pointer, so scrolling and tapping elsewhere in the book stay native.
export function setupYarn(mat:HTMLElement, toss:HTMLButtonElement, motion:MediaQueryList,
  onLand:(caught:boolean)=>void) {
  const yarn = mat.querySelector<HTMLButtonElement>('.yarn')!;
  const art = yarn.querySelector('img')!;
  const cat = mat.querySelector<HTMLElement>('.play-cat')!;
  const face = cat.querySelector<HTMLElement>('.pat')!;
  const paw = mat.querySelector<HTMLElement>('.toy-reach i')!;
  const spark = mat.querySelector<HTMLImageElement>('.toy-spark')!;
  let w=0, h=0, r=0, size=0, floor=0;
  let x=0, y=0, vx=0, vy=0, spin=0, squash=0;
  let frame=0, last=0, elapsed=0, rest=0;
  let grab:Grab|undefined, swat:Swat|undefined;
  let arc:(Point & { end:number })|undefined;
  let caught=false, ignoreClick=false, nextSwat=0;
  const lane = () => w*.94-2*r;
  const side = (fraction:number) => w*.03+r+lane()*fraction;

  function measure() {
    w=mat.clientWidth; h=mat.clientHeight;
    r=yarn.offsetWidth/2; size=cat.offsetWidth;
    floor=h*.96-r;
    paw.style.setProperty('--paw',size*.31+'px');
    if(!yarn.dataset.state) { x=side(rest); y=floor; }
  }

  function point(e:PointerEvent) {
    const box=mat.getBoundingClientRect();
    return {
      x:(e.clientX-box.left)*mat.offsetWidth/box.width-mat.clientLeft,
      y:(e.clientY-box.top)*mat.offsetHeight/box.height-mat.clientTop
    };
  }

  function look(at:Point, lean=false) {
    const dx=at.x-w/2, dy=at.y-(h*.91-size*.44);
    const k=32/Math.max(25,Math.hypot(dx,dy));
    cat.style.setProperty('--x',dx*k+'%');
    cat.style.setProperty('--y',dy*k+'%');
    if(lean) {
      const tilt=clamp(dx/(w*.4),-1,1);
      face.style.transform='translateY('+clamp(dy*.09,-9,4)+'px) rotate('+(tilt*6)+'deg)';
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
    delete mat.dataset.paw; delete mat.dataset.grip;
  }
  function reset() {
    cancelAnimationFrame(frame); frame=0;
    const id=grab?.id;
    grab=undefined; arc=undefined;
    if(id!==undefined && yarn.hasPointerCapture(id)) yarn.releasePointerCapture(id);
    retract(); centerEyes();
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
    rest=arc ? Number(arc.end>w/2) : clamp((x-side(0))/lane(),0,1);
    reset();
    onLand(hit);
  }

  // A paw commits to one spot. Pull the yarn away during the windup to dodge it.
  function aim(target:Point, left:boolean) {
    const wrist=w/2+(left?-1:1)*size*.38;
    const dx=target.x-wrist, dy=Math.max(size*.245,h*.91-target.y-r*.52);
    const reach=Math.min(1,size*.74/Math.hypot(dx,dy));
    swat={wrist,x:wrist+dx*reach, y:h*.91-dy*reach, start:elapsed,tried:false};
    mat.dataset.paw=left?'left':'right';
  }
  function strike(hand:Swat) {
    hand.tried=true;
    if(Math.hypot(x-hand.x,y-hand.y)>r*.78+size*.113) return;
    caught=true;
    mat.dataset.grip='';
    squash=.14;
    const dx=hand.x<x?1:-1;
    spark.style.left=(x+dx*r*.82-13)+'px'; spark.style.top=(y-r*.9-13)+'px';
    spark.animate([
      {transform:'scale(.32)',opacity:0},
      {transform:'scale(1.08) rotate(18deg)',opacity:1,offset:.32},
      {transform:'translateY(-12px) scale(.62) rotate(54deg)',opacity:0}
    ],{duration:340});
    // While held the ball belongs to the visitor. Once loose, Neko can bat it away.
    if(!grab && !arc) {
      vx=(hand.wrist<w/2?1:-1)*w*.86;
      vy=-h*1.8;
    }
  }
  function reach() {
    if(!swat && elapsed>=nextSwat) {
      if(arc) {
        aim({x:arc.x+(arc.end-arc.x)*.46,y:floor-r*1.5},arc.x<w/2);
        nextSwat=Infinity;
      } else if(grab) {
        aim({x,y},x<w/2);
        nextSwat=elapsed+.76;
      } else if(elapsed<.8 && Math.abs(x-w/2)<size*.64 && y>floor-size*.64) {
        const ahead=clamp(x+vx*.17,r,w-r);
        aim({x:ahead,y:Math.min(floor,y+vy*.17+.08*h)},ahead<w/2);
        nextSwat=Infinity;
      }
    }
    if(!swat) return;
    const t=elapsed-swat.start;
    if(t>=.58) {retract();return;}
    const amount=t<.22 ? 1-(1-t/.22)**3 : t<.39 ? 1 : Math.cos((t-.39)/.19*Math.PI*.5);
    const dx=swat.x-swat.wrist, dy=h*.91-swat.y;
    const angle=Math.atan2(dx,dy)*amount;
    const px=swat.wrist+dx*amount, py=h*.91-dy*amount;
    paw.style.transform='translate('+(px-size*.155)+'px,'+(py-size*.31*.42)+'px) rotate('+angle+'rad)';
    if(!swat.tried && t>=.21) strike(swat);
    if(t>.39) delete mat.dataset.grip;
  }

  // Keep the familiar three arcs for a button toss, including its landing side.
  function tossStep() {
    if(!arc) return;
    const time=elapsed/1.15;
    const [from,to,peak]=time<.46?[0,.46,.47]:time<.83?[.46,.83,.28]:[.83,1,.075];
    const t=(time-from)/(to-from);
    const height=4*t*(1-t)*peak*h+Math.max(0,1-Math.abs(time-.46)/.32)*r*1.5;
    x=arc.x+(arc.end-arc.x)*time;
    y=Math.max(r,floor-height-(floor-arc.y)*(1-time));
    spin=Math.sign(arc.end-arc.x)*time*Math.PI*2;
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
    if(arc) {
      if(elapsed>=1.15) return finish();
      tossStep();
    } else if(!grab) {
      const steps=Math.max(1,Math.ceil(dt*120));
      for(let i=0;i<steps;i++) bounce(dt/steps);
      if((y===floor && !vy && Math.abs(vx)<12 && Math.cos(spin)>.998 && !swat) || elapsed>3.2) return finish();
    }
    reach(); draw();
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
    if(motion.matches) return finish();
    start('tossing',.29);
  }
  toss.onclick=launch;
  yarn.onclick=e=>{if(!ignoreClick || e.detail===0) launch()};

  yarn.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || grab) return;
    ignoreClick=false;
    measure();
    const p=point(e);
    yarn.setPointerCapture(e.pointerId);
    cancelAnimationFrame(frame); frame=0; arc=undefined;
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
    cancelAnimationFrame(frame); frame=0;
    if(motion.matches) return finish();
    const dt=Math.max(.016,(e.timeStamp-sample.t)/1000);
    vx=clamp((x-sample.x)/dt,-2.6*w,2.6*w);
    vy=clamp((y-sample.y)/dt,-3.1*h,3.1*h);
    if(Math.abs(vx)<w*.18) vx=(x<w/2?1:-1)*w*.55;
    if(floor-y<h*.19 && Math.abs(vy)<h*.8) vy=-h*1.95;
    retract();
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
