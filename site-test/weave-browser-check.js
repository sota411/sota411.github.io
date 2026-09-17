// Run against the local HTTP preview with Playwright CLI's run-code --filename.
async (page) => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    const introContext = await page.context().browser().newContext({ viewport: { width: 1536, height: 1024 }, reducedMotion: 'no-preference' });
    try {
      const introPage = await introContext.newPage();
      introPage.on('pageerror', onError);
      await introPage.clock.install({ time: new Date('2026-09-18T00:00:00Z') });
      await introPage.clock.pauseAt(new Date('2026-09-18T00:00:01Z'));
      await introPage.goto(base);
      await introPage.locator('[data-sig="17"][data-scan="ready"]').waitFor();
      await introPage.clock.runFor(16);
      check(await introPage.locator('[data-sig] .sig-color').count() === 4, 'All four selected drawings need a registered watercolor layer.');
      check(await introPage.locator('[data-draw]').first().evaluate(path => parseFloat(getComputedStyle(path).strokeDashoffset) > .9), 'The entrance starts before the strands are drawn.');
      await introPage.clock.runFor(934);
      const phase = await introPage.evaluate(() => {
        const ink = document.querySelector('#scan-17-ink path').getBBox();
        const color = document.querySelector('#scan-17-color path').getBBox();
        return { ink: ink.width, color: color.width, mask: getComputedStyle(document.querySelector('[data-sig="17"] .sig-color')).maskImage };
      });
      check(phase.color > 0 && phase.ink > phase.color + .1 && phase.mask !== 'none', 'The ink wave must visibly lead a smaller watercolor wave.');
      await introPage.screenshot({ path: 'output/playwright/sig-wash/test-0950ms.png' });
      await introPage.clock.runFor(650);
      await introPage.screenshot({ path: 'output/playwright/sig-wash/test-1600ms.png' });
      await introPage.clock.runFor(1600);
      check(await introPage.locator('[data-sig="17"]').evaluate(el => +el.style.getPropertyValue('--wash-progress') === 1), 'The entrance must complete within 3.2 seconds.');
      await introPage.screenshot({ path: 'output/playwright/sig-wash/test-complete.png' });
    } finally { await introContext.close(); }
    await page.route('**/*', route => route.continue());
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'on');
    check(await page.locator('[data-sig] .sig-color').count() === 4, 'All four selected drawings need a registered watercolor layer.');
    check(await page.locator('#workspace-demo').count() === 0, 'The composition must not be replaced by an editor demonstrator.');
    check(await page.locator('.hero-name-first').evaluate(element => parseFloat(getComputedStyle(element).fontSize) > innerWidth * .1), 'The opening must retain display-sized typography.');
    check(await page.locator('.sig-figure').evaluate(element => element.getBoundingClientRect().width > innerWidth * .4), 'The opening character must be the main illustration.');
    await page.waitForFunction(() => +document.querySelector('[data-sig="17"]').style.getPropertyValue('--wash-progress') === 1);
    const initialPath = await page.locator('[data-morph]').first().getAttribute('d');
    const initialFigure = await page.locator('.sig-figure').boundingBox();
    await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
    await page.waitForTimeout(150);
    const unfoldedPath = await page.locator('[data-morph]').first().getAttribute('d');
    const unfoldedFigure = await page.locator('.sig-figure').boundingBox();
    check(initialPath !== unfoldedPath, 'Scrolling must change the actual line geometry.');
    check(initialFigure.x - unfoldedFigure.x > 8 && initialFigure.x - unfoldedFigure.x <= 25, 'The figure must have restrained foreground parallax.');
    check(Math.abs((await page.locator('.hero-screen').boundingBox()).y) < 1, 'The composition must stay on screen while it unfolds.');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(150);
    check(await page.locator('[data-morph]').first().getAttribute('d') === initialPath, 'Scrolling back must restore the original curve geometry.');

    for (const id of ['11', '19', '20']) {
      const drawing = page.locator(`[data-sig="${id}"]`);
      const position = async top => {
        await drawing.evaluate((el, top) => scrollTo({ top: scrollY + el.closest('[data-scene]').getBoundingClientRect().top - top, behavior: 'instant' }), top);
        await page.waitForTimeout(100);
      };
      await position(760);
      await page.locator(`[data-sig="${id}"][data-scan="ready"]`).waitFor();
      const start = await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress'));
      const startShape = await page.locator(`#scan-${id}-color path`).getAttribute('d');
      await position(180);
      const end = await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress'));
      check(end > start + .5, `Scrolling must develop watercolor for Sig ${id}.`);
      check(await page.locator(`#scan-${id}-color path`).getAttribute('d') !== startShape, `The visible paint mask must expand for Sig ${id}.`);
      await position(760);
      check(Math.abs(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) - start) < .003, `Scrolling back must restore the same drawing phase for Sig ${id}.`);
      check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).maskImage !== 'none'), 'Use an actual painted mask, not opacity alone.');
    }

    await page.locator('.nav-links a[href="#works"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#works' && document.querySelector('#works').getBoundingClientRect().top < 150);
    await page.locator('.project-index a[href="#project-mac"]').click();
    await page.waitForFunction(() => location.hash === '#project-mac' && document.querySelector('#project-mac').getBoundingClientRect().top < 300);
    check(await page.locator('#project-mac a').first().getAttribute('href') === 'https://github.com/sota411/denpaninngenn_adb', 'The actual project destination must remain intact.');
    check(await page.locator('.works-heading [data-scene-ink]').first().evaluate(path => +path.style.strokeDashoffset) === 0, 'A completed chapter must retain its finished strands.');
    await page.locator('#internship').evaluate(element => scrollTo({ top: scrollY + element.getBoundingClientRect().top - 100, behavior: 'instant' }));
    await page.waitForTimeout(150);
    check(await page.locator('.nav-links a[aria-current]').getAttribute('href') === '#about', 'A direct jump to experience must highlight About, even when its heading was skipped.');
    const heightBeforePause = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'off' && document.getAnimations().every(a => a.playState !== 'running')), 'Pause must stop every animation.');
    check(await page.evaluate(() => document.documentElement.scrollHeight) === heightBeforePause, 'Pausing must not change the page height.');
    check(await page.locator('[data-scene-ink]').first().evaluate(path => +path.style.strokeDashoffset) === 0, 'Paused scenes must show complete lines.');
    check(await page.locator('.sig-color').evaluateAll(els => els.every(el => getComputedStyle(el).maskImage === 'none')), 'Pause must reveal the complete watercolor in every scene.');
    await page.locator('.nav-links a[href="#articles"]').click();
    const total = await page.locator('.article-card').count();
    check(await page.locator('.article-card:visible').count() === 3, 'Show the latest three notes initially.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === total, 'Expand must expose every note.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === 3, 'Collapse must restore three notes.');
    await page.locator('.nav-links a[href="#contact"]').click();
    check(await page.locator('.contact-email').getAttribute('href') === 'mailto:sikre04@gmail.com', 'Contact must retain the actual address.');
    await page.locator('.nav-home').click();
    await page.locator('#motion-toggle').click();
    await page.waitForFunction(() => document.getAnimations().some(a => a.playState === 'running'));

    for (const width of [320, 390, 500, 700, 768, 1024, 1536]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(120);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), `Horizontal overflow at ${width}px.`);
      for (const selector of ['.hero-name-first', '.hero-name-last', '.works-heading .display-heading', '.about-heading .display-heading', '.notes-heading .display-heading', '.contact-email']) {
        check(await page.locator(selector).evaluate(element => {
          const box = element.getBoundingClientRect();
          return box.left >= -1 && box.right <= innerWidth + 1;
        }), `${selector} is clipped at ${width}px.`);
      }
      if (width <= 700) {
        for (const top of [0, 200]) {
          await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
          await page.waitForTimeout(100);
          check(await page.evaluate(() => document.querySelector('.sig-figure').getBoundingClientRect().bottom <= document.querySelector('.hero-introduction').getBoundingClientRect().top), `Hero artwork overlaps its introduction at ${width}px.`);
        }
        for (const [section, art, copy] of [
          ['#articles', '.scene-sig--curl', '.notes-heading .display-heading'],
          ['#contact', '.scene-sig--profile', '.contact-copy > p'],
        ]) {
          await page.locator(section).evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 80, behavior: 'instant' }));
          await page.waitForTimeout(100);
          const drawingBox = await page.locator(art).boundingBox();
          const textBox = await page.locator(copy).boundingBox();
          check(section === '#articles' ? textBox.y + textBox.height < drawingBox.y : drawingBox.y + drawingBox.height < textBox.y, `Artwork overlaps readable text in ${section} at ${width}px.`);
        }
      }
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'off');
    check(await page.locator('#motion-toggle').isDisabled(), 'Respect the OS motion preference.');
    check(await page.evaluate(() => document.getAnimations().every(a => a.playState !== 'running')), 'Reduced motion must not animate.');
    check(await page.locator('[data-draw]').first().evaluate(path => parseFloat(getComputedStyle(path).strokeDashoffset) === 0), 'Reduced motion must show complete strands.');
    check(await page.locator('.weave-hero').evaluate(element => element.offsetHeight === element.querySelector('.hero-screen').offsetHeight), 'Reduced motion should not have a long pinned introduction.');

    const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const staticPage = await staticContext.newPage();
      await staticPage.goto(base);
      check(await staticPage.locator('.article-card:visible').count() === total, 'All notes must remain accessible without JavaScript.');
      check(await staticPage.locator('[data-sig] .sig-ink').count() === 4, 'All four original drawings must exist without JavaScript.');
      check(await staticPage.locator('[data-sig] .sig-color').count() === 4, 'All watercolor layers must exist without JavaScript.');
      await staticPage.locator('.project-index a').first().click();
      check(staticPage.url().endsWith('#project-vscode'), 'Works must remain reachable without JavaScript.');
      check(await staticPage.locator('#motion-toggle').isHidden(), 'Do not expose a nonfunctional pause control without JavaScript.');
    } finally {
      await staticContext.close();
    }
    check(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
    return 'PASS: timed ink-before-color reveal, registered artwork, all three reversible chapter scans, curve morph and parallax, keyboard navigation, stable pause/resume, notes, contact, seven widths, reduced motion, no JavaScript, browser errors.';
  } finally {
    page.off('pageerror', onError);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
  }
}
