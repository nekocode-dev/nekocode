import { earn, bounce, collected } from './stickers';

const root = document.querySelector<HTMLElement>('.blukee-game')!;
const find = <E extends HTMLElement = HTMLElement>(selector:string) => root.querySelector<E>(selector)!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const choices = root.querySelectorAll<HTMLButtonElement>('[data-mode]');
for (const choice of choices) {
  choice.addEventListener('click',()=>{
    for (const other of choices) {
      other.setAttribute('aria-pressed',String(other===choice));
      find('#shots-'+other.dataset.mode).hidden=other!==choice;
    }
    bounce(choice.querySelector('img')!);
  });
}
const box=find<HTMLDialogElement>('.blu-lightbox');
for (const shot of root.querySelectorAll<HTMLButtonElement>('.blu-shot')) {
  shot.addEventListener('click',()=>{
    box.querySelector('div')!.replaceChildren(shot.querySelector('img')!.cloneNode());
    box.showModal();
  });
}
box.addEventListener('click',e=>{
  if(e.target===box || e.target===box.querySelector('button')) box.close();
});

// The opening board and the three fixed targets match Blukee's tutorial.
// Classic gives a point per tile, 10 per line times the streak, and 5 per
// cell for an empty board. This guide clears exactly one row on moves 2 and 3.
const turns=[
  {index:59, length:3, label:'Place three blocks in the bottom row', hint:'Start with the three green blocks.'},
  {index:62, length:2, label:'Complete the bottom row', hint:'Two more blocks will finish the row.'},
  {index:53, length:3, label:'Complete the last row', hint:'Clear one more row for a ×2 combo.'}
];
const board=find('.blu-board');
const initial=Array.from(board.querySelectorAll<HTMLElement>('.blu-cell'),cell=>cell.innerHTML);
const cells=board.querySelectorAll<HTMLElement>('.blu-cell');
const tray=find('.blu-tray');
const piece=find<HTMLButtonElement>('.blu-piece');
const target=find<HTMLButtonElement>('.blu-goal');
const hand=find('.blu-pointer');
const hint=find('[data-hint]');
const progress=find('[data-progress]');
const result=find('[data-result]');
const scoreLabel=find('[data-score]');
const combo=find('[data-combo]');
const hatch=find<HTMLButtonElement>('.blu-hatch');
const prize=find<HTMLImageElement>('[data-prize]');
const baby=find('.blu-baby');
const finish=find('.blu-finish');
const replay=find<HTMLButtonElement>('.blu-again');
const block=piece.querySelector('img')!;
let turn=0, score=0, busy=false;
let drag:{id:number,x:number,y:number,dx:number,dy:number,shifted:boolean} | undefined;

function guide(){
  const move=turns[turn];
  progress.textContent='Move '+(turn+1)+' of 3';
  hint.textContent=move.hint;
  piece.hidden=target.hidden=false;
  hand.hidden=turn>0;
  piece.lastElementChild!.toggleAttribute('hidden',move.length===2);
  target.style.gridColumn=(move.index%8+1)+' / span '+move.length;
  // Both edges must be explicit for an absolutely positioned grid item.
  target.style.gridRow=(1+Math.floor(move.index/8))+' / span 1';
  target.setAttribute('aria-label',move.label);
  target.replaceChildren(...Array.from({length:move.length},()=>block.cloneNode()));
  busy=false;
}

async function clearRow(start:number){
  const row=Array.from(cells).slice(start,start+8);
  const fade=row.map((cell,i)=>{
    if(reduced.matches) return;
    return cell.firstElementChild!.animate([
      {scale:1},{scale:1.12,filter:'brightness(1.42)',offset:.4},
      {scale:.25,opacity:0,translate:'0 -60%'}
    ],{duration:305,delay:i*27,easing:'ease-in-out',fill:'forwards'}).finished.catch(()=>{});
  });
  await Promise.all(fade);
  row.forEach(cell=>cell.replaceChildren());
}

async function place(){
  if(busy || turn>=turns.length || drag)return;
  busy=true;
  const move=turns[turn];
  const keepFocus=document.activeElement===target || document.activeElement===piece;
  hand.hidden=target.hidden=piece.hidden=true;
  for(let i=0;i<move.length;i++){
    const tile=block.cloneNode() as HTMLImageElement;
    cells[move.index+i].append(tile);
    bounce(tile);
  }
  score+=move.length;
  if(turn>0){
    score+=10*turn;
    if(turn===2)score+=5*cells.length;
    combo.textContent=turn===2 ? 'Combo ×2' : 'Line clear!';
    bounce(combo);
    await clearRow(Math.floor(move.index/8)*8);
  }
  scoreLabel.textContent=String(score);
  turn++;
  if(turn<turns.length){
    guide();
    if(keepFocus)target.focus({preventScroll:true});
    return;
  }
  progress.textContent='Your egg is ready!';
  hint.textContent='Tap the egg to meet your first block pet.';
  result.hidden=finish.hidden=false;
  result.textContent='All clear! +320';
  if(keepFocus)hatch.focus({preventScroll:true});
  busy=false;
}
target.addEventListener('click',place);
// The piece supports tap and keyboard activation too. A drag uses pointer
// capture so releasing outside the board never places the next piece.
piece.addEventListener('click',e=>{ if(e.detail===0)void place(); });
piece.addEventListener('pointerdown',e=>{
  if(busy || drag || !e.isPrimary || e.button!==0)return;
  piece.setPointerCapture(e.pointerId);
  const origin=tray.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,shifted:false,
    dx:e.clientX-origin.left-origin.width/2,dy:e.clientY-origin.top-origin.height/2};
});
function movePiece(e:PointerEvent) {
  if(!drag || e.pointerId!==drag.id)return false;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.shifted=true;
  if(!drag.shifted)return false;
  hand.hidden=true;
  // A link jump or a moving mobile toolbar may shift the tray mid-drag.
  // Keep the grip fixed in viewport coordinates, then snap to the slot.
  const origin=tray.getBoundingClientRect(), g=target.getBoundingClientRect();
  const x=e.clientX-drag.dx, y=e.clientY-drag.dy-(e.pointerType==='touch'?g.height*.72:0);
  const centerX=g.left+g.width/2,centerY=g.top+g.height/2;
  const fits=(Math.abs(x-centerX)<g.height*.93 && Math.abs(y-centerY)<g.height) ||
    (e.clientX>=g.left && e.clientX<=g.right && e.clientY>=g.top && e.clientY<=g.bottom);
  const dx=(fits?centerX:x)-origin.left-origin.width/2;
  const dy=(fits?centerY:y)-origin.top-origin.height/2;
  piece.style.translate=dx+'px '+dy+'px';
  target.classList.toggle('aligned',fits);
  return fits;
}
function drop(){
  if(!drag)return;
  const {id}=drag;
  drag=undefined;
  if(piece.hasPointerCapture(id))piece.releasePointerCapture(id);
  piece.style.removeProperty('translate');
  target.classList.remove('aligned');
}
piece.addEventListener('pointermove',movePiece);
piece.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const success=movePiece(e) || !drag.shifted;
  drop();
  if(success)void place();
  else {
    hint.textContent='Almost! Try the glowing spaces, or tap them.';
    bounce(piece);
  }
});
for(const type of ['pointercancel','lostpointercapture'] as const){
  piece.addEventListener(type,e=>{if(drag?.id===e.pointerId)drop();});
}
window.addEventListener('blur',drop);

hatch.addEventListener('click',async()=>{
  if(busy || hatch.hidden)return;
  busy=true;
  const focus=hatch===document.activeElement;
  if(!reduced.matches){
    await hatch.querySelector('img')!.animate([
      {rotate:'0deg'}, {rotate:'-15deg'}, {rotate:'14deg',scale:1.08},
      {rotate:'-12deg'}, {rotate:'8deg',scale:1.16}, {scale:.88},
      {scale:1.26,opacity:0}
    ],{duration:825,easing:'ease-in-out'}).finished.catch(()=>{});
  }
  const pet=baby.querySelector<HTMLImageElement>('img')!;
  hatch.hidden=true;
  baby.hidden=replay.hidden=false;
  prize.src=pet.src;
  progress.textContent='Bloo hatched!';
  hint.textContent=collected('blukee') ? 'Bloo is in your sticker book.' : 'You earned the Blukee sticker!';
  bounce(pet);
  earn('blukee');
  if(focus)replay.focus({preventScroll:true});
  busy=false;
});
replay.addEventListener('click',()=>{
  if(busy)return;
  cells.forEach((cell,i)=>cell.innerHTML=initial[i]);
  turn=score=0;
  scoreLabel.textContent='0';
  combo.textContent='';
  prize.src=hatch.querySelector<HTMLImageElement>('img')!.src;
  result.hidden=replay.hidden=finish.hidden=baby.hidden=true;
  hatch.hidden=false;
  guide();
  target.focus({preventScroll:true});
});
guide();
