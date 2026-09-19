import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

describe('編まれる線のポートフォリオ', () => {
  it('草木や虫を三つの連続した風景にまとめて配信する', () => {
    for (const name of ['meadow', 'bank', 'garden']) {
      for (const layer of ['ink', 'color']) {
        const path = `img/landscape-${name}-${layer}.webp`;
        expect(html).toContain(`src="${path}"`);
        expect(existsSync(new URL(path, root))).toBe(true);
      }
    }
    expect(html).not.toContain('world-object');
    expect(html).not.toContain('field-passage');
    expect(html.match(/data-color-scene/g)).toHaveLength(4);
    expect(html).toContain('.sig-color,.landscape-color{visibility:hidden}');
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
    expect(html).toMatch(/class="hero-screen(?:\s[^"]*)?"/);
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
    }
    expect(html.match(/class="project-image"/g)).toHaveLength(4);
    expect(html).not.toContain('renderCanvas');
  });

  it('自己紹介は4つ目のシグを使い、Worksは作品数を表示する', () => {
    expect(html).toContain('class="profile-sig-ink" src="img/sig-20.png"');
    expect(html).toContain('class="profile-sig-color" src="img/sig-20-color.webp"');
    expect(html).toContain('class="works-progress"');
  });

  it('既存のプロフィール、経歴、資格、記事公開と連絡先を保持する', () => {
    for (const id of ['about', 'works', 'skills', 'internship', 'certifications', 'articles', 'contact']) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const value of ['日本工学院八王子専門学校', 'qia株式会社', '2024.12', '2026.02', '硬筆五段', '毛筆五段', 'JANOG56']) {
      expect(html.replace(/<[^>]+>/g, '')).toContain(value);
    }
    expect(html).toContain('href="mailto:sikre04@gmail.com"');
    expect(html.match(/<!-- ARTICLES_START -->/g)).toHaveLength(1);
    expect(html.match(/<!-- ARTICLES_END -->/g)).toHaveLength(1);
    for (const [, file] of html.matchAll(/href="(articles\/[^"]+\.html)"/g)) {
      expect(existsSync(new URL(file, root))).toBe(true);
    }
  });
});
