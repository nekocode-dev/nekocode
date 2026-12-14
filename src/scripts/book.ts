import { bond, friends } from './cozy/bond';
import { visitors } from './visitor';
import { setupYarn } from './yarn';
import { bounce, collected, crownGoal, earn, resetStickers, stickers, stickerPath, type Sticker } from './stickers';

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
  document.documentElement.toggleAttribute('data-studio-crown',count>=crownGoal);
  find('[data-book-progress]').textContent = count===stickers.length ? 'All '+stickers.length+' collected!' : count+' of '+stickers.length+' collected';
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
  launcher.title='Neko’s sticker book · '+count+' of '+stickers.length;
  if(book.open && page==='card') renderCard();
  return count;
}

function announce(event: Event) {
  const count = update();
  const item=stickers.find(s=>s.id===(event as CustomEvent).detail);
  if (!item) return;
  const text=item.name+' sticker collected!';
  if(book.open) {
    news.textContent=count===crownGoal ? 'You earned a crown for Neko! See it on your postcard.' : text;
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
  notice.querySelector('small')!.textContent=count>=crownGoal ? 'See your crowned postcard →':count+' of '+stickers.length+' · Open book →';
  notice.hidden=false;
  clearTimeout(timer);
  timer=window.setTimeout(()=>{ if(!notice.matches(':focus')) notice.hidden=true; },3000);
}

let closeAdventure: (()=>void) | undefined;
let visit=0;
function leaveArcade(){
  visit++;
  closeAdventure?.();
  closeAdventure=undefined;
}
async function enterArcade(game?:string){
  const host=find('[data-leaf="arcade"]');
  const id=visit;
  host.textContent='Opening the arcade…';
  try {
    const { openArcade }=await import('./arcade/menu');
    if(id!==visit||!book.open)return;
    closeAdventure=openArcade(host,game,()=>select('card'));
  } catch {
    if(id===visit)host.textContent='The arcade could not load. Try opening this tab again.';
  }
}
async function openGarden(){
  const host=find('[data-leaf=garden]');
  const id=visit;
  host.textContent='Opening the garden…';
  try{
    const { garden }=await import('./cozy/garden');
    if(id!==visit||!book.open)return;
    closeAdventure=garden(host,()=>{select('play');find('[data-leaf=play] [data-garden]').focus({preventScroll:true})});
  } catch {
    if(id===visit)host.textContent='The garden could not load. Reopen the book to try again.';
  }
}
function updateFriends(){
  const {neko,mumo}=friends();
  find('[data-friends]').textContent='Neko feels '+neko+' · Mumo feels '+mumo;
}
window.addEventListener('friends-change',updateFriends);
book.querySelectorAll<HTMLButtonElement>('[data-garden]').forEach(btn=>btn.onclick=()=>{
  stopToy();
  select('garden');
});
function select(leaf:string,game?:string) {
  leaveArcade();
  page=leaf;
  news.textContent='';
  find('[data-confirm]').hidden=true;
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.sheet===(leaf==='garden'?'play':leaf))));
  book.querySelectorAll<HTMLElement>('[data-leaf]').forEach(panel=>panel.hidden=panel.dataset.leaf!==leaf);
  book.scrollTop=0;
  if(leaf==='garden')void openGarden();
  if(leaf==='play') {
    updateFriends();
    if(document.documentElement.hasAttribute('data-studio-crown'))news.textContent='Neko wears your crown!';
    const disabled=motion.matches || !document.querySelector('[data-paw-toggle][aria-pressed="true"]');
    find('[data-call]').hidden=disabled;
    find('[data-mumo]').hidden=disabled;
    find('[data-call-tip]').textContent=disabled ? 'You can play here with page effects off.' :
      'Drag Mumo to tease Neko, then let go for a chase. Tap Mumo to say hi!';
  }
  if(leaf==='arcade')void enterArcade(game);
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
document.addEventListener('click',event=>{
  const trigger=event.target instanceof Element && event.target.closest<HTMLElement>('[data-adventure]');
  if(!trigger)return;
  if(!book.open){
    (trigger.closest('[data-visitor]')?launcher:trigger).focus({preventScroll:true});
    notice.hidden=true;
    window.dispatchEvent(new Event('neko-book-open'));
    update();
    book.showModal();
  }
  stopToy();
  select('arcade',trigger.dataset.adventure);
});
notice.addEventListener('blur',()=>{notice.hidden=true});
find('.book-close').onclick=()=>book.close();
book.addEventListener('click',e=>{ if(e.target===book) book.close(); });
book.addEventListener('close',()=>{ leaveArcade();stopToy(); window.dispatchEvent(new Event('neko-book-close')); });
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

visitors();
const mat=find('.playmat');
const cat=find('.play-cat');
const caption=find('.play-caption');
const light=find<HTMLButtonElement>('[data-light]');
function toggleGarden(){
  const night=mat.classList.toggle('night');
  light.setAttribute('aria-pressed',String(night));
  find('[data-night-invite]').hidden=!night;
  light.textContent=night?'Day':'Night';
  caption.textContent=night?'Fireflies in the mango tree!':'Good morning, Neko!';
}
light.onclick=toggleGarden;
let patTimer=0, throws=0;
const resetYarn=setupYarn(mat,find('[data-toss]'),motion,(caught)=>{
  bond('play');
  throws++;
  if(throws%3===0) toggleGarden();
  else caption.textContent=(caught?'Neko got it!':'Nice toss!')+' · '+throws;
});
let strokes=0;
function pat(){
  bond('pat');
  if(!cat.classList.contains('loved'))strokes=0;
  if(++strokes===3 && !motion.matches){
    strokes=0;
    cat.querySelectorAll<HTMLElement>('.catch-paw').forEach((paw,i)=>{
      paw.animate([{translate:'0 0'},{translate:'0 -18%',rotate:i?'7deg':'-7deg'},
        {translate:'0 2%',scale:(i?'-1.1':'1.1')+' .88'},{translate:'0 0'}],
        {duration:500,iterations:3,delay:i*250,easing:'ease-in-out'});
    });
  }
  clearTimeout(patTimer);
  cat.classList.add('loved');
  bounce(find('.reward-heart'));
  patTimer=window.setTimeout(()=>cat.classList.remove('loved'),strokes?1250:1800);
  caption.textContent=strokes===0?'One tiny batch of biscuits!':strokes===2?'One more pat?':'Right between the ears!';
  earn('neko');
}
find('.pat').onclick=pat;
find('[data-pat]').onclick=pat;
find('[data-call]').onclick=()=>{
  book.close();
  window.dispatchEvent(new Event('neko-call'));
};
find('[data-mumo]').onclick=()=>{
  book.close();
  window.dispatchEvent(new Event('mumo-call'));
};
function stopToy(){
  clearTimeout(patTimer);
  cat.classList.remove('loved');
  resetYarn();
}
motion.addEventListener('change',stopToy);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopToy()});

function openFromLink(){
  const hash=location.hash;
  if(!['#neko-garden','#neko-arcade','#hide-and-squeak','#paper-pilot'].includes(hash))return;
  if(!book.open)launcher.click();
  stopToy();
  if(hash==='#neko-garden')return select('garden');
  select('arcade',hash==='#hide-and-squeak'?'hide':hash==='#paper-pilot'?'plane':undefined);
}
window.addEventListener('hashchange',openFromLink);
openFromLink();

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
