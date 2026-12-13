import { bounce, collected, earn, resetStickers, stickers, stickerPath, type Sticker } from './stickers';

const book = document.querySelector<HTMLDialogElement>('.sticker-book')!;
const find = <E extends HTMLElement = HTMLElement>(s:string) => book.querySelector<E>(s)!;
const notice = document.querySelector<HTMLButtonElement>('.sticker-notice button')!;
const news = find('.book-news');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const tabs = book.querySelectorAll<HTMLButtonElement>('[data-sheet]');
const launcher = document.querySelector<HTMLButtonElement>('.book-launch')!;
let timer = 0;
let page = 'collection';

function update() {
  const count = stickers.filter(item=>collected(item.id)).length;
  document.documentElement.toggleAttribute('data-studio-crown',count===stickers.length);
  find('[data-book-progress]').textContent = count===stickers.length ? 'All six collected!' : count+' of '+stickers.length+' collected';
  find('.meter i').style.width = (100*count/stickers.length)+'%';
  document.querySelectorAll<HTMLElement>('[data-book-count]').forEach(badge=>{
    badge.textContent=String(count);
    badge.hidden=!count;
  });
  document.querySelectorAll<HTMLElement>('[data-sticker]').forEach(el=>{
    const item = stickers.find(s=>s.id===el.dataset.sticker)!;
    const owned=collected(item.id);
    el.toggleAttribute('data-owned',owned);
    if(el.matches('.collectible')) {
      el.querySelector('span')!.textContent=owned?'Collected ✓':item.hint;
      el.setAttribute('aria-label',item.name+' · '+(owned?'Collected. Play again':item.hint));
    }
  });
  find('[data-reset-book]').hidden=!count;
  launcher.title='Neko’s sticker book · '+count+' of 6';
  if(book.open && page==='card') renderCard();
  return count;
}

function announce(event: Event) {
  const count = update();
  const item=stickers.find(s=>s.id===(event as CustomEvent).detail);
  if (!item) return;
  const text=item.name+' sticker collected!';
  if(book.open) {
    news.textContent=count===6 ? 'All six collected! Your crown is on the postcard.' : text;
    bounce(news);
    return;
  }
  if(document.querySelector('dialog[open]')) return;
  // Let the souvenir travel from the completed activity to the book.
  if(!motion.matches && typeof launcher.animate==='function' && document.visibilityState==='visible') {
    const anchor=document.activeElement?.getBoundingClientRect();
    const end=launcher.getBoundingClientRect();
    const x=anchor?.width && anchor.width<innerWidth ? anchor.left+anchor.width/2 : innerWidth*.5;
    const y=anchor?.height && anchor.height<innerHeight ? anchor.top+anchor.height/2 : innerHeight*.55;
    const dx=end.left+end.width/2-x, dy=end.top+end.height/2-y;
    const stamp=new Image();
    stamp.alt='';
    stamp.src=stickerPath(item.id);
    stamp.style.cssText='position:fixed;width:72px;pointer-events:none;z-index:10001;left:'+(x-36)+'px;top:'+(y-36)+'px';
    document.body.append(stamp);
    const flying=stamp.animate([
      {transform:'scale(.25) rotate(-22deg)',opacity:0},
      {transform:'translateY(-40px) rotate(8deg)',opacity:1,offset:.24},
      {transform:'translate('+dx*.45+'px,'+(dy*.62-45)+'px) rotate(-14deg)',opacity:1,offset:.65},
      {transform:'translate('+dx+'px,'+dy+'px) scale(.35)',opacity:0}
    ],{duration:780,easing:'ease-in-out'});
    flying.onfinish=flying.oncancel=()=>{stamp.remove();bounce(launcher)};
  }
  notice.querySelector('img')!.src=stickerPath(item.id);
  notice.querySelector('strong')!.textContent=text;
  notice.querySelector('small')!.textContent=count===6 ? 'See your crowned postcard →':count+' of 6 · Open book →';
  notice.hidden=false;
  clearTimeout(timer);
  timer=window.setTimeout(()=>{ if(!notice.matches(':focus')) notice.hidden=true; },3000);
}

function select(leaf:string) {
  page=leaf;
  news.textContent='';
  find('[data-confirm]').hidden=true;
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.sheet===leaf)));
  book.querySelectorAll<HTMLElement>('[data-leaf]').forEach(panel=>panel.hidden=panel.dataset.leaf!==leaf);
  book.scrollTop=0;
  if(leaf==='play') {
    if(document.documentElement.hasAttribute('data-studio-crown'))news.textContent='Six stickers! Neko wears your crown.';
    const disabled=motion.matches || !document.querySelector('[data-paw-toggle][aria-pressed="true"]');
    find('[data-call]').hidden=disabled;
    find('[data-call-tip]').textContent=disabled ? 'You can play here with page effects off.' :
      'Call Neko to the bottom of the page. Move close to play or press Esc to say goodbye.';
  }
  if(leaf==='card') renderCard();
}
function openBook(event:Event) {
  const source=event.currentTarget as HTMLButtonElement;
  (source===notice?launcher:source).focus({preventScroll:true});
  notice.hidden=true;
  window.dispatchEvent(new Event('neko-book-open'));
  update();
  select('collection');
  book.showModal();
}
document.querySelectorAll<HTMLButtonElement>('[data-open-book]').forEach(btn=>{
  if(btn!==notice) btn.hidden=false;
  btn.addEventListener('click',openBook);
});
notice.addEventListener('blur',()=>{notice.hidden=true});
find('.book-close').onclick=()=>book.close();
book.addEventListener('click',e=>{ if(e.target===book) book.close(); });
book.addEventListener('close',()=>{ stopToy(); window.dispatchEvent(new Event('neko-book-close')); });
tabs.forEach(tab=>tab.onclick=()=>{stopToy(); select(tab.dataset.sheet!)});
book.querySelectorAll<HTMLAnchorElement>('.collectible').forEach(link=>link.onclick=event=>{
  if(event.altKey||event.shiftKey||event.metaKey||event.ctrlKey) return;
  if(link.dataset.sticker==='neko') {
    event.preventDefault();select('play');find('.pat').focus({preventScroll:true});
  } else book.close();
});
find('[data-reset-book]').onclick=()=>{find('[data-confirm]').hidden=false;find('[data-keep]').focus()};
find('[data-keep]').onclick=()=>{find('[data-confirm]').hidden=true;find('[data-reset-book]').focus()};
find('[data-clear]').onclick=()=>{resetStickers();select('collection');tabs[0].focus();news.textContent='Sticker book cleared.'};
try { localStorage.getItem('nekocode.stickers.v1.neko'); }
catch { find('[data-storage]').textContent='Available while this page stays open'; }
window.addEventListener('neko-sticker',announce);
window.addEventListener('storage',update);
window.addEventListener('pageshow',update);
window.addEventListener('pagehide',()=>{notice.hidden=true;book.close();stopToy()});
update();

// The ball keeps its landing point through a resize. Aim the eyes at its actual
// center and bring the nearer paw up just before contact.
const mat=find('.playmat');
const cat=find('.play-cat');
const yarn=find<HTMLButtonElement>('.yarn');
const toss=find<HTMLButtonElement>('[data-toss]');
const caption=find('.play-caption');
const light=find<HTMLButtonElement>('[data-light]');
function toggleGarden(){
  const night=mat.classList.toggle('night');
  light.setAttribute('aria-pressed',String(night));
  light.textContent=night?'Day':'Night';
  caption.textContent=night?'Fireflies in the mango tree!':'Good morning, Neko!';
}
light.onclick=toggleGarden;
let patTimer=0, frame=0, throws=0, left=true;
function look(x:number,y:number){
  const face=cat.getBoundingClientRect();
  const dx=x-face.left-face.width/2,dy=y-face.top-face.height*.55;
  const k=30/Math.max(28,Math.hypot(dx,dy));
  cat.style.setProperty('--x',dx*k+'%');
  cat.style.setProperty('--y',dy*k+'%');
}
mat.addEventListener('pointermove',e=>{if(!frame&&!motion.matches)look(e.clientX,e.clientY)});
mat.addEventListener('pointerleave',()=>{if(!frame)cat.removeAttribute('style')});
function pat(){
  clearTimeout(patTimer);
  cat.classList.add('loved');
  bounce(find('.reward-heart'));
  patTimer=window.setTimeout(()=>cat.classList.remove('loved'),1100);
  window.dispatchEvent(new Event('neko-purr'));
  caption.textContent='Purrr… right between the ears!';
  earn('neko');
}
find('.pat').onclick=pat;
find('[data-pat]').onclick=pat;
find('[data-call]').onclick=()=>{
  book.close();
  window.dispatchEvent(new Event('neko-call'));
};
function stopToy(){
  cancelAnimationFrame(frame);frame=0;
  yarn.style.transform='';
  yarn.style.left=left?'3%':'auto';
  yarn.style.right=left?'auto':'3%';
  cat.removeAttribute('style');
  cat.classList.remove('loved');
  mat.querySelectorAll('.catch-paw').forEach(p=>p.getAnimations().forEach(a=>a.cancel()));
}
function launch(){
  if(frame) return;
  throws++;
  const direction=left?1:-1;
  const width=mat.clientWidth, diameter=yarn.offsetWidth;
  const distance=width*.94-diameter;
  const start=performance.now();
  let swat=false;
  function finish(){
    left=!left;
    stopToy();
    if(throws%3===0) toggleGarden();
    else caption.textContent='Neko bats it back! Tosses · '+throws;
  }
  if(motion.matches) return finish();
  function fly(now:number){
    const time=Math.min(1,(now-start)/1150);
    if(time>=1) return finish();
    // First bounce meets a raised paw, then two progressively smaller arcs.
    const segment=time<.46?[0,.46,.47]:time<.83?[.46,.83,.28]:[.83,1,.075];
    const t=(time-segment[0])/(segment[1]-segment[0]);
    const height=4*t*(1-t)*segment[2]*mat.clientHeight + Math.max(0,1-Math.abs(time-.46)/.32)*diameter*.75;
    const x=distance*direction*time;
    yarn.style.transform='translate('+x+'px,'+(-height)+'px) rotate('+(direction*time*540)+'deg)';
    const pos=yarn.getBoundingClientRect();
    look(pos.left+diameter/2,pos.top+diameter/2);
    if(time>=.30&&!swat) {
      swat=true;
      const hand=find(left?'.catch-paw:not(.right)':'.catch-paw.right');
      hand.animate([{transform:'none'},{transform:'translate(87%,-90%) rotate(-16deg)',offset:.45},{transform:'none'}],
        {duration:405,easing:'ease-in-out'});
    }
    frame=requestAnimationFrame(fly);
  }
  frame=requestAnimationFrame(fly);
}
toss.onclick=launch; yarn.onclick=launch;
motion.addEventListener('change',stopToy);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopToy()});

// Render the keepsake only when the visitor opens this page of the book.
let cardModule: typeof import('./postcard') | undefined;
async function renderCard(){
  try {
    cardModule ??= await import('./postcard');
    await cardModule.draw(stickers.filter(s=>collected(s.id)).map(s=>s.id) as Sticker[]);
  } catch {
    find('[data-card-note]').textContent='The postcard tools are offline. Reopen this page to try again.';
  }
}
