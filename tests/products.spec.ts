import {test,expect} from '@playwright/test';

test('Chickubo has an accessible tour, a full flock and opt-in sound',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/apps/chickubo/');
  await expect(page.getByRole('heading',{level:1})).toHaveAccessibleName('Chickubo: Cozy Chicken Farm');
  await expect(page.locator('[data-pause]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-sound]')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('audio').first()).toHaveJSProperty('paused',true);
  await expect(page.locator('a[href*="id6820598481"]')).toHaveCount(2);
  const spacing=await page.evaluate(()=>{
    const logo=document.querySelector('.barn h1 img')!.getBoundingClientRect();
    const first=document.querySelector('.barn-links')!.getBoundingClientRect();
    return first.top-logo.bottom;
  });
  expect(spacing).toBeGreaterThan(0);
  for (const [i,label] of ['Coop','Fields','Hatchery'].entries()){
    await page.getByRole('button',{name:label,exact:true}).click();
    await expect(page.locator('[data-view]').nth(i)).toBeVisible();
    await expect(page.locator('[data-story]').nth(i)).toBeVisible();
  }
  const eggs=page.locator('[data-hatch]');
  await eggs.first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.progress-row output')).toContainText('1 of 8');
  await page.keyboard.press('Enter');
  await expect(page.locator('.progress-row output')).toContainText('1 of 8');
  for(const egg of (await eggs.all()).slice(1)) await egg.click();
  await expect(page.locator('.progress-row output')).toContainText('8 of 8');
  await expect(page.getByRole('button',{name:'Silkie'})).toBeVisible();
  await page.locator('[data-reset]').click();
  await expect(eggs.first()).toBeFocused();
  await expect(page.locator('.progress-row output')).toContainText('0 of 8');
  await expect(page.locator('[data-tone="egg_crack"]')).toHaveJSProperty('paused',true);
  await expect(page.locator('.paw-print')).toHaveCount(0);
});

test('drink and flashcard samples stay local and can be replayed',async({page})=>{
  await page.goto('/apps/beanbop/');
  await page.getByRole('button',{name:'+ Coffee'}).click();
  await page.getByRole('button',{name:'+ Water'}).click();
  await expect(page.locator('[data-log] output')).toHaveText('Coffee × 1 · Water × 1');
  await page.locator('[data-undo]').click();
  await expect(page.locator('[data-log] output')).toHaveText('Coffee × 1');
  await page.reload();
  await expect(page.locator('[data-undo]')).toBeDisabled();
  await page.goto('/apps/flipfocus/');
  const out=page.locator('[data-deck] output');
  await expect(out).toContainText('Pusa');
  await page.getByRole('button',{name:'Flip the flashcard'}).click();
  await expect(out).toContainText('Cat');
  await page.locator('[data-next]').click();
  await expect(out).toContainText('Kape');
  await expect(page.locator('[data-card]:visible .back')).toBeHidden();
  await expect(page.locator('.paw-print')).toHaveCount(0);
});

test('product guides have studio navigation and fit the viewport',async({page})=>{
  for(const path of ['chickubo/support','beanbop/privacy','flipfocus/terms','flipfocus/pricing','flipfocus/report-bug']){
    await page.goto('/apps/'+path+'/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('body')).toHaveClass(/studio-page/);
    await expect(page.locator('.nav-links [aria-current]')).toHaveText(path.startsWith('chickubo')?'Games':'Apps');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),path).toBeTruthy();
  }
});
