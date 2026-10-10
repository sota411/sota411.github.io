// Run with playwright-cli run-code --filename site-test/weave-watercolor-check.js
// in both Chromium and WebKit. The context uses a phone's 3x pixel density.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const context = await page.context().browser().newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3,
    isMobile: true, hasTouch: true, reducedMotion: 'no-preference',
  });
  const results = [];
  try {
    const target = await context.newPage();
    await target.goto(base);
    await target.evaluate(() => document.fonts.ready);
    for (const viewport of [{ width: 390, height: 844 }, { width: 430, height: 932 }, { width: 1440, height: 960 }]) {
      await target.setViewportSize(viewport);
      for (const id of ['20', '19']) {
        // Explicit About navigation keeps Finder from covering the image during this pixel check.
        if (id === '20') await target.locator('#site-menu a[href="#about"]').evaluate(el => el.click());
        const drawing = target.locator(`[data-sig="${id}"]`);
        const move = async progress => {
          await drawing.evaluate((el, progress) => {
            let top = 0;
            for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
            scrollTo({ top: top - innerHeight * (.45 - .35 * progress), behavior: 'instant' });
          }, progress);
          await drawing.locator('img').first().waitFor();
          await target.locator(`[data-sig="${id}"][data-scan="ready"]`).waitFor();
          await target.waitForFunction(({ id, progress }) => Math.abs(
            +document.querySelector(`[data-sig="${id}"]`).style.getPropertyValue('--wash-progress')
            - Math.max(0, Math.min(1, progress))) < .01, { id, progress }, { timeout: 5000 });
          await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        };
        const pixels = async label => {
          const rect = await drawing.boundingBox();
          // A locator screenshot can scroll the artwork and change the progress being tested.
          const png = await target.screenshot({ path: `output/playwright/watercolor/${context.browser().browserType().name()}-${viewport.width}-${id}-${label}.png` });
          return target.evaluate(async ({ data, rect }) => {
            const image = new Image(); image.src = `data:image/png;base64,${data}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = innerWidth; canvas.height = innerHeight;
            const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, innerWidth, innerHeight);
            const rgba = ctx.getImageData(Math.max(0, rect.x), Math.max(0, rect.y),
              Math.min(rect.width, innerWidth - rect.x), Math.min(rect.height, innerHeight - rect.y)).data;
            let count = 0;
            for (let i = 0; i < rgba.length; i += 4) {
              const [r, g, b] = rgba.subarray(i, i + 3);
              if ((b - r > 35 && b - g > 10) || (r - b > 35 && r - g > 15)) count++;
            }
            return count;
          }, { data: png.toString('base64'), rect });
        };
        const counts = [];
        for (const progress of [.5, .75, 1.03]) {
          await move(progress);
          const count = await pixels(String(progress));
          check(count > 1000, `${viewport.width}/Sig${id}: color disappeared at ${progress} (${count} pixels)`);
          if (counts.length) check(count >= counts.at(-1) * .98, `${viewport.width}/Sig${id}: forward scroll lost color (${counts.at(-1)} -> ${count})`);
          counts.push(count);
        }
        await target.waitForTimeout(300);
        check(await pixels('idle') >= counts.at(-1) * .98, `Sig${id}: completed color must persist while idle`);
        await move(.5);
        check(Math.abs(await pixels('reverse-half') - counts[0]) < counts[0] * .02, `Sig${id}: reverse must restore the same partial color`);
        await move(-.05);
        check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).visibility === 'hidden'), `Sig${id}: reverse must hide color`);
        check(await drawing.locator('.sig-ink').evaluate(el => getComputedStyle(el).filter === 'grayscale(1)'), `Sig${id}: reverse must restore monochrome ink`);
        check(await pixels('reverse-ink') === 0, `Sig${id}: reverse must restore monochrome pixels`);
        results.push({ width: viewport.width, id, counts });
      }
    }
    return results;
  } finally { await context.close(); }
}
