// playwright-cli run-code --filename site-test/weave-scroll-check.js
async page => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  await page.route('**/*', route => route.continue());
  await page.setViewportSize({ width: 1728, height: 927 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-sig="17"][data-scan="ready"]').waitFor();
  for (const id of ['11', '19', '20']) {
    const drawing = page.locator(`[data-sig="${id}"]`);
    // Use the actual wheel input and stop at the first whole-drawing view.
    for (let step = 0; step < 150; step++) {
      const box = await drawing.boundingBox();
      if (box.y >= 80 && box.y + box.height <= 927) break;
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(70);
      check(step < 149, `No whole-drawing view for Sig ${id}`);
    }
    await page.waitForFunction(id => document.querySelector(`[data-sig="${id}"]`).dataset.scan === 'ready', id);
    const amount = await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress'));
    await page.screenshot({ path: `output/playwright/ink-landscape/whole-ink-${id}.png` });
    check(amount === 0, `Sig ${id} must be entirely ink when it first fits in view; actual color=${amount}`);
    const track = drawing.locator('xpath=ancestor::*[@data-color-scene][1]');
    const start = await track.evaluate(el => scrollY + el.getBoundingClientRect().top - (el.hasAttribute('data-inline-scene') ? document.querySelector('.site-nav').offsetHeight : 0));
    const travel = await track.evaluate(el => el.hasAttribute('data-inline-scene') ? el.querySelector('.art-stage').offsetHeight * .4 : el.offsetHeight - el.querySelector('.art-stage').offsetHeight);
    await page.mouse.wheel(0, start + travel * (id === '11' ? .24 : .6) - await page.evaluate(() => scrollY));
    await page.waitForTimeout(300);
    const partial = await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress'));
    check(partial > .2 && partial < .9, `Visible in-progress color for Sig ${id}: ${partial}`);
    const box = await drawing.boundingBox();
    check(box.y >= 80 && box.y + box.height <= 927, `Keep Sig ${id} in view during coloring`);
    await page.screenshot({ path: `output/playwright/ink-landscape/whole-color-${id}.png` });
    await page.waitForTimeout(900);
    check(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) === partial, 'Waiting cannot add color');
    await page.mouse.wheel(0, start - await page.evaluate(() => scrollY));
    await page.waitForTimeout(300);
    check(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) === 0, `Reverse to ink: ${id}`);
  }
  return 'PASS: whole artwork appears in ink before coloring, stays visible through coloring, waits and reverses with the native wheel.';
}
