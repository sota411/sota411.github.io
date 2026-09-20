// playwright-cli run-code --filename=site-test/weave-design-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.route('**/*', route => route.continue());
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  const firstImageWidth = await page.locator('.project-image').first().evaluate(el => el.getBoundingClientRect().width);
  check(firstImageWidth > 1200, 'The lead project image fills the editorial Works width.');
  const images = await page.locator('.project-image').evaluateAll(els => els.map(el => {
    const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height };
  }));
  check(images[1].x < images[2].x && images[1].width > images[2].width && images[1].y < images[2].y, 'Vary image size and vertical placement within the editorial grid.');
  check(images[3].x > images[0].x && images[3].width < images[0].width, 'Inset the closing image.');
  const firstImage = page.locator('.project-image').first();
  const top = images[0].y;
  await page.evaluate(top => scrollTo({ top: top - 760, behavior: 'instant' }), top);
  await page.waitForTimeout(100);
  const clip = await firstImage.evaluate(el => getComputedStyle(el).clipPath);
  const scale = await firstImage.locator('img').evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m11);
  check(scale > 1 && scale < 1.055 && clip !== 'none', 'Reveal a slightly enlarged image as it enters the viewport.');
  await page.mouse.wheel(0, 360);
  await page.waitForTimeout(150);
  check(await firstImage.locator('img').evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m11) < scale, 'Native scroll opens the image.');
  await page.mouse.wheel(0, -360);
  await page.waitForTimeout(150);
  check(await firstImage.evaluate(el => getComputedStyle(el).clipPath) === clip, 'Reverse scrolling restores the same crop.');
  await firstImage.focus();
  check(await firstImage.evaluate(el => getComputedStyle(el).clipPath) === 'none', 'Keyboard focus shows the entire linked image.');
  await firstImage.evaluate(el => el.blur());
  await page.locator('.menu-toggle').click();
  await page.locator('#motion-toggle').click();
  await page.keyboard.press('Escape');
  check(await firstImage.evaluate(el => getComputedStyle(el).clipPath) === 'none', 'Motion off shows the entire image.');
  await page.locator('.menu-toggle').click();
  await page.locator('#motion-toggle').click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(100);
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
    for (let i = 0; i < 4; i++) {
      const project = page.locator('.project').nth(i);
      await project.evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 100, behavior: 'instant' }));
      await page.waitForTimeout(100);
      check(await project.evaluate(el => !el.inert && getComputedStyle(el).visibility === 'visible'), 'Each project is independently accessible.');
      check(await project.locator('.project-copy, .project-image').evaluateAll(els => els.every(el => {
        const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth;
      })), 'Project content stays within ' + width + 'x' + height + ', project ' + i);
      const image = await project.locator('.project-image').boundingBox();
      const copy = await project.locator('.project-copy').boundingBox();
      check(copy.y >= image.y + image.height, 'Keep the caption below its image.');
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Works cannot cause horizontal overflow.');
      await page.screenshot({ path: 'output/playwright/space-local/' + width + '-' + height + '-project-' + i + '.png' });
    }
  }
  return 'PASS: reference hero and expanding window, four editorial projects, desktop and mobile content geometry.';
}
