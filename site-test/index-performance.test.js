import { existsSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const pictures = [...html.matchAll(/<picture[^>]*>[\s\S]*?<\/picture>/g)].map(
  ([picture]) => picture,
);

function requiredMatch(value, pattern, label) {
  const match = value.match(pattern);
  if (match === null) {
    throw new Error(`${label} が見つかりません`);
  }
  return match;
}

function readLosslessWebPSize(path) {
  const image = readFileSync(path);
  if (
    image.toString('ascii', 0, 4) !== 'RIFF' ||
    image.toString('ascii', 8, 12) !== 'WEBP' ||
    image.toString('ascii', 12, 16) !== 'VP8L' ||
    image[20] !== 0x2f
  ) {
    throw new Error(`${path.pathname} は lossless WebP ではありません`);
  }

  const sizeBits = image.readUInt32LE(21);
  return {
    width: (sizeBits & 0x3fff) + 1,
    height: ((sizeBits >>> 14) & 0x3fff) + 1,
  };
}

const moduleScriptSrc = requiredMatch(
  html,
  /<script type="module" src="([^"]+\.js(?:\?[^"]+)?)" fetchpriority="high"><\/script>/,
  '主要module script',
)[1];
const layoutPath = new URL(moduleScriptSrc, root);
const optimizedImages = [
  {
    fallback: 'Project1.png',
    sources: [
      { path: 'img/Project1-480.webp', width: 480, height: 252 },
      { path: 'img/Project1.webp', width: 1200, height: 630 },
    ],
  },
  {
    fallback: 'project2.jpg',
    sources: [
      { path: 'img/project2-480.webp', width: 480, height: 240 },
      { path: 'img/project2-960.webp', width: 960, height: 480 },
      { path: 'img/project2.webp', width: 1200, height: 600 },
    ],
  },
  {
    fallback: 'project3.jpg',
    sources: [
      { path: 'img/project3-480.webp', width: 480, height: 264 },
      { path: 'img/project3-960.webp', width: 960, height: 528 },
      { path: 'img/project3-1200.webp', width: 1200, height: 660 },
      { path: 'img/project3.webp', width: 1280, height: 704 },
    ],
  },
  {
    fallback: 'vscode-theme-changer.png',
    sources: [
      { path: 'img/vscode-theme-changer-480.webp', width: 480, height: 270 },
      { path: 'img/vscode-theme-changer-960.webp', width: 960, height: 540 },
      { path: 'img/vscode-theme-changer-1200.webp', width: 1200, height: 675 },
      { path: 'img/vscode-theme-changer.webp', width: 1672, height: 941 },
    ],
  },
  {
    fallback: 'qia.png',
    sources: [
      { path: 'img/qia-112.webp', width: 112, height: 112 },
      { path: 'img/qia-168.webp', width: 168, height: 168 },
      { path: 'img/qia.webp', width: 512, height: 512 },
    ],
  },
];

describe('トップページの表示性能契約', () => {
  it('既存の軽量スクリプトを使い、旧3Dの資産を要求しない', () => {
    expect(moduleScriptSrc.split('?')[0]).toBe('assets/weave/site.js');
    expect(existsSync(layoutPath)).toBe(true);
    const styles = requiredMatch(html, /<style id="site-styles">\n([\s\S]*?)<\/style>/, '埋め込みスタイル')[1];
    expect(styles).toBe(readFileSync(new URL('assets/weave/site.css', root), 'utf8'));
    expect(html).not.toMatch(/<link[^>]+href="assets\/weave\/site\.css/);
    expect(html).not.toMatch(/<(?:script|link)\b[^>]+(?:_astro\/|\.glb)/);
    expect(html).not.toContain('<canvas');
  });

  it('欧文の書体をサイト内から配信し、外部フォントを初回表示で要求しない', () => {
    expect(/fonts\.(?:googleapis|gstatic)\.com/.test(html)).toBe(false);
    const fontPath = requiredMatch(html, /src: url\(\/(assets\/weave\/fonts\/[^)]+\.woff2)\)/, 'サイト内フォント')[1];
    const font = readFileSync(new URL(fontPath, root));
    expect(font.toString('ascii', 0, 4)).toBe('wOF2');
    expect(font.length).toBeLessThan(40_000);
    expect(html).toContain('font-display: optional;');
    expect(readFileSync(new URL('assets/weave/fonts/OFL.txt', root), 'utf8')).toContain('SIL OPEN FONT LICENSE');
  });

  it.each(optimizedImages)(
    '$fallback は可逆圧縮WebPを優先し、元画像をフォールバックに残す',
    ({ fallback, sources }) => {
      const matchingPictures = pictures.filter((picture) =>
        picture.includes(`src="img/${fallback}"`),
      );
      expect(matchingPictures.length).toBeGreaterThan(0);

      for (const source of sources) {
        const sourcePath = new URL(source.path, root);
        expect(existsSync(sourcePath)).toBe(true);
        expect(readLosslessWebPSize(sourcePath)).toEqual({
          width: source.width,
          height: source.height,
        });
        expect(statSync(sourcePath).size).toBeLessThan(
          statSync(new URL(`img/${fallback}`, root)).size,
        );
        for (const picture of matchingPictures) {
          expect(picture).toContain(`${source.path} ${source.width}w`);
          expect(picture).toContain('type="image/webp"');
        }
      }
    },
  );

  it.each(optimizedImages.slice(0, 4))(
    '$fallback の作品画像に実表示幅を宣言する',
    ({ fallback }) => {
      const matchingPictures = pictures.filter((picture) =>
        picture.includes(`src="img/${fallback}"`),
      );

      expect(matchingPictures).toHaveLength(3);
      expect(matchingPictures[0]).toContain('sizes="(max-width: 700px) min(78vw, 360px), 24vw"');
      expect(matchingPictures[1]).toContain('sizes="100px"');
      expect(matchingPictures[2]).toContain(fallback === 'vscode-theme-changer.png' ? 'sizes="100vw"' : 'sizes="23.15vw"');
    },
  );

  it.each(optimizedImages.slice(1, 4))('$fallback に軽量なAVIFを優先する', ({ fallback, sources }) => {
    for (const source of sources) {
      const avif = source.path.replace(/\.webp$/, '.avif');
      expect(statSync(new URL(avif, root)).size).toBeLessThan(statSync(new URL(source.path, root)).size / 2);
      for (const picture of pictures.filter(picture => picture.includes(`src="img/${fallback}"`))) {
        expect(picture).toContain(`${avif} ${source.width}w`);
        expect(picture.indexOf('type="image/avif"')).toBeLessThan(picture.indexOf('type="image/webp"'));
      }
    }
  });

  it('トップの正規URL、サイト名、共有画像が公開先を指す', () => {
    expect(html).toContain('<link rel="canonical" href="https://sota411.me/">');
    const website = JSON.parse(requiredMatch(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/, 'WebSite')[1]);
    expect(website).toMatchObject({ '@type': 'WebSite', name: 'Sota411', url: 'https://sota411.me/' });
    expect(website.author.name).toBe('原口蒼太');
    expect(website.author.affiliation.name).toBe('日本工学院八王子専門学校');
    const title = requiredMatch(html, /<title>(.*?)<\/title>/, 'タイトル')[1];
    const profile = requiredMatch(html, /<dl class="profile-facts">([\s\S]*?)<\/dl>/, 'プロフィール')[1];
    for (const value of ['原口蒼太', '日本工学院八王子専門学校']) {
      expect(title).toContain(value);
      expect(profile).toContain(value);
    }
    const image = requiredMatch(html, /property="og:image" content="https:\/\/sota411\.me\/([^"]+)"/, 'og:image')[1];
    expect(existsSync(new URL(image, root))).toBe(true);
  });

  it('robots.txt が案内するサイトマップにはトップと記事一覧のURLだけを載せる', () => {
    const robots = readFileSync(new URL('robots.txt', root), 'utf8');
    expect(robots).toMatch(/^Sitemap: https:\/\/sota411\.me\/sitemap\.xml$/m);
    const sitemap = readFileSync(new URL('sitemap.xml', root), 'utf8');
    const paths = [...html.matchAll(/href="(articles\/[^"]+\.html)" class="article-card/g)].map(m => m[1]);
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    expect(urls.sort()).toEqual(['', ...paths].map(path => 'https://sota411.me/' + path).sort());
  });

  it('Skillsの小見出しを章見出しの次のレベルにする', () => {
    const skills = requiredMatch(html, /<section[^>]+id="skills"[\s\S]*?<\/section>/, 'Skills')[0];
    expect(skills).not.toContain('<h4>');
    expect([...skills.matchAll(/<h3>/g)]).toHaveLength(5);
  });

  it('ヒーローの新作画像を優先し、残りの画像は遅延・非同期読み込みする', () => {
    const preview = requiredMatch(html, /<img data-hero-preview src="data:image\/svg\+xml;base64,([^"]+)"/, '埋め込み画像')[1];
    expect(Buffer.from(preview, 'base64')).toEqual(readFileSync(new URL('img/discord-translate.svg', root)));
    expect(requiredMatch(html, /<img data-hero-preview[^>]+>/, '冒頭の画像')[0]).toContain('decoding="sync"');
    expect(html).not.toContain('<link rel="preload" href="img/discord-translate.svg"');
    const imageTags = [...html.matchAll(/<img\b[^>]+src="img\/[^"]+"[^>]*>/g)].map(
      ([tag]) => tag,
    );

    expect(imageTags.length).toBeGreaterThan(0);
    expect(imageTags.filter(tag => tag.includes('fetchpriority="high"'))).toHaveLength(0);
    for (const tag of imageTags) {
      expect(tag).toContain('loading="lazy"');
      expect(tag).toContain('decoding="async"');
      expect(tag).toMatch(/\bwidth="\d+"/);
      expect(tag).toMatch(/\bheight="\d+"/);
    }
  });

  it('モーションのJavaScriptを30KB以内に収める', () => {
    const layout = readFileSync(layoutPath);

    expect(layout.byteLength).toBeLessThanOrEqual(30_000);
    expect(gzipSync(layout, { level: 9 }).byteLength).toBeLessThanOrEqual(10_000);
  });
});
