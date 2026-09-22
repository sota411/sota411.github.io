// Run with playwright-cli run-code --filename site-test/weave-initial-ink-check.js.
async page => {
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const inkPosition = async target => {
    await target.locator('[data-sig="20"]').evaluate(el => {
      const section = el.closest('section');
      section.tabIndex = -1;
      section.focus({preventScroll:true});
      scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*.6,behavior:'instant'});
    });
    await target.waitForTimeout(150);
  };
  const toggleMotion = async () => {
    await page.locator('.menu-toggle').click();
    await page.locator('#motion-toggle').click();
    await page.keyboard.press('Escape');
  };
  const coloredPixels = async (target, label) => {
    const rect = await target.locator('[data-sig="20"]').boundingBox();
    // A locator screenshot scrolls a tall portrait into view and advances the watercolor.
    const png = await target.screenshot({ path: `output/playwright/initial-ink/${label}.png` });
    // Inspect rendered pixels, including the original ink image, not just mask state.
    return target.evaluate(async ({data, rect}) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = new OffscreenCanvas(innerWidth, innerHeight);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, innerWidth, innerHeight);
      const pixels = context.getImageData(Math.max(0,rect.x), Math.max(0,rect.y),
        Math.min(rect.width,innerWidth-rect.x), Math.min(rect.height,innerHeight-rect.y)).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = pixels.subarray(i, i + 3);
        if ((b - r > 35 && b - g > 10) || (r - b > 35 && r - g > 15)) count++;
      }
      return count;
    }, {data:png.toString('base64'), rect});
  };
  const noColor = async (target, label) => {
    const count = await coloredPixels(target, label);
    check(count === 0, `${label}: found ${count} blue/red pixels before entering the artwork`);
  };
  await page.route('**/*', route => route.continue());
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.locator('[data-sig="20"][data-scan="ready"]').waitFor();
  await inkPosition(page);
  await noColor(page, 'initial');
  await page.waitForTimeout(1500);
  await noColor(page, 'idle');
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  check(await coloredPixels(page, 'after-wheel') > 100, 'Scrolling must reveal color');
  const progress = await page.locator('[data-sig="20"]').evaluate(el => el.style.getPropertyValue('--wash-progress'));
  await toggleMotion();
  check(await page.locator('[data-sig="20"]').evaluate(el => el.style.getPropertyValue('--wash-progress')) === progress, 'Pause must retain the current wash, not complete it');
  await toggleMotion();
  await inkPosition(page);
  await page.waitForTimeout(300);
  await noColor(page, 'reverse');
  await page.reload();
  await page.locator('[data-sig="20"][data-scan="ready"]').waitFor();
  await inkPosition(page);
  await noColor(page, 'reload-at-top');
  await toggleMotion();
  await noColor(page, 'paused-at-top');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('[data-sig="20"][data-scan="ready"]').waitFor();
  await inkPosition(page);
  await noColor(page, 'reduced-motion');
  check(await page.evaluate(() => document.getAnimations().every(animation => animation.playState !== 'running')), 'Reduced motion must remain static');
  const staticContext = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 960 } });
  try {
    const staticPage = await staticContext.newPage();
    await staticPage.goto(base);
    await inkPosition(staticPage);
    await staticPage.locator('[data-sig="20"] .sig-ink').evaluate(image => image.decode());
    await noColor(staticPage, 'no-javascript');
  } finally { await staticContext.close(); }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (failures.length) throw new Error(failures.join('\n'));
  return 'PASS: About artwork pixels before entering the section are monochrome in normal, paused, reduced-motion and no-JS views; scrolling adds color and reverse removes it.';
}
