import { ease } from './ledge';
import { mouse } from './mouse';

export function prepareMouse(layer: HTMLElement) {
  const runner = document.createElement('div');
  runner.className = 'mouse-visit';
  runner.innerHTML = mouse;
  runner.style.visibility = 'hidden';
  layer.append(runner);
  return runner;
}

/** Measure distances from the entrance, then mirror the scene at the last step.
 * The mouse's center of mass is 65% across its artwork, excluding the tail. */
export function stageMouse(runner: HTMLElement, cat: HTMLElement, layer: HTMLElement) {
  const actor = runner.querySelector<HTMLElement>('.mumo')!;
  const view = layer.getBoundingClientRect();
  const width = parseFloat(getComputedStyle(cat).fontSize);
  const size = actor.offsetWidth;
  const floor = actor.offsetHeight / 2 + 6;
  const side = Math.random() < .5 ? 1 : -1;
  const screenX = (s:number) => side === 1 ? view.left+s : view.right-s;
  const perch = Math.min(view.height*.34, width*(.85 + Math.random()*.48));
  const first = view.width*.18;
  const ambush = Math.min(view.width*.44, first+width*.68);
  const second = view.width-first;
  const landing = Math.min(ambush+width*.78, second-size*.6);
  const sprint = Math.min(2500,Math.max(430,(second-landing)/width*490));
  const farEdge = view.width+size;
  const exitTime = Math.max(560, Math.min(1050,(farEdge-second)*2.2));
  let start: number | undefined;
  let swipes = 0, launch = 0;
  let distance = -size, height = perch;
  cat.dataset.chase = 'mumo';

  function pose(s:number, rise:number, tilt:number, running:boolean, squash=0) {
    distance = s;
    height = rise;
    const x = screenX(s);
    actor.classList.toggle('running',running);
    actor.style.transform = 'translate('+(x-view.left)+'px,'+(-floor-rise)+'px) translate(-50%,50%) '+
      'scaleX('+side+') rotate('+tilt+'deg) scale('+(1+squash)+','+(1-squash)+') translateX(-15%)';
    return {x, y:view.bottom-floor-rise};
  }

  function target(time:number) {
    start ??= time;
    if (runner.style.visibility) runner.style.visibility = '';
    if (!swipes) {
      // Nose first, a cautious retreat, then a second look and a bound down.
      const t = time-start;
      const sniff = -.56 + .62*ease(t/410) - .18*ease((t-620)/185) + .27*ease((t-850)/320);
      const drop = Math.min(1,Math.max(0,(t-1370)/530));
      const s = size*sniff + (first-size*sniff)*ease(drop);
      const rise = perch*(1-drop*drop) + size*.22*4*drop*(1-drop);
      actor.style.setProperty('--my', t<830 ? '-1' : '.7');
      return pose(s,rise,-14+12*ease(t/720)+11*Math.sin(drop*Math.PI),
        drop>0 && drop<1,.12*Math.sin(Math.PI*ease((t-1900)/135)));
    }
    const t = time-launch;
    const leap = swipes === 1;
    const flight = leap ? 730 : 425;
    // Both jumps are triggered by the actual paw wind-up. The first clears
    // both ears. The second is a low bound straight through the far edge.
    const u = Math.min(1,Math.max(0,(t-68)/flight));
    const arc = 4*u*(1-u);
    const squash = .13*Math.sin(Math.PI*ease(t/68)) + .09*Math.sin(Math.PI*ease((t-68-flight)/105));
    const run = Math.min(1,Math.max(0,leap ? (t-808)/sprint : (t-68)/exitTime));
    const s = leap ? first+(landing-first)*(.65*u+.35*ease(u))+(second-landing)*ease(run)
      : second+(farEdge-second)*run;
    const steps = Math.max(1,Math.round((leap?sprint:exitTime)/120));
    const bounce = Math.abs(Math.sin(run*steps*Math.PI))*size*.065;
    actor.style.setProperty('--mx', leap && run===1 ? '-1' : '1');
    actor.style.setProperty('--my', u<.55 || (leap && run===1) ? '-1' : '.5');
    const glance = leap ? ease((t-808-sprint)/260) : 0;
    return pose(s,arc*width*(leap ? .82 : .35)+bounce,-4-16*Math.sin(2*Math.PI*u)-11*glance,run<1,squash);
  }

  function finish(immediate:boolean) {
    delete cat.dataset.chase;
    delete cat.dataset.escape;
    cat.style.removeProperty('--duck');
    if (immediate || distance>=farEdge || distance<=-size*.45) return runner.remove();
    // On pointer takeover, finish from the exact on-screen pose. A mouse
    // still at the edge ducks back behind it instead of crossing the page.
    const retreat = swipes===0;
    const dx = side*((retreat ? -size : farEdge)-distance);
    const dy = retreat ? 0 : height;
    actor.classList.add('running');
    runner.animate([
      {transform:'none'},
      {transform:'translate('+dx+'px,'+dy+'px)'}
    ],{duration:Math.min(680,200+Math.abs(dx)*.52),easing:'ease-in'}).onfinish=()=>runner.remove();
  }

  return {
    lift:0, initial:screenX(ambush)-view.left-view.width/2,
    active:()=>runner.isConnected && distance<farEdge,
    searching:(time:number)=>!swipes || (swipes===1 && time-launch<1220),
    target, finish,
    update(time:number, ready:boolean, canStrike:boolean, strike:()=>void) {
      if (!ready || start===undefined) return;
      cat.classList.add('engaged');
      if (!canStrike || swipes===2) return;
      if (!swipes ? time-start<2220 : time-launch<Math.max(2080,1000+sprint)) return;
      // A free paw between climbing steps can still be several steps away.
      const gap = Math.abs(screenX(distance)-cat.getBoundingClientRect().left);
      if (gap > width*.82) return;
      strike();
      launch = time;
      if (++swipes===1) {
        cat.style.setProperty('--duck','.2em');
        cat.dataset.escape = side===1 ? 'right' : 'left';
      } else {
        delete cat.dataset.escape;
        cat.style.removeProperty('--duck');
      }
    }
  };
}
