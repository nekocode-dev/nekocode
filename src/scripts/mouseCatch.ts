import { bond, friends } from './cozy/bond';
import { ease } from './ledge';
import { arc, flickEars } from './mouseScenes';

// Vary the outcome of reachable chases, with at most two dodges in a row.
let dodges = 0;
export function catchesMumo() {
  const {drive,alert,neko}=friends();
  // Remember the last chase. After a near miss Neko anticipates the next
  // escape. After a catch Mumo gets an earlier start on the next one.
  const chance=.42+.18*drive-.24*alert+(neko==='playful' ? .07 : 0);
  const caught = dodges >= 2 || Math.random() < chance;
  dodges = caught ? 0 : dodges+1;
  return caught;
}

/** The same two ledge grips scoop Mumo in from either side. All three
 * actors share one clock so a skipped frame cannot leave a paw behind. */
export function mouseCatch(
  cat:HTMLElement, runner:HTMLElement, view:DOMRect, w:number, size:number,
  start:number, center:number, facing:number,
) {
  const slide = cat.querySelector<HTMLElement>('.neko-slide')!;
  const paws = cat.querySelectorAll<HTMLElement>('.grip');
  const near = Math.sign(start-center) || facing;
  const room = facing>0 ? view.right-center : center-view.left;
  const exit = room>w*1.55 ? facing : -facing;
  const wary=friends().alert;
  const wiggleAt=1360-wary*170, freeAt=2120-wary*230;
  cat.classList.add('cradling');

  function reset() {
    cat.classList.remove('cradling');
    slide.style.removeProperty('translate');
    for (const paw of paws) {
      paw.parentElement!.style.removeProperty('transform');
      paw.style.removeProperty('scale');
      paw.style.removeProperty('rotate');
    }
    cat.dataset.mood='watch';
    cat.dataset.mouth='smile';
  }

  // A busy browser can deliver the next frame hundreds of milliseconds
  // late. Keep the two paws and the mouse on one bounded clock so no part
  // of the catch disappears in a single jump. Pointer input stays live.
  let last=0, t=0;
  function frame(elapsed:number) {
    t+=Math.min(64,Math.max(0,elapsed-last));
    last=elapsed;
    const escape=t-freeAt;
    const beat=escape>=0 ? 'escape' : t>=wiggleAt ? 'wiggle' : t>=540 ? 'caught' : 'scoop';
    if (runner.dataset.play!==beat) {
      runner.dataset.play=beat;
      if (beat==='caught' || beat==='escape') flickEars(cat);
      if (beat==='caught')bond('caught');
      if (beat==='escape') cat.dataset.mouth='chirp';
      cat.dataset.mood=beat==='escape' ? 'missed' : beat==='caught' ? 'caught' : 'watch';
    }

    // Lead with the nearer paw, then bring the other in as Mumo settles.
    const pull=ease((t-195)/360);
    const squeeze=arc((t-480)/260);
    const squirm=ease((t-wiggleAt)/450)*(1-ease((escape+120)/120));
    const wave=Math.sin((t-wiggleAt)*.035)*squirm;
    const tucked=start+(center-start)*pull;
    const lift=ease((t-160)/430)-ease(escape/400);
    slide.style.translate='0 '+(-.265*lift-.016*squeeze+.012*wave)+'em';
    paws.forEach((paw,i)=>{
      const side=i ? 1 : -1;
      const close=side===near ? ease(t/220) : ease((t-160)/365);
      const open=ease((escape-15)/320);
      const grip=close*(1-open);
      const gap=size*.35+w*(.065-.024*squeeze);
      const reach=(tucked-center+side*(gap-.47*w))*grip;
      const recoil=arc((escape-110)/310);
      const dx=reach+size*.035*wave+side*w*.046*recoil;
      const dy=-w*(.035*grip+.012*arc(t/420)+.023*recoil);
      const tilt=-side*9*grip+wave*4+side*13*recoil;
      paw.parentElement!.style.transform='translate('+dx+'px,'+dy+'px)';
      paw.style.rotate=tilt+'deg';
      paw.style.scale=(1-.11*grip)+' '+(1+.03*grip);
    });

    // Compress, spring over the loosening paw and carry the landing speed
    // into a ground run. Leave time for the double take even on small screens.
    const hop=Math.max(0,Math.min(1,escape/420));
    const run=Math.max(0,escape-420);
    const x=tucked+size*.085*wave+exit*w*(.99*hop*hop+run*.0047);
    const rise=w*(.036*lift+.012*squeeze+.025*Math.abs(wave)+.32*arc(hop));
    const lean=-11+7*pull+wave*14-17*Math.sin(2*Math.PI*hop);
    const squash=.09*squeeze+.06*wave+.15*arc((escape+130)/130)+.12*arc(run/125);
    const done=escape>1120 && (x<view.left-size || x>view.right+size);
    // Check the empty paws first, then spot the mouse making its getaway.
    const glance=arc(escape/405);
    const follow=ease((escape-265)/210);
    const lookX=escape<0 ? x : center+follow*(x-center)-exit*w*.29*glance;
    return {x,lookX,rise,lean,squash,done,facing:escape>=-122 ? exit : facing,running:escape>=0};
  }
  return {frame,reset};
}
