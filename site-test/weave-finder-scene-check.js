// playwright-cli run-code --filename=site-test/weave-finder-scene-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const load = async () => {
    await page.goto(base);
    await page.reload();
    await page.locator('html[data-motion]').waitFor();
    await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({state:'attached'});
    await page.evaluate(() => document.fonts.ready);
  };
  const seek = async progress => {
    await page.evaluate(progress => {
      const start=innerHeight*.75;
      scrollTo({top:start+(document.querySelector('.workspace-track').offsetHeight-innerHeight-start)*progress,behavior:'instant'});
    },progress);
    await page.waitForTimeout(100);
  };
  await page.emulateMedia({reducedMotion:'no-preference'});
  for (const [width,height] of [[1440,960],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await load();
    for (const [progress,state] of [[.18,'approach'],[.4,'menu'],[.64,'hover'],[.74,'press']]) {
      await seek(progress);
      check(await page.locator('.finder-demo').getAttribute('data-step')===state,'Scroll controls '+state+' at '+width);
      check(await page.locator('.finder-demo-pointer').evaluate(el=>+getComputedStyle(el).opacity>.9),'The demo cursor is visible.');
      if(state!=='approach') {
        check(await page.locator('.finder-demo-menu').evaluate(el=>{const r=el.getBoundingClientRect();return +getComputedStyle(el).opacity>.9&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}),'Keep the dark menu within the viewport.');
      }
      await page.screenshot({path:`output/playwright/finder-scene-${width}-${state}.png`});
    }
    const still = await page.locator('.finder-demo-pointer').getAttribute('style');
    const y = await page.evaluate(()=>scrollY);
    await page.waitForTimeout(200);
    check(await page.evaluate(()=>scrollY)===y&&await page.locator('.finder-demo-pointer').getAttribute('style')===still,'Waiting does not advance the scene or scroll the page.');
    check(await page.locator('.finder-demo').getAttribute('aria-hidden')==='true','Decorative menu is excluded from reading order.');
    let openingWidth = 0;
    for (const progress of [.84,.9,.96]) {
      await seek(progress);
      check(await page.locator('#about').evaluate(el=>+getComputedStyle(el).opacity===1),'About stays opaque while its window opens.');
      const bounds = await page.locator('.about-window').boundingBox();
      check(bounds.width>openingWidth&&bounds.width<width,'The About window grows from the folder to fill the screen.');
      openingWidth=bounds.width;
      check(await page.locator('.workspace-panel').evaluate(el=>+getComputedStyle(el).opacity===1),'The previous window stays opaque behind the opening window.');
      await page.screenshot({path:`output/playwright/finder-opening-${width}-${progress}.png`});
    }
    await seek(1);
    check(await page.locator('.workspace-panel').isHidden(),'The About window replaces Finder when fully open.');
    check(await page.locator('#about-title').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),'About appears after Open.');
    await page.screenshot({path:`output/playwright/finder-scene-${width}-about.png`});
    await page.locator('.menu-toggle').click();
    await page.locator('#site-menu a[href="#works"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    check(await page.locator('.workspace-panel').isVisible(),'Keyboard navigation restores the window after its exit.');
    await seek(.4);
    check(await page.locator('.finder-demo-menu').evaluate(el=>+getComputedStyle(el).opacity>.9),'Reverse scrolling restores the menu.');
    await page.locator('.folder-link[data-finder-open]').click();
    check(await page.locator('.finder-demo').isHidden()&&await page.locator('.file-link:visible').count()===6,'Real folder input takes priority over the demo.');
    check(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'No horizontal overflow.');
  }
  await page.setViewportSize({width:1440,height:960});
  await page.goto(base+'#about');
  await page.reload();
  await page.locator('html[data-motion]').waitFor();
  await seek(1);
  check(await page.locator('.about-window').evaluate(el=>getComputedStyle(el).transform==='none'),'A direct About link opens the content immediately.');
  await seek(.4);
  await seek(.9);
  check(await page.locator('.about-window').evaluate(el=>el.classList.contains('is-opening')&&el.getBoundingClientRect().width<innerWidth),'Returning from an About link restores the Finder opening animation.');
  await page.screenshot({path:'output/playwright/finder-opening-after-about-link.png'});
  await seek(.4);
  await page.locator('.menu-toggle').click();
  await page.locator('#site-menu a[href="#about"]').click();
  await page.waitForTimeout(900);
  check(await page.locator('.about-window').evaluate(el=>getComputedStyle(el).transform==='none'),'Selecting About again works even when its hash is unchanged.');
  await load();
  await seek(.64);
  await page.locator('.menu-toggle').click();
  await page.locator('#motion-toggle').click();
  await page.keyboard.press('Escape');
  check(await page.locator('.finder-demo').isHidden(),'Motion off hides the cursor demonstration.');
  await seek(1);
  check(await page.locator('#about-title').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),'About remains readable when motion is paused.');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  check(await page.locator('.finder-demo').isHidden(),'Reduced motion omits the demonstration.');
  await page.locator('.folder-link[href="#about"]').click();
  await page.waitForURL('**/#about');
  return 'PASS: scroll-driven cursor/menu/Open/About, reversal, manual folders, three widths, pause and reduced motion.';
}
