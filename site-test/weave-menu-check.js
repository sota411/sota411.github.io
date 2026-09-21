// playwright-cli run-code --filename=site-test/weave-menu-check.js
async page => {
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  const base=await page.evaluate(()=>new URL('/',location.href).href);
  const seek=async progress=>{
    await page.evaluate(progress=>{
      const start=innerHeight*.75;
      scrollTo({top:start+(document.querySelector('.workspace-track').offsetHeight-innerHeight-start)*progress,behavior:'instant'});
    },progress);
    await page.waitForTimeout(100);
  };
  const navigate=async(hash,keyboard=false)=>{
    await page.locator('.menu-toggle').click();
    const link=page.locator('#site-menu a[href="'+hash+'"]');
    if(keyboard){await link.focus();await page.keyboard.press('Enter');}
    else await link.click();
    await page.waitForFunction(hash=>{
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(hash==='#works'&&!reduced)return Math.abs(scrollY-innerHeight*.67)<2;
      const top=document.querySelector(hash).getBoundingClientRect().top;
      return Math.abs(top-(hash==='#internship'&&!reduced?0:100))<2;
    },hash,{timeout:4000});
    check(await page.locator('#site-menu').isHidden(),'Navigation closes the menu.');
  };
  for(const [width,height] of [[1440,960],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.goto(base);await page.reload();
    await page.evaluate(()=>document.fonts.ready);
    await seek(.84);
    await navigate('#about');
    check(await page.locator('.about-window-surface').evaluate(el=>getComputedStyle(el).clipPath)==='none','About is fully open after navigation.');
    await seek(.4);await seek(.9);
    await navigate('#about');
    await navigate('#works');
    await seek(.9);
    check(await page.locator('.about-window').evaluate(el=>el.classList.contains('is-opening')&&el.getBoundingClientRect().width<innerWidth),'Returning to Finder restores the opening animation.');
    await navigate('#about',true);
    check(await page.locator('#about').evaluate(el=>el===document.activeElement),'Keyboard focus follows the destination.');
    for(const hash of ['#contact','#articles','#internship','#project-details','#skills','#certifications','#about']) await navigate(hash);
    check(await page.locator('#about-title .text-reveal > span').evaluateAll(els=>els.length>0&&els.every(el=>getComputedStyle(el).opacity==='1')),'About text is readable after reverse navigation.');
    await navigate('#contact',true);
    await page.goBack();
    await page.waitForFunction(()=>Math.abs(document.querySelector('#about').getBoundingClientRect().top-100)<2);
    await page.locator('.menu-toggle').click();
    await page.locator('#site-menu a[href="#contact"]').click();
    await navigate('#skills');
    await page.locator('.menu-toggle').click();
    await page.locator('#motion-toggle').click();
    await page.keyboard.press('Escape');
    await navigate('#works');await navigate('#about');
    check(await page.locator('.about-window').evaluate(el=>getComputedStyle(el).transform)==='none','Paused navigation keeps the destination readable.');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await navigate('#works');await navigate('#about');
  check(await page.locator('.finder-demo').isHidden(),'Reduced motion omits the decorative cursor.');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(base+'articles/sample.html');
  await page.locator('.menu-toggle').click();
  await page.locator('#site-menu a[href$="#about"]').click();
  await page.waitForFunction(()=>Math.abs(document.querySelector('#about')?.getBoundingClientRect().top-100)<2);
  return 'PASS: menu destinations during opening, reverse traversal, keyboard, pause, reduced motion and article return.';
}
