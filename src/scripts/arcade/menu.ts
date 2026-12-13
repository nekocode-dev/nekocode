import { Stage, art, memory, reduced } from './stage';
import { hunt, decoy, tug } from './mumo';
import { quiz, dip, shell } from './products';
import { stars, cafe, bookmark } from './studio';
import { mouseLook } from '../mouse';
import { booth } from './booth';

const games=[
  ['hide','Hide & Squeak','mouse',hunt],
  ['decoy','The other mouse','arrow',decoy],
  ['dip','One more dip','bottle',dip],
  ['shell','Shell delivery','shell',shell],
  ['stars','Firefly portraits','fly',stars],
  ['cafe','Café percussion','mug',cafe],
  ['quiz','Neko’s pop quiz','cheer',quiz],
  ['tug','The great yarn tug','bell',tug],
  ['spot','Save my spot','ribbon',bookmark],
  ['photo','Photobomb booth','camera',booth],
] as const;

export function openArcade(host:HTMLElement,initial:string|undefined,postcard:()=>void) {
  let active:Stage|undefined;
  let selected='';
  const book=host.closest('dialog')!;
  function show(id=''){
    active?.dispose();
    active=undefined;
    host.replaceChildren();
    book.scrollTop=0;
    const game=games.find(item=>item[0]===id);
    if(!game){
      const grid=document.createElement('div');
      grid.className='arc-index';
      for(const [key,label,icon] of games){
        const button=document.createElement('button');
        button.type='button';
        button.dataset.game=key;
        button.innerHTML='<img alt="" src="'+art(icon)+'"><span>'+label+'</span>';
        button.onclick=()=>show(key);
        if(memory('win.'+key))button.classList.add('played');
        grid.append(button);
      }
      host.append(grid);
      if(selected)grid.querySelector<HTMLButtonElement>('[data-game="'+selected+'"]')?.focus({preventScroll:true});
      return;
    }
    const [name,title,,run]=game;
    selected=name;
    host.innerHTML='<div class="arc-title"><button type="button" aria-label="Back to arcade">‹ All</button><h3 tabindex="-1">'+title+'</h3></div><div class="activity"></div>';
    host.querySelector('button')!.onclick=()=>show();
    active=new Stage(host.querySelector('.activity')!,name,show,postcard);
    run(active);
    mouseLook(active.board);
    host.querySelector('h3')!.focus({preventScroll:true});
  }
  function adapt(){if(active)show(selected)}
  show(initial);
  reduced.addEventListener('change',adapt);
  return ()=>{reduced.removeEventListener('change',adapt);active?.dispose();host.replaceChildren()};
}
