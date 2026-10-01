// Run with the Browser skill's tab handle; see ../README.md.
export async function checkChallenge(tab, base) {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  await tab.goto(base);
  check((await tab.playwright.domSnapshot()).includes('消えた受信記録'), '問題を表示する');
  const input = tab.playwright.getByLabel('見つけたフラグ');
  const submit = tab.playwright.getByRole('button', { name: 'フラグを送信' });
  const result = tab.playwright.getByRole('status').first();
  await submit.click();
  check((await result.innerText()).includes('フラグを入力'), '空欄から次の操作へ導く');
  await input.fill('sotaCTF{wrong}');
  await input.press('Enter');
  check((await result.innerText()).includes('一致しません'), '不正解を表示する');
  for (const name of ['ヒント1', 'ヒント2', 'ヒント3']) {
    await tab.playwright.getByText(name, { exact: true }).click();
  }
  check((await tab.playwright.domSnapshot()).includes('Base64'), 'ヒントを表示する');
  const record = tab.playwright.getByRole('link', { name: '受信記録を開く' });
  check(await record.getAttribute('href') === './record.txt', '最後のヒントから記録へ進める');
  const decoder = tab.playwright.getByLabel('記録の文字列');
  await decoder.fill('!invalid!');
  await decoder.press('Enter');
  check((await tab.playwright.getByRole('status').last().innerText()).includes('読めません'), '不正なBase64を説明する');
  await decoder.fill('c290YUNURntzaWduYWxfZm91bmR9');
  await decoder.press('Enter');
  check((await tab.playwright.getByRole('status').last().innerText()) === 'sotaCTF{signal_found}', 'ブラウザーで記録を読める');
  await record.click();
  check((await tab.playwright.domSnapshot()).includes('c290YUNURntzaWduYWxfZm91bmR9'), '記録を配信する');
  await tab.goto(base);
  await input.waitFor({ state: 'visible' });
  await input.fill('  sotaCTF{signal_found}  ');
  await input.press('Enter');
  await tab.playwright.getByRole('heading', { name: '信号を受信しました。' }).waitFor({ state: 'visible' });
  check((await result.innerText()).includes('正解'), '正解を表示し、前後の空白を許容する');
  check((await tab.playwright.domSnapshot()).includes('HTMLコメント'), '正解後に解き方を説明する');
  await input.fill('sotaCTF{wrong}');
  await submit.click();
  check(!await tab.playwright.getByRole('heading', { name: '信号を受信しました。' }).isVisible(), '不正解に古い成功表示を残さない');
  return 'PASS: 空欄、不正解、Enter、3段階のヒント、記録、正解、解説、再回答';
}

export async function checkLayout(tab, expectedWidth, expectedFontSize = 16) {
  const layout = await tab.playwright.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    fontSize: getComputedStyle(document.documentElement).fontSize,
  }));
  if (layout.width !== expectedWidth || layout.fontSize !== `${expectedFontSize}px`) {
    throw new Error(`表示条件が一致しません: ${JSON.stringify(layout)}`);
  }
  if (layout.scrollWidth > layout.width) throw new Error(`横にはみ出しています: ${JSON.stringify(layout)}`);
  return `PASS: ${expectedWidth}px / ${expectedFontSize}px text`;
}
