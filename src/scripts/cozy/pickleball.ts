import { mouse } from '../mouse';
import { art } from '../../data/pikolbol';
import { enablePickleDrag, type Point } from './pickleDrag';

const endings = ['bonk','fish','tape'] as const;
const clamp = (v:number) => Math.max(0, Math.min(1,v));
const smooth = (v:number) => { const s=clamp(v); return s*s*(3-2*s); };
const bump = (v:number) => Math.sin(Math.PI*clamp(v));
const rad = Math.PI/180;

// Above the bottom edge is positive Y. The same contact points drive the
// paddle pivots, ball and comic effects, including in narrow phone layouts.
function arc(from:Point, to:Point, fraction:number, lift:number):Point {
  const t=clamp(fraction);
  return {x:from.x+(to.x-from.x)*t, y:from.y+(to.y-from.y)*t+4*lift*t*(1-t)};
}
function place(el:HTMLElement, x:number,y:number,angle=0,sx=1,sy=sx) {
  el.style.transform='translate('+x.toFixed(3)+'em,'+(-y).toFixed(3)+'em) rotate('+angle+'deg) scale('+sx+','+sy+')';
}
function pop(el:HTMLElement,t:number,x:number,y:number,life:number,turn:number) {
  const visible=t>=0 && t<life;
  el.hidden=!visible;
  if (!visible) return;
  const size=(smooth(t/.1)+.16*bump((t-.06)/.18))*smooth((life-t)/.16);
  place(el,x,y+t*3,turn*(1+bump(t/.3)),size);
}

export async function playPickleball(
  host:HTMLElement, template:HTMLTemplateElement, signal:AbortSignal, number:number
) {
  const ending=endings[number%endings.length];
  const fish=ending==='fish', tape=ending==='tape';
  const stage=document.createElement('div');
  stage.className='pickle-stage';
  stage.innerHTML='<i class="pb-shadow"></i>'+mouse;
  host.append(stage);
  const mumo=stage.querySelector<HTMLElement>('.mumo')!;
  const shadow=stage.querySelector<HTMLElement>('.pb-shadow')!;
  const cat=document.createElement('div');
  cat.className='pb-cat';
  cat.dataset.mouth='smile';
  cat.append(template.content.querySelector('.neko-face')!.cloneNode(true));
  const ears=cat.querySelectorAll<HTMLElement>('.ear');
  stage.append(cat);

  function sprite(cls:string,name:string,studio=false) {
    const image=new Image();
    image.alt='';
    image.className='pb-'+cls;
    image.src=(studio?'/assets/studio/neko-':art)+name+'.webp';
    stage.append(image);
    return image;
  }
  const grip=sprite('grip','grip-left',true);
  const arm=sprite('arm','hold',true);
  const paddle=sprite('paddle','kidlat');
  const mini=sprite('mini',fish?'bangus':'bulaklak');
  const net=sprite('net','side-net');
  const trail=[sprite('ball pb-trace','ball'),sprite('ball pb-trace','ball')];
  const ball=sprite('ball','ball');
  const plok=sprite('fx','plok');
  const bonk=sprite('fx pb-bonk','boink');
  const question=sprite('fx pb-question','question',true);
  const heart=sprite('fx pb-heart','heart',true);
  const tiny=sprite('fx pb-tiny','heart',true);
  const stars=Array.from({length:3},()=>sprite('star','star'));
  // Bound the wait on a cold connection so a stalled image never owns the ledge.
  const images=Array.from(stage.querySelectorAll('img'),img=>img.decode());
  let timer=0;
  try {
    const ready=await Promise.race([
      Promise.all(images).then(()=>true),
      new Promise<boolean>(done=>{timer=window.setTimeout(()=>done(false),4000)}),
      new Promise<boolean>(done=>signal.addEventListener('abort',()=>done(false),{once:true}))
    ]);
    if (!ready || signal.aborted || !host.isConnected) return false;
  } finally { clearTimeout(timer); }

  // The ball is two units in radius. Each center sits just outside the
  // leading edge of the tilted paddle face on that player's contact frame.
  const left={x:37.35,y:13.4}, right={x:67.55,y:12.15};
  const drag=enablePickleDrag(host,ball,[left,right],signal);
  const clearance=100*innerWidth/host.getBoundingClientRect().width/2-23;
  const hits=[1.92];
  const flights=fish?[.82,.76,.66]:tape?[.75,.91,.65,.74,.58]:[.94,.8,.93,.68,.74];
  for (const duration of flights) hits.push(hits[hits.length-1]+duration);
  const last=hits[hits.length-1];
  const impact=last+(tape?1.13:1.06);
  const exit=impact+2.42;
  const finish=exit+.89;
  const target=tape?{x:85,y:14.1}:{x:15,y:19.2};
  const cord={x:50,y:10.2};
  function position(t:number) {
    if(t<hits[0]) return arc({x:37,y:-4},left,(t-1.04)/.88,13.3);
    for(let i=1;i<hits.length;i++){
      if(t>hits[i]) continue;
      const dt=hits[i]-hits[i-1];
      return arc(i%2?left:right,i%2?right:left,(t-hits[i-1])/dt,13*dt*dt);
    }
    if(fish) return arc(right,{x:-12,y:-3},(t-last)/1.4,18);
    if(tape && t<last+.48) return arc(right,cord,(t-last)/.48,1.5);
    if(t<impact) return tape ? arc(cord,target,(t-last-.48)/.65,9) : arc(right,target,(t-last)/1.06,16);
    const elapsed=t-impact;
    // Bonk, a smaller second bounce, then a precarious balance between the ears.
    if(elapsed<.46) return arc(target,target,elapsed/.46,5);
    if(elapsed<.72) return arc(target,target,(elapsed-.46)/.26,1.65);
    if(elapsed<1.38) return target;
    return arc(target,{x:tape?108:-9,y:-4},(elapsed-1.38)/.94,6);
  }

  type Steal = ReturnType<typeof drag.sample>;
  let lean=0, reach=0, chase=0, spin=0;
  function draw(t:number, steal?:Steal, dtFrame=0) {
    const enter=smooth((t-.12)/.72), leave=smooth((t-exit)/.76);
    const dt=t-impact;
    const shot=steal?.point ?? position(t);
    const held=steal && steal.player===undefined;
    const trying=steal ? smooth(steal.remaining/.34) : 0;
    const high=clamp((shot.y-19)/25);
    const tease=steal?.elapsed ?? 0;
    // Head, paw and mouse lag the pointer by different amounts. Keep the
    // grip planted and blend back onto the exact contact frame before a hit.
    const follow=1-Math.exp(-dtFrame*11);
    lean+=(Math.tanh((shot.x-26)/22)*trying-lean)*follow;
    reach+=(clamp((shot.y-8)/24)*trying-reach)*follow;
    chase+=(Math.tanh((shot.x-78)/18)*trying-chase)*follow;
    const stretch=reach*trying;
    const pounce=bump((tease%1.38)/.52)*trying;
    const bob=trying*Math.sin(tease*5);
    const catStep=lean*trying;
    const mouseStep=chase*trying;
    let hit=0;
    while(hit<hits.length-1 && t>=hits[hit+1]) hit++;
    const elapsed=t-hits[hit];
    // Prepare for a return while the other player finishes the follow-through.
    const pair=hits.findIndex((time,i)=>i%2===0 && t<time+.45);
    const c=steal ? (steal.player===0?-steal.remaining:-1) : t-hits[pair<0?hits.length-2:pair];
    const m=steal ? (steal.player===1?-steal.remaining:-1) : t-hits[hit%2===0?hit+1:hit];
    // Wind up just before the next stroke, then recoil and settle on the ledge.
    const wind=(d:number)=>bump((d+.38)/.38);
    const swing=(d:number)=>smooth((d+.18)/.18)*(1-smooth((d-.04)/.32));
    const lost=fish?smooth((dt+.9)/.3):0;
    const dizzy=!fish && dt>0 && dt<1.42;
    const duck=dizzy?bump(dt/.32)*2.5+bump((dt-.46)/.23)*.8:0;
    const toss=bump((dt-1.15)/.38);
    const lift=1.8*bump((t-.32)/.63);
    const cx=15+1.12*swing(c)-.85*wind(c)+lost*2+2.4*catStep;
    const cy=8.5-23*(1-enter+leave)+lift+1.1*swing(c)-(tape?0:duck)+.35*Math.sin(t*4)+1.95*stretch+1.3*stretch*pounce+.28*bob;
    const tilt=8*catStep+2.2*bob+5*swing(c)-4*wind(c)+lost*10+(tape?0:toss*-13)+(dizzy&&!tape?5*Math.sin(dt*16):0);
    place(cat,cx,cy,tilt);
    place(grip,6.7,-1.5-9*(1-smooth(t/.43)+smooth((t-exit-.27)/.5)),4*swing(c));
    const px=26.2+1.05*swing(c)-1.4*wind(c)+3*catStep;
    const py=4.25+1.35*swing(c)-1.25*wind(c)-19*(1-enter+leave)-lost*2+stretch*(3.1+2*pounce)+.45*bob;
    place(arm,px,py,5+6*swing(c)+8*catStep);
    place(paddle,px,py,11-26*wind(c)+26*swing(c)+19*bump(c/.25)+19*lost+27*catStep-13*stretch+15*pounce);
    const happy=(fish && dt>-.53 && dt<1.94)||(tape && dt>.3 && dt<2);
    cat.classList.toggle('squint',happy||(!tape&&dizzy&&dt<.35));
    cat.classList.toggle('blink',(t>.85 && t<.94)||(t>3.07 && t<3.16));
    const mouth=held && high>.55?'meow':held && pounce>.4?'chirp':happy?'chirp':(!fish && !tape && dt>-.33 && dt<1.53)?'meow':'smile';
    if(cat.dataset.mouth!==mouth) cat.dataset.mouth=mouth;
    const dx=(fish && dt>-.75?74:shot.x)-cx,dy=cy-(fish && dt>-.75?9:shot.y);
    const distance=Math.max(6,Math.hypot(dx,dy));
    cat.style.setProperty('--look-x',(dx/distance*35)+'%');
    cat.style.setProperty('--look-y',(dy/distance*35)+'%');
    const twitch=bump((t-1.09)/.22)+bump((dt-.53)/.28)+pounce;
    ears.forEach((ear,i)=>ear.style.rotate=((i?1:-1)*(twitch*13+(!tape?duck*8:0)))+'deg');

    // The little paddle pivots at Mumo's snout and moves with every hop.
    const arriving=1-smooth((t-.22)/.89);
    const departing=smooth((t-exit)/.85);
    const turning=smooth((t-exit+.31)/.25);
    const facing=1-2*turning;
    const travel=arriving+departing;
    const hop=3.15*bump((m+.22)/.44);
    const celebrate=tape?0:3.65*(bump((dt-.36)/.45)+bump((dt-.91)/.47));
    const mx=88.1+travel*clearance-1.75*swing(m)+wind(m)+Math.min(2,mouseStep*8);
    const leap=bump(((tease+.72)%1.38)/.46)*trying;
    const my=leap*(1.6+4.8*stretch)+hop+celebrate+(tape?toss*2:0)+2.1*bump(turning)+.72*Math.abs(Math.sin(travel*12));
    const angle=12*stretch+7*leap+7*swing(m)+4*wind(m)+5*bump((dt+.55)/.6);
    const squash=tape?duck*.065:0;
    place(mumo,mx,my,angle*facing,(-1-squash*.5)*facing,1-squash);
    place(shadow,mx-2*facing,0,0,1-my*.09,1);
    const mxToBall=mx-6*facing-shot.x, myToBall=my+4-shot.y;
    const gaze=Math.max(3,Math.hypot(mxToBall,myToBall));
    mumo.style.setProperty('--mx',(mxToBall*facing/gaze).toFixed(2));
    mumo.style.setProperty('--my',(myToBall/gaze).toFixed(2));
    mumo.classList.toggle('running',travel>0);
    mumo.classList.toggle('joy',!tape && dt>.1 && dt<1.85);
    const noseY=my+1.82+8.2*Math.sin(angle*rad);
    place(mini,mx-8.15*facing,noseY,(-21+25*wind(m)-23*swing(m)-16*bump(m/.3)-celebrate*6+14*mouseStep-18*leap)*facing,facing,1);
    place(net,50,-11*(1-smooth(t/.5)+smooth((t-exit-.13)/.68)),tape?9*bump((t-last-.48)/.27):0);
    trail.forEach((dot,i)=>{
      const lag=(2-i)*.026;
      const prev=steal?.trail(lag) ?? position(t-lag);
      const factor=clamp(Math.hypot(shot.x-prev.x,shot.y-prev.y)*.56);
      place(dot,prev.x,prev.y,spin,(.56+i*.25)*factor);
    });
    place(ball,shot.x,shot.y,spin);
    drag.show(shot,shot.y>=1.8 && t<exit);
    if(t>exit+.15) stage.style.opacity=String(1-smooth((t-exit-.39)/.5));

    pop(plok,elapsed,hit%2?78:27,hit%2?23:26,.44,hit%2?8:-8);
    pop(bonk,fish?-1:dt,tape?77:26,tape?22:27,.74,tape?8:-8);
    if(held && high>.45) pop(question,tease%3.6-.72,7,25,1.36,-12);
    else pop(question,fish?-1:dt-.77,tape?71:31,19,1.48,12);
    pop(heart,fish?dt+.54:dt-1.62,fish||tape?23:80,fish?22:20,fish?2.25:.96,-9);
    pop(tiny,fish?dt+.28:-1,29,19,1.65,14);
    stars.forEach((star,i)=>{
      // Reuse the bonk stars as a twinkling halo while the ball is stolen.
      if(held) {
        const phase=tease*2.4+i*2*Math.PI/3;
        const size=(.51+.19*Math.sin(phase*2))*smooth(tease/.18);
        star.hidden=false;
        place(star,shot.x+Math.cos(phase)*5.6,shot.y+Math.sin(phase)*5.6,phase*47,size);
        return;
      }
      star.hidden=!dizzy;
      if (!dizzy) return;
      const a=dt*6+i*2*Math.PI/3;
      const depth=Math.sin(a);
      const size=(.83+.17*depth)*smooth(dt/.14)*smooth((1.42-dt)/.25);
      place(star,target.x+Math.cos(a)*9,target.y+5+depth*2.4,a*36,size);
    });
  }

  draw(0);
  host.classList.add('ready');
  return new Promise<boolean>(resolve=>{
    let frame=0, lastFrame=0, t=0, played=false;
    const end=()=>{
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort',cancel);
      resolve(played);
    };
    const cancel=()=>{
      cancelAnimationFrame(frame);
      if(!host.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
      host.classList.add('leaving');
      host.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(110%)',opacity:0}],
        {duration:280,easing:'cubic-bezier(.5,0,.8,.4)',fill:'forwards'}).finished.then(end,end);
    };
    signal.addEventListener('abort',cancel,{once:true});
    function tick(now:number) {
      if (!host.isConnected) return end();
      const delta=Math.max(0,(now-(lastFrame||now))/1000);
      lastFrame=now;
      const steal=drag.sample(now);
      if(steal) {
        // The normal rally clock stops for as long as the ball is stolen.
        // Join a fresh exchange at the receiving paddle, even on a late grab.
        t=1.35;
        if(steal.player!==undefined && steal.remaining<=0) t=hits[steal.player];
      } else t+=delta*drag.rate(now);
      spin+=delta*(steal && steal.player===undefined ? 65 : 455);
      draw(t,steal && steal.remaining>0 ? steal : undefined,delta);
      played ||= t>=impact;
      if (t>=exit+.38) host.classList.add('leaving');
      if (t>=finish) end();
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  });
}
