import { ease } from '../ledge';
import { arc, flickEars } from '../mouseScenes';
import type { ToyStage } from './ledgeToys';
import { planeDrag } from './planeDrag';

type Point={x:number,y:number};
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const clamp=(n:number,low=0,high=1)=>Math.max(low,Math.min(high,n));
let lastRoute=-1;

// Two tapered ribbons trace the actual path, including any mid-flight input.
// Sampling by elapsed time keeps the wake short even on a high-refresh screen.
function wake(runner:HTMLElement,size:number){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.classList.add('ledge-wind','mumo-toy');
  const trails=[0,1].map(()=>svg.appendChild(document.createElementNS(ns,'path')));
  const samples:(Point & {t:number})[]=[];
  runner.prepend(svg);
  return (t:number,x:number,y:number,boost:number)=>{
    const head=samples[0];
    if(head && t-head.t<16)return;
    samples.unshift({x,y,t});
    while(t-samples[samples.length-1].t>530)samples.pop();
    trails.forEach((path,i)=>{
      const top:string[]=[],bottom:string[]=[];
      for(let j=1;j<samples.length-1;j++){
        const a=samples[j-1],b=samples[j],c=samples[j+1];
        const progress=(t-b.t)/(i?350:510);
        if(progress>=1)break;
        const dx=a.x-c.x,dy=a.y-c.y,normal=Math.max(1,Math.hypot(dx,dy));
        const width=size*(i?.014:.023)*arc(progress)*(1+.35*boost);
        const offset=(i?-.115:.115)*size*(1-progress*.7);
        const edge=(d:number)=>(b.x-d*dy/normal).toFixed(1)+','+(b.y+d*dx/normal).toFixed(1);
        top.push(edge(offset+width));bottom.push(edge(offset-width));
      }
      path.setAttribute('d',top.length>1?'M'+top.concat(bottom.reverse()).join(' ')+'Z':'');
    });
  };
}

export function paperFlight(stage:ToyStage){
  const {runner,actor,cat,width:w,size,first,ambush,farEdge,screenX,pose,prop,swat}=stage;
  const plane=runner.querySelector<HTMLElement>('.ledge-prop')!;
  const drawWind=wake(runner,size);
  // The belly sits on the central crease. Rotate its offset around
  // the same bottom-center pivot as the wings, even during a turn.
  const seatHeight=.54*plane.offsetHeight;
  const dir=Math.sign(screenX(1)-screenX(0));
  const span=ambush*2;
  const start=first+size*.11;
  const inset=size*(.87+Math.random()*.18);
  const right=span-inset, left=inset;
  const route=lastRoute=(lastRoute+1+Math.floor(Math.random()*(lastRoute<0?3:2)))%3;
  const firstTurn=1860+Math.random()*320;
  const secondTurn=firstTurn+2350+Math.random()*490;
  const pass=secondTurn+1650;
  const returnTurn=pass+2120+Math.random()*420;
  const finalTurn=returnTurn+1900;
  const wave=Math.random()*Math.PI*2;
  const support=route===0;
  const doubleBack=route===2;
  const initial=1315;
  const low=w*.17;
  let intercept=ambush,planned=false,launched=false,swung=false,graze=false;
  let time=0,previous=0,s=start,rise=0,tilt=14,look=1;
  let breeze=0,pressure=0,windAt=-Infinity,boostAt=-Infinity,gusts=0;
  let pointer:Point|undefined;
  runner.dataset.route=['paw-lift','feint','switchback'][route];

  function spark(x:number,y:number){
    const fleck=document.createElement('img');
    fleck.src='/assets/studio/neko-spark.webp';
    fleck.className='mumo-toy mumo-hello';
    fleck.alt='';
    fleck.style.visibility='visible';
    fleck.style.left=screenX(x)+'px';
    fleck.style.bottom=y+'px';
    runner.append(fleck);
    fleck.animate([{opacity:0,scale:.2},{opacity:1,scale:1.22,offset:.27},
      {opacity:0,scale:.52,translate:'0 -32px',rotate:'25deg'}],{duration:610}).onfinish=()=>fleck.remove();
  }

  const control=planeDrag(stage,boost,spark);
  function boost(){
    if(!runner.hasAttribute('data-boarded') || time-boostAt<480)return;
    // A tap while the pilot is already seated can power the initial launch.
    boostAt=control.active?time:Math.max(time,initial);
    runner.dataset.gust=String(++gusts);
    spark(s,rise+size*.16);
    flickEars(cat);
  }

  function wind(point:Point){
    const last=pointer;
    pointer=point;
    if(!last || time<initial || runner.dataset.flight==='held')return;
    const distance=Math.hypot(point.x-screenX(s),point.y-(innerHeight-rise-size*.64));
    const strength=clamp(1-distance/(size*3.3));
    if(!strength)return;
    const up=last.y-point.y,across=Math.abs(point.x-last.x);
    pressure=clamp(pressure+(up+across*.33)*strength/size,-.7,1);
    windAt=time;
  }

  function dismount(){
    control.dispose();
    if(time<initial && !control.active)return;
    // The drag controller clears the toy layer. Let the paper coast out
    // from its exact pose, independent of the pilot's new destination.
    const paper=plane.cloneNode() as HTMLElement;
    paper.className='empty-glider';
    runner.append(paper);
    const dx=dir*look*size;
    paper.animate([{translate:'0 0',opacity:1},
      {translate:dx*.82+'px '+(-size*.17)+'px',opacity:.98,offset:.35},
      {translate:dx*2.1+'px '+size*1.4+'px',opacity:0,rotate:dir*look*27+'deg'}
    ],{duration:760,easing:'ease-in'}).onfinish=()=>paper.remove();
    delete runner.dataset.flight;
  }

  // Each turn has zero lateral speed at its apex. Altitude keeps changing
  // through the bank so Mumo never comes to a stop at the side of the page.
  function course(t:number){
    const outbound=clamp(t/firstTurn);
    const cross=clamp((t-firstTurn)/(secondTurn-firstTurn));
    const dive=clamp((t-secondTurn)/(pass-secondTurn));
    const climb=clamp((t-pass)/(returnTurn-pass));
    const back=clamp((t-returnTurn)/(finalTurn-returnTurn));
    const profile=[.68,.86,.57][route];
    let x=mix(start,right,ease(outbound));
    let h=(.76*ease(outbound)+.21*arc(outbound));
    if(t>firstTurn){
      x=mix(right,left,ease(cross));
      h=mix(.76,profile,ease(cross))+.18*arc(cross)
        -(.065+route*.035)*Math.sin(2*Math.PI*cross);
    }
    if(t>secondTurn){
      x=mix(left,intercept,ease(dive));
      h=profile*(1-ease(dive))-.063*Math.sin(Math.PI*dive);
    }
    if(t>pass){
      x=mix(intercept,right,ease(climb));
      h=(doubleBack?.48:.68)*ease(climb)+.25*arc(climb);
    }
    if(t>returnTurn){
      x=mix(right,left,ease(back));
      h=mix(doubleBack?.48:.68,.45,ease(back))+(doubleBack?.39:-.22)*arc(back);
    }
    if(doubleBack && t>finalTurn){
      const u=clamp((t-finalTurn)/1820);
      x=mix(left,farEdge+size*.45,u*u*(2-u));
      h=.45+.23*arc(u)-.27*u;
    }else if(!doubleBack && t>returnTurn){
      // Continue the last glide beyond the edge without braking on screen.
      x=mix(right,-size*1.5,back*back*(2-back));
    }
    return {x,h};
  }

  function play(now:number){
    time=now;
    const dt=clamp(time-previous,0,64);
    previous=time;
    const t=time-initial;
    const floor=innerHeight;
    const ceiling=Math.max(low,floor-size*1.83-16);
    const hop=(time-210)/590,board=ease(hop),unfold=ease((time-245)/415);
    const boost=arc((time-boostAt)/1150);
    let yaw=1;
    if(time-windAt>75)pressure*=Math.exp(-dt/210);
    breeze+=(pressure-breeze)*(1-Math.exp(-dt/145));
    const manual=control.play(time,dt,boost,breeze);
    if(manual){
      // A drag is not a gust. Start measuring air movement afresh on release.
      if(runner.dataset.flight==='held')pointer=undefined;
      ({s,rise,tilt,look,yaw}=manual);
      drawWind(t,manual.aim.x,manual.aim.y,manual.speed);
    }else if(t<0){
      if(!launched && time>=1050)launched=swat(true);
      s=first+size*(.59-.48*unfold);
      tilt=14-5*ease((time-1050)/265);
    }else{
      if(!runner.dataset.flight){
        runner.dataset.flight='aloft';
        spark(start+size*.28,size*.41);
        flickEars(cat);
      }
      if(t>=secondTurn && !planned){
        planned=true;
        // Aiming at Neko's real perch makes the swoop work on any screen.
        const perch=dir*(cat.getBoundingClientRect().left-screenX(0));
        intercept=clamp(perch+w*.43,Math.max(left,span*.28),span*.76);
      }
      const p=course(t);
      const rollIn=ease(t/680);
      const cushion=low*rollIn;
      const bump=arc((t-pass+(graze?0:225))/820);
      const flutter=Math.sin(t*.006+wave)*size*.055;
      const height=mix(cushion,ceiling,clamp(p.h))+(flutter+size*breeze*.9)*rollIn
        +size*(boost*1.55+bump*(graze?1.07:.66));
      // Ease into the ceiling. The excess energy becomes a little wing rock.
      const headroom=Math.min(size*.9,ceiling*.25);
      const y=height<ceiling-headroom?height:ceiling-headroom*Math.exp((ceiling-headroom-height)/headroom);
      const dx=p.x-s,dy=y-rise;
      s=p.x;rise=Math.max(0,y);
      const turns=doubleBack?[firstTurn,secondTurn,returnTurn,finalTurn]:[firstTurn,secondTurn,returnTurn];
      look=1;
      for(const at of turns){
        if(t>=at)look*=-1;
        yaw*=1-.71*arc((t-at+205)/410);
      }
      const pitch=clamp(Math.atan2(-dy,Math.abs(dx)+dt*.04)*27,-33,29);
      const wobble=Math.sin(t*.008+wave)*3+(boost?Math.sin((time-boostAt)*.021)*boost*9:0);
      const nudge=Math.sin((t-pass)*.023)*bump*(graze?14:5);
      tilt+=(14+pitch+wobble+nudge-tilt)*(1-Math.exp(-dt/120));
      drawWind(t,screenX(s),floor-rise-size*.57,boost);
      if(!swung && t>=pass-265 && t<pass-65){
        const close=Math.abs(screenX(intercept)-cat.getBoundingClientRect().left)<w*.87;
        graze=support && boost<.1 && Math.abs(breeze)<.15;
        if(close && (swung=swat(graze)))flickEars(cat);
      }
      actor.classList.toggle('joy',boost>.65 || (t>pass+210 && t<pass+740));
    }

    // Seat and wing share a pivot. The pilot turns with the nose and
    // leans into gusts, with a short delay before looking back at Neko.
    const a=tilt*Math.PI/180;
    const facing=look*yaw;
    prop(s,rise,tilt,.4+.6*unfold,facing);
    if(board===1 && !manual){
      if(!runner.hasAttribute('data-boarded'))runner.dataset.boarded='';
      control.sync(s,rise,tilt,look,yaw);
    }
    const seatX=s+facing*seatHeight*Math.sin(a);
    const seatY=rise+seatHeight*Math.cos(a);
    const brace=manual ? manual.bounce*.8+manual.speed*.17 : arc((t-pass+380)/540);
    const squash=.14*arc(time/210)+.1*arc((time-770)/180)-.055*arc(hop)+brace*.14;
    const rider=pose(mix(first,seatX,board),seatY*board+.72*size*arc(hop),
      -14+(tilt-27)*board-9*arc(hop)-brace*3,false,squash,facing);
    if(manual){
      actor.style.setProperty('--mx',String(Math.sign(cat.getBoundingClientRect().left-rider.x)*dir*look));
      actor.style.setProperty('--my',manual.speed>.63?'-.6':'1');
      actor.style.setProperty('--wind',String(.26+.74*manual.speed));
      return manual.aim;
    }
    actor.style.setProperty('--mx',t>pass && t<pass+1150?'-1':'1');
    actor.style.setProperty('--my',time<700 || boost>.4?'-1':'1');
    actor.style.setProperty('--wind',String(clamp(.3+boost+Math.abs(breeze)+brace)));
    const launchAim=ease((time-805)/230)-ease(t/360);
    const catchAim=ease((t-pass+630)/330)-ease((t-pass)/340);
    return {
      x:mix(mix(rider.x,screenX(start+size*.28),launchAim),screenX(intercept),catchAim),
      y:mix(mix(rider.y,floor-size*.41,launchAim),floor-low-size*.44,catchAim)
    };
  }

  function follow(){
    const t=time-initial;
    return control.active || (t>340 && t<secondTurn-520) || t>pass+820;
  }
  return {play,follow,boost,wind,dismount,control};
}
