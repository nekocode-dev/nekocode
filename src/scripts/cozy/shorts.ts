import '../../styles/shorts.css';
import { mouse } from '../mouse';

export type ShortId = 'caught'|'box'|'sneeze'|'copy'|'tail'|'nap'|'biscuits'|'welcome';
type Point = [time:number,x:number,y:number,turn?:number,sx?:number,sy?:number];
type Track = [time:number,value:string|number][];
const studio=(name:string)=>'/assets/studio/neko-'+name+'.webp';
const prop=(name:string)=>'/assets/cozy/'+name+'.webp';
const smooth='cubic-bezier(.4,0,.35,1)';

// The face stays registered to the eye line of the original Neko puppet.
// A single clock drives the poses, glances and contact frames. Scrubbing it
// to the selected story beat also gives the reduced-motion illustration.
export async function playShort(host:HTMLElement,id:ShortId,signal:AbortSignal) {
  const face=document.querySelector<HTMLTemplateElement>('#neko-template')?.content.querySelector('.neko-face');
  if(!face || signal.aborted)return;
  const film=document.createElement('div');
  film.className='short-film';
  film.dataset.short=id;
  film.setAttribute('aria-hidden','true');
  film.style.visibility='hidden';
  const stage=document.createElement('div');
  stage.className='short-stage';
  film.append(stage);
  host.append(film);
  const plans:Array<()=>Animation>=[];
  const alternative=Math.random()<.5;
  const twitch=alternative ? .16 : 0;
  let duration=5, stillAt=2;

  // Delays are relative to curtain up. Each track holds its first and last key.
  function keys(node:Element,property:string,points:Track,easing=smooth){
    const start=points[0][0], span=points[points.length-1][0]-start;
    plans.push(()=>node.animate(points.map(([t,value])=>({
      [property]:value,offset:(t-start)/span,easing,
    })),{delay:start*1000,duration:span*1000,fill:'both'}));
  }
  function move(node:Element,...points:Point[]){
    keys(node,'transform',points.map(([t,x,y,turn=0,sx=1,sy=sx])=>{
      // The box has its own rim. Elsewhere soften the top of each bounce
      // so the chin stays behind the bottom edge, even during a head tilt.
      if(node===head && id!=='box' && y>10)y=10+(y-10)*.34;
      return [t,`translate(${x}em,${-y}em) rotate(${turn}deg) scale(${sx},${sy})`];
    }));
  }
  function art(src:string,w:number,z:number,cls=''){
    const node=new Image();
    node.alt='';node.src=src;node.className=cls;
    node.style.width=w+'em';node.style.zIndex=String(z);
    stage.append(node);return node;
  }
  const head=document.createElement('div');
  head.className='short-head';
  head.style.zIndex='2';
  const scale=document.createElement('div');
  scale.style.fontSize=(id==='box'?32:40)+'em';
  scale.append(face.cloneNode(true));head.append(scale);stage.append(head);
  const each=(cls:string,fn:(el:HTMLElement,index:number)=>void)=>head.querySelectorAll<HTMLElement>(cls).forEach(fn);
  function look(...points:Point[]){
    each('.gaze',node=>keys(node,'transform',points.map(([t,x,y,zoom=1])=>
      [t,`translate(${x}%,${y}%) scale(${zoom})`])));
  }
  function blink(...moments:Array<[number,number,number?]>){
    const open:Track=[],smile:Track=[];
    for(const [t,end,squint=0] of moments){
      open.push([t,1],[t+.08,squint],[end,squint],[end+.1,1]);
      smile.push([t,0],[t+.08,end-t>.25&&!squint?1:0],[end,end-t>.25&&!squint?1:0],[end+.1,0]);
    }
    each('.open-eye',el=>keys(el,'transform',open.map(([t,v])=>[t,'scaleY('+v+')'])));
    each('.happy-lid',el=>keys(el,'opacity',smile));
  }
  function mouth(start:number,end:number,pose='chirp'){
    each('.mouth',el=>{
      if(el.dataset.pose!==pose && el.dataset.pose!=='smile')return;
      const on=Number(el.dataset.pose===pose);
      keys(el,'opacity',[[start,1-on],[start+.05,on],[end,on],[end+.06,1-on]]);
    });
  }
  function flick(t:number,angle=14){
    each('.ear',(el,i)=>{
      const a=angle*(i?1:-1),d=t+i*.065;
      keys(el,'rotate',[[d,'0deg'],[d+.16,a+'deg'],[d+.28,-a*.37+'deg'],[d+.39,a*.27+'deg'],[d+.55,'0deg']]);
    });
  }
  function mouseActor(width=25,flip=true){
    stage.insertAdjacentHTML('beforeend',mouse);
    const m=stage.querySelector<HTMLElement>('.mumo')!;
    m.style.zIndex='6';m.style.width=width+'em';
    const pose=m.querySelector<HTMLElement>('.mm-pose')!;
    pose.style.transformOrigin='50% 50%';
    if(flip)pose.style.scale='-1 1';
    return m;
  }
  function grip(x:number,right=false){
    const paw=art(studio(right?'grip-right':'grip-left'),12,5);
    paw.style.left=x+'em';paw.style.bottom='-1.8em';
    return paw;
  }
  const arm=()=>art('/assets/studio/neko-reach.webp',10,5,'short-arm');
  function emote(icon:string,t:number,x:number,y:number,size=8,life=1){
    const node=art(studio(icon),size,8);
    move(node,[t,x,y-3,-19,0],[t+.18,x,y,7,1.16],[t+.31,x,y+1,0,1],[t+life-.15,x,y+3,6],[t+life,x+1,y+5,14,0]);
  }
  function hearts(t:number,x:number,y:number){
    emote('heart',t,x,y,7,1.2);
    emote('heart',t+.2,x+6,y-3,4.6,1.15);
  }
  switch(id){
    case 'caught': {
      // Mid-heist. Mumo balances on the yarn until one of them blinks.
      stillAt=1.37;
      const m=mouseActor(26,false);
      const yarn=art('/assets/stickers/yarn.webp',17,4,'short-ball');
      grip(19);
      move(head,[0,36,12,12],[1.15,36,12,12],[1.73,35,13,-3],[2.24,35,13,0],
        [3.25,35,13],[3.67,36,12,6],[4.4,36,12,3]);
      move(arm(),[0,56,13,16],[2.26,56,13,16],[2.68,54,3,2],[2.93,54,5,5],[3.27,54,-1]);
      move(grip(54,true),[0,0,-10],[3.11,0,-10],[3.38,0,0]);
      // The garden has a visible frame. On the page the same tiny stage
      // sits in the middle of the ledge, so run all the way to the window.
      const ledge=host.classList.contains('ledge-story');
      const unit=Math.max(1,host.getBoundingClientRect().width/100);
      const extra=ledge?Math.max(0,innerWidth/2-50*unit):0;
      const dash=Math.min(2.65,.8+extra/510);
      const exit=3.15+dash;
      duration=Math.max(duration,exit+.75);
      move(m,[0,63,12,-8],[2.12,63,12,-8],[2.4,73,21,8],[2.78,82,0,0,1.1,.86],
        [2.94,82,0],[3.15,83,0]);
      // Use viewport units for the last leg in case the window resizes.
      // At x=83 the trailing edge is 30em from the end of the stage.
      keys(m,'translate',[[3.15,'-50% 0'],[exit,ledge?
        'calc(-50% + 50vw - 16em) 0':'calc(-50% + 34em) 0']],'cubic-bezier(.32,0,.7,.72)');
      const strides=Math.round(dash/.24);
      const run:Track=[[3.15,'translateY(0) rotate(0deg)']];
      for(let i=0;i<strides;i++){
        run.push([3.15+dash*(i+.5)/strides,'translateY(-6%) rotate(-4deg)'],
          [3.15+dash*(i+1)/strides,'translateY(0) rotate(0deg)']);
      }
      keys(m.querySelector('.mm-pose')!,'transform',run);
      move(yarn,[0,66,6,0],[2.1,66,6,0],[2.23,66,5,4,1.13,.82],[2.52,68,9,22],
        [2.8,70,6,34],[3.08,72,7,48],[3.56,74,7,58]);
      look([0,30,-10],[.96,30,-10],[1.12,0,0,.84],[2.88,0,0,.84],
        [3.05,31,4],[3.92,32,7],[4.15,alternative?32:0,0]);
      blink([1.91,2.01],[3.5,3.59]);mouth(.1,1.12);flick(1.17);
      emote('surprise',.75,12,24,8);
      break;
    }
    case 'box': {
      duration=6.6;stillAt=1.48;
      // Reuse the same painting as a foreground mask at the front rim.
      const box=art(prop('box'),48,0);
      const front=art(prop('box'),48,4);
      front.style.clipPath='polygon(0 0,17% 12%,21% 30%,79% 30%,83% 12%,100% 0,100% 100%,0 100%)';
      for(const side of [box,front]){
        side.style.height='23em';
        move(side,[0,40,-2],[1.99,40,-2],[2.16,40,-2,0,1.06,.88],[2.35,40,-2,0,.96,1.04],
          [2.58,40,-2],[3.71,40,-2],[3.81,40,-2,0,1.03,.93],[4,40,-2]);
      }
      move(head,[0,40,-2],[.56,40,13],[.88,40,22,-8],[1.22,40,20,-5],
        [1.73,40,20,5],[1.94,40,23,-5],[2.17,40,-2,10],[2.63,40,7,-3],
        [3.43,40,7,-2],[3.69,40,-2],[4.53,40,-2],[4.98,40,19,-4],[5.87,40,19,4]);
      look([0,0,-18],[1.1,0,-18],[1.36,32,0],[4.55,32,0],[5.03,26,-17]);
      blink([1.53,1.64],[5.35,5.5]);flick(2.7+twitch);
      const tail=art(studio('tail'),17,1,'short-tail');
      move(tail,[0,51,-22],[1.49,51,-22],[2.23,51,13,30],[2.77,51,13,-9],
        [3.26,51,13,22],[3.68,51,-9],[4.21,51,-23]);
      const lid=art(prop('lid'),36,5);
      lid.style.height='11em';
      move(lid,[0,106,-23,26],[2.52,106,-23,26],[3.16,62,24,22],[3.39,45,24,8],
        [3.71,40,15,0],[3.88,40,17,2],[4.06,40,15,0],[4.53,40,15,0],
        [4.98,40,32,-5],[5.27,40,31,-3],[5.89,40,31,5]);
      move(mouseActor(23),[0,110,0],[.54,110,0],[1.5,78,0],[2.68,79,0,0,1.08,.81],
        [3.15,80,12,22],[3.44,74,6,17],[3.74,74,0,0,1.09,.85],[3.92,74,0],
        [4.73,74,0],[5.06,80,5,16],[5.34,83,0],[5.89,83,0,9]);
      emote('surprise',4.92,83,18,7);
      break;
    }
    case 'sneeze': {
      duration=5.6;stillAt=2;
      grip(19);grip(51,true);
      const m=mouseActor(23);
      move(m,[0,72,0],[1.92,72,0,-4],[2.73,72,0,-11],[3.22,72,0],
        [3.58,79,6,93],[3.89,82,14,198],[4.23,86,12,304],
        [4.53,88,0,360,1.13,.86],[4.75,88,0,360],[5,88,0,375]);
      move(art(prop('feather'),12,7,'short-feather'),[0,65,58,-22],[.68,48,37,-33],
        [1.23,58,25,18],[1.79,40,10,25],[2.31,40,9,27],[2.69,37,13,21],
        [3.11,33,16,-60],[3.25,44,7,-12],[3.66,80,32,154],[4.34,116,54,343]);
      move(head,[0,35,11],[.93,37,12,5],[1.81,35,13,-5],[2.1,34,12,-3],
        [2.25,35,13,-4],[2.4,34,12,-3],[2.52,35,13,-5],[3.09,30,16,-14,.96,1.09],
        [3.26,43,9,19,1.12,.83],[3.49,37,13,-4],[3.78,36,11,6],[4.5,35,12,-5]);
      look([0,24,-24],[1.21,30,-14],[1.94,0,23,1.14],[3.15,0,23],[3.81,31,3,.8]);
      blink([2.32,2.55,.57],[2.81,3.56],[4.33,4.46]);
      mouth(2.81,3.62,'meow');flick(3.19,25);
      each('.whiskers',(el,i)=>keys(el,'rotate',[1.89,2,2.1,2.22,2.35,2.45,2.57,3.19,3.29,3.44,3.62]
        .map((t,j)=>[t,(i?1:-1)*[0,15,-9,12,-8,7,0,-10,29,-8,0][j]+'deg'])));
      for(let i=0;i<3;i++)emote('spark',3.22+i*.045,58+i*5,13+i*5,4,.61);
      emote(alternative?'question':'surprise',4.12,69,24,7);
      break;
    }
    case 'copy': {
      duration=6;stillAt=2.98;
      grip(17);grip(49,true);
      const m=mouseActor(29);
      // The band passes behind the real ears, just above the coat.
      m.querySelector('.mm-rump')!.insertAdjacentHTML('afterend',
        '<img class="short-costume" src="'+prop('ears')+'" alt="">');
      const direction=alternative?1:-1;
      const tilt=14*direction;
      move(head,[0,33,11],[.61,33,11],[.92,33,13,tilt],[1.56,33,13,tilt],
        [1.92,33,13,-tilt],[2.46,33,13,-tilt],[2.71,33,9,0,1.05,.9],[2.89,33,16,0,.96,1.05],
        [3.12,33,12],[3.54,33,12],[3.87,37,13,10],[4.41,37,13,10],[4.8,30,11,-14],[5.5,30,11,-9]);
      move(m,[0,116,0],[.96,79,0],[1.27,79,0,tilt],[1.86,79,0,tilt],[2.25,79,0,-tilt],
        [2.72,79,0,-tilt],[2.98,79,0,0,1.11,.84],[3.18,79,5,0,.95,1.08],
        [3.45,79,0],[4,79,0],[4.23,79,0,10],[4.84,79,0,10],[5.2,79,0,-12]);
      look([0,0,0],[2.86,0,0],[3,31,4],[3.91,32,4,.8],[4.59,32,4,.8],[4.8,-27,-12,.9]);
      blink([1.41,1.52],[3.77,4.55,.69],[4.73,5.8,.61]);flick(3.41,18);
      emote('question',3.59,54,25,8,1.49);
      break;
    }
    case 'tail': {
      duration=5.74;stillAt=2.47;
      grip(22);
      const tail=art(studio('tail'),24,1,'short-tail');
      move(tail,[0,56,-15,41],[.94,56,-4,15],[1.44,56,-4,34],
        [2.05,56,-3,-9],[2.46,56,-4,23],[2.73,56,-4,8],
        [3.3,56,-4,8],[3.39,56,-4,11],[3.47,56,-4,8],[3.81,56,-4,8],
        [4.02,56,-5,41],[4.7,56,-9,19],[5.2,56,-12,35]);
      move(arm(),[0,54,6],[1.1,54,6],[1.7,55,8,4],[2.11,59,12,12],[2.63,53,4,1],
        [2.86,68,22,22],[3.3,68,22,22],[3.39,69,21,23],[3.47,68,22,22],
        [3.79,68,22,22],[4,60,18,11],[4.31,56,5,0],[4.53,56,8,2],[4.94,56,-1,0]);
      move(grip(56,true),[0,0,-10],[4.79,0,-10],[5.05,0,0]);
      move(head,[0,37,11],[.83,37,12,-3],[1.23,40,13,9],[1.69,38,11,2],
        [2.12,40,13,-6],[2.59,39,8,5,1.06,.94],[2.83,47,16,13],[3.03,45,14,10],
        [3.53,45,14,11],[3.89,37,17,-9,.95,1.09],[4.21,36,10,2],[4.62,37,11,-5],[5.13,37,11,-2]);
      look([0,-19,-11],[.76,-19,-11],[.87,32,-3],[1.43,34,9],[2.05,27,-14,1.13],
        [2.67,33,-5,1.16],[3.81,34,-7,.84],[4.35,28,5,.73],[4.53,0,0,.76]);
      blink([1.24,1.36],[2.89,3.23],[3.8,3.99]);flick(3.63,21);mouth(3.49,4.27,'meow');
      emote('surprise',3.6,15,24,8);emote('question',4.39+twitch,60,23,7);
      break;
    }
    case 'nap': {
      duration=7.5;stillAt=5.3;
      grip(22);grip(55,true);
      move(head,[0,39,12],[.69,39,11,3],[1.16,38,10,-4],[1.74,39,14,-6],
        [2.29,38,9,-4],[2.83,38,11,4],[3.5,40,10,12],[4.24,40,11,11],
        [5.01,40,10,12],[5.95,40,11,11],[6.82,40,10,12]);
      look([0,-5,9],[1.38,0,22]);
      blink([.48,.95,.59],[1.36,2.11],[2.26,2.56,.36],[2.75,7.57]);
      each('.happy-lid',el=>el.style.rotate='180deg');
      mouth(1.38,2,'meow');flick(2.61);
      const m=mouseActor(24);
      move(m,[0,119,0],[1.87,119,0],[2.71,83,0],[3.17,80,0,0,1.12,.81],[3.62,75,3,8],
        [4.15,72,0,-5],[4.56,71,1,-8],[4.91,72,0],[5.69,70,0,-6],[6.27,67,0,-8]);
      const cover=art(prop('blanket'),49,7);
      move(cover,[0,90,-48],[2.45,90,-48],[3.13,57,-29,10],[3.68,43,-22,6],
        [4.18,40,-26,2],[4.54,40,-25,1],[5,40,-26,2],[5.95,40,-25,2],[6.82,40,-26,2]);
      hearts(4.22+twitch,64,18);
      if(alternative)hearts(5.58,17,23);
      break;
    }
    case 'biscuits': {
      duration=5.96;stillAt=2.23;
      const nod:Point[]=[[0,50,11],[.46,50,14]];
      const steps:Point[][]=[[],[]];
      const side=alternative?-1:1;
      const beat=alternative?.43:.38;
      for(let i=0;i<11;i++){
        const turn=(i%2?1:-1)*side;
        const t=.58+beat*i;
        nod.push([t,50+turn*1.9,10,turn*5,1.02,.96],[t+beat*.48,50,12]);
        for(let k=0;k<2;k++)steps[k].push(turn===(k?1:-1)
          ? [t,0,-.58,-turn*5,1.18,.77]
          : [t,0,2.14,-turn*10,.95,1.13]);
      }
      move(head,...nod,[5.35,50,11]);
      steps.forEach((steps,i)=>move(grip(i?65:35,!!i),[0,0,0],...steps,[5.36,0,0]));
      blink([.6,5.19]);look([0,0,-22],[.33,0,-22,1.26],[5.13,0,-11]);
      mouth(.91,2.45);flick(.47);
      each('.blush',el=>keys(el,'scale',[[.59,1],[1.1,1.21],[3,1.13],[5.06,1]]));
      hearts(.61,71,22);hearts(1.92,23,22);hearts(3.48,72,22);
      for(let i=0;i<5;i++)emote('spark',.58+beat*i,50+(i%2?1:-1)*side*23,5,4,.65);
      break;
    }
    case 'welcome': {
      duration=5.97;stillAt=2.2;
      grip(13);
      move(head,[0,30,7],[.64,30,11,3],[1.03,30,15,-6],[1.45,30,12,-4],
        [1.98,30,13,5],[2.6,30,12,-4],[3.21,30,14,6],[3.79,30,12,-6],[4.71,30,13,1],[5.54,30,12,-1]);
      look([0,26,-4],[.69,0,-10,1.31],[1.42,0,-10],[1.68,30,6],
        [2.17,29,-10],[2.57,30,7],[3.17,0,-10,1.13]);
      blink([1.19,1.32],[3.49,4.42]);mouth(1,1.68,'meow');flick(.83);
      // A little wrist wave, then a second wave in reply to Mumo's hops.
      move(arm(),[0,47,5],[.76,47,5],[1.03,51,13,15],[1.3,46,11,-11],
        [1.57,51,13,15],[1.92,47,9],[2.54,47,9],[3.03,47,6],[3.32,50,12,12],
        [3.6,46,11,-12],[3.87,51,13,15],[4.15,46,11,-11],[4.66,47,-1]);
      move(grip(47,true),[0,0,-10],[4.48,0,-10],[4.78,0,0]);
      const m=mouseActor(26);
      move(m,[0,115,0],[.59,115,0],[1.34,81,0],[1.54,82,0,-7],
        [1.85,82,0,0,1.1,.79],[2.14,76,10,-12,.94,1.06],[2.43,71,0,0,1.12,.82],
        [2.65,70,4,6,.96,1.04],[2.88,69,0,0,1.07,.91],[3.06,69,0],
        [3.49,69,0,-9],[4.2,69,0,-6],[4.64,69,0],[5.18,69,0,-4]);
      keys(m.querySelector('.mm-near')!,'rotate',[[2.87,'0deg'],[3.06,'-15deg'],[3.18,'6deg'],[3.32,'0deg']]);
      hearts(.89,11,24);hearts(1.99+twitch,76,31);hearts(3.67,48,24);
      break;
    }
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  keys(stage,'transform',[[0,'translateY(100%)'],[.45,'translateY(0)'],
    [duration-.55,'translateY(0)'],[duration,'translateY(100%)']]);
  const motions:Animation[]=[];
  let finish!:()=>void;
  const cancelled=new Promise<void>(resolve=>{finish=resolve});
  const stop=()=>{film.remove();finish()};
  const pause=()=>motions.forEach(a=>document.hidden?a.pause():a.play());
  signal.addEventListener('abort',stop,{once:true});
  const deadline=window.setTimeout(stop,5000);
  try {
    // Start all the actors together, even on an uncached mobile visit.
    const decoded=Promise.all(Array.from(stage.querySelectorAll('img'),image=>image.decode()));
    await Promise.race([decoded,cancelled]);
    clearTimeout(deadline);
    if(signal.aborted||!film.isConnected)return;
    for(const start of plans){
      const motion=start();
      if(reduced){motion.pause();motion.currentTime=stillAt*1000}
      else motions.push(motion);
    }
    if(reduced)motions.push(film.animate([{opacity:1},{opacity:1}],4000));
    film.style.visibility='visible';
    document.addEventListener('visibilitychange',pause);
    if(document.hidden)pause();
    await Promise.race([motions[motions.length-1].finished,cancelled]);
  } catch {
    // Missing artwork or a cancelled timeline should never block another visit.
  } finally {
    clearTimeout(deadline);
    document.removeEventListener('visibilitychange',pause);
    signal.removeEventListener('abort',stop);
    film.remove();
  }
}
