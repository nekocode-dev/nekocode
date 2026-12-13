// Occasional edge invitations only. Reserve the central page for normal navigation.
export function visitors(){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const paw=document.querySelector('[data-paw-toggle]')!;
  let misses=0, last=0, timer=0, cooldown=0;
  const ribbon=document.createElement('button');
  const guest=document.createElement('button');
  for(const node of [ribbon,guest]){
    node.type='button';node.hidden=true;node.dataset.noPaws='';node.dataset.visitor='';
    document.body.append(node);
  }
  ribbon.dataset.adventure='spot';ribbon.className='read-ribbon';
  guest.className='side-guest';
  guest.onclick=()=>{
    if(guest.dataset.adventure||!ok())return;
    const west=guest.classList.contains('west');
    clear();
    window.dispatchEvent(new CustomEvent('neko-paper',{detail:west}));
  };
  const key='nekocode.arcade.spot.'+location.pathname;
  function reading(){
    let saved=false;
    try{saved=!!localStorage.getItem(key)}catch{/* book memory is still available */}
    const editing=document.activeElement?.closest('form,input,textarea,select,[contenteditable]');
    ribbon.hidden=!!editing||!guest.hidden||!!document.querySelector('dialog[open]')||
      (saved?innerWidth<355:innerWidth<1180||scrollY<innerHeight*.65||paw.getAttribute('aria-pressed')!=='true');
    if(!ribbon.hidden){
      const title=saved?'Back to my spot':'Save my spot';
      if(ribbon.title!==title){
        ribbon.title=title;ribbon.setAttribute('aria-label',title);
        ribbon.innerHTML='<img alt="" src="/assets/arcade/'+(saved?'mouse':'ribbon')+'.webp"><span>'+title+'</span>';
      }
    }
  }
  function clear(){
    clearTimeout(timer);guest.hidden=true;guest.replaceChildren();misses=0;reading();
  }
  function ok(){
    return !motion.matches&&!document.hidden&&paw.getAttribute('aria-pressed')==='true'&&
      !document.querySelector('dialog[open],[aria-modal=true]:not([hidden])')&&
      !document.activeElement?.closest('form,textarea,input,select,[contenteditable]');
  }
  function invite(shell:boolean,right:boolean){
    if(!ok() || performance.now()<cooldown || !guest.hidden || document.querySelector('.paper-dash'))return;
    if(shell)guest.dataset.adventure='shell';
    else delete guest.dataset.adventure;
    guest.classList.toggle('west',!right);
    guest.innerHTML='<img alt="" src="/assets/arcade/'+(shell?'shell':'mouse')+'.webp"><span>'+(shell?'Return the shell':'Catch Mumo')+'</span>';
    guest.hidden=false;reading();cooldown=performance.now()+18000;
    timer=window.setTimeout(()=>{if(!guest.matches(':focus, :hover'))clear()},6200);
  }
  window.addEventListener('neko-miss',e=>{
    const now=performance.now();misses=now-last<14000?misses+1:1;last=now;
    if(misses>=2){invite(false,(e as CustomEvent<number>).detail<innerWidth/2);misses=0}
  });
  window.addEventListener('neko-shell',()=>invite(true,true));
  window.addEventListener('neko-ribbon',reading);
  window.addEventListener('neko-book-open',clear);
  window.addEventListener('neko-book-close',reading);
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',reading);
  window.addEventListener('resize',reading);
  window.addEventListener('storage',reading);
  window.addEventListener('scroll',reading,{passive:true});
  document.addEventListener('visibilitychange',clear);
  document.addEventListener('focusin',()=>{if(!ok())clear();else reading()});
  document.addEventListener('focusout',()=>requestAnimationFrame(reading));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
  guest.onblur=()=>{if(!guest.matches(':hover'))clear()};
  guest.onpointerleave=()=>{if(!guest.matches(':focus') && performance.now()>cooldown-11800)clear()};
  new MutationObserver(clear).observe(paw,{attributes:true,attributeFilter:['aria-pressed']});
  motion.addEventListener('change',clear);
  reading();
}
