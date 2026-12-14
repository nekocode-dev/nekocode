// Warm the same sprite when a playmate appears or the garden opens. Resolve
// next to the resting paw so the standalone preview can use it too.
let art:HTMLImageElement|undefined;
export function holdingArt(cat:HTMLElement) {
  if(!art){
    const grip=cat.querySelector<HTMLImageElement>('.grip,.catch-paw')!;
    art=new Image();
    art.alt='';
    art.draggable=false;
    art.src=new URL('neko-hold.webp?v=long',grip.src).href;
  }
  return art;
}

// The pivot is the middle of the curled toes, not the middle of the long
// forearm. The stem continues below the scene's own screen, sill or paper edge.
export function holdingArms(layer:HTMLElement, source:HTMLImageElement, width:number) {
  return [-1,1].map(side=>{
    const sprite=source.cloneNode() as HTMLImageElement;
    sprite.className='hold-arm';
    sprite.style.width=width+'px';
    sprite.style.opacity='0';
    layer.append(sprite);
    return {
      side,
      pose(x:number,y:number,angle:number,show:number,scale=1){
        sprite.style.transform='translate('+x+'px,'+y+'px) translate(-56%,-16%) rotate('+angle+
          'deg) scale('+(-side*scale)+','+scale+')';
        sprite.style.opacity=String(show);
      },
      remove(){sprite.remove()}
    };
  });
}
