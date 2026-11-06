// Run with playwright-cli run-code --filename site-test/weave-late-paint-check.js.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  const results = [];
  for (const id of ['19', '20']) {
    const context = await page.context().browser().newContext({ viewport: {width:1440,height:960}, reducedMotion:'no-preference' });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let requested = false;
    try {
      const target = await context.newPage();
      await target.route(`**/img/sig-${id}-color.webp*`, async route => {
        requested = true;
        await gate;
        await route.continue();
      });
      await target.goto(base, {waitUntil:'domcontentloaded'});
      await target.locator('html[data-motion]').waitFor();
      await target.evaluate(() => document.fonts.ready);
      if (id === '20') await target.locator('#site-menu a[href="#about"]').evaluate(el => el.click());
      const drawing = target.locator(`[data-sig="${id}"]`);
      const move = async progress => {
        await drawing.evaluate((el, progress) => {
          let top = 0;
          for (let node = el; node; node = node.offsetParent) top += node.offsetTop;
          scrollTo({top:top-innerHeight*(.45-.35*progress),behavior:'instant'});
        }, progress);
        await target.waitForTimeout(200);
      };
      await move(.7);
      check(requested, `Sig${id}: the image request must start near the artwork`);
      check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).visibility === 'hidden'), `Sig${id}: never flash an unmasked layer`);
      // Restart a real image request: native decode() rejects even if the replacement loads.
      await drawing.locator('.sig-color').evaluate(image => { image.src += '?retry=1'; });
      release();
      await target.waitForFunction(id => [...document.querySelectorAll(`[data-sig="${id}"] img`)].every(image => image.complete && image.naturalWidth > 0), id);
      await target.waitForFunction(id => ['ready', 'failed'].includes(document.querySelector(`[data-sig="${id}"]`).dataset.scan), id, {timeout:5000});
      check(await drawing.getAttribute('data-scan') === 'ready', `Sig${id}: a loaded image must not stay failed after decode rejects`);
      check(await drawing.getAttribute('data-painted') !== null, `Sig${id}: resumed loading must paint without another scroll`);
      const rect = await drawing.boundingBox();
      const png = await target.screenshot({path:`output/playwright/late-paint/fixed-${id}.png`});
      const pixels = await target.evaluate(async ({base64,rect}) => {
        const image = new Image(); image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = new OffscreenCanvas(innerWidth,innerHeight);
        const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0,innerWidth,innerHeight);
        const data = ctx.getImageData(Math.max(0,rect.x),Math.max(0,rect.y),Math.min(rect.width,innerWidth-rect.x),Math.min(rect.height,innerHeight-rect.y)).data;
        let count = 0;
        for(let i=0;i<data.length;i+=4) {
          const [r,g,b] = data.subarray(i,i+3);
          if ((b-r>35 && b-g>10) || (r-b>35 && r-g>15)) count++;
        }
        return count;
      },{base64:png.toString('base64'),rect});
      check(pixels > 1000, `Sig${id}: delayed image must visibly color without another scroll (${pixels} pixels)`);
      await move(-.05);
      check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).visibility === 'hidden'), `Sig${id}: reverse must restore ink`);
      await target.reload();
      await move(1);
      await target.locator(`[data-sig="${id}"][data-scan="ready"][data-painted]`).waitFor();
      check(await drawing.getAttribute('data-painted') !== null, `Sig${id}: direct reload must still color`);
      results.push(`Sig${id}: ${pixels} colored pixels after a restarted request; reverse and reload pass`);
    } finally { release(); await context.close(); }
  }
  return results;
}
