// playwright-cli run-code --filename=site-test/article-copy-check.js
async page => {
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  const base=await page.evaluate(()=>new URL('/',location.href).href);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.setViewportSize({width:1440,height:960});
  await page.goto(base+'articles/codex-memo-hooks.html');
  await page.reload();
  const inline=page.locator('.article-page__body :not(pre) > code').first();
  check(await inline.evaluate(el=>getComputedStyle(el).color)==='rgb(180, 35, 24)','Inline code is red.');
  const blocks=page.locator('.article-page__body pre');
  check(await page.locator('.code-copy:visible').count()===await blocks.count(),'Every code block has a copy button.');
  for (const index of [0,1]) {
    const block=page.locator('.code-block').nth(index);
    const expected=await block.locator('pre code').textContent();
    const button=block.getByRole('button');
    await button.focus();
    await page.keyboard.press('Enter');
    await block.getByRole('button',{name:'コピー済み',exact:true}).waitFor();
    check(await page.evaluate(()=>navigator.clipboard.readText())===expected,'Copy only the code, preserving whitespace and line breaks.');
    check(await block.locator('pre code').evaluate(el=>getComputedStyle(el).color)!=='rgb(180, 35, 24)','Code blocks retain their light text.');
  }
  await page.locator('.code-block').first().screenshot({path:'output/playwright/article-copy-desktop.png'});
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    const block=page.locator('.code-block').nth(1);
    await block.scrollIntoViewIfNeeded();
    await block.locator('pre').evaluate(el=>el.scrollLeft=el.scrollWidth);
    const button=await block.getByRole('button').boundingBox();
    check(button.x>=0&&button.x+button.width<=width,'Copy stays visible while the code scrolls horizontally.');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal page overflow.');
    await block.screenshot({path:'output/playwright/article-copy-'+width+'.png'});
  }
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Copy UI fits at 200% text.');
  await page.reload();
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new DOMException('Denied','NotAllowedError');};});
  const button=page.locator('.code-copy').first();
  await button.click();
  await page.waitForFunction(()=>document.querySelector('.code-copy').textContent==='コピー失敗');
  check(await button.isEnabled(),'Copy failure is visible and retry remains possible.');
  const context=await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  try {
    const plain=await context.newPage();await plain.goto(base+'articles/codex-memo-hooks.html');
    check(await plain.locator('.code-copy:visible').count()===0,'No inactive copy controls without JavaScript.');
    check(await plain.locator('pre code').first().isVisible(),'Code stays readable without JavaScript.');
  } finally {await context.close();}
  return 'PASS: red inline code, exact clipboard text, keyboard, mobile, zoom, failure feedback and no JavaScript.';
}
