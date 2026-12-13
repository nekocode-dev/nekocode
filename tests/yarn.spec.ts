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
    await expect(garden).toHaveAttribute('data-paw',side);
    await expect.poll(()=>garden.evaluate(el=>{
      const paw=el.querySelector<HTMLElement>(el.dataset.paw==='right'?'.catch-paw.right':'.catch-paw:not(.right)')!;
      return getComputedStyle(paw).opacity==='0' && el.hasAttribute('data-grip');
    }),{intervals:[40,50,60]}).toBe(true);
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
      if(el.dataset.state==='bouncing') ys.push(el.getBoundingClientRect().top);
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
