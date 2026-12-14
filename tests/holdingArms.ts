import { expect, type Locator } from '@playwright/test';

// Sample the whole pose in a single frame. Both the mouse and the yarn can
// move between round trips to the browser.
export async function expectHoldingArms(scene:Locator, subject:string) {
  const pose=await scene.evaluate((root,selector)=>{
    const item=root.querySelector<HTMLElement>(selector)!;
    const box=item.getBoundingClientRect();
    const visible=(el:Element)=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    const arms=Array.from(root.querySelectorAll<HTMLImageElement>('img.hold-arm')).filter(visible);
    const grips=Array.from(root.querySelectorAll('.idle .grip,.catch-paw')).filter(visible);
    const mid=box.left+box.width/2;
    const coat=root.querySelector('.idle .fur,.pat>img:first-child')!;
    // The art normally lets pointer events through. Enable hit testing just
    // for this sample so a paw behind the object cannot pass on bounds alone.
    const parts=[item,...arms];
    const events=parts.map(el=>el.style.pointerEvents);
    try {
      parts.forEach(el=>el.style.pointerEvents='auto');
      const sides=arms.map(arm=>{
        const r=arm.getBoundingClientRect();
        const side=r.left+r.width/2<mid ? -1 : 1;
        const inFront=[.56,.7,.82].some(y=>[.2,.32,.4].some(x=>{
          const stack=document.elementsFromPoint(mid+side*x*box.width,box.top+y*box.height);
          return stack.includes(arm) && stack.indexOf(arm)<stack.indexOf(item);
        }));
        return {side,inFront,loaded:arm.naturalHeight>2*arm.naturalWidth && new URL(arm.currentSrc).pathname==='/assets/studio/neko-hold.webp'};
      }).sort((a,b)=>a.side-b.side);
      return {sides,grips:grips.length,coat:getComputedStyle(coat).clipPath};
    } finally {
      parts.forEach((el,i)=>el.style.pointerEvents=events[i]);
    }
  },subject);
  expect(pose).toEqual({grips:0,coat:'none',sides:[
    {side:-1,inFront:true,loaded:true},
    {side:1,inFront:true,loaded:true},
  ]});
}

export async function expectRestingPaws(scene:Locator) {
  await expect.poll(()=>scene.evaluate(root=>{
    const visible=(el:Element)=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    return {
      arms:Array.from(root.querySelectorAll('.hold-arm')).filter(visible).length,
      grips:Array.from(root.querySelectorAll('.idle .grip,.catch-paw')).filter(visible).length,
    };
  })).toEqual({arms:0,grips:2});
}
