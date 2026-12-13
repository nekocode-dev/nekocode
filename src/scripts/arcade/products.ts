import {Stage, cat, chick, mouse, picture, img, smooth, arc, reduced} from './stage';

export function dip(s:Stage){
  s.board.innerHTML=cat+'<div class="dipping">'+img('cup')+'<i></i><b></b></div>'+img('bottle')+
    '<div class="pour"></div>'+picture('/assets/projects/sarsa/paninda/fishball.webp','snack-ball')+img('sauce')+'<span class="arc-label"></span>';
  const level=s.find('.dipping i'),pour=s.find('.pour'),fish=s.find('.snack-ball');
  const label=s.find('.arc-label');
  let amount=0, target=60, attempt=0, running=false, done=false, spicy=false, busy=false;
  function draw(value:number){
    amount=Math.min(100,Math.round(value));
    level.style.height=(amount*.56)+'%';
    label.textContent=amount+'% / '+target+'%';
    pour.style.height='calc(91% - '+(21+amount*.14)+'cqw)';
  }
  function reset(){
    s.mood();amount=0;done=false;attempt++;
    s.board.classList.remove('spilled','served','pouring');
    fish.style.cssText='';
    target=spicy?40:60;draw(0);
    s.find('.dipping b').style.bottom=(8+target*.56)+'%';
    action.textContent=reduced.matches?'Add 10%':'Pour';
    type.disabled=step.disabled=false;
    step.textContent=reduced.matches?'Serve':'Add 10%';
    s.say((spicy?'Spicy':'Sweet')+' sauce · Stop at '+target+'% for Neko.');
    s.gaze(1,.5);
  }
  async function score(){
    attempt++;running=false;done=true;busy=true;
    s.board.classList.remove('pouring');action.disabled=step.disabled=true;
    const diff=amount-target;
    if(diff < -7){
      s.mood('puzzled');s.say('A little more! The fishball is still dry.');
    }else{
      await s.frame(580,t=>{
        fish.style.left=30+29*smooth(t)+'%';fish.style.bottom=17+14*t+30*arc(t)+'%';
        fish.style.rotate=340*t+'deg';
      });
      if(diff>7){
        s.board.classList.add('spilled');s.mood('puzzled');
        s.say('Oops! Neko got a dab of sauce on the nose.');
      }else{
        s.board.classList.add('served');s.win('dip');s.say('Sakto! Just enough for a perfect dip.');
        await s.frame(465,t=>{fish.style.left=59-30*smooth(t)+'%';fish.style.bottom=31+10*arc(t)+'%'});
      }
    }
    busy=false;action.disabled=type.disabled=false;action.textContent='Try again';
  }
  const action=s.button('Pour',async()=>{
    if(busy)return;
    if(done){reset();return}
    if(running)return score();
    if(reduced.matches){draw(amount+10);if(amount===100)score();return}
    if(amount){score();return}
    const id=++attempt;running=true;step.disabled=type.disabled=true;
    s.board.classList.add('pouring');action.textContent='Stop';s.say('Tap Stop at the dotted line.');
    await s.frame(3100,t=>{if(id===attempt)draw(t*100)});
    if(id===attempt)score();
  });
  const step=s.button('Add 10%',()=>{
    if(reduced.matches)return score();
    type.disabled=true;draw(amount+10);action.textContent='Serve';if(amount===100)score();
  });
  const type=s.button('Try spicy',()=>{
    spicy=!spicy;s.board.classList.toggle('spicy',spicy);type.textContent=spicy?'Try sweet':'Try spicy';reset();
  });
  s.help('Use 10% steps for a slower pour. Your practice order stays as you left it.');
  reset();
}

export function shell(s:Stage){
  s.board.innerHTML=cat+'<div class="runner">'+picture(chick,'bird')+img('shell','hat')+'</div>'+img('shell')+
    '<div class="rail"><span></span><i></i></div>';
  const runner=s.find('.runner'),cap=s.find('img.shell'),paw=s.find('.mitt.two'),slider=s.find('.rail i');
  let power=0, active=false, round=0, done=false;
  const pos=document.querySelector('[data-neko-playmate]')?.getBoundingClientRect();
  const origin=pos?.width?Math.max(26,Math.min(82,100*(pos.left+pos.width/2)/innerWidth)):80;
  const perch=origin<59?66:79;
  const at=()=>45+power*.42;
  const reset=()=>{
    round++;done=false;power=0;s.mood();s.board.classList.remove('capped','oops');
    cap.style.cssText='';runner.style.left=origin+'%';slider.style.left='0';
    main.textContent=reduced.matches?'Roll shell':'Start roll';assist.disabled=false;
    s.say('Bring the chick its missing shell. Aim for the green patch.');
    s.gaze(1,.3);
  };
  async function launch(){
    round++;active=false;done=true;
    main.disabled=assist.disabled=true;
    const good=Math.abs(at()-perch)<=6,land=good?perch:at();
    const start=parseFloat(runner.style.left);
    await s.frame(930,t=>{
      const p=smooth(t);
      paw.style.rotate=(-38*arc(Math.min(1,t*3)))+'deg';
      runner.style.left=start+(perch-start)*p+'%';
      runner.style.translate='-50% '+(-Math.abs(Math.sin(t*4*Math.PI))*13)+'%';
      runner.style.scale=perch<start?'-1 1':'1 1';
      cap.style.left=26+(land-26)*p+'%';
      cap.style.bottom='calc(21% + '+(10.3*t+20*arc(t))+'cqw)';
      cap.style.rotate=(720*p)+'deg';
    });
    if(good){
      s.board.classList.add('capped');s.win('shell');s.say('A perfect fit! The chick has a new helmet.');
    }else{
      await s.frame(670,t=>{
        cap.style.left=land+(13-land)*t+'%';
        cap.style.bottom='calc(21% + '+(10.3+14*t+10*arc(t))+'cqw)';
        cap.style.rotate=-390*t+'deg';
      });
      s.mood('puzzled');s.say('It landed on Neko’s ear! Try a '+(land<perch?'stronger':'softer')+' roll.');
    }
    main.disabled=false;main.textContent='Play again';
  }
  const main=s.button('Start roll',async()=>{
    if(done)return reset();
    if(active||reduced.matches){if(reduced.matches)power=(perch-45)/.42;return launch()}
    active=true;main.textContent='Release';assist.disabled=true;
    s.say('Release when the marker reaches green.');
    const id=round;
    await s.frame(2950,t=>{
      if(id!==round)return;
      power=100*t;slider.style.left=power+'%';
      runner.style.left=origin+(perch-origin)*smooth(Math.min(1,t*2.6))+'%';
      runner.style.scale=origin>perch?'-1 1':'1 1';
    });
    if(id===round)launch();
  });
  const assist=s.button('Guide the roll',()=>{power=(perch-45)/.42;slider.style.left=power+'%';launch()});
  s.find('.rail span').style.left=((perch-45)/.42)+'%';
  s.find('.mitt.two').onclick=()=>main.click();
  assist.hidden=reduced.matches;
  reset();
  s.help('Tap Neko’s paw or use the button. A guided roll always lands on target.');
}

const deck=[['Pusa','Cat'],['Kape','Coffee'],['Manok','Chicken'],['Araw','Sun or day'],['Tinapay','Bread'],['Tubig','Water']];
export function quiz(s:Stage){
  s.board.innerHTML=cat+mouse+'<div class="flash-word"></div><div class="answers"></div>';
  const question=s.find('.flash-word'),mumo=s.find('.mumo');
  const choices=[0,1].map(i=>s.button('',()=>select(i),s.find('.answers')));
  let round=0,score=0,right=0,tip=0,settled=false;
  const firstWrong=Math.floor(Math.random()*4);
  const trust=s.button('Trust Neko',()=>select(tip));
  const next=s.button('Next word',()=>{if(++round===4)score=round=0;deal()});
  function select(i:number){
    if(settled||trust.disabled)return;
    settled=true;trust.hidden=true;next.hidden=false;
    choices.forEach((b,index)=>{b.disabled=true;b.classList.toggle('right-answer',index===right)});
    if(i===right){score++;s.win('quiz')}else s.mood('puzzled');
    question.textContent=deck[round][0]+' · '+deck[round][1];
    s.say((i===right?'Tama! ':'Oops! ')+(tip===right?'Neko knew it. ':'Neko mixed it up. ')+score+' / '+(round+1)+' correct');
    next.textContent=round===3?'Play again':'Next word';
    mumo.className='mumo joy';
  }
  async function deal(){
    s.mood();settled=false;next.hidden=true;trust.hidden=false;trust.disabled=true;
    question.textContent=deck[round][0];s.say('Watch Mumo switch the answers…');
    right=Math.random()<.5?0:1;
    const pair=[deck[round][1],deck[(round+1+Math.floor(Math.random()*5))%deck.length][1]];
    if(!right)pair.reverse();
    choices.forEach((b,i)=>{b.disabled=true;b.className='';b.textContent=pair[i]});
    mumo.className='mumo running';
    await s.frame(880,t=>{
      const d=smooth(t)*106;
      choices.forEach((b,i)=>{b.style.transform='translate('+(i?-d:d)+'%,'+(i?16:-52)*arc(t)+'%)'});
      mumo.style.translate=(-150*arc(t))+'% 0';
    });
    mumo.className='mumo';
    tip=round===firstWrong?1-right:right;
    choices.forEach((b,i)=>{
      b.textContent=pair[1-i];b.style.transform='';b.disabled=false;
      if(i===tip){b.classList.add('tip');b.setAttribute('aria-label',b.textContent+' · Neko’s pick')}
      else b.removeAttribute('aria-label');
    });
    trust.disabled=false;s.gaze(tip?1:-.4,.8);
    s.say('Neko picks “'+choices[tip].textContent+'”. Do you agree?');
  }
  s.help('Choose an answer or trust the paw. This score is separate from your practice deck.');
  deal();
}
