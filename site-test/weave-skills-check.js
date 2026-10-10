// playwright-cli run-code --filename=site-test/weave-skills-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  for (const [width, height] of [[1440, 960], [390, 844]]) {
    const context = await page.context().browser().newContext({ viewport: { width, height } });
    try {
      const target = await context.newPage();
      const requests = [];
      target.on('request', request => requests.push(request.url()));
      await target.goto(base);
      await target.locator('html[data-motion]').waitFor();
      if (width > 700) {
        check(await target.locator('.finder').evaluate(el => el.inert), 'The scaled Finder must not expose tiny controls.');
        await target.locator('.hero-actions a[href="#works"]').click();
        await target.waitForFunction(() => !document.querySelector('.finder').inert);
        check(await target.locator('.finder').evaluate(el => !el.inert), 'Works navigation must enable the full-sized Finder.');
        await target.locator('.finder-sidebar a[href="#skills"]').focus();
        await target.keyboard.press('Enter');
      } else {
        await target.locator('.menu-toggle').click();
        await target.locator('#site-menu a[href="#skills"]').click();
      }
      await target.locator('#skills img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
      const iconRequests = requests.filter(url => /tech-icons\.svg|\/img\/tech\//.test(url));
      check(iconRequests.length === 1, 'All Skills logos must share one image request, received ' + iconRequests.length);
      check(await target.locator('#skills img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0 && image.alt)), 'Every logo must render and retain its accessible name.');
      check(await target.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Skills must not overflow horizontally.');
      await target.screenshot({ path: `output/playwright/skills-${width}.png`, fullPage: false });
      if (width > 700) {
        await target.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await target.waitForTimeout(100);
        check(await target.locator('.finder').evaluate(el => el.inert), 'Reverse scrolling must disable the scaled preview again.');
        await target.emulateMedia({ reducedMotion: 'reduce' });
        await target.waitForFunction(() => !document.querySelector('.finder').inert);
        check(await target.locator('.finder').evaluate(el => !el.inert), 'Reduced motion must retain normal Finder controls.');
      }
    } finally { await context.close(); }
  }
  const noScript = await page.context().browser().newContext({ javaScriptEnabled: false });
  try {
    const target = await noScript.newPage();
    await target.goto(base + '#skills');
    await target.locator('#skills img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    check(await target.locator('.finder').evaluate(el => !el.inert), 'The no-JavaScript directory must remain interactive.');
    check(await target.locator('.skills-grid > div').first().evaluate(el => getComputedStyle(el).display === 'grid'), 'The no-JavaScript page must load the full stylesheet.');
  } finally { await noScript.close(); }
  return 'PASS: Skills use one decoded image request on mobile/desktop, keyboard navigation, reverse scrolling, reduced motion and no JavaScript.';
}
