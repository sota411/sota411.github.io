// Run against the local HTTP preview with Playwright CLI's run-code --filename.
async (page) => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const onError = error => errors.push(error.message);
  const progress = el => +el.style.getPropertyValue('--wash-progress');
  page.on('pageerror', onError);
  try {
    const delayedContext = await page.context().browser().newContext({ viewport: { width: 1440, height: 960 } });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    try {
      const delayed = await delayedContext.newPage();
      await delayed.route('**/assets/weave/site.js*', async route => { await gate; await route.continue(); });
      await delayed.goto(base, { waitUntil: 'commit' });
      await delayed.locator('.sig-ink').first().waitFor();
      check(await delayed.locator('.sig-color, .landscape-color').evaluateAll(els => els.every(el => getComputedStyle(el).visibility === 'hidden')), 'No paint may flash before the animation module loads.');
      check(await delayed.locator('.sig-ink, .landscape-ink').evaluateAll(els => els.every(el => getComputedStyle(el).filter === 'grayscale(1)')), 'Original ink accents must also be monochrome before initialization.');
      await delayed.screenshot({ path: 'output/playwright/ink-landscape/test-delayed-js.png' });
    } finally { release(); await delayedContext.close(); }

    await page.route('**/*', route => route.continue());
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(base);
    await page.locator('[data-sig="17"][data-scan="ready"]').waitFor();
    await page.waitForTimeout(4200);
    check(await page.evaluate(() => scrollY) === 0, 'Start at the top.');
    check(await page.locator('[data-sig="17"]').evaluate(progress) === 0, 'Waiting must never color the opening.');
    check(await page.locator('#scan-17-color path').evaluate(el => el.getBBox().width) === 0, 'The actual initial paint mask must be empty.');
    check(await page.locator('[data-landscape]').count() === 3, 'Integrate the twelve motifs into three landscapes.');
    await page.screenshot({ path: 'output/playwright/ink-landscape/test-wire.png' });
    const travel = await page.locator('.weave-hero').evaluate(el => el.offsetHeight - el.querySelector('.hero-screen').offsetHeight);
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), travel / 2);
    await page.waitForTimeout(120);
    const half = await page.locator('[data-sig="17"]').evaluate(progress);
    check(half > .45 && half < .55, 'Scroll halfway to reveal part of the pigment.');
    check(await page.locator('#scan-17-color path').evaluate(el => el.getBBox().width) > .3, 'Use a real expanding mask.');
    await page.waitForTimeout(800);
    check(await page.locator('[data-sig="17"]').evaluate(progress) === half, 'Color must stay still while scrolling stops.');
    await page.screenshot({ path: 'output/playwright/ink-landscape/test-half.png' });
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), travel);
    await page.waitForTimeout(100);
    check(await page.locator('[data-sig="17"]').evaluate(progress) === 1, 'Finish the opening through scroll.');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(100);
    check(await page.locator('[data-sig="17"]').evaluate(progress) === 0, 'Returning to the top must restore pure ink.');
    check(await page.locator('.hero-screen').evaluate(el => Math.abs(el.getBoundingClientRect().top) < 1), 'Retain the pinned opening.');

    for (const scene of await page.locator('.art-track').all()) {
      const drawing = scene.locator('[data-sig]');
      const id = await drawing.getAttribute('data-sig');
      const top = await scene.evaluate(el => scrollY + el.getBoundingClientRect().top - (el.hasAttribute('data-inline-scene') ? document.querySelector('.site-nav').offsetHeight : 0));
      const travel = await scene.evaluate(el => el.hasAttribute('data-inline-scene') ? el.querySelector('.art-stage').offsetHeight * .4 : el.offsetHeight - el.querySelector('.art-stage').offsetHeight);
      const move = async amount => {
        await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top + travel * amount);
        await page.waitForTimeout(100);
      };
      await move(0);
      await page.waitForFunction(id => document.querySelector('[data-sig="' + id + '"]').dataset.scan === 'ready', id);
      check(await drawing.evaluate(progress) === 0, 'Full scene enters in ink: ' + id);
      await move(.5);
      const middle = await drawing.evaluate(progress);
      const shape = await page.locator('#scan-' + id + '-color path').getAttribute('d');
      check(middle > .35 && middle < .65, 'Each scene must have a visible partial color stage: ' + id);
      check(await scene.locator('[data-sig], [data-landscape]').evaluateAll(els => new Set(els.map(el => el.style.getPropertyValue('--wash-progress'))).size === 1), 'Character and environment share the same color phase: ' + id);
      await move(1);
      check(await drawing.evaluate(progress) === 1, 'Each scene must reach full color: ' + id);
      await move(.5);
      check(await page.locator('#scan-' + id + '-color path').getAttribute('d') === shape, 'Reverse scroll must restore the exact pigment front: ' + id);
    }

    check(await page.locator('.content-section, .weave-hero, .site-footer').evaluateAll(els => els.every(el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)')), 'Chapters must not introduce opaque color bands.');
    check(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundImage.includes('linear-gradient')), 'Use one continuous ground for the whole page.');
    check(await page.locator('.journey-lines path').evaluateAll(paths => paths.length === 5 && paths.every(path => (path.getAttribute('d').match(/M/g) || []).length === 1 && path.getPointAtLength(path.getTotalLength()).y >= document.querySelector('#main').offsetHeight)), 'All five lines must extend without a break beyond the final chapter.');

    await page.locator('.nav-links a[href="#works"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#works' && document.querySelector('#works').getBoundingClientRect().top < 150);
    await page.locator('.project-index a[href="#project-mac"]').click();
    await page.waitForFunction(() => location.hash === '#project-mac' && document.querySelector('#project-mac').getBoundingClientRect().top < 300);
    check(await page.locator('#project-mac a').first().getAttribute('href') === 'https://github.com/sota411/denpaninngenn_adb', 'Preserve the project destination.');
    await page.locator('#internship').evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 100, behavior: 'instant' }));
    await page.waitForTimeout(100);
    check(await page.locator('.nav-links a[aria-current]').getAttribute('href') === '#about', 'Direct experience jumps must highlight About.');
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const washBeforePause = await page.locator('[data-sig], [data-landscape]').evaluateAll(els => els.map(el => el.style.getPropertyValue('--wash-progress')).join(','));
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'off' && document.getAnimations().every(a => a.playState !== 'running')), 'Pause must stop all animation.');
    check(await page.evaluate(() => document.documentElement.scrollHeight) === height, 'Pause must preserve page height.');
    check(await page.locator('[data-sig], [data-landscape]').evaluateAll(els => els.map(el => el.style.getPropertyValue('--wash-progress')).join(',')) === washBeforePause, 'Pause must preserve the current paint phase.');
    await page.locator('.nav-links a[href="#articles"]').click();
    const total = await page.locator('.article-card').count();
    check(await page.locator('.article-card:visible').count() === 3, 'Initially show three notes.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === total, 'Expose all notes.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === 3, 'Collapse notes.');
    await page.locator('.nav-links a[href="#contact"]').click();
    check(await page.locator('.contact-email').getAttribute('href') === 'mailto:sikre04@gmail.com', 'Preserve contact.');
    await page.locator('.nav-home').click();
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'on'), 'Resume scroll-driven rendering.');

    for (const width of [320, 390, 500, 700, 768, 1024, 1536]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(150);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Horizontal overflow at ' + width);
      for (const selector of ['.hero-name-first', '.hero-name-last', '.works-heading .display-heading', '.about-heading .display-heading', '.notes-heading .display-heading', '.contact-email']) {
        check(await page.locator(selector).evaluate(el => { const box = el.getBoundingClientRect(); return box.left >= -1 && box.right <= innerWidth + 1; }), 'Clipped text: ' + selector + ' at ' + width);
      }
      if (width <= 700) {
        for (const top of [0, 200]) {
          await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
          await page.waitForTimeout(80);
          check(await page.evaluate(() => document.querySelector('#hero-title').getBoundingClientRect().bottom < document.querySelector('.sig-figure').getBoundingClientRect().top), 'Hero name overlaps its illustration at ' + width);
        }
        for (const [section, art, copy] of [['#articles', '.scene-sig--curl', '.notes-heading .display-heading'], ['#contact', '.scene-sig--profile', '.contact-copy > p']]) {
          await page.locator(section).evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 80, behavior: 'instant' }));
          await page.waitForTimeout(80);
          const drawing = await page.locator(art).boundingBox(), text = await page.locator(copy).boundingBox();
          check(section === '#articles' ? text.y + text.height < drawing.y : drawing.y + drawing.height < text.y, 'Text overlap in ' + section + ' at ' + width);
        }
      }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'off');
    check(await page.locator('#motion-toggle').isDisabled(), 'Respect reduced motion.');
    check(await page.evaluate(() => document.getAnimations().every(a => a.playState !== 'running')), 'Do not animate reduced motion.');
    check(await page.locator('.weave-hero').evaluate(el => el.offsetHeight === el.querySelector('.hero-screen').offsetHeight), 'Do not pin a reduced-motion introduction.');
    check(await page.locator('.sig-color, .landscape-color').evaluateAll(els => els.every(el => getComputedStyle(el).visibility === 'hidden')), 'Reduced motion must retain the ink-only artwork.');
    const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const staticPage = await staticContext.newPage();
      await staticPage.goto(base);
      check(await staticPage.locator('.article-card:visible').count() === total, 'All notes must remain accessible without JavaScript.');
      check(await staticPage.locator('[data-landscape]').count() === 3, 'The landscapes must exist without JavaScript.');
      check(await staticPage.locator('.sig-color, .landscape-color').evaluateAll(els => els.every(el => getComputedStyle(el).visibility === 'hidden')), 'Without JavaScript, retain the ink-only artwork.');
      await staticPage.locator('.project-index a').first().click();
      check(staticPage.url().endsWith('#project-vscode'), 'Works must remain reachable without JavaScript.');
      check(await staticPage.locator('#motion-toggle').isHidden(), 'Hide a nonfunctional pause control.');
    } finally { await staticContext.close(); }
    check(errors.length === 0, 'Browser errors: ' + errors.join('; '));
    return 'PASS: no paint before scrolling or before JS, no timed coloring, three integrated landscapes and four characters, continuous background and five paths, navigation, pause, notes, seven widths, reduced motion and no JavaScript.';
  } finally {
    page.off('pageerror', onError);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(base);
  }
}
