import { ease } from '../ledge';
import { arc, flickEars } from '../mouseScenes';
import type { ToyStage } from './ledgeToys';

type Flight = 'plane' | 'bubble';

export function onArrival(kind:Flight, {prop,size}:ToyStage, s:number, rise:number) {
  if (kind==='plane') prop(s+size*.59,rise,14,.4);
  else prop(s+size*.39,rise+size*.12,0,.21);
}

export function bubbleRescue({actor,cat,width,size,first,ambush,floor,screenX,pose,prop,swat}:ToyStage) {
  actor.style.zIndex='1';
  const cheek=ambush-width*.59;
  const loft=width*(.61+Math.random()*.13);
  let missed=false, pop=Infinity, cheered=false;
  return (t:number)=>{
    const inflate=ease(t/440), drift=ease((t-370)/530);
    const float=ease((t-945)/460)-ease((t-1660)/830);
    const s=first+size*.39*(1-inflate)+(cheek-first)*drift+width*.14*float;
    const rise=size*(.12*(1-inflate)+.1*drift)+loft*float;
    if (!missed && t>=845 && t<990) missed=swat(false);
    // Wait for a free paw before bursting the bubble. If the visit is
    // interrupted, the bubble can still pop on its own.
    if (pop===Infinity && t>=2460 && (t>2880 || swat(true))) pop=t+265;
    const after=Math.max(0,t-pop);
    const stretch=1+.09*arc((t-320)/230)+.14*arc(after/105);
    prop(s,rise,0,(.21+.79*inflate)*stretch*(1-ease((after-65)/105)));
    if (t<pop) {
      actor.style.setProperty('--my',float>.35 ? '1' : '-1');
      pose(s-size*.39*(1-inflate),rise*inflate+size*.14*inflate,
        -14+12*inflate+14*float*Math.sin(t/155),false,.08*arc(t/360));
      return {x:screenX(s),y:floor-rise-size*(.1+.44*inflate)};
    }

    // A startled little hop, a soft landing, then a thank-you and retreat.
    const fall=Math.min(1,after/430);
    const bounce=arc((after-430)/220);
    const height=size*(.24*(1-fall*fall)+.44*arc(fall)+.115*bounce);
    const away=ease((after-1150)/Math.min(1690,760+first*.83));
    const land=cheek+(first-cheek)*ease(after/560);
    if (!cheered && after>=480) {
      cheered=true;
      flickEars(cat);
    }
    actor.classList.toggle('joy',after>=480 && after<1010);
    return pose(land-(first+size)*away,height,-2-13*arc(fall)-6*bounce,
      away>0,.14*arc((after-405)/115)+.11*arc((after-990)/170),after<1080 ? 1 : -1);
  };
}
