// Run against the local HTTP preview with Playwright CLI's run-code --filename.
async (page) => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'on');
    check(await page.locator('[data-draw]').first().evaluate(path => parseFloat(getComputedStyle(path).strokeDashoffset) > 0), 'The entrance must draw the strands.');
    await page.waitForTimeout(4500);
    await page.locator('.hero-work--featured').hover();
    await page.waitForTimeout(600);
    check(await page.locator('.weave-hero').getAttribute('data-active-ink') === 'blue', 'Hover must select the matching strand.');
    check(await page.locator('.work-peek').evaluate(image => +getComputedStyle(image).opacity > .95), 'Hover must reveal the project preview.');
    await page.locator('.hero-work--second').focus();
    check(await page.locator('.weave-hero').getAttribute('data-active-ink') === 'rose', 'Keyboard focus must activate the same interaction.');
    await page.locator('.hero-work--third').click();
    await page.waitForFunction(() => location.hash === '#project-mac' && document.querySelector('#project-mac').getBoundingClientRect().top < 300);
    check(await page.locator('#project-mac a').first().getAttribute('href') === 'https://github.com/sota411/denpaninngenn_adb', 'The project destination must remain intact.');
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'off' && document.getAnimations().every(a => a.playState !== 'running')), 'Pause must stop all animations.');
    await page.locator('.nav-links a[href="#articles"]').click();
    check(await page.locator('.article-card:visible').count() === 3, 'Show the latest three notes initially.');
    const total = await page.locator('.article-card').count();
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
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), `Horizontal overflow at ${width}px.`);
      for (const selector of ['.hero-identity', '.hero-work--featured', '.hero-work--second', '.hero-work--third']) {
        check(await page.locator(selector).evaluate(element => element.getBoundingClientRect().right <= innerWidth), `${selector} overflows at ${width}px.`);
      }
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'off');
    check(await page.locator('#motion-toggle').isDisabled(), 'Respect the OS motion preference.');
    check(await page.evaluate(() => document.getAnimations().every(a => a.playState !== 'running')), 'Reduced motion must not animate.');
    check(await page.locator('[data-draw]').first().evaluate(path => parseFloat(getComputedStyle(path).strokeDashoffset) === 0), 'Reduced motion must show completed strands.');

    const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const staticPage = await staticContext.newPage();
      await staticPage.goto(base);
      check(await staticPage.locator('.article-card:visible').count() === total, 'All notes must remain accessible without JavaScript.');
      await staticPage.locator('.hero-work--featured').click();
      check(staticPage.url().endsWith('#project-vscode'), 'Works must remain reachable without JavaScript.');
      check(await staticPage.locator('#motion-toggle').isHidden(), 'Do not expose a nonfunctional pause control without JavaScript.');
    } finally {
      await staticContext.close();
    }
    check(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
    return 'PASS: entrance, hover, keyboard, works, pause/resume, notes, contact, six viewport widths, reduced motion, no JavaScript, browser errors.';
  } finally {
    page.off('pageerror', onError);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.goto(base);
  }
}
