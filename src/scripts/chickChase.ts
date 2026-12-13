// Randomize the first visit, then alternate completed escapes on this page.
let nextLeap: boolean | undefined;

/** The chick owns its usual walk. Borrow its current pose for a pair of dodges
 * and give it back at the exact same point in the walking cycle. */
export function availableChick() {
  const bird = document.querySelector<HTMLButtonElement>('[data-neko-playmate]');
  if (!bird || bird.closest('.still, .out-of-view') || bird.matches(':focus-visible')) return;
  const bounds = bird.getBoundingClientRect();
  const header = document.querySelector('.nav-header')?.getBoundingClientRect();
  if (!bird.offsetWidth || bounds.top < Math.max(0,header?.bottom ?? 0) ||
      bounds.top + bounds.height * .72 > innerHeight) return;
  return bird;
}

export function stageChase(bird: HTMLButtonElement, cat: HTMLElement, layer: HTMLElement) {
  const barn = bird.closest<HTMLElement>('.barn')!;
  const body = bird.querySelector('img')!;
  const view = layer.getBoundingClientRect();
  const center = view.width / 2;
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
  // On tall screens peek behind the same paper edge that borders the barn.
  const wave = barn.querySelector<SVGSVGElement>(':scope > svg');
  const barnLift = view.bottom - barn.getBoundingClientRect().bottom;
  const lip = wave && barnLift > 0 && view.bottom - box.top > width * 1.18
    ? wave.cloneNode(true) as SVGSVGElement : undefined;
  const lift = lip ? barnLift + wave!.getBoundingClientRect().height * .32 : 0;
  if (lip) {
    ledge.style.transform = 'translateY(' + -barnLift + 'px)';
    // Draw the paper outside the clip so it covers subpixel edges of the coat.
    lip.style.transform = ledge.style.transform;
    cat.style.top = 'calc(100% - ' + (lift - barnLift) + 'px)';
    layer.append(lip);
  }
  bird.classList.add('watchful');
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

  function dodge(time:number) {
    const from = start + attempts * stride;
    attempts++;
    lastLunge = time;
    const to = from + stride;
    if (attempts === 2) {
      const leap = nextLeap ?? Math.random() < .5;
      nextLeap = !leap;
      if (leap) {
        leapOver(from);
        return;
      }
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
    // Look at the empty paw, glance up, then spot the chick on the other side.
    if (takeoff && time-lastLunge < 880) return takeoff;
    if (takeoff && time-lastLunge < 1210) {
      return {x:cat.getBoundingClientRect().left,y:takeoff.y-width};
    }
    const rect = body.getBoundingClientRect();
    return {x:rect.left + rect.width/2,y:rect.top + rect.height/2};
  }

  function finish(immediate:boolean) {
    const here = getComputedStyle(bird).transform;
    const airborne = takeoff && jump?.playState === 'running' && getComputedStyle(body).transform;
    run?.cancel();
    jump?.cancel();
    delete cat.dataset.chase;
    delete cat.dataset.escape;
    cat.style.removeProperty('--duck');
    bird.classList.remove('watchful','leaping');
    if (!immediate && attempts && !bird.closest('.still')) {
      if (airborne) body.animate([{transform:airborne},{transform:'none'}],{duration:220,easing:'ease-in'});
      // Resume from the live walking animation, even if a pointer interrupts a leap.
      const x = new DOMMatrix(here).m41;
      const facing = Math.sign(start-x) || 1;
      bird.animate([
        {transform:pose(x,facing),easing:'ease-in-out'},
        {transform:pose(start,facing),offset:.94,easing:'step-end'},
        {transform:walk}
      ],{duration:560});
    }
    lip?.remove();
    if (immediate) ledge.remove();
    else {
      cat.style.top = '';
      ledge.style.transform = '';
      if (lift) ledge.animate([{transform:'translateY('+ -lift +'px)'},{transform:'none'}],
        {duration:340,easing:'ease-in-out'});
    }
  }

  return {
    lift, initial:origin - center - direction * width * 1.15,
    active:()=>bird.isConnected && !bird.closest('.still, .out-of-view'),
    searching:(time:number)=>!!takeoff && time-lastLunge < 1920,
    target, finish, ledge,
    update(time:number, ready:boolean, canStrike:boolean, strike:()=>void) {
      if (!ready) return;
      began ??= time;
      if (attempts === 2 && time - lastLunge > (takeoff ? 2660 : 1250)) {
        cat.classList.remove('engaged');
        return;
      }
      cat.classList.add('engaged');
      if (attempts < 2 && canStrike && time - began > 550 && time - lastLunge > 1540) {
        strike();
        dodge(time);
        bird.dispatchEvent(new Event('neko-dodge'));
      }
    }
  };
}
