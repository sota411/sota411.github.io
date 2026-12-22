import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('記事の表と図を段落に入れず、コード内のHTMLは文字として表示する', () => {
  const block = '<div class="article-table"><table><caption>測定値</caption><tr><th scope="row">FCP</th><td>1.281秒</td></tr></table></div>';
  const figure = '<figure><img src="plot.png" alt="推移"><figcaption>測定順</figcaption></figure>';
  const input = ['導入', block, figure, '## 結果', '```html', block, '```', '本文'].join('\n');
  const result = spawnSync('python3', ['-c', 'import sys; from publish import md_to_html; print(md_to_html(sys.stdin.read())[0])'], {
    cwd: new URL('../', import.meta.url), input, encoding: 'utf8',
  });
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('<p>導入</p>\n' + block + '\n' + figure + '\n<h2');
  expect(result.stdout).toContain('&lt;div class="article-table"&gt;');
  expect(result.stdout).toContain('<p>本文</p>');
});

it('公開用の生成処理がCSSと冒頭のSVGを同期し、欠けた埋め込み領域を上書きしない', () => {
  const root = new URL('../', import.meta.url);
  const directory = mkdtempSync(join(tmpdir(), 'sota-publish-'));
  const index = join(directory, 'index.html');
  try {
    for (const file of ['publish.py', 'index.html', 'articles']) {
      cpSync(new URL(file, root), join(directory, file), { recursive: true });
    }
    mkdirSync(join(directory, 'assets/weave'), { recursive: true });
    cpSync(new URL('img/tech', root), join(directory, 'img/tech'), { recursive: true });
    const preview = readFileSync(new URL('img/discord-translate.svg', root), 'utf8') + '\n';
    writeFileSync(join(directory, 'img/discord-translate.svg'), preview);
    const styles = readFileSync(new URL('assets/weave/site.css', root), 'utf8') + '\n.publish-check { color: red; }\n';
    writeFileSync(join(directory, 'assets/weave/site.css'), styles);
    const run = () => spawnSync('python3', ['publish.py'], { cwd: directory, encoding: 'utf8' });
    const title = 'A & "B" </script>';
    writeFileSync(join(directory, 'articles/seo.md'),
      `---\ntitle: ${title}\ndate: 2026-01-02\ndescription: "引用" & 検証\n---\n本文`);
    const generated = run();
    expect(generated.status, generated.stderr).toBe(0);
    const url = 'https://sota411.me/articles/seo.html';
    const article = readFileSync(join(directory, 'articles/seo.html'), 'utf8');
    expect(article).toContain(`<link rel="canonical" href="${url}">`);
    expect(article).toContain(`<meta property="og:url" content="${url}">`);
    expect(article).toContain('content="&quot;引用&quot; &amp; 検証"');
    const json = article.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    expect(JSON.parse(json)).toMatchObject({
      '@type': 'BlogPosting', headline: title, datePublished: '2026-01-02', url,
      author: { '@type': 'Person', url: 'https://sota411.me/' },
    });
    expect(readFileSync(join(directory, 'sitemap.xml'), 'utf8')).toContain(`<loc>${url}</loc>`);
    const output = readFileSync(index, 'utf8');
    expect(output.includes('&quot;引用&quot; &amp; 検証'), '記事の概要は一覧に表示しない').toBe(false);
    expect(output).toContain('A &amp; &quot;B&quot; &lt;/script&gt;');
    expect(output).toContain('<style id="site-styles">\n' + styles + '</style>');
    expect(output).toContain('data:image/svg+xml;base64,' + Buffer.from(preview).toString('base64'));
    const sprite = join(directory, 'assets/weave/tech-icons.svg');
    const iconsBefore = readFileSync(sprite, 'utf8');
    const source = join(directory, 'img/tech/typescript.svg');
    const updatedIcon = readFileSync(source, 'utf8') + '\n';
    writeFileSync(source, updatedIcon);
    expect(run().status).toBe(0);
    expect(readFileSync(sprite, 'utf8')).toContain(Buffer.from(updatedIcon).toString('base64'));
    expect(readFileSync(sprite, 'utf8')).not.toBe(iconsBefore);
    expect(readFileSync(index, 'utf8').match(/tech-icons\.svg\?v=([a-f0-9]+)#/)[1]).not.toBe(output.match(/tech-icons\.svg\?v=([a-f0-9]+)#/)[1]);
    rmSync(source);
    const validIndex = readFileSync(index, 'utf8');
    expect(run().status).not.toBe(0);
    expect(readFileSync(index, 'utf8')).toBe(validIndex);
    writeFileSync(source, updatedIcon);
    for (const invalid of [
      output.replace('id="site-styles"', 'id="missing-styles"'),
      output + '<style id="site-styles"></style>',
      output.replace('data-hero-preview', 'data-missing-preview'),
      output + '<img data-hero-preview src="duplicate.svg">',
    ]) {
      writeFileSync(index, invalid);
      const failed = run();
      expect(failed.status).not.toBe(0);
      expect(failed.stderr).toContain('は1つ必要です');
      expect(readFileSync(index, 'utf8')).toBe(invalid);
    }
    const malformed = output.replace('img/tech/typescript.svg', '../typescript.svg');
    writeFileSync(index, malformed);
    expect(run().stderr).toContain('技術ロゴのパスが不正です');
    expect(readFileSync(index, 'utf8')).toBe(malformed);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
