// playwright-cli run-code --filename=site-test/motion-gallery-check.js
async page => {
  const base = await page.evaluate(() => new URL('/motion-gallery/', location.href).href);
  const check = (value, message) => { if (!value) throw new Error(message); };
  await page.route('**/*', route => route.continue());
  const response = await page.goto(base);
  check(response.status() === 200, 'The reference gallery must be served at /motion-gallery/.');
  await page.locator('.card').first().waitFor();
  check(await page.getByRole('button', { name: '画像が主役', exact: true }).count() === 1, 'Choose among all three requested design directions.');
  for (const direction of ['画像が主役', '文字と余白', '遊び心']) {
    await page.getByRole('button', { name: direction, exact: true }).click();
    check(await page.locator('.card:visible').count() >= 3, 'Several real sites illustrate ' + direction);
    const labels = await page.locator('.card:visible .direction-name').allTextContents();
    check(labels.length === await page.locator('.card:visible').count() && labels.every(label => label === direction), 'Show only sites in the selected direction.');
  }
  await page.getByRole('button', { name: '今回の実サイト', exact: true }).click();
  check(await page.locator('.card:visible').count() >= 9, 'Show new real-site references by default.');
  await page.getByRole('searchbox').fill('Pell Mell');
  check(await page.locator('.card:visible').count() === 1, 'Find a real site by name.');
  await page.getByRole('searchbox').fill('');
  await page.getByRole('button', { name: '前回の候補', exact: true }).click();
  check(await page.locator('.card:visible').count() === 26, 'Keep the original 26 component candidates available.');
  const count = await page.locator('.card').count();
  check(count >= 24, 'At least 24 researched examples have a preview and source URL.');
  check(await page.locator('.source-link').evaluateAll(links => links.every(a => a.href.startsWith('https://') && a.textContent.includes(new URL(a.href).hostname))), 'Show original source URLs on the cards.');
  await page.getByRole('button', { name: 'Footer', exact: true }).click();
  check(await page.locator('.card:visible').count() > 0 && await page.locator('.card:visible').count() < count, 'Filter components by section.');
  await page.getByRole('button', { name: 'すべて', exact: true }).click();
  await page.getByRole('searchbox').fill('SmoothUI');
  check(await page.locator('.card:visible').count() > 0, 'Search finds collections.');
  check(await page.locator('.card:visible').evaluateAll(cards => cards.every(c => c.textContent.includes('SmoothUI'))), 'Search excludes unrelated collections.');
  await page.getByRole('searchbox').fill('no-such-component-xyz');
  check(await page.locator('.card:visible').count() === 0, 'No match shows no cards.');
  check(await page.getByText('条件に合う候補がありません。').isVisible(), 'Explain the empty search state.');
  await page.getByRole('searchbox').fill('');
  const first = page.locator('.card:visible .preview-button').first();
  await first.focus();
  await page.keyboard.press('Enter');
  check(await page.getByRole('dialog').isVisible(), 'Open a preview with the keyboard.');
  check(await page.locator('dialog video, dialog iframe').count() === 1, 'Mount one real preview at a time.');
  await page.keyboard.press('Escape');
  check(!await page.getByRole('dialog').isVisible(), 'Escape closes the preview.');
  check(await first.evaluate(el => el === document.activeElement), 'Return focus to the preview card.');
  await page.locator('dialog video, dialog iframe').waitFor({ state: 'detached' });
  check(await page.locator('dialog video, dialog iframe').count() === 0, 'Stop and remove media on close.');
  await page.getByLabel('コレクション', { exact: true }).selectOption('smooth');
  check(await page.locator('.card:visible').count() === 4, 'Filter by collection.');
  await page.getByLabel('コレクション', { exact: true }).selectOption('');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await first.click();
  check(await page.locator('dialog video').evaluate(video => !video.autoplay && video.paused), 'Reduced motion waits for explicit playback.');
  await page.getByRole('button', { name: '閉じる ×', exact: true }).click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'No horizontal overflow at ' + width);
    await page.screenshot({ path: 'output/playwright/motion-gallery/gallery-' + width + '.png' });
  }
  return 'PASS: gallery, source URLs, section filter, search, empty state, keyboard preview, focus return, media cleanup, four widths.';
}
