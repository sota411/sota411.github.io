import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../', import.meta.url);
const teethHtml = readFileSync(new URL('mycareer/teeth/index.html', root), 'utf8');
const portfolioIndex = readFileSync(new URL('index.html', root), 'utf8');
const articleTemplate = readFileSync(new URL('articles/_template.html', root), 'utf8');
const mycareerIndex = readFileSync(new URL('mycareer/index.html', root), 'utf8');

describe('/mycareer/teeth 研究紹介スライド', () => {
  it('noindex, nofollow を設定し、外部CDN・外部URLに依存しない', () => {
    expect(teethHtml).toMatch(/<meta\s+name="robots"\s+content="noindex,\s*nofollow">/i);
    expect(teethHtml).toContain('<link rel="icon" href="../../img/profile.jpg">');
    expect(teethHtml).toContain('<noscript>');
    expect(teethHtml).not.toMatch(/https?:\/\//i);
  });

  it('共同研究者の実名・応募固有語句・旧フィギュアパスを含まない', () => {
    for (const forbidden of ['森田', '未踏', '提案プロジェクト', '../figures/']) {
      expect(teethHtml, `forbidden string found: ${forbidden}`).not.toContain(forbidden);
    }
  });

  it('参照するすべてのローカル画像アセットが存在する', () => {
    const assetMatches = [...teethHtml.matchAll(/src="\.\/assets\/([^"]+)"/g)].map((m) => m[1]);
    const uniqueAssets = [...new Set(assetMatches)];

    expect(uniqueAssets.sort()).toEqual([
      'v6_example_input.png',
      'v6_example_pred.jpg',
      'v6_tooth_tiles.png',
    ]);

    for (const asset of uniqueAssets) {
      expect(existsSync(new URL(`mycareer/teeth/assets/${asset}`, root)), `missing asset: ${asset}`).toBe(true);
    }
  });

  it('トップページ・記事テンプレート・/mycareer/ からリンクしない', () => {
    expect(portfolioIndex).not.toMatch(/mycareer\/teeth|teeth\//);
    expect(articleTemplate).not.toMatch(/mycareer\/teeth|teeth\//);
    expect(mycareerIndex).not.toMatch(/mycareer\/teeth|teeth\//);
  });
});
