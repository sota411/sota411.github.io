// playwright-cli run-code --filename=site-test/weave-section-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(()=>new URL('/',location.href).href);
  await page.emulateMedia({reducedMotion:'no-preference'});
  for (const [width,height] of [[1440,960],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.goto(base+'#about');
    await page.reload();
    await page.locator('html[data-motion]').waitFor();
    await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({state:'attached'});
    await page.evaluate(()=>document.fonts.ready);
    check(await page.locator('#about #skills').count()===0,'Skills is a separate section from About.');
    for (const id of ['about','skills','project-details','internship','certifications','articles','contact']) {
      check(await page.locator('#'+id).evaluate(el=>el.offsetHeight>=innerHeight-1),'Each section uses at least one screen: '+id);
    }
    await page.locator('#about').evaluate(el=>scrollTo({top:scrollY+el.getBoundingClientRect().top-100,behavior:'instant'}));
    await page.waitForTimeout(100);
    check(await page.locator('#skills').evaluate(el=>el.getBoundingClientRect().top>=innerHeight),'Skills does not appear on the About screen.');
    await page.screenshot({path:`output/playwright/section-about-${width}.png`});
    check(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'Sections stay within the viewport.');
  }
  return 'PASS: separate About/Skills, one-screen minimum sections, no next-section peek and three widths.';
}
