import { expect, test } from '@playwright/test';

const url = '/apps/sarsa/';

test('Sarsa has public search and social metadata, linked game schema and sitemap entries', async ({page, request}) => {
  await page.goto(url);
  const canonical = 'https://nekocode.dev' + url;
  await expect(page).toHaveTitle(/Sarsa: Street Food Vendor.*Filipino Cooking Game.*NekoCode/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^index, follow/);
  const image = 'https://nekocode.dev/assets/projects/sarsa/share.jpg';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', image);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image);
  expect((await request.get(new URL(image).pathname)).ok()).toBe(true);
  const list = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes =>
    nodes.flatMap(node => JSON.parse(node.textContent || '[]')));
  const game = list.find(entry => entry['@type'] === 'VideoGame');
  expect(game['@id']).toBe(canonical+'#game');
  expect(game.screenshot).toHaveLength(7);
  expect(list.find(entry => entry['@type']==='WebPage').mainEntity['@id']).toBe(game['@id']);
  expect(list.find(entry => entry['@type']==='FAQPage').mainEntity).toHaveLength(4);
  expect(list.find(entry => entry['@type']==='BreadcrumbList').itemListElement[2].item).toBe(canonical);
  expect((await (await request.get('/sitemap-0.xml')).text())).toContain(canonical);
});

test('the title stage has a working cook switch, motion controls and opt-in music', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(url);
  const stage = page.locator('sarsa-street');
  await expect(stage.locator('.cook')).toBeVisible();
  await page.getByRole('button',{name:'Switch cook'}).click();
  await expect(stage.locator('.chef')).toBeVisible();
  await expect(stage.locator('.cook')).toBeHidden();
  const walk = stage.locator('.crossing').first();
  const position = () => walk.evaluate(el=>getComputedStyle(el).transform);
  const start = await position();
  await expect.poll(position).not.toBe(start);
  await page.getByRole('button',{name:'Pause animation'}).click();
  await expect(walk).toHaveCSS('animation-play-state','paused');
  await page.getByRole('button',{name:'Resume animation'}).click();
  await expect(walk).toHaveCSS('animation-play-state','running');
  const audio = stage.locator('audio');
  await expect(audio).toHaveJSProperty('paused',true);
  await page.getByRole('button',{name:'Play title music'}).click();
  await expect(audio).toHaveJSProperty('paused',false);
  await page.getByRole('button',{name:'Pause title music'}).click();
  await expect(audio).toHaveJSProperty('paused',true);
});

test('the three fryer emitters animate, pause, resume and hold still with reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(url);
  const canvas = page.locator('sarsa-street canvas.steam');
  await expect(canvas).toBeVisible();
  await expect(canvas.locator('img')).toHaveAttribute('src', /fryer-steam\.webp$/);
  const signature = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const pixels = el.getContext('2d')!.getImageData(0,0,el.width,el.height).data;
    const totals = [0,0,0];
    for (let i=3; i<pixels.length; i+=4) {
      const x = (Math.floor(i/4) % el.width) * 230 / el.width;
      totals[x < 86 ? 0 : x < 139 ? 1 : 2] += pixels[i];
    }
    return totals;
  });
  await expect.poll(async()=>Math.min(...await signature())).toBeGreaterThan(0);
  const live = await signature();
  await expect.poll(signature).not.toEqual(live);
  await page.locator('[data-motion]').click();
  const paused = await signature();
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(await signature()).toEqual(paused);
  await page.locator('[data-motion]').click();
  await expect.poll(signature).not.toEqual(paused);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('[data-motion]')).toBeHidden();
  const still = await signature();
  expect(Math.min(...still)).toBeGreaterThan(0);
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(await signature()).toEqual(still);
});

test('reduced motion and narrow screens keep both the cook and the controls in view', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url);
  const stage = page.locator('sarsa-street');
  await expect(stage.locator('[data-motion]')).toBeHidden();
  await expect(stage.locator('.crossing').first()).toHaveCSS('animation-name','none');
  await page.evaluate(()=>document.fonts.ready);
  await expect(stage.locator('.go img')).toHaveAttribute('src', /gameplay-button\.webp$/);
  await expect(stage.locator('.hanging img')).toHaveAttribute('src', /awning-sign\.webp$/);
  for (const width of [320,375,520,768,960,1280,1920]) {
    await page.setViewportSize({width,height:950});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const logo = (await stage.locator('h1').boundingBox())!;
    const cook = (await stage.locator('.cook').boundingBox())!;
    expect(logo.y+logo.height).toBeLessThanOrEqual(cook.y+1);
    const limits = await stage.evaluate(el => {
      const box = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      const button = box('.go'), label = box('.go span'), sign = box('.hanging');
      return {playGap: (label.left-button.left)/button.width, rightGap: (button.right-label.right)/button.width,
        height:button.height, signGap:box('.tools').left - sign.right};
    });
    expect(limits.playGap).toBeGreaterThan(.22);
    expect(limits.rightGap).toBeGreaterThan(.06);
    expect(limits.height).toBeGreaterThanOrEqual(44);
    expect(limits.signGap).toBeGreaterThan(0);
    await expect(stage.locator('[data-switch]')).toBeInViewport();
  }
});

test('gallery, menu, questions and Sarsa contact link work together', async ({page}) => {
  await page.goto(url);
  await page.getByRole('link',{name:'See gameplay'}).click();
  // WebKit can expose thumbnails before the native anchor scroll finishes.
  await expect(page).toHaveURL(/#gameplay$/);
  await expect.poll(() => page.locator('#gameplay').evaluate(el =>
    Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))
  )).toBeLessThan(2);
  const thumb = page.getByRole('button',{name:'Show tend the grill'});
  await expect(thumb).toBeInViewport({ ratio: .9 });
  await thumb.click();
  await expect(thumb).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button',{name:'Enlarge screenshot'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Tend the grill');
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toContainText('Mix your own sarsa');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.poster img')).toHaveAttribute('src',/kaldero-stir.webp/);
  const snacks = page.locator('#dishes-0 li');
  await expect(snacks).toHaveText(['Fishball', 'Kwek-kwek', 'Barbecue', 'Isaw', 'Kikiam', 'Squidball']);
  await expect.poll(() => snacks.locator('img').evaluateAll(images =>
    images.map(img => img.getAttribute('src')?.split('/paninda/')[1])
  )).toEqual(['fishball.webp', 'kwekkwek.webp', 'bbq.webp', 'isaw.webp', 'kikiam.webp', 'squidball.webp']);
  await page.getByRole('button',{name:'Drinks'}).click();
  await expect(page.getByText('Gulaman',{exact:true})).toBeVisible();
  await expect(page.getByText('Fishball',{exact:true})).toBeHidden();
  await page.getByText('Can I play Sarsa yet?').click();
  await expect(page.getByText(/Sarsa is still in development/)).toBeVisible();
  await page.getByRole('link',{name:'Ask NekoCode'}).click();
  await expect(page.locator('#subject')).toHaveValue('Sarsa');
});

test('homepage gallery wraps and dismisses without leaving home', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link',{name:'Screenshots'}).click();
  await expect(page.getByRole('dialog')).toContainText('The morning rush');
  await page.getByRole('button',{name:'Previous screenshot'}).click();
  await expect(page.getByRole('dialog')).toContainText('Count the sukli');
  await page.getByRole('button',{name:'Next screenshot'}).click();
  await expect(page.getByRole('dialog')).toContainText('The morning rush');
  await page.getByRole('button',{name:'Close screenshots'}).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
});
