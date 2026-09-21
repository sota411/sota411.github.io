// playwright-cli run-code --filename=site-test/weave-visual-info-check.js
async page => {
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  const base=await page.evaluate(()=>new URL('/',location.href).href);
  await page.route('**/*',route=>route.continue());
  await page.goto(base);
  for(const name of ['MySQL','Microsoft Office 365']) {
    check(await page.locator('#skills').getByRole('img',{name,exact:true}).count()===1,'Use a logo for '+name);
  }
  check(await page.locator('.internship .tech-mark').evaluateAll(els=>els.every(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)')),'Internship technology logos have no background plates.');
  for(const [width,height,minArt] of [[1440,960,550],[390,844,380],[320,568,310]]) {
    await page.setViewportSize({width,height});
    await page.goto(base+'#about');
    await page.locator('html[data-motion]').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const portrait=page.locator('[data-sig="20"]');
    await portrait.locator('.sig-ink').evaluate(img=>img.decode());
    const portraitBox=await portrait.boundingBox();
    check(portraitBox.height >= (width>700?500:330),'About portrait uses the available space at '+width+': '+portraitBox.height);
    check(await portrait.evaluate(el=>{
      const ink=getComputedStyle(el.querySelector('.sig-ink'));
      const color=getComputedStyle(el.querySelector('.sig-color'));
      return ['width','height','objectFit','objectPosition'].every(key=>ink[key]===color[key]);
    }),'The ink and watercolor keep the same framing.');
    const facts=await page.locator('.profile-facts').boundingBox();
    check(facts.x+facts.width<=portraitBox.x+1 || facts.y>=portraitBox.y+portraitBox.height-1,'Profile text does not overlap the portrait.');
    await page.locator('#about').screenshot({path:'output/playwright/visual-about-'+width+'.png'});
    await page.locator('#articles').scrollIntoViewIfNeeded();
    const art=page.locator('.notes-heading .wash-art');
    await art.locator('.sig-ink').evaluate(img=>img.decode());
    const bounds=await art.boundingBox();
    check(bounds.width>=minArt,'Notes Sig should be prominent at '+width+': '+bounds.width);
    check(bounds.x>=0&&bounds.x+bounds.width<=width,'Notes Sig stays within the viewport.');
    check(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'No horizontal overflow at '+width);
    await page.locator('.notes-section').screenshot({path:'output/playwright/visual-notes-'+width+'.png'});
  }
  for(const selector of ['#skills','.project-stage','.project-list','.internship-track']) {
    const logos=page.locator(selector+' .tech-list img');
    check(await logos.count()>0,'Technology logos exist in '+selector);
    check(await logos.evaluateAll(async els=>{
      els.forEach(img=>{img.loading='eager';});
      await Promise.all(els.map(img=>img.decode()));
      return els.every(img=>img.naturalWidth>0&&img.alt.trim()&&img.getAttribute('src').startsWith('img/tech/'));
    }),'Local logos load with accessible names in '+selector);
  }
  await page.setViewportSize({width:1440,height:960});
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await page.locator('#skills').screenshot({path:'output/playwright/visual-skills-desktop.png'});
  const context=await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844},reducedMotion:'reduce'});
  try {
    const staticPage=await context.newPage();await staticPage.goto(base);
    check(await staticPage.locator('#skills .tech-list img').count()>0,'Technology information exists without JavaScript.');
    check(await staticPage.locator('.notes-heading .sig-ink').isVisible(),'Notes artwork remains visible without animation.');
  } finally {await context.close();}
  return 'PASS: larger About and Notes artwork, aligned ink/color layers, readable profile, responsive widths and no JavaScript.';
}
