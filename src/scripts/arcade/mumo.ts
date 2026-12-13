import { Stage, arc, smooth, img, mouse, cat, reduced } from './stage';

export function hunt(s:Stage){
  const area=s.board;
  area.innerHTML=cat+'<div class="bun-count">'+img('bun')+'<b>0 / 3</b></div><div class="pots"></div><div class="numbers"></div><div class="snack">'+mouse+img('bun')+'</div>';
  const pots=s.find('.pots'), numbers=s.find('.numbers');
  const actors=[0,1,2].map(()=>{
    const el=document.createElement('div');el.innerHTML=mouse+img('pot');pots.append(el);return el;
  });
  const target=actors[0];
  const picks=actors.map((_,i)=>{
    const b=s.button(String(i+1),()=>choose(i),numbers);
    b.setAttribute('aria-label','Pot '+(i+1));
    b.onpointerenter=b.onfocus=()=>{if(!b.disabled)s.gaze(i-1,-.6)};
    return b;
  });
  const play=s.button('Start playing',()=>run(guess));
  const help=s.button('Hint',async()=>{
    const n=++hint;
    target.classList.add('hint');
    s.say('A tiny ear behind pot '+(answer+1)+'!');
    await s.frame(1400);
    if(hint===n){target.classList.remove('hint');s.say(prompt)}
  });
  const still=s.button('Still mode',()=>{calm=!calm;still.setAttribute('aria-pressed',String(calm));if(guess)run(true)});
  let calm=reduced.matches,guess=false,score=0,start=1,answer=1,hint=0,prompt='';
  still.setAttribute('aria-pressed',String(calm));still.hidden=reduced.matches;
  const plan:number[][]=[];
  function place(el:HTMLElement,i:number){el.style.left=i*100/3+'%'}
  function setUp(){
    const slots=actors.slice();
    [slots[0],slots[start]]=[slots[start],slots[0]];
    slots.forEach((el,i)=>{el.className='planter';place(el,i)});
    target.classList.add('show');s.gaze(start-1,-.5);
    area.classList.remove('feast');
    picks.forEach(b=>b.disabled=true);
    help.hidden=true;
    s.find('.bun-count b').textContent=score+' / 3';
    s.mood();
    return slots;
  }
  async function run(replay:boolean){
    if(play.disabled)return;
    const keyboard=document.activeElement===play&&play.matches(':focus-visible');
    guess=false;hint++;
    if(!replay){
      if(score===3)score=0;
      start=answer=score?answer:1;plan.length=0;
      for(let i=0;i<=score;i++){
        let end=answer===1||i&&Math.random()<.3?(Math.random()<.5?0:2):answer;
        if(i===1 && plan[0][1]===end)end=2-end;
        plan.push([1,end]);answer=answer===end?1:answer===1?end:answer;
      }
    }
    const slots=setUp();
    play.disabled=still.disabled=true;play.textContent='Hiding…';
    s.say('Mumo picked pot '+(start+1)+'. Watch closely!');
    if(!calm)await s.frame(1150);
    target.classList.remove('show');
    if(!calm)await s.frame(395);
    s.gaze(0,-.5);
    for(const [a,b] of plan){
      const u=slots[a],v=slots[b];u.style.zIndex='1';v.style.zIndex='2';
      if(!calm)await s.frame(1000-95*score,t=>{
        const d=100*(b-a)*smooth(t);
        u.style.transform='translate('+d+'%,'+(-43*arc(t))+'%)';
        v.style.transform='translate('+-d+'%,'+(10*arc(t))+'%)';
      });
      [slots[a],slots[b]]=[v,u];
      u.style.cssText='left:'+b*100/3+'%';v.style.cssText='left:'+a*100/3+'%';
      if(!calm)await s.frame(130);
    }
    prompt=calm?'Start at '+(start+1)+'. Swap '+plan.map(([a,b])=>(a+1)+' and '+(b+1)).join(', then ')+'.':'Where is Mumo? Pick a pot.';
    guess=true;play.disabled=still.disabled=help.hidden=false;
    play.textContent=calm?'Read clue':'Replay';
    picks.forEach(b=>b.disabled=false);s.say(prompt);
    if(keyboard)picks[0].focus({preventScroll:true});
  }
  async function choose(i:number){
    if(!guess || picks[i].disabled)return;
    hint++;target.classList.remove('hint');
    s.gaze(i-1,-.4);
    if(i!==answer){
      picks[i].disabled=true;s.mood('puzzled');
      actors.find(a=>Math.round(parseFloat(a.style.left)*.03)===i)?.classList.add('empty');
      s.say('Just a sprout! Neko was fooled too. Try again.');return;
    }
    guess=false;help.hidden=true;play.disabled=true;
    picks.forEach(b=>b.disabled=true);score++;
    target.classList.add('got');s.find('.bun-count b').textContent=score+' / 3';
    play.textContent=score===3?'Play again':'Next round';
    if(score===3){
      s.win('hide');s.say('Three finds! Time to share the pandesal.');
      if(!calm)await s.frame(860);
      area.classList.add('feast');s.find('.snack .mumo').classList.add('joy');
    }else{s.mood('happy');s.say('You found Mumo! One more pandesal.')}
    play.disabled=false;
  }
  s.keys(k=>{if(/^[123]$/.test(k))choose(Number(k)-1)});
  setUp();s.say('Find Mumo three times to share the pandesal.');
  s.help('Tap a pot or use keys 1, 2 and 3. Still mode gives written clues.');
}

export function decoy(s:Stage){
  s.board.innerHTML=cat+mouse+img('arrow');
  const thief=s.find('.mumo'), paper=s.find('.arrow'),pal=s.find('.pal');
  let last=.58;
  const lure=(event:PointerEvent)=>{
    const r=s.board.getBoundingClientRect();
    if(play.disabled)return;
    last=Math.max(.33,Math.min(.78,(event.clientX-r.left)/r.width));
    paper.style.left=last*100+'%';s.gaze(last*2-1,.3);
  };
  const play=s.button('Tease Neko',async()=>{
    play.disabled=true;s.mood();thief.className='mumo running';pal.style.left='3%';
    const home=last*100;
    s.say('Wait… who took the cursor?');
    await s.frame(650,t=>{
      thief.style.left=80+(home-10-80)*smooth(t)+'%';
      thief.style.bottom=16+3*Math.abs(Math.sin(t*Math.PI*3))+'%';
    });
    thief.className='mumo';thief.style.scale='1 1';
    await s.frame(190);
    thief.className='mumo running';
    await s.frame(1360,t=>{
      const at=home+(83-home)*smooth(Math.min(1,t*1.8))-55*smooth(Math.max(0,(t-.64)/.36));
      thief.style.scale=t<.64?'1 1':'-1 1';thief.style.left=at-10+'%';
      thief.style.bottom=16+Math.abs(Math.sin(t*7*Math.PI))*4+36*arc(Math.max(0,(t-.64)/.36))+'%';
      pal.style.left=3+53*smooth(Math.max(0,(t-.26)/.74))+'%';
      paper.style.left=Math.max(at,home+(83-home)*smooth(Math.min(1,t*1.8)))-3+'%';
      paper.style.bottom=26+Math.abs(Math.sin(t*7*Math.PI))*3-10*t+'%';
      paper.style.rotate=35*t+'deg';s.gaze(t>.8?-1:1,.5);
    });
    thief.className='mumo joy';thief.style.scale='1 1';s.mood('puzzled');
    s.say('Fooled! Neko caught a paper arrow.');s.win('decoy');s.mood('puzzled');
    await s.frame(950);s.gaze(0,0);
    play.disabled=false;play.textContent='Trick Neko again';
  });
  s.board.onpointermove=lure;
  s.board.onpointerdown=e=>{lure(e);play.click()};
  s.button('Find Mumo',()=>s.open('hide'));
  if(!reduced.matches && document.querySelector('[data-paw-toggle][aria-pressed=true]')){
    s.button('Chase on page',()=>{
      s.el.closest('dialog')!.close();
      window.dispatchEvent(new CustomEvent('neko-paper',{detail:last<.5}));
    });
  }
  s.say('Tap the garden to leave a paper cursor for Mumo.');
  s.help('Dodge two paw swipes on the page to meet the little thief.');
}

export function tug(s:Stage){
  s.board.innerHTML=cat+mouse+'<div class="string"><i></i>'+img('bell')+'</div>'+img('tangle')+'<span class="sweet"></span><span class="balance"></span>';
  const bell=s.find('.bell'),marker=s.find('.balance'),mouseEl=s.find('.mumo'),paw=s.find('.mitt.two');
  let pos=-3,duo=false,busy=false,token=0;
  function sync(){
    marker.style.left=bell.style.left=(50+pos*4)+'%';
    s.gaze(pos/5,.25);
    bell.style.rotate=-pos*4+'deg';
    s.say(pos===0?'Right in the middle! Hold it…':Math.abs(pos)+' pulls to the '+(pos<0?'right. Mumo’s turn!':'left. Neko’s turn!'));
  }
  async function pull(direction:number){
    if(busy)return;
    const id=++token;
    pos=Math.max(-5,Math.min(5,pos+direction));sync();
    if(!reduced.matches){
      (direction===1?mouseEl:paw).animate([{translate:'0 0'},{translate:direction*18+'% -13%'},{translate:'0 0'}],{duration:290});
    }
    if(!pos){
      await s.frame(590);if(token!==id)return;
      busy=true;s.win('tug');s.board.classList.add('pile');s.say('Ding! Two friends, one big tangle.');
      mouseEl.classList.add('joy');left.hidden=right.hidden=true;
      mode.textContent='Play again';return;
    }
    if(!duo && pos<0){
      await s.frame(470);
      if(token===id)pull(1);
    }
  }
  const left=s.button('A · Neko',()=>pull(-1)),right=s.button('L · Mumo',()=>pull(1));
  const mode=s.button('Two players',()=>{
    if(!busy)duo=!duo;
    busy=false;token++;pos=duo?-3:3;left.hidden=right.hidden=false;
    s.board.classList.remove('pile');mouseEl.classList.remove('joy');s.mood();
    mode.textContent=duo?'Solo':'Two players';sync();
    s.help(duo?'One person taps each side. Keep the bell centered for one beat.':'Pull the bell into the center. Mumo helps if you pull too far.');
  });
  s.keys(key=>{if(key==='a')left.click();if(key==='l')right.click()});
  s.find('.pal').onclick=()=>left.click();mouseEl.onclick=()=>right.click();
  pos=3;sync();
  s.help('Pull the bell to the center for one beat. In solo play Mumo helps if you pull too far.');
}
