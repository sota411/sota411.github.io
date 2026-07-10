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
  /<script type="module" src="([^"]+\.js)" fetchpriority="high"><\/script>/,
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
  it('既存の3D初期化と補助スクリプトの読み込み契約を維持する', () => {
    const modulePreloadSrc = requiredMatch(
      html,
      /<link rel="modulepreload" href="([^"]+\.js)" fetchpriority="high">/,
      'modulepreload',
    )[1];

    expect(modulePreloadSrc).toBe(moduleScriptSrc);
    expect(html).toMatch(
      /<link rel="preload" href="model\/fv_logo_nm\.glb" as="fetch" type="model\/gltf-binary" crossorigin="anonymous" fetchpriority="high">/,
    );
    expect(existsSync(layoutPath)).toBe(true);

    for (const script of [
      'about-custom.js',
      'internship-custom.js',
      'site-enhancements.js',
      'certifications-custom.js',
      'articles-custom.js',
    ]) {
      expect(html).toContain(`<script src="_astro/${script}" defer></script>`);
    }
  });

  it('外部フォントを描画ブロックせずに読み込み、JavaScript無効時も同じ書体を使う', () => {
    const fontUrl =
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Noto+Serif+JP:wght@400;500;700&display=swap';

    expect(html).toContain(
      `<link rel="preload" href="${fontUrl}" as="style" onload="this.onload=null;this.rel='stylesheet'">`,
    );
    expect(html).toContain(
      `<noscript><link rel="stylesheet" href="${fontUrl}"></noscript>`,
    );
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
    '$fallback の全面画像とカード画像に実表示幅を宣言する',
    ({ fallback }) => {
      const matchingPictures = pictures.filter((picture) =>
        picture.includes(`src="img/${fallback}"`),
      );

      expect(matchingPictures).toHaveLength(2);
      expect(matchingPictures[0]).toContain('sizes="100vw"');
      expect(matchingPictures[1]).toContain('sizes="23.1481481481vw"');
    },
  );

  it('コンテンツ画像を遅延読み込みし、画像デコードでメインスレッドを塞がない', () => {
    const imageTags = [...html.matchAll(/<img\b[^>]+src="img\/[^"]+"[^>]*>/g)].map(
      ([tag]) => tag,
    );

    expect(imageTags.length).toBeGreaterThan(0);
    for (const tag of imageTags) {
      expect(tag).toContain('loading="lazy"');
      expect(tag).toContain('decoding="async"');
      expect(tag).toMatch(/\bwidth="\d+"/);
      expect(tag).toMatch(/\bheight="\d+"/);
    }
  });

  it('主要JavaScriptを既存の配信サイズから肥大化させない', () => {
    const layout = readFileSync(layoutPath);

    expect(layout.byteLength).toBeLessThanOrEqual(3_000_000);
    expect(gzipSync(layout, { level: 9 }).byteLength).toBeLessThanOrEqual(675_000);
  });
});
