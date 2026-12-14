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

test('Neko grips the curved farm edge with both paws before and after a step',async({page})=>{
  const phone=page.viewportSize()!.width<600;
  await page.setViewportSize(phone?{width:390,height:844}:{width:1280,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/apps/chickubo/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  // Start near a bend so a single shared paw height cannot pass.
  await page.locator('.wander').evaluate(bird=>{
    const walk=bird.getAnimations()[0];
    walk.pause();
    walk.currentTime=0;
  });
  await page.clock.fastForward(8200);
  const cat=page.locator('.neko-ledge .idle[data-chase=chick]');
  await cat.evaluate(el=>{
    // CSS peeks use the browser timeline, independently of the chase clock.
    for(const piece of el.querySelectorAll('.grip,.neko-slide')){
      const animation=piece.getAnimations()[0];
      animation.pause();
      animation.currentTime=2000;
    }
  });
  // Let hit testing catch any decorative paper layer covering the toes.
  await page.addStyleTag({content:'.paw-layer .grip,.paw-layer svg path{pointer-events:auto!important}'});
  const checkGrips=async()=>{
    const frame=await cat.evaluate(el=>{
      const curve=document.querySelector<SVGPathElement>('.barn > svg path')!;
      const local=curve.getScreenCTM()!.inverse();
      const paws=Array.from(el.querySelectorAll('.grip'),paw=>{
        const rect=paw.getBoundingClientRect(),x=rect.left+rect.width/2;
        const onPaper=(y:number)=>{
          const point=new DOMPoint(x,y).matrixTransform(local);
          return point.y>=curve.ownerSVGElement!.viewBox.baseVal.height || curve.isPointInFill(point);
        };
        const toes=rect.bottom-rect.height*.2;
        return {above:!onPaper(rect.top+rect.height*.2),below:onPaper(toes),
          visible:document.elementFromPoint(x,toes)===paw};
      });
      return {x:el.getBoundingClientRect().left,size:parseFloat(getComputedStyle(el).fontSize),paws};
    });
    expect(frame.paws).toEqual(Array(2).fill({above:true,below:true,visible:true}));
    return frame;
  };
  await page.clock.runFor(32);
  const start=await checkGrips();
  await page.clock.runFor(500);
  // The available travel is shorter near the phone's edge.
  const end=await checkGrips();
  expect(Math.abs(end.x-start.x)).toBeGreaterThan(start.size*.15);
});

test('the walking chick dodges twice and hands the chase back to the player', async ({page})=>{
  const phone=page.viewportSize()!.width<600;
  await page.setViewportSize(phone?{width:390,height:844}:{width:1152,height:768});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/apps/chickubo/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  const chick=page.locator('[data-neko-playmate]');
  const cat=page.locator('.idle');
  await chick.evaluate(el=>{
    // Exercise the original two ground dodges on the first visit.
    Math.random=()=>.9;
    el.addEventListener('neko-dodge',()=>{
      const box=el.getBoundingClientRect();
      const center=document.querySelector('.idle')!.getBoundingClientRect().left;
      const bird=el as HTMLElement;
      bird.dataset.gap=String(Math.abs(center-box.x-box.width/2));
      bird.dataset.dodges=String(Number(bird.dataset.dodges||0)+1);
    });
  });
  await page.clock.fastForward(8200);
  await page.clock.resume();
  await expect(cat).toHaveAttribute('data-chase','chick');
  await expect(chick).toHaveAttribute('data-dodges','1');
  await expect(cat).toHaveAttribute('data-mood','missed');
  // The miss timer can fire just before the next frame moves the chick.
  await expect.poll(()=>chick.evaluate(el=>{
    const box=el.getBoundingClientRect();
    const center=document.querySelector('.idle')!.getBoundingClientRect().left;
    return Math.abs(center-box.x-box.width/2)-Number((el as HTMLElement).dataset.gap);
  }),{timeout:800,intervals:[30,60,90]}).toBeGreaterThan(8);
  await expect(chick).toHaveAttribute('data-dodges','2');
  await expect(page.locator('[data-tone="chick_peep"]')).toHaveJSProperty('paused',true);
  const farmSize=await cat.evaluate(el=>getComputedStyle(el).fontSize);
  await page.mouse.move(40,260);
  await expect(cat).not.toHaveAttribute('data-chase','chick');
  await expect(cat).toHaveCSS('font-size',farmSize);
  await expect(cat).toHaveClass(/engaged/);
  await expect(chick).not.toHaveClass(/watchful/);
  await expect.poll(()=>cat.evaluate(el=>el.getBoundingClientRect().top)).toBeCloseTo(page.viewportSize()!.height,0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.neko-ledge')).toHaveCount(0);
  await page.locator('[data-pause]').click();
  await page.clock.fastForward(8300);
  await expect(cat.locator('.nose')).toBeVisible();
  await expect(cat).not.toHaveAttribute('data-chase','chick');
  await expect(chick).not.toHaveClass(/watchful/);
});

test('Chickubo returns from a complete chase without a frame at the old walking position',async({page})=>{
  const phone=page.viewportSize()!.width<600;
  await page.setViewportSize(phone?{width:390,height:844}:{width:1152,height:768});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/apps/chickubo/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  const chick=page.locator('[data-neko-playmate]');
  await chick.evaluate((el,phone)=>{
    Math.random=()=>phone?.1:.9;
    const bird=el as HTMLElement;
    bird.getAnimations()[0].currentTime=phone?3200:2800;
    let dodges=0;
    bird.addEventListener('neko-dodge',()=>{
      if(++dodges!==2) return;
      let last=bird.getBoundingClientRect().left,peak=0,joined=0;
      function frame(){
        const x=bird.getBoundingClientRect().left;
        if(!bird.classList.contains('watchful')){
          peak=Math.max(peak,Math.abs(x-last));
          if(!bird.classList.contains('rejoining') && ++joined>=5){
            bird.dataset.handoff=String(peak/bird.offsetWidth);
            return;
          }
        }
        last=x;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  },phone);
  await page.clock.fastForward(8200);
  await page.clock.resume();
  await expect(chick).toHaveAttribute('data-handoff',/\d/,{timeout:20000});
  expect(Number(await chick.getAttribute('data-handoff'))).toBeLessThan(.32);
  await expect.poll(()=>chick.evaluate(el=>el.getAnimations()[0].playState)).toBe('running');
});

test('the chick clears both ears, reverses direction and surprises Neko',async({page})=>{
  const phone=page.viewportSize()!.width<600;
  await page.setViewportSize(phone?{width:390,height:844}:{width:1152,height:768});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
  await page.goto('/apps/chickubo/');
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await page.keyboard.press('Shift');
  const chick=page.locator('[data-neko-playmate]');
  await chick.evaluate((el,phone)=>{
    Math.random=()=>.1;
    // Start on opposite sides in desktop and touch profiles.
    const walk=el.getAnimations()[0];
    walk.pause();
    walk.currentTime=phone?1000:4800;
    const bird=el as HTMLElement;
    const center=(box:DOMRect)=>box.left+box.width/2;
    const startingX=center(bird.getBoundingClientRect());
    bird.addEventListener('neko-dodge',()=>{
      if (!bird.classList.contains('leaping')) return;
      const cat=document.querySelector<HTMLElement>('.idle')!;
      const body=bird.querySelector('img')!;
      const x=center(cat.getBoundingClientRect());
      const from=center(bird.getBoundingClientRect());
      const direction=Math.sign(x-from);
      const firstLeg=Math.sign(from-startingX);
      const time=performance.now();
      function sample(){
        const rect=body.getBoundingClientRect();
        const distance=(center(rect)-x)*direction;
        const elapsed=performance.now()-time;
        if(Math.abs(distance)<rect.width*.65){
          const top=Math.min(...Array.from(cat.querySelectorAll('.ear'),ear=>ear.getBoundingClientRect().top));
          if(rect.bottom<top) bird.dataset.cleared='yes';
        }
        if(elapsed>1300 && distance>rect.width && direction===-firstLeg &&
           Number(getComputedStyle(cat.querySelector('.puzzle')!).opacity)>.5 &&
           parseFloat(cat.style.getPropertyValue('--look-x'))*direction>0){
          bird.dataset.confused='yes';
        }
        if(elapsed<1900) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  },phone);
  await page.clock.fastForward(8200);
  await page.clock.resume();
  await expect(chick).toHaveClass(/leaping/,{timeout:8000});
  await expect(chick).toHaveAttribute('data-cleared','yes');
  await expect(chick).toHaveAttribute('data-confused','yes');
  await page.mouse.move(60,220);
  await expect(page.locator('.idle')).not.toHaveAttribute('data-escape',/./);
  await expect(chick).not.toHaveClass(/leaping|watchful/);
  await expect(page.locator('[data-tone="chick_peep"]')).toHaveJSProperty('paused',true);
});
