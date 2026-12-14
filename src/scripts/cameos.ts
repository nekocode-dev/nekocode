import { cat, mouse, picture, chick, img, reduced, smooth, arc } from './arcade/stage';

const prop = (name: string) => picture('/assets/cozy/'+name+'.webp','prop-'+name);
const ease = (now: number, start: number, duration: number) =>
  smooth(Math.max(0, Math.min(1, (now-start)/duration)));
const pop = (now: number, start: number, duration: number) => arc(ease(now,start,duration));
const bond = () => window.dispatchEvent(new CustomEvent('neko-bond',{detail:'play'}));

function setup(root: HTMLElement) {
  const scene = root.dataset.cameo;
  const farm = root.closest('[data-farm],sarsa-street');
  const toggle = document.querySelector('[data-paw-toggle]');
  const note = root.querySelector<HTMLElement>('[data-cameo-note]')!;
  const stage = root.querySelector<HTMLElement>('.cameo-stage')!;
  const button = root.querySelector<HTMLButtonElement>('button');
  const find = (selector:string) => stage.querySelector<HTMLElement>(selector)!;
  const paint = (element:HTMLElement,x:number,y:number,angle=0,scale=1) => {
    element.style.transform = 'translate('+x+'%,'+y+'%) rotate('+angle+'deg) scale('+scale+')';
  };
  const face = (x:number,y=0,tilt=0,mood='' as ''|'happy'|'puzzled') => {
    const pal=find('.pal');
    pal.style.setProperty('--x',x*37+'%');
    pal.style.setProperty('--y',y*31+'%');
    find('.muzzle').style.rotate = tilt+'deg';
    stage.dataset.mood = mood;
  };

  // These little scenes run only on request. Changing motion preferences mid-scene
  // cuts to a still pose and never delays the page's own controls or game.
  const still = () => reduced.matches || farm?.matches('.still,[data-paused]') ||
    toggle?.getAttribute('aria-pressed') === 'false';
  let frame=0, last=0, visible=true;
  let current: ((now:number)=>void)|undefined;
  function schedule() {
    cancelAnimationFrame(frame);
    last=0;
    if (current && (still() || (visible && !document.hidden))) frame=requestAnimationFrame(current);
    root.toggleAttribute('data-still',Boolean(still() || !visible || document.hidden));
  }
  function play(ms:number, draw:(time:number)=>void, done:()=>void) {
    let time=0;
    button?.setAttribute('aria-disabled','true');
    root.dataset.phase='playing';
    current = (now) => {
      if (last) time += Math.min(65,now-last);
      last=now;
      if (still()) time=ms;
      draw(Math.min(ms,time));
      if (time<ms) frame=requestAnimationFrame(current!);
      else {
        current=undefined;
        button?.removeAttribute('aria-disabled');
        root.dataset.phase='done';
        done();
      }
    };
    schedule();
  }
  const observer = new MutationObserver(schedule);
  if (farm) observer.observe(farm,{attributes:true,attributeFilter:['class','data-paused']});
  if (toggle) observer.observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  new IntersectionObserver(([item])=>{visible=item.isIntersecting;schedule()}).observe(stage);
  const trigger = (fn:()=>void) => {
    button!.onclick=()=>{
      if(current)return;
      bond();
      fn();
    };
  };

  if (scene==='sarsa') {
    stage.innerHTML=cat+mouse+prop('coin')+prop('plate')+
      picture('/assets/projects/sarsa/paninda/fishball.webp','one-ball')+
      '<span class="request">Isa po!</span>';
    const coin=find('.prop-coin'), plate=find('.prop-plate'), food=find('.one-ball');
    const pal=find('.pal'), buyer=find('.mumo'), request=find('.request');
    // The plate rises between the front paws. Mumo pushes a coin over the counter.
    pal.append(plate);
    buyer.style.setProperty('--my','-1');
    const pose = (t:number) => {
      const hop=pop(t,340,540), gift=ease(t,850,580), arrival=ease(t,100,480);
      const rise=ease(t,1500,610)+.055*pop(t,2010,380), drop=ease(t,2170,510);
      paint(buyer,0,(1-arrival)*165-hop*24,hop*10);
      paint(coin,0,170*(1-arrival)-hop*55-100*gift,345*gift,1-.84*gift);
      coin.style.opacity=String(1-gift);
      paint(request,0,-12*pop(t,548,340),-5,ease(t,520,210));
      paint(pal,0,113*(1-rise));
      paint(plate,0,(1-ease(t,1800,480))*150);
      paint(food,0,-180*(1-drop)-32*pop(t,2680,240),drop*105,ease(t,2130,230));
      face(-1,.4,6*ease(t,2490,400), t>2790?'happy':'');
      buyer.classList.toggle('joy',t>2660);
    };
    let reset=0;
    trigger(()=>{
      clearTimeout(reset);
      root.toggleAttribute('data-order',true);
      pose(0);
      play(3050,pose,()=>{
        note.textContent='Mumo bought one fishball. Neko brought the biggest plate in town.';
        button!.querySelector('span')!.textContent='Serve the secret customers again';
        reset=window.setTimeout(()=>root.removeAttribute('data-order'),3100);
      });
    });
  }

  if (scene==='chickubo') {
    stage.innerHTML=cat+Array.from({length:4},()=>picture(chick,'little-chick')).join('');
    const flock=Array.from(stage.querySelectorAll<HTMLElement>('.little-chick'));
    const pal=find('.pal'), left=find('.mitt'), right=find('.two');
    // Keep each chick in its own lane. Delaying each turn from the leading
    // side lets them bunch up without passing through one another.
    const path=(t:number)=>76-74*ease(t,220,1280)+74*ease(t,2270,1000);
    const pose = (t:number) => {
      const x=path(t), speed=path(t+16)-path(t-16), step=t*.021;
      const effort=Math.min(1,Math.abs(speed)*.65);
      pal.style.left=x+'%';
      paint(pal,0,Math.sin(step*2)*effort*2,3*effort*Math.sin(step));
      paint(left,effort*22*Math.cos(step),-23*effort*Math.max(0,Math.sin(step)));
      paint(right,-effort*22*Math.cos(step),-23*effort*Math.max(0,-Math.sin(step)));
      const peek=ease(t,1490,240)-ease(t,2240,180);
      face(2*peek-1,.36,10*peek,t>1630 && t<2270?'puzzled':t>4250?'happy':'');
      flock.forEach((bird,i)=>{
        const delay=240+(t<2210?3-i:i)*114, local=t-delay;
        const backwards=ease(local,140,520)-ease(local,2180,480);
        const hop=Math.abs(Math.sin(local*.011))*Math.min(1,Math.abs(path(local+28)-path(local-28))*.5);
        const jump=pop(t,440+125*i,630)+pop(t,2370+85*(3-i),580);
        bird.style.left=(52-i*9.4+14*(path(local)-2)/74)+'%';
        bird.style.scale=backwards>.5?'-1 1':'1';
        paint(bird,0,-30*hop-133*jump-38*pop(local,3450,340),hop*8);
      });
    };
    pose(0);
    trigger(()=>{
      play(4650,pose,()=>{
        note.textContent='Four chicks followed Neko all the way back. They think Neko is their mum!';
        button!.textContent='Lead the parade again';
      });
    });
  }

  if (scene==='blukee') {
    stage.innerHTML=cat+picture('/assets/projects/blukee/pet.webp','stack-bloo')+picture('/assets/studio/paw.webp','stack-paw')+['blue','coral','yellow'].map(name=>
      picture('/assets/projects/blukee/'+name+'.webp','stack-piece')).join('');
    const pieces=Array.from(stage.querySelectorAll<HTMLElement>('.stack-piece'));
    const paw=find('.stack-paw'), toes=find('.two'), bloo=find('.stack-bloo');
    const label=button!.querySelector('span')!;
    let n=0;
    function stack(){
      if (n===3) n=0;
      const i=n++;
      root.dataset.blocks=String(n);
      label.textContent=n===3?'One more?':'Stack a block · '+n+' / 3';
      note.textContent=n+' blocks stacked.';
      const pose = (t:number)=>{
        // Compress briefly on impact. The last block earns a suspiciously long look.
        const reach=ease(t,640,540)-ease(t,2060,310);
        const glance=ease(t,1070,190)-ease(t,1720,140);
        const smack=pop(t,1760,560), tipped=ease(t,1935,445);
        paint(toes,0,135*ease(t,550,260)*(1-ease(t,2370,250)));
        paint(paw,54*reach+105*smack,12-62*reach+10*smack,13*reach+24*smack);
        face(1-glance,-i*.35*(1-glance)+tipped,-6*glance,t>2600?'happy':'');
        // Bloo bobs on each landing, then hops out of the falling tower’s path.
        const dodge=pop(t,1920,680),recoil=pop(t,2590,244);
        paint(bloo,12*tipped,-15*pop(t,310,230)-72*dodge,6*glance-12*dodge,1-.09*recoil);
        pieces.forEach((piece,j)=>{
          const drop=j===i?ease(t,0,355):1;
          const bounce=j===i?pop(t,355,192):0;
          const fall=ease(t,1960+(2-j)*68,340+101*j);
          const dx=(36+j*123)*fall;
          const dy=-95*j*(1-fall)-arc(fall)*(8+14*j)-15*pop(t,2450+48*j,228);
          piece.style.visibility=j<n?'visible':'hidden';
          paint(piece,dx,dy-(1-drop)*352-13*bounce,fall*(1+j)*91);
        });
      };
      pose(0);
      play(n===3?2850:550,pose,()=>{
        if(n===3){
          label.textContent='Rebuild the tower';
          note.textContent='Neko looked you in the eye and knocked the tower over. Bloo dodged it!';
        }
      });
    }
    face(1,0);
    trigger(stack);
  }

  if (scene==='beanbop') {
    stage.innerHTML=cat+mouse+img('mug')+
      '<span class="plea">'+prop('sign')+'<span>Decaf,<br>please!</span></span>';
    const pal=find('.pal'), plea=find('.plea'), mumo=find('.mumo');
    const cup=find('.mug'), left=find('.mitt'), right=find('.two');
    function stop(){
      current=undefined;
      cancelAnimationFrame(frame);
      root.removeAttribute('data-phase');
    }
    document.querySelector('[data-drink=Coffee]')!.addEventListener('click',()=>{
      if (still() || current) return;
      bond();
      play(4340,t=>{
        const inhale=pop(t,530,650), first=ease(t,1200,820), back=ease(t,2070,690);
        const rest=ease(t,2860,660), race=first-back+rest*.46;
        const stride=Math.abs(Math.sin(t*.025));
        const energy=arc(first)+arc(back)+arc(rest);
        pal.style.left=(8+race*86)+'%';
        paint(pal,0,(1-ease(t,0,520))*125+inhale*8-stride*energy*8,inhale*14+energy*6);
        paint(left,0,-20*stride*energy);
        paint(right,0,-20*(1-stride)*energy);
        face(t<2070 || rest>0?1:-1,inhale,.8,t>3220?'puzzled':'');
        paint(cup,0,(1-ease(t,10,320))*130,inhale*10);
        paint(mumo,0,110*(1-ease(t,2270,460)),-8*pop(t,2490,410));
        paint(plea,0,220*(1-ease(t,2760,560)),-7*pop(t,3260,350));
        stage.style.opacity=String(1-ease(t,3910,430));
      },stop);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    // Scrolling can deliver an event after the coffee tap. The fixed scene
    // stays out of the pointer path and ends naturally, or on dismissal.
    window.addEventListener('neko-book-open',stop);
    document.addEventListener('keydown',event=>{if(event.key==='Escape')stop()});
  }

  if (scene==='lost') {
    const light='<span class="search-light">'+prop('torch')+'</span>';
    stage.innerHTML='<span class="digit">4</span><span class="digit second">4</span>'+
      '<span class="wheel"><b>0</b>'+mouse+'</span>'+cat+light+
      '<span class="finder">'+mouse+light+'</span>';
    const wheel=find('.wheel'), digit=find('.wheel b'), rider=find('.mumo');
    const finder=find('.finder');
    const [one,two]=stage.querySelectorAll<HTMLElement>('.search-light');
    const pose = (t:number) => {
      const scan=Math.sin(t*.006), entry=ease(t,430,1490), reveal=ease(t,1160,600);
      const roll=entry-.21*pop(t,1940,940);
      paint(finder,270*ease(t,180,520),-9*pop(t,130,430));
      paint(wheel,365*(1-roll),-10*pop(t,1060,590));
      paint(digit,0,0,-360*(1-roll));
      paint(one,0,0,scan*17*(1-reveal));
      paint(two,0,0,-scan*11-25*reveal);
      face(1,scan*.62*(1-reveal),8*reveal,t>1530?'puzzled':'');
      rider.classList.toggle('running',t>500 && t<2780);
      rider.classList.toggle('joy',t>2780);
    };
    pose(0);
    trigger(()=>{
      play(3090,pose,()=>{
        button!.textContent='Look again';
        note.textContent='There’s the zero! Mumo borrowed it for a wheel.';
      });
    });
  }
  root.hidden=false;
  schedule();
}
document.querySelectorAll<HTMLElement>('[data-cameo]').forEach(setup);
