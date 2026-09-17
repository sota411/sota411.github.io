// Run against the local HTTP preview with Playwright CLI's run-code --filename.
async (page) => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    await page.route('**/*', route => route.continue());
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'on');
    check(await page.locator('#workspace-demo').count() === 0, 'The composition must not be replaced by an editor demonstrator.');
    check(await page.locator('.hero-name-first').evaluate(element => parseFloat(getComputedStyle(element).fontSize) > innerWidth * .2), 'The opening must use display-sized typography.');
    check(await page.locator('.sig-figure').evaluate(element => element.getBoundingClientRect().width > innerWidth * .27), 'The opening character must occupy the composition, not a small corner.');
    check(await page.locator('[data-draw]').first().evaluate(path => parseFloat(getComputedStyle(path).strokeDashoffset) > 0), 'The entrance must draw the strands.');
    await page.waitForTimeout(3200);
    const initialPath = await page.locator('[data-morph]').first().getAttribute('d');
    const initialFigure = await page.locator('.sig-figure').boundingBox();
    await page.evaluate(() => scrollTo({ top: 450, behavior: 'instant' }));
    await page.waitForTimeout(150);
    const unfoldedPath = await page.locator('[data-morph]').first().getAttribute('d');
    const unfoldedFigure = await page.locator('.sig-figure').boundingBox();
    check(initialPath !== unfoldedPath, 'Scrolling must change the actual line geometry.');
    check(initialFigure.x - unfoldedFigure.x > 100, 'The character must travel across the composition with scroll.');
    check(Math.abs((await page.locator('.hero-screen').boundingBox()).y) < 1, 'The composition must stay on screen while it unfolds.');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(150);
    check(await page.locator('[data-morph]').first().getAttribute('d') === initialPath, 'Scrolling back must restore the original curve geometry.');

    await page.locator('.nav-links a[href="#works"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#works' && document.querySelector('#works').getBoundingClientRect().top < 150);
    const firstInk = await page.locator('.works-heading [data-scene-ink]').first().evaluate(path => +path.style.strokeDashoffset);
    await page.locator('.project-index a[href="#project-mac"]').click();
    await page.waitForFunction(() => location.hash === '#project-mac' && document.querySelector('#project-mac').getBoundingClientRect().top < 300);
    check(await page.locator('#project-mac a').first().getAttribute('href') === 'https://github.com/sota411/denpaninngenn_adb', 'The actual project destination must remain intact.');
    check(await page.locator('.works-heading [data-scene-ink]').first().evaluate(path => +path.style.strokeDashoffset) < firstInk, 'The section drawing must advance as the composition passes through the viewport.');
    await page.locator('#internship').evaluate(element => scrollTo({ top: scrollY + element.getBoundingClientRect().top - 100, behavior: 'instant' }));
    await page.waitForTimeout(150);
    check(await page.locator('.nav-links a[aria-current]').getAttribute('href') === '#about', 'A direct jump to experience must highlight About, even when its heading was skipped.');
    const heightBeforePause = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'off' && document.getAnimations().every(a => a.playState !== 'running')), 'Pause must stop every animation.');
    check(await page.evaluate(() => document.documentElement.scrollHeight) === heightBeforePause, 'Pausing must not change the page height.');
    check(await page.locator('[data-scene-ink]').first().evaluate(path => +path.style.strokeDashoffset) === 0, 'Paused scenes must show complete lines.');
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

    for (const width of [320, 390, 700, 768, 1024, 1536]) {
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
      check(await staticPage.locator('[data-sig] img').count() === 4, 'All four chosen illustrations must exist without JavaScript.');
      await staticPage.locator('.project-index a').first().click();
      check(staticPage.url().endsWith('#project-vscode'), 'Works must remain reachable without JavaScript.');
      check(await staticPage.locator('#motion-toggle').isHidden(), 'Do not expose a nonfunctional pause control without JavaScript.');
    } finally {
      await staticContext.close();
    }
    check(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
    return 'PASS: full-screen composition, drawn entrance, reversible curve morph and figure travel, keyboard navigation, section drawing, stable pause/resume, notes, contact, six widths, reduced motion, no JavaScript, browser errors.';
  } finally {
    page.off('pageerror', onError);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
  }
}
