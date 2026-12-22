// playwright-cli run-code --filename=site-test/weave-readability-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  await page.route('**/*', route => route.continue());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(await page.evaluate(() => new URL('/', location.href).href));
  await page.locator('html[data-motion]').waitFor();
  const expected = ['ホップスコッチ株式会社', '株式会社CARTA HOLDINGS', 'BASE株式会社', '株式会社SmartHR', '朝日信用金庫'];
  check(await page.locator('.site-nav .brand-mark').count() === 0, 'Remove the upper-left brand icon.');
  for (const company of expected) check((await page.locator('.internship h3').allTextContents()).includes(company), 'Formal company name: ' + company);
  for (const [width, height] of [[1440,960], [390,844], [320,568], [720,480]]) {
    await page.setViewportSize({width, height});
    await page.waitForTimeout(150);
    const small = await page.locator('.hero-description, .profile-facts, .skills-grid p, .internship-description, .article-card__title, .qualifications li, .contact-panel p').evaluateAll(els => els.filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).map(el => el.className));
    check(small.length === 0, 'Body text is at least 16px at ' + width + ': ' + small.join(', '));
    check(await page.locator('.project-image').first().evaluate(el => el.getBoundingClientRect().width >= innerWidth - 1), 'Published full-width project imagery.');
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at ' + width);
  }
  await page.setViewportSize({width:390, height:844});
  await page.goto(await page.evaluate(() => new URL('/#internship-carta', location.href).href));
  await page.locator('html[data-motion]').waitFor();
  await page.waitForTimeout(700);
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  await page.waitForTimeout(150);
  check(await page.locator('.internship-stage').evaluate(stage => {
    const copy = stage.querySelector('.is-active .internship-copy').getBoundingClientRect();
    const logo = stage.querySelector('.is-active .internship-logo').getBoundingClientRect();
    const heading = stage.querySelector('.internship-heading').getBoundingClientRect();
    const steps = stage.querySelector('.internship-steps').getBoundingClientRect();
    return logo.top >= heading.bottom && copy.bottom <= steps.top && copy.height >= 100;
  }), '200% text must not overlap the heading or company navigation.');
  check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow with 200% text.');
  await page.locator('.internship.is-active .text-link').focus();
  check(await page.locator('.internship.is-active .internship-copy').evaluate(el => el.scrollTop > 0), 'Keyboard can read through enlarged internship copy.');
  await page.setViewportSize({width:320, height:568});
  await page.waitForTimeout(150);
  check(await page.locator('.internship').evaluateAll(els => els.every(el => !el.inert && !el.hasAttribute('aria-hidden'))), 'Short enlarged view exposes every internship.');
  check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at 320px with 200% text.');
  check(await page.locator('.site-nav').evaluate(el => el.querySelector('.menu-toggle').getBoundingClientRect().right < el.querySelector('.nav-contact').getBoundingClientRect().left), 'Enlarged navigation controls do not overlap.');
  await page.locator('.menu-toggle').click();
  await page.locator('#site-menu a[href="#project-details"]').click();
  await page.waitForFunction(() => Math.abs(document.querySelector('#project-details').getBoundingClientRect().top - 100) < 2);
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  return 'PASS: formal names, removed icon, readable body sizes, full-width projects, narrow viewports and 200% text.';
}
