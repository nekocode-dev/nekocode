import { test, expect } from '@playwright/test';

test('catalogs show their own artwork, product routes and working secondary links', async ({page}) => {
  for (const [route, slugs] of [['games',['sarsa','chickubo','blukee','pikolbol']],['apps',['beanbop','flipfocus']]] as const) {
    await page.goto('/' + route + '/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.feature')).toHaveCount(slugs.length);
    for (const slug of slugs) {
      const product = page.locator('.feature.' + slug);
      await product.locator('.art img').evaluate((img: HTMLImageElement) => img.decode());
      await expect(product.locator('.sticker-link img')).toHaveAttribute('src','/assets/stickers/'+slug+'.webp');
      await expect(product.getByRole('link',{name:/Explore/})).toHaveAttribute('href','/apps/'+slug+'/');
      if (['sarsa','blukee','pikolbol'].includes(slug)) await expect(product.locator('.status')).toHaveText('In development');
      else await expect(product.locator('.extra').first()).toBeVisible();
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

test('the solo developer cards lead to games, apps and Paper pilot', async ({page}) => {
  await page.goto('/team/');
  await page.getByRole('link',{name:'See what I build'}).click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.locator('.intro-copy')).toContainText('solo developer');
  await expect(page.locator('body')).not.toContainText(/collaborat|consulting|contract work/i);
  await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
  for(const [icon,href] of [['offline-games','/games/'],['everyday-apps','/apps/'],['paper-pilot','/#paper-pilot']]){
    const card=page.locator('.project.'+icon);
    await expect(card).toHaveAttribute('href',href);
    const image=card.locator('img');
    await expect(image).toHaveAttribute('src','/assets/studio/'+icon+'.webp');
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((el:HTMLImageElement)=>el.decode());
  }
  await page.getByRole('link',{name:/Fly with Mumo/}).click();
  await expect(page.getByRole('heading',{name:'Paper pilot'})).toBeVisible();
});

test('contact form submits once to a stub and keeps the message on failure', async ({page}) => {
  const calls: Record<string,string>[] = [];
  const stub = 'http://localhost:4321/test-form';
  await page.route(stub, async route => {
    calls.push(JSON.parse(route.request().postData()!));
    if(calls.length===1) return route.abort();
    return route.fulfill({status:200,body:'ok'});
  });
  await page.route('**/contact/?topic=feedback', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/data-endpoint(?:="[^"]*")?/, 'data-endpoint="'+stub+'"');
    await route.fulfill({response,body});
  });
  await page.goto('/contact/?topic=feedback');
  await expect(page.locator('#subject')).not.toContainText(/project inquiry|collaboration|consulting/i);
  await expect(page.locator('form')).toHaveAttribute('data-endpoint',stub);
  await expect(page.locator('#subject')).toHaveValue('Feedback');
  await page.locator('#name').fill('Demo');
  await page.locator('#email').fill('demo@example.com');
  await page.locator('#message').fill('Example inquiry');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state','error');
  await expect(page.locator('#message')).toHaveValue('Example inquiry');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state','success');
  expect(calls.length).toBe(2);
  expect(calls[1].subject).toBe('Feedback');
  expect(calls[1].form_loaded_at).toMatch(/^\d+$/);
  expect(calls[1]).not.toHaveProperty('website_url');
  await expect(page.locator('#message')).toHaveValue('');
  await expect(page.locator('.paw-tap')).toHaveCount(0);
});

test('paw taps stay on the kitten’s side, reward combos, clean up, and honor preferences',async ({page})=>{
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
  expect(effects).toEqual([['left',false],['left',false],['left',true]]);
  await expect(page.locator('.impact img.spark[src$="neko-spark.webp"]')).toHaveCount(4);
  await expect(page.locator('.impact img.reward')).toHaveAttribute('src',/neko-heart\.webp$/);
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

test('Neko peeks, follows the pointer, reacts to a dodge and retreats', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T10:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T10:00:15Z'));
  const cat = page.locator('.neko-peek');
  const tap = () => page.locator('.duo').dispatchEvent('click',{clientX:145,clientY:360,detail:1});
  await tap();
  await expect(cat).toHaveCount(0);
  await tap();
  await expect(cat).toHaveAttribute('data-edge','left');
  await expect(cat.locator('img.notice')).toBeVisible();
  await expect(cat.locator('.notice')).toHaveAttribute('src',/neko-surprise\.webp$/);
  await expect(cat).toHaveCSS('pointer-events','none');
  const gaze = () => cat.evaluate(el => (el as HTMLElement).style.getPropertyValue('--look-x'));
  const initial = await gaze();
  await page.clock.runFor(800);
  await tap();
  await expect(cat).toHaveAttribute('data-mood','ready');
  await page.mouse.move(240,115);
  await page.clock.runFor(360);
  expect(await gaze()).not.toBe(initial);
  await expect(cat).toHaveAttribute('data-mood','missed');
  await expect(cat.locator('img.puzzle')).toHaveAttribute('src',/neko-question\.webp$/);
  await expect(cat.locator('img.puzzle')).toBeVisible();
  await expect(page.locator('.paw-tap.dodged')).toHaveCount(1);
  await page.clock.runFor(2300);
  await expect(cat).toHaveCount(0);
});

test('Neko can catch a tap on the right, be petted and leave instantly on reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  const cat = page.locator('.neko-peek');
  await page.locator('.duo').evaluate(el=>{
    for(let i=0;i<3;i++) el.dispatchEvent(new MouseEvent('click',{
      bubbles:true,clientX:innerWidth*.74,clientY:390,detail:i+1,
    }));
  });
  await expect(cat).toHaveAttribute('data-edge','right');
  await expect(page.locator('.paw-tap.bonus')).toHaveAttribute('data-side','right');
  await expect(page.locator('.paw-tap.bonus')).toHaveCSS('z-index','2');
  await expect(cat).toHaveCSS('z-index','1');
  const ratio = await page.evaluate(() => {
    const width = (selector: string) => parseFloat(getComputedStyle(document.querySelector(selector)!).width);
    return width('.neko-face') / width('.paw-tap.bonus .limb');
  });
  expect(ratio).toBeGreaterThan(2.45);
  await expect(cat).toHaveAttribute('data-mood','caught');
  await expect(cat.locator('.neko-face')).toBeVisible();
  await expect(cat).toHaveAttribute('data-mood','watch');
  const point = await cat.evaluate(el=>{
    const [a,b]=Array.from(el.querySelectorAll('.eye'),e=>e.getBoundingClientRect());
    return {clientX:(a.left+b.right)/2,clientY:(a.top+b.bottom)/2};
  });
  await page.locator('.duo').dispatchEvent('click',{...point,detail:1});
  await expect(cat).toHaveAttribute('data-mood','petted');
  await expect(cat.locator('.affection img')).toHaveCount(2);
  await expect(cat.locator('.affection img').first()).toBeVisible();
  await expect(cat.locator('.affection img').first()).toHaveAttribute('src',/neko-heart\.webp$/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(cat).toHaveCount(0);
  await expect(page.locator('.paw-tap')).toHaveCount(0);
});

test('the paw loads its curled pose and leaves a temporary pink print at the click', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  const layer = page.locator('.paw-layer');
  await expect(layer).toHaveCSS('--closed-paw',/paw-press\.webp\?v=closed-toes/);
  const frames = await page.locator('.duo').evaluate(el=>{
    el.dispatchEvent(new MouseEvent('click',{clientX:124,clientY:325,detail:1,bubbles:true}));
    const limb = document.querySelector('.paw-tap .limb')!;
    const animations = limb.getAnimations({subtree:true});
    return [100,210,405].map(time=>{
      animations.forEach(a=>a.currentTime=time);
      return getComputedStyle(limb,'::before').backgroundImage;
    });
  });
  expect(frames[0]).toMatch(/\/paw\.webp/);
  expect(frames[1]).toMatch(/\/paw-press\.webp\?v=closed-toes/);
  expect(frames[2]).toBe(frames[0]);
  const mark = layer.locator('.paw-print');
  const print = await mark.evaluate(async (el: HTMLImageElement) => {
    const {left,top,pointerEvents} = getComputedStyle(el);
    await el.decode();
    return {left,top,pointerEvents,src:el.src};
  });
  expect(print.src).toMatch(/paw-print\.webp$/);
  expect(print).toMatchObject({left:'124px',top:'325px',pointerEvents:'none'});
  await expect(mark).toHaveCount(0);
  await expect(layer.locator('.limb')).toHaveCount(0);
});

test('print and pressed toes share the same contact point and direction on either edge', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  for (const side of ['left','right']) {
    const result = await page.evaluate(async side=>{
      const x = Math.round(innerWidth*(side === 'left' ? .2 : .8));
      const y = 270;
      document.querySelector('.duo')!.dispatchEvent(new MouseEvent('click',{clientX:x,clientY:y,detail:1,bubbles:true}));
      const limb = document.querySelector<HTMLElement>('.limb')!;
      const contact = document.createElement('i');
      contact.style.cssText = 'position:absolute;left:50%;top:var(--pad);width:0;height:0';
      limb.append(contact);
      const reach = limb.getAnimations()[0];
      reach.pause();
      reach.currentTime = 235;
      await new Promise(resolve=>setTimeout(resolve,200));
      const mark = document.querySelector<HTMLElement>('.paw-print')!;
      const pad = contact.getBoundingClientRect();
      const ink = mark.getBoundingClientRect();
      const arm = new DOMMatrix(getComputedStyle(limb.parentElement!).transform);
      const rad = parseFloat(mark.style.rotate);
      return {offset: Math.hypot(pad.x-ink.x-ink.width/2,pad.y-ink.y-ink.height/2),
        error: Math.hypot(arm.a-Math.cos(rad),arm.b-Math.sin(rad))};
    },side);
    expect(result.offset).toBeLessThan(1);
    expect(result.error).toBeLessThan(.001);
    if (side === 'left') await page.reload();
  }
});

test('the meow, silent head pats, tail and sound preference respond to real taps', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  const speaker=page.getByRole('button',{name:'Neko sounds'});
  const cat=page.locator('.neko-peek');
  const tail=cat.locator('.tail-tip');
  const listen=()=>page.evaluate(()=>{
    document.addEventListener('playing', event=>{
      const audio=event.target as HTMLAudioElement;
      audio.dataset.played='yes';
    },true);
  });
  const summon=async()=>{
    const x = page.viewportSize()!.width*.63;
    await page.mouse.click(x,415);
    await page.mouse.click(x,415);
    await expect(cat.locator('.neko-face')).toBeVisible();
  };
  await listen();
  await summon();
  await expect(page.locator('[data-neko-meow]')).toHaveAttribute('data-played','yes');
  await expect(cat.locator('.neko-tail img')).toHaveAttribute('src',/neko-tail\.webp$/);
  for (const part of ['.eye-white','.pupil','.glint','.happy-lid','.ear','.blush','.whiskers']) {
    await expect(cat.locator(part)).toHaveCount(2);
  }
  await expect(cat.locator('.nose')).toHaveCount(1);
  await expect(cat.locator('.mouth')).toHaveCount(3);
  await cat.locator('.tail-root').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  const before = await tail.boundingBox();
  await expect.poll(()=>tail.boundingBox()).not.toEqual(before);
  const [x,y]=await cat.evaluate(el=>{
    const [a,b]=Array.from(el.querySelectorAll('.eye'),eye=>eye.getBoundingClientRect());
    return [(a.left+b.right)/2,(a.top+b.bottom)/2];
  });
  await page.mouse.click(x,y);
  await expect(cat).toHaveAttribute('data-mood','petted');
  await expect(page.locator('[data-neko-purr]')).toHaveCount(0);
  await expect(page.locator('audio[data-played]')).toHaveCount(1);
  await tail.evaluate(el=>{
    const r=el.getBoundingClientRect();
    document.querySelector('.duo')!.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));
  });
  await expect(cat).toHaveAttribute('data-mood','watch');
  await page.mouse.move(page.viewportSize()!.width*.76,450);
  await page.clock.runFor(820);
  await expect(cat).toHaveAttribute('data-mood','caught');
  await speaker.click();
  await expect(page.locator('[data-neko-meow]')).toHaveJSProperty('paused',true);
  await page.reload();
  await expect(speaker).toHaveAttribute('aria-pressed','false');
  await listen();
  await summon();
  await expect(page.locator('[data-neko-meow]')).toHaveJSProperty('paused',true);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(speaker).toBeHidden();
  await expect(tail).toHaveCount(0);
});

test('Neko waits for quiet, hooks both paws over the edge, and accepts a head pat', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  const idle = page.locator('.neko-peek.idle');
  await page.clock.fastForward(7500);
  await expect(idle).toHaveCount(0);
  await page.mouse.move(110,160);
  await page.clock.fastForward(1000);
  await expect(idle).toHaveCount(0);
  await page.clock.fastForward(7150);
  await expect(idle.locator('.grip')).toHaveCount(2);
  await expect(idle.locator('.nose')).toBeVisible();
  await expect(idle.locator('.neko-tail')).toHaveCount(0);
  await expect(page.locator('[data-neko-meow]')).toHaveJSProperty('paused',true);
  const gripDepth = await idle.locator('.grip').evaluateAll(paws => {
    return paws.flatMap(paw => {
      const [hook] = paw.getAnimations();
      hook.pause();
      const {duration,delay} = hook.effect!.getTiming();
      return [.07,.11,.32,.52,.83,.94].map(fraction=>{
        hook.currentTime = delay + Number(duration) * fraction;
        return paw.getBoundingClientRect().bottom - innerHeight;
      });
    });
  });
  expect(Math.min(...gripDepth)).toBeGreaterThan(4);
  const result = await idle.evaluate(el=>{
    // Hold the head halfway through the glance and sample the real moving hit area.
    for (const animation of el.getAnimations({subtree:true})) {
      animation.pause();
      animation.currentTime = 2200;
    }
    const [a,b]=Array.from(el.querySelectorAll('.eye'),eye=>eye.getBoundingClientRect());
    const clientX=(a.left+b.right)/2, clientY=(a.top+b.bottom)/2;
    document.querySelector('.duo')!.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX,clientY}));
    return {visible:clientY < innerHeight && clientY > innerHeight*.8,
      flicks:Array.from(el.querySelectorAll('.ear'),ear=>ear.getAnimations().length)};
  });
  expect(result).toEqual({visible:true,flicks:[1,1]});
  await expect(idle).toHaveAttribute('data-mood','petted');
  await page.evaluate(()=>window.scrollBy(0,120));
  await page.keyboard.press('PageDown');
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await expect(idle).toHaveAttribute('data-mood','petted');
  await page.keyboard.press('Escape');
  await expect(idle).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.fastForward(8500);
  await expect(idle).toHaveCount(0);
});

test('the bottom peek tracks both directions and swats with one paw, with time to dodge', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  await page.mouse.move(50,135);
  await page.clock.fastForward(8300);
  const cat = page.locator('.neko-peek.idle');
  await expect(cat.locator('.nose')).toBeVisible();
  await cat.locator('.neko-slide').evaluate(slide=>{
    const [lift] = slide.getAnimations();
    lift.pause();
    lift.currentTime = 2150;
  });
  const gaze = () => cat.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--look-x')));
  const move = async (dx:number,dy:number,pointerType='mouse',buttons=0)=>{
    await cat.evaluate((el,{dx,dy,pointerType,buttons})=>{
      const base=el.getBoundingClientRect(), w=parseFloat(getComputedStyle(el).fontSize);
      document.querySelector('.duo')!.dispatchEvent(new PointerEvent('pointermove',{
        bubbles:true, isPrimary:true, pointerType, buttons, clientX:base.left+w*dx, clientY:base.top-w*dy,
      }));
    },{dx,dy,pointerType,buttons});
    await page.clock.runFor(32);
  };
  await move(-1.2,1.1);
  expect(await gaze()).toBeLessThan(0);
  await move(1.2,1.1);
  expect(await gaze()).toBeGreaterThan(0);
  await move(-.6,.56,'touch');
  await move(.6,.56,'mouse',1);
  await expect(cat).not.toHaveAttribute('data-swat',/./);
  await move(.6,.56);
  await expect(cat).toHaveAttribute('data-swat','right');
  await expect(cat.locator('.idle-reach .limb')).toBeVisible();
  await expect(cat.locator('.grip[data-cheek="left"]')).toHaveCSS('translate','none');
  await page.clock.runFor(280);
  await expect(cat).toHaveAttribute('data-mood','caught');
  await page.clock.runFor(450);
  await expect(cat).not.toHaveAttribute('data-swat',/./);
  await move(-.6,.56);
  await expect(cat).toHaveAttribute('data-swat','left');
  await move(1.1,1.1);
  await page.clock.runFor(280);
  await expect(cat).toHaveAttribute('data-mood','missed');
  await expect(cat.locator('.puzzle')).toBeVisible();
  await expect(page.locator('.paw-print,.paw-tap')).toHaveCount(0);
  await expect(page.locator('[data-neko-meow]')).toHaveJSProperty('paused',true);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(cat).toHaveCount(0);
});

test('the tail curls away from high and low taps without leaving the viewport', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  for (const [x,y] of [[.32,.16],[.68,.86]]) {
    await page.evaluate(([x,y])=>{
      window.dispatchEvent(new Event('resize'));
      for(let i=0;i<2;i++) document.querySelector('.duo')!.dispatchEvent(new MouseEvent('click',{
        bubbles:true, detail:1, clientX:innerWidth*x, clientY:innerHeight*y,
      }));
    },[x,y]);
    const tail = page.locator('.neko-tail');
    await expect(tail).toBeVisible();
    const pose = await tail.evaluate(el=>{
      const cat=el.closest('.neko-peek')!;
      for(const a of cat.getAnimations({subtree:true})) { a.pause(); a.currentTime=1000; }
      const tip = el.querySelector('.tail-tip')!.getBoundingClientRect();
      const eyeY = cat.getBoundingClientRect().top;
      return {above:tip.bottom<eyeY,inside:tip.left>0 && tip.right<innerWidth && tip.top>0 && tip.bottom<innerHeight};
    });
    expect(pose).toEqual({above:y>.5,inside:true});
  }
});

test('the tail tucks above a side peek that moves into either lower corner',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  for(const edge of ['left','right']){
    await page.evaluate(side=>{
      window.dispatchEvent(new Event('resize'));
      const target=document.querySelector('.duo')!;
      const clientX=innerWidth*(side==='left'?.23:.77);
      for(let i=0;i<2;i++) target.dispatchEvent(new MouseEvent('click',{
        bubbles:true,detail:1,clientX,clientY:innerHeight*.19
      }));
    },edge);
    const cat=page.locator('.neko-peek[data-edge="'+edge+'"]');
    await expect(cat.locator('.neko-face')).toBeVisible();
    await cat.evaluate(el=>{
      document.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',isPrimary:true,
        clientX:el.getBoundingClientRect().x,clientY:innerHeight-3,buttons:1}));
    });
    await expect.poll(()=>cat.evaluate(el=>{
      const tip=el.querySelector('.tail-tip')!.getBoundingClientRect();
      const arch=el.querySelector('.tail-arch')!.getBoundingClientRect();
      return el.getBoundingClientRect().top>innerHeight*.5 && tip.bottom<el.getBoundingClientRect().top
        && tip.left>0 && tip.right<innerWidth && arch.top>0;
    })).toBe(true);
  }
});

test('Neko follows sustained play to both edges and settles after the last move', async ({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.goto('/team/');
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  await page.keyboard.press('Shift');
  await page.clock.fastForward(8300);
  const cat=page.locator('.neko-peek.idle');
  await expect(cat.locator('.nose')).toBeVisible();
  await cat.evaluate(el=>{
    const lift=el.querySelector('.neko-slide')!.getAnimations()[0];
    lift.currentTime=2000;
  });
  // Sample the real toes on consecutive frames, independent of head motion.
  await cat.evaluate(el=>{
    const paws=Array.from(el.querySelectorAll('.grip'));
    const centers=()=>paws.map(paw=>{
      const box=paw.getBoundingClientRect();
      return box.x+box.width/2;
    });
    let prev=centers();
    const samples:number[][]=[];
    function sample(){
      const now=centers();
      if (el.classList.contains('climbing')) samples.push(now.map((x,i)=>Math.abs(x-prev[i])));
      prev=now;
      if (samples.length<35) requestAnimationFrame(sample);
      else (el as HTMLElement).dataset.steps=JSON.stringify(samples);
    }
    requestAnimationFrame(sample);
  });
  for(const side of [1,-1,1,-1]) {
    for(let i=0;i<3;i++) {
      await page.evaluate(({side,i})=>document.querySelector('.duo')!.dispatchEvent(new PointerEvent('pointermove',{
        isPrimary:true, bubbles:true, pointerType:'mouse', clientX:side>0?innerWidth-4:4, clientY:80+i
      })),{side,i});
      await page.clock.runFor(950);
    }
    await expect(cat).toHaveClass(/engaged/);
    const pos=await cat.evaluate(el=>{
      const [a,b]=Array.from(el.querySelectorAll('.grip'),paw=>paw.getBoundingClientRect());
      return {left:a.left, right:innerWidth-b.right, x:el.getBoundingClientRect().left/innerWidth};
    });
    expect(Math.min(pos.left,pos.right)).toBeGreaterThanOrEqual(0);
    expect((pos.x-.5)*side).toBeGreaterThan(.18);
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  }
  const steps:number[][]=JSON.parse((await cat.getAttribute('data-steps'))!);
  expect(steps.some(([left,right])=>left>2 && right<.3)).toBeTruthy();
  expect(steps.some(([left,right])=>right>2 && left<.3)).toBeTruthy();
  expect(steps.every(([left,right])=>Math.min(left,right)<.3)).toBeTruthy();
  await page.clock.runFor(2900);
  await expect(cat).not.toHaveClass(/engaged/);
  await expect(cat).toHaveCount(0,{timeout:6000});
});
