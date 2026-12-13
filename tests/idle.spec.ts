import { test, expect, type Page } from '@playwright/test';

async function quiet(page: Page, fromLeft: boolean, path = '/team/') {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto(path);
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  await page.evaluate(left=>{ Math.random=()=>left ? .1 : .9; },fromLeft);
  await page.clock.fastForward(8200);
  const cat = page.locator('.neko-peek.idle');
  await expect(cat.locator('.nose')).toBeVisible();
  await expect(page.locator('.mouse-visit')).toHaveCount(0);
  // The idle timers use the JS clock. Finish the first CSS visit separately.
  await cat.locator('.grip').last().evaluate(paw=>paw.getAnimations()[0].finish());
  await expect(cat).toHaveCount(0);
  if (path==='/team/') {
    await page.clock.fastForward(11400);
  } else {
    // Leave a shell invitation open across the scheduled mouse entrance.
    await page.clock.fastForward(14200);
    await page.evaluate(()=>window.dispatchEvent(new Event('neko-shell')));
    await expect(page.locator('.side-guest')).toBeVisible();
    await page.clock.fastForward(2500);
    await expect(page.locator('.mouse-visit')).toHaveCount(0);
    await page.clock.fastForward(4100);
    await page.clock.fastForward(2100);
  }
  return cat;
}

test('Mumo visits on idle, clears Neko and dodges two swats within reach',async({page})=>{
  const left = page.viewportSize()!.width>600;
  const cat = await quiet(page,left);
  const runner = page.locator('.mouse-visit .mumo');
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await cat.evaluate(c=>{
    const actor = document.querySelector('.mouse-visit .mm-rump')!;
    const width = parseFloat(getComputedStyle(c).fontSize);
    const report = {sides:[] as string[],gap:0,first:0,last:0,floorGap:-Infinity,clearance:-Infinity,steps:false,miss:false};
    let previous = '';
    function record() {
      if (!actor.isConnected) {
        document.body.dataset.run = JSON.stringify(report);
        return;
      }
      const rect = actor.getBoundingClientRect();
      const x = rect.left+rect.width/2;
      const dx = Math.abs(x-c.getBoundingClientRect().left);
      const side = c.getAttribute('data-swat') || '';
      const startingSwipe = !previous && !!side;
      if (startingSwipe) {
        report.sides.push(side);
        report.gap = Math.max(report.gap,dx/width);
      }
      previous = side;
      if (dx<width*.22) {
        const ears = Array.from(c.querySelectorAll('.ear'),el=>el.getBoundingClientRect().top);
        report.clearance = Math.max(report.clearance,Math.min(...ears)-rect.bottom);
      }
      // Both wind-ups and the run between jumps must meet the viewport edge.
      if (startingSwipe || c.classList.contains('climbing')) {
        report.floorGap = Math.max(report.floorGap,innerHeight-rect.bottom);
      }
      report.steps ||= c.classList.contains('climbing');
      report.miss ||= c.getAttribute('data-mood')==='missed';
      report.first ||= x/innerWidth;
      report.last = x/innerWidth;
      requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  });
  await page.clock.resume();
  await expect(runner).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-run',/.+/,{timeout:17000});
  const result = JSON.parse((await page.locator('body').getAttribute('data-run'))!);
  expect(result.sides).toEqual(left ? ['left','right'] : ['right','left']);
  expect(result.gap).toBeLessThan(.9);
  expect(left ? result.first : 1-result.first).toBeLessThan(.09);
  expect(left ? result.last : 1-result.last).toBeGreaterThan(1);
  expect(result.clearance).toBeGreaterThan(0);
  expect(result.floorGap).toBeLessThanOrEqual(1);
  expect(result.miss && result.steps).toBe(true);
  await expect(page.locator('.side-guest')).toBeHidden();
  await expect(page.locator('.paper-dash')).toHaveCount(0);
  await expect(cat).toHaveCount(0,{timeout:7500});
});

test('the idle mouse slips away on pointer takeover and respects reduced motion',async({page})=>{
  const cat = await quiet(page,false);
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await page.clock.resume();
  await expect(cat).toHaveAttribute('data-escape','left',{timeout:8000});
  await page.mouse.move(40,120);
  await expect(cat).not.toHaveAttribute('data-chase',/./);
  await expect(page.locator('.mouse-visit')).toHaveCount(0);
  await expect(cat).toHaveClass(/tracking/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.fastForward(60000);
  await expect(page.locator('.idle,.mouse-visit')).toHaveCount(0);
});

test('Mumo visits between Chickubo chases and cancels cleanly on scroll',async({page})=>{
  await page.setViewportSize({width:1152,height:768});
  const cat = await quiet(page,true,'/apps/chickubo/');
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await expect(page.locator('.wander.watchful,.neko-ledge')).toHaveCount(0);
  await page.clock.resume();
  await expect(page.locator('.mouse-visit .mumo')).toBeInViewport({ratio:.18});
  await page.evaluate(()=>scrollBy(0,105));
  await expect(page.locator('.mouse-visit')).toHaveCount(0);
  await expect(cat.locator('.nose')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cat).toHaveCount(0);
});

test('Call Mumo rotates eight scenes across pages without repeating at a round boundary',async({page})=>{
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=play]').click();
  await page.locator('[data-mumo]').click();
  const visit=page.locator('.mouse-visit');
  await expect(visit).toHaveAttribute('data-scene','leap');
  await expect(page.locator('.sticker-book')).toBeHidden();
  const seen=['leap'];
  for(let i=1;i<=8;i++) {
    if (i===4) await page.goto('/team/');
    await page.evaluate(()=>window.dispatchEvent(new Event('mumo-call')));
    await expect(visit).toHaveCount(1);
    seen.push((await visit.getAttribute('data-scene'))!);
  }
  expect(new Set(seen.slice(0,8)).size).toBe(8);
  expect(seen[8]).not.toEqual(seen[7]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(visit).toHaveCount(0);
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=play]').click();
  await expect(page.locator('[data-mumo]')).toBeHidden();
});

test('greeting Mumo with a tap earns a heart and a goodbye peek',async({page})=>{
  const cat=await quiet(page,true);
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await page.clock.runFor(32);
  await page.clock.fastForward(2010);
  await page.locator('.mouse-visit .mm-rump').evaluate(el=>{
    const r=el.getBoundingClientRect();
    const args={clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true};
    document.body.dispatchEvent(new PointerEvent('pointermove',{...args,isPrimary:true,pointerType:'mouse'}));
    document.body.dispatchEvent(new MouseEvent('click',{...args,detail:1}));
  });
  await expect(page.locator('.mumo-hello')).toHaveAttribute('src',/heart/);
  await page.clock.resume();
  await expect(page.locator('.mouse-visit')).toHaveAttribute('data-goodbye','end',{timeout:14000});
  await expect(page.locator('.mouse-visit')).toHaveCount(0);
});
