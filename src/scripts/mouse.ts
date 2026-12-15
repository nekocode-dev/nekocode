// Shared by the page chase and the book. Local coordinates face right.
// The tail's two sections overlap at the inflection of the painted curve.
function piece(name:string,cls=name){
  return '<img class="mm-'+cls+'" alt="" draggable="false" src="/assets/arcade/mumo-'+name+'.webp">';
}
// Each ear samples its own region of the original overhead sprite. The nearer
// ear has an open rim where the cheek overlaps it. Do not mirror the far ear.
const ear=(cls:string)=>'<img class="mm-'+cls+'" alt="" draggable="false" src="/assets/arcade/mouse.webp">';
export const mouse='<span class="mumo" aria-hidden="true"><i class="mm-pose">'+
  '<i class="mm-tail">'+piece('tail','root')+piece('tail','tip')+'</i>'+
  piece('rump')+ear('far')+ear('near')+
  '<i class="mm-face"><i class="mm-eye"><b></b></i><i class="mm-eye mm-other"><b></b></i>'+
  piece('left')+piece('right')+piece('snout')+'</i></i></span>';

// Reuse the same artwork on either side of the rider. The foreground
// copy is masked to the near wing and never owns the pointer.
export function paperPilot(scene:'ledge'|'arcade'){
  const ledge=scene==='ledge';
  const wing=(name:string)=>'<img alt="" draggable="false" class="'+(ledge?'mumo-toy ':'')+name+
    '" src="/assets/cozy/plane.webp">';
  return wing(ledge?'ledge-prop':'toy-plane')+mouse+wing('paper-fold');
}

export function mouseLook(board:HTMLElement){
  const actors=board.querySelectorAll<HTMLElement>('.mumo');
  if(!actors.length)return;
  board.addEventListener('pointermove',e=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    actors.forEach(actor=>{
      if(actor.classList.contains('running'))return;
      const r=actor.getBoundingClientRect();
      const dx=e.clientX-r.left-r.width*.5,dy=e.clientY-r.top-r.height*.7;
      const d=Math.max(r.width*.6,Math.hypot(dx,dy));
      const mirrored=getComputedStyle(actor).scale.startsWith('-');
      actor.style.setProperty('--mx',((mirrored?-1:1)*dx/d).toFixed(2));
      actor.style.setProperty('--my',(dy/d).toFixed(2));
    });
  },{passive:true});
  board.addEventListener('pointerleave',()=>{
    actors.forEach(el=>{el.style.removeProperty('--mx');el.style.removeProperty('--my')});
  });
}
