import { ease } from '../ledge';
import { arc, flickEars } from '../mouseScenes';
import { bond } from './bond';
import type { ToyStage } from './ledgeToys';

type Point={x:number,y:number};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

// As in the rest of the visit, measure x from the entrance edge and height
// from the floor. Only the pointer input and the final paint need mirroring.
export function laserDrag(stage:ToyStage){
  const {runner,actor,cat,width:w,size,ambush,floor,screenX,pose,swat}=stage;
  const pen=runner.querySelector<HTMLImageElement>('.ledge-prop')!;
  const dot=runner.querySelector<HTMLElement>('.ledge-dot')!;
  const ray=runner.querySelector<HTMLElement>('.ledge-ray')!;
  const side=screenX(1)>screenX(0)?1:-1;
  const span=ambush*2, len=pen.offsetWidth, radius=len/2;
  const base=size*.123, reach=size*.23+radius;
  const local=(x:number)=>side*(x-screenX(0));
  const catX=()=>local(cat.getBoundingClientRect().left);
  let px=0,py=0,angle=0,mx=0,my=0,face=1;
  let target:Point={x:0,y:floor};
  let sweep=1;
  let clock=0,since=0,nextSwipe=0,boop=-Infinity;
  let grip:{id:number,dx:number,dy:number,stamp:number,vx:number}|undefined;
  let phase:'auto'|'held'|'fetch'|'returned'='auto';
  const events=new AbortController(),options={signal:events.signal};
  const edge=()=>Math.max(0,clock-since);

  function paint(x:number,y:number,a:number,lightX:number,lightY:number,glow:number){
    px=x;py=y;angle=a;
    pen.style.visibility='visible';
    pen.style.transform='translate('+screenX(x)+'px,'+-y+'px) translate(-50%,50%) scaleX('+side+') rotate('+a+'rad)';
    dot.style.opacity=String(glow);
    dot.style.transform='translate('+screenX(lightX)+'px,'+-lightY+'px) translate(-50%,50%)';
    if(phase==='held'){
      const length=Math.max(0,Math.hypot(lightX-x,lightY-y)-radius);
      ray.style.transform='translate('+screenX(x)+'px,'+-y+'px) scaleX('+side+') rotate('+a+'rad) translateX('+radius+'px) scaleX('+length+')';
    }
    return target={x:screenX(lightX),y:floor-lightY};
  }
  function carry(s:number,h:number,x:number,y:number,glow:number,look=1){
    mx=s;my=h;face=look;
    const gripX=s+look*size*.23, gripY=h+base;
    const a=Math.atan2(gripY-y,look*Math.max(1,(x-gripX)*look));
    actor.style.setProperty('--my',String(clamp((gripY-y)/size,-1,1)));
    actor.style.setProperty('--mx','1');
    return paint(gripX+Math.cos(a)*radius,gripY-Math.sin(a)*radius,a,x,y,glow);
  }

  // Keep the pen beneath the grab point. Project the red dot into the
  // kitten's reach even when a finger is at the very top of a tall screen.
  function project(){
    // At the bottom turn the beam in a continuous arc around the finger
    // rather than letting the spot pass through the barrel.
    const tilt=mix(-1.12,Math.PI/2,ease((py-base)/(len*1.55)));
    const high=ease((py-len*1.35)/len);
    const dx=mix(sweep*len*1.08*Math.cos(tilt),clamp((ambush-px)*.12,-len*.55,len*.55),high);
    const x=clamp(px+dx,9,span-9);
    const y=clamp(mix(py-len*1.08*Math.sin(tilt),py*.52-w*.07,high),w*.13,w*1.05);
    const pulse=arc((clock-boop)/300);
    return paint(px,py,Math.atan2(py-y,x-px),x,y,1-pulse*.85);
  }
  function steer(e:PointerEvent){
    if(!grip || e.pointerId!==grip.id)return;
    const x=clamp(local(e.clientX)-grip.dx,radius+2,span-radius-2);
    const dt=Math.max(12,e.timeStamp-grip.stamp);
    grip.vx=clamp(.48*grip.vx+.52*(x-px)/dt,-1.2,1.2);
    grip.stamp=e.timeStamp;
    px=x;py=clamp(floor-e.clientY-grip.dy,base,floor-radius-3);
    project();
  }
  let startX=0,startY=0,startAngle=0,landX=0,endX=0,from=0,fromY=0;
  let fall=0,delay=0,run=0,turn=1,swung=-1;
  function release(e?:PointerEvent){
    if(!grip || (e && grip.id!==e.pointerId))return;
    if(e?.type==='pointerup')steer(e);
    const {id,vx,stamp}=grip;
    grip=undefined;
    if(pen.hasPointerCapture(id))pen.releasePointerCapture(id);
    runner.dataset.laser=phase='fetch';
    since=clock;
    startX=px;startY=py;startAngle=angle;
    from=mx;fromY=my;
    const drift=performance.now()-stamp<115?vx*size*.72:0;
    landX=clamp(px+drift,radius+4,span-radius-4);
    // Even a short drop rolls a few steps away from the waiting mouse.
    if(Math.abs(landX-from)<reach+size*.37){
      const away=from<ambush?1:-1;
      landX=clamp(from+away*(reach+size*.65),radius+4,span-radius-4);
    }
    turn=landX>=from?1:-1;
    endX=landX-turn*reach;
    if(endX<size*.39 || endX>span-size*.39){
      turn=-turn;
      endX=landX-turn*reach;
    }
    fall=clamp(1000*Math.sqrt(2*(py-base)/(1850+floor*2.5)),165,720);
    run=clamp(280+Math.abs(endX-from)*1.22,345,1750);
    delay=Math.max(125,fall+265-run);
    flickEars(cat);
  }
  pen.draggable=false;
  pen.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || grip || runner.hasAttribute('data-pressed'))return;
    e.preventDefault();
    pen.setPointerCapture(e.pointerId);
    grip={id:e.pointerId,dx:local(e.clientX)-px,dy:floor-e.clientY-py,stamp:e.timeStamp,vx:0};
    runner.dataset.laser=phase='held';
    delete runner.dataset.pass;
    actor.classList.remove('joy');
    since=clock;boop=-Infinity;nextSwipe=clock+350;
    from=mx;fromY=my;
    sweep=px<ambush?1:-1;
    flickEars(cat);
    bond('play');
    project();
  },options);
  pen.addEventListener('pointermove',steer,options);
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)
    pen.addEventListener(event,release,options);
  window.addEventListener('blur',()=>release(),options);

  function tease(t:number){
    const startled=arc(t/405);
    mx=mix(from,clamp(from,size*.48,span-size*.48),ease(t/400));
    my=fromY*(1-ease(t/225))+size*.35*startled;
    if(Math.abs(px-mx)>size*.32)face=Math.sign(px-mx);
    actor.style.setProperty('--mx','1');
    actor.style.setProperty('--my',String(clamp((my-py)/size,-1,.6)));
    pose(mx,my,-6-14*startled-3*Math.sin(t*.007),false,.12*arc((t-365)/135),face);
    const point=project();
    if(clock>=nextSwipe && Math.abs(local(point.x)-catX())<w*.71 && swat('laser')){
      nextSwipe=clock+1070+Math.random()*470;
    }
    return point;
  }

  function fetch(t:number){
    // The pen and runner have independent clocks. Mumo brakes with the
    // snout at the cap after the last bounce, regardless of drop height.
    const u=clamp(t/fall,0,1),bounce=arc((t-fall)/190),settle=arc((t-fall-190)/110);
    const x=mix(startX,landX,ease(t/(fall+210)));
    const y=mix(startY,base,u*u)+size*(.28*bounce+.075*settle);
    const spin=(turn>0?0:Math.sign(startAngle||1)*Math.PI);
    const a=mix(startAngle,spin,ease(u))+turn*(.35*bounce-.14*settle);
    const p=ease((t-delay)/run),dash=p>0 && p<1;
    mx=mix(from,endX,p);
    const leap=arc((p-.31)/.48)*Math.min(1,Math.abs(endX-from)/(1.4*w));
    my=fromY*(1-ease(t/180))+size*.36*leap;
    const squash=.12*arc(t/145)+.11*arc((t-delay-run+60)/160);
    face= dash ? Math.sign(endX-from) : turn;
    actor.style.setProperty('--my',String(-1+u));
    actor.style.setProperty('--mx','1');
    pose(mx,my,-4-12*leap,dash,squash,face);
    paint(x,y,a,local(target.x),floor-target.y,1-ease(t/130));
    if(t>=delay+run+95){
      runner.dataset.laser=phase='returned';
      since=clock;swung=-1;
      bond('mouse');
    }
    return {x:screenX(x),y:floor-y};
  }

  function returned(t:number){
    // Triumph hop, a teasing sweep back toward Neko, then scamper out.
    const hop=arc(t/450);
    const look=endX<ambush?1:-1;
    const aimX=clamp(endX+look*(size*1.24+Math.min(w*.55,Math.abs(endX-ambush)*.37)),20,span-20);
    const bright=ease((t-395)/180);
    const x=aimX+look*w*.09*Math.sin(t*.009);
    const y=w*(.29+.19*arc((t-465)/790));
    if(swung<0 && t>990 && Math.abs(catX()-x)<w*.72 && swat(false))swung=t;
    const slide=ease((t-(swung>=0?swung+105:2100))/440);
    const exit=ease((t-2570)/Math.min(1460,630+Math.min(endX,span-endX)*.86));
    const s=mix(endX,look>0?-size:span+size,exit);
    const flip=ease((t-65)/305);
    const facing=t<220?turn:look;
    pose(s,size*.26*hop,-4-8*hop,exit>0,.095*arc((t-420)/180),facing);
    if(t<370 && look!==turn){
      // Swing the pen over Mumo's head as the mouse turns toward Neko.
      mx=s;my=size*.26*hop;face=facing;
      const a=turn>0?-Math.PI*flip:-Math.PI*(1-flip);
      return paint(mx+reach*Math.cos(a),my+base-size*.78*Math.sin(a),a,x,y,0);
    }
    const point=carry(s,size*.26*hop,x+look*w*.22*slide,
      mix(base,y+w*.34*arc(slide),bright)*(1-exit)+base*exit,bright*(1-ease((t-2070)/330)),facing);
    return t<340 || exit>0?{x:screenX(s),y:floor-size*.33}:point;
  }

  return {
    carry,
    get active(){return phase!=='auto'},
    follow:()=>phase==='held' || (phase==='returned' && swung<0 && edge()<2020),
    play(time:number){
      clock=time;
      const t=edge();
      if(phase==='held')return tease(t);
      if(phase==='fetch')return fetch(t);
      if(phase==='returned')return returned(t);
    },
    contact(aim:Point){
      if(!grip || floor-aim.y>w*.99 || Math.hypot(aim.x-target.x,aim.y-target.y)>w*.14)return false;
      boop=clock;
      flickEars(cat);
      return true;
    },
    dispose(){
      events.abort();
      if(grip && pen.hasPointerCapture(grip.id))pen.releasePointerCapture(grip.id);
      grip=undefined;
      delete runner.dataset.laser;
      ray.remove();
    }
  };
}
