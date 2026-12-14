import { expect, test } from '@playwright/test';

test('Mumo buys one fishball and the coin works again', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/apps/sarsa/');
  const scene=page.locator('[data-cameo=sarsa]');
  const coin=scene.locator('.cameo-key');
  await coin.focus();
  await page.keyboard.press('Enter');
  await expect(scene).toHaveAttribute('data-phase','done');
  await expect(scene.locator('.prop-plate')).toBeVisible();
  await expect(scene.locator('.one-ball')).toBeVisible();
  await expect(scene.locator('.mumo')).toHaveClass(/joy/);
  await expect(scene.locator('[data-cameo-note]')).toContainText('one fishball');
  await coin.click();
  await expect(scene.locator('.cameo-stage')).toHaveAttribute('data-mood','happy');
  await expect(page.locator('.paw-print')).toHaveCount(0);
});

test('four chicks follow Neko and farm pause settles the parade', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/apps/chickubo/');
  const scene=page.locator('[data-cameo=chickubo]');
  const birds=scene.locator('.little-chick');
  await expect(birds).toHaveCount(4);
  await scene.locator('button').click();
  await expect.poll(()=>birds.first().evaluate(el=>parseFloat((el as HTMLElement).style.left))).toBeLessThan(58);
  await page.locator('[data-pause]').click();
  await expect(scene).toHaveAttribute('data-phase','done');
  await expect(scene.locator('[data-cameo-note]')).toContainText('Four chicks followed');
  await expect(page.locator('.progress-row output')).toContainText('0 of 8');
});

test('three blocks, one topple and a fresh stack leave the puzzle intact', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/apps/blukee/');
  const scene=page.locator('[data-cameo=blukee]');
  for(const count of [1,2,3,1]){
    await scene.locator('button').click();
    await expect(scene).toHaveAttribute('data-phase','done');
    await expect(scene.locator('.stack-piece:visible')).toHaveCount(count);
    if (count===3) await expect(scene.locator('button')).toHaveText('Rebuild the tower');
  }
  await expect(page.locator('[data-score]')).toHaveText('0');
});

test('coffee starts the zoomies and respects the paw switch', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/apps/beanbop/');
  const scene=page.locator('[data-cameo=beanbop]');
  const coffee=page.locator('[data-drink=Coffee]');
  await page.locator('[data-drink=Tea]').click();
  await expect(scene).toBeHidden();
  await coffee.click();
  // A browser may finish scrolling the log into view after it dispatches the click.
  await page.evaluate(()=>document.dispatchEvent(new Event('scroll')));
  await expect(scene).toHaveAttribute('data-phase','playing');
  await expect(scene.locator('.plea')).toContainText('Decaf');
  await page.keyboard.press('Escape');
  await expect(scene).toBeHidden();
  await page.locator('[data-paw-toggle]').click();
  await coffee.click();
  await expect(scene).toBeHidden();
  await expect(page.locator('[data-log] output')).toContainText('Coffee × 2');
});

test('lost visitors can find the zero and use the regular recovery links', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/404.html');
  await expect(page.getByRole('heading',{level:1})).toHaveText('404');
  const scene=page.locator('[data-cameo=lost]');
  await scene.locator('button').click();
  await expect(scene.locator('[data-cameo-note]')).toContainText('wheel');
  await expect(scene.locator('.wheel .mumo')).toBeVisible();
  await expect(page.locator('.error-actions a').first()).toHaveAttribute('href','/');
  await expect(page.locator('.error-actions a').last()).toHaveAttribute('href','/games/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});
