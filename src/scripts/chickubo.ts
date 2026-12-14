import { earn } from './stickers';
const farm = document.querySelector<HTMLElement>('[data-farm]')!;
const sound = farm.querySelector<HTMLButtonElement>('[data-sound]')!;
const pause = farm.querySelector<HTMLButtonElement>('[data-pause]')!;
const music = farm.querySelector<HTMLAudioElement>('[data-tone="sunny-farm"]')!;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let quiet = true;
let paused = preference.matches;
music.volume = .26;

function motion() {
  farm.classList.toggle('still',paused);
  pause.setAttribute('aria-pressed', String(paused));
  pause.title = paused ? 'Play farm animations' : 'Pause farm animations';
}
motion();
// Keep the title chick from animating in the background during the tour.
const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('out-of-view',!entry.isIntersecting);
});
farm.querySelectorAll('.barn,.vistas').forEach(el=>visibility.observe(el));
preference.addEventListener('change', () => { paused = preference.matches; motion(); });
pause.addEventListener('click', () => { paused = !paused; motion(); });

function silence() {
  quiet = true;
  sound.setAttribute('aria-pressed','false');
  farm.querySelectorAll('audio').forEach(track=>track.pause());
}
sound.addEventListener('click', () => {
  if (!quiet) return silence();
  quiet = false;
  sound.setAttribute('aria-pressed','true');
  music.play().catch(silence);
});
document.addEventListener('visibilitychange',()=>{ if (document.hidden) silence(); });
window.addEventListener('pagehide',silence);
function play(id:string) {
  if (quiet) return;
  const clip = farm.querySelector<HTMLAudioElement>('[data-tone="'+id+'"]')!;
  clip.currentTime = 0;
  clip.volume = .46;
  clip.play().catch(()=>{});
}

const chick = farm.querySelector<HTMLButtonElement>('.wander')!;
chick.addEventListener('neko-dodge',()=>play('chick_peep'));
chick.addEventListener('neko-perch',()=>play('chick_peep'));
let pat = 0;
chick.addEventListener('click',()=>{
  play('chick_peep');
  chick.classList.add('happy');
  clearTimeout(pat);
  pat = window.setTimeout(()=>chick.classList.remove('happy'),800);
});
const stops = farm.querySelectorAll<HTMLButtonElement>('[data-stop]');
stops.forEach((button,i)=>button.addEventListener('click',()=>{
  stops.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  for (const id of ['story','view']) {
    farm.querySelectorAll<HTMLElement>('[data-'+id+']').forEach((el,n)=>{ el.hidden = n!==i; });
  }
  if (i!==1) play(i===0 ? 'hen_cluck' : 'chick_peep');
}));

// This is a page-only collection. It never reads or writes a player's save.
const chore=farm.querySelector<HTMLButtonElement>('[data-chore]')!;
const journal=chore.nextElementSibling!;
chore.parentElement!.hidden=false;
const rounds=[
  {view:1, sprite:'.plants img', next:'Feed the hens', result:'1 / 3 · Fresh corn for the coop!'},
  {view:0, sprite:'.roost img', next:'Hatch an egg', result:'2 / 3 · A warm egg for the hatchery.'},
  {view:2, sprite:'.nests .baby', next:'Start another day', result:'3 / 3 · A chick hatched! Meet the flock below.'}
];
let step=0;
let effects:Animation[]=[];
function clearChores(){
  effects.forEach(effect=>effect.cancel());
  effects=[];
}
pause.addEventListener('click',clearChores);
preference.addEventListener('change',clearChores);
stops.forEach(button=>button.addEventListener('click',clearChores));
chore.onclick=()=>{
  if(step===rounds.length) step=0;
  const turn=rounds[step++];
  stops[turn.view].click();
  chore.textContent=turn.next;
  journal.textContent=turn.result;
  if(paused || preference.matches)return;
  effects=Array.from(farm.querySelectorAll<HTMLElement>(turn.sprite),(item,index)=>{
    const lift=turn.view===0?'13%':turn.view===1?'-32%':'-48%';
    return item.animate([{translate:'0 0'},{translate:'0 '+lift,scale:'1.12',offset:.4},{translate:'0 0'}],
      {duration:540,delay:index*80,easing:'ease-out'});
  });
};
const eggs = Array.from(farm.querySelectorAll<HTMLButtonElement>('[data-hatch]'));
const reset = farm.querySelector<HTMLButtonElement>('[data-reset]')!;
const status = farm.querySelector('output')!;
let count = 0;
function reveal(button:HTMLButtonElement,i:number,open:boolean) {
  const breed = button.dataset.breed!;
  button.querySelector<HTMLImageElement>('.shell')!.hidden = open;
  button.querySelector<HTMLImageElement>('.hatched')!.hidden = !open;
  button.querySelector('span')!.textContent = open ? breed : '?';
  button.setAttribute('aria-label',open ? breed : 'Hatch egg '+(i+1));
}
eggs.forEach((button,i)=>button.addEventListener('click',()=>{
  if (button.querySelector<HTMLImageElement>('.shell')!.hidden) {
    play('hen_cluck');
    return;
  }
  play('egg_crack');
  reveal(button,i,true);
  count++;
  if(button.dataset.breed==='Silkie') earn('chickubo');
  reset.disabled = false;
  const result = button.dataset.breed==='Silkie' ? 'You found the Silkie!' : button.dataset.breed+'!';
  status.textContent = result+' '+count+' of '+eggs.length+' discovered';
}));
function deal() {
  // Move the real buttons so tab order and visual order always agree.
  const tray = eggs[0].parentElement!;
  for (let i=eggs.length-1; i>0; i--) {
    const other = Math.floor(Math.random()*(i+1));
    [eggs[i],eggs[other]] = [eggs[other],eggs[i]];
  }
  eggs.forEach((button,i)=>{
    tray.append(button);
    reveal(button,i,false);
  });
}
deal();
reset.addEventListener('click',()=>{
  count = 0;
  deal();
  status.textContent = '0 of '+eggs.length+' discovered';
  reset.disabled = true;
  eggs[0].focus({preventScroll:true});
});

export {};
