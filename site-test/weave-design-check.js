// Run with playwright-cli run-code --filename=site-test/weave-design-check.js.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = 'http://127.0.0.1:8765/';
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/*', route => route.continue());
  await page.goto(base);
  check(await page.locator('.works-stage .project').count() === 4, 'Four projects must share the Works stage, replacing the stacked panels.');
  check(await page.locator('.hero-name-first, .hero-name-last, .display-heading').evaluateAll(els => els.every(el => getComputedStyle(el).fontWeight === '700' && getComputedStyle(el).fontStyle === 'normal')), 'Keep solid bold typography.');
  check(await page.locator('.type-ribbon').count() === 0, 'Keep the decorative technology strip removed.');
  const scene = page.locator('.works-track');
  const move = async fraction => {
    const top = await scene.evaluate((el, fraction) => scrollY + el.getBoundingClientRect().top + (el.offsetHeight - el.querySelector('.art-stage').offsetHeight) * fraction, fraction);
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
    await page.waitForTimeout(150);
  };
  const boxes = () => page.locator('.project').evaluateAll(els => els.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height };
  }));
  await move(0);
  await page.locator('[data-sig="19"][data-scan="ready"]').waitFor();
  const scattered = await boxes();
  check(Math.max(...scattered.map(b => b.y)) - Math.min(...scattered.map(b => b.y)) > 250, 'Works must start as a scattered composition.');
  check(scattered.every(b => b.x >= 0 && b.x + b.width <= 1440 && b.y >= 80 && b.y + b.height <= 960), 'Every scattered project must remain visible.');
  await page.screenshot({ path: 'output/playwright/gallery/desktop-scattered.png' });
  await move(.36);
  check(await page.locator('[data-sig="11"]').evaluate(el => +el.style.getPropertyValue('--wash-progress') === 1 && getComputedStyle(el.parentElement).opacity === '1'), 'Show the complete watercolor before aligning the projects.');
  await page.screenshot({ path: 'output/playwright/gallery/desktop-painted.png' });
  await move(.55);
  const middle = await boxes();
  await page.waitForTimeout(500);
  check(JSON.stringify(await boxes()) === JSON.stringify(middle), 'Gallery must stop moving when scrolling stops.');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.locator('#motion-toggle').click();
  await move(.9);
  check(JSON.stringify(await boxes()) === JSON.stringify(middle), 'Motion off must freeze the gallery.');
  check(await page.evaluate(() => document.documentElement.scrollHeight) === height, 'Pause must preserve page height.');
  await page.locator('#motion-toggle').click();
  await move(1);
  const aligned = await boxes();
  check(Math.max(...aligned.map(b => b.y)) - Math.min(...aligned.map(b => b.y)) < 2, 'Projects must align into one row.');
  check(aligned.every((b, i) => i === 0 || b.x >= aligned[i - 1].x + aligned[i - 1].width + 10), 'Aligned projects must not overlap.');
  await page.screenshot({ path: 'output/playwright/gallery/desktop-aligned.png' });
  await move(0);
  check(JSON.stringify(await boxes()) === JSON.stringify(scattered), 'Reverse scrolling must restore the exact composition.');
  for (const link of await page.locator('.project a').all()) {
    await link.focus();
    check(await link.evaluate(el => {
      const b = el.getBoundingClientRect();
      return b.top >= 80 && b.bottom <= innerHeight && document.elementFromPoint(b.x + b.width / 2, b.y + 20)?.closest('a') === el;
    }), 'Every project link must be visible and unobstructed on keyboard focus.');
  }
  for (const [width, height] of [[1440,960], [900,600], [390,844], [320,568]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['home','works','about','internship','articles','contact']) {
      await page.locator('#' + id).evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - (el.id === 'home' ? 0 : 80), behavior: 'instant' }));
      await page.waitForTimeout(150);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Page overflow at ' + width);
      await page.screenshot({ path: `output/playwright/gallery/${width}-${height}-${id}.png` });
    }
    const email = await page.locator('.contact-email').boundingBox();
    check(email.x >= 0 && email.x + email.width <= width && email.y >= 72 && email.y + email.height <= height, 'Contact must be fully visible at ' + width);
    if (width <= 1050) {
      for (const link of await page.locator('.project a').all()) {
        await link.focus();
        check(await link.evaluate(el => { const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), 'Native gallery must reveal focused projects at ' + width);
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.locator('.about-layout').evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 140, behavior: 'instant' }));
  const portraitTop = (await page.locator('.profile-portrait').boundingBox()).y;
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(150);
  check(Math.abs((await page.locator('.profile-portrait').boundingBox()).y - portraitTop) < 2, 'Keep the About portrait beside the text.');
  await page.locator('#articles').evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top + 90, behavior: 'instant' }));
  await page.waitForTimeout(150);
  const wash = await page.locator('[data-sig="19"]').evaluate(el => el.style.getPropertyValue('--wash-progress'));
  await page.locator('.more-notes').evaluate(el => el.click());
  await page.waitForTimeout(100);
  check(await page.locator('[data-sig="19"]').evaluate(el => el.style.getPropertyValue('--wash-progress')) === wash, 'Expanding notes must preserve the wash phase.');
  await page.locator('.more-notes').evaluate(el => el.click());
  for (const [width, height] of [[1280,720], [1920,650], [1051,650]]) {
    await page.setViewportSize({ width, height });
    await move(0);
    check((await boxes()).every(b => b.x >= 0 && b.x + b.width <= width && b.y >= 80 && b.y + b.height < height - 30), 'Scattered projects must fit a short desktop viewport: ' + width);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  check(await scene.evaluate(el => el.offsetHeight === el.querySelector('.art-stage').offsetHeight), 'Reduced motion must not create a long pinned gallery.');
  const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const staticPage = await staticContext.newPage();
    await staticPage.goto(base);
    check(await staticPage.locator('.project a').count() === 5, 'All four destinations and source code must remain accessible without JS.');
    for (const link of await staticPage.locator('.project a').all()) {
      await link.focus();
      check(await link.evaluate(el => { const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), 'No-JS gallery must reveal keyboard focus.');
    }
  } finally { await staticContext.close(); }
  return 'PASS: scatter, alignment, reverse, pause, keyboard, four viewports, reduced motion, and no JS.';
}
