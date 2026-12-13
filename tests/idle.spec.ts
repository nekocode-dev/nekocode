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

test('drag Mumo across the page, tease Neko up high, then release for a chase',async({page})=>{
  const cat=await quiet(page,true);
  const visit=page.locator('.mouse-visit');
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await page.clock.runFor(32);
  await page.clock.fastForward(2100);
  const body=visit.locator('.mm-rump');
  const start=(await body.boundingBox())!;
  const {width,height}=page.viewportSize()!;
  const catX=()=>cat.evaluate(c=>c.getBoundingClientRect().left);
  const initial=await catX();
  await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
  await page.mouse.down();
  const x=width*.87,y=height*.36;
  await page.mouse.move(x,y);
  await expect(visit).toHaveAttribute('data-play','held');
  await page.clock.resume();
  await expect.poll(catX,{timeout:7000}).toBeGreaterThan(initial+width*.12);
  await expect(cat).toHaveAttribute('data-swat','right',{timeout:6500});
  const held=(await body.boundingBox())!;
  expect(Math.abs(held.x+held.width/2-x)).toBeLessThan(14);
  expect(Math.abs(held.y+held.height/2-y)).toBeLessThan(14);
  await page.mouse.move(width*.13,height*.4);
  await expect.poll(catX,{timeout:7000}).toBeLessThan(width*.4);
  await expect(visit).toHaveAttribute('data-play','held');
  await page.evaluate(()=>{ Math.random=()=>.9; }); // Take the dodge branch.
  await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('.mouse-visit')?.getAttribute('data-play')==='run');
  await page.waitForFunction(()=>document.querySelector('.mouse-visit[data-play=dodge]') &&
    document.querySelector('.idle[data-swat]'),null,{timeout:6800});
  await expect(visit).toHaveCount(0,{timeout:6000});
  await expect(page.locator('.paw-tap,.paw-print')).toHaveCount(0);
  expect(await page.evaluate(()=>scrollY)).toBe(0);
});

test('Neko catches Mumo in both paws, then looks puzzled when Mumo wriggles free',async({page})=>{
  const cat=await quiet(page,true);
  const visit=page.locator('.mouse-visit');
  await expect(cat).toHaveAttribute('data-chase','mumo');
  await page.clock.runFor(32);
  await page.clock.fastForward(2100);
  const body=visit.locator('.mm-rump');
  const start=(await body.boundingBox())!;
  const {width,height}=page.viewportSize()!;
  await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
  await page.mouse.down();
  await page.mouse.move(width*.17,height*.62);
  await expect(visit).toHaveAttribute('data-play','held');
  await page.mouse.up();
  await page.clock.resume();
  await page.waitForSelector('.mouse-visit[data-play=caught]',{timeout:8500});
  await expect(cat).toHaveAttribute('data-mood','caught');
  const [left,mouse,right]=await page.evaluate(()=>
    ['.idle .grip[data-cheek=left]','.mouse-visit .mm-rump','.idle .grip[data-cheek=right]'].map(selector=>{
      const r=document.querySelector(selector)!.getBoundingClientRect();
      return {mid:r.left+r.width/2,left:r.left,right:r.right,top:r.top,bottom:r.bottom};
    }));
  expect(left.mid).toBeLessThan(mouse.mid);
  expect(right.mid).toBeGreaterThan(mouse.mid);
  expect(left.right).toBeGreaterThan(mouse.left);
  expect(right.left).toBeLessThan(mouse.right);
  expect(Math.max(left.top,right.top)).toBeLessThan(mouse.bottom);
  await page.waitForSelector('.mouse-visit[data-play=wiggle]');
  const turn=await body.evaluate(el=>el.closest<HTMLElement>('.mumo')!.style.transform);
  await page.waitForFunction(last=>{
    const actor=document.querySelector<HTMLElement>('.mouse-visit[data-play=wiggle] .mumo');
    return actor && actor.style.transform!==last;
  },turn);
  await page.waitForSelector('.mouse-visit[data-play=escape]');
  await expect(cat).toHaveAttribute('data-mood','missed');
  await expect(cat.locator('.puzzle')).toBeVisible();
  await expect.poll(async()=>Math.abs((await body.boundingBox())!.x-mouse.left)).toBeGreaterThan(mouse.right-mouse.left);
  await expect(visit).toHaveCount(0,{timeout:5500});
  await expect(page.locator('.cradling')).toHaveCount(0);
});

test('the idle tag catch lets the player rescue Mumo and restores both grips',async({page})=>{
  await page.goto('/team/');
  await page.evaluate(()=>{
    sessionStorage.setItem('nekocode.mumo.visits',JSON.stringify({last:'leap',bag:['tag']}));
    window.dispatchEvent(new Event('mumo-call'));
  });
  const visit=page.locator('.mouse-visit');
  await expect(visit).toHaveAttribute('data-scene','tag');
  await page.waitForSelector('.mouse-visit[data-play=caught]',{timeout:7200});
  const box=(await visit.locator('.mm-rump').boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(172,120);
  await expect(visit).toHaveAttribute('data-play','held');
  await expect(page.locator('.idle')).not.toHaveClass(/cradling/);
  await expect(page.locator('.idle')).toHaveAttribute('data-mood','watch');
  await expect(page.locator('.idle .grip')).toHaveCount(2);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.mouse.up();
  await expect(page.locator('.mouse-visit,.idle')).toHaveCount(0);
});

test('a paper chase can be grabbed, caught again mid-fall and dismissed',async({page})=>{
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('neko-paper',{detail:true})));
  const visit=page.locator('.paper-dash');
  await expect(visit).toHaveClass(/can-drag/);
  await page.clock.runFor(40);
  await page.clock.fastForward(1100);
  for(let i=0;i<2;i++) {
    const r=(await visit.locator('.mm-rump').boundingBox())!;
    await page.mouse.move(r.x+r.width/2,r.y+r.height/2);
    await page.mouse.down();
    await page.mouse.move(180,110+i*90);
    await expect(visit).toHaveAttribute('data-play','held');
    await expect(visit.locator(':scope > img')).toHaveCount(0);
    if(!i) {
      await page.mouse.up();
      await page.clock.runFor(80);
      await expect(visit).toHaveAttribute('data-play','fall');
    }
  }
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.can-drag,.idle,.paper-dash')).toHaveCount(0);
});
