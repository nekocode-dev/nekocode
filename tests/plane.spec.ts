import {test,expect,type Page} from '@playwright/test';

async function launch(page:Page){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('neko-toy',{detail:'plane'})));
  const flight=page.locator('.mouse-visit[data-scene=plane]');
  await expect(flight).toHaveAttribute('data-flight','aloft',{timeout:8500});
  return flight;
}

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
  const flight=await launch(page);
  // Use a real pointer on the moving mouse, away from the takeoff animation.
  await page.waitForFunction(()=>{
    const r=document.querySelector('.mouse-visit .mm-rump')?.getBoundingClientRect();
    return r && r.bottom<innerHeight*.62 && r.left>0 && r.right<innerWidth;
  },null,{timeout:8000});
  const box=(await flight.locator('.mm-rump').boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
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
