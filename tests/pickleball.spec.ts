import { test, expect, type Page } from '@playwright/test';

async function visit(page:Page,path='/apps/pikolbol/') {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.goto(path);
  // Don't let a native smooth scroll keep firing after the JS clock is paused.
  await page.addStyleTag({content:'html { scroll-behavior:auto !important }'});
  await page.clock.fastForward(2000);
  await page.keyboard.press('Shift');
}

async function serve(page:Page) {
  await page.clock.fastForward(7800);
  const stage=page.locator('.pickle-stage');
  await expect(stage).toHaveCount(0);
  await page.clock.fastForward(400);
  await stage.waitFor({state:'attached',timeout:8000});
  await stage.locator('img').evaluateAll(images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode())));
  await expect(page.locator('.pickle-ledge')).toHaveClass(/ready/);
  await page.clock.runFor(48);
  await expect(stage).toBeVisible();
  await expect(page.locator('.neko-peek.idle,.mouse-visit,.ledge-story')).toHaveCount(0);
  return stage;
}

test('Neko and Mumo volley across the net and rotate three endings',async({page})=>{
  await visit(page);
  for (const [round,ending] of ['bonk','fish','tape'].entries()) {
    const stage=await serve(page);
    await expect(stage.locator('.pb-mini')).toHaveAttribute('src',ending==='fish'?/bangus/:/bulaklak/);
    await page.clock.fastForward(1888);
    const net=await stage.locator('.pb-net').boundingBox();
    expect(Math.abs(net!.x+net!.width/2-page.viewportSize()!.width/2)).toBeLessThan(2);
    await expect(stage.locator('.pb-cat .mouth[data-pose=smile]')).toHaveCSS('opacity','1');
    await expect(stage.locator('.pb-arm')).toBeInViewport();
    await expect(stage.locator('.pb-grip')).toBeInViewport();
    const ball=stage.locator('img.pb-ball:not(.pb-trace)');
    const a=await ball.boundingBox();
    expect(a!.x).toBeLessThan(net!.x);
    await page.clock.fastForward(ending==='bonk'?940:ending==='fish'?820:750);
    const b=await ball.boundingBox();
    expect(b!.x).toBeGreaterThan(net!.x+net!.width);
    const mumo=await stage.locator('.mumo').boundingBox();
    expect(mumo!.y+mumo!.height).toBeLessThan(page.viewportSize()!.height);
    if(ending==='fish'){
      await page.clock.fastForward(2300);
      await expect(stage.locator('.pb-heart')).toBeVisible();
      await expect(stage.locator('.pb-cat')).toHaveClass(/squint/);
    }else{
      await page.clock.fastForward(ending==='bonk'?4450:4400);
      await expect(stage.locator('.pb-bonk')).toBeVisible();
      await expect(stage.locator('.pb-star:visible')).toHaveCount(3);
      const bonk=await stage.locator('.pb-bonk').boundingBox();
      expect(bonk!.x<net!.x).toBe(round===0);
      await page.clock.fastForward(740);
      await expect(stage.locator('.pb-question')).toBeVisible();
    }
    await page.clock.fastForward(4500);
    await expect(page.locator('.pickle-ledge')).toHaveCount(0);
    await page.keyboard.press('Shift');
  }
});

test('the rally yields to real controls, scrolling, pause and reduced motion',async({page})=>{
  await visit(page);
  await serve(page);
  await page.clock.fastForward(2200);
  await expect(page.locator('.pickle-ledge')).toHaveCSS('pointer-events','none');
  await page.locator('.pk-play').click();
  await expect(page.locator('.pickle-ledge')).toHaveCount(0);
  await page.locator('[data-shot=reset]').click();
  await expect(page.locator('.pk-score b')).toHaveText('1 / 3');
  await page.clock.fastForward(1200);
  await page.keyboard.press('Shift');
  await serve(page);
  await page.clock.fastForward(2100);
  await page.evaluate(()=>window.scrollBy({top:120,behavior:'instant'}));
  await expect(page.locator('.pickle-ledge')).toHaveCount(0);
  await page.locator('.pk-pause').click();
  await page.clock.fastForward(11000);
  await expect(page.locator('.pickle-ledge')).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.fastForward(20000);
  await expect(page.locator('.pickle-ledge')).toHaveCount(0);
});

test('other pages keep their normal idle visitors',async({page})=>{
  await visit(page,'/apps/sarsa/');
  await page.clock.fastForward(8200);
  await expect(page.locator('.neko-peek.idle')).toHaveCount(1);
  await expect(page.locator('.pickle-ledge')).toHaveCount(0);
});
