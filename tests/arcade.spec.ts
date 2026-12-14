import {test, expect, type Page} from '@playwright/test';

async function game(page:Page,name:string){
  await page.goto('/');
  await page.locator('.book-launch').click();
  await page.locator('[data-sheet=arcade]').click();
  await expect(page.locator('[data-game]')).toHaveCount(15);
  await page.locator('[data-game="'+name+'"]').click();
  await expect(page.locator('.arc-board.'+name)).toBeVisible();
}
function press(page:Page,name:string){
  return page.getByRole('button',{name,exact:true}).click();
}
async function switchGame(page:Page,name:string){
  await press(page,'Back to arcade');
  await page.locator('[data-game="'+name+'"]').click();
}
test('Mumo shuffles, hints and shares pandesal with a reduced-motion player',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await game(page,'hide');
  const message=page.locator('.arc-message');
  const checkPlant=async(pose:'show'|'hint'|'got')=>{
    const planter=page.locator('.planter.'+pose);
    const placement=await planter.evaluate(async el=>{
      const body=el.querySelector<HTMLImageElement>('.mm-rump')!;
      const pot=el.querySelector<HTMLImageElement>('.pot')!;
      await Promise.all([body.decode(),pot.decode()]);
      const b=body.getBoundingClientRect(),p=pot.getBoundingClientRect();
      const x=p.left+p.width/2;
      // Check the painted layers where the belly meets the top of the sprout.
      body.style.pointerEvents=pot.style.pointerEvents='auto';
      const stack=document.elementsFromPoint(x,(p.top+b.bottom)/2).filter(item=>item===body||item===pot);
      body.style.pointerEvents=pot.style.pointerEvents='';
      return {offset:Math.abs(b.left+b.width/2-x),overlap:b.bottom-p.top,
        layers:stack.map(item=>item.className)};
    });
    expect(placement.offset).toBeLessThan(1);
    expect(placement.overlap).toBeGreaterThan(0);
    expect(placement.layers).toEqual(pose==='hint'?['pot','mm-rump']:['mm-rump','pot']);
  };
  await checkPlant('show');
  for(let i=0;i<3;i++){
    await press(page,i?'Next round':'Start playing');
    await expect(message).toContainText('Swap');
    const nums=(await message.innerText()).match(/\d+/g)!.map(Number);
    let [answer,...pairs]=nums;
    while(pairs.length){
      const [a,b]=pairs.splice(0,2);answer=answer===a?b:answer===b?a:answer;
    }
    await page.keyboard.press(String(answer%3+1));
    await expect(message).toContainText('Try again');
    await press(page,'Hint');await expect(message).toContainText('pot '+answer);
    await checkPlant('hint');
    await page.keyboard.press(String(answer));
    await expect(page.locator('.bun-count b')).toHaveText((i+1)+' / 3');
    if(i<2)await checkPlant('got');
  }
  await expect(page.locator('.snack .bun')).toBeVisible();
  await press(page,'Play again');
  await press(page,'Back to arcade');
  await expect(page.locator('.arc-board')).toHaveCount(0);
});
test('A paper cursor chase, stepped dip and assisted shell roll',async({page})=>{
  await game(page,'decoy');
  await press(page,'Tease Neko');
  await expect(page.locator('.arc-message')).toContainText('Fooled',{timeout:8800});
  await switchGame(page,'dip');
  for(let i=0;i<6;i++)await press(page,'Add 10%');
  await press(page,'Serve');await expect(page.locator('.arc-message')).toContainText('Sakto');
  await press(page,'Try again');await press(page,'Try spicy');
  for(let i=0;i<5;i++)await press(page,'Add 10%');
  await press(page,'Serve');await expect(page.locator('.sauce')).toBeVisible();
  await switchGame(page,'shell');
  await press(page,'Guide the roll');await expect(page.locator('.runner .hat')).toBeVisible();
  await expect(page.locator('.arc-board')).toBeInViewport({ratio:.96});
  expect(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThan(3);
});
test('Night portraits, café beat editing, quiz and solo or paired tug',async({page})=>{
  await game(page,'stars');
  for(let i=0;i<3;i++){
    if(i)await press(page,'Next portrait');
    for(let n=0;n<3;n++)await press(page,'Next light');
    await expect(page.locator('.portrait')).toBeVisible();
  }
  await expect(page.locator('.arc-help')).toContainText('Mumo');
  await switchGame(page,'cafe');
  await press(page,'Glass');await press(page,'Spoon');await press(page,'Play loop');
  await expect(page.locator('.sounding')).toHaveCount(1);
  await press(page,'Pause');await press(page,'Clear');
  await expect(page.locator('.track button:disabled')).toHaveCount(4);
  await switchGame(page,'quiz');await press(page,'Trust Neko');
  await expect(page.locator('.right-answer')).toHaveCount(1);
  await press(page,'Next word');await expect(page.locator('.flash-word')).toHaveText('Kape');
  await switchGame(page,'tug');
  for(let i=0;i<3;i++)await page.keyboard.press('a');
  await expect(page.locator('.tangle')).toBeVisible();
  await press(page,'Play again');await press(page,'Two players');
  for(let i=0;i<3;i++)await press(page,'L · Mumo');
  await expect(page.locator('.tangle')).toBeVisible();
});
test('Bookmark survives reload and the photo strip exports to a postcard',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await game(page,'spot');
  await page.locator('.arc-keys select').selectOption({index:1});
  await press(page,'Save spot');await expect(page.locator('.arc-message')).toContainText('Saved');
  await game(page,'spot');await expect(page.locator('.arc-message')).toContainText('Saved');
  await press(page,'Remove');await expect(page.locator('.arc-message')).toContainText('Pick');
  await switchGame(page,'photo');
  await press(page,'Take three');await expect(page.locator('.arc-message')).toContainText('photobombed');
  const download=page.waitForEvent('download');await press(page,'Save strip');
  expect((await download).suggestedFilename()).toContain('photobooth');
  await press(page,'Frame 2');await press(page,'Use on postcard');
  const canvas=page.locator('[data-leaf=card] canvas');
  await expect(canvas).toHaveAttribute('aria-label',/Neko & Mumo/);
  await expect(page.locator('[data-save]')).toBeEnabled();
  await press(page,'Next scene');await expect(canvas).not.toHaveAttribute('aria-label',/Neko & Mumo/);
});
test('Product invitations preserve practice progress and the paw switch suppresses Mumo',async({page})=>{
  await page.goto('/apps/beanbop/');
  await page.locator('[data-drink=Tea]').click();
  await page.locator('.sample [data-adventure]').click();
  await expect(page.locator('.arc-board.cafe')).toBeVisible();
  await page.locator('.book-close').click();
  await expect(page.locator('[data-cup=Tea]')).toHaveCount(1);
  const dodge=()=>page.evaluate(()=>{for(let i=0;i<2;i++)window.dispatchEvent(new CustomEvent('neko-miss',{detail:0}))});
  await dodge();await expect(page.locator('.side-guest')).toBeVisible();
  await page.locator('.side-guest').click();await expect(page.locator('.paper-dash')).toBeVisible();
  await expect(page.locator('.neko-peek.idle .neko-face')).toBeVisible();
  await page.reload();
  await page.locator('[data-paw-toggle]').click();await dodge();await expect(page.locator('.side-guest')).toBeHidden();
});
