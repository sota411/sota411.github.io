// Run against the local HTTP preview with Playwright CLI's run-code --filename.
async page => {
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const errors = [];
  const onError = error => errors.push(error.message);
  const menu = async () => { await page.locator('.menu-toggle').click(); };
  await page.route('**/*', route => route.continue());
  page.on('pageerror', onError);
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(base);
    await page.locator('[data-sig="20"][data-scan="ready"]').waitFor();
    await page.waitForTimeout(700);
    check(await page.locator('[data-sig="20"]').evaluate(el => +el.style.getPropertyValue('--wash-progress')) === 0, 'About stays in ink before entering the section.');
    await page.locator('.menu-toggle').focus();
    await page.keyboard.press('Enter');
    check(await page.locator('#site-menu').isVisible(), 'Keyboard opens the native menu.');
    check(await page.locator('#site-menu a[href="#project-details"]').count() === 1, 'The hamburger menu links directly to Projects.');
    await page.locator('#site-menu a[href="#project-details"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const top = document.querySelector('#project-details').getBoundingClientRect().top;
      return top >= 0 && top < innerHeight * .6;
    });
    check(await page.locator('.project').evaluateAll(els => els.every(el => !el.inert && getComputedStyle(el).visibility === 'visible')), 'Project details remain in normal reading order.');
    await menu();
    await page.keyboard.press('Escape');
    check(await page.locator('.menu-toggle').evaluate(el => el === document.activeElement), 'Escape restores focus to the menu button.');
    await menu();
    await page.locator('#motion-toggle').click();
    await page.locator('#site-menu a[href="#works"]').click();
    await page.waitForTimeout(100);
    check(await page.locator('.workspace-panel').evaluate(el => el.getBoundingClientRect().width > innerWidth * .9), 'Opening Works while paused must reveal a usable window.');
    check(await page.locator('#site-menu').isHidden(), 'Navigation closes the menu.');
    await menu();
    await page.locator('#motion-toggle').click();
    await page.keyboard.press('Escape');
    await page.locator('.folder-link[data-finder-open]').click();
    await page.locator('.file-link[href="#project-mac"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => Math.abs(document.querySelector('#project-mac').getBoundingClientRect().top - 100) < 2);
    await page.waitForTimeout(700);
    check(await page.locator('#project-mac .project-row-link').getAttribute('href') === 'https://github.com/sota411/denpaninngenn_adb', 'Preserve the project destination.');
    await page.keyboard.press('Tab');
    check(await page.evaluate(() => !!document.activeElement.closest('#project-mac')), 'After opening a project, keyboard navigation continues in that project.');
    await menu();
    await page.locator('#site-menu a[href="#internship"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => Math.abs(document.querySelector('.internship-stage').getBoundingClientRect().top) < 2);
    check(await page.locator('.internship').count() === 6, 'Include qia and the five new internship destinations.');
    await page.locator('.internship-steps a[href="#internship-base"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#internship-base').classList.contains('is-active'));
    await page.keyboard.press('Tab');
    check(await page.evaluate(() => !!document.activeElement.closest('#internship-base')), 'Company selection continues keyboard navigation inside that internship.');

    await menu();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.locator('#motion-toggle').click();
    check(await page.evaluate(() => document.documentElement.dataset.motion === 'off'), 'Pause motion.');
    check(await page.evaluate(() => document.documentElement.scrollHeight) === height, 'Pause preserves page height.');
    await page.keyboard.press('Escape');
    await page.locator('.internship-steps a[href="#internship-smarthr"]').click();
    await page.waitForFunction(() => document.querySelector('#internship-smarthr').classList.contains('is-active'));
    check(await page.locator('#internship-smarthr .internship-logo img').evaluate(el => el.complete && el.naturalWidth > 0), 'Company selection and logo loading still work while paused.');
    await menu();
    await page.locator('#site-menu a[href="#articles"]').click();
    const total = await page.locator('.article-card').count();
    check(await page.locator('.article-card:visible').count() === 3, 'Initially show three notes.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === total, 'Expand all notes.');
    await page.locator('.more-notes').click();
    check(await page.locator('.article-card:visible').count() === 3, 'Collapse notes.');
    await menu();
    await page.locator('#motion-toggle').click();
    await page.keyboard.press('Escape');

    for (const width of [320, 390, 500, 700, 768, 1024, 1536]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Horizontal overflow at ' + width);
      for (const selector of ['#hero-title', '.hero-actions', '.contact-email']) {
        check(await page.locator(selector).evaluate(el => { const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), 'Clipped text: ' + selector + ' at ' + width);
      }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    check(await page.locator('#motion-toggle').isDisabled(), 'Respect reduced motion.');
    check(await page.locator('.project').evaluateAll(els => els.every(el => !el.inert && getComputedStyle(el).visibility === 'visible')), 'All projects remain accessible with reduced motion.');
    check(await page.locator('.internship').evaluateAll(els => els.every(el => !el.inert && getComputedStyle(el).visibility === 'visible')), 'All internships remain accessible with reduced motion.');
    check(await page.locator('.sig-color').evaluateAll(els => els.every(el => getComputedStyle(el).visibility === 'hidden')), 'Reduced motion retains ink-only artwork.');
    const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const staticPage = await staticContext.newPage();
      await staticPage.goto(base);
      check(await staticPage.locator('.article-card:visible').count() === total, 'All notes are available without JavaScript.');
      check(await staticPage.locator('.project:visible, .project-row:visible').count() === 6, 'All projects are available without JavaScript.');
      check(await staticPage.locator('.internship:visible').count() === 6, 'All internships are available without JavaScript.');
      check(await staticPage.locator('#motion-toggle').isHidden(), 'Hide the inactive motion control.');
      await staticPage.locator('.menu-toggle').click();
      check(await staticPage.locator('#site-menu').isVisible(), 'Native menu works without JavaScript.');
    } finally { await staticContext.close(); }
    check(errors.length === 0, 'Browser errors: ' + errors.join('; '));
    return 'PASS: keyboard menu and project navigation, pause, notes, seven widths, reduced motion, and no JavaScript.';
  } finally {
    page.off('pageerror', onError);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(base);
  }
}
