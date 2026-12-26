export const stickers = [
  {id:'neko', name:'Neko', hint:'Give Neko a pat', href:'#neko'},
  {id:'sarsa', name:'Sarsa', hint:'Serve an order', href:'/apps/sarsa/#menu'},
  {id:'chickubo', name:'Chickubo', hint:'Find the Silkie', href:'/apps/chickubo/#chicken-dex'},
  {id:'beanbop', name:'BeanBop', hint:'Log three drinks', href:'/apps/beanbop/#drink-log'},
  {id:'flipfocus', name:'FlipFocus', hint:'Reveal four cards', href:'/apps/flipfocus/#practice'},
  {id:'team', name:'The team', hint:'High five both cats', href:'/team/#founders'},
  {id:'blukee', name:'Blukee', hint:'Hatch your first pet', href:'/apps/blukee/#play'},
  {id:'pikolbol', name:'Pikolbol', hint:'Win three rallies', href:'/apps/pikolbol/#rally'}
] as const;

// Additional stickers never take away an existing crown.
export const crownGoal = 6;
export type Sticker = typeof stickers[number]['id'];
export const stickerPath = (name:string) => '/assets/stickers/'+name+'.webp';
const prefix = 'nekocode.stickers.v1.';
const memory = new Set<Sticker>();
// One local flag per sticker so progress in other tabs is never overwritten.
export function collected(id: Sticker) {
  try { return localStorage.getItem(prefix+id)==='1' || memory.has(id); }
  catch { return memory.has(id); }
}
export function earn(id: Sticker) {
  if (collected(id)) return;
  try { localStorage.setItem(prefix+id,'1'); } catch { memory.add(id); }
  window.dispatchEvent(new CustomEvent('neko-sticker',{detail:id}));
}
export function resetStickers() {
  memory.clear();
  for (const item of stickers) {
    try { localStorage.removeItem(prefix+item.id); } catch { /* memory only */ }
  }
  window.dispatchEvent(new Event('neko-sticker'));
}

export function bounce(el:Element) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    el.animate?.([{scale:'.88',rotate:'-6deg'},{scale:'1.1',rotate:'4deg',offset:.52},{scale:'1',rotate:'0deg'}],
      {duration:390,easing:'ease-out'});
}
