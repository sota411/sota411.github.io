import { readFileSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

describe('Spaceを参考にしたポートフォリオ', () => {
  it('参考元の配信コード・計測・素材を持ち込まない', () => {
    expect(html).not.toMatch(/spacefs\.com|fbq\(|fbevents|gatsby|webpack-runtime/);
    for (const name of ['hero-orbit', 'workspace-panel', 'project-stage']) expect(html).toContain('class="' + name + '"');
  });
  it('AboutとNotesのシグと彩色を残す', () => {
    for (const id of ['19', '20']) {
      const file = 'img/sig-' + id + '-color.webp';
      expect(html).toContain('data-sig="' + id + '"');
      expect(html).toContain('src="' + file + '"');
      expect(existsSync(new URL(file, root))).toBe(true);
    }
    expect(html.match(/class="sig-ink"/g)).toHaveLength(2);
    expect(html.match(/class="sig-color"/g)).toHaveLength(2);
  });
  it('ヒーローにDiscord TranslateとLinkZipの作品画像を載せる', () => {
    const hero = html.match(/<div class="hero-orbit"[\s\S]*?<\/section>/)[0];
    expect(hero).not.toContain('data-sig');
    const preview = hero.match(/<img data-hero-preview src="data:image\/svg\+xml;base64,([^"]+)"/)[1];
    expect(Buffer.from(preview, 'base64').toString('utf8')).toBe(readFileSync(new URL('img/discord-translate.svg', root), 'utf8'));
    expect(hero).toContain('src="img/linkzip.png"');
    expect(existsSync(new URL('img/linkzip.png', root))).toBe(true);
  });
  it('標準のPopoverで各章へ移動できる', () => {
    expect(html).toContain('popovertarget="site-menu"');
    expect(html).toContain('id="site-menu" popover');
    expect(html).toContain('popovertargetaction="hide"');
    for (const id of ['works', 'about', 'internship', 'articles', 'contact']) expect(html).toContain('href="#' + id + '"');
  });
  it('トップと記事のメニューを実際のセクション順に揃える', () => {
    const sections = ['works', 'about', 'skills', 'project-details', 'internship', 'certifications', 'articles', 'contact'];
    const positions = sections.map(id => html.indexOf('id="' + id + '"'));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    for (const source of [html, readFileSync(new URL('articles/_template.html', root), 'utf8')]) {
      const menu = source.match(/<nav id="site-menu"[\s\S]*?<\/nav>/)[0];
      expect([...menu.matchAll(/<a href="[^"#]*#([^"]+)"/g)].map(match => match[1])).toEqual(sections);
    }
  });
  it('静的HTMLから6作品に到達できる', () => {
    for (const id of ['project-vscode', 'project-valorant', 'project-mac', 'project-pad', 'project-discord-translate', 'project-linkzip']) {
      expect(html).toContain('id="' + id + '"');
      expect(html).toContain('href="#' + id + '"');
    }
    expect([...html.matchAll(/<article class="project" id="([^"]+)"/g)].map(match => match[1])).toEqual(['project-vscode', 'project-discord-translate', 'project-linkzip']);
    expect([...html.matchAll(/<li class="project-row" id="([^"]+)"/g)].map(match => match[1])).toEqual(['project-pad', 'project-valorant', 'project-mac']);
    expect(html.match(/class="file-link"/g)).toHaveLength(6);
    expect(html.match(/4 folders/g)).toHaveLength(2);
    const project = html.match(/<article class="project" id="project-discord-translate"[\s\S]*?<\/article>/)[0];
    expect(project).toContain('href="https://github.com/sota411/discord-translate"');
    expect(project).toContain('日・韓・英');
    const linkzip = html.match(/<article class="project" id="project-linkzip"[\s\S]*?<\/article>/)[0];
    expect(linkzip).toContain('href="https://stream.lz.sota411.me/"');
  });
  it('Aboutの重複説明を外し、残っていた技術名をアイコンで表示する', () => {
    expect(html).not.toContain('インターンでの実務経験を通じて、設計と実装の両面を磨いています。');
    for (const name of ['ADB', 'Cobra', 'CI/CD', 'GoReleaser']) {
      expect(html).not.toContain('<span class="tech-text">' + name + '</span>');
      expect(html).toContain('alt="' + name + '"');
    }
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
