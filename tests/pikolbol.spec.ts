import { expect, test } from '@playwright/test';

test('Pikolbol can be found from Games and reached from its contact link',async({page}) => {
  await page.goto('/games/');
  await page.getByRole('link',{name:'Explore Pikolbol'}).click();
  await expect(page.locator('h1')).toHaveAccessibleName('Pikolbol');
  await expect(page.locator('.nav-links [aria-current=location]')).toHaveText('Games');
  await expect(page.locator('[rel=canonical]')).toHaveAttribute('href','https://nekocode.dev/apps/pikolbol/');
  const schema = await page.locator('script[type="application/ld+json"]').evaluate(el => JSON.parse(el.textContent!));
  const game = schema.find((item:{'@type':string}) => item['@type'] === 'VideoGame');
  expect(game.name).toBe('Pikolbol');
  expect(new Set(game.screenshot).size).toBe(10);
  await expect(page.locator('.pk-faq details')).toHaveCount(4);
  await page.getByRole('link',{name:'Ask me about Pikolbol'}).click();
  await expect(page.locator('#subject')).toHaveValue('Pikolbol');
});

test('browse the two game modes, zoom shots, navigate with keys and restore position',async({page}) => {
  await page.goto('/apps/pikolbol/');
  await page.locator('.pk-skip').click();
  await page.locator('[data-rail=club] a').nth(2).click();
  await expect(page.locator('.pk-caption strong')).toHaveText('Count the sukli');
  await page.getByRole('button',{name:'Road to Pro',exact:true}).click();
  await expect(page.locator('[data-mode=pro]')).toHaveAttribute('aria-pressed','true');
  await page.locator('.pk-screen').click();
  const box = page.locator('.pk-lightbox');
  await expect(box).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(box.locator('strong')).toHaveText('Play for gold · 5 / 5');
  await box.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  await box.locator('[data-next]').click();
  await expect(box.locator('strong')).toHaveText('Pick your player · 1 / 5');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await page.locator('[data-mode=club]').click();
  await expect(page.locator('.pk-caption strong')).toHaveText('Count the sukli');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('return three shots, handle misses, replay and save one sticker',async({page}) => {
  await page.goto('/apps/pikolbol/');
  await page.locator('.pk-pause').click();
  await expect(page.locator('.pk-pause')).toHaveAccessibleName('Resume scene');
  await page.locator('.pk-play').click();
  await page.locator('[data-shot=lob]').click();
  await expect(page.locator('.pk-prompt')).toContainText('Try the arrow');
  await expect(page.locator('.pk-score b')).toHaveText('0 / 3');
  for (const [card,opponent] of [['reset','epaldo'],['lob','dinkay'],['drop','lobo']]) {
    await expect(page.locator('[data-player='+opponent+']')).toBeVisible();
    await page.locator('[data-shot='+card+']').click();
    await expect(page.locator('.pk-match')).not.toHaveClass(/good/);
  }
  await expect(page.locator('.pk-win')).toBeVisible();
  await expect(page.locator('.pk-score b')).toHaveText('3 / 3');
  await page.locator('.pk-again').click();
  await expect(page.locator('.pk-score b')).toHaveText('0 / 3');
  await expect(page.locator('[data-player=epaldo]')).toBeHidden();
  await page.reload();
  await page.locator('.book-launch').click();
  await expect(page.locator('.collectible[data-sticker=pikolbol]')).toHaveAttribute('data-owned','');
  await page.locator('[data-sheet=card]').click();
  await expect(page.locator('.sticker-book canvas')).toHaveAttribute('aria-label',/Pikolbol at the club.*1 sticker/);
});

test('the card demo also works without motion and with a keyboard',async({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/apps/pikolbol/#rally');
  await expect(page.locator('.pk-pause')).toBeHidden();
  for (const key of ['reset','lob','drop']) {
    const card = page.locator('[data-shot='+key+']');
    await card.press('Enter');
    await expect(card).not.toHaveAttribute('aria-disabled','true');
  }
  await expect(page.locator('.pk-again')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-shot=drop]')).toBeFocused();
});
