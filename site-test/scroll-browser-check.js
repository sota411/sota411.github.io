async page => {
  const check=(ok,message)=>{if(!ok) throw new Error(message);};
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400) errors.push(response.status()+' '+response.url());});
  await page.setViewportSize({width:1440,height:1000});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('http://127.0.0.1:8765/?poster-check='+Date.now());
  await page.waitForFunction(()=>document.querySelector('#ambient-scene').dataset.ready==='true');
  check(await page.locator('.poster-scene').count()===1,'Poster composition is missing');
  const extraParts = '#poster-rim-tail, #poster-arc-tail, #poster-splinter, #poster-chip, #poster-sliver, #poster-seam';
  check(await page.locator(extraParts).count()===6,'Six additional independent parts are missing');
  check(await page.locator('#poster-disc, #poster-rim, #poster-arc, #poster-hairline, #poster-ribbon, #poster-floor, #poster-cut, #poster-rail, #poster-shadow, #poster-traveler').count()===10,'Ten independent poster parts are missing');
  check(await page.locator('.sig-rig, .art-window, .poster-scene image').count()===0,'Old character showcase or bitmap embedding remains');
  check(!(await page.locator('.scene-frame--base').isVisible()),'Fallback overlaps the live poster');
  const visit=async position=>{
    await page.evaluate(p=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*p/9),position);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.waitForFunction(p=>Math.abs(Number(document.querySelector('#ambient-scene').dataset.position)-p)<.003,position);
    return page.evaluate(extraParts=>({
      orbit:document.querySelector('#poster-disc').getAttribute('transform'),
      planes:document.querySelector('#poster-floor').getAttribute('transform'),
      shadow:document.querySelector('#poster-shadow').getAttribute('transform'),
      rim:document.querySelector('#poster-rim').getAttribute('transform'),
      ribbon:document.querySelector('#poster-ribbon').getAttribute('d'),
      cut:document.querySelector('#poster-cut').getAttribute('d'),
      extras:[...document.querySelectorAll(extraParts)].map(el=>el.getAttribute('transform')),
      figure:document.querySelector('#poster-traveler').getBoundingClientRect().toJSON(),
      position:getComputedStyle(document.querySelector('#ambient-scene')).position,
      bounds:document.querySelector('#ambient-scene').getBoundingClientRect().toJSON(),
    }),extraParts);
  };
  for(let i=0;i<10;i++) {
    const state=await visit(i);
    check(state.position==='fixed' && state.bounds.top===0 && state.bounds.height===1000,'Background is not full viewport');
    check(state.figure.width<250 && state.figure.height<250,'Character dominates the composition');
  }
  const middle=await visit(4.5);
  const neighboring=await visit(4.51);
  check(middle.orbit!==neighboring.orbit && middle.planes!==neighboring.planes,'Poster layers are stepping');
  check(middle.ribbon!==neighboring.ribbon && middle.cut!==neighboring.cut,'Foreground parts do not change shape');
  check(middle.rim!==middle.orbit && middle.rim!==middle.planes,'Poster parts share the same transform');
  check(new Set(middle.extras).size===6 && middle.extras.every((value,i)=>value!==neighboring.extras[i]),'Additional parts do not move independently');
  const early=await visit(.3);
  check(early.rim===(await visit(0)).rim && early.orbit!==(await visit(0)).orbit,'Depth layers do not have independent starting times');
  check((await visit(4.5)).shadow===middle.shadow,'Reverse scroll does not restore the composition');
  await visit(0);
  await page.screenshot({path:'output/poster-space/desktop.png'});
  await page.mouse.wheel(0,600);
  await page.waitForFunction(()=>Number(document.querySelector('#ambient-scene').dataset.position)>0);
  await page.locator('.intro .text-link').click();
  await page.waitForFunction(()=>location.hash==='#works');
  check(await page.locator('#works').evaluate(el=>Math.abs(el.getBoundingClientRect().top-94)<2),'Works anchor is misaligned');
  for(const [width,height] of [[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height});
    await visit(4.5);
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow at '+width);
    if(width===390) await page.screenshot({path:'output/poster-space/mobile.png'});
  }
  await page.locator('#motion-toggle').click();
  const frozen=await page.locator('#poster-disc').getAttribute('transform');
  await page.evaluate(()=>scrollTo(0,0));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  check(await page.locator('#poster-disc').getAttribute('transform')===frozen,'Paused background still changes');
  await page.locator('#motion-toggle').click();
  await page.waitForFunction(()=>document.querySelector('#ambient-scene').dataset.position==='0.000000');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('#motion-toggle').getAttribute('aria-pressed')==='true');
  const staticContext=await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  try {
    const staticPage=await staticContext.newPage();
    await staticPage.goto('http://127.0.0.1:8765/');
    check(await staticPage.locator('.scene-frame--base').isVisible(),'No-JS poster is hidden');
    check(await staticPage.locator('#works .work-card').count()===4,'Existing projects are missing');
    check(await staticPage.locator('#articles .article-card').count()===10,'Existing articles are missing');
    check(await staticPage.locator('a[href="mailto:sikre04@gmail.com"]').count()===1,'Contact is missing');
  } finally {await staticContext.close();}
  check(errors.length===0,'Browser errors: '+errors.join(', '));
  return {status:'POSTER_SPACE_OK',maximumCharacterHeight:250};
}
