// playwright-cli run-code --filename=site-test/weave-article-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const checkReading = async () => {
    const layout = await page.evaluate(() => {
      const body = document.querySelector('.article-page__body');
      const toc = document.querySelector('.article-page__toc');
      window.scrollBy({top:body.getBoundingClientRect().top - 20,behavior:'instant'});
      const rect = body.getBoundingClientRect();
      return {
        covered: [...document.querySelectorAll('.site-nav > *')].some(el => el.getBoundingClientRect().bottom > rect.top),
        measure: rect.width / parseFloat(getComputedStyle(body).fontSize),
        gap: toc?.offsetWidth ? toc.getBoundingClientRect().left - rect.right : 0,
      };
    });
    check(!layout.covered, 'Menu and Contact scroll away before the text.');
    check(layout.measure <= 41 && layout.gap <= 80, 'Keep lines and the distance to the TOC bounded.');
  };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:1440, height:960});
  await page.goto(base);
  const fonts = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  const urls = await page.locator('.article-card').evaluateAll(els => els.map(el => el.href));
  check(urls.length === 12, 'All published articles are included.');
  for (const url of urls) {
    await page.goto(url);
    check(await page.locator('.site-nav').evaluate(el => getComputedStyle(el).fontFamily) === fonts, 'Navigation typography matches the portfolio: '+url);
    await checkReading();
    check(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor) === 'rgb(247, 247, 245)', 'Use the same softened white background.');
    check(await page.locator('h1').count() === 1, 'Keep one article title.');
    check(await page.locator('.article-page__toc a').evaluateAll(links => links.every(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))), 'Every TOC entry has a heading.');
  }
  await page.goto(base+'articles/vscode-theme-changer.html');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path:'output/playwright/article-desktop.png'});
  await page.getByRole('button', {name:'メニューを開く'}).click();
  await page.locator('#site-menu a').filter({hasText:'Notes'}).click();
  check(await page.evaluate(() => location.hash) === '#articles', 'The shared menu returns to Notes.');
  await page.goto(base+'articles/vscode-theme-changer.html');
  const tocLink = page.locator('.article-page__toc a').nth(2);
  const target = await tocLink.getAttribute('href');
  await tocLink.click();
  await page.waitForTimeout(800);
  check(await page.locator(target).evaluate(el => el.getBoundingClientRect().top >= 16), 'TOC targets have space above the heading.');
  check(await tocLink.getAttribute('aria-current') === 'true', 'TOC follows the current section.');
  for (const width of [700,390,320]) {
    await page.setViewportSize({width,height:844});
    for (const url of urls) {
      await page.goto(url);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No article overflow at '+width+': '+url);
      await checkReading();
    }
    await page.goto(base+'articles/vscode-theme-changer.html');
    await page.screenshot({path:'output/playwright/article-'+width+'.png'});
    await page.addStyleTag({content:'html {font-size:200% !important}'});
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '200% text remains within the viewport.');
    check(await page.locator('.article-page__body').evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 32, 'Article text scales with user settings.');
  }
  const context = await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  try {
    const staticPage = await context.newPage();
    await staticPage.goto(base+'articles/vscode-theme-changer.html');
    check(await staticPage.locator('.article-page__body').isVisible(), 'Article content works without JavaScript.');
    await staticPage.getByRole('button', {name:'メニューを開く'}).click();
    check(await staticPage.locator('#site-menu').isVisible(), 'Native navigation works without JavaScript.');
    await staticPage.locator('#site-menu a').filter({hasText:'Projects'}).click();
    check(await staticPage.evaluate(() => location.hash) === '#project-details', 'Projects navigation works without JavaScript.');
  } finally { await context.close(); }
  check(errors.length === 0, 'No runtime errors: '+errors.join(', '));
  return 'PASS: 12 articles, shared typography/navigation, TOC, 1440/700/390/320px, text scaling and no-JavaScript.';
}
