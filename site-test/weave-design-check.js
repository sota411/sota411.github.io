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
    check(await page.locator('.type-ribbon').count() === 0, 'Keep technology names in Skills; remove the decorative scrolling strip.');
    const regressions = [];
    const bold = await page.locator('.hero-name-first, .hero-name-last, .display-heading').evaluateAll(elements => elements.every(element => {
      const text = element.querySelector('em') || element;
      const style = getComputedStyle(text);
      return style.fontWeight === '700' && style.color !== 'rgba(0, 0, 0, 0)' && style.fontStyle === 'normal';
    }));
    if (!bold) regressions.push('Names and headings must render as solid, upright 700-weight text.');
    await page.locator('#contact').evaluate(el => scrollTo({top:scrollY+el.getBoundingClientRect().top,behavior:'instant'}));
    await page.waitForTimeout(100);
    const email = await page.locator('.contact-email').boundingBox();
    if (email.y < 80 || email.y + email.height > 960) regressions.push('Contact must show its email immediately, without scrolling past an introduction.');
    check(regressions.length === 0, regressions.join('\n'));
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
    for (const [width, height] of [[1440,960], [900,600], [390,844], [320,568]]) {
      await page.setViewportSize({width,height});
      for (const id of ['home','works','about','internship','articles','contact']) {
        await page.locator('#'+id).evaluate(el => scrollTo({top:scrollY+el.getBoundingClientRect().top-(el.id === 'home' ? 0 : 80),behavior:'instant'}));
        await page.waitForTimeout(150);
        const title = page.locator('#'+id+' h1, #'+id+' h2').first();
        check(await title.evaluate(el => { const box=el.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; }), 'Heading clipped: '+id+' at '+width);
        await page.screenshot({path:`output/playwright/bold-layout/${width}-${height}-${id}.png`});
      }
      const email = await page.locator('.contact-email').boundingBox();
      check(email.x >= 0 && email.x + email.width <= width, 'Contact email clipped at '+width);
      check(email.y >= 72 && email.y + email.height <= height, 'Contact email needs a separate scroll at '+width);
      check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Horizontal overflow at '+width);
    }
    await page.setViewportSize({width:1440,height:960});
    await page.locator('.about-layout').evaluate(el => scrollTo({top:scrollY+el.getBoundingClientRect().top-80,behavior:'instant'}));
    await page.waitForTimeout(150);
    const portraitTop = (await page.locator('.profile-portrait').boundingBox()).y;
    await page.mouse.wheel(0,150);
    await page.waitForTimeout(150);
    check(Math.abs((await page.locator('.profile-portrait').boundingBox()).y-portraitTop) < 2, 'About portrait should stay beside the text while reading.');
    await page.locator('#articles').evaluate(el => scrollTo({top:scrollY+el.getBoundingClientRect().top+180,behavior:'instant'}));
    await page.waitForTimeout(150);
    const wash = await page.locator('[data-sig="19"]').evaluate(el => el.style.getPropertyValue('--wash-progress'));
    await page.locator('.more-notes').evaluate(el => el.click());
    await page.waitForTimeout(100);
    check(await page.locator('[data-sig="19"]').evaluate(el => el.style.getPropertyValue('--wash-progress')) === wash, 'Expanding articles must not reset their illustration.');
    await page.locator('.more-notes').evaluate(el => el.click());
    return 'PASS: next-scene prefetch, public works stack and index, solid bold typography, visible contact, sticky portrait, and notes expansion.';
  } finally { page.off('request', record); }
}
