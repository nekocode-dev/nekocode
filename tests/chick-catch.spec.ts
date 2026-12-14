import { test,expect,type Page } from '@playwright/test';

async function startCatch(page:Page){
  const phone=page.viewportSize()!.width<600;
  await page.setViewportSize(phone?{width:390,height:844}:{width:1152,height:768});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/apps/chickubo/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  const bird=page.locator('[data-neko-playmate]');
  await bird.evaluate((el,phone)=>{
    // Force the catch branch, approaching from opposite sides on phone and desktop.
    Math.random=()=>.5;
    el.getAnimations()[0].currentTime=phone?1000:4800;
  },phone);
  await page.clock.fastForward(8200);
  await page.clock.resume();
  await page.waitForSelector('.idle[data-catch=hold]',{state:'attached',timeout:11000});
  return bird;
}

test('Neko holds the chick in both paws, then it hops onto Neko and runs away',async({page})=>{
  const bird=await startCatch(page);
  await expect(page.locator('.idle .fur')).toHaveCSS('clip-path','none');
  // Sample short poses in the page so WebKit can observe the landing even on a slow run.
  const record=await bird.evaluateHandle(el=>{
    const original=el.querySelector('img')!;
    const size=el.getBoundingClientRect().width || document.querySelector('.held-chick')!.getBoundingClientRect().width;
    const result={held:false,wiggled:false,perched:false,ran:false,puzzled:false,jump:0,joined:0};
    const mid=(r:DOMRect)=>r.left+r.width/2;
    let first='',perchX:number|undefined,previous:number|undefined;
    function frame(){
      const cat=document.querySelector<HTMLElement>('.idle[data-chase=chick]');
      const phase=cat?.dataset.catch;
      const copy=document.querySelector<HTMLImageElement>('.chick-catch .held-chick');
      const box=(copy||original).getBoundingClientRect();
      if(phase==='hold' && copy?.naturalWidth){
        const arms=Array.from(document.querySelectorAll<HTMLImageElement>('.chick-catch .hold-arm'))
          .filter(img=>img.naturalHeight>2*img.naturalWidth && Number(getComputedStyle(img).opacity)>.5)
          .map(img=>img.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
        const [left,right]=arms;
        result.held ||= arms.length===2 && mid(left)<mid(box) && mid(right)>mid(box) &&
          left.right>box.left && right.left<box.right && Math.max(left.top,right.top)<box.bottom &&
          Math.min(left.bottom,right.bottom)>box.top;
      }
      if(phase==='wiggle' && copy){
        const pose=[box.x,box.y,box.width,getComputedStyle(copy).transform].join(',');
        first ||= pose;
        result.wiggled ||= first!==pose;
      }
      if(phase==='perch' && cat){
        const [l,r]=Array.from(cat.querySelectorAll('.ear'),ear=>ear.getBoundingClientRect());
        const fur=cat.querySelector('.fur')!.getBoundingClientRect();
        // Feet must settle on the tuft, not simply cross the gap between ears.
        if(mid(l)<mid(box) && mid(box)<mid(r) && Math.abs(mid(box)-mid(fur))<size*.2 &&
           Math.abs(box.bottom-(fur.top+fur.height*.19))<size*.12){
          result.perched=true;
          perchX=mid(box);
        }
      }
      if(perchX!==undefined && cat){
        result.ran ||= Math.abs(mid(box)-perchX)>size;
        const question=cat.querySelector('.puzzle')!;
        result.puzzled ||= cat.dataset.mood==='missed' ||
          (question.getBoundingClientRect().width>0 && Number(getComputedStyle(question).opacity)>.4);
      }
      // Compare the last overlay position with the first real walk frame,
      // then follow the handoff until the original walk has resumed.
      if(previous!==undefined && !el.classList.contains('watchful')){
        result.jump=Math.max(result.jump,Math.abs(mid(box)-previous)/size);
        if(!el.classList.contains('rejoining') && ++result.joined>=4)return;
      }
      previous=mid(box);
      requestAnimationFrame(frame);
    }
    frame();
    return result;
  });
  await page.waitForFunction(state=>state.joined>=4,record,{timeout:17000});
  const result=await record.jsonValue();
  expect(result).toMatchObject({held:true,wiggled:true,perched:true,ran:true,puzzled:true});
  expect(result.jump).toBeLessThan(.32);
  await expect(page.locator('.chick-catch')).toHaveCount(0);
  await expect.poll(()=>bird.evaluate(el=>el.getAnimations()[0].playState)).toBe('running');
});

test('Escape during the hold removes both arms and returns the chick to its walk',async({page})=>{
  const bird=await startCatch(page);
  await expect(page.locator('.chick-catch .hold-arm')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.neko-ledge,.chick-catch,.held-chick,.hold-arm')).toHaveCount(0);
  await expect(bird).not.toHaveClass(/watchful|rejoining/);
  await expect(bird.locator('img')).toBeVisible();
  await expect.poll(()=>bird.evaluate(el=>el.getAnimations()[0].playState)).toBe('running');
});
