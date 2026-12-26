import { test, expect } from '@playwright/test';

test('homepage retains search and social metadata for the current apps', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('NekoCode | Offline Games & Apps');
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toMatch(/BeanBop and FlipFocus/);
  expect(description).toMatch(/offline games and apps/i);
  await expect(page.locator('.story')).toContainText('enjoy offline');
  expect(description).not.toMatch(/FrendLyst|SYSTEM Fitness/i);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://nekocode.dev/assets/studio/share.jpg');
  const schemas = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts => scripts.flatMap(script => JSON.parse(script.textContent || '[]')));
  expect(schemas).toEqual(expect.arrayContaining([expect.objectContaining({ '@type': 'Organization', name: 'NekoCode' })]));
});

test('homepage features Sarsa and filters all six projects', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sarsa: Street Food Vendor', level: 1 })).toBeVisible();
  await expect(page.getByText('In development', {exact:true})).toBeVisible();
  await expect(page.locator('.nav-logo img')).toHaveAttribute('src', '/assets/studio/neko.webp');
  await expect(page.locator('.footer-logo img')).toHaveAttribute('src', '/assets/studio/neko.webp');
  await expect(page.locator('.build-link')).toHaveAttribute('href','/contact');
  const shelf = page.locator('[data-testid="featured-apps"]');
  const visible = shelf.locator('a:visible h3');
  await expect(visible).toHaveText(['Sarsa','Chickubo','Blukee','Pikolbol','BeanBop','FlipFocus']);
  for (const slug of ['sarsa','chickubo','blukee','pikolbol','beanbop','flipfocus']) {
    const tile = shelf.locator('a[href="/apps/' + slug + '"]');
    await expect(tile.locator('img')).toHaveAttribute('src', '/assets/projects/' + slug + (slug === 'sarsa' ? '/icon.webp' : '/tile.webp'));
  }
  await page.getByRole('button',{name:'Games',exact:true}).click();
  await expect(visible).toHaveText(['Sarsa','Chickubo','Blukee','Pikolbol']);
  await page.getByRole('button',{name:'Apps',exact:true}).click();
  await expect(visible).toHaveText(['BeanBop','FlipFocus']);
  await page.getByRole('button',{name:'All',exact:true}).click();
  await expect(visible).toHaveCount(6);
  await page.getByRole('link',{name:'Explore Sarsa'}).click();
  await expect(page).toHaveURL(/\/apps\/sarsa\/$/);
});

test('withdrawn apps are absent from site listings and sitemap', async ({ page, request }) => {
  for (const path of ['/', '/apps', '/work', '/team', '/contact']) {
    await page.goto(path);
    await expect(page.locator('footer')).toContainText('Nine lives of code.');
    await expect(page.locator('footer visitor-counter')).toHaveCount(1);
    await expect(page.locator('body')).not.toContainText(/FrendLyst|SYSTEM Fitness/i);
    await expect(page.locator('a[href*="/apps/frendlyst"], a[href*="/apps/system-fitness"]')).toHaveCount(0);
  }
  const sitemap = await request.get('/sitemap-0.xml');
  expect(await sitemap.text()).not.toMatch(/frendlyst|system-fitness/i);
  for (const path of ['/apps/frendlyst/', '/apps/system-fitness/']) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test('hero artwork and app icons load successfully', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.locator('.hero-art img, .app-icon').evaluateAll(images => images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
});

test('studio illustration and portraits leave room for both faces and names', async ({ page }) => {
  await page.goto('/');
  const illustration = page.locator('.story img');
  await illustration.scrollIntoViewIfNeeded();
  await illustration.evaluate((image: HTMLImageElement) => image.decode());
  const visibleHeight = await illustration.evaluate((image: HTMLImageElement) =>
    image.clientHeight / (image.clientWidth * image.naturalHeight / image.naturalWidth)
  );
  expect(visibleHeight).toBeGreaterThanOrEqual(0.99);
  await page.getByRole('link', { name: 'Meet the team' }).click();
  await expect(page.locator('.team-card .name')).toHaveText(['NekoCode', 'DaniCat']);
  for (const card of await page.locator('.team-card').all()) {
    const portrait = card.getByRole('img');
    await portrait.scrollIntoViewIfNeeded();
    await portrait.evaluate((image: HTMLImageElement) => image.decode());
    const gap = await card.evaluate(el =>
      el.querySelector('.name')!.getBoundingClientRect().top - el.querySelector('img')!.getBoundingClientRect().bottom
    );
    expect(gap).toBeGreaterThan(0);
  }
});

test('mobile menu supports keyboard dismissal and navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('[data-mobile-toggle]');
  await expect(toggle).toHaveAccessibleName('Open menu');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toHaveAccessibleName('Close menu');
  const menu = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await menu.getByRole('link', { name: 'Apps', exact: true }).click();
  await expect(page).toHaveURL(/\/apps\/?$/);
});

test('responsive homepage remains readable without horizontal overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 1024, 1536]) {
    await page.setViewportSize({ width, height: 1024 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.hero-art img')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `overflow at ${width}px`).toBe(true);
  }
});

test('contact form remains available', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.locator('form')).toBeVisible();
});

test('restored visitor counter displays the service total and does not count returning visitors twice', async ({ page }) => {
  const actions: string[] = [];
  await page.route('**/visitor-counter-test*', async route => {
    actions.push(new URL(route.request().url()).searchParams.get('action') || '');
    await route.fulfill({ json: { count: 1234 } });
  });
  // Exercise the production component without incrementing the real service during tests.
  await page.route('http://localhost:4321/', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/data-script-url(?:="[^"]*")?/g, 'data-script-url="http://localhost:4321/visitor-counter-test"');
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await expect(page.locator('visitor-counter .count')).toHaveText('1,234');
  await expect(page.locator('visitor-counter')).toHaveAttribute('data-state', 'ready');
  await page.reload();
  await expect(page.locator('visitor-counter .count')).toHaveText('1,234');
  expect(actions).toEqual(['increment_visitor', 'get_count']);
});

test('visitor counter handles a failed service without displaying a fabricated total', async ({ page }) => {
  let requests = 0;
  await page.route('**/visitor-counter-test*', route => {
    requests++;
    return route.fulfill({ status: 503, body: 'Unavailable' });
  });
  await page.route('http://localhost:4321/', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/data-script-url(?:="[^"]*")?/g, 'data-script-url="http://localhost:4321/visitor-counter-test"');
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await expect(page.locator('visitor-counter .count')).toHaveText('—');
  await expect(page.locator('visitor-counter')).toHaveAttribute('data-state', 'unavailable');
  expect(requests).toBe(1);
});
