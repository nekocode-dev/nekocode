import { Stage, neko, art, chick, memory, remember, reduced } from './stage';

let selected:HTMLCanvasElement|undefined;
export function photo(){return selected}
export function clearPhoto(){selected=undefined}
const moments=[
  ['hide','Merienda',art('bun')],
  ['decoy','The great escape',art('arrow')],
  ['shell','On the farm',art('shell')],
  ['stars','Firefly night',art('fly')],
  ['dip','At the kariton','/assets/projects/sarsa/paninda/fishball.webp'],
  ['tug','Tangled up',art('tangle')],
  ['cafe','Café break',art('mug')],
  ['quiz','Study buddies','/assets/stickers/flipfocus.webp'],
  ['spot','Story time',art('ribbon')]
];
async function load(src:string){
  const image=new Image();image.src=src;await image.decode();return image;
}
function download(strip:HTMLCanvasElement){
  strip.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='NekoCode-photobooth.png';a.click();
    window.setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
}
export function booth(s:Stage){
  const options=moments.filter(([id])=>id==='hide'||memory('win.'+id));
  let scene=options.length-1,current=0,turn=0;
  const proof=document.createElement('canvas');proof.width=960;proof.height=600;
  proof.className='proof';proof.setAttribute('role','img');s.board.append(proof);
  const frames=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=960;c.height=600;return c});
  const group=document.createElement('div');group.className='frame-set';s.controls.append(group);
  const choices=frames.map((_,i)=>s.button('Frame '+(i+1),()=>display(i),group));
  const roll=s.button('Take three',()=>shoot(true));
  const change=s.button('Next scene',()=>{scene=(scene+1)%options.length;shoot(false)});
  const attach=s.button('Use on postcard',()=>{selected=frames[current];remember('win.photo');s.postcard()});
  const save=s.button('Save strip',()=>{
    const strip=document.createElement('canvas');strip.width=1040;strip.height=2020;
    const ctx=strip.getContext('2d')!;
    ctx.fillStyle='#fff1d7';ctx.fillRect(0,0,1040,2020);
    frames.forEach((image,i)=>ctx.drawImage(image,40,40+i*634));
    ctx.fillStyle='#37170f';ctx.font='750 40px Outfit, sans-serif';ctx.textAlign='center';
    ctx.fillText(options[scene][1]+'   •   NekoCode',520,1983);
    download(strip);remember('win.photo');
  });
  change.hidden=options.length<2;
  function display(n:number){
    current=n;
    proof.getContext('2d')!.drawImage(frames[n],0,0);
    const label=options[scene][1]+' · '+['Say cheese!','Mumo jumps in!','The chick photobombed us!'][n];
    s.say(label);proof.setAttribute('aria-label',label);
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)));
  }
  function lock(on:boolean){[...choices,roll,change,attach,save].forEach(b=>b.disabled=on)}
  async function shoot(sequence:boolean){
    const id=++turn;
    lock(true);s.say('Getting everyone in the frame…');
    const [game,,prop]=options[scene];
    try{
      const scenery=game==='shell'?'/assets/projects/chickubo/farm.webp':
        game==='dip'?'/assets/projects/sarsa/vendor-small.webp':'/assets/stickers/'+(game==='stars'?'night':'morning')+'.webp';
      const [bg,body,paw,rodent,cheer,bird,heart,mark,toy]=await Promise.all([
        scenery,neko('peek'),neko('grip-left'),art(game==='decoy'?'dash':'mouse'),art(game==='shell'?'bound':'cheer'),chick,neko('heart'),neko('question'),prop
      ].map(load));
      if(s.signal.aborted||id!==turn)return;
      frames.forEach((frame,i)=>{
        const ctx=frame.getContext('2d')!;
        function stamp(image:HTMLImageElement,x:number,y:number,w:number,angle=0,flip=1){
          const h=w*image.height/image.width;
          ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(flip,1);ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();
        }
        const scale=Math.max(960/bg.width,600/bg.height);
        ctx.drawImage(bg,480-scale*bg.width/2,300-scale*bg.height/2,bg.width*scale,bg.height*scale);
        stamp(body,[340,380,293][i],[380,369,394][i],450,[-.08,.17,-.24][i]);
        ctx.fillStyle='#4a2218';ctx.fillRect(0,469,960,131);
        ctx.fillStyle='#ffcc80';ctx.fillRect(0,477,960,123);
        stamp(paw,181,481,125,-.1);stamp(paw,448,485,129,.05,-1);
        stamp(i?cheer:rodent,734,i===1?258:396,i===1?320:300,i===1?.24:0,-1);
        stamp(toy,569,489,152,-.13);stamp(i===2?mark:heart,94,117,94,-.24);
        if(i===2)stamp(bird,510,83,186,.24);
      });
      for(const i of (sequence&&!reduced.matches?[0,1,2]:[sequence?2:0])){
        display(i);
        if(sequence&&!reduced.matches){
          proof.animate([{opacity:.55,scale:'1.06'},{opacity:1,scale:'1'}],{duration:320,easing:'ease-out'});
          await s.frame(695);
        }
      }
      if(sequence)remember('win.photo');
      lock(false);
    }catch{
      roll.disabled=false;s.say('A picture could not load. Try Take three again.');
    }
  }
  s.help('Choose a frame for your postcard or save all three. Play more games to unlock scenes.');
  shoot(false);
}
