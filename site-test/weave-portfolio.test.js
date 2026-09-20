import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

describe('Spaceを参考にしたポートフォリオ', () => {
  it('参考元の配信コード・計測・素材を持ち込まない', () => {
    expect(html).not.toMatch(/spacefs\.com|fbq\(|fbevents|gatsby|webpack-runtime/);
    for (const name of ['hero-orbit', 'workspace-panel', 'project-stage']) expect(html).toContain('class="' + name + '"');
  });
  it('選定済みの4つのシグと彩色を残す', () => {
    for (const id of ['17', '11', '19', '20']) {
      const file = 'img/sig-' + id + '-color.webp';
      expect(html).toContain('data-sig="' + id + '"');
      expect(html).toContain('src="' + file + '"');
      expect(existsSync(new URL(file, root))).toBe(true);
    }
    expect(html.match(/class="sig-ink"/g)).toHaveLength(4);
    expect(html.match(/class="sig-color"/g)).toHaveLength(4);
  });
  it('標準のPopoverで各章へ移動できる', () => {
    expect(html).toContain('popovertarget="site-menu"');
    expect(html).toContain('id="site-menu" popover');
    expect(html).toContain('popovertargetaction="hide"');
    for (const id of ['works', 'about', 'internship', 'articles', 'contact']) expect(html).toContain('href="#' + id + '"');
  });
  it('静的HTMLから4作品に到達できる', () => {
    for (const id of ['project-vscode', 'project-valorant', 'project-mac', 'project-pad']) {
      expect(html).toContain('id="' + id + '"');
      expect(html).toContain('href="#' + id + '"');
    }
    expect(html.match(/class="project"/g)).toHaveLength(4);
    expect(html.match(/class="file-link"/g)).toHaveLength(4);
  });
  it('動きを停止でき、記事は生成用マーカーから公開する', () => {
    expect(html).toContain('id="motion-toggle"');
    expect(html.match(/<!-- ARTICLES_START -->/g)).toHaveLength(1);
    expect(html.match(/<!-- ARTICLES_END -->/g)).toHaveLength(1);
    for (const [, file] of html.matchAll(/href="(articles\/[^"]+\.html)"/g)) expect(existsSync(new URL(file, root))).toBe(true);
  });
  it('プロフィール・経歴・資格・連絡先を保持する', () => {
    for (const id of ['skills', 'certifications', 'internship']) expect(html).toContain('id="' + id + '"');
    for (const value of ['日本工学院八王子専門学校', '20歳（2006年生まれ）', '一人旅行、メイクアップ', 'qia株式会社', '2024.12', '2026.02', '硬筆五段', '毛筆五段', 'JANOG56']) expect(html.replace(/<[^>]+>/g, '')).toContain(value);
    expect(html).toContain('href="mailto:sikre04@gmail.com"');
  });
  it('6社のインターンシップをローカルのロゴとともに掲載する', () => {
    const entries = [...html.matchAll(/<article class="internship" id="internship-([^"]+)">([\s\S]*?)<\/article>/g)];
    expect(entries.map(entry => entry[1])).toEqual(['qia', 'hopscotch', 'carta', 'base', 'smarthr', 'asahi']);
    for (const [, , entry] of entries) {
      const image = entry.match(/<img[^>]+src="([^"]+)"/);
      expect(image).not.toBeNull();
      expect(existsSync(new URL(image[1], root))).toBe(true);
      expect(entry).toContain('公式サイト');
    }
  });
});
