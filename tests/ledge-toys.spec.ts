import {test,expect,type Page} from '@playwright/test';

const watch=(page:Page)=>page.getByRole('button',{name:'Watch on ledge'});
const visit='.mouse-visit';
const cat='.neko-peek.idle';

async function open(page:Page,id:string){
  await page.goto('/?toy='+id+'#neko-arcade');
  await page.locator('[data-game="'+id+'"]').click();
}

test('Mumo joins a quiet peek, guides three laser swats and takes the light away',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/team/');
  const head=page.locator(cat);
  await expect(head.locator('.nose')).toBeVisible({timeout:14500});
  await expect(page.locator(visit)).toHaveCount(0);
  const scene=page.locator(visit);
  await expect(scene).toHaveAttribute('data-scene','laser');
  await expect(head).toHaveAttribute('data-chase','mumo');
  await head.evaluate(el=>{
    let last='',stepped=false;
    const sides:string[]=[];
    function frame(){
      if(!el.isConnected)return;
      const paw=el.getAttribute('data-swat')||'';
      if(paw && !last)sides.push(paw);
      last=paw;
      stepped ||= el.classList.contains('climbing');
      document.body.dataset.toy=JSON.stringify({sides,stepped});
      if(el.hasAttribute('data-chase'))requestAnimationFrame(frame);
    }
    frame();
  });
  await expect(scene.locator('.ledge-dot')).toHaveCSS('opacity','1');
  await expect(scene.locator('.ledge-prop')).toBeInViewport();
  await expect(scene).toHaveAttribute('data-pass','3',{timeout:11000});
  await expect(scene).toHaveCount(0,{timeout:6500});
  const {sides,stepped}=await page.evaluate(()=>JSON.parse(document.body.dataset.toy!));
  expect(stepped).toBe(true);
  expect(sides).toHaveLength(3);
  expect(new Set(sides).size).toBe(2);
  expect(await page.evaluate(()=>sessionStorage.getItem('nekocode.ledge.toys'))).toBe('["laser"]');
});

test('the arcade can send a paper plane or bubble to the ledge',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const id of ['plane','bubbles']){
    await open(page,id);
    await watch(page).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator(visit+' .ledge-prop')).toBeInViewport();
    // The catch expression lasts 420 ms. Check every animation frame so an
    // assertion's increasing retry delay can't skip the entire expression.
    await page.waitForFunction(()=>document.querySelector('.neko-peek.idle[data-swat]'),null,{timeout:6300});
    if(id==='bubbles')await page.waitForFunction(()=>
      document.querySelector('.neko-peek.idle[data-mood=caught]'),null,{timeout:5000});
    await expect(page.locator(visit)).toHaveCount(0,{timeout:id==='plane' ? 20000 : 8500});
    await page.keyboard.press('Escape');
  }
});

test('dragging Mumo takes over from the laser and leaves no light behind',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open(page,'laser');
  await watch(page).click();
  const scene=page.locator(visit);
  await expect(scene.locator('.ledge-dot')).toHaveCSS('opacity','1');
  const actor=(await scene.locator('.mm-rump').boundingBox())!;
  await page.mouse.move(actor.x+actor.width*.5,actor.y+actor.height*.5);
  await page.mouse.down();
  await page.mouse.move(actor.x+actor.width*.5,actor.y-90,{steps:6});
  await expect(scene).toHaveAttribute('data-play','held');
  await expect(scene.locator('.mumo-toy')).toHaveCount(0);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await expect(page.locator(visit+','+cat)).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/team/');
  await open(page,'laser');
  await expect(watch(page)).toHaveCount(0);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('neko-toy',{detail:'plane'})));
  await expect(page.locator(visit)).toHaveCount(0);
});
