import { ease } from './ledge';
import { holdingArms } from './holdArms';
import { arc, flickEars } from './mouseScenes';
import { bond } from './cozy/bond';

// The front paws, chick and crown share a clock. Even if a frame is late the
// chick has time to land on Neko before making the second jump.
export function chickCatch(cat:HTMLElement, bird:HTMLButtonElement, layer:HTMLElement, arm:HTMLImageElement, width:number, edge?:(x:number)=>number) {
  const slide=cat.querySelector<HTMLElement>('.neko-slide')!;
  const grips=Array.from(cat.querySelectorAll<HTMLElement>('.grip'));
  const body=bird.querySelector('img')!;
  const birdBox=body.getBoundingClientRect(), ground=bird.getBoundingClientRect().bottom;
  const start=birdBox.left+birdBox.width/2;
  const view=layer.getBoundingClientRect(), head=cat.getBoundingClientRect();
  const center=head.left, rim=head.top+(parseFloat(cat.style.getPropertyValue('--rim'))||0);
  // Rise between the hens on phones. On shallow, wide farms lean beside
  // the lower button before lifting, keeping the link and both ears clear.
  const link=bird.closest('.barn')!.querySelector('.farm-button.light')!.getBoundingClientRect();
  const middle=view.left+view.width/2;
  const space=rim-link.bottom;
  const beside=start<middle?Math.min(start,link.left-width*.54):Math.max(start,link.right+width*.54);
  const spot=space<width*1.21?beside:view.width<=760?middle:center;
  const duck=Math.max(.035,Math.min(.136,.615+(birdBox.height-space)/width));
  const shelf=edge?head.top+edge(spot):rim;
  const near=Math.sign(start-center)||1;
  const exit=view.right-center>center-view.left?1:-1;
  const room=(exit>0?view.right-center:center-view.left)-birdBox.width*.7;
  const distance=Math.min(room,width*2.15);
  const landing=Math.min(distance*.68,width*.91);
  const size=body.offsetWidth;
  const overlay=document.createElement('div');
  overlay.className='chick-catch';
  const chick=body.cloneNode() as HTMLImageElement;
  chick.className='held-chick';
  chick.style.width=size+'px';
  chick.alt='';
  const shadow=document.createElement('i');
  shadow.style.width=size*.85+'px';
  overlay.append(shadow,chick);
  // Track a point on the real tuft, including head tilt and the landing dip.
  const crown=document.createElement('i');
  crown.style.cssText='position:absolute;left:50%;top:19%';
  cat.querySelector('.neko-face')!.append(crown);
  // Clip the stems to the actual paper profile, leaving the chick free to
  // cross it on the way back to the field.
  const sleeves=document.createElement('div');
  sleeves.className='chick-arms';
  if(edge){
    const points=['0 0','100% 0'];
    for(let x=view.width;x>=0;x-=6)points.push(x+'px '+(head.top+edge(x))+'px');
    points.push('0 '+(head.top+edge(0))+'px');
    sleeves.style.clipPath='polygon('+points.join(',')+')';
  }
  overlay.append(sleeves);
  const arms=holdingArms(sleeves,arm,Math.max(width*.355,size*.72));
  const homes=grips.map(grip=>{
    const box=grip.getBoundingClientRect();
    return {x:box.left+box.width/2,y:box.top+box.height*.56};
  });
  layer.append(overlay);
  bird.classList.add('carried');
  let t=0, last=0, x=start, feet=birdBox.bottom;
  const hopAt=2190, sitAt=2690, springAt=3570, landAt=4090;
  const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
  const progress=(at:number,duration:number)=>Math.min(1,Math.max(0,(t-at)/duration));

  function frame(now:number){
    if(last)t+=Math.min(64,Math.max(0,now-last));
    last=now;
    const phase=t<600?'scoop':t<1390?'hold':t<hopAt?'wiggle':t<sitAt?'hop':
      t<springAt?'perch':t<landAt?'escape':t<landAt+400?'run':'confused';
    if(cat.dataset.catch!==phase){
      cat.dataset.catch=phase;
      cat.dataset.mood=phase==='hold'?'caught':phase==='confused'?'missed':'watch';
      cat.dataset.mouth=phase==='perch'||phase==='confused'?'chirp':'smile';
      if(phase==='hold')bond('caught');
      if(phase==='hold'||phase==='perch'||phase==='confused')flickEars(cat);
      if(phase==='perch'){
        bird.dispatchEvent(new Event('neko-perch'));
        cat.querySelectorAll('.open-eye').forEach(eye=>eye.animate([
          {scale:'1 1'}, {scale:'1 .08',offset:.25}, {scale:'1 .08',offset:.45}, {scale:'1 1'}
        ],{duration:300}));
      }
    }

    const pull=ease(progress(225,375)), squeeze=arc(progress(478,235));
    const squirm=ease(progress(1390,310))*(1-ease(progress(2010,180)));
    const wiggle=Math.sin((t-1390)*.033)*squirm;
    const jump=progress(hopAt,sitAt-hopAt), leap=progress(springAt,landAt-springAt);
    const dip=arc(progress(sitAt,220)), push=arc(progress(springAt-130,180));
    const lift=ease(progress(125,485))*(1-ease(jump));
    const underfoot=ease(jump)*(1-ease(progress(springAt,200)));
    const lean=ease(progress(0,490))*(1-ease(progress(hopAt+20,370)));
    const rise=width*(-.444*lift+.016*wiggle+duck*underfoot+.055*dip+.04*push-.018*squeeze);
    slide.style.translate=(spot-center)*lean+'px '+(rise+(shelf-rim)*lean)+'px';
    const seat=crown.getBoundingClientRect();
    const tuckX=mix(start,spot,pull)+size*.075*wiggle;
    const tuckY=mix(birdBox.bottom,shelf-width*.019,pull)
      -width*(.08*arc(pull)+.017*squeeze+.024*Math.abs(wiggle));
    const run=progress(landAt,720);
    const stride=Math.abs(Math.sin(run*Math.PI*5))*(1-run*.55);
    x=mix(tuckX,seat.left,ease(jump))+exit*width*.29*arc(jump);
    feet=mix(tuckY,seat.top,jump)-width*.48*arc(jump);
    if(t>=springAt){
      x=mix(seat.left,center+exit*landing,leap)+exit*(distance-landing)*run*(2-run);
      feet=mix(seat.top,ground,leap)-width*.39*arc(leap)-size*.119*stride;
    }
    const face=t<hopAt-85?-near:exit;
    const squash=.075*squeeze+.045*wiggle+.12*arc(progress(hopAt-150,150))+
      .135*dip+.1*push+.11*arc(progress(landAt,105));
    const glance=arc(progress(sitAt+240,395));
    const tilt=wiggle*14+exit*(-13*Math.sin(jump*2*Math.PI)-5*glance+8*arc(leap)+5*stride);
    chick.style.transform='translate('+x+'px,'+feet+'px) translate(-50%,-100%) rotate('+tilt+
      'deg) scale('+face*(1+squash)+','+(1-squash)+')';
    shadow.style.transform='translate('+x+'px,'+ground+'px) translate(-50%,-50%) scale('+(1-stride*.27)+')';
    shadow.style.opacity=String(1-ease(progress(90,185))+ease(progress(landAt-135,135)));

    arms.forEach(({side,pose},i)=>{
      const lead=side===near;
      const close=lead?ease(progress(0,235)):ease(progress(188,342));
      const open=ease(progress(hopAt+20,370));
      const amount=close*(1-open);
      const home=homes[i];
      // The leading paw hooks the outside first. Follow the chick's lower
      // sides through the wiggle, then open both paws as it springs up.
      const gap=size*(.465-.035*squeeze);
      const gripX=(lead?tuckX:mix(start,spot,pull))+side*gap;
      const px=mix(home.x,gripX,amount)+side*width*.05*arc(open);
      const py=mix(home.y,tuckY-size*.25,amount)-width*.043*arc(open);
      const show=ease(amount/.55);
      pose(px,py,-side*(10*pull-17*arc(open))+wiggle*5,show,.81+.19*amount);
      grips[i].style.opacity=String(1-show);
    });
    return {x,y:feet-size*.48};
  }
  return {
    frame,
    get done(){return t>=landAt+1350},
    release(){
      overlay.remove();
      crown.remove();
      bird.classList.remove('carried');
      for(const grip of grips)grip.style.removeProperty('opacity');
      slide.style.removeProperty('translate');
      delete cat.dataset.catch;
      cat.dataset.mood='watch';
      cat.dataset.mouth='smile';
      return {x,feet};
    }
  };
}
