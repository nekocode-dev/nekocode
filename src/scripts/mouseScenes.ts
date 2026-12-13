import { ease } from './ledge';

const scenes = ['leap','switchback','tag','snack','perch','yarn','bell','hide'] as const;
export type Scene = typeof scenes[number];
const key = 'nekocode.mumo.visits';
let bag: Scene[] = [];
let last: Scene | undefined;

// One shuffle per round, shared by automatic and invited visits in this tab.
// Save only scene names. A fresh tab opens with the familiar chase.
export function nextScene(): Scene {
  if (!last) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (scenes.includes(saved?.last) && Array.isArray(saved.bag) &&
          saved.bag.every((s:Scene)=>scenes.includes(s))) {
        last = saved.last;
        bag = saved.bag;
      }
    } catch { /* In-memory play still works. */ }
  }
  if (!bag.length) {
    bag = [...scenes];
    for (let i=bag.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]] = [bag[j],bag[i]];
    }
    if (!last || bag[0] === last) {
      const j = last ? 1 : bag.indexOf('leap');
      [bag[0],bag[j]] = [bag[j],bag[0]];
    }
  }
  last = bag.shift()!;
  try { sessionStorage.setItem(key,JSON.stringify({last,bag})); } catch { /* Session only. */ }
  return last;
}

export const toys: Partial<Record<Scene,string>> = {
  snack:'/assets/arcade/bun.webp', bell:'/assets/arcade/bell.webp', yarn:'/assets/stickers/yarn.webp'
};

export function flickEars(cat:HTMLElement) {
  cat.querySelectorAll('.ear').forEach((ear,i)=>{
    ear.animate([0,13,-6,4,0].map(a=>({rotate:(i ? -a : a)+'deg'})),
      {duration:390,delay:i*65,easing:'ease-in-out'});
  });
}

const unit = (t:number)=>Math.min(1,Math.max(0,t));
export const arc = (t:number)=>4*unit(t)*(1-unit(t));

type Stage = {
  scene:Scene; cat:HTMLElement; actor:HTMLElement; runner:HTMLElement;
  width:number; size:number; first:number; ambush:number; second:number; farEdge:number;
  screenX:(s:number)=>number;
  pose:(s:number,rise:number,tilt:number,running:boolean,squash?:number,facing?:number)=>{x:number;y:number};
};

/** The gentler visits start on the same ledge. All heights are measured up
 * from the bottom of the viewport. Only a deliberate jump moves the feet. */
export function playTogether(stage:Stage) {
  const {scene,cat,actor,runner,width,size,first,ambush,second,farEdge,screenX,pose}=stage;
  const toy = runner.querySelector<HTMLElement>('.mumo-toy');
  let beat = '';
  function cue(name:string, happy=false) {
    if (beat===name) return;
    beat=name;
    cat.dataset.mood=happy ? 'petted' : 'watch';
    cat.dataset.mouth=happy ? 'chirp' : 'smile';
    actor.classList.toggle('joy',happy);
    if (happy) flickEars(cat);
  }
  function prop(s:number,rise:number,turn:number,scale=1) {
    if (!toy) return;
    toy.style.transform='translate('+screenX(s)+'px,'+(-rise)+'px) translateX(-50%) rotate('+
      turn+'deg) scale('+scale+')';
    toy.style.visibility='visible';
  }
  const floor = runner.getBoundingClientRect().bottom;
  const mouth = cat.querySelector<HTMLElement>('[data-pose="chirp"]')!;
  const snout = first+size*.27;
  const paw = ambush-width*.44;
  const direction = Math.sign(screenX(1)-screenX(0));
  function home(t:number,from=first) {
    const s=from-(from+size)*ease(t/840);
    return pose(s,0,-5,true,0,-1);
  }

  function play(t:number) {
    if (scene==='tag') {
      // The paw rests gently on Mumo's back before a wiggle and a getaway.
      if (t<1000) {
        const wriggle=arc((t-250)/710);
        return pose(first+size*.04*Math.sin(t*.034)*wriggle,0,-4+9*Math.sin(t*.03)*wriggle,
          false,.09*wriggle);
      }
      if (t<1600) {
        const u=(t-1000)/600;
        return pose(first-(first-size*.46)*ease(u),size*.48*arc(u),-7,true,0,-1);
      }
      cue(t<2190?'peek':'leave',t<2190);
      return t<2190 ? pose(size*.46,0,-12,false) : home(t-2190,size*.46);
    }
    if (scene==='snack') {
      // A little roll slides from Mumo's nose to the paw, then up to the mouth.
      const offer=ease(t/790);
      const bites=Number(t>1040)+Number(t>1370)+Number(t>1670);
      const lips=mouth.getBoundingClientRect();
      const to = ambush + direction*(lips.left+lips.width/2-screenX(ambush));
      const scale=1-bites/3;
      const lift=Math.max(0,floor-lips.top-lips.height/2-toy!.offsetHeight*scale/2);
      prop(snout+(to-snout)*offer,lift*offer+size*.12*arc(t/790),
        direction*offer*13,scale);
      if (t>810 && t<2200) cue('share',true);
      if (t>=2200) cue('leave');
      if (t>=2390) return home(t-2390);
      const point=pose(first,0,-4-10*offer,false,.07*arc(t/320));
      if (t<810) point.x=screenX(snout+(ambush-snout)*offer);
      return point;
    }
    if (scene==='perch') {
      // Balance on the tuft, then spring away as the two ears flick.
      const up=ease(t/650), away=unit((t-1940)/740);
      const top=width*.515;
      if (t>=620 && t<1710) cue('balance',true);
      if (t>=1710 && beat!=='launch') { cue('launch'); flickEars(cat); }
      const run=ease((t-2680)/960);
      const s=first+(ambush-first)*up+(second-ambush)*away+(farEdge-second)*run;
      const rise=top*up*(1-away)+width*(.4*arc(t/650)+.49*arc(away));
      const tilt=t>650 && t<1940 ? 8*Math.sin((t-650)/170) : -5;
      return pose(s,rise,tilt,t<650 || t>1940,.12*arc((t-650)/160));
    }
    if (scene==='yarn') {
      // The return starts at actual contact, 265 ms into the batting motion.
      const u=unit((t-265)/980);
      const ball=paw-(paw+size)*u;
      const jumpAt=265+980*(paw-first)/(paw+size)-224;
      const jump=(t-jumpAt)/448;
      prop(ball,size*.12*arc(u),-direction*540*u);
      if (t>1110) return home(t-1110);
      return pose(first,size*.87*arc(jump),-5-10*arc(jump),false,0,jump>.65 ? -1 : 1);
    }
    // Bell volley. The bottom of the bell lands on the tuft or between the ears.
    const leg = Math.min(3,Math.floor(t/640));
    const u=unit((t-leg*640)/640);
    const across=leg%2 ? 1-u : u;
    const x=first+(ambush-first)*across;
    const y=size*.59*(1-across)+width*(.514*across+.64*arc(u));
    prop(x,y,direction*(leg%2 ? -1 : 1)*26*Math.sin(Math.PI*u),1-ease((t-2510)/240));
    if (leg%2 && beat!=='bat'+leg && t<2540) {
      cue('bat'+leg); flickEars(cat);
      cat.querySelector('.neko-bob')!.animate([{translate:'0 0'},{translate:'0 -.08em'},{translate:'0 0'}],{duration:380});
    }
    if (t>2540 && t<3290) cue('cheer',true);
    if (t>=3290) { cue('leave'); return home(t-3290); }
    pose(first,leg%2 ? 0 : size*.32*arc(u*2),-12,false);
    return {x:screenX(x),y:floor-y-size*.18};
  }

  function present(s:number,rise:number) {
    // Props travel with the mouse on entry. Yarn stops where the paw can bat it.
    if (scene==='yarn') prop(s+paw-first,rise,0);
    if (scene==='snack') prop(s+size*.27,rise,0);
    if (scene==='bell') prop(s,rise+size*.59,0);
  }
  return {play,present,paw};
}
