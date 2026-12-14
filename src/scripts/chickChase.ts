import { chickCatch } from './chickCatch';

// Shuffle complete encounters so each ending gets a turn without repeats.
type Ending = 'leap'|'catch'|'dash';
let endings:Ending[]=[];
let previous:Ending|undefined;
function nextEnding(canHold:boolean){
  if(!endings.length)endings=['leap','catch','dash'];
  const available=endings.filter(name=>(canHold||name!=='catch') && name!==previous);
  // Keep alternating the two escapes until the holding artwork is ready.
  if(!available.length){
    previous=previous==='leap'?'dash':'leap';
    return previous;
  }
  const choice=available[Math.floor(Math.random()*available.length)];
  endings.splice(endings.indexOf(choice),1);
  previous=choice;
  return choice;
}

/** The chick owns its usual walk. Borrow its current pose for a pair of dodges
 * and give it back at the exact same point in the walking cycle. */
export function availableChick() {
  const bird = document.querySelector<HTMLButtonElement>('[data-neko-playmate]');
  if (!bird || bird.closest('.still, .out-of-view') || bird.matches(':focus-visible, .rejoining')) return;
  const bounds = bird.getBoundingClientRect();
  const header = document.querySelector('.nav-header')?.getBoundingClientRect();
  if (!bird.offsetWidth || bounds.top < Math.max(0,header?.bottom ?? 0) ||
      bounds.top + bounds.height * .72 > innerHeight) return;
  return bird;
}

// PaperWave stretches its SVG independently in each axis. Cache the part of
// the outline Neko crosses and interpolate it as the grips move.
function farmRim(wave:SVGSVGElement, path:SVGPathElement, bottom:number){
  const rect=wave.getBoundingClientRect();
  const box=wave.viewBox.baseVal;
  const heights:number[]=[];
  const point=wave.createSVGPoint();
  const count=Math.max(1,Math.ceil(rect.width/10));
  function sample(i:number){
    if(heights[i]!==undefined)return heights[i];
    point.x=box.x+box.width*Math.min(.99999,Math.max(.00001,i/count));
    let low=0,high=1;
    // The filled portion runs from the wavy top to the bottom of the paper.
    for(let j=0;j<9;j++){
      const t=(low+high)/2;
      point.y=box.y+t*box.height;
      if(path.isPointInFill(point))high=t;
      else low=t;
    }
    heights[i]=rect.top-bottom+rect.height*(low+high)/2;
    return heights[i];
  }
  return (x:number)=>{
    const u=Math.max(0,Math.min(count,(x-rect.left)/rect.width*count));
    const i=Math.min(count-1,Math.floor(u));
    const y=sample(i);
    return y+(sample(i+1)-y)*(u-i);
  };
}

function hangOnFarm(cat:HTMLElement,ledge:HTMLElement,wave:SVGSVGElement,path:SVGPathElement,bottom:number){
  const rim=farmRim(wave,path,bottom);
  const paper=wave.cloneNode(true) as SVGSVGElement;
  const behind=document.createElement('div');
  behind.className='farm-window';
  // Only the face and extending arm disappear behind the paper. Keep the
  // original two grip elements so their hand-over-hand animation still runs.
  behind.append(cat.querySelector('.neko-slide')!,cat.querySelector('.idle-reach')!);
  cat.prepend(behind);
  ledge.classList.add('hanging');
  ledge.append(paper);
  const grips=Array.from(cat.querySelectorAll<HTMLElement>('.grip-shift'),holder=>{
    const style=getComputedStyle(holder.querySelector('.grip')!);
    return {holder,offset:parseFloat(style.left)+parseFloat(style.width)/2};
  });
  let placed=false,headY=0;
  return {
    align(){
      if(placed && !cat.classList.contains('climbing'))return;
      const x=cat.getBoundingClientRect().left;
      const positions=grips.map(({holder,offset})=>holder.getBoundingClientRect().left+offset);
      headY=rim(x);
      cat.style.setProperty('--rim',headY+'px');
      grips.forEach(({holder},i)=>{
        const x=positions[i];
        holder.style.top=rim(x)+'px';
        holder.style.setProperty('--slope',Math.atan2(rim(x+6)-rim(x-6),12)+'rad');
      });
      placed=!cat.classList.contains('climbing');
    },
    release(){
      // Use the current head height as the start of the slide to the screen
      // edge. Let the grips settle from their own heights as the ledge flattens.
      ledge.classList.remove('hanging');
      paper.remove();
      cat.style.removeProperty('--rim');
      for(const {holder} of grips){
        const delta=(parseFloat(holder.style.top)||0)-headY;
        holder.style.top='';
        holder.style.removeProperty('--slope');
        if(delta) holder.animate([{top:delta+'px'},{top:'0px'}],{duration:210,easing:'ease-out'});
      }
      return headY;
    }
  };
}

export function stageChase(bird: HTMLButtonElement, cat: HTMLElement, layer: HTMLElement) {
  const barn = bird.closest<HTMLElement>('.barn')!;
  const body = bird.querySelector('img')!;
  const view = layer.getBoundingClientRect();
  const center = view.width / 2;
  bird.classList.add('watchful');
  const walk = getComputedStyle(bird).transform;
  const start = new DOMMatrix(walk === 'none' ? undefined : walk).m41;
  const box = bird.getBoundingClientRect();
  const origin = box.left + box.width / 2;
  const direction = origin > center ? -1 : 1;
  const escape = center + direction * view.width * (view.width <= 760 ? .165 : .195);
  const stride = (escape - origin) / 2;
  const ledge = document.createElement('div');
  ledge.className = 'neko-ledge';
  layer.append(ledge);
  ledge.append(cat);
  cat.dataset.chase = 'chick';
  const width = parseFloat(getComputedStyle(cat).fontSize);
  const wave = barn.querySelector<SVGSVGElement>(':scope > svg');
  const path = wave?.querySelector('path');
  const bottom = barn.getBoundingClientRect().bottom;
  const edge = wave && typeof path?.isPointInFill === 'function' && bottom <= view.bottom
    ? hangOnFarm(cat,ledge,wave,path,bottom) : undefined;
  const lift = edge ? view.bottom - bottom : 0;
  if (edge) ledge.style.transform = 'translateY(' + -lift + 'px)';
  // Preload while Neko peeks. A slow image must never leave the chick floating.
  const arm = new Image();
  arm.alt='';
  arm.src=new URL('neko-hold.webp',cat.querySelector<HTMLImageElement>('.grip')!.src).href;
  let canHold=false;
  void arm.decode().then(()=>{canHold=true}).catch(()=>{});
  let caught:ReturnType<typeof chickCatch>|undefined;
  let returned=false;
  let run: Animation | undefined;
  let jump: Animation | undefined;
  let attempts = 0;
  let began: number | undefined;
  let lastLunge = 0;
  let takeoff: {x:number; y:number} | undefined;

  function pose(x:number, facing:number) {
    return 'translateX(' + x + 'px) scaleX(' + facing + ')';
  }

  function leapOver(from:number) {
    const reverse = -direction;
    const head = cat.getBoundingClientRect().left;
    const ears = Array.from(cat.querySelectorAll('.ear'),ear=>ear.getBoundingClientRect().top);
    const ground = bird.getBoundingClientRect();
    const x = ground.left + ground.width / 2;
    takeoff = {x,y:ground.bottom - ground.height / 2};
    // Cross both ears while they're tucked. Leave room for two quick steps
    // on the far side, including when the chick starts close to a phone edge.
    const earHeight = ground.bottom-Math.min(...ears);
    const buttons = barn.querySelector('.barn-links')!.getBoundingClientRect();
    const room = ground.bottom-buttons.bottom-ground.height*.84-10;
    const height = Math.max(.42*width,earHeight-.20*width,Math.min(.68*width,room));
    const duck = Math.max(.21*width,earHeight-.78*height+.085*width);
    const runway = (reverse > 0 ? view.right-x : x-view.left) - ground.width*.62;
    const distance = Math.abs(head-x);
    const landing = Math.min(distance+.78*width,runway-.18*width);
    const end = Math.min(landing+.56*width,runway);
    const at = (progress:number)=>pose(from + reverse*progress,reverse);
    cat.dataset.escape = reverse > 0 ? 'right' : 'left';
    cat.style.setProperty('--duck',duck+'px');
    bird.classList.add('leaping');
    run?.cancel();
    run = bird.animate([
      {transform:at(0)}, {transform:at(0),offset:.06,easing:'cubic-bezier(.4,0,.6,1)'},
      {transform:at(landing),offset:.63,easing:'ease-out'},
      {transform:at(end),offset:.96,easing:'step-end'},
      {transform:pose(from+reverse*end,direction)}
    ],{duration:1320,fill:'forwards'});
    // Sample a parabola with a brief squash on takeoff and on landing.
    const arc = Array.from({length:19},(_,i)=>{
      const t = i/18;
      const rise = 4*t*(1-t);
      return {
        offset:.06+.57*t,
        transform:'translateY('+(-height*rise)+'px) rotate('+(20*t-10)+'deg) scale('+(1-.16*rise)+')'
      };
    });
    jump = body.animate([
      {transform:'scale(1.13,.8)'}, ...arc,
      {transform:'scale(1.16,.77)',offset:.67},
      {transform:'translateY(-26%) rotate(9deg)',offset:.75},
      {transform:'scale(1.09,.9)',offset:.82},
      {transform:'translateY(-15%) rotate(5deg)',offset:.89},
      {transform:'none'}
    ],{duration:1320});
  }

  function dodge(time:number,ending:Ending) {
    const from = start + attempts * stride;
    attempts++;
    lastLunge = time;
    const to = from + stride;
    if (ending==='leap') {
      leapOver(from);
      return;
    }
    const previous = getComputedStyle(bird).transform;
    run?.cancel();
    // A look back, a dash just before the paw lands, then two shorter steps.
    run = bird.animate([
      {transform:previous,easing:'step-end'},
      {transform:pose(from,direction),offset:.08,easing:'cubic-bezier(.14,.65,.26,1)'},
      {transform:pose(to,direction),offset:.66},
      {transform:pose(to,direction),offset:.83,easing:'step-end'},
      {transform:pose(to,-direction)}
    ],{duration:830,fill:'forwards'});
    jump = body.animate([
      {transform:'scale(1.13,.8)'}, {transform:'translateY(-62%) rotate('+direction*13+'deg)',offset:.22},
      {transform:'scale(1.11,.85)',offset:.45}, {transform:'translateY(-23%)',offset:.61},
      {transform:'scale(1.05,.93)',offset:.76}, {transform:'none'}
    ],{duration:620,easing:'ease-in-out'});
  }

  function target(time:number) {
    if(caught)return caught.frame(time);
    // Look at the empty paw, glance up, then spot the chick on the other side.
    if (takeoff && time-lastLunge < 880) return takeoff;
    if (takeoff && time-lastLunge < 1210) {
      return {x:cat.getBoundingClientRect().left,y:takeoff.y-width};
    }
    const rect = body.getBoundingClientRect();
    return {x:rect.left + rect.width/2,y:rect.top + rect.height/2};
  }

  function stopRun(immediate:boolean) {
    if(returned)return;
    returned=true;
    const handoff=caught?.release();
    caught=undefined;
    const here=bird.getBoundingClientRect();
    const height=body.getBoundingClientRect().bottom;
    const returning=!immediate && attempts>0;
    // Freeze the CSS walk through the entire handoff. Cancelling the dash first
    // used to expose the walk's old position for one frame, then leave it
    // running underneath the return animation.
    if(returning) bird.classList.add('rejoining');
    run?.cancel();
    jump?.cancel();
    bird.classList.remove('watchful','leaping');
    if(!returning) return;

    const home=bird.getBoundingClientRect();
    const dx=handoff ? handoff.x-home.left-home.width/2 : here.left-home.left;
    const dy=(handoff?.feet??height)-body.getBoundingClientRect().bottom;
    const transform=getComputedStyle(bird).transform;
    const facing=transform==='none' ? 1 : Math.sign(new DOMMatrix(transform).a);
    if(Math.abs(dx)>1) body.style.scale=(-Math.sign(dx)*facing)+' 1';
    const duration=Math.min(1400,Math.max(320,340*Math.abs(dx)/home.width));
    let last=performance.now(), elapsed=0;
    // Translate relative to the paused walk, independently of its own transform.
    // Paint the exact last chase pose synchronously, including a midair exit.
    function step(now:number) {
      elapsed+=Math.max(0,Math.min(40,now-last));
      last=now;
      const t=Math.min(1,elapsed/duration);
      const fall=Math.min(1,elapsed/240);
      bird.style.translate=dx*(1-t*t*(3-2*t))+'px';
      body.style.translate='0 '+dy*(1-fall*fall)+'px';
      if(t>=1 || !bird.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        bird.style.translate=body.style.translate=body.style.scale='';
        bird.classList.remove('rejoining');
        if(attempts===2 && bird.isConnected)window.dispatchEvent(new Event('neko-shell'));
      } else if(bird.closest('.still')) {
        const resume=new MutationObserver(()=>{
          if(bird.closest('.still')) return;
          resume.disconnect();
          last=performance.now();
          requestAnimationFrame(step);
        });
        resume.observe(barn.closest('[data-farm]')!,{attributes:true,attributeFilter:['class']});
      } else requestAnimationFrame(step);
    }
    step(last);
  }

  function finish(immediate:boolean) {
    stopRun(immediate);
    delete cat.dataset.chase;
    delete cat.dataset.escape;
    cat.style.removeProperty('--duck');
    if (immediate) ledge.remove();
    else {
      const startY = (edge?.release() ?? 0) - lift;
      ledge.style.transform = '';
      if (startY) ledge.animate([{transform:'translateY('+ startY +'px)'},{transform:'none'}],
        {duration:340,easing:'ease-in-out'});
    }
  }

  return {
    lift, initial:origin - center - direction * width * 1.15,
    active:()=>bird.isConnected && !bird.closest('.still, .out-of-view'),
    searching:(time:number)=>returned || !!caught || (!!takeoff && time-lastLunge < 1920),
    target, finish, ledge,
    update(time:number, ready:boolean, canStrike:boolean, strike:()=>void) {
      edge?.align();
      if (caught?.done) {
        stopRun(false);
        cat.classList.remove('engaged');
      }
      if (returned || caught || !ready) return;
      began ??= time;
      if (attempts === 2 && time - lastLunge > (takeoff ? 2660 : 1250)) {
        cat.classList.remove('engaged');
        return;
      }
      cat.classList.add('engaged');
      if (attempts < 2 && canStrike && time - began > 550 && time - lastLunge > 1540) {
        const ending=attempts===0?'dash':nextEnding(canHold);
        if(ending==='catch'){
          attempts++;
          caught=chickCatch(cat,bird,layer,arm,width);
          caught.frame(time);
        }else{
          strike();
          dodge(time,ending);
        }
        bird.dispatchEvent(new Event('neko-dodge'));
      }
    }
  };
}
