import { Stage, arc, smooth, cat, mouse, img, picture, neko, reduced } from './stage';
import { paperPilot } from '../mouse';
import '../../styles/toys.css';

const prop=(name:string)=>picture('/assets/cozy/'+name+'.webp','toy-'+name);
const limit=(x:number,min=0,max=1)=>Math.min(max,Math.max(x,min));
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
const bond=(detail:'play'|'mouse')=>window.dispatchEvent(new CustomEvent('neko-bond',{detail}));

type Point={x:number,y:number};
function place(el:HTMLElement,x:number,y:number){
  el.style.left=x+'%';
  el.style.top=y+'%';
}

// The board captures one gesture at a time. Controls outside it still scroll
// the dialog, and every action also has a button for taps or keyboard play.
function gestures(s:Stage,handlers:{
  start:(p:Point,event:PointerEvent)=>void;
  move?:(p:Point)=>void;
  end?:(p:Point)=>void;
  cancel?:()=>void;
}){
  const board=s.board;
  let pointer:number|undefined;
  const point=(e:PointerEvent)=>{
    const r=board.getBoundingClientRect();
    return {x:limit((e.clientX-r.left)/r.width)*100,y:limit((e.clientY-r.top)/r.height)*100};
  };
  board.onpointerdown=e=>{
    if(pointer!==undefined||!e.isPrimary||e.button!==0)return;
    pointer=e.pointerId;
    board.setPointerCapture(pointer);
    handlers.start(point(e),e);
  };
  board.onpointermove=e=>{if(pointer===e.pointerId)handlers.move?.(point(e))};
  board.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=undefined;
    handlers.end?.(point(e));
  };
  function cancel(e?:PointerEvent){
    if(pointer===undefined || (e && pointer!==e.pointerId))return;
    if(board.hasPointerCapture(pointer))board.releasePointerCapture(pointer);
    pointer=undefined;
    handlers.cancel?.();
  }
  board.addEventListener('lostpointercapture',cancel);
  board.onpointercancel=cancel;
  window.addEventListener('blur',()=>cancel(),{signal:s.signal});
}

function sparkle(s:Stage,x:number,y:number){
  if(reduced.matches)return;
  for(const [dx,dy] of [[-7,1],[2,-9],[8,-1]]){
    const star=new Image();
    star.alt='';star.src=neko('spark');star.className='toy-twinkle';
    s.board.append(star);
    place(star,x,y);
    star.animate([
      {transform:'scale(.1)'},
      {transform:'translate('+dx*.68+'cqw,'+dy*.68+'cqw) scale(1.1)',offset:.55},
      {transform:'translate('+dx+'cqw,'+dy+'cqw) scale(.2)',opacity:0}
    ],{duration:420,easing:'ease-out'}).onfinish=()=>star.remove();
  }
}

// Lead with the eyes, brace the near paw on the sill, then reach with the
// opposite one. Both toys use the same ledge geometry on tall and wide boards.
function kitten(s:Stage){
  const pal=s.find('.pal'),muzzle=s.find('.muzzle'),left=s.find('.mitt'),right=s.find('.mitt.two');
  let x=32;
  function gaze(p:Point){s.gaze(limit((p.x-x)/19,-1,1),limit((p.y-58)/28,-1,1))}
  async function reach(target:Point,touch:()=>void){
    const from=x,side=target.x>=x?1:-1;
    const paw=side>0?right:left,ground=side>0?left:right;
    const to=limit(target.x-11*side,16,84);
    let touched=false;
    await s.frame(690,t=>{
      const brace=arc(limit(t/.2)),leap=arc(limit((t-.18)/.74));
      const swipe=arc(limit((t-.32)/.52)),land=arc(limit((t-.86)/.14));
      x=blend(from,to,smooth(limit((t-.15)/.435)));
      pal.style.left=x-16+'%';
      const lift=limit(78-target.y,0,17);
      pal.style.bottom=16+leap*lift+'%';
      muzzle.style.scale=(1+brace*.04+land*.05)+' '+(1-brace*.12-land*.08);
      ground.style.translate=(leap*lift*side*2.6)+'% 0';
      paw.style.translate='0 '+(-swipe*limit(78-lift-target.y,0,14)*7)+'%';
      paw.classList.toggle('reaching',swipe>.12);
      paw.style.rotate=side*swipe*27+'deg';
      if(!touched&&t>=.565){touched=true;touch()}
    });
  }
  return {gaze,reach};
}

export function laser(s:Stage){
  s.board.innerHTML=cat+mouse+'<span class="laser-grip">'+prop('laser')+'</span><span class="toy-dot"></span>';
  const dot=s.find('.toy-dot'),pen=s.find('.laser-grip'),mumo=s.find('.mumo');
  const kitty=kitten(s);
  let target={x:57,y:68},count=0,stolen=false,busy=false,queued=false;
  const next:Point[]=[];
  let grip:Point|undefined;
  let mouseX=88,side=-1,handle={x:0,y:0},angle=0;
  // Every new grab invalidates the former owner's motion, including a
  // half-finished retrieval. Only one kitten reach can be in flight.
  let turn=0;
  const ratio=()=>s.board.clientWidth/s.board.clientHeight;
  function mouseAt(x:number,direction:number,hop=0){
    mouseX=x;side=direction;
    mumo.style.left=x+'%';
    mumo.style.scale=side+' 1';
    mumo.style.bottom=12+hop+'%';
  }
  function drawPen(x:number,y:number,tilt:number,direction=side){
    handle={x,y};
    place(pen,x,y);
    pen.style.transform='scaleX('+direction+') rotate('+tilt+'rad)';
  }
  mouseAt(mouseX,side);
  s.board.dataset.pointer='mumo';
  function aim(p:Point){
    target={x:limit(p.x,4,96),y:limit(p.y,6,94)};
    place(dot,target.x,target.y);
    if(!grip){
      // Rotate the barrel around the cap at Mumo's nose, in screen pixels.
      if((target.x-mouseX)*side < -11 && mouseX>=24 && mouseX<=76)mouseAt(mouseX,-side);
      const cap=mouseX+side*7.7;
      const a=Math.atan2((target.y-84)/ratio(),Math.max(4,(target.x-cap)*side));
      drawPen(cap+side*7.5*Math.cos(a),84+7.5*ratio()*Math.sin(a),a);
    }
    kitty.gaze(target);
  }
  async function steal(){
    const current=turn;
    stolen=true;
    s.board.classList.add('stolen');
    s.say('Yoink! Mumo has the pointer.');
    s.win('laser');s.mood('puzzled');
    bond('mouse');
    const start=target;
    await s.frame(510,t=>{
      if(turn!==current)return;
      aim({x:blend(start.x,17,smooth(t)),y:blend(start.y,62,smooth(t))-21*arc(t)});
    });
    if(turn!==current)return;
    s.mood();
    await Promise.all([
      kitty.reach(target,()=>{if(turn===current)sparkle(s,17,62)}),
      s.frame(1030,t=>{
        if(turn!==current)return;
        const u=smooth(limit((t-.21)/.77));
        aim({x:17+59*u,y:62-36*arc(u)});
      })
    ]);
    if(turn!==current)return;
    mumo.classList.add('joy');s.mood('puzzled');
    s.say('Mumo wins this round. Your turn again!');
    s.board.classList.remove('stolen');
    stolen=false;
  }
  async function play(p:Point,press=false){
    if(stolen || s.board.dataset.pointer==='fetch' || (press && grip))return;
    if(press&&busy){
      if(next.length<2)next.push(p);
      return;
    }
    if(!busy && !grip)turn++;
    aim(p);
    if(busy){queued=true;return}
    busy=true;queued=false;
    s.mood();mumo.classList.remove('joy');
    const start=target,current=turn;
    let hit=false;
    await kitty.reach(start,()=>{
      if(current!==turn)return;
      hit=Math.hypot(start.x-target.x,start.y-target.y)<9&&start.y>30&&start.y<82;
      if(hit)sparkle(s,target.x,target.y);
      else s.mood('puzzled');
    });
    if(current===turn && ++count%3===0){
      if(grip){
        s.win('laser');bond('play');s.say('Mumo wants it back! Let go to see the chase.');
      }else{
        queued=false;next.length=0;await steal();
      }
    }else if(current===turn){
      if(hit)s.mood('happy');
      s.say((hit?'Boop! Right on the dot.':'Missed by a whisker!')+(count%3===2?' Mumo is watching…':''));
      bond('play');
    }
    busy=false;
    const move=next.shift();
    if(move||queued)void play(move||target);
  }
  function steer(p:Point){
    if(!busy||Math.hypot(p.x-target.x,p.y-target.y)>1.5)void play(p);
  }
  function drag(p:Point){
    if(!grip)return steer(p);
    // Keep the light ahead of the barrel and clear of the fingertip.
    const x=limit(p.x+grip.x,8,92),dx=(50-x)*.33;
    const dy=-Math.sqrt(16*16-dx*dx);
    const y=limit(p.y+grip.y,6-dy*ratio(),88);
    angle=Math.atan2(dy,dx*side);
    drawPen(x,y,angle);
    steer({x:x+dx,y:y+dy*ratio()});
  }
  function grab(p:Point,e:PointerEvent){
    if(!pen.contains(e.target as Node))return void play(p);
    turn++;queued=false;next.length=0;stolen=false;
    s.board.classList.remove('stolen');
    s.board.dataset.pointer='held';
    mumo.classList.remove('running','joy');
    mumo.style.rotate='';
    grip={x:handle.x-p.x,y:handle.y-p.y};
    drag(p);
    s.say('You got it! Move the light past Neko’s paws.');
  }
  async function fetchPen(){
    if(!grip)return;
    grip=undefined;
    const current=++turn;
    queued=false;next.length=0;
    s.board.dataset.pointer='fetch';
    s.say('Here comes Mumo!');
    const from=mouseX,drop=handle;
    // Approach the nearer cap, leaving room for Mumo even at the corners.
    const dir=drop.x<26?-1:drop.x>74?1:drop.x>from?1:-1;
    const to=drop.x-15.2*dir;
    // Keep the barrel's direction independent of Mumo's mid-run turn.
    const tilt=side===dir?angle:-Math.PI-angle;
    const distance=Math.abs(to-from);
    const duration=500+distance*9;
    await s.frame(duration,t=>{
      if(current!==turn)return;
      const ms=t*duration,u=limit(ms/320),bounce=arc(limit((ms-320)/170));
      const step=smooth(limit((ms-150)/(duration-150)));
      const hop=arc(limit((step-.25)/.56));
      const facing=step<.93?Math.sign(to-from)||dir:dir;
      mouseAt(blend(from,to,step),facing,(distance<12?3:6)*hop);
      mumo.classList.toggle('running',step>0&&step<1);
      mumo.style.rotate=(-facing*12*arc(limit(ms/185)))+'deg';
      drawPen(drop.x,blend(drop.y,84,u*u)-3*bounce,tilt*(1-smooth(u))+.08*bounce,dir);
      kitty.gaze(handle);
    });
    if(current!==turn)return;
    s.board.dataset.pointer='mumo';
    sparkle(s,drop.x-dir*6,81);
    mumo.classList.add('joy');
    bond('mouse');s.mood('puzzled');
    s.say('Mumo got it back! Grab it again.');
    await s.frame(370,t=>{
      if(current!==turn)return;
      const u=smooth(t);
      aim({x:blend(drop.x,drop.x+dir*12,u),y:84-22*u-8*arc(t)});
    });
  }
  const low=s.button('Sweep low',()=>play({x:target.x<50?71:18,y:64},true));
  const high=s.button('Aim high',()=>play({x:target.x<50?62:26,y:19},true));
  s.keys(k=>{if(k==='l')low.click();if(k==='h')high.click()});
  gestures(s,{start:grab,move:drag,end:()=>void fetchPen(),cancel:()=>void fetchPen()});
  aim(target);s.say('Tease Neko with the little red dot.');
  s.help('Drag the pointer from Mumo and let go for a chase. Tap to aim, or press L for low and H for high.');
}

export function bubbles(s:Stage){
  s.board.innerHTML=cat+mouse;
  const mumo=s.find('.mumo'),kitty=kitten(s);
  type Soap=Point&{el:HTMLElement,size:number,rider:boolean};
  const floating=new Set<Soap>();
  let count=0,busy=false,riding=false,last:Point|undefined;
  function float(b:Soap,x:number,y:number){
    b.x=x;b.y=y;
    place(b.el,x,y);
    if(b.rider){
      // Center the rump, leaving room for the curling tail.
      place(mumo,x+1.6,y-1.2);
      mumo.style.rotate=(x-65)*.65+'deg';
    }
  }
  async function release(b:Soap){
    s.win('bubbles');bond('mouse');
    s.say('Pop! Mumo is free. One more ride?');
    mumo.classList.add('joy');
    await s.frame(580,t=>{
      const u=limit(t/.7),bounce=arc(limit((t-.7)/.3));
      place(mumo,blend(b.x+1.6,82,smooth(t)),blend(b.y-1.2,70,u*u)-5*bounce);
      mumo.style.rotate=15*Math.sin(2*Math.PI*t)+'deg';
    });
    riding=false;kitty.gaze({x:81,y:71});
    mumo.classList.remove('riding','joy');
  }
  function pop(b:Soap){
    if(!floating.delete(b))return;
    b.el.remove();sparkle(s,b.x,b.y);
    if(b.rider)void release(b);
    popButton.disabled=!floating.size;
  }
  async function blow(p:Point){
    if(floating.size>=10)return;
    const rider=++count%4===0&&!riding;
    const size=rider?29:11+count%3*3;
    const el=new Image();
    el.alt='';el.className='toy-bubble';el.src='/assets/cozy/bubble.webp';el.style.width=size+'%';
    const b={el,x:p.x,y:p.y,size,rider};
    floating.add(b);s.board.append(el);
    popButton.disabled=false;
    s.mood();
    if(rider){
      kitty.gaze({x:62,y:33});
      riding=true;mumo.classList.add('riding');
      s.say('Mumo is floating away! Pop the big bubble.');
      await s.frame(1100,t=>{if(floating.has(b))float(b,82-20*smooth(t),70-37*smooth(t))});
      while(floating.has(b)&&!reduced.matches)await s.frame(3400,t=>{
        if(floating.has(b))float(b,62+8*Math.sin(t*2*Math.PI),33+5*Math.sin(t*4*Math.PI));
      });
      return;
    }
    const start={x:limit(p.x,10,90),y:limit(p.y,16,86)};
    float(b,start.x,start.y);
    if(reduced.matches)return;
    if(!busy&&!riding&&start.y>=49){
      busy=true;
      kitty.gaze(start);
      await kitty.reach(start,()=>pop(b));
      busy=false;
    }else{
      await s.frame(3600,t=>{
        if(floating.has(b))float(b,start.x+7*Math.sin(2*Math.PI*t),blend(start.y,7,t));
      });
      pop(b);
    }
  }
  const blowButton=s.button('Blow bubbles',()=>{
    for(const [x,y] of [[26,65],[51,44],[75,52],[45,39]])void blow({x,y});
  });
  const popButton=s.button('Pop bubble',()=>{
    const next=Array.from(floating).find(b=>b.rider)||Array.from(floating)[0];
    if(next)pop(next);
  });
  popButton.disabled=true;
  s.keys(k=>{if(k==='b')blowButton.click();if(k==='p')popButton.click()});
  gestures(s,{
    start:p=>{
      last=p;
      const ratio=s.board.clientHeight/s.board.clientWidth;
      const hit=Array.from(floating).reverse().find(b=>Math.hypot(p.x-b.x,(p.y-b.y)*ratio)<b.size/2+2);
      if(hit)pop(hit);
      else void blow(p);
    },
    move:p=>{
      if(last&&Math.hypot(p.x-last.x,p.y-last.y)>10){last=p;void blow(p)}
    }
  });
  s.say('Blow four bubbles to give Mumo a lift.');
  s.help('Drag to blow bubbles. Tap one to pop it or use B and P. Neko helps pop low bubbles.');
}

export function trap(s:Stage){
  s.board.innerHTML='<span class="chalk-box"></span>'+cat+mouse;
  const square=s.find('.chalk-box'),pal=s.find('.pal'),mumo=s.find('.mumo');
  let origin={x:20,y:78},min:Point,max:Point,busy=false,drawing=false;
  const height=()=>100*s.board.clientHeight/s.board.clientWidth;
  function outline(cx:number,cy:number,size:number){
    const h=height();
    size=limit(size,9,Math.min(50,h-5));
    const x=limit(cx,size/2+2,98-size/2);
    const y=limit(cy,size/2+2,h-2-size/2);
    square.style.width=size+'%';
    place(square,x,y/h*100);
    square.hidden=false;
    return {x,y,size,h};
  }
  async function sit(cx:number,cy:number,width:number){
    if(busy)return;
    busy=true;s.mood();
    const {x,y,size,h}=outline(cx,cy,width);
    const scale=limit(size*.93,18,36)/30;
    const tx=limit(x,15*scale+1,99-15*scale),ty=limit(y+size*.43,33*scale,h-2)/h*100;
    s.gaze(limit((tx-origin.x)/17,-1,1),.72);
    mumo.style.bottom='18%';mumo.style.scale=tx>65?'1 1':'-1 1';
    mumo.style.right=tx>65?'74%':'5%';
    s.say('A square? For me?');
    await s.frame(810,t=>{
      const rise=arc(limit(t/.22)),u=limit((t-.22)/.58),land=arc(limit((t-.8)/.2));
      const squish=rise*.09+land*.14;
      const z=blend(originScale,scale,smooth(u));
      place(pal,blend(origin.x,tx,smooth(u)),blend(origin.y,ty,u)-arc(u)*Math.min(11,Math.max(0,ty-33*scale/h*100)));
      pal.style.scale=z*(1+squish)+' '+z*(1-squish);
      pal.style.rotate=(tx>=origin.x?1:-1)*9*arc(u)+'deg';
    });
    origin={x:tx,y:ty};originScale=scale;
    s.win('trap');bond('play');
    s.say(size<18?'One paw fits. That counts.':size<35?'If I fits, I sits.':'Room for two! Mumo gets a corner.');
    if(size>=35){
      mumo.style.right=limit(100-tx-size*.41-9,1,82)+'%';
      mumo.style.bottom=(100-ty)+'%';mumo.style.scale='-1 1';
    }
    busy=false;
  }
  let originScale=1;
  function draw(p:Point){
    if(!drawing)return;
    min={x:Math.min(p.x,min.x),y:Math.min(p.y,min.y)};
    max={x:Math.max(p.x,max.x),y:Math.max(p.y,max.y)};
    s.gaze(limit((p.x-origin.x)/20,-1,1),limit((p.y-origin.y+18)/25,-1,1));
    const h=height();
    return outline((min.x+max.x)/2,(min.y+max.y)*h/200,Math.max(max.x-min.x,(max.y-min.y)*h/100));
  }
  gestures(s,{
    start:p=>{if(!busy){s.mood();drawing=true;min=max=p;draw(p)}},
    move:draw,
    end:p=>{const box=draw(p);drawing=false;if(box)void sit(box.x,box.y,box.size)},
    cancel:()=>{drawing=false;square.hidden=true}
  });
  s.button('Tiny square',()=>sit(62,height()*.66,12));
  s.button('Big square',()=>sit(40,height()*.56,46));
  square.hidden=true;place(pal,origin.x,origin.y);
  s.say('Draw a square. Any size. Neko won’t resist.');
  s.help('Drag from corner to corner, trace the outline, or choose a size below the garden.');
}

export function plane(s:Stage){
  s.board.innerHTML=cat+'<span class="paper-flight">'+paperPilot('arcade')+'</span><span class="plane-shadow"></span>'+
    '<svg class="paper-wind" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline/><polyline/></svg>';
  const wing=s.find('.paper-flight'),pal=s.find('.pal'),shadow=s.find('.plane-shadow'),mumo=s.find('.mumo');
  const wind=s.board.querySelector<SVGSVGElement>('.paper-wind')!;
  const streams=wind.querySelectorAll('polyline');
  const paws=[s.find('.mitt'),s.find('.mitt.two')];
  let start:Point|undefined,time=0,busy=false,dir=1;
  let route=Math.floor(Math.random()*3),pull=0,pitch=0;
  let gust:(()=>void)|undefined;
  let at={x:16,y:69,tilt:0},serial=0,batAt=-Infinity;
  let grab:{dx:number,dy:number,last:Point,stamp:number,vx:number,vy:number}|undefined;
  const dock=()=>dir>0?16:84;
  function position(x:number,lift:number,tilt:number,duck=0){
    at={x,y:69-lift,tilt};
    place(wing,x,69-lift);
    wing.style.rotate=dir*tilt+'deg';
    // Hinge the rider at the paper fold so the ears lag behind a bank.
    mumo.style.rotate=(-29+limit(-.2*tilt,-3,3)-duck*2)+'deg';
    mumo.style.scale=(1+.055*duck)+' '+(1-.18*duck);
    mumo.style.setProperty('--fold',(-18*duck)+'deg');
    mumo.style.setProperty('--my',String(limit(lift/26,-1,1)));
    mumo.style.setProperty('--mx',String(limit((50-x)*dir/12+.3,-1,1)));
    shadow.style.left=x+'%';shadow.style.scale=String(1-lift/70);
    shadow.style.opacity=String(limit(1-lift/50));
    s.gaze(limit((x-50)/26,-1,1),limit((10-lift)/26,-1,1));
  }
  function resetPaws(){
    pal.style.bottom='16%';
    for(const paw of paws){
      paw.classList.remove('reaching');
      paw.style.translate=paw.style.rotate=paw.style.zIndex='';
    }
  }
  // Aim a little ahead of the near wing, then commit to that spot. A quick
  // reversal escapes the paw while Neko keeps watching the real plane.
  function tease(){
    if(reduced.matches || Math.abs(at.x-50)>25 || at.y<42 || performance.now()-batAt<860)return;
    const token=serial,side=at.x<50?-1:1,paw=paws[side<0?0:1],target=at;
    const dx=limit(target.x-50-side*12,-10,10),lift=limit(76-target.y,0,25);
    batAt=performance.now();
    paw.style.zIndex='6';
    let touched=false;
    void s.frame(590,t=>{
      if(token!==serial)return;
      const hop=arc(t),reach=arc(limit((t-.15)/.72));
      pal.style.bottom=16+hop*lift*.35+'%';
      paw.classList.toggle('reaching',reach>.12);
      paw.style.translate=dx*9*reach+'% '+(-lift*4.1*reach)+'%';
      paw.style.rotate=-side*reach*25+'deg';
      if(!touched && t>=.5){
        touched=true;
        if(Math.hypot(at.x-target.x,at.y-target.y)<10)sparkle(s,target.x,target.y);
        else s.mood('puzzled');
      }
      if(t===1){resetPaws();s.mood()}
    });
  }
  async function launch(power:number,up=0,release?:{vy:number,boost:boolean}){
    if(busy||grab)return;
    const token=++serial,from=at,destination=100-dock();
    const across=(p:number)=>blend(from.x,destination,p);
    busy=true;start=undefined;s.mood();mumo.classList.remove('joy');resetPaws();
    const caught=!release && power<.53;
    const paw=paws[dir>0?0:1];
    wing.dataset.motion=!release?'flight':power>.12?'throw':'coast';
    if(caught)paw.style.zIndex='6';
    // An early gust, a late thermal or two little rises. The wake samples
    // the same path as the plane, even after a tap gives it more lift.
    route=(route+1+Math.floor(Math.random()*2))%3;
    const strength=4+2*Math.random(),ratio=s.board.clientWidth/s.board.clientHeight;
    const height=23+power*10+up*2;
    let progress=0,boost=-1,landingPitch=0;
    if(!caught && !reduced.matches)gust=()=>{
      if(progress>.81||boost>=0)return;
      boost=progress;
      sparkle(s,across(progress),75-liftAt(progress));
    };
    function liftAt(p:number){
      const puff=arc(limit((p-boost)/.32));
      const drift=route===2?Math.sin(3*Math.PI*p):(route===1?-1:1)*Math.sin(2*Math.PI*p);
      if(release){
        // Start at the last finger position. Momentum sets the first slope
        // before the wings level out into a glide toward the landing side.
        const baseline=(69-from.y)*(1-smooth(p));
        const impulse=limit(-release.vy*90,-21,24);
        const float=5+power*16+strength*drift*.56;
        const rise=baseline+arc(p)*blend(impulse,float,smooth(limit(p/.52)));
        return limit(rise+Math.max(0,38-rise)*puff*puff*.56,-11,39);
      }
      const shape=height+strength*drift+up*3*(1-p*2);
      return arc(p)*(shape+Math.max(0,39-shape)*puff*puff);
    }
    if(release?.boost)gust?.();
    s.say(caught?'Uh oh. Neko is ready…':release&&power<.12?'Gliding in for a landing…':'Wheels up, Captain Mumo!');
    const span=Math.abs(destination-from.x);
    const duration=release?410+span*(21-13*power):1370-power*230;
    await s.frame(duration,t=>{
      if(token!==serial)return;
      const u=release?t:limit((t-.09)/.91),charge=limit(t/.09),brace=release?0:arc(charge);
      const run=release?t+.77*power*t*(1-t):caught?smooth(limit(u/.64)):blend(u,smooth(u),.48);
      const p=caught?.33*run:run;
      progress=p;
      const jump=arc(limit((t-.31)/.59));
      const tuck=arc(limit((u-.32)/.4));
      const bump=arc(limit((u-.64)/.24));
      const altitude=caught?9*run+11*arc(run)+3*bump:liftAt(p);
      const before=limit(p-.015),after=limit(p+.015);
      const slope=(liftAt(after)-liftAt(before))/((after-before)*Math.max(12,span)*ratio);
      const bank=caught?-16*(1-run)+10*bump:limit(-Math.atan(slope)*27,-23,23);
      const pitchNow=blend(from.tilt,bank,charge)-4*brace;
      landingPitch=pitchNow;
      position(across(p),altitude+pull*(1-charge)-brace*2,pitchNow,brace*.55+tuck+(caught?bump*.65:0));
      mumo.classList.toggle('joy',!caught&&u>.7);
      if(!caught&&!reduced.matches){
        wind.style.opacity=String(smooth(limit((p-.11)/.22))*smooth(limit((1-p)/.23)));
        streams.forEach((stream,i)=>{
          const points=[];
          for(let j=0;j<=10;j++){
            const q=limit(p-.12-j*(i?.019:.028));
            points.push(across(q).toFixed(2)+','+(69-liftAt(q)+(i?4:-2)).toFixed(2));
          }
          stream.setAttribute('points',points.join(' '));
        });
      }
      if(release){
        if((1-t)*duration>610)tease();
        return;
      }
      pal.style.bottom=16+(caught?3:9)*jump+'%';
      paw.style.translate='0 '+(-80*jump)+'%';
      paw.classList.toggle('reaching',jump>.12);
      paw.style.rotate=-dir*jump*35+'deg';
    });
    if(token!==serial)return;
    gust=undefined;pull=pitch=0;
    if(caught){
      s.mood('puzzled');s.say('Caught a wing! Flick faster to clear the paws.');
      await s.frame(630,t=>{
        if(token===serial)position(across(.33*(1-smooth(t))),9*(1-t)+arc(t)*12,-20*arc(t),arc(limit((t-.73)/.27)));
      });
    }else{
      s.win('plane');bond('mouse');
      s.say('A smooth landing! Ready for the flight back?');
      await s.frame(480,t=>{
        if(token!==serial)return;
        position(destination,arc(t)*4,landingPitch*(1-smooth(limit(t/.48))),arc(limit(t/.25)));
        wing.style.scale=dir*Math.cos(t*Math.PI)+' 1';
      });
      if(token!==serial)return;
      dir*=-1;
    }
    if(token!==serial)return;
    position(dock(),0,0);resetPaws();
    busy=false;wing.dataset.motion='rest';
  }
  function hold(p:Point){
    if(!grab)return;
    const now=performance.now(),elapsed=now-grab.stamp,dt=limit(elapsed,12,90);
    const x=limit(p.x+grab.dx,16,84),y=limit(p.y+grab.dy,30,80);
    // Ignore the long approach when a player reverses for a last-second flick.
    const sample=(old:number,delta:number)=>{
      const v=limit(delta/dt,-.4,.4);
      return elapsed>100||v*old<0?v:blend(old,v,.68);
    };
    grab.vx=sample(grab.vx,p.x-grab.last.x);grab.vy=sample(grab.vy,p.y-grab.last.y);
    grab.stamp=now;grab.last=p;
    if(Math.abs(grab.vx)>.06)dir=Math.sign(grab.vx);
    wing.style.scale=dir+' 1';
    const tilt=limit(grab.vy*96,-23,23);
    position(x,69-y,tilt,Math.abs(tilt)/38);
    tease();
  }
  function release(cancel=false){
    if(!grab)return;
    const decay=cancel?0:limit(1-(performance.now()-grab.stamp-35)/100);
    const vx=grab.vx*decay,vy=grab.vy*decay;
    const power=limit(Math.hypot(vx,vy*s.board.clientHeight/s.board.clientWidth)/.24);
    if(Math.abs(vx)>.025)dir=Math.sign(vx);
    // When the paper is already at the rim, let it bank back into the room.
    if(Math.abs(100-dock()-at.x)<(power>.12?3:12))dir*=-1;
    wing.style.scale=dir+' 1';
    const tap=start && Math.hypot(grab.last.x-start.x,grab.last.y-start.y)<2 && performance.now()-time<240;
    grab=undefined;start=undefined;
    if(tap&&!cancel&&at.x===dock()&&at.y===69)void launch(.77);
    else void launch(power,0,{vy,boost:!!tap&&!cancel});
  }
  gestures(s,{
    start:(p,event)=>{
      if(wing.contains(event.target as Node)){
        serial++;busy=false;gust=undefined;pull=pitch=0;
        start=p;time=performance.now();
        grab={dx:at.x-p.x,dy:at.y-p.y,last:p,stamp:time,vx:0,vy:0};
        resetPaws();s.mood();wind.style.opacity='0';
        wing.dataset.motion='held';wing.style.scale=dir+' 1';
        mumo.classList.remove('joy');
        s.say('Mumo’s yours! Flick to throw or pause to glide.');
        tease();return;
      }
      if(busy){gust?.();return}
      start=p;time=performance.now();mumo.classList.remove('joy');
    },
    move:p=>{
      if(grab)return hold(p);
      if(!start)return;
      pull=limit((start.y-p.y)*.17,-4,8);
      pitch=limit((p.y-start.y)*.55-Math.abs(p.x-start.x)*.24,-22,18);
      position(dock(),pull,pitch,Math.abs(pitch)/38);
    },
    end:p=>{
      if(grab){
        if(Math.hypot(grab.last.x-p.x,grab.last.y-p.y)>.4)hold(p);
        return release();
      }
      if(!start)return;
      const distance=Math.hypot(p.x-start.x,Math.max(0,start.y-p.y));
      const velocity=distance/Math.max(80,performance.now()-time);
      void launch(distance<3?.77:limit(distance*.011+velocity*1.6),limit((start.y-p.y)/40));
    },
    cancel:()=>{
      if(grab)return release(true);
      if(start)position(dock(),0,0);
      start=undefined;pull=pitch=0;
    }
  });
  s.button('Fly high',()=>launch(.92));
  s.button('Gentle toss',()=>launch(.29));
  wing.dataset.motion='rest';
  position(dock(),0,0);
  s.say('Fly Mumo over Neko’s paws.');
  const ledge=!reduced.matches&&document.querySelector('[data-paw-toggle][aria-pressed="true"]');
  s.help('Drag the plane, then flick to throw or pause to glide.'+
    (reduced.matches?'':' Tap for wind.')+(ledge?' Choose “Watch on ledge” for a full-page flight.':''));
}

export function nap(s:Stage){
  s.board.innerHTML=cat+prop('blanket')+'<span class="nap-snack">'+mouse+img('bun')+'</span>'+img('mug')+
    '<span class="nap-dream" aria-hidden="true">Z<span>z</span></span>';
  const runner=s.find('.nap-snack'),mumo=s.find('.mumo');
  let x=0,alarm=0,awake=false,done=false,last:Point|undefined,stamp=-Infinity;
  function locate(){
    runner.style.left=12+.7*x+'%';
    s.gaze(limit((12+.7*x-29)/22,-1,1),.7);
  }
  function reset(){
    alarm++;x=0;stamp=-Infinity;done=awake=false;
    s.board.classList.remove('alert','delivered');s.mood();
    tip.textContent='Tiptoe';dash.hidden=false;mumo.className='mumo';
    locate();s.say('Sneak the pandesal past sleepy Neko.');
  }
  async function wake(){
    const token=++alarm;
    awake=true;
    s.board.classList.add('alert');
    s.say('One eye open! Freeze until Neko nods off.');
    await s.frame(1150);
    if(token!==alarm)return;
    awake=false;
    s.board.classList.remove('alert');
    s.say('Fast asleep again. Take a tiny step.');
  }
  function step(distance:number){
    if(done)return;
    if(awake||distance>18){
      x=Math.max(0,x-5);mumo.classList.remove('running');
      locate();void wake();return;
    }
    x=limit(x+distance,0,100);
    locate();
    const token=++alarm;
    mumo.classList.add('running');
    if(x===100){
      done=true;tip.textContent='Play again';dash.hidden=true;
      s.board.classList.add('delivered');
      mumo.className='mumo joy';s.win('nap');bond('mouse');
      s.say('Breakfast delivered. Neko slept through it!');
    }else{
      void s.frame(250).then(()=>{if(token===alarm)mumo.classList.remove('running')});
      if(x>=45&&x-distance<45)s.say('Halfway there. Mind the whiskers…');
    }
  }
  const tip=s.button('Tiptoe',()=>done?reset():step(15));
  const dash=s.button('Dash',()=>step(40));
  gestures(s,{
    start:p=>{if(!done){last=p;stamp=performance.now()}},
    move:p=>{
      if(!last)return;
      const dx=p.x-last.x;
      if(Math.abs(dx)<1.2)return;
      const dt=Math.max(12,performance.now()-stamp);
      stamp=performance.now();last=p;
      if(dx>0)step(dx/dt>.14?30:dx*1.3);
    },
    end:()=>{last=undefined},cancel:()=>{last=undefined}
  });
  reset();
  s.help('Drag slowly to the right or choose Tiptoe. If Neko peeks, stop moving for a moment.');
}
