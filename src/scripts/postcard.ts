import { photo, clearPhoto } from './arcade/booth';
import { stickers, crownGoal, stickerPath, type Sticker } from './stickers';
const root=document.querySelector<HTMLElement>('[data-leaf="card"]')!;
const canvas=root.querySelector('canvas')!;
const note=root.querySelector<HTMLElement>('[data-card-note]')!;
const save=root.querySelector<HTMLButtonElement>('[data-save]')!;
const share=root.querySelector<HTMLButtonElement>('[data-share]')!;
const caption=root.querySelector<HTMLInputElement>('[data-card-title]')!;
const themes=[
  ['At the kariton','/assets/projects/sarsa/vendor.webp','#ffe6b4'],
  ['Down on the farm','/assets/studio/chickubo.webp','#d9efcf'],
  ['Coffee break','/assets/studio/beanbop.webp','#f3dab8'],
  ['Study time','/assets/studio/flipfocus.webp','#e2dafa'],
  ['At the studio','/assets/studio/nekocode-hero.webp?v=2','#ffe3d4'],
  ['Fireflies at dusk','/assets/stickers/night.webp','#e2dcff'],
  ['Under the mango tree','/assets/stickers/morning.webp','#d9efcf'],
  ['Blukee in the woods','/assets/projects/blukee/cover.webp','#cdefe4'],
  ['Pikolbol at the club','/assets/projects/pikolbol/cover.webp','#fff1bc']
];
const firstScene:Record<string,number>={sarsa:0,chickubo:1,beanbop:2,flipfocus:3,team:4,blukee:7,pikolbol:8};
let scene=firstScene[location.pathname.split('/').filter(part=>part && part!=='index.html').pop() ?? ''] ?? 0;
let serial=0, earned:Sticker[]=[];
let file: File|undefined;
const load=async(src:string)=>{const image=new Image(); image.src=src;await image.decode();return image;};

export async function draw(ids:Sticker[]){
  earned=ids;
  const turn=++serial;
  const [name,path,color]=themes[scene];
  const shot=photo();
  save.disabled=true;
  share.hidden=true;
  file=undefined;
  note.textContent='Printing your postcard…';
  try {
    const crowned=ids.length>=crownGoal;
    const [art,marks]=await Promise.all([shot||load(path),Promise.all([...ids.map(stickerPath),stickerPath('book'),stickerPath('crown')].map(load))]);
    if(turn!==serial) return;
    const ctx=canvas.getContext('2d')!;
    const stamp=(img:HTMLImageElement,x:number,y:number,size:number,angle=0)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      ctx.shadowColor='#34140940';ctx.shadowOffsetY=6;ctx.shadowBlur=6;
      ctx.drawImage(img,-size/2,-size/2,size,size);ctx.restore();
    };
    ctx.fillStyle=color;ctx.fillRect(0,0,1440,960);
    ctx.fillStyle='#fff9ed';ctx.beginPath();ctx.roundRect(26,26,1388,908,34);ctx.fill();
    ctx.save();ctx.beginPath();ctx.roundRect(55,55,1330,570,24);ctx.clip();
    const ratio=shot?570/art.height:Math.max(1330/art.width,570/art.height);
    if(shot){ctx.fillStyle='#ffdf9c';ctx.fillRect(55,55,1330,570);}
    ctx.drawImage(art,720-ratio*art.width/2,340-ratio*art.height/2,art.width*ratio,art.height*ratio);
    ctx.restore();
    const crown=marks.pop()!,book=marks.pop()!;
    const span=Math.min(185,1250 / Math.max(1,marks.length-1));
    if(!marks.length) stamp(book,720,624,202,-.1);
    marks.forEach((img,i)=>stamp(img,720+(i-(marks.length-1)/2)*span,619,178,i%2===0?-.12:.14));
    if(crowned)stamp(crown,720-(marks.length-1)*span/2-15,515,97,-.18);
    ctx.textAlign='center';ctx.fillStyle='#341910';ctx.font='850 82px Outfit, sans-serif';
    const title=caption.value.trim()||(shot?'Neko & Mumo':name);
    ctx.fillText(title,720,812,1260);
    ctx.font='650 36px Outfit, sans-serif';ctx.fillStyle='#7e4b32';
    ctx.fillText('NekoCode   •   '+marks.length+' / '+stickers.length+' stickers   •   nekocode.dev',720,880);
    canvas.setAttribute('aria-label',title+' · '+marks.length+(marks.length===1?' sticker':' stickers')+(crowned?' · Crown earned':''));
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    if(turn!==serial)return;
    if(!blob)throw Error('PNG unavailable');
    file=new File([blob],'NekoCode-'+(scene+1)+'.png',{type:'image/png'});
    save.disabled=false;
    share.hidden=!navigator.canShare?.({files:[file]});
    note.textContent=crowned?'A little crown for Neko!':'Collect any six to crown Neko. Every postcard is yours to keep.';
  } catch { if(turn===serial) note.textContent='The scene couldn’t load. Try the next one.'; }
}
root.querySelector('[data-scene]')!.addEventListener('click',()=>{clearPhoto();scene=(scene+1)%themes.length;draw(earned);});
let editTimer=0;
caption.oninput=()=>{
  ++serial;
  clearTimeout(editTimer);
  file=undefined;
  save.disabled=true;
  share.hidden=true;
  editTimer=window.setTimeout(()=>draw(earned),180);
};
save.onclick=()=>{
  if(!file)return;
  const anchor=document.createElement('a');anchor.href=URL.createObjectURL(file);anchor.download=file.name;
  anchor.click();window.setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);
};
share.onclick=async()=>{
  if(!file)return;
  try { await navigator.share({files:[file],title:'My NekoCode postcard'}); }
  catch(error){ if((error as Error).name!=='AbortError') note.textContent='Sharing is unavailable here. Save the PNG instead.'; }
};
