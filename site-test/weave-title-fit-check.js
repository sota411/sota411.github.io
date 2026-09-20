// playwright-cli run-code --filename=site-test/weave-title-fit-check.js
async page => {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const base = await page.evaluate(() => new URL('/', location.href).href);
  await page.route('**/*', route => route.continue());
  await page.goto(base);
  await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({state:'attached'});
  await page.evaluate(() => document.fonts.ready);
  let loadedTypography;
  for (const [width,height] of [[1440,960],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(150);
    const titles = await page.locator('.project-copy h3').evaluateAll(els => els.map(el => ({
      text:el.textContent, height:el.getBoundingClientRect().height, size:parseFloat(getComputedStyle(el).fontSize)
    })));
    check(titles.every(title => title.height <= title.size * 1.1), 'Every project title must fit on one line: ' + JSON.stringify({width,titles}));
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at '+width);
    if (width === 390) loadedTypography = await page.locator('.project-copy h3').evaluateAll(els => els.map(el => ({
      size:parseFloat(getComputedStyle(el).fontSize), shifts:[...el.querySelectorAll('.project-title-glyph')].map(glyph=>glyph.style.translate)
    })));
    for (const id of ['project-pad','project-valorant','project-mac','project-vscode']) {
      const card = page.locator('#'+id);
      await card.evaluate(el => { el.tabIndex=-1; el.focus({preventScroll:true}); });
      await card.scrollIntoViewIfNeeded();
      await card.locator('.project-image img').evaluate(img => img.decode());
      const png = await card.locator('.project-destination').screenshot({path:'output/playwright/fitted-'+id+'-'+width+'.png',scale:'css'});
      const glyphs = await card.evaluate(el => {
        const bounds=el.getBoundingClientRect(), title=el.querySelector('h3');
        const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT), glyphs=[];
        while (walker.nextNode()) {
          const text=walker.currentNode;
          for (let start=0;start<text.length;start++) {
            if (!text.textContent[start].trim()) continue;
            const range=document.createRange(); range.setStart(text,start); range.setEnd(text,start+1);
            const box=range.getBoundingClientRect();
            glyphs.push({text:text.textContent[start],left:box.left-bounds.left,right:box.right-bounds.left});
          }
        }
        return glyphs;
      });
      const gaps = await page.evaluate(async ({png,glyphs}) => {
        const bytes=Uint8Array.from(atob(png),char=>char.charCodeAt(0));
        const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
        const canvas=document.createElement('canvas'); canvas.width=bitmap.width;canvas.height=bitmap.height;
        const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        return glyphs.map(glyph=>{
          let gap=8;
          for (let y=canvas.height-1;y>=canvas.height-8;y--) {
            let found=false;
            for (let x=Math.max(0,Math.ceil(glyph.left));x<Math.min(canvas.width,Math.floor(glyph.right));x++) {
              const i=(y*canvas.width+x)*4;
              if (pixels[i]>180&&pixels[i+1]>180&&pixels[i+2]>180) {found=true;break;}
            }
            if (found) {gap=canvas.height-1-y;break;}
          }
          return {text:glyph.text,gap};
        });
      },{png:png.toString('base64'),glyphs});
      check(gaps.every(glyph=>glyph.gap<=2), 'Visible glyphs touch the image edge: '+JSON.stringify({width,id,gaps}));
      const heading = card.getByRole('heading', {level:3});
      check(await heading.getAttribute('aria-label') === await heading.textContent(), 'Preserve the full accessible title.');
    }
  }
  const context=await page.context().browser().newContext({viewport:{width:390,height:844}});
  let releaseFonts;
  const fontGate=new Promise(resolve=>{releaseFonts=resolve;});
  try {
    const late=await context.newPage();
    await late.route('https://fonts.googleapis.com/**',async route=>{await fontGate;await route.continue();});
    await late.goto(base,{waitUntil:'domcontentloaded'});
    await late.locator('html[data-motion]').waitFor();
    check(await late.evaluate(()=>document.fonts.size)===0, 'Delay the font stylesheet until after the first layout.');
    releaseFonts();
    await late.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').waitFor({state:'attached'});
    await late.evaluate(()=>document.fonts.ready);
    await late.waitForFunction(expected=>[...document.querySelectorAll('.project-copy h3')].every((el,i)=>
      Math.abs(parseFloat(getComputedStyle(el).fontSize)-expected[i].size)<.1 &&
      [...el.querySelectorAll('.project-title-glyph')].every((glyph,j)=>glyph.style.translate===expected[i].shifts[j])
    ),loadedTypography);
  } finally { releaseFonts();await context.close(); }
  return 'PASS: one-line titles, rendered glyph edges, full accessible names, 1440/390/320px and late font loading.';
}
