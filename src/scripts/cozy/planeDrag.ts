import { arc, flickEars } from '../mouseScenes';
import { bond } from './bond';
import type { ToyStage } from './ledgeToys';

type Point={x:number,y:number};
type Sample=Point & {t:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

// The plane paints from a bottom pivot but the hand steers its center.
// Keep coordinates relative to Mumo's entrance, including the throw velocity.
export function planeDrag(stage:ToyStage,boost:()=>void,spark:(x:number,y:number)=>void){
  const {runner,actor,cat,width:w,size,ambush,screenX,swat}=stage;
  const wing=runner.querySelector<HTMLImageElement>('.ledge-prop')!;
  const events=new AbortController(),options={signal:events.signal};
  const span=ambush*2,side=Math.sign(screenX(1)-screenX(0));
  const half=wing.offsetHeight/2;
  const margin=size*.81;
  const minY=size*.58;
  const maxY=()=>Math.max(minY,innerHeight-size*1.38-12);
  const local=(x:number)=>side*(x-screenX(0));
  const cruise=clamp(span*.18,125,420);
  const speedLimit=clamp(span*1.29,690,2200);
  let hand:{id:number,dx:number,dy:number,down:Sample}|undefined;
  let waiting=0;
  const samples:Sample[]=[];
  let flying=false,x=0,y=0,tilt=14,face=1,heading=1;
  let vx=0,vy=0,energy=0,time=0,nextSwipe=0,batted=-Infinity;
  const point=(e:PointerEvent):Sample=>({x:local(e.clientX),y:innerHeight-e.clientY,t:e.timeStamp});

  function take(){
    if(!hand || runner.dataset.flight==='held')return;
    clearTimeout(waiting);
    flying=true;
    runner.dataset.flight='held';
    nextSwipe=time+260;
    batted=-Infinity;
    vx=vy=energy=0;
    actor.classList.remove('joy');
    flickEars(cat);
    bond('play');
  }

  function move(e:PointerEvent){
    if(!hand || hand.id!==e.pointerId)return;
    const p=point(e);
    if(runner.dataset.flight!=='held'){
      if(Math.hypot(p.x-hand.down.x,p.y-hand.down.y)<4)return;
      take();
    }
    x=clamp(p.x+hand.dx,margin,span-margin);
    y=clamp(p.y+hand.dy,minY,maxY());
    // A brief rolling window preserves the final flick, even when pointerup
    // repeats the last move. A pause before letting go erases the momentum.
    const last=samples[samples.length-1];
    if(p.t-last.t>95){
      // Start a fresh throw from rest. Don't dilute it with time spent holding.
      samples.length=0;
      samples.push({...last,t:p.t-32});
    }else if((p.x-last.x)*vx<0 && Math.abs(p.x-last.x)>4){
      // A last-second change of direction should win over the approach.
      samples.length=0;
      samples.push(last);
    }
    samples.push(p);
    while(samples.length>2 && samples[1].t<=p.t-95)samples.shift();
    const first=samples[0],dt=Math.max(16,p.t-first.t);
    const dx=p.x-first.x;
    vx=clamp(dx*1000/dt,-3300,3300);
    vy=clamp((p.y-first.y)*1000/dt,-2600,2600);
    if(Math.abs(dx)>6 && Math.abs(vx)>65)heading=Math.sign(vx);
  }

  function release(e?:PointerEvent){
    if(!hand || (e && e.pointerId!==hand.id))return;
    const released=e?.type==='pointerup';
    if(released)move(e);
    const {id}=hand;
    hand=undefined;
    clearTimeout(waiting);
    if(wing.hasPointerCapture(id))wing.releasePointerCapture(id);
    if(runner.dataset.flight!=='held'){
      if(released)boost();
      return;
    }
    if(!released)vx=vy=0;
    const speed=Math.hypot(vx,vy);
    energy=clamp((speed-55)/(span*.47+620),0,1);
    if(Math.abs(vx)>70)heading=Math.sign(vx);
    else if(x<span*.23 || x>span*.77)heading=x<ambush?1:-1;
    // Even a gentle release has enough airspeed for a glide. An upward
    // throw buys lift, a sideways throw carries momentum across the page.
    vx=heading*(cruise+(speedLimit-cruise)*energy*Math.abs(vx)/(speed||1));
    vy=clamp(vy*.63,-640,850)+size*(.6+energy);
    runner.dataset.flight='gliding';
    if(energy>.48)spark(x,y);
    nextSwipe=Math.max(nextSwipe,time+120);
  }

  wing.draggable=false;
  wing.addEventListener('pointerdown',e=>{
    if(hand || e.button!==0 || !e.isPrimary || runner.hasAttribute('data-pressed'))return;
    e.preventDefault();
    wing.setPointerCapture(e.pointerId);
    const down=point(e);
    hand={id:e.pointerId,dx:x-down.x,dy:y-down.y,down};
    samples.length=0;
    samples.push(down);
    waiting=window.setTimeout(take,155);
  },options);
  wing.addEventListener('pointermove',move,options);
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)
    wing.addEventListener(name,release,options);
  window.addEventListener('blur',()=>release(),options);

  function play(now:number,dt:number,gust:number,breeze:number){
    time=now;
    if(!flying)return;
    const held=!!hand;
    if(held){
      y=Math.min(y,maxY());
      const age=performance.now()-samples[samples.length-1].t;
      if(age>66){vx*=Math.exp(-dt/65);vy*=Math.exp(-dt/65)}
    }else{
      const seconds=dt/1000;
      const decay=Math.exp(-seconds*.83);
      vx=heading*cruise+(vx-heading*cruise)*decay;
      energy*=decay;
      // Air drag gradually levels the throw. Lift dissipates as the paper
      // slows, and a low pass flares just before the lower edge.
      const sink=size*(-.83+energy*.86+.2*Math.sin(now*.006)+breeze*1.9+gust*2.3);
      const floorLift=clamp((minY+size*.44-y)/(size*.44),0,1);
      vy+=(sink+floorLift*size*1.36-vy)*(1-Math.exp(-seconds*2.55));
      x+=vx*seconds;
      y+=vy*seconds;
      if(y>=maxY()){y=maxY();vy=Math.min(vy,0)}
      if(y<=minY){y=minY;vy=Math.max(vy,size*.33)}
    }
    const speed=clamp(Math.hypot(vx,vy)/speedLimit,0,1);
    const bounce=arc((time-batted)/415);
    face+=clamp(heading-face,-dt/110,dt/110);
    const look=Math.sign(face)||heading,yaw=.29+.71*Math.abs(face);
    const slope=Math.atan2(-vy,Math.abs(vx)+85);
    const pitch=14+clamp(slope*27,-32,26)-bounce*14+Math.sin(time*.009)*2;
    tilt+=(pitch-tilt)*(1-Math.exp(-dt/89));
    const a=tilt*Math.PI/180;
    const s=x-look*yaw*half*Math.sin(a),rise=y-half*Math.cos(a);
    const near=Math.abs(screenX(x)-cat.getBoundingClientRect().left)<w*.77;
    if(now>=nextSwipe && y<w*1.04 && near && swat('plane'))nextSwipe=now+1230;
    actor.classList.toggle('joy',bounce>.35 || (!held && energy>.57));
    return {s,rise,look,yaw,tilt,speed,bounce,aim:{x:screenX(x),y:innerHeight-y}};
  }

  return {
    play,
    get active(){return flying},
    get pending(){return !!hand && runner.dataset.flight!=='held'},
    sync(s:number,rise:number,angle:number,look:number,yaw:number){
      const a=angle*Math.PI/180;
      x=s+look*yaw*half*Math.sin(a);
      y=rise+half*Math.cos(a);
      tilt=angle;heading=look;
      face=look*clamp((yaw-.29)/.71,0,1);
    },
    contact(aim:Point){
      if(!flying || Math.hypot(aim.x-screenX(x),aim.y-innerHeight+y)>size*.47)return false;
      batted=time;
      spark(x,y-size*.19);
      if(!hand)vy=Math.max(vy,size*3.8);
      flickEars(cat);
      return true;
    },
    dispose(){
      events.abort();
      clearTimeout(waiting);
      if(hand && wing.hasPointerCapture(hand.id))wing.releasePointerCapture(hand.id);
      hand=undefined;
      delete runner.dataset.boarded;
    }
  };
}
