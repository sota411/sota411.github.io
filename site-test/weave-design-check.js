// Run with playwright-cli run-code --filename site-test/weave-design-check.js.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const requests = new Set();
  const record = request => requests.add(request.url().replace('http://127.0.0.1:8765', ''));
  page.on('request', record);
  try {
    await page.setViewportSize({width:1440,height:960});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.route('**/*', route => route.continue());
    await page.goto('http://127.0.0.1:8765/');
    await page.locator('[data-sig="17"][data-scan="ready"]').waitFor();
    await page.locator('#works').evaluate(el => scrollTo({top:scrollY+el.getBoundingClientRect().top,behavior:'instant'}));
    await page.waitForTimeout(400);
    check(requests.has('/img/sig-19-color.webp'), 'Prepare the next scene (Sig19) when Works arrives, before its lazy-load threshold.');
    const panel = page.locator('.project').first();
    check(await panel.evaluate(el => getComputedStyle(el).position === 'sticky' && el.getBoundingClientRect().width >= innerWidth*.98), 'Reuse public works: full-width sticky image panels.');
    check(await page.locator('.project-list a').count() === 4, 'Retain the public compact works index.');
    for (const [start, key, ids] of [
      ['.project-index a:last-child', 'Tab', ['project-vscode', 'project-valorant', 'project-mac', 'project-pad']],
      ['.project-list a:first-child', 'Shift+Tab', ['project-pad', 'project-pad', 'project-mac', 'project-valorant', 'project-vscode']],
    ]) {
      await page.locator(start).focus();
      for (const id of ids) {
        await page.keyboard.press(key);
        await page.waitForFunction(id => {
          const link = document.activeElement;
          if (link.closest('.project')?.id !== id) return false;
          const box = link.closest('.project').getBoundingClientRect();
          const x = Math.min(innerWidth - 20, box.left + box.width / 2);
          const y = Math.min(innerHeight - 20, Math.max(200, box.top + box.height / 2));
          return document.elementFromPoint(x, y)?.closest('.project')?.id === id;
        }, id, {timeout:3000});
      }
    }
    await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
    await page.waitForTimeout(100);
    const headline = page.locator('.hero-name-first .ink-lettering');
    const initial = await headline.evaluate(el => getComputedStyle(el).backgroundImage);
    await page.mouse.wheel(0,500);
    await page.waitForTimeout(150);
    const painted = await headline.evaluate(el => getComputedStyle(el).backgroundImage);
    check(initial !== painted, 'Lettering should fill with the scroll-driven artwork.');
    await page.mouse.wheel(0,-1000);
    await page.waitForTimeout(150);
    check(await headline.evaluate(el => getComputedStyle(el).backgroundImage) === initial, 'Lettering must reverse with the artwork.');
    await page.setViewportSize({width:900,height:600});
    for (const section of ['#works', '#articles', '#contact']) {
      await page.locator(`${section} .art-track`).evaluate(el => scrollTo({
        top:scrollY + el.getBoundingClientRect().top + (el.offsetHeight - el.querySelector('.art-stage').offsetHeight) * .8,
        behavior:'instant',
      }));
      await page.waitForTimeout(100);
      const label = await page.locator(`${section} .chapter-label`).boundingBox();
      const heading = await page.locator(`${section} .display-heading`).boundingBox();
      check(heading.y >= label.y + label.height + 8, `Keep chapter labels clear of titles on short screens: ${section}`);
    }
    await page.screenshot({path:'output/playwright/design-rework/final-short-contact.png'});
    return 'PASS: next-scene prefetch, public works stack and index, reversible ink typography.';
  } finally { page.off('request', record); }
}
