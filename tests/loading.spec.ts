import { expect, test } from '@playwright/test';

const vendor = /\/vendor(?:-small)?\.webp/;

test('Neko appears while the hero is loading and leaves when it decodes', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(vendor, async route => { await pending; await route.continue(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const loader = page.locator('#neko-loading');
  try {
    await expect(loader).toBeVisible({ timeout: 1800 });
    const kitten = loader.locator('.kitten');
    await expect(kitten).toHaveCSS('background-image', /data:image\/webp;base64/);
    await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
    expect(await loader.evaluate(el => el.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  } finally {
    release();
  }
  await page.waitForLoadState('load');
  await expect(loader).toBeHidden({ timeout: 1000 });
  await expect(page.locator('#main-content')).toBeVisible();
});

test('the chicks pass in front of and behind Neko at the bottom edge', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(vendor, async route => { await pending; await route.continue(); });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const loader = page.locator('#neko-loading');
    await expect(loader.locator('.bird')).toHaveCount(3);
    await expect(loader.locator('.flyer .star')).toHaveCount(3);
    const poses = await loader.evaluate(el => {
      const ledge = el.querySelector('.ledge')!.getBoundingClientRect();
      const head = Number(getComputedStyle(el.querySelector('.kitten')!).zIndex);
      const flyer = el.querySelector('.flyer')!;
      const motion = flyer.getAnimations()[0];
      motion.pause();
      const lap = Number(motion.effect!.getTiming().duration);
      function sample(progress: number) {
        motion.currentTime = progress * lap;
        const rect = flyer.getBoundingClientRect();
        return { x: rect.x, y: rect.y, depth: Number(getComputedStyle(flyer).zIndex) };
      }
      return {
        edge: Math.abs(ledge.bottom - innerHeight), head,
        left: sample(0), front: sample(.25), right: sample(.5), back: sample(.75),
      };
    });
    expect(poses.edge).toBeLessThan(2);
    expect(poses.left.x).toBeLessThan(poses.front.x);
    expect(poses.right.x).toBeGreaterThan(poses.front.x);
    expect(poses.front.y).toBeGreaterThan(poses.back.y);
    expect(poses.front.depth).toBeGreaterThan(poses.head);
    expect(poses.back.depth).toBeLessThan(poses.head);
  } finally {
    release();
  }
});

test('reduced motion keeps Neko still and a failed hero releases the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let fail!: () => void;
  const pending = new Promise<void>(resolve => { fail = resolve; });
  await page.route(vendor, async route => { await pending; await route.abort(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const loader = page.locator('#neko-loading');
  try {
    await expect(loader).toBeVisible({ timeout: 1800 });
    expect(await loader.evaluate(el => el.getAnimations({ subtree: true }).length)).toEqual(0);
  } finally {
    fail();
  }
  await expect(loader).toBeHidden({ timeout: 1500 });
});

test('an unresponsive image cannot trap the visitor', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(vendor, async route => { await pending; await route.abort(); });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const loader = page.locator('#neko-loading');
    await expect(loader).toBeVisible({ timeout: 1800 });
    await expect(loader).toBeHidden({ timeout: 4700 });
  } finally {
    release();
  }
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('visitors can read the site without a loader', async ({ page }) => {
    await page.goto('/apps/sarsa/');
    await expect(page.locator('#neko-loading')).toBeHidden();
    await expect(page.locator('#main-content h1')).toBeVisible();
  });
});
