// playwright-cli run-code --filename=site-test/weave-internship-progress-check.js
async page => {
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  const base=await page.evaluate(()=>new URL('/',location.href).href);
  const bars=page.locator('.internship-steps a');
  const fills=()=>bars.evaluateAll(links=>links.map(link=>{
    const background=getComputedStyle(link,'::before').backgroundImage;
    return background==='none'?null:Number(background.match(/([\d.]+)%/)[1]);
  }));
  const seek=async position=>{
    await page.evaluate(position=>{
      const track=document.querySelector('.internship-track');
      const stage=document.querySelector('.internship-stage');
      scrollTo({top:scrollY+track.getBoundingClientRect().top+(track.offsetHeight-stage.offsetHeight)*position/6,behavior:'instant'});
    },position);
    await page.waitForTimeout(100);
  };
  for(const width of [1440,390,320]) {
    await page.setViewportSize({width,height:844});
    await page.goto(base);await page.reload();
    await page.evaluate(()=>document.fonts.ready);
    for(const position of [.5,1.25,3.5,5.75,6,2.5,0]) {
      await seek(position);
      const actual=await fills();
      actual.forEach((fill,index)=>check(fill!==null&&Math.abs(fill-Math.max(0,Math.min(1,position-index))*100)<.2,'Scroll-linked bar '+index+' at '+position+' / '+width+': '+fill));
      check(await bars.nth(Math.min(5,Math.floor(position))).getAttribute('aria-current')==='true','The active company and progress agree.');
    }
    await seek(2.5);
    await page.waitForTimeout(400);
    await page.screenshot({path:'output/playwright/internship-progress-'+width+'.png'});
    await bars.nth(4).click();
    await page.waitForFunction(()=>document.querySelector('#internship-smarthr').classList.contains('is-active'));
    await page.waitForTimeout(1000);
    const selected=await fills();
    check(Math.abs(selected[4]-12)<.2&&selected.slice(0,4).every(x=>x===100)&&selected[5]===0,'Selecting a company synchronizes every bar.');
    await page.locator('.menu-toggle').click();await page.locator('#motion-toggle').click();await page.keyboard.press('Escape');
    await seek(1.5);
    check(Math.abs((await fills())[1]-50)<.2,'Progress remains accurate with decorative motion paused.');
  }
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload();
  check(await page.locator('.internship-steps').isHidden(),'Reduced motion uses the existing readable list.');
  check(await page.locator('.internship:visible').count()===6,'All companies remain available.');
  await page.emulateMedia({reducedMotion:'no-preference'});
  return 'PASS: per-company progress, reverse scroll, company selection, paused motion and three widths.';
}
