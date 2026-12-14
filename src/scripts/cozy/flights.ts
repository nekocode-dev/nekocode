import { ease } from '../ledge';
import { arc, flickEars } from '../mouseScenes';
import type { ToyStage } from './ledgeToys';

type Flight = 'plane' | 'bubble';

export function onArrival(kind:Flight, {prop,size}:ToyStage, s:number, rise:number) {
  if (kind==='plane') prop(s+size*.59,rise,14,.4);
  else prop(s+size*.39,rise+size*.12,0,.21);
}

export function flight(kind:Flight, stage:ToyStage) {
  return kind==='plane' ? paperPlane(stage) : bubbleRescue(stage);
}

function paperPlane({actor,cat,width,size,first,ambush,farEdge,floor,screenX,pose,prop,swat}:ToyStage) {
  let launched=false, dodged=false;
  const altitude=width*(.56+Math.random()*.12);
  return (t:number)=>{
    // Open the wings while Mumo springs onto the fold. Rotate the seat
    // around the plane's bottom pivot so he stays put as it banks.
    const hop=(t-210)/590, board=ease(hop);
    const unfold=ease((t-245)/415);
    const lift=ease((t-1110)/370), glide=ease((t-1180)/1580);
    const swoop=ease((t-1970)/780), escape=ease((t-2930)/385);
    const fly=ease((t-2960)/Math.min(2020,980+(farEdge-ambush)*.75));
    const start=first+size*(.59-.48*unfold);
    const end=ambush+width*.47;
    const s=start+(end-start)*glide+(farEdge+size*.25-end)*fly;
    const rise=altitude*(lift-.89*swoop+.87*escape-.42*fly);
    const turn=14-23*arc((t-1110)/570)+12*arc((t-1890)/845)
      -24*arc((t-2930)/635)+7*arc((t-3580)/880);
    const a=turn*Math.PI/180;
    prop(s,rise,turn,.4+.6*unfold);

    if (!launched && t>=1050 && t<1220) launched=swat(false);
    if (!dodged && t>=2860 && t<3060) {
      dodged=swat(false);
      if (dodged) flickEars(cat);
    }
    actor.style.setProperty('--mx',t>2110 && t<3200 ? '-1' : '1');
    actor.style.setProperty('--my',t<700 ? '-1' : '1');
    const seatX=s+size*(.03*Math.cos(a)+.84*Math.sin(a));
    const seatY=rise+size*(.84*Math.cos(a)-.03*Math.sin(a));
    const squash=.14*arc(t/210)+.1*arc((t-770)/180)-.055*arc(hop);
    const rider=pose(first+(seatX-first)*board,seatY*board+.72*size*arc(hop),
      -14+turn*board-9*arc(hop),false,squash);
    // Neko eyes the underside of the wing just before each swing.
    const wing=ease((t-805)/230)-ease((t-1160)/390)
      +ease((t-2540)/260)-ease((t-2970)/390);
    return {
      x:rider.x+(screenX(s+size*.28)-rider.x)*wing,
      y:rider.y+(floor-rise-size*.41-rider.y)*wing
    };
  };
}

function bubbleRescue({actor,cat,width,size,first,ambush,floor,screenX,pose,prop,swat}:ToyStage) {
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
