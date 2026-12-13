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

  function pose(x:number, facing:number) {
    return 'translateX(' + x + 'px) scaleX(' + facing + ')';
  }

  function dodge(time:number) {
    const from = start + attempts * stride;
    attempts++;
    lastLunge = time;
    const to = from + stride;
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
    bird.dispatchEvent(new Event('neko-dodge'));
  }

  function target() {
    const rect = body.getBoundingClientRect();
    return {x:rect.left + rect.width/2,y:rect.top + rect.height/2};
  }

  function finish(immediate:boolean) {
    const here = getComputedStyle(bird).transform;
    run?.cancel();
    jump?.cancel();
    delete cat.dataset.chase;
    bird.classList.remove('watchful');
    if (!immediate && attempts && !bird.closest('.still')) {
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
    target, finish, ledge,
    update(time:number, ready:boolean, canStrike:boolean, strike:()=>void) {
      if (!ready) return;
      began ??= time;
      if (attempts === 2 && time - lastLunge > 1250) {
        cat.classList.remove('engaged');
        return;
      }
      cat.classList.add('engaged');
      if (attempts < 2 && canStrike && time - began > 550 && time - lastLunge > 1540) {
        strike();
        dodge(time);
      }
    }
  };
}
