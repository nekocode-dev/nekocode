import { test, expect } from '@playwright/test';

test('catalogs show their own artwork, product routes and working secondary links', async ({page}) => {
  for (const [route, slugs] of [['games',['sarsa','chickubo']],['apps',['beanbop','flipfocus']]] as const) {
    await page.goto('/' + route + '/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.feature')).toHaveCount(2);
    for (const slug of slugs) {
      const product = page.locator('.feature.' + slug);
      await product.locator('img').evaluate((img: HTMLImageElement) => img.decode());
      await expect(product.getByRole('link',{name:/Explore/})).toHaveAttribute('href','/apps/'+slug+'/');
      if (slug !== 'sarsa') await expect(product.locator('.extra').first()).toBeVisible();
    }
    const list = await page.locator('script[type="application/ld+json"]').evaluate(el =>
      JSON.parse(el.textContent!).find((item: { '@type':string }) => item['@type'] === 'ItemList'));
    expect(list.itemListElement.map((item:{url:string})=>new URL(item.url).pathname)).toEqual(slugs.map(s=>'/apps/'+s+'/'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    if (route === 'games') {
      await expect(page.getByRole('link',{name:'Game support'})).toHaveAttribute('href','/apps/chickubo/support/');
    } else {
      await expect(page.locator('.stores a')).toHaveCount(3);
      await expect(page.locator('.flipfocus .stores a')).toHaveAttribute('href',/play\.google\.com/);
    }
    const cover = (await page.locator('.feature .art img').first().boundingBox())!;
    await page.mouse.click(cover.x + cover.width / 2,cover.y + cover.height / 2);
    await expect(page).toHaveURL(new RegExp('/apps/'+slugs[0]+'/$'));
  }
});

test('collaboration icons and contact links match their topics', async ({page}) => {
  await page.goto('/team/');
  await page.getByRole('link',{name:'Work with us'}).click();
  await expect(page).toHaveURL(/#collaborate$/);
  for(const icon of ['contract','open-source','consulting']) {
    const image = page.locator('.way.'+icon+' img');
    await expect(image).toHaveAttribute('src','/assets/studio/'+icon+'.webp');
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((el:HTMLImageElement) => el.decode());
  }
  await expect(page.locator('.open-source')).toHaveAttribute('href','https://github.com/nekocode-dev');
  for(const [icon,subject] of [['contract','Project Inquiry'],['consulting','Consulting']]) {
    await page.locator('.way.'+icon).click();
    await expect(page.locator('#subject')).toHaveValue(subject);
    await page.goBack();
  }
});

test('contact form submits once to a stub and keeps the message on failure', async ({page}) => {
  const calls: Record<string,string>[] = [];
  const stub = 'http://localhost:4321/test-form';
  await page.route(stub, async route => {
    calls.push(JSON.parse(route.request().postData()!));
    if(calls.length===1) return route.abort();
    return route.fulfill({status:200,body:'ok'});
  });
  await page.route('**/contact/?topic=project', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/data-endpoint(?:="[^"]*")?/, 'data-endpoint="'+stub+'"');
    await route.fulfill({response,body});
  });
  await page.goto('/contact/?topic=project');
  await expect(page.locator('form')).toHaveAttribute('data-endpoint',stub);
  await expect(page.locator('#subject')).toHaveValue('Project Inquiry');
  await page.locator('#name').fill('Demo');
  await page.locator('#email').fill('demo@example.com');
  await page.locator('#message').fill('Example inquiry');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state','error');
  await expect(page.locator('#message')).toHaveValue('Example inquiry');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state','success');
  expect(calls.length).toBe(2);
  expect(calls[1].subject).toBe('Project Inquiry');
  expect(calls[1].form_loaded_at).toMatch(/^\d+$/);
  expect(calls[1]).not.toHaveProperty('website_url');
  await expect(page.locator('#message')).toHaveValue('');
  await expect(page.locator('.paw-tap')).toHaveCount(0);
});

test('paw taps alternate, reward combos, clean up, and honor preferences',async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  const button = page.getByRole('button',{name:'Cat paw effects'});
  await expect(button).toHaveAttribute('aria-pressed','true');
  const effects = await page.evaluate(()=>{
    const el=document.querySelector('.duo')!;
    const seen=[];
    for(let i=0;i<3;i++){
      el.dispatchEvent(new MouseEvent('click',{clientX:80,clientY:170,detail:1,bubbles:true}));
      const tap=document.querySelector('.paw-layer')!.lastElementChild!;
      seen.push([tap.getAttribute('data-side'),tap.classList.contains('bonus')]);
    }
    return seen;
  });
  expect(effects).toEqual([['left',false],['right',false],['left',true]]);
  await expect(page.locator('.paw-layer')).toHaveCSS('pointer-events','none');
  await expect(page.locator('.paw-tap')).toHaveCount(0);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed','false');
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed','false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed','true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(button).toBeHidden();
  await expect(page.locator('.paw-tap')).toHaveCount(0);
});
