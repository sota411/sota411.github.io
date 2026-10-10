import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('公開用の生成処理がCSSと冒頭のSVGを同期し、欠けた埋め込み領域を上書きしない', () => {
  const root = new URL('../', import.meta.url);
  const directory = mkdtempSync(join(tmpdir(), 'sota-publish-'));
  const index = join(directory, 'index.html');
  try {
    for (const file of ['publish.py', 'index.html', 'articles']) {
      cpSync(new URL(file, root), join(directory, file), { recursive: true });
    }
    mkdirSync(join(directory, 'assets/weave'), { recursive: true });
    mkdirSync(join(directory, 'img'));
    const preview = readFileSync(new URL('img/discord-translate.svg', root), 'utf8') + '\n';
    writeFileSync(join(directory, 'img/discord-translate.svg'), preview);
    const styles = readFileSync(new URL('assets/weave/site.css', root), 'utf8') + '\n.publish-check { color: red; }\n';
    writeFileSync(join(directory, 'assets/weave/site.css'), styles);
    const run = () => spawnSync('python3', ['publish.py'], { cwd: directory, encoding: 'utf8' });
    const generated = run();
    expect(generated.status, generated.stderr).toBe(0);
    const output = readFileSync(index, 'utf8');
    expect(output).toContain('<style id="site-styles">\n' + styles + '</style>');
    expect(output).toContain('data:image/svg+xml;base64,' + Buffer.from(preview).toString('base64'));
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
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
