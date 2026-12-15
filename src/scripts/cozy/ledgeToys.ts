import { ease } from '../ledge';
import { flickEars, arc } from '../mouseScenes';
import { choose, friends } from './bond';
import { laserDrag } from './laserDrag';
import { onArrival, bubbleRescue } from './flights';
import { paperFlight } from './paperFlight';

export const ledgeToys=['laser','bubble','plane'] as const;
export type Toy=typeof ledgeToys[number];
export const isToy=(value:unknown):value is Toy=>ledgeToys.some(name=>name===value);

// Keep this rotation independent of the existing chase bag and manual invitations.
const key='nekocode.ledge.toys';
let played:Toy[]=[];
try {
  const list=JSON.parse(sessionStorage.getItem(key)||'[]');
  if(Array.isArray(list))played=Array.from(new Set(list.filter(isToy) as Toy[])).slice(-3);
} catch { /* The page can keep its own list. */ }
export function nextToy():Toy{
  if(!played.length)return 'laser';
  const {neko,mumo}=friends();
  const choices=ledgeToys.filter(name=>played.length===ledgeToys.length
    ? name!==played[played.length-1] : !played.includes(name));
  return choose(choices,name=>{
    if(name==='bubble' && (neko==='sleepy'||mumo==='gentle'))return 4;
    if(name==='plane' && (mumo==='bold'||neko==='playful'))return 4;
    if(name==='laser' && (mumo==='cheeky'||neko==='determined'))return 4;
    return 1;
  });
}
export function rememberToy(name:Toy){
  if(played.length===ledgeToys.length)played=[];
  played.push(name);
  try{sessionStorage.setItem(key,JSON.stringify(played))}catch{}
}

type Point={x:number,y:number};
export type ToyStage={
  runner:HTMLElement;actor:HTMLElement;cat:HTMLElement;
  width:number;size:number;first:number;ambush:number;second:number;farEdge:number;floor:number;
  screenX:(s:number)=>number;
  pose:(s:number,rise:number,tilt:number,running:boolean,squash?:number,facing?:number)=>Point;
  prop:(x:number,rise:number,tilt:number,scale?:number,facing?:number)=>void;
  swat:(hit:boolean|'laser'|'plane')=>boolean;
};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max));

function laser(stage:ToyStage){
  const {runner,actor,cat,width:w,size,first,ambush,floor,screenX,pose,swat}=stage;
  const control=laserDrag(stage);
  const aim=control.carry;
  const dir=screenX(1)>screenX(0)?1:-1;
  const mood=friends();
  const wins=Math.random()<.55+mood.drive*.25-mood.alert*.2;
  const pace=mood.mumo==='bold'?.91:mood.mumo==='cautious'?1.12:1;
  const start=ambush+w*.46;
  const left=Math.max(first+size*.94,ambush-w*.54);
  const right=Math.min(2*ambush-w*.15,ambush+w*(1.03+Math.random()*.32));
  const high=w*(.65+Math.random()*.13);
  const low=w*.155;
  const wait=pace*(465+Math.random()*205);
  let last=0,phase=0,swung=-1;
  function arrival(s:number,rise:number){
    aim(s,rise,start,low,0);
  }
  function play(t:number){
    const direct=control.play(t);
    if(direct)return direct;
    const time=t-last;
    const inReach=()=>Math.abs(dir*(cat.getBoundingClientRect().left-screenX(0))-target)<w*.8;
    // Hold the speck still until the free paw commits. Slip away just
    // before impact on the first two passes and occasionally allow a catch.
    const target=phase===0?start:phase===1?right:left;
    const height=phase===0?low:phase===1?high:w*.25;
    const hit=phase===2 && wins;
    if(swung<0 && time>wait && (inReach() || time>2300) && swat(hit)){
      swung=t;
      runner.dataset.pass=String(phase+1);
      flickEars(cat);
    }
    const since=swung<0?-1:t-swung;
    const move=ease((since-114)/(phase===1?615:490));
    const flash=arc((since-190)/320);
    const waitForPaw=swung<0?ease(time/210)*(1-ease((time-wait+150)/150)):0;
    const jitter=waitForPaw*.035*w;
    let x=target+jitter*Math.sin(time*.013);
    let y=height+jitter*Math.sin(time*.022);
    let glow=phase===0?ease(time/110):1;
    const turn=phase===1?-1:1;
    if(phase<2){
      x+=((phase===0?right:left)-target)*move;
      y+=((phase===0?high:w*.25)-height)*move+w*.17*arc(move);
      if(move===1){phase++;swung=-1;last=t}
    } else if(swung>=0){
      if(hit)glow=1-ease((since-215)/66);
      else {
        x+=(start-target)*move;
        y+=w*.46*arc(move);
        glow=1-ease((since-650)/230);
      }
    }
    const exit=phase===2 && swung>=0?ease((since-1160)/Math.min(1610,660+first*.6)):0;
    const hop=flash*size*.19;
    const s=first-(first+size)*exit;
    const look=exit>0?-1:1;
    actor.classList.toggle('joy',since>310 && since<720 && !hit);
    pose(s,hop,-4-turn*flash*7,exit>0,.095*arc((since-130)/145),look);
    const point=aim(s,hop,exit>0?s-size:x,exit>0?low:y,glow,look);
    // Once the light goes out, Neko tracks the mischievous operator.
    if(phase===2 && swung>=0){
      const back=ease((since-(hit?470:790))/390);
      point.x+=(screenX(s)-point.x)*back;
      point.y+=(floor-size*.42-point.y)*back;
    }
    return point;
  }
  return {arrival,play,control,follow:()=>control.active?control.follow():phase>0 && swung<0};
}

export function toyRoutine(kind:Toy,base:Omit<ToyStage,'prop'|'swat'>){
  const {runner,screenX,size}=base;
  const layers=runner.querySelectorAll<HTMLElement>('.ledge-prop,.paper-fold');
  const direction=screenX(1)>screenX(0)?1:-1;
  const width=size*(kind==='plane'?1.53:kind==='bubble'?1.09:.63);
  for(const layer of layers)layer.style.width=width+'px';
  let free=false,request:'bat'|'miss'|'laser'|'plane'|undefined;
  const stage:ToyStage={
    ...base,
    prop(x,rise,angle,scale=1,facing=1){
      const transform='translate('+screenX(x)+'px,'+(-rise)+'px) translateX(-50%) scaleX('+(direction*facing)+') rotate('+angle+'deg) scale('+scale+')';
      for(const layer of layers){
        layer.style.visibility='visible';
        layer.style.transform=transform;
      }
    },
    swat(hit){
      if(!free || request)return false;
      request=typeof hit==='string'?hit:hit?'bat':'miss';return true;
    }
  };
  const plane=kind==='plane'?paperFlight(stage):undefined;
  const game=kind==='laser'?laser(stage):{
    arrival:(s:number,rise:number)=>onArrival(kind,stage,s,rise),
    play:plane?.play ?? bubbleRescue(stage),follow:plane?.follow ?? (()=>false),control:undefined
  };
  let time=0,previous=0;
  return {
    arrival:game.arrival,control:game.control,plane,
    play(now:number){
      if(previous && !plane?.control.pending)time+=clamp(now-previous,0,64);
      previous=now;
      return game.play(time);
    },
    follow:()=>!request&&game.follow(),
    update(canStrike:boolean,strike:(kind?:'bat'|'laser'|'plane')=>void){
      if(request && canStrike)strike(request==='miss'?undefined:request);
      free=canStrike && !request;
      request=undefined;
    }
  };
}
