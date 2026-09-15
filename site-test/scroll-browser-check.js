async (page) => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  await page.setViewportSize({width: 1440, height: 1000});
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.goto('http://127.0.0.1:8765/?background-check=' + Date.now());
  check(await page.locator('#ambient-scene').count() === 1, 'Whole-page background is missing');
  check(await page.locator('.art-window').count() === 0, 'Old framed illustration remains');
  await page.waitForFunction(() => document.querySelector('#ambient-scene').dataset.ready === 'true');
  check(await page.locator('.sig-rig').count() === 1, 'Live vector character is missing');
  check(await page.locator('.sig-rig image').count() === 0, 'Character contains embedded bitmaps');
  check(!(await page.locator('.scene-frame--base').isVisible()), 'Static fallback overlaps the character');
  const visit = async position => {
    await page.evaluate(p => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * p / 9), position);
    await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.waitForFunction(p => Math.abs(Number(document.querySelector('#ambient-scene').dataset.position) - p) < 0.003, position);
    return page.evaluate(() => ({
      camera: getComputedStyle(document.querySelector('.ambient-figure')).transform,
      shape: [...document.querySelectorAll('#sig-character path')].map(el=>el.getAttribute('d')).join(' '),
      effect: getComputedStyle(document.querySelector('.fx-ring')).transform,
      position: getComputedStyle(document.querySelector('#ambient-scene')).position,
      bounds: document.querySelector('#ambient-scene').getBoundingClientRect().toJSON(),
    }));
  };
  for (let i = 0; i < 10; i++) {
    const state = await visit(i);
    check(state.position === 'fixed' && state.bounds.top === 0 && state.bounds.height === 1000, 'Background does not cover the viewport');
    check(!/NaN|Infinity/.test(state.shape), 'Invalid live character geometry');
  }
  const original = (await visit(0)).shape;
  check((await visit(9)).shape === original, 'Recovery does not return to the original drawing');
  const middle = await visit(3.25);
  check(middle.camera !== (await visit(3)).camera && middle.camera !== (await visit(3.5)).camera, 'Camera does not move between drawings');
  check((await visit(3.25)).shape === middle.shape, 'Reverse scroll did not restore the same drawing');
  // Use two actual CSS pixels: fractional scrollTo values can round to the same pixel.
  const adjacentPosition = await page.evaluate(()=>(scrollY+2)*9/(document.documentElement.scrollHeight-innerHeight));
  const adjacent = await visit(adjacentPosition);
  check(adjacent.shape !== middle.shape, 'Body shape is still stepping');
  const numbers = data=>data.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const before=numbers(middle.shape), after=numbers(adjacent.shape);
  check(before.length === after.length && before.every((v,i)=>Math.abs(v-after[i])<.5), 'Body geometry jumps between nearby scroll positions');
  check((await visit(4)).effect !== middle.effect, 'Effects do not follow scrolling');
  check(await page.locator('.sig-arm').count() === 0, 'Old arm-only animation remains');
  await visit(9*.23);
  await page.screenshot({path: 'output/sig-vector/crouch.png'});
  await visit(9*.58);
  await page.screenshot({path: 'output/sig-vector/air.png'});
  const motionTrace = await page.evaluate(async () => {
    const samples = [];
    for (let step = 0; step < 100; step++) {
      scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * step / 99);
      const start = performance.now();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      samples.push({ms: performance.now() - start, camera: getComputedStyle(document.querySelector('.ambient-figure')).transform, shape:[...document.querySelectorAll('#sig-character path')].map(el=>el.getAttribute('d')).join(' ')});
    }
    const intervals = samples.map(sample => sample.ms).sort((a,b) => a-b);
    return {distinctCameraPositions: new Set(samples.map(sample=>sample.camera)).size, distinctBodyShapes: new Set(samples.map(sample=>sample.shape)).size, p95TwoFramesMs: Math.round(intervals[94]), maxTwoFramesMs: Math.round(intervals[99])};
  });
  check(motionTrace.distinctBodyShapes >= 95, 'Body is stepping instead of deforming continuously');
  await visit(0);
  await page.screenshot({path: 'output/sig-vector/desktop.png'});
  await page.mouse.wheel(0, 600);
  await page.waitForFunction(() => Number(document.querySelector('#ambient-scene').dataset.position) > 0);
  await page.locator('.intro .text-link').click();
  await page.waitForFunction(() => location.hash === '#works');
  check(await page.locator('#works').evaluate(el => Math.abs(el.getBoundingClientRect().top - 94) < 2), 'Works anchor is not aligned');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({path: 'output/sig-vector/works.png'});
  for (const [width, height] of [[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height});
    await visit(4.5);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow at ' + width);
    if (width === 390) await page.screenshot({path:'output/sig-vector/mobile.png'});
  }
  await page.locator('#motion-toggle').click();
  const frozen = await page.locator('#ambient-scene').getAttribute('data-position');
  await page.evaluate(() => scrollTo(0, 0));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  check(await page.locator('#ambient-scene').getAttribute('data-position') === frozen, 'Paused background still changes');
  await page.locator('#motion-toggle').click();
  await page.waitForFunction(() => document.querySelector('#ambient-scene').dataset.position === '0.000000');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('#motion-toggle').getAttribute('aria-pressed')==='true');
  check(await page.locator('#motion-toggle').getAttribute('aria-pressed') === 'true', 'OS reduced-motion setting is ignored');

  const staticContext = await page.context().browser().newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  try {
    const staticPage=await staticContext.newPage();
    await staticPage.goto('http://127.0.0.1:8765/');
    check(await staticPage.locator('.scene-frame--base').isVisible(), 'No-JS background is hidden');
    check(await staticPage.locator('#works .work-card').count()===4, 'Existing projects are missing');
    check(await staticPage.locator('#articles .article-card').count()===10, 'Existing articles are missing');
  } finally { await staticContext.close(); }
  check(errors.length===0, 'Browser errors: ' + errors.join(', '));
  return {status:'VECTOR_BROWSER_OK',motionTrace};
}
