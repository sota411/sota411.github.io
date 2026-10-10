// Run with playwright-cli run-code --filename site-test/weave-performance-check.js.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const context = await page.context().browser().newContext({ viewport: { width: 390, height: 844 } });
  try {
    const target = await context.newPage();
    const requests = [];
    target.on('request', request => requests.push(request.url()));
    await target.goto(base);
    await target.locator('html[data-motion]').waitFor();
    await target.waitForTimeout(500);
    await target.evaluate(() => document.fonts.ready);
    check(!requests.some(url => /fonts\.(?:googleapis|gstatic)\.com/.test(url)), 'The top page must not request external font services.');
    check(requests.some(url => url.endsWith('/assets/weave/fonts/google-sans-latin-v71.woff2')), 'Load the existing Latin typeface from this site.');
    check(await target.evaluate(() => [...document.fonts].some(font => font.family === 'Google Sans' && font.status === 'loaded')), 'The local font must decode successfully.');
    check(!requests.some(url => /\/img\/sig-19(?:-color)?\./.test(url)), 'Notes artwork must not load before its section is approached.');
    await target.locator('.hero-orbit img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    check(await target.locator('[data-hero-preview]').evaluate(image => image.currentSrc.startsWith('data:image/svg+xml;base64,') && image.decoding === 'sync' && image.complete && image.naturalWidth === 1600), 'The small inline hero SVG must decode for the initial paint.');
    const sources = await target.locator('.hero-orbit img').evaluateAll(images => images.map(image => image.currentSrc));
    check(sources.filter(url => url.endsWith('.avif')).length === 3, 'The three optimized hero images must use AVIF.');
    check(sources.some(url => url.endsWith('/img/linkzip-mobile.webp')), 'LinkZip must use the lossless mobile WebP.');
    check(await target.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'The mobile page must not overflow horizontally.');
    await target.screenshot({ path: 'output/playwright/pagespeed-mobile.png' });
    await target.locator('#site-menu a[href="#articles"]').evaluate(el => el.click());
    await target.locator('[data-sig="19"][data-scan="ready"]').waitFor();
    check(requests.some(url => url.includes('/img/sig-19-color.webp')), 'Notes must load its color layer on navigation.');
    check(await target.locator('[data-sig="19"] img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)), 'Both artwork layers must decode successfully.');
    return 'PASS: AVIF and mobile WebP render without overflow; Notes artwork is deferred until navigation and both layers load successfully.';
  } finally { await context.close(); }
}
