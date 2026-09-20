// playwright-cli run-code --filename=site-test/weave-design-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  const title = await page.locator('h1').boundingBox();
  check(title.x >= 140 && title.x <= 170 && title.y >= 280 && title.y <= 335, 'Match the reference hero position.');
  check(await page.locator('.hero-orbit .orbit-card').count() === 6, 'Retain the reference composition of tilted images.');
  const initial = await page.locator('.workspace-panel').boundingBox();
  await page.screenshot({ path: 'output/playwright/space-local/desktop-top.png' });
  await page.evaluate(() => scrollTo({ top: 650, behavior: 'instant' }));
  await page.waitForTimeout(100);
  const expanded = await page.locator('.workspace-panel').boundingBox();
  check(expanded.width > initial.width * 2.5 && expanded.width >= 1300, 'Expand the project window to fill the stage.');
  await page.screenshot({ path: 'output/playwright/space-local/desktop-window.png' });
  for (const [width, height] of [[1440,960], [900,600], [390,844], [320,568]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['home', 'about', 'internship', 'articles', 'contact']) {
      await page.locator('#' + id).evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - (el.id === 'home' ? 0 : 100), behavior: 'instant' }));
      await page.waitForTimeout(100);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Page overflow at ' + width);
      await page.screenshot({ path: 'output/playwright/space-local/' + width + '-' + height + '-' + id + '.png' });
    }
    const travel = await page.locator('.project-track').evaluate(el => ({ top: scrollY + el.getBoundingClientRect().top, distance: el.offsetHeight - el.querySelector('.project-stage').offsetHeight }));
    for (let i = 0; i < 4; i++) {
      await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), travel.top + travel.distance * (i + .15) / 4);
      await page.waitForTimeout(550);
      check(await page.locator('.project.is-active').count() === 1, 'Show one project per stage.');
      check(await page.locator('.project.is-active .project-copy, .project.is-active .project-image').evaluateAll(els => els.every(el => {
        const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 80 && b.bottom <= innerHeight - 55;
      })), 'Project content must fit ' + width + 'x' + height + ', project ' + i);
      await page.screenshot({ path: 'output/playwright/space-local/' + width + '-' + height + '-project-' + i + '.png' });
    }
  }
  return 'PASS: reference hero and expanding window, four project states, desktop and mobile content geometry.';
}
