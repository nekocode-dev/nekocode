import { bond, friends } from './cozy/bond';
import { ease } from './ledge';
import { catchesMumo, mouseCatch } from './mouseCatch';
import { holdingArt } from './holdArms';
import { arc, flickEars } from './mouseScenes';
import type { Cursor } from './neko';

const clamp = (v:number, min:number, max:number) => Math.max(min,Math.min(max,v));

/** Take over the same painted mouse, including during a jump or a second grab.
 * Use viewport pixels for the pointer and the bottom of the body for landing. */
export function mouseDrag(
  runner:HTMLElement, cat:HTMLElement, layer:HTMLElement,
  press:()=>void, takeOver:()=>void, sayHi:()=>void,
) {
  const arm=holdingArt(cat);
  const actor = runner.querySelector<HTMLElement>('.mumo')!;
  const body = actor.querySelector<HTMLElement>('.mm-rump')!;
  const events = new AbortController();
  const options = {signal:events.signal};
  const view = layer.getBoundingClientRect();
  const w = parseFloat(getComputedStyle(cat).fontSize);
  const size = actor.offsetWidth;
  const radius = size*.31;
  const floor = view.bottom-radius;
  const center = () => cat.getBoundingClientRect().left;
  const limitX = (x:number) => clamp(x,view.left+radius,view.right-radius);
  let grab: {id:number; start:Cursor; dx:number; dy:number; time:number} | undefined;
  let hold = 0;
  let cradle:ReturnType<typeof mouseCatch> | undefined;
  let x=0, y=0, vx=0, vy=0, facing=1;
  let phase: 'idle'|'held'|'fall'|'run'|'scoop'|'dodge'|'gone' = 'idle';
  let last=0, began=0, nextSwipe=0, tilt=0;
  let fromX=0, fromY=0, toX=0, duration=0, height=0, cross=false;

  function setPhase(next:typeof phase,time:number) {
    phase=next;
    runner.dataset.play=next;
    began=last=time;
    fromX=x;
    fromY=y;
  }

  function draw(lean:number, running=false, squash=0) {
    actor.classList.toggle('running',running);
    actor.style.transform='translate('+(x-view.left)+'px,'+(y-floor)+'px) translateX(-50%) '+
      'scaleX('+facing+') rotate('+lean+'deg) scale('+(1+squash)+','+(1-squash)+') translateX(-15%)';
    actor.style.setProperty('--mx',String(Math.sign(center()-x)*facing));
    actor.style.setProperty('--my',phase==='held' ? '1' : '-.6');
    return {x,y};
  }

  function releasePaws() {
    cradle?.reset();
    cradle=undefined;
  }

  function takeControl() {
    clearTimeout(hold);
    releasePaws();
    takeOver();
    runner.style.opacity='';
    runner.querySelectorAll('.mumo-toy,.mumo-hello,.paper-dash > img').forEach(el=>el.remove());
    actor.classList.remove('joy');
    delete runner.dataset.goodbye;
  }

  function scoop(time:number, at=x) {
    if (phase==='idle') {
      // The idle tag scene joins the same catch at its current position.
      takeControl();
      x=at;
      y=floor;
      facing=x<center() ? 1 : -1;
    }
    // If the sprite hasn't loaded, let the idle visitor jump away.
    if(!arm.naturalWidth){
      setPhase('dodge',time);
      cross=false;
      facing=x<center()?-1:1;
      height=w*.38;
      duration=465;
      toX=x+facing*w*.84;
      return;
    }
    setPhase('scoop',time);
    cradle=mouseCatch(cat,runner,view,w,size,x,center(),facing,arm);
  }

  function pickUp() {
    if (!grab) return;
    takeControl();
    flickEars(cat);
    bond('mouse');
    setPhase('held',performance.now());
    nextSwipe=began+380;
    vx=vy=tilt=0;
    facing=x<center() ? 1 : -1;
    draw(0);
  }

  function move(event:PointerEvent) {
    if (!grab || event.pointerId!==grab.id) return;
    if (phase!=='held') {
      if (Math.hypot(event.clientX-grab.start.x,event.clientY-grab.start.y)<5) return;
      pickUp();
    }
    const dt=Math.max(.012,(event.timeStamp-grab.time)/1000);
    const px=limitX(event.clientX-grab.dx);
    const py=clamp(event.clientY-grab.dy,view.top+radius,floor);
    vx=clamp((px-x)/dt,-1100,1100);
    vy=clamp((py-y)/dt,-850,850);
    if (Math.abs(vx)>170) facing=Math.sign(vx);
    x=px; y=py;
    grab.time=event.timeStamp;
    draw(tilt);
  }

  function letGo(tap:boolean) {
    if (!grab) return;
    clearTimeout(hold);
    const id=grab.id;
    grab=undefined;
    delete runner.dataset.pressed;
    if (actor.hasPointerCapture(id)) actor.releasePointerCapture(id);
    if (phase!=='held') {
      if (tap) sayHi();
      return;
    }
    setPhase('fall',performance.now());
    // Gravity decides the flight time. Limit the flick so a fast throw
    // always leaves room to land and play out the getaway.
    const gravity=2.8*view.height+1200;
    vy=clamp(vy*.42,-Math.sqrt(2*gravity*Math.max(0,y-view.top-radius)),400);
    duration=Math.max(85,1000*(Math.sqrt(vy*vy+2*gravity*(floor-y))-vy)/gravity);
    toX=limitX(x+clamp(vx*duration*.00053,-w*.86,w*.86));
  }

  actor.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || grab || phase==='gone' || runner.dataset.laser==='held' || runner.dataset.flight==='held') return;
    e.preventDefault();
    actor.setPointerCapture(e.pointerId);
    const box=body.getBoundingClientRect();
    x=box.left+box.width/2;
    y=clamp(box.top+box.height/2,view.top+radius,floor);
    grab={id:e.pointerId,start:{x:e.clientX,y:e.clientY},dx:e.clientX-x,dy:e.clientY-y,time:e.timeStamp};
    runner.dataset.pressed='';
    press();
    hold=window.setTimeout(pickUp,180);
  },options);
  actor.addEventListener('pointermove',move,options);
  actor.addEventListener('pointerup',e=>{
    if (grab?.id!==e.pointerId) return;
    if (Math.hypot(x-e.clientX+grab.dx,y-e.clientY+grab.dy)>1) move(e);
    letGo(true);
  },options);
  for (const type of ['lostpointercapture','pointercancel'] as const) {
    actor.addEventListener(type,e=>{ if (grab?.id===e.pointerId) letGo(false); },options);
  }
  window.addEventListener('blur',()=>letGo(false),options);

  function land(time:number) {
    y=floor;
    setPhase('run',time);
    const away=Math.sign(x-center()) || (x<view.left+view.width/2 ? 1 : -1);
    const space=away>0 ? view.right-x : x-view.left;
    // When cornered, run back towards Neko and vault over the reaching paw.
    cross=space<Math.min(w*1.15,view.width*.34);
    facing=cross ? -away : away;
    const edge=facing===1 ? view.right-radius*1.45 : view.left+radius*1.45;
    toX=cross ? x+facing*Math.max(0,Math.abs(x-center())-w*.59) : edge;
    const {alert,trust}=friends();
    duration=clamp(Math.abs(toX-x)/(w*(2.4+.6*alert-.24*trust))*1000,360,2200);
  }

  function target(time:number):Cursor {
    const dt=clamp((time-last)/1000,0,.06);
    last=time;
    const t=Math.max(0,time-began);
    if (phase==='held') {
      vx*=Math.exp(-dt*7);
      vy*=Math.exp(-dt*7);
      tilt+=(facing*vx*.019-tilt)*(1-Math.exp(-dt*13));
      return draw(tilt+Math.sin(t*.007)*3,false,-.06*arc(t/270));
    }
    if (phase==='fall') {
      const u=clamp(t/duration,0,1);
      x=fromX+(toX-fromX)*u*(1.45-.45*u);
      y=Math.min(floor,fromY+(floor-fromY)*u*u+vy*duration*.001*u*(1-u));
      if (u===1) land(time);
      return draw(tilt*(1-u),false,-.07*arc(u));
    }
    if (phase==='run') {
      const progress=ease((t-100)/duration);
      // A cornered mouse brakes just in front of the advancing cat.
      const step=fromX+(toX-fromX)*progress;
      const room=(center()-x)*facing-w*.52;
      x=cross ? x+facing*Math.max(0,Math.min(room,(step-x)*facing)) : step;
      return draw(-4-7*ease((t-duration)/200),progress>0 && progress<1 && (!cross || room>0),.15*arc(t/155));
    }
    if (cradle) {
      const pose=cradle.frame(t);
      x=pose.x;
      y=floor-pose.rise;
      facing=pose.facing;
      if (pose.done) phase='gone';
      draw(pose.lean,pose.running,pose.squash);
      return {x:pose.lookX,y};
    }
    const u=clamp((t-65)/duration,0,1);
    const run=Math.max(0,t-65-duration);
    x=fromX+(toX-fromX)*u+facing*w*run*.0033;
    y=floor-height*arc(u);
    if (x<view.left-size || x>view.right+size) phase='gone';
    return draw(-4-15*Math.sin(2*Math.PI*u),true,.1*arc(t/65)+.09*arc(run/110));
  }

  function dispose() {
    clearTimeout(hold);
    releasePaws();
    events.abort();
    if (grab && actor.hasPointerCapture(grab.id)) actor.releasePointerCapture(grab.id);
    grab=undefined;
    delete runner.dataset.pressed;
    runner.classList.remove('can-drag');
  }

  runner.classList.add('can-drag');
  return {
    lift:0, target, dispose, scoop,
    get pressed(){ return !!grab; },
    get pending(){ return !!grab && phase!=='held'; },
    withinReach:(aim:Cursor)=>phase==='held' && Math.hypot(x-aim.x,y-aim.y)<size*.35,
    get clearance(){ return phase==='held' ? .39 : .56; },
    active:()=>runner.isConnected && phase!=='gone',
    searching:(time:number)=>!!cradle || (phase==='dodge' && cross && time-began<950),
    update(time:number,ready:boolean,free:boolean,strike:(kind?:'tease')=>void) {
      if (!ready) return;
      cat.classList.add('engaged');
      if (!free || Math.abs(x-center())>w*.79) return;
      if (phase==='held' && time>=nextSwipe) {
        nextSwipe=time+1260+Math.random()*390-180*friends().drive;
        strike('tease');
      }
      if (phase!=='run' || time-began<300) return;
      if (arm.naturalWidth && catchesMumo()) return scoop(time);
      strike();
      bond('escape');
      setPhase('dodge',time);
      cross=(center()-x)*facing>0;
      duration=cross ? 740 : 465;
      height=w*(cross ? .86 : .38);
      toX=cross ? center()+facing*w*.74 : x+facing*w*.84;
      if (cross) {
        cat.style.setProperty('--duck','.2em');
        cat.dataset.escape=facing>0 ? 'right' : 'left';
      }
    },
    finish(immediate:boolean) {
      dispose();
      delete cat.dataset.chase;
      delete cat.dataset.escape;
      cat.style.removeProperty('--duck');
      if (immediate || phase==='gone') runner.remove();
      else runner.animate([{opacity:1},{opacity:0,translate:'0 12px'}],{duration:170}).onfinish=()=>runner.remove();
    }
  };
}
