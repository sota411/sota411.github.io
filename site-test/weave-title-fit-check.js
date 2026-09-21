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
    const titles = await page.locator('.project-copy h3').evaluateAll(els => els.map(el => {
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),boxes=[];
      while(walker.nextNode()) {
        const range=document.createRange();range.selectNodeContents(walker.currentNode);
        boxes.push(...range.getClientRects());
      }
      return {text:el.textContent,oneLine:boxes.every((box,i)=>!i||box.left>=boxes[i-1].right-.5),width:boxes.at(-1).right-boxes[0].left,available:el.clientWidth};
    }));
    check(titles.every(title => title.oneLine&&title.width<=title.available+.5), 'Every project title must fit on one line: ' + JSON.stringify({width,titles}));
    const baselines = await page.locator('.project-copy h3').evaluateAll(els => els.map(el => {
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), bottoms=[];
      while(walker.nextNode()) for(let i=0;i<walker.currentNode.length;i++) {
        const range=document.createRange();range.setStart(walker.currentNode,i);range.setEnd(walker.currentNode,i+1);
        bottoms.push(range.getBoundingClientRect().bottom);
      }
      return Math.max(...[...el.textContent.matchAll(/[A-Za-z& ]+/g)].map(match=>{
        const word=bottoms.slice(match.index,match.index+match[0].length);
        return Math.max(...word)-Math.min(...word);
      }));
    }));
    check(baselines.every(spread=>spread<.1), 'Preserve the natural baseline throughout each Latin run: '+JSON.stringify(baselines));
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at '+width);
    if (width === 390) loadedTypography = await page.locator('.project-copy h3').evaluateAll(els => els.map(el => ({
      size:parseFloat(getComputedStyle(el).fontSize), padding:[...el.querySelectorAll('.project-title-run')].map(run=>getComputedStyle(run).paddingBottom)
    })));
    for (const id of ['project-pad','project-valorant','project-mac','project-vscode','project-discord-translate','project-linkzip']) {
      const card = page.locator('#'+id);
      await card.evaluate(el => { el.tabIndex=-1; el.focus({preventScroll:true}); });
      await card.scrollIntoViewIfNeeded();
      await card.locator('.project-image img').evaluate(img => img.decode());
      await card.locator('.project-destination').screenshot({path:'output/playwright/fitted-'+id+'-'+width+'.png',scale:'css'});
      // Reveal overflow that the next card would cover; sample both sides of the image edge.
      const probe = await page.addStyleTag({content:`
        .project-track, .project-stage { background:black; }
        .project-stage::after { display:none; }
        .project:not(#${id}), .project-list { visibility:hidden; }
        #${id} .project-destination { background:black; }
        #${id} .project-image, #${id} .project-copy > :not(h3) { visibility:hidden; }
      `});
      await card.locator('h3').evaluate(el=>scrollTo({top:scrollY+el.getBoundingClientRect().top-120,behavior:'instant'}));
      const clip = await card.evaluate(el=>{
        const title=el.querySelector('h3').getBoundingClientRect(), bottom=el.getBoundingClientRect().bottom;
        const y=Math.floor(title.top);
        const walker=document.createTreeWalker(el.querySelector('h3'),NodeFilter.SHOW_TEXT),words=[];
        const pattern=el.id==='project-pad'?/P&D|軽減率|bot/g:/\S(?:.*\S)?/g;
        while(walker.nextNode()) for(const match of walker.currentNode.textContent.matchAll(pattern)) {
          const range=document.createRange();range.setStart(walker.currentNode,match.index);range.setEnd(walker.currentNode,match.index+match[0].length);
          const bounds=range.getBoundingClientRect();
          words.push({text:match[0],left:bounds.left-Math.floor(title.left),right:bounds.right-Math.floor(title.left)});
        }
        return {x:Math.floor(title.left),y,width:Math.floor(title.width),height:Math.ceil(bottom+32)-y,edge:bottom-y,words};
      });
      let png;
      try {
        const {edge,words,...area}=clip;
        png=await page.screenshot({clip:area,scale:'css',path:'output/playwright/ink-'+id+'-'+width+'.png'});
      } finally { await probe.evaluate(el=>el.remove()); }
      const gaps = await page.evaluate(async ({png,edge,words}) => {
        const bytes=Uint8Array.from(atob(png),char=>char.charCodeAt(0));
        const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
        const canvas=document.createElement('canvas'); canvas.width=bitmap.width;canvas.height=bitmap.height;
        const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        return words.map(word=>{
          for (let y=canvas.height-1;y>=0;y--) {
            for (let x=Math.max(0,Math.ceil(word.left));x<Math.min(canvas.width,Math.floor(word.right));x++) {
              const i=(y*canvas.width+x)*4;
              if(pixels[i]>64&&pixels[i+1]>64&&pixels[i+2]>64) return {text:word.text,gap:edge-y-1};
            }
          }
          return {text:word.text,gap:null};
        });
      },{png:png.toString('base64'),edge:clip.edge,words:clip.words});
      // One reserved CSS pixel plus antialiasing and fractional edge rasterization.
      check(gaps.every(({gap})=>gap!==null&&gap>=0&&gap<=3), 'Each Latin and Japanese run meets the image edge without clipping: '+JSON.stringify({width,id,gaps}));
      const heading = card.getByRole('heading', {level:3});
      check(await card.getByRole('heading',{level:3,name:await heading.textContent(),exact:true}).count()===1, 'Preserve the full accessible title.');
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
      [...el.querySelectorAll('.project-title-run')].every((run,j)=>getComputedStyle(run).paddingBottom===expected[i].padding[j])
    ),loadedTypography);
  } finally { releaseFonts();await context.close(); }
  return 'PASS: one-line titles, natural Latin baselines, Latin and Japanese ink edges without clipping, full accessible names, 1440/390/320px and late font loading.';
}
