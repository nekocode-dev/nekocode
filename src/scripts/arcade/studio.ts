import { Stage, memory, remember, reduced, cat, mouse, picture, img, neko, chick } from './stage';

export function stars(s:Stage){
  const figures=[
    ['Neko',neko('peek'),[[36,30],[61,49],[84,29]]],
    ['Chick',chick,[[36,42],[62,19],[83,55]]],
    ['Mumo','/assets/arcade/mouse.webp',[[37,54],[52,22],[83,48]]]
  ] as const;
  s.board.innerHTML=cat+img('fly')+'<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline/></svg><div class="lights"></div><img alt="" class="portrait" hidden>';
  const line=s.board.querySelector('polyline')!;
  const result=s.find<HTMLImageElement>('.portrait'),fly=s.find('.fly');
  const lights=figures[0][2].map((_,i)=>{
    const b=s.button('',()=>light(i),s.find('.lights'));b.setAttribute('aria-label','Light '+(i+1));
    b.innerHTML=picture(neko('spark'),'glow')+'<strong>'+(i+1)+'</strong>';
    return b;
  });
  let index=0,count=0,drag:number|undefined;
  const next=s.button('Next light',()=>light(count));
  const change=s.button('Next portrait',()=>{index=(index+1)%figures.length;reset()});
  function reset(){
    count=0;s.mood();s.gaze(.4,-.8);
    const [name,,coords]=figures[index];
    result.hidden=true;result.src=figures[index][1];s.board.classList.remove('lit');
    next.disabled=false;next.textContent='Next light';change.textContent='Next portrait';
    line.setAttribute('points','');
    fly.style.left='18%';fly.style.top='calc(82% - 11cqw)';
    lights.forEach((b,i)=>{
      b.disabled=false;b.className='';b.style.left=coords[i][0]+'%';b.style.top=coords[i][1]+'%';
    });
    s.say('Trace lights 1 to 3 to find '+name+'.');
    s.help('Tap in order, drag across the lights or use Next light. Night stamps · '+figures.filter(([n])=>memory('star.'+n)).length+' / 3');
  }
  async function light(i:number){
    if(i!==count||i>=3)return;
    const [name,,coords]=figures[index],point=coords[i];count++;
    lights[i].disabled=true;lights[i].className='twinkle';
    fly.style.left=point[0]+'%';fly.style.top=point[1]+'%';s.gaze(point[0]/90,-.85);
    line.setAttribute('points',coords.slice(0,count).map(p=>p.join(',')).join(' '));
    if(count<3){s.say('Now light '+(count+1)+'…');return}
    next.disabled=change.disabled=true;
    remember('star.'+name);s.win('stars');
    s.say(name+' in the stars! Night stamp collected.');
    s.help('Night stamps · '+figures.filter(([n])=>memory('star.'+n)).map(([n])=>n).join(' · '));
    await s.frame(320);
    s.board.classList.add('lit');result.hidden=false;fly.style.left='78%';fly.style.top='22%';
    change.disabled=false;
  }
  function sample(e:PointerEvent){
    const rect=lights[count]?.getBoundingClientRect();if(!rect)return;
    if(Math.hypot(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)<rect.width*.68)light(count);
  }
  s.board.onpointerdown=e=>{if(e.isPrimary){drag=e.pointerId;s.board.setPointerCapture(drag);sample(e)}};
  s.board.onpointermove=e=>{if(e.pointerId===drag)sample(e)};
  s.board.onlostpointercapture=()=>{drag=undefined};
  reset();
}

export function cafe(s:Stage){
  const sounds=['Mug','Spoon','Glass','Paw'];
  s.board.innerHTML=cat+mouse+img('spoon','baton')+'<div class="track"></div><div class="instruments"></div>';
  let pattern=[3,3],beat=0,session=0,playing=false;
  let context:AudioContext|undefined;
  const soundSwitch=document.querySelector<HTMLButtonElement>('[data-neko-sound]')!;
  const allowed=()=>soundSwitch.getAttribute('aria-pressed')==='true';
  let audible=allowed();
  function sound(id:number){
    if(!audible||!allowed()||document.hidden||!context||context.state!=='running')return;
    const t=context.currentTime;
    const f=[395,1046,790,175][id];
    for(const partial of [1,2.06,3.1]){
      const osc=context.createOscillator(),gain=context.createGain();
      osc.frequency.setValueAtTime(f*partial,t);
      const end=t+[.24,.115,.4,.115][id];
      if(id===3)osc.frequency.exponentialRampToValueAtTime(52*partial,end);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(.098/(partial*partial),t+.006);
      gain.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(end+.02);
    }
  }
  async function unlock(){
    if(!audible||!allowed()||!window.AudioContext)return;
    try{context??=new AudioContext();if(context.state!=='running')await context.resume()}catch{audible=false}
  }
  const pads=sounds.map((name,i)=>{
    const b=s.button('',async()=>{
      if(playing)pause();
      const n=pattern.length<4?pattern.length:beat%4;pattern[n]=i;beat=(n+1)%4;
      render(n);s.say(pattern.length===4?'Four beats! Play your loop or change a note.':'Add '+(4-pattern.length)+' more beats.');
      if(pattern.length===4)s.win('cafe');
      await unlock();if(!s.signal.aborted)strike(i);
    },s.find('.instruments'));
    b.innerHTML=(i===3?picture(neko('grip-left'),'knock'):img(name.toLowerCase()))+'<strong>'+name+'</strong>';return b;
  });
  const slots=sounds.map(()=>s.button('',()=>{},s.find('.track')));
  function render(active=-1){
    slots.forEach((b,i)=>{
      const id=pattern[i];
      b.textContent=id===undefined?'+':sounds[id];
      b.disabled=playing||id===undefined;
      b.setAttribute('aria-label','Beat '+(i+1)+' · '+b.textContent);
      b.classList.toggle('sounding',active===i);
      b.onclick=()=>{pattern[i]=(id+1)%4;render(i);unlock().then(()=>{if(!s.signal.aborted)strike(pattern[i])})};
    });
    play.disabled=!pattern.length;
  }
  function strike(i:number){
    sound(i);s.gaze(i/2-.8,.8);
    if(reduced.matches)return;
    const pulse={duration:320,easing:'ease-out'};
    if(i===0){
      const steam=document.createElement('i');
      steam.className='steam-beat';
      pads[0].append(steam);
      steam.animate([
        {translate:'0 0',opacity:0,scale:.6},
        {translate:'16% -60%',opacity:1,scale:1,offset:.42},
        {translate:'-12% -125%',opacity:0,scale:1.3}
      ],{duration:620,easing:'ease-out'}).onfinish=()=>steam.remove();
    }
    pads[i].animate([{translate:'0 0'},{translate:'0 -17%'},{translate:'0 0'}],pulse);
    s.find('.baton').animate([{rotate:'-8deg'},{rotate:'47deg'},{rotate:'-8deg'}],pulse);
    s.find('.mitt.two').animate([{translate:'0 0'},{translate:'0 -38%'},{translate:'0 0'}],pulse);
  }
  function pause(){
    session++;playing=false;play.textContent='Play loop';render();s.say('Paused. Tap a beat to change it.');
  }
  const play=s.button('Play loop',async()=>{
    if(playing){pause();return}
    const id=++session;playing=true;play.textContent='Pause';s.say('Mumo is conducting. Tap an instrument to edit.');
    await unlock();
    let current=0;
    while(id===session && !s.signal.aborted && !document.hidden){
      render(current);strike(pattern[current]);current=(current+1)%pattern.length;
      await s.frame(440);
    }
  });
  s.button('Clear',()=>{pause();beat=0;pattern=[];s.mood();render();s.say('Tap four instruments to make a loop.')});
  const mute=s.button(audible?'Mute':'Sound on',()=>{
    if(!allowed())soundSwitch.click();
    audible=!audible;mute.textContent=audible?'Mute':'Sound on';if(audible)unlock();
  });
  s.signal.addEventListener('abort',()=>{session++;context?.close()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()},{signal:s.signal});
  s.say('Neko tapped twice. Add two more beats.');s.help('Tap an instrument to add it. Tap a beat up top to change its sound.');
  render();
}

const savedKey=()=> 'spot.'+location.pathname;
export function bookmark(s:Stage){
  const heads=Array.from(document.querySelectorAll<HTMLElement>('main h1, main h2')).filter(h=>h.offsetWidth&&h.innerText.trim());
  const until=heads.findLastIndex(h=>h.getBoundingClientRect().top<innerHeight*.45);
  const valid=()=>heads[Number(memory(savedKey()))];
  s.board.innerHTML=cat+mouse+img('ribbon')+'<div class="chapter"></div>';
  const select=document.createElement('select');
  select.setAttribute('aria-label','Section to remember');
  heads.forEach((h,i)=>select.add(new Option(h.innerText.trim(),String(i))));
  select.value=String(Math.max(0,until));
  function title(){s.find('.chapter').textContent=select.selectedOptions[0]?.text||document.title}
  select.onchange=title;
  const save=s.button('Save spot',()=>{
    const persisted=remember(savedKey(),select.value);
    s.win('spot');s.board.classList.add('sleeping');s.find('.mumo').classList.add('joy');
    update();s.help(persisted?'Saved on this device. Come back to this page to return.':'Saved until you leave this page.');
  });
  if(heads.length)s.controls.prepend(select);else save.disabled=true;
  const back=s.button('Go to spot',()=>{
    const place=valid();s.el.closest('dialog')!.close();
    requestAnimationFrame(()=>{place?.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})})
  });
  const clear=s.button('Remove',()=>{remember(savedKey(),'');s.mood();s.board.classList.remove('sleeping');update()});
  function update(){
    const saved=memory(savedKey())&&valid();
    back.hidden=clear.hidden=!saved;
    s.say(saved?'Saved · '+saved.innerText.trim():heads.length?'Pick a section for Neko to remember.':'Choose a longer page with a heading to save a spot.');
    window.dispatchEvent(new Event('neko-ribbon'));
  }
  title();update();s.help('Your bookmark stays on this device. Neko waits for you to choose when to return.');
}
