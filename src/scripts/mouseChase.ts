import { bond, friends } from './cozy/bond';
import { isToy, toyRoutine, type Toy } from './cozy/ledgeToys';
import { ease } from './ledge';
import { mouse, paperPilot } from './mouse';
import { arc, flickEars, nextScene, playTogether, toys, type Scene } from './mouseScenes';

export function prepareMouse(layer: HTMLElement, toy?:Toy) {
  const runner = document.createElement('div');
  runner.className = 'mouse-visit';
  const scene = toy ?? nextScene();
  runner.dataset.scene = scene;
  if(scene==='plane'){
    runner.innerHTML=paperPilot('ledge');
  }else{
    const extra = isToy(scene)
      ? '<img class="mumo-toy ledge-prop" alt="" src="/assets/cozy/'+scene+'.webp">'+
        (scene==='laser' ? '<i class="mumo-toy ledge-ray"></i><i class="mumo-toy ledge-dot"></i>' : '')
      : toys[scene] ? '<img class="mumo-toy" alt="" src="'+toys[scene]+'">' : '';
    runner.innerHTML=mouse+extra;
  }
  runner.style.visibility = 'hidden';
  layer.append(runner);
  return runner;
}

/** Measure distances from the entrance, then mirror the scene at the last step.
 * The mouse's center of mass is 65% across its artwork, excluding the tail. */
export function stageMouse(runner: HTMLElement, cat: HTMLElement, layer: HTMLElement) {
  const actor = runner.querySelector<HTMLElement>('.mumo')!;
  const view = layer.getBoundingClientRect();
  const scene = runner.dataset.scene as Scene | Toy;
  const chase = scene==='leap' || scene==='switchback' || scene==='hide';
  const width = parseFloat(getComputedStyle(cat).fontSize);
  const size = actor.offsetWidth;
  const bodyCenter = actor.offsetHeight / 2;
  const mind=friends();
  runner.dataset.temper=mind.mumo;
  const shy=mind.mumo==='cautious', brave=mind.mumo==='bold';
  const side = Math.random() < .5 ? 1 : -1;
  const screenX = (s:number) => side === 1 ? view.left+s : view.right-s;
  const perch = Math.min(view.height*.34, width*(.85 + Math.random()*.48));
  const high = scene==='leap' || scene==='perch' || scene==='hide';
  // Leave a full beat on the ground for a touch grab after the high peek.
  const pause = (isToy(scene) ? 1370 : high ? 2920 : 2050 + Math.random()*470) + (shy?330:brave?-140:0);
  let approachUntil = 0;
  const first = isToy(scene) ? Math.max(size*.63,view.width/2-width*1.06) : view.width*(shy?.155:brave?.205:.18);
  const ambush = isToy(scene) ? view.width/2 : Math.min(view.width*.44, first+width*.68);
  const second = view.width-first;
  const landing = Math.min(ambush+width*.78, second-size*.6);
  const sprint = Math.min(2500,Math.max(430,(second-landing)/width*490));
  const farEdge = view.width+size;
  const exitTime = Math.max(560, Math.min(1050,(farEdge-second)*2.2));
  let start: number | undefined;
  let swipes = 0, launch = 0;
  let distance = -size, height = perch;
  cat.dataset.chase = 'mumo';

  const stage={cat,runner,actor,width,size,first,ambush,second,farEdge,screenX,pose};
  const routine=isToy(scene) ? toyRoutine(scene,{...stage,floor:view.bottom}) : undefined;
  const together=isToy(scene) ? undefined : playTogether({...stage,scene});
  let facing = 1;
  function pose(s:number, rise:number, tilt:number, running:boolean, squash=0, look=1) {
    facing = look;
    distance = s;
    height = rise;
    const x = screenX(s);
    actor.classList.toggle('running',running);
    actor.style.transform = 'translate('+(x-view.left)+'px,'+(-rise)+'px) translateX(-50%) '+
      'scaleX('+(side*look)+') rotate('+tilt+'deg) scale('+(1+squash)+','+(1-squash)+') translateX(-15%)';
    return {x, y:view.bottom-bodyCenter-rise};
  }

  // Glance at the cat before committing. Bold visitors step in; wary ones
  // sniff from farther away and break eye contact when the pointer rushes in.
  function sniff(t:number){
    return (brave?1:shy?-1:0)*size*.19*arc(t/470);
  }
  function sneak(t:number) {
    const enter = ease(t/960);
    const brake = ease((t-960)/380);
    const fake = scene==='tag' ? Math.sin(Math.PI*brake)*Math.min(first*.42,size*.42) : 0;
    const s = -size+(first+size)*enter-fake+(routine?0:sniff(t-1400));
    const rise = scene==='switchback' ? size*.58*arc((t-650)/460) : 0;
    routine?.arrival(s,rise);
    together?.present(s,rise);
    const aim = pose(s,rise,scene==='laser' ? -4 : -4-10*brake,enter<1 || fake>0,.06*arc((t-950)/260));
    if (scene==='yarn' && enter===1) aim.x=screenX(together!.paw);
    return aim;
  }

  function hide(t:number) {
    // Cross behind the page while fully out of sight, then show the nose
    // on the other side. Neko follows only after the second peek.
    if (t<920) {
      const s = first-(first+size)*ease((t-50)/460);
      return pose(s,size*.25*arc((t-50)/460),-5,true,0,-1);
    }
    const peek = ease((t-920)/440);
    const dash = ease((t-1590)/600);
    const s = farEdge-size*1.08*peek-(first-size*.08)*dash;
    return pose(s,0,-9,dash>0 && dash<1,0,-1);
  }

  function act(time:number) {
    start ??= time;
    if (runner.style.visibility) runner.style.visibility = '';
    if (!swipes && routine?.control?.active)swipes=1;
    if (!swipes) {
      // Nose first, a cautious retreat, then a second look and a bound down.
      const t = time-start;
      if (!high) return sneak(t);
      const peek = -.56 + .62*ease(t/410) - .18*ease((t-620)/185) + .27*ease((t-850)/320);
      const drop = Math.min(1,Math.max(0,(t-1370)/530));
      const s = size*peek + (first-size*peek)*ease(drop)+sniff(t-2090);
      const rise = perch*(1-drop*drop) + size*.22*4*drop*(1-drop);
      if(time>=approachUntil){
        actor.style.setProperty('--my', t<830 || t>2050 ? '-1' : '.7');
        actor.style.setProperty('--mx', t<830&&shy?'-1':'1');
      }
      return pose(s,rise,-14+12*ease(t/720)+11*Math.sin(drop*Math.PI),
        drop>0 && drop<1,.12*Math.sin(Math.PI*ease((t-1900)/135)));
    }
    const t = time-launch;
    if (routine) return routine.play(time);
    if (!chase) return together!.play(t);
    if (scene==='hide' && swipes===1) return hide(t);
    if (scene==='switchback' && swipes===2) {
      const u = Math.max(0,Math.min(1,(t-72)/760));
      const stop = Math.max(first,second-1.46*width);
      const run = ease((t-832)/Math.min(1900,740+stop*.67));
      const s = second+(stop-second)*u-(stop+size)*run;
      return pose(s,width*.84*arc(u),-6-16*Math.sin(u*Math.PI*2),true,.12*arc(t/72),-1);
    }
    if (swipes===1 && t>=1930) delete cat.dataset.escape;
    const leap = swipes === 1;
    const flight = leap ? 730 : 425;
    // Both jumps are triggered by the actual paw wind-up. The first clears
    // both ears. The second is a low bound straight through the far edge.
    const u = Math.min(1,Math.max(0,(t-68)/flight));
    const rise = 4*u*(1-u);
    const squash = .13*Math.sin(Math.PI*ease(t/68)) + .09*Math.sin(Math.PI*ease((t-68-flight)/105));
    const run = Math.min(1,Math.max(0,leap ? (t-808)/sprint : (t-68)/exitTime));
    const s = leap ? first+(landing-first)*(.65*u+.35*ease(u))+(second-landing)*ease(run)
      : second+(farEdge-second)*run;
    actor.style.setProperty('--mx', leap && run===1 ? '-1' : '1');
    actor.style.setProperty('--my', u<.55 || (leap && run===1) ? '-1' : '.5');
    const glance = leap ? ease((t-808-sprint)/260) : 0;
    return pose(s,rise*width*(leap ? .82 : .35),-4-16*Math.sin(2*Math.PI*u)-11*glance,run<1,squash);
  }

  // Tapping earns one last peek from the exit. Turn around only once
  // the tail has completely crossed the edge.
  let goodbye = 0, done = false;
  let lastTap = -Infinity, lastHover = -Infinity;
  function target(time:number) {
    if (goodbye) {
      const t = time-goodbye;
      const peek = ease((t-120)/390)-ease((t-1140)/420);
      const west = runner.dataset.goodbye==='start';
      actor.classList.toggle('joy',t>475 && t<1160);
      done=t>1560;
      return pose(west ? -size+size*1.2*peek : farEdge-size*1.2*peek,
        0,-8*peek,false,0,west ? 1 : -1);
    }
    const point=act(time);
    if (swipes && !(scene==='hide' && swipes===1) &&
        (distance>=farEdge-.01 || distance<=-size+.01)) {
      if (lastTap===-Infinity) done=true;
      else {
        goodbye=time;
        runner.dataset.goodbye=distance<0 ? 'start' : 'end';
        routine?.plane?.control.dispose();
        routine?.control?.dispose();
        runner.querySelectorAll('.mumo-toy').forEach(prop=>prop.remove());
      }
    }
    return point;
  }

  function finish(immediate:boolean) {
    routine?.plane?.control.dispose();
    routine?.control?.dispose();
    if (cat.dataset.mood==='petted') cat.dataset.mood='watch';
    cat.dataset.mouth='smile';
    delete cat.dataset.chase;
    delete cat.dataset.escape;
    cat.style.removeProperty('--duck');
    if (immediate || distance>=farEdge-.01 || distance<=-size*.45) return runner.remove();
    // On pointer takeover, finish from the exact on-screen pose. A mouse
    // still at the edge ducks back behind it instead of crossing the page.
    const retreat = routine ? distance<view.width/2 : facing<0 || swipes===0;
    runner.querySelectorAll('.mumo-toy').forEach(prop=>
      prop.animate([{opacity:getComputedStyle(prop).opacity},{opacity:0}],{duration:135,fill:'forwards'}));
    const dx = side*((retreat ? -size : farEdge)-distance);
    const dy = swipes===0 ? 0 : height;
    actor.classList.add('running');
    runner.animate([
      {transform:'none'},
      {transform:'translate('+dx+'px,'+dy+'px)'}
    ],{duration:Math.min(680,200+Math.abs(dx)*.52),easing:'ease-in'}).onfinish=()=>runner.remove();
  }

  function greet(x:number,y:number,tap:boolean) {
    const dx=x-screenX(distance), dy=y-(view.bottom-height-bodyCenter);
    if (start===undefined || Math.hypot(dx,dy)>size*(tap ? .57 : 1.05)) return false;
    const now=performance.now();
    actor.style.setProperty('--mx',String(Math.sign(dx)*side*facing));
    actor.style.setProperty('--my',String(Math.sign(dy)));
    if (!swipes && !tap) approachUntil=now+850;
    if (tap ? now-lastTap>220 : now-lastHover>1400 && now-lastTap>800) {
      if (tap) {
        lastTap=now;
        routine?.plane?.boost();
        bond('greet');
        flickEars(cat);
        // A greeting belongs to both of them. If the mouse gets lots of
        // attention, Neko tries to get in the way with a little double peek.
        if(!swipes && friends().neko==='jealous'){
          cat.querySelector('.neko-bob')!.animate([
            {translate:'0 0'},{translate:'0 -.061em',rotate:'-6deg'},
            {translate:'0 .01em'},{translate:'0 -.082em',rotate:'5deg'},{translate:'0 0'}
          ],{duration:670,easing:'ease-in-out'});
          actor.querySelector('.mm-face')!.animate([{rotate:'0deg'},{rotate:'-16deg'},{rotate:'0deg'}],{duration:425,delay:210});
        }
        runner.querySelector('.mumo-hello')?.remove();
      } else {
        lastHover=now;
        // Anticipate a grab without moving the hit area out from under a finger.
        actor.querySelector('.mm-near')!.animate([{rotate:'0deg'},{rotate:shy?'22deg':'-14deg'},{rotate:'0deg'}],{duration:350});
      }
      const icon = document.createElement('img');
      icon.src='/assets/studio/neko-'+(tap?'heart':'spark')+'.webp';
      icon.className='mumo-hello';
      icon.alt='';
      icon.style.left=Math.min(view.width-20,Math.max(20,screenX(distance)))+'px';
      icon.style.bottom=(height+size*.8)+'px';
      runner.append(icon);
      icon.animate([{opacity:0,scale:.4},{opacity:1,scale:1.15,offset:.25},
        {opacity:0,scale:.8,translate:'0 -32px'}],{duration:830}).onfinish=()=>icon.remove();
      actor.querySelector('.mm-pose')!.animate([{rotate:'0deg'},{rotate:tap?'-13deg':'-7deg'},
        {rotate:'3deg'},{rotate:'0deg'}],{duration:440});
    }
    return true;
  }

  return {
    greet,laser:routine?.control,
    get plane(){return goodbye ? undefined : routine?.plane},
    get clearance(){return scene==='laser' || routine?.plane?.control.active ? .47 : .71},
    lift:0, initial:screenX(ambush)-view.left-view.width/2,
    active:()=>runner.isConnected && !done,
    searching:(time:number)=>routine ? !swipes || !routine.follow() : !chase || !swipes || (swipes===1 && time-launch<1220) ||
      (scene==='switchback' && swipes===2 && time-launch<1240),
    target, finish,
    update(time:number, ready:boolean, canStrike:boolean, strike:(kind?:'tag'|'bat'|'laser'|'plane')=>void) {
      if (!ready || start===undefined) return;
      cat.classList.add('engaged');
      if (routine) {
        if(!swipes && time-start>=pause && time>=approachUntil)swipes++;
        if(swipes && !goodbye)routine.update(canStrike,strike);
        return;
      }
      if (goodbye || !canStrike || swipes===2 || (!chase && swipes)) return;
      if (!swipes ? time-start<pause || time<approachUntil : time-launch<Math.max(2300,1000+sprint)) return;
      // A free paw between climbing steps can still be several steps away.
      const gap = Math.abs(screenX(distance)-cat.getBoundingClientRect().left);
      if (gap > width*.82) return;
      launch = time;
      swipes++;
      if(swipes===1 && scene==='snack')bond('rest');
      if (!chase) {
        if (scene==='tag' || scene==='yarn') strike(scene==='tag' ? 'tag' : 'bat');
        return;
      }
      strike();
      delete cat.dataset.escape;
      cat.style.removeProperty('--duck');
      if (scene!=='hide' && (swipes===1 || scene==='switchback')) {
        cat.style.setProperty('--duck','.2em');
        cat.dataset.escape = (side===1)===(swipes===1) ? 'right' : 'left';
      }
    }
  };
}
