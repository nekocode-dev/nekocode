import {test,expect,type Page} from '@playwright/test';

const press=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).click();

async function start(page:Page,name:string){
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=arcade]').click();
  await choose(page,name);
}

async function choose(page:Page,name:string){
  await page.locator('[data-game="'+name+'"]').click();
  const board=page.locator('.arc-board.'+name);
  await expect(board).toBeVisible();
  await expect.poll(()=>board.locator('img').evaluateAll(images=>images.every(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
  expect(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThan(3);
}

test('Mumo steals the light, rides a bubble and drops back onto the sill',async({page})=>{
  await start(page,'laser');
  const msg=page.locator('.arc-message');
  await page.keyboard.press('l');
  await expect(msg).toContainText('Boop');
  await page.keyboard.press('h');
  await expect(msg).toContainText('Missed');
  await press(page,'Sweep low');
  await expect(msg).toContainText('Your turn again',{timeout:7200});
  await press(page,'Back to arcade');
  await expect(page.locator('[data-game=laser]')).toHaveClass(/played/);
  await choose(page,'bubbles');
  await press(page,'Blow bubbles');
  await expect(page.locator('.bubbles .mumo')).toHaveClass(/riding/);
  await page.keyboard.press('p');
  await expect(msg).toContainText('free');
  await expect(page.locator('.bubbles .mumo')).not.toHaveClass(/riding/);
  await press(page,'Back to arcade');
  await expect(page.locator('[data-game=bubbles]')).toHaveClass(/played/);
});

test('Draw a tiny square, send the plane both ways and sneak the snack past Neko',async({page})=>{
  await start(page,'trap');
  const msg=page.locator('.arc-message');
  const box=(await page.locator('.arc-board').boundingBox())!;
  await page.mouse.move(box.x+box.width*.55,box.y+box.height*.55);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.68,box.y+box.height*.66,{steps:5});
  await page.mouse.up();
  await expect(msg).toContainText('paw fits');
  const chalk=(await page.locator('.chalk-box').boundingBox())!;
  expect(Math.abs(chalk.width-chalk.height)).toBeLessThan(1);
  await press(page,'Big square');await expect(msg).toContainText('Room for two');
  await press(page,'Back to arcade');await choose(page,'plane');
  await press(page,'Gentle toss');
  await expect(msg).toContainText('Caught');
  await expect.poll(()=>page.locator('.paper-flight').evaluate(el=>el.style.left)).toBe('16%');
  await press(page,'Fly high');
  await expect(msg).toContainText('smooth landing');
  await expect.poll(()=>page.locator('.paper-flight').evaluate(el=>el.style.scale)).toBe('-1 1');
  await press(page,'Back to arcade');await choose(page,'nap');
  await press(page,'Dash');
  await expect(msg).toContainText('Freeze');
  await expect(msg).toContainText('asleep');
  for(let i=0;i<7;i++)await press(page,'Tiptoe');
  await expect(msg).toContainText('delivered');
  await press(page,'Play again');await expect(msg).toContainText('Sneak');
});

test('All five toys can be completed with motion reduced and without dragging',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await start(page,'laser');
  const finish=async (name:string,buttons:string[])=>{
    for(const label of buttons)await press(page,label);
    await press(page,'Back to arcade');
    await expect(page.locator('[data-game="'+name+'"]')).toHaveClass(/played/);
  };
  await finish('laser',['Sweep low','Aim high','Sweep low']);
  await choose(page,'trap');await finish('trap',['Tiny square']);
  await choose(page,'bubbles');await finish('bubbles',['Blow bubbles','Pop bubble']);
  await choose(page,'plane');await finish('plane',['Fly high']);
  await choose(page,'nap');await finish('nap',Array(7).fill('Tiptoe'));
  await page.locator('.book-close').click();
  await expect(page.locator('.arc-board')).toHaveCount(0);
});
