import { Stage, arc, smooth, cat, mouse, img, picture, neko, reduced } from './stage';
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
  start:(p:Point)=>void;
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
    handlers.start(point(e));
  };
  board.onpointermove=e=>{if(pointer===e.pointerId)handlers.move?.(point(e))};
  board.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=undefined;
    handlers.end?.(point(e));
  };
  function cancel(e:PointerEvent){
    if(pointer!==e.pointerId)return;
    pointer=undefined;
    handlers.cancel?.();
  }
  board.addEventListener('lostpointercapture',cancel);
  board.onpointercancel=cancel;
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
      paw.style.rotate=side*swipe*27+'deg';
      if(!touched&&t>=.565){touched=true;touch()}
    });
  }
  return {gaze,reach};
}

export function laser(s:Stage){
  s.board.innerHTML=cat+mouse+prop('laser')+'<span class="toy-dot"></span>';
  const dot=s.find('.toy-dot'),pen=s.find('.toy-laser'),mumo=s.find('.mumo');
  const kitty=kitten(s);
  let target={x:57,y:68},count=0,stolen=false,busy=false,queued=false;
  const next:Point[]=[];
  function aim(p:Point){
    target={x:limit(p.x,4,96),y:limit(p.y,6,94)};
    place(dot,target.x,target.y);
    pen.style.rotate=Math.atan2(78-target.y,93-target.x)*180/Math.PI+'deg';
    kitty.gaze(target);
  }
  async function steal(){
    stolen=true;
    s.board.classList.add('stolen');
    s.say('Yoink! Mumo has the pointer.');
    s.win('laser');s.mood('puzzled');
    bond('mouse');
    const start=target;
    await s.frame(510,t=>{
      aim({x:blend(start.x,17,smooth(t)),y:blend(start.y,62,smooth(t))-21*arc(t)});
    });
    s.mood();
    await Promise.all([
      kitty.reach(target,()=>sparkle(s,17,62)),
      s.frame(1030,t=>{
        const u=smooth(limit((t-.21)/.77));
        aim({x:17+59*u,y:62-36*arc(u)});
      })
    ]);
    mumo.classList.add('joy');s.mood('puzzled');
    s.say('Mumo wins this round. Your turn again!');
    s.board.classList.remove('stolen');
    stolen=false;
  }
  async function play(p:Point,press=false){
    if(stolen)return;
    if(press&&busy){
      if(next.length<2)next.push(p);
      return;
    }
    aim(p);
    if(busy){queued=true;return}
    busy=true;queued=false;
    s.mood();mumo.classList.remove('joy');
    const start=target;
    let hit=false;
    await kitty.reach(start,()=>{
      hit=Math.hypot(start.x-target.x,start.y-target.y)<9&&start.y>30&&start.y<82;
      if(hit)sparkle(s,target.x,target.y);
      else s.mood('puzzled');
    });
    if(++count%3===0){
      queued=false;next.length=0;await steal();
    }else{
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
  const low=s.button('Sweep low',()=>play({x:target.x<50?71:18,y:64},true));
  const high=s.button('Aim high',()=>play({x:target.x<50?62:26,y:19},true));
  s.keys(k=>{if(k==='l')low.click();if(k==='h')high.click()});
  gestures(s,{start:play,move:steer});
  aim(target);s.say('Tease Neko with the little red dot.');
  s.help('Drag the light or press L for low and H for high. Watch Mumo after three swipes.');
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
  s.board.innerHTML='<span class="chalk-box"></span>'+prop('loaf')+mouse;
  const square=s.find('.chalk-box'),loaf=s.find('.toy-loaf'),mumo=s.find('.mumo');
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
    mumo.style.bottom='18%';mumo.style.scale=tx>65?'1 1':'-1 1';
    mumo.style.right=tx>65?'74%':'5%';
    s.say('A square? For me?');
    await s.frame(810,t=>{
      const rise=arc(limit(t/.22)),u=limit((t-.22)/.58),land=arc(limit((t-.8)/.2));
      const squish=rise*.09+land*.14;
      const z=blend(originScale,scale,smooth(u));
      place(loaf,blend(origin.x,tx,smooth(u)),blend(origin.y,ty,u)-arc(u)*Math.min(11,Math.max(0,ty-33*scale/h*100)));
      loaf.style.scale=z*(1+squish)+' '+z*(1-squish);
      loaf.style.rotate=(tx>=origin.x?1:-1)*9*arc(u)+'deg';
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
    const h=height();
    return outline((min.x+max.x)/2,(min.y+max.y)*h/200,Math.max(max.x-min.x,(max.y-min.y)*h/100));
  }
  gestures(s,{
    start:p=>{if(!busy){drawing=true;min=max=p;draw(p)}},
    move:draw,
    end:p=>{const box=draw(p);drawing=false;if(box)void sit(box.x,box.y,box.size)},
    cancel:()=>{drawing=false;square.hidden=true}
  });
  s.button('Tiny square',()=>sit(62,height()*.66,12));
  s.button('Big square',()=>sit(40,height()*.56,46));
  square.hidden=true;place(loaf,origin.x,origin.y);
  s.say('Draw a square. Any size. Neko won’t resist.');
  s.help('Drag from corner to corner, trace the outline, or choose a size below the garden.');
}

export function plane(s:Stage){
  s.board.innerHTML=cat+'<span class="paper-flight">'+mouse+prop('plane')+'</span><span class="plane-shadow"></span>';
  const wing=s.find('.paper-flight'),pal=s.find('.pal'),shadow=s.find('.plane-shadow'),mumo=s.find('.mumo');
  let start:Point|undefined,time=0,busy=false,dir=1;
  function position(t:number,lift:number,tilt:number){
    const x=50+dir*blend(-34,34,t);
    place(wing,x,69-lift);
    wing.style.rotate=dir*tilt+'deg';
    shadow.style.left=x+'%';shadow.style.scale=String(1-lift/70);
    s.gaze((x-50)/35,-lift/36);
  }
  async function launch(power:number){
    if(busy)return;
    busy=true;s.mood();mumo.classList.remove('joy');
    const caught=power<.53;
    const paw=s.find(dir>0?'.mitt':'.mitt.two');
    if(caught)paw.style.zIndex='6';
    s.say(caught?'Uh oh. Neko is ready…':'Wheels up, Captain Mumo!');
    await s.frame(1370-power*230,t=>{
      const u=limit((t-.09)/.91),p=caught?Math.min(.33,u*.68):u;
      const brace=arc(limit(t/.09)),jump=arc(limit((t-.31)/.59));
      const altitude=caught?13*arc(Math.min(1,p/.33)):arc(p)*(15+power*20);
      position(p,altitude-brace*3,brace*-14+(p-.5)*35+Math.sin(u*Math.PI*4)*4);
      pal.style.bottom=16+(caught?3:9)*jump+'%';
      paw.style.translate='0 '+(-80*jump)+'%';
      paw.style.rotate=-dir*jump*35+'deg';
    });
    if(caught){
      s.mood('puzzled');s.say('Caught a wing! Flick faster to clear the paws.');
      await s.frame(630,t=>position(.33*(1-smooth(t)),arc(t)*12,-22*arc(t)));
    }else{
      s.win('plane');bond('mouse');
      s.say('A smooth landing! Ready for the flight back?');
      mumo.classList.add('joy');
      await s.frame(480,t=>{
        position(1,arc(t)*4,0);
        wing.style.scale=dir*Math.cos(t*Math.PI)+' 1';
      });
      dir*=-1;
    }
    position(0,0,0);paw.style.zIndex='';
    busy=false;
  }
  gestures(s,{
    start:p=>{if(!busy){start=p;time=performance.now()}},
    move:p=>{if(start)position(0,limit((start.y-p.y)*.16,-4,7),limit((p.y-start.y)*.65,-25,25))},
    end:p=>{
      if(!start)return;
      const distance=Math.hypot(p.x-start.x,Math.max(0,start.y-p.y));
      const velocity=distance/Math.max(80,performance.now()-time);
      start=undefined;
      void launch(distance<3?.77:limit(distance*.011+velocity*1.6));
    },
    cancel:()=>{if(start)position(0,0,0);start=undefined}
  });
  s.button('Fly high',()=>launch(.92));
  s.button('Gentle toss',()=>launch(.29));
  position(0,0,0);
  s.say('Fly Mumo over Neko’s paws.');
  s.help('Flick up or across the garden. A faster throw gives the plane more lift.');
}

export function nap(s:Stage){
  s.board.innerHTML='<span class="nap-sleeper">'+prop('sleep')+'<i class="play-eye"><b></b></i></span>'+prop('blanket')+'<span class="nap-snack">'+mouse+img('bun')+'</span>'+img('mug')+
    '<span class="nap-dream" aria-hidden="true">Z<span>z</span></span>';
  const runner=s.find('.nap-snack'),mumo=s.find('.mumo');
  let x=0,alarm=0,awake=false,done=false,last:Point|undefined,stamp=-Infinity;
  function locate(){
    runner.style.left=12+.7*x+'%';
    const eye=s.find('.nap-sleeper');
    eye.style.setProperty('--x', ((x-30)*.66)+'%');
    eye.style.setProperty('--y','22%');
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
