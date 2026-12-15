import {test,expect,type Page} from '@playwright/test';
import {expectPilotSeat} from './pilotSeat';

async function launch(page:Page,boarding=false){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('neko-toy',{detail:'plane'})));
  const flight=page.locator('.mouse-visit[data-scene=plane]');
  // Grab at boarding while the wing is steady. The automatic flight begins
  // half a second later and accelerates away from the takeoff point.
  await page.waitForFunction(state=>document.querySelector('.mouse-visit[data-scene=plane]'+state),
    boarding?'[data-boarded]':'[data-flight=aloft]',{timeout:8500});
  return flight;
}

async function steer(page:Page,touch:boolean){
  // Playwright's touchscreen API only taps. Use real touch input on mobile Chromium.
  const session=touch ? await page.context().newCDPSession(page) : undefined;
  await page.clock.install();
  const flight=await launch(page,true);
  const wing=flight.locator('.ledge-prop');
  const wingX=()=>wing.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left+r.width/2;
  });
  const {width,height}=page.viewportSize()!;
  async function grab(){
    // Keep the wing at its measured position between input commands on slow
    // devices. Resume immediately after pointerdown, before steering or flicks.
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+500)));
    const r=(await wing.boundingBox())!;
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(session)await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    else {await page.mouse.move(x,y);await page.mouse.down()}
    await page.clock.resume();
  }
  async function move(x:number,y:number){
    if(session)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
    else await page.mouse.move(x,y);
  }
  async function release(){
    if(session)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.mouse.up();
  }
  await grab();
  await move(width*.72,height*.36);
  await expect(flight).toHaveAttribute('data-flight','held');
  await expect(flight).not.toHaveAttribute('data-play','held');
  await expect.poll(wingX).toBeGreaterThan(width*.6);
  await expect(flight.locator('.mm-rump')).toBeInViewport();
  await expectPilotSeat(flight);
  return {flight,wing,wingX,width,height,grab,move,release};
}

test('steer the wing into paw range and flick the plane away with Mumo aboard',async({page,browserName,hasTouch})=>{
  const {flight,wing,wingX,width,height,move,release}=await steer(page,browserName==='chromium' && hasTouch);
  const head=await page.locator('.neko-peek.idle').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  // Let any automatic takeoff swat finish before the player's low pass.
  await expect(page.locator('.neko-peek.idle[data-swat]')).toHaveCount(0);
  await move(width*.26,height-head*.45);
  await expect.poll(wingX).toBeLessThan(width*.4);
  await page.waitForFunction(()=>document.querySelector('.neko-peek.idle[data-swat]'),null,{timeout:7000});
  await expect(flight).toHaveAttribute('data-flight','held');
  await expect(wing).toBeInViewport();
  await move(width*.39,height*.76);
  await move(width*.55,height*.64);
  await release();
  await expect(flight).toHaveAttribute('data-flight','gliding');
  await expect(page.locator('.empty-glider')).toHaveCount(0);
  await expect(flight).toHaveCount(0,{timeout:12500});
  await expect(page.locator('.ledge-wind,.paw-tap,.paw-print')).toHaveCount(0);
  expect(await page.evaluate(()=>scrollY)).toBe(0);
});

test('a released glider can be grabbed again and dismissed mid-drag',async({page,browserName,hasTouch})=>{
  const {flight,width,height,grab,move,release}=await steer(page,browserName==='chromium' && hasTouch);
  await move(width*.5,height*.45);
  // Let go at rest so the second grab targets a slow glide.
  await page.waitForTimeout(150);
  await release();
  await expect(flight).toHaveAttribute('data-flight','gliding');
  await grab();
  await move(width*.7,height*.66);
  await expect(flight).toHaveAttribute('data-flight','held');
  await expect(flight.locator('.mm-rump')).toBeInViewport();
  await page.keyboard.press('Escape');
  await release();
  await expect(page.locator('.mouse-visit,.neko-peek.idle,.ledge-wind,.empty-glider')).toHaveCount(0);
});

test('the paper plane crosses the viewport, takes a gust and keeps flying on scroll',async({page})=>{
  const flight=await launch(page);
  await expect(flight.locator('svg.ledge-wind path')).toHaveCount(2);
  // Track the whole pass since either side can be the first turn.
  const route=await flight.evaluateHandle(el=>{
    const rider=el.querySelector('.mm-rump')!;
    const seen={left:false,right:false,high:false};
    function sample(){
      if(!rider.isConnected)return;
      const box=rider.getBoundingClientRect();
      const x=(box.left+box.width/2)/innerWidth;
      seen.left ||= x<.35;
      seen.right ||= x>.65;
      seen.high ||= box.top+box.height/2<innerHeight*.4;
      if(!seen.left || !seen.right || !seen.high)requestAnimationFrame(sample);
    }
    sample();
    return seen;
  });
  await page.mouse.click(8,205);
  await expect(flight).toHaveAttribute('data-gust','1');
  await page.evaluate(()=>scrollBy(0,120));
  await page.waitForFunction(()=>scrollY>0);
  await page.waitForFunction(r=>r.high,route,{timeout:8000});
  await page.waitForFunction(r=>r.left && r.right,route,{timeout:12000});
  await expect(flight.locator('.mm-rump')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mouse-visit,.neko-peek.idle,.ledge-wind')).toHaveCount(0);
});

test('taking Mumo off the plane lets the empty glider drift away',async({page})=>{
  await page.clock.install();
  const flight=await launch(page);
  // Freeze the midair pose while the automation moves the real pointer.
  // On slow mobile runs the rider can otherwise fly past between commands.
  await page.waitForFunction(()=>{
    const r=document.querySelector('.mouse-visit .mm-rump')?.getBoundingClientRect();
    return r && r.bottom<innerHeight*.62 && r.left>0 && r.right<innerWidth;
  },null,{timeout:8000});
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+500)));
  const box=(await flight.locator('.mm-rump').boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.clock.resume();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2+90);
  await page.waitForFunction(()=>document.querySelector('.empty-glider'),null,{timeout:3200});
  await expect(flight).toHaveAttribute('data-play','held');
  await expect(flight.locator('.mumo-toy')).toHaveCount(0);
  await expect(page.locator('.empty-glider')).toHaveCount(0,{timeout:4000});
  await expect(flight.locator('.mm-rump')).toBeInViewport();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.mouse-visit,.neko-peek.idle,.ledge-wind,.empty-glider')).toHaveCount(0);
});
