import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

describe('編まれる線のポートフォリオ', () => {
  it('12種類の追加オブジェクトを同じ輪郭の線と色で配信する', () => {
    const objects = [...html.matchAll(/data-object="([^"]+)"/g)].map(([, id]) => id);
    expect(new Set(objects).size).toBe(12);
    for (const id of objects) {
      expect(html).toContain(`id="specimen-${id}"`);
      expect(html.match(new RegExp(`href="#specimen-${id}"`, 'g'))).toHaveLength(2);
    }
    expect(html.match(/class="object-color"/g)).toHaveLength(12);
    expect(html).toContain('<style>.sig-color,.object-color{visibility:hidden}</style>');
  });
  it('元の線画と組になる透過彩色を4場面へ配信する', () => {
    for (const id of ['17', '11', '19', '20']) {
      const path = `img/sig-${id}-color.webp`;
      expect(html).toContain(`src="${path}"`);
      expect(existsSync(new URL(path, root))).toBe(true);
    }
    expect(html.match(/class="sig-ink"/g)).toHaveLength(4);
    expect(html.match(/class="sig-color"/g)).toHaveLength(4);
  });
  it('選定した4つのシグを画面全体に組み込み、各章へ直接移動できる', () => {
    for (const source of ['sig-weave.png', 'sig-11.png', 'sig-19.png', 'sig-20.png']) {
      expect(html).toContain(`src="img/${source}"`);
      expect(existsSync(new URL(`img/${source}`, root))).toBe(true);
    }
    expect(html).toContain('class="hero-screen"');
    expect(html).toContain('class="hero-name-first"');
    expect(html).toContain('class="hero-name-last"');
    for (const id of ['works', 'about', 'articles', 'contact']) {
      expect(html).toContain(`href="#${id}"`);
    }
    expect(html).not.toContain('id="workspace-demo"');
    expect(html).not.toContain('class="story-step"');
  });

  it('静的HTMLから作品へ移動でき、アニメーションを停止できる', () => {
    expect(html).toContain('class="weave-hero"');
    expect(html).toContain('id="motion-toggle"');
    for (const id of ['project-vscode', 'project-valorant', 'project-mac', 'project-pad']) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`href="#${id}"`);
    }
    expect(html).not.toContain('renderCanvas');
  });

  it('既存のプロフィール、経歴、資格、記事公開と連絡先を保持する', () => {
    for (const id of ['about', 'works', 'skills', 'internship', 'certifications', 'articles', 'contact']) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const value of ['日本工学院八王子専門学校', 'qia株式会社', '2024.12', '2026.02', '硬筆五段', '毛筆五段', 'JANOG56', 'mailto:sikre04@gmail.com']) {
      expect(html).toContain(value);
    }
    expect(html.match(/<!-- ARTICLES_START -->/g)).toHaveLength(1);
    expect(html.match(/<!-- ARTICLES_END -->/g)).toHaveLength(1);
    for (const [, file] of html.matchAll(/href="(articles\/[^"]+\.html)"/g)) {
      expect(existsSync(new URL(file, root))).toBe(true);
    }
  });
});
