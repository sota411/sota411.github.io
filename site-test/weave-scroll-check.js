// playwright-cli run-code --filename=site-test/weave-scroll-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  for (const [width, height] of [[2048, 1100], [1440, 960], [390, 844], [320, 568], [700, 700], [600, 390], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(base);
    await page.reload();
    await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({ state: 'attached' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(100);
    const hero = await page.evaluate(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect();
      return {
        height: bounds('.space-hero').height,
        top: bounds('#hero-title').top,
        bottom: bounds('.hero-actions').bottom,
        caption: bounds('.workspace-caption').top,
        panel: bounds('.workspace-panel').top
      };
    });
    check(Math.abs(hero.top - (hero.height - hero.bottom)) < 2, 'Center the complete hero copy vertically at ' + width);
    check(hero.top >= 96 && hero.height >= height, 'Keep the hero below navigation and at least one viewport tall.');
    check(hero.caption >= height && hero.panel >= height, 'The next section stays outside the initial viewport.');
    if (width <= 700) {
      check(await page.locator('.hero-orbit').isVisible(), 'Keep the hero artwork visible on mobile.');
      check(await page.locator('.hero-orbit').evaluate(el => {
        const r = el.getBoundingClientRect();
        const hero = document.querySelector('.space-hero').getBoundingClientRect();
        return r.left > innerWidth / 3 && Math.abs(r.top - hero.top) < 1 && Math.abs(r.height - hero.height) < 1;
      }), 'Retain the original full-height artwork on the right of the mobile hero.');
      check(await page.locator('.orbit-card').evaluateAll(cards => {
        const boxes = cards.map(card => card.getBoundingClientRect());
        return boxes.every((box, i) => box.width >= Math.min(innerWidth * .65, 300)
          && (i === 0 || box.top - boxes[i - 1].bottom <= 24));
      }), 'Mobile artwork is large and forms a close vertical stack.');
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Mobile hero images do not add horizontal overflow.');
    }
    await page.screenshot({ path: `output/playwright/hero-${width}-${height}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(base);
  await page.locator('[data-sig][data-scan="ready"]').last().waitFor();
  await page.waitForFunction(() => !!document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com"]'));
  await page.evaluate(() => document.fonts.ready);
  const panel = page.locator('.workspace-panel');
  const initial = await panel.boundingBox();
  await page.mouse.wheel(0, 320);
  await page.waitForTimeout(250);
  const middle = await panel.boundingBox();
  check(middle.width > initial.width && middle.width < 1360, 'Wheel input partially expands the window.');
  await page.waitForTimeout(600);
  check(JSON.stringify(await panel.boundingBox()) === JSON.stringify(middle), 'The window stays still when scrolling stops.');
  await page.locator('.menu-toggle').click();
  await page.locator('#motion-toggle').click();
  await page.keyboard.press('Escape');
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(250);
  check((await panel.boundingBox()).width === middle.width, 'Motion off freezes window scale.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  check(await page.locator('.sig-color').evaluateAll(els => els.every(el => getComputedStyle(el).visibility === 'hidden')), 'Changing the system preference while paused removes color.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.menu-toggle').click();
  await page.locator('#motion-toggle').click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(100);
  check((await panel.boundingBox()).width === initial.width, 'Reverse scrolling restores the preview.');
  for (const id of ['20', '19']) {
    const drawing = page.locator('[data-sig="' + id + '"]');
    await page.waitForFunction(id => document.querySelector('[data-sig="' + id + '"]').dataset.scan === 'ready', id);
    const top = await drawing.evaluate(el => scrollY + el.getBoundingClientRect().top);
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top - 520);
    await page.waitForTimeout(100);
    check(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) === 0, 'Artwork enters in ink: ' + id);
    await page.mouse.wheel(0, 230);
    await page.waitForTimeout(250);
    const partial = await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress'));
    check(partial > .2 && partial < .8, 'Reveal partial watercolor with the wheel: ' + id);
    await page.waitForTimeout(600);
    check(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) === partial, 'Waiting cannot add color.');
    await page.mouse.wheel(0, -230);
    await page.waitForTimeout(250);
    check(await drawing.evaluate(el => +el.style.getPropertyValue('--wash-progress')) === 0, 'Reverse to ink: ' + id);
  }
  return 'PASS: native wheel, reversible window and watercolor, pause, and changing reduced-motion preference.';
}
