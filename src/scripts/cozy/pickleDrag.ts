export type Point = { x:number; y:number };
type Grab = {
  id:number; offset:Point; start:Point; time:number; last:number;
  point:Point; velocity:Point; touch:boolean; pull:number;
};
type ReturnShot = {
  player:0|1; start:number; duration:number; grabbedAt:number;
  at:(elapsed:number)=>Point;
};
const bound=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(n,hi));
const unit=(n:number)=>bound(n,0,1);

// Work in court units, including when the ball is way above or outside the
// little stage. The throw bends towards a real paddle, never a new serve.
function lob(from:Point, v:Point, pads:[Point,Point], edges:Point, now:number, grabbedAt:number):ReturnShot {
  const player=from.x+v.x*.32<50?0:1;
  const to=pads[player];
  const distance=Math.hypot(to.x-from.x,to.y-from.y);
  const speed=Math.hypot(v.x,v.y);
  const duration=bound(.59+distance*.005-speed*.0015,.45,1.48);
  const rise=7+Math.min(distance*.105,16)+Math.max(0,v.y)*.063;
  const at=(elapsed:number)=>{
    const t=unit(elapsed/duration);
    // Carry the flick into the first part of the arc. A low or downward
    // throw can skip off the floor, a wild one banks off a viewport edge.
    const carry=duration*t*(1-t)*(1-t);
    const x=from.x+(to.x-from.x)*t+v.x*carry;
    const y=from.y+(to.y-from.y)*t+4*rise*t*(1-t)+Math.min(0,v.y)*carry;
    const rebound=(p:number,lo:number,hi:number)=>
      p<lo ? lo+(lo-p)*.65 : p>hi ? hi-(p-hi)*.65 : p;
    return {x:rebound(x,50-edges.x,50+edges.x),y:rebound(y,2,edges.y)};
  };
  return {player,start:now,duration,at,grabbedAt};
}

export function enablePickleDrag(host:HTMLElement, ball:HTMLImageElement, pads:[Point,Point], signal:AbortSignal) {
  const rect=host.getBoundingClientRect();
  const scale=100/rect.width;
  const edge={x:innerWidth*scale/2-2.6,y:innerHeight*scale-2.6};
  const court=(e:PointerEvent):Point=>({x:(e.clientX-rect.left)*scale,y:(rect.bottom-e.clientY)*scale});
  let displayed:Point={x:0,y:-4};
  let hand:Grab|undefined;
  let flight:ReturnShot|undefined;
  let pointer:Point|undefined;
  let approachTime=-Infinity;
  let canGrab=false;

  ball.draggable=false;
  ball.dataset.noPaws='';
  host.dataset.ball='rally';
  // A brief slow-down gives a moving pointer time to catch the ball. Do
  // not leave a frozen rally underneath a parked cursor.
  const onApproach=(e:PointerEvent)=>{
    if (hand || e.pointerType==='touch' || !e.isPrimary || e.buttons) return;
    pointer=court(e);
    approachTime=performance.now();
  };
  document.addEventListener('pointermove',onApproach,{passive:true,signal});
  ball.addEventListener('dragstart',e=>e.preventDefault(),{signal});
  ball.addEventListener('pointerdown',e=>{
    if (!canGrab || hand || !e.isPrimary || e.button!==0 || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    ball.setPointerCapture(e.pointerId);
    const start=court(e);
    flight=undefined;
    delete host.dataset.receiver;
    hand={id:e.pointerId,start,pull:0,touch:e.pointerType==='touch',point:displayed,
      offset:{x:displayed.x-start.x,y:displayed.y-start.y},
      velocity:{x:0,y:0},time:performance.now(),last:e.timeStamp};
    host.dataset.ball='held';
  },{signal});

  function move(e:PointerEvent){
    if(!hand || hand.id!==e.pointerId) return;
    const p=court(e);
    // Preserve the initial grab point, then ease out any off-center catch.
    // With touch, lift the whole ball clear of the finger as it moves.
    const travel=Math.hypot(p.x-hand.start.x,p.y-hand.start.y);
    const pull=Math.max(hand.pull,unit(travel/((hand.touch?56:32)*scale)));
    hand.pull=pull;
    const lift=hand.touch?32*scale*pull:0;
    const point={
      x:bound(p.x+hand.offset.x*(1-pull),50-edge.x,50+edge.x),
      y:bound(p.y+hand.offset.y*(1-pull)+lift,2.6,edge.y)
    };
    const dt=bound((e.timeStamp-hand.last)/1000,.008,.12);
    const mix=1-Math.exp(-dt*28);
    for(const key of ['x','y'] as const) {
      const velocity=bound((point[key]-hand.point[key])/dt,-180,180);
      hand.velocity[key]+=(velocity-hand.velocity[key])*mix;
    }
    hand.point=point;
    hand.last=e.timeStamp;
  }
  function drop(e?:PointerEvent) {
    if(!hand || (e && e.pointerId!==hand.id)) return;
    const now=performance.now();
    const age=e?Math.max(0,e.timeStamp-hand.last):Infinity;
    const speed=e?.type==='pointerup'?Math.exp(-age/73):0;
    if(e?.type==='pointerup') move(e);
    const {id,point,velocity,time}=hand;
    hand=undefined;
    pointer=undefined;
    flight=lob(point,{x:velocity.x*speed,y:velocity.y*speed},pads,edge,now,time);
    host.dataset.ball='returning';
    host.dataset.receiver=flight.player?'mumo':'neko';
    if(ball.hasPointerCapture(id)) ball.releasePointerCapture(id);
  }
  ball.addEventListener('pointermove',move,{signal});
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)
    ball.addEventListener(name,drop,{signal});
  window.addEventListener('blur',()=>drop(),{signal});
  function dispose() {
    canGrab=false;
    ball.classList.remove('catchable');
    if(hand && ball.hasPointerCapture(hand.id)) ball.releasePointerCapture(hand.id);
    hand=flight=undefined;
  }
  signal.addEventListener('abort',dispose,{once:true});

  return {
    show(shot:Point,visible:boolean) {
      displayed=shot;
      canGrab=!!hand || visible;
      ball.classList.toggle('catchable',canGrab);
    },
    rate(now:number){
      if(!pointer || now-approachTime>350 || !canGrab) return 1;
      const px=Math.hypot(pointer.x-displayed.x,pointer.y-displayed.y)/scale;
      return .2+.8*unit((px-18)/64);
    },
    sample(now:number) {
      if(hand){
        const elapsed=Math.max(0,now-hand.time)/1000;
        const point=hand.point;
        return {point,elapsed,player:undefined,remaining:Infinity,trail:()=>point};
      }
      if(!flight) return;
      const shot=flight;
      const elapsed=Math.max(0,now-shot.start)/1000;
      const remaining=shot.duration-elapsed;
      if(remaining<=0) {
        flight=undefined;
        host.dataset.ball='rally';
        delete host.dataset.receiver;
      }
      return {point:shot.at(elapsed),elapsed:(now-shot.grabbedAt)/1000,player:shot.player,remaining,trail:(lag:number)=>shot.at(elapsed-lag)};
    }
  };
}
