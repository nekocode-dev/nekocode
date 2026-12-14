import { mouse, mouseLook } from '../mouse';
import { cat as kitten, picture } from '../arcade/stage';
import { afterDark, friends, bond, remembers, setMemory, stories, sawStory, type ShortId } from './bond';
import { playShort } from './shorts';

const art=(name:string,folder='cozy')=>picture('/assets/'+folder+'/'+name+'.webp','cg-'+name);
const heroes: Record<ShortId,string>={
  caught:art('plane'),box:art('box'),sneeze:art('feather'),copy:art('ears'),
  tail:art('neko-tail','studio'),nap:art('blanket'),biscuits:art('paw-print','studio'),welcome:art('neko-heart','studio')
};
const hints={
  sun:'Drag the sun across the grass. Hold it still for a nap.',
  rain:'Tap a puddle to make Neko and Mumo hop.',
  night:'Tap the sky to lead Mumo and the fireflies.'
};
const still=matchMedia('(prefers-reduced-motion: reduce)');
type Sky=keyof typeof hints;

export function garden(host:HTMLElement,back:()=>void){
  const visit=new AbortController();
  const find=<T extends HTMLElement=HTMLElement>(s:string)=>host.querySelector<T>(s)!;
  host.innerHTML='<div class="arc-title"><button type="button" data-back>‹ Play</button><h3 tabindex="-1">Neko’s garden</h3></div>'+
    '<div class="studio-stage"></div><p class="garden-note" role="status"></p>'+
    '<div class="weather" role="group" aria-label="Garden weather">'+
    (['sun','rain','night'] as const).map((name,i)=>'<button type="button" data-sky="'+name+'">'+art(['sun','umbrella','lantern'][i])+['Sunbeam','Rain','Midnight'][i]+'</button>').join('')+
    '</div><div class="garden-friends"></div>'+
    '<div class="story-list" role="group" aria-label="Replay a tiny story">'+
    (Object.keys(stories) as ShortId[]).map(id=>'<button type="button" data-story="'+id+'">'+heroes[id]+stories[id]+'</button>').join('')+
    '</div><label class="garden-memory"><input type="checkbox"> Remember play on this device</label>'+
    '<p class="book-note">Turn off to forget both moods and the last visit. Your stickers stay safe.</p>';
  find('[data-back]').onclick=back;
  find('h3').focus({preventScroll:true});
  const scene=find('.studio-stage'),note=find('.garden-note');
  const memory=find<HTMLInputElement>('input');
  memory.onchange=()=>setMemory(memory.checked);
  function report(){
    const {neko,mumo}=friends();
    memory.checked=remembers();
    find('.garden-friends').innerHTML='<span><b>Neko</b> · '+neko+'</span><span><b>Mumo</b> · '+mumo+'</span>';
  }
  report();
  window.addEventListener('friends-change',report,{signal:visit.signal});
  let sky:Sky=afterDark()?'night':'sun';
  let active=new AbortController();
  function reset(selected:string){
    active.abort();active=new AbortController();
    scene.replaceChildren();
    scene.dataset.sky=sky;
    host.querySelectorAll<HTMLButtonElement>('button[data-sky],button[data-story]').forEach(b=>
      b.setAttribute('aria-pressed',String((b.dataset.sky||b.dataset.story)===selected)));
  }
  function weather(mode:Sky){
    sky=mode;
    reset(sky);
    const signal=active.signal;
    note.textContent=hints[sky];
    const sun=sky==='sun',rain=sky==='rain';
    scene.innerHTML='<button type="button" class="tend" aria-label="'+hints[sky]+' Use left and right arrows or Enter.">'+
      (sun?'<span class="beam">'+art('sun')+'</span>':rain?'<span class="shower"></span>':art('lantern'))+
      '<span class="cg-spot">'+kitten+'</span>'+
      '<span class="cg-friend">'+mouse+(sky==='night'?art('candle'):'')+'</span>'+
      (rain?art('umbrella'):'')+'</button>';
    const board=find<HTMLButtonElement>('.tend');
    const friend=find('.cg-friend');
    const cat=find('.cg-spot');
    const mousePuppet=find('.mumo');
    mouseLook(board);
    if(!sun){
      for(let i=0;i<(rain?46:13);i++){
        const dot=document.createElement('i');
        dot.className=rain?'cg-drop':'cg-fly';
        dot.style.left=(Math.random()*100)+'%';
        dot.style.top=(rain?-10:4+Math.random()*75)+'%';
        dot.style.animationDelay=(-Math.random()*5)+'s';
        dot.style.animationDuration=(rain?.55+Math.random()*.65:1.9+Math.random()*3)+'s';
        (rain?find('.shower'):board).append(dot);
      }
    }
    let position=sun?62:rain?50:26,goal=position,actual=sun?37:position,frame=0,nap=0,last=0;
    let mouseX=88;
    let reply=0, peekTimer=0;
    // In the sun, Mumo decides whether to share the warmth or keep a safe
    // distance. If a beam runs right over the mouse, jump clear of Neko.
    const temperament=friends();
    function scurry(x:number){
      const gap=x-mouseX;
      if(Math.abs(gap)<.4)return;
      const heading=Math.sign(gap);
      mouseX=x;
      friend.style.setProperty('--direction',String(heading));
      friend.style.left=x+'%';
      mousePuppet.classList.add('running');
    }
    function glance(){
      friend.style.setProperty('--direction',actual>mouseX?'1':'-1');
      mousePuppet.classList.remove('running');
      if(still.matches)return;
      mousePuppet.querySelector('.mm-near')!.animate([{rotate:'0deg'},{rotate:'-19deg'},{rotate:'6deg'},{rotate:'0deg'}],{duration:470});
    }
    const limit=(x:number)=>Math.max(sun?18:rain?27:12,Math.min(sun?82:rain?73:88,x));
    function settle(){
      mousePuppet.classList.remove('running');
      if(!sun)return;
      glance();
      nap=window.setTimeout(()=>{
        cat.classList.add('asleep');
        if(still.matches||temperament.mumo==='cautious')return;
        const distance=temperament.mumo==='gentle'||temperament.mumo==='bold'?19:26;
        const side=actual>69?-1:actual<31?1:Math.sign(mouseX-actual);
        const mouseGoal=actual+distance*side;
        reply=window.setTimeout(()=>{
          scurry(mouseGoal);peekTimer=window.setTimeout(glance,580);
        },440+Math.random()*570);
      },temperament.neko==='sleepy'?550:860);
    }
    function follow(time:number){
      const delta=goal-actual;
      const stride=Math.min(45,time-last)*.067;
      last=time;
      const arrived=still.matches||Math.abs(delta)<Math.max(.2,stride);
      actual=arrived?goal:actual+Math.sign(delta)*stride;
      const actor=sun?cat:friend;
      if(!sun)friend.style.bottom=(8-7*Math.exp(-(((actual-51)/20)**2)))+'%';
      cat.style.setProperty('--x',Math.max(-32,Math.min(32,(sun?delta:actual-55)*2))+'%');
      cat.classList.toggle('ambling',sun&&!arrived);
      actor.style.left=actual+'%';
      if(Math.abs(delta)>.1){actor.style.setProperty('--direction',delta<0?'-1':'1');actor.classList.toggle('west',delta<0)}
      if(sun && !still.matches && Math.abs(actual-mouseX)<18 && Math.abs(goal-mouseX)<24){
        const to=mouseX>50?10:90;
        scurry(to);
        friend.animate([{translate:'0 0'},{translate:'0 7%'},{translate:'0 -23cqw',offset:.49},{translate:'0 0'}],
          {duration:560,easing:'ease-in-out'});
      }
      if(!arrived){
        if(sun){
          const step=time*.019;
          cat.style.transform='translateY('+(-Math.abs(Math.sin(step))*9)+'%) rotate('+(7*Math.sin(step))+'deg)';
        } else mousePuppet.classList.add('running');
        frame=requestAnimationFrame(follow);
      } else {
        frame=0;
        cat.style.transform='';
        settle();
      }
    }
    function lead(x:number,y=78){
      if(!Number.isFinite(x)||signal.aborted)return;
      // Leave enough room for the candle when the mouse passes a sleeping nose.
      goal=limit(x);
      position=goal;
      board.style.setProperty('--point',goal+'%');
      if(rain){
        cat.style.setProperty('--x',Math.max(-32,Math.min(32,(x-goal+5)*2))+'%');
        const ring=document.createElement('i');ring.className='cg-ring';
        ring.style.left=x+'%';ring.style.top=Math.min(96,Math.max(72,y))+'%';board.append(ring);
        if(still.matches){ring.remove(); board.style.setProperty('--shelter',goal+'%'); return}
        ring.animate([{scale:'.05',opacity:1},{scale:'1.6',opacity:0}],{duration:730,easing:'ease-out'}).onfinish=()=>ring.remove();
        board.style.setProperty('--shelter',goal+'%');
        [friend,cat,find('.cg-umbrella')].forEach((el,i)=>{
          el.getAnimations().filter(a=>a.id==='jump').forEach(a=>a.cancel());
          el.animate([{translate:'0 0'},{translate:'0 3%',offset:.22},{translate:'0 -6cqw',offset:.57},
            {translate:'0 0',offset:.91},{translate:'0 0'}],{id:'jump',duration:510,delay:i*48,easing:'ease-in-out'});
        });
        return;
      }
      clearTimeout(nap);clearTimeout(reply);
      if(sun)clearTimeout(peekTimer);
      cat.classList.remove('asleep');
      if(!sun){
        const cluster=board.querySelectorAll<HTMLElement>('.cg-fly');
        cluster.forEach((el,i)=>{
          el.style.left=limit(x+Math.sin(i*2.3)*15)+'%';
          el.style.top=Math.min(68,Math.max(10,y+14*Math.cos(i)))+'%';
        });
      }
      if(!frame){last=performance.now();frame=requestAnimationFrame(follow)}
    }
    if(sun)lead(goal);
    // Fireflies settle on Neko’s whiskers, occasionally waking the sleeper.
    let stirring=0;
    function dream(){
      if(!still.matches&&!document.hidden&&!frame){
        cat.classList.add('stirring');
        mousePuppet.classList.add('joy');
        peekTimer=window.setTimeout(()=>{
          cat.classList.remove('stirring');mousePuppet.classList.remove('joy');
        },1100);
      }
      if(!still.matches)stirring=window.setTimeout(dream,6800+Math.random()*6300);
    }
    if(sky==='night'&&!still.matches)stirring=window.setTimeout(dream,3500+Math.random()*2000);
    let finger=-1;
    const point=(e:PointerEvent)=>{
      const box=board.getBoundingClientRect();
      lead(100*(e.clientX-box.left)/box.width,100*(e.clientY-box.top)/box.height);
    };
    board.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      if(sun){finger=e.pointerId;board.setPointerCapture(finger)}
      point(e);
    };
    board.onpointermove=e=>{if(finger===e.pointerId)point(e)};
    board.onlostpointercapture=()=>{finger=-1};
    board.onclick=e=>{
      if(!e.detail)lead(position>50?25:75,42);
      bond(sun?'rest':rain?'play':'greet');
    };
    board.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();lead(position+(e.key==='ArrowRight'?10:-10),46);
    };
    signal.addEventListener('abort',()=>{
      cancelAnimationFrame(frame);
      for(const timer of [nap,reply,peekTimer,stirring])clearTimeout(timer);
    });
  }
  async function story(id:ShortId){
    reset(id);
    const {signal}=active;
    note.textContent=stories[id];
    sawStory(id);
    const theater=document.createElement('div');theater.className='garden-film';
    scene.append(theater);
    host.closest('dialog')!.scrollTop=0;
    await playShort(theater,id,signal);
    if(!signal.aborted)weather(sky);
  }
  host.querySelectorAll<HTMLButtonElement>('button[data-sky]').forEach(b=>b.onclick=()=>weather(b.dataset.sky as Sky));
  host.querySelectorAll<HTMLButtonElement>('button[data-story]').forEach(b=>b.onclick=()=>void story(b.dataset.story as ShortId));
  still.addEventListener('change',()=>weather(sky),{signal:visit.signal});
  weather(sky);
  return ()=>{active.abort();visit.abort();host.replaceChildren()};
}
