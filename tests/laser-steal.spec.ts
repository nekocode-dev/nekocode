import {test,expect,type Page,type Locator} from '@playwright/test';

const visit='.mouse-visit[data-scene=laser]';
const cat='.neko-peek.idle';
const center=(node:Locator)=>node.evaluate(el=>{
  const r=el.getBoundingClientRect();
  return {x:r.left+r.width/2,y:r.top+r.height/2};
});

async function laser(page:Page){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/#neko-arcade');
  await page.locator('[data-game=laser]').click();
  await page.getByRole('button',{name:'Watch on ledge'}).click();
  const scene=page.locator(visit);
  const pen=scene.locator('.ledge-prop'),dot=scene.locator('.ledge-dot');
  const mouse=scene.locator('.mm-rump');
  await page.waitForFunction(()=>document.querySelector<HTMLElement>('.ledge-dot')?.style.opacity==='1',null,{timeout:6500});
  const {width,height}=page.viewportSize()!;
  const head=await page.locator(cat).evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  const fromLeft=(await center(mouse)).x<width/2;
  const near=width*(fromLeft ? .12 : .88),far=width-near;
  const y=height-head*.57;
  async function grab(x:number){
    const grip=await center(pen);
    await page.mouse.move(grip.x,grip.y);
    await page.mouse.down();
    await page.mouse.move(x,y,{steps:5});
    await expect(scene).toHaveAttribute('data-laser','held');
    await expect(scene).not.toHaveAttribute('data-play','held');
  }
  return {scene,mouse,pen,dot,width,near,far,y,grab};
}

test('steal the pointer, tease Neko and let Mumo run over to claim it again',async({page})=>{
  const {scene,mouse,pen,dot,width,near,far,y,grab}=await laser(page);
  const direction=Math.sign(far-near);
  await grab(near);
  const first=await center(dot);
  await page.mouse.move(far,y,{steps:10});
  await expect.poll(async()=>direction*((await center(dot)).x-first.x)).toBeGreaterThan(width*.2);
  await page.waitForFunction(dir=>{
    const head=document.querySelector<HTMLElement>('.neko-peek.idle');
    return head && dir*parseFloat(head.style.getPropertyValue('--look-x'))>0;
  },direction);
  await page.waitForFunction(()=>document.querySelector('.neko-peek.idle[data-swat]'),null,{timeout:7200});
  await expect(scene).toHaveAttribute('data-laser','held');
  await expect(page.locator(cat+' img.grip[src*="/neko-grip-"]')).toHaveCount(2);
  expect(await page.locator(cat+' .idle-reach .limb').evaluate(el=>
    getComputedStyle(el,'::before').backgroundImage)).toContain('neko-reach.webp');
  const start=(await center(mouse)).x;
  const drop=(await center(pen)).x;
  await page.mouse.up();
  // Observe a frame on the way to the pointer. Teleporting to it should fail.
  await page.waitForFunction(({start,drop})=>{
    const m=document.querySelector('.mouse-visit[data-laser=fetch] .mm-rump')?.getBoundingClientRect();
    if(!m)return false;
    const progress=(m.left+m.width/2-start)/(drop-start);
    return progress>.08 && progress<.95;
  },{start,drop},{timeout:4000});
  await page.waitForFunction(()=>document.querySelector('.mouse-visit[data-laser=returned]'),null,{timeout:4000});
  const body=(await mouse.boundingBox())!;
  expect(Math.abs((await center(pen)).x-body.x-body.width/2)).toBeLessThan(body.width*1.5);
  await expect(dot).toHaveCSS('opacity','1');
  await expect(page.locator('.paw-tap,.paw-print')).toHaveCount(0);

  await grab(near);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator(visit+','+cat+',.ledge-dot')).toHaveCount(0);
});

test('cancelling a laser drag releases the pointer and reduced motion clears the visit',async({page})=>{
  const {scene,pen,far,grab}=await laser(page);
  // Mouse pointer IDs vary across engines. Cancel the active drag.
  await page.evaluate(()=>document.addEventListener('pointerdown',e=>{
    document.body.dataset.penId=String(e.pointerId);
  },{capture:true,once:true}));
  await grab(far);
  const pointerId=Number(await page.locator('body').getAttribute('data-pen-id'));
  await pen.dispatchEvent('pointercancel',{pointerId,pointerType:'mouse',isPrimary:true});
  await expect(scene).not.toHaveAttribute('data-laser','held');
  await page.mouse.up();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator(visit+','+cat+',.ledge-prop,.ledge-dot')).toHaveCount(0);
});

test('the arcade pointer can be taken back during a run and Mumo finishes the last pickup',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/#neko-arcade');
  await page.locator('[data-game=laser]').click();
  const board=page.locator('.arc-board.laser');
  const pen=board.locator('.toy-laser');
  await expect(board).toHaveAttribute('data-pointer','mumo');
  await expect(board.locator('img.mitt[src*="/neko-grip-"]')).toHaveCount(2);
  const r=(await board.boundingBox())!;
  const grab=async(x:number)=>{
    const point=await center(pen);
    await page.mouse.move(point.x,point.y);
    await page.mouse.down();
    await page.mouse.move(r.x+x*r.width,r.y+r.height*.48,{steps:5});
    await expect(board).toHaveAttribute('data-pointer','held');
  };
  await grab(.17);
  await page.mouse.up();
  // Let the falling barrel reach the floor while Mumo is still running.
  // Otherwise a slow mouse-down can hit the empty spot above the bounce.
  await page.waitForFunction(()=>{
    const board=document.querySelector('.laser[data-pointer=fetch]');
    if(!board?.querySelector('.mumo.running'))return false;
    const field=board.getBoundingClientRect();
    const barrel=board.querySelector('.laser-grip')!.getBoundingClientRect();
    return barrel.top+barrel.height/2>field.top+field.height*.80;
  });
  await grab(.7);
  await page.mouse.up();
  await expect(board).toHaveAttribute('data-pointer','mumo');
  await expect(page.locator('.arc-message')).toContainText('got it back');
  await expect(board.locator('.mumo')).not.toHaveClass(/running/);
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);
});
