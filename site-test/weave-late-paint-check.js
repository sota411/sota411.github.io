// Run with playwright-cli run-code --filename site-test/weave-late-paint-check.js.
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const results = [];
  for (const [id, previous, section] of [['19', '#works', '#articles'], ['20', '#articles', '#contact']]) {
    const context = await page.context().browser().newContext({ viewport: {width:1440,height:960}, reducedMotion:'no-preference' });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let requested = false;
    try {
      const target = await context.newPage();
      await target.route(`**/img/sig-${id}-color.webp`, async route => {
        requested = true;
        await gate;
        await route.continue();
      });
      await target.goto('http://127.0.0.1:8765/', {waitUntil:'domcontentloaded'});
      await target.locator('[data-sig="17"][data-scan="ready"]').waitFor();
      const move = async (selector, phase = 0) => {
        await target.locator(selector).evaluate((el, phase) => {
          const track = el.querySelector('[data-color-scene]') || el;
          const inline = track.hasAttribute('data-inline-scene');
          const travel = inline ? track.querySelector('.art-stage').offsetHeight * .4 : track.offsetHeight - track.querySelector('.art-stage').offsetHeight;
          const offset = inline ? document.querySelector('.site-nav').offsetHeight : 0;
          scrollTo({top:scrollY+track.getBoundingClientRect().top-offset+travel*phase,behavior:'instant'});
        }, phase);
        await target.waitForTimeout(200);
      };
      await move(previous);
      check(requested, `Sig${id}: request must start in the previous scene`);
      await move(section, .7);
      const drawing = target.locator(`[data-sig="${id}"]`);
      check(await drawing.getAttribute('data-scan') === 'pending', `Sig${id}: delayed response must remain explicitly pending`);
      check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).visibility === 'hidden'), `Sig${id}: never flash an unmasked layer`);
      release();
      await target.locator(`[data-sig="${id}"][data-scan="ready"][data-painted]`).waitFor();
      const png = await drawing.screenshot({path:`output/playwright/late-paint/fixed-${id}.png`});
      const pixels = await target.evaluate(async base64 => {
        const image = new Image(); image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width,image.height);
        const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0);
        const data = ctx.getImageData(0,0,image.width,image.height).data;
        let count = 0;
        for(let i=0;i<data.length;i+=4) {
          const [r,g,b] = data.subarray(i,i+3);
          if ((b-r>35 && b-g>10) || (r-b>35 && r-g>15)) count++;
        }
        return count;
      },png.toString('base64'));
      check(pixels > 1000, `Sig${id}: delayed image must visibly color without another scroll (${pixels} pixels)`);
      await move(section,0);
      check(await drawing.locator('.sig-color').evaluate(el => getComputedStyle(el).visibility === 'hidden'), `Sig${id}: reverse must restore ink`);
      await target.reload({waitUntil:'domcontentloaded'});
      await target.locator(`[data-sig="${id}"][data-scan="ready"]`).waitFor();
      await move(section,1);
      check(await drawing.getAttribute('data-painted') !== null, `Sig${id}: direct reload must still color`);
      results.push(`Sig${id}: ${pixels} colored pixels after delayed response; reverse and reload pass`);
    } finally { release(); await context.close(); }
  }
  return results;
}
