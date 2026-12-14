import { test, expect } from '@playwright/test';

test('garden weather responds to touch, keyboard and a moving sunbeam',async({page})=>{
  await page.goto('/#neko-garden');
  const board=page.locator('.studio-stage');
  await page.locator('button[data-sky=sun]').click();
  const sun=board.locator('.tend');
  const b=(await sun.boundingBox())!;
  await page.mouse.move(b.x+b.width*.6,b.y+b.height*.32);
  await page.mouse.down();
  await page.mouse.move(b.x+b.width*.26,b.y+b.height*.6,{steps:5});
  await page.mouse.up();
  const kitten=board.locator('.cg-spot');
  await expect(kitten).toHaveClass(/asleep/);
  await expect(kitten.locator('.mitt')).toHaveCount(2);
  await expect(board.locator('img[src$="/loaf.webp"],img[src$="/sleep.webp"]')).toHaveCount(0);
  expect(await kitten.evaluate(el=>parseFloat((el as HTMLElement).style.left))).toBeLessThan(31);
  await sun.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(()=>kitten.evaluate(el=>parseFloat((el as HTMLElement).style.left))).toBeGreaterThan(33);
  await page.locator('button[data-sky=rain]').click();
  await sun.press('Enter');
  await expect(board.locator('.cg-umbrella')).toBeVisible();
  await expect(board.locator('.cg-drop')).toHaveCount(46);
  await page.locator('button[data-sky=night]').click();
  await sun.press('Enter');
  await expect(board.locator('.cg-candle')).toBeVisible();
  await expect.poll(()=>board.locator('.cg-friend').evaluate(el=>parseFloat((el as HTMLElement).style.left))).toBeGreaterThan(63);
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);
});

test('all stories load as stills and closing the book cancels the scene',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-leaf=collection] [data-garden]').click();
  const stories=page.locator('button[data-story]');
  await expect(stories).toHaveCount(8);
  for(const button of await stories.all()){
    const id=await button.getAttribute('data-story');
    await button.click();
    const film=page.locator('.short-film[data-short="'+id+'"]');
    await expect(film).toHaveCSS('visibility','visible');
    expect(await film.locator('img').evaluateAll(items=>items.every(el=>(el as HTMLImageElement).naturalWidth>0))).toBe(true);
    await expect(page.locator('.short-film')).toHaveCount(1);
    if(id==='copy'){
      await expect(film.locator('.mm-rump + .short-costume + .mm-far')).toHaveCount(1);
      const looksLeft=await film.locator('.mumo').evaluate(el=>
        el.querySelector('.mm-snout')!.getBoundingClientRect().left<el.querySelector('.mm-tail')!.getBoundingClientRect().left);
      expect(looksLeft).toBe(true);
    }
  }
  await page.locator('[data-sheet=arcade]').click();
  await expect(page.locator('.short-film')).toHaveCount(0);
  await expect(page.locator('[data-game]')).toHaveCount(15);
  expect(await page.locator('.sticker-book').evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThan(3);
});
test('patting calms Neko, Mumo gains confidence and forgetting preserves stickers',async({page})=>{
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=play]').click();
  for(let i=0;i<3;i++)await page.locator('[data-pat]').click();
  await expect(page.locator('[data-friends]')).toContainText('cuddly');
  await expect(page.locator('[data-friends]')).toContainText('gentle');
  await page.goto('/team/#neko-garden');
  const caption=page.locator('.garden-friends');
  await expect(caption).toContainText('cuddly');
  await page.locator('button[data-sky=night]').click();
  for(let i=0;i<4;i++)await page.locator('.tend').press('Enter');
  await expect(caption).toContainText('bold');
  await expect(caption).toContainText('jealous');
  await page.locator('.garden-memory input').uncheck();
  await expect(caption).not.toContainText('jealous');
  await expect(page.locator('[data-book-progress]')).toContainText('1 of 7');
  await page.reload();
  await expect(page.locator('.garden-memory input')).not.toBeChecked();
  expect(await page.evaluate(()=>localStorage.getItem('nekocode.friends.v1'))).toBe('off');
});

test('a long return earns one welcome, focus and reduced motion dismiss surprises',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{
    if(!localStorage.getItem('nekocode.friends.v1'))localStorage.setItem('nekocode.friends.v1',JSON.stringify({seen:Date.now()-3*86400000}));
  });
  await page.goto('/');
  const welcome=page.locator('.ledge-story [data-short=welcome]');
  await expect(welcome).toBeVisible({timeout:8500});
  await expect(welcome.locator('.mumo')).toBeVisible();
  await expect(welcome.locator('.short-sign,img[src$="/sign.webp"]')).toHaveCount(0);
  await page.locator('.book-launch').click();
  await expect(welcome).toHaveCount(0);
  await page.keyboard.press('Escape');
  // Simulate leaving the app and coming back without waiting for a real tab switch.
  await page.evaluate(()=>{
    let hidden=true;
    Object.defineProperty(document,'hidden',{get:()=>hidden,configurable:true});
    const clock=Date.now;
    Date.now=()=>clock()-5000;document.dispatchEvent(new Event('visibilitychange'));
    hidden=false;Date.now=clock;document.dispatchEvent(new Event('visibilitychange'));
  });
  const caught=page.locator('.ledge-story [data-short=caught]');
  await expect(caught).toBeVisible();
  await test.step('Mumo clears the viewport before the yarn scene lowers',async()=>{
    await expect(caught).toHaveCSS('overflow-x','visible');
    const clearance=await caught.locator('.short-stage').evaluate(stage=>{
      const end=Number(stage.getAnimations()[0].effect!.getTiming().duration)-560;
      for(const a of stage.getAnimations({subtree:true})){
        if(a instanceof CSSAnimation)continue;
        a.pause();
        a.currentTime=end;
      }
      return Math.min(...['.mumo','.mm-tip'].map(s=>stage.querySelector(s)!.getBoundingClientRect().left))-innerWidth;
    });
    expect(clearance).toBeGreaterThanOrEqual(0);
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.ledge-story')).toHaveCount(0);
});
