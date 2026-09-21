// playwright-cli run-code --filename=site-test/weave-projects-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.route('**/*', route => route.continue());
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.setViewportSize({width:1440, height:960});
  await page.goto(base);
  await page.locator('html[data-motion]').waitFor();
  await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({state:'attached'});
  await page.evaluate(() => document.fonts.ready);
  const ids = ['project-vscode', 'project-discord-translate', 'project-linkzip'];
  check(JSON.stringify(await page.locator('.project').evaluateAll(els => els.map(el => el.id))) === JSON.stringify(ids), 'Feature the three selected projects in order.');
  check(JSON.stringify(await page.locator('.project-row').evaluateAll(els => els.map(el => el.id))) === JSON.stringify(['project-pad', 'project-valorant', 'project-mac']), 'Keep the other three projects in the list, with their original anchor IDs.');
  const first = page.locator('.project').first();
  const top = await first.evaluate(el => scrollY + el.getBoundingClientRect().top);
  const height = (await first.boundingBox()).height;
  await page.evaluate(y => scrollTo({top:y, behavior:'instant'}), top + height * .6);
  await page.waitForTimeout(200);
  check(await page.locator('.project').evaluateAll(els => {
    const a = els[0].getBoundingClientRect(), b = els[1].getBoundingClientRect();
    return Math.abs(a.top) < 2 && b.top < a.bottom && b.top > a.top;
  }), 'Project images overlap while scrolling, as in the published site.');
  await page.screenshot({path:'output/playwright/projects-local-stack.png'});
  await page.locator('.project-list').scrollIntoViewIfNeeded();
  const row = page.locator('.project-row').nth(1);
  await row.hover();
  await page.waitForTimeout(900);
  check(await row.locator('.project-preview').evaluate(el => +getComputedStyle(el).opacity === 1), 'Hover reveals the project preview.');
  await page.screenshot({path:'output/playwright/projects-local-hover.png'});
  await page.mouse.move(0,0);
  await row.locator('.project-row-link').focus();
  await page.waitForTimeout(900);
  check(await row.locator('.project-preview').evaluate(el => +getComputedStyle(el).opacity === 1), 'Keyboard focus also reveals the preview.');
  await page.locator('.menu-toggle').click();
  await page.locator('#site-menu a[href="#project-details"]').click();
  await page.waitForTimeout(900);
  await page.screenshot({path:'output/playwright/projects-local-start.png'});
  for (const [width,height] of [[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => scrollTo({top:scrollY + document.querySelector('.project-stage').getBoundingClientRect().top - 100, behavior:'instant'}));
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No mobile overflow.');
    await page.screenshot({path:'output/playwright/projects-local-card-' + width + '.png'});
    await page.locator('.project-list').scrollIntoViewIfNeeded();
    check(await page.locator('.project-row-link').evaluateAll(els => els.every(el => el.getBoundingClientRect().width <= innerWidth)), 'Mobile rows remain within the viewport.');
    await page.screenshot({path:'output/playwright/projects-local-list-' + width + '.png'});
  }
  await page.setViewportSize({width:1440, height:960});
  await page.locator('.project-list').scrollIntoViewIfNeeded();
  await page.evaluate(() => location.hash = '#project-pad');
  await page.waitForFunction(() => Math.abs(document.querySelector('#project-pad').getBoundingClientRect().top - 100) < 2);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  check(await page.locator('.project').evaluateAll(els => els.every(el => getComputedStyle(el).position !== 'sticky')), 'Reduced motion keeps projects in normal flow.');
  await page.emulateMedia({reducedMotion:'no-preference'});
  return 'PASS: three featured projects, three-row list, stacking cards, hover and keyboard previews, mobile and reduced motion.';
}
