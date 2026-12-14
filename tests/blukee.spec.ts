import { expect, test } from '@playwright/test';

test('Blukee is linked, indexed and shows real gameplay in all three views',async({page})=>{
  await page.goto('/games/');
  await expect(page.locator('#neko-loading')).toBeHidden();
  await page.getByRole('link',{name:'Explore Blukee'}).click();
  await expect(page).toHaveURL(/\/apps\/blukee\/$/);
  await expect(page.locator('h1')).toHaveAccessibleName('Blukee');
  await expect(page.locator('.nav-link[href="/games"]')).toHaveAttribute('aria-current','location');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://nekocode.dev/apps/blukee/');
  const game=await page.locator('script[type="application/ld+json"]').evaluate(el=>
    JSON.parse(el.textContent!).find((item:{'@type':string})=>item['@type']==='VideoGame'));
  expect(game.name).toBe('Blukee');
  expect(game.screenshot).toHaveLength(6);
  for(const id of ['classic','adventure','pet']) {
    await page.locator('[data-mode='+id+']').click();
    await expect(page.locator('.blu-pair:visible')).toHaveAttribute('id','shots-'+id);
    const shot=page.locator('.blu-pair:visible .blu-shot').last();
    await shot.click();
    const preview=page.locator('.blu-lightbox img');
    await expect(preview).toBeVisible();
    await preview.evaluate((el:HTMLImageElement)=>el.decode());
    await expect(preview).toHaveAttribute('src',(await shot.locator('img').getAttribute('src'))!);
    await page.keyboard.press('Escape');
    await expect(page.locator('.blu-lightbox')).toBeHidden();
  }
  await page.getByRole('link',{name:'Ask us about Blukee'}).click();
  await expect(page.locator('#subject')).toHaveValue('Blukee');
});

test('drag, correct a miss, clear the board, hatch, replay and save the sticker',async({page})=>{
  await page.goto('/apps/blukee/');
  await page.getByRole('link',{name:'Play the preview'}).click();
  const goal=page.locator('.blu-goal'),piece=page.locator('.blu-piece');
  await expect(page).toHaveURL(/#play$/);
  await page.waitForFunction(()=>document.querySelector('#play')!.getBoundingClientRect().top<102);
  await piece.scrollIntoViewIfNeeded();
  const tiles=page.locator('.blu-cell img');
  await expect(tiles).toHaveCount(8);
  await piece.dragTo(page.locator('.blu-cell').nth(18));
  await expect(page.locator('[data-hint]')).toContainText('Almost');
  await expect(tiles).toHaveCount(8);
  await piece.dragTo(goal);
  await expect(page.locator('[data-score]')).toHaveText('3');
  await expect(tiles).toHaveCount(11);
  await goal.click();
  await expect(page.locator('[data-score]')).toHaveText('15');
  await expect(tiles).toHaveCount(5);
  const area=(await goal.boundingBox())!;
  const slot=(await page.locator('.blu-cell').nth(53).boundingBox())!;
  expect(Math.abs(area.y-slot.y)).toBeLessThan(2);
  expect(Math.abs(area.height-slot.height)).toBeLessThan(2);
  await goal.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-score]')).toHaveText('358');
  await expect(tiles).toHaveCount(0);
  await expect(page.locator('[data-combo]')).toHaveText('Combo ×2');
  await expect(page.locator('.blu-hatch')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('.blu-baby')).toBeVisible();
  await expect(page.locator('[data-book-count]').first()).toHaveText('1');
  await page.locator('.blu-again').click();
  await expect(tiles).toHaveCount(8);
  await expect(page.locator('[data-score]')).toHaveText('0');
  await page.reload();
  await page.locator('.book-launch').click();
  await expect(page.locator('.collectible[data-sticker=blukee]')).toHaveAttribute('data-owned','');
  await page.locator('[data-sheet=card]').click();
  await expect(page.locator('.sticker-book canvas')).toHaveAttribute('aria-label',/Blukee in the woods.*1 sticker/);
  await expect(page.locator('[data-save]')).toBeEnabled();
});

test('the preview fits small screens and works with reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/apps/blukee/');
  for (const width of [320,390,731,768,960,1440]) {
    await page.setViewportSize({width,height:810});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  for(let i=0;i<3;i++)await page.locator('.blu-goal').click();
  await page.locator('.blu-hatch').click();
  await expect(page.locator('.blu-baby')).toBeVisible();
  await expect(page.locator('.blu-leaves img').first()).toHaveCSS('animation-name','none');
});
