import { expect, test, type Page } from '@playwright/test';

async function openGarden(page:Page, reduced=false) {
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=play]').click();
  const garden=page.locator('.playmat');
  const yarn=garden.locator('.yarn');
  await yarn.hover();
  const mat=(await garden.boundingBox())!;
  const ball=(await yarn.boundingBox())!;
  const move=(x:number,y:number)=>page.mouse.move(mat.x+x*mat.width,mat.y+y*mat.height);
  return {garden,yarn,mat,ball,move};
}

test('tease either paw, release for multiple bounces and count one throw',async({page})=>{
  const {garden,yarn,move}=await openGarden(page);
  await page.mouse.down();
  for(const [side,x] of [['left',.32],['right',.68]] as const) {
    await move(x,.57);
    await expect(yarn).toHaveAttribute('data-state','dragging');
    // Dodge as soon as the reaching paw touches the ball, before the second closes.
    await page.waitForFunction(side=>{
      const el=document.querySelector<HTMLElement>('.playmat')!;
      const paw=el.querySelector<HTMLElement>(side==='right'?'.catch-paw.right':'.catch-paw:not(.right)')!;
      return el.dataset.paw===side && getComputedStyle(paw).opacity==='0' && el.hasAttribute('data-grip');
    },side,{timeout:4000});
  }
  // Move outside the play area while captured. The ball stays inside.
  await move(1.2,-.1);
  await expect.poll(()=>yarn.evaluate(el=>{
    const b=el.getBoundingClientRect(),m=el.parentElement!.getBoundingClientRect();
    return b.right<=m.right && b.right>=m.right-4 && b.top>=m.top;
  })).toBe(true);
  await yarn.evaluate(el=>{
    const ys:number[]=[];
    const sample=()=>{
      if(el.dataset.state==='bouncing' || el.dataset.state==='returning') ys.push(el.getBoundingClientRect().top);
      if(el.dataset.state) requestAnimationFrame(sample);
      else {
        let down=false,rebounds=0;
        ys.forEach((y,i)=>{
          if(y>ys[i-1]+.4) down=true;
          if(down && y<ys[i-1]-.4) { rebounds++; down=false; }
        });
        el.dataset.rebounds=String(rebounds);
      }
    };
    sample();
  });
  await page.mouse.up();
  await expect(yarn).toHaveAttribute('data-state','bouncing');
  await expect(yarn).toHaveAttribute('data-rebounds',/\d+/,{timeout:9000});
  expect(Number(await yarn.getAttribute('data-rebounds'))).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.play-caption')).toContainText('· 1');
  await expect(garden).not.toHaveAttribute('data-paw');
  await expect(page.locator('.sticker-book')).toBeVisible();
});

test('Neko steps after high yarn, cradles it between two paws and throws it back once',async({page})=>{
  const {garden,yarn,move,mat}=await openGarden(page);
  const cat=garden.locator('.play-cat');
  const position=()=>cat.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return b.left+b.width/2;
  });
  await page.mouse.down();
  await move(.12,.14);
  await expect.poll(position).toBeLessThan(mat.x+mat.width*.37);
  await move(.88,.14);
  await expect.poll(position).toBeGreaterThan(mat.x+mat.width*.63);
  await expect(yarn).toHaveAttribute('data-state','dragging');
  await move(.79,.58);
  await page.waitForFunction(()=>document.querySelector('.play-cat[data-hug]'));
  const pose=await garden.evaluate(el=>{
    const mat=el.getBoundingClientRect();
    const ball=el.querySelector('.yarn')!.getBoundingClientRect();
    const paws=Array.from(el.querySelectorAll('.toy-reach i')).map(paw=>{
      const style=getComputedStyle(paw);
      const m=new DOMMatrixReadOnly(style.transform);
      return { x:mat.left+el.clientLeft+m.m41+parseFloat(style.width)/2,visible:style.visibility };
    });
    return {paws,x:ball.x+ball.width/2,width:ball.width,grip:el.dataset.paw};
  });
  expect(pose.grip).toBe('both');
  expect(pose.paws.map(p=>p.visible)).toEqual(['visible','visible']);
  expect(pose.paws[0].x).toBeLessThan(pose.x);
  expect(pose.paws[1].x).toBeGreaterThan(pose.x);
  for(const paw of pose.paws) expect(Math.abs(paw.x-pose.x)).toBeLessThan(pose.width/2);
  await page.mouse.up();
  await expect(yarn).toHaveAttribute('data-state','returning');
  await expect(yarn).not.toHaveAttribute('data-state');
  await expect(garden).not.toHaveAttribute('data-paw');
  expect((await yarn.boundingBox())!.x).toBeLessThan(mat.x+mat.width*.3);
  await expect(page.locator('.play-caption')).toContainText('Neko got it! · 1');
});

test('high yarn prompts a jump, a puzzled glance, a retry and a real catch',async({page})=>{
  const {garden,yarn,move}=await openGarden(page);
  const head=garden.locator('.pat');
  const start=(await head.boundingBox())!.y;
  await page.mouse.down();
  await move(.48,.07);
  await page.waitForFunction(top=>{
    const cat=document.querySelector('[data-jump="air"]');
    return cat && cat.querySelector('.pat')!.getBoundingClientRect().top<top-10;
  },start);
  await page.waitForFunction(()=>{
    const q=document.querySelector('.play-cat[data-puzzled] .toy-question');
    return q && Number(getComputedStyle(q).opacity)>.55;
  });
  await expect(yarn).toHaveAttribute('data-state','dragging');
  await page.waitForSelector('.play-cat[data-jump="air"]');
  await move(.61,.60);
  await page.waitForSelector('.play-cat[data-hug]');
  await page.mouse.up();
  await expect(garden.locator('.play-cat')).not.toHaveAttribute('data-puzzled');
  await expect(yarn).toHaveAttribute('data-state','returning');
});

test('cancel a drag without leaving the paw up or awarding a toss',async({page})=>{
  const {garden,yarn,move}=await openGarden(page);
  await page.mouse.down();
  await move(.35,.58);
  await expect(garden).toHaveAttribute('data-paw','left');
  await page.keyboard.press('Escape');
  await expect(page.locator('.sticker-book')).toBeHidden();
  await page.mouse.up();
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=play]').click();
  await expect(yarn).not.toHaveAttribute('data-state');
  await expect(garden).not.toHaveAttribute('data-paw');
  await yarn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.play-caption')).toContainText('· 1');
});

test('reduced motion follows the hand directly and skips free flight',async({page})=>{
  const {garden,yarn,mat,move}=await openGarden(page,true);
  await page.mouse.down();
  await move(.76,.25);
  const held=(await yarn.boundingBox())!;
  expect(held.x).toBeGreaterThan(mat.x+mat.width/2);
  expect(held.y).toBeLessThan(mat.y+mat.height/2);
  await page.mouse.up();
  await expect(yarn).not.toHaveAttribute('data-state');
  await expect(garden).not.toHaveAttribute('data-paw');
  await expect(page.locator('.play-caption')).toContainText('· 1');
  await yarn.click();
  await page.locator('[data-toss]').click();
  await expect(garden).toHaveClass(/night/);
});
