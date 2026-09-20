// playwright-cli run-code --filename=site-test/weave-text-footer-check.js
async page => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const move = async top => {
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
    await page.waitForTimeout(100);
  };
  const opacity = selector => page.locator(selector).evaluateAll(els => els.map(el => +getComputedStyle(el).opacity));
  const footerShift = () => page.locator('.footer-inner').evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
  await page.route('**/*', route => route.continue());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(base);
  await page.waitForFunction(() => !!document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com"]'));
  await page.evaluate(() => document.fonts.ready);
  check(await page.locator('#about-title .text-reveal > span').count() === 3, 'Reveal the three About lines separately.');
  const titleTop = await page.locator('#about-title').evaluate(el => scrollY + el.getBoundingClientRect().top);
  await move(titleTop - 780);
  const partial = await opacity('#about-title .text-reveal > span');
  check(partial[0] > partial[1] && partial[0] < 1 && partial[2] === 0, 'Reveal lines in order as they enter the viewport.');
  await page.screenshot({ path: 'output/playwright/text-footer/about-partial.png' });
  await move(titleTop - 350);
  check((await opacity('#about-title .text-reveal > span')).every(n => n === 1), 'Fully reveal the About text.');
  await page.screenshot({ path: 'output/playwright/text-footer/about-full.png' });
  await move(titleTop - 780);
  check(JSON.stringify(await opacity('#about-title .text-reveal > span')) === JSON.stringify(partial), 'Reverse scrolling restores the text phase.');

  const noteTop = await page.locator('.article-card').first().evaluate(el => scrollY + el.getBoundingClientRect().top);
  await move(noteTop - 780);
  const noteOpacity = (await opacity('.article-card__body'))[0];
  check(noteOpacity > 0 && noteOpacity < 1, 'Notes reveal gradually.');
  // Check focus visibility without starting a smooth focus scroll during later measurements.
  await page.locator('.article-card').first().evaluate(el => el.focus({ preventScroll: true }));
  check((await opacity('.article-card__body'))[0] === 1, 'Keyboard focus reveals the complete note.');
  await page.locator('.article-card').first().evaluate(el => el.blur());

  for (const [width, height] of [[1440, 960], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const footer = await page.locator('.site-footer').evaluate(el => ({ top: scrollY + el.getBoundingClientRect().top, height: el.offsetHeight }));
    const halfway = footer.top - height + Math.min(footer.height, height) * .5;
    await move(halfway);
    const shift = await footerShift();
    check(shift < -10, 'Footer moves underneath its clipping edge at ' + width);
    await page.screenshot({ path: 'output/playwright/text-footer/footer-half-' + width + '.png' });
    await move(1e7);
    check(Math.abs(await footerShift()) < 1, 'Reveal the complete footer at the page end: ' + width);
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at ' + width);
    await page.screenshot({ path: 'output/playwright/text-footer/footer-full-' + width + '.png' });
    await move(halfway);
    check(Math.abs(await footerShift() - shift) < 1, 'Reverse scroll restores the footer at ' + width);
    await page.locator('.footer-name').evaluate(el => el.focus({ preventScroll: true }));
    check(await footerShift() === 0, 'Keyboard focus reveals footer links.');
    await page.locator('.footer-name').evaluate(el => el.blur());
  }
  await page.locator('.menu-toggle').click();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.locator('#motion-toggle').click();
  check(await footerShift() === 0, 'Paused motion uses a normal footer.');
  check((await opacity('.text-reveal > span, .article-card__body')).every(n => n === 1), 'Paused motion exposes all text.');
  check(await page.evaluate(() => document.documentElement.scrollHeight) === height, 'Pausing does not change page height.');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  check(await footerShift() === 0, 'Reduced motion uses a normal footer.');
  check((await opacity('.text-reveal > span, .article-card__body')).every(n => n === 1), 'Reduced motion keeps all text readable.');
  const context = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const plain = await context.newPage();
    await plain.goto(base);
    check(await plain.locator('.text-reveal > span, .article-card__body').evaluateAll(els => els.every(el => getComputedStyle(el).opacity === '1' && getComputedStyle(el).transform === 'none')), 'Text needs no JavaScript to be read.');
    check(await plain.locator('.footer-inner').evaluate(el => getComputedStyle(el).transform === 'none'), 'No-JavaScript footer stays in normal flow.');
  } finally { await context.close(); }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  return 'PASS: staggered text, reversible footer, keyboard, pause, reduced motion, no JavaScript and three viewport sizes.';
}
