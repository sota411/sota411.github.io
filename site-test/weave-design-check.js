// playwright-cli run-code --filename=site-test/weave-design-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.route('**/*', route => route.continue());
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  const title = await page.locator('h1').boundingBox();
  const actions = await page.locator('.hero-actions').boundingBox();
  check(title.x >= 140 && title.x <= 170 && Math.abs(title.y - (960 - actions.y - actions.height)) < 2, 'Keep the hero copy at its horizontal position and vertically centered.');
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
    for (const id of ['home', 'about', 'project-details', 'articles', 'contact']) {
      await page.locator('#' + id).evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - (el.id === 'home' ? 0 : 100), behavior: 'instant' }));
      await page.waitForTimeout(100);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Page overflow at ' + width);
      await page.screenshot({ path: 'output/playwright/space-local/' + width + '-' + height + '-' + id + '.png' });
    }
    if (height <= 640) {
      check(await page.locator('.internship').evaluateAll(els => els.every(el => !el.inert && !el.hasAttribute('aria-hidden') && getComputedStyle(el).visibility === 'visible')), 'Short viewports expose all internships for normal reading.');
      for (const id of ['qia', 'hopscotch', 'carta', 'base', 'smarthr', 'asahi']) {
        await page.locator('#internship-' + id).scrollIntoViewIfNeeded();
        check(await page.locator('#internship-' + id + ' .internship-logo img').evaluate(el => el.complete && el.naturalWidth > 0), 'Load logo in the normal reading layout.');
        await page.screenshot({path: 'output/playwright/internship/' + width + '-' + height + '-' + id + '.png'});
      }
      continue;
    }
    const travel = await page.locator('.internship-track').evaluate(el => ({ top: scrollY + el.getBoundingClientRect().top, distance: el.offsetHeight - el.querySelector('.internship-stage').offsetHeight }));
    for (let i = 0; i < 6; i++) {
      await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), travel.top + travel.distance * (i + .15) / 6);
      await page.waitForTimeout(550);
      check(await page.locator('.internship.is-active').count() === 1, 'Show one internship per stage.');
      check(await page.locator('.internship.is-active').evaluate(el => !el.inert && !el.hasAttribute('aria-hidden')), 'Active internship is accessible.');
      check(await page.locator('.internship.is-active .internship-copy, .internship.is-active .internship-logo').evaluateAll(els => els.every(el => {
        const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 140 && b.bottom <= innerHeight - 100;
      })), 'Internship content must fit ' + width + 'x' + height + ', internship ' + i);
      check(await page.locator('.internship.is-active .internship-logo img').count() === 1, 'Each internship has its official logo.');
      check(await page.locator('.internship.is-active .internship-logo img').evaluateAll(els => els.every(el => el.complete && el.naturalWidth > 0)), 'Load official logos without cropping.');
      check(await page.locator('.internship.is-active .internship-logo img').evaluateAll(els => els.every(el => {
        const image = el.getBoundingClientRect(), panel = el.closest('figure').getBoundingClientRect();
        return image.left >= panel.left && image.right <= panel.right && image.top >= panel.top && image.bottom <= panel.bottom;
      })), 'Keep the entire logo within its light background: ' + width + ', internship ' + i);
      await page.screenshot({ path: 'output/playwright/internship/' + width + '-' + height + '-' + i + '.png' });
    }
    await page.mouse.wheel(0, -travel.distance / 6);
    await page.waitForTimeout(300);
    check(await page.locator('#internship-smarthr').evaluate(el => el.classList.contains('is-active')), 'Reverse scrolling restores the previous internship.');
  }
  return 'PASS: reference hero and expanding window, six internships, reverse scrolling, desktop and mobile content geometry.';
}
