import { existsSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8").replace(
  /\s+/g,
  " ",
);
const pictures = [
  ...html.matchAll(/<picture[^>]*>[\s\S]*?<\/picture\s*>/g),
].map(([picture]) => picture);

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
    image.toString("ascii", 0, 4) !== "RIFF" ||
    image.toString("ascii", 8, 12) !== "WEBP" ||
    image.toString("ascii", 12, 16) !== "VP8L" ||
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
  /<script type="module" src="([^"]+\.js)" fetchpriority="high"\s*><\/script>/,
  "主要module script",
)[1];
const layoutPath = new URL(moduleScriptSrc, root);
const css = readFileSync(new URL("site-src/motion.css", root), "utf8");
const optimizedImages = [
  {
    fallback: "Project1.png",
    sources: [
      { path: "img/Project1-480.webp", width: 480, height: 252 },
      { path: "img/Project1.webp", width: 1200, height: 630 },
    ],
  },
  {
    fallback: "project2.jpg",
    sources: [
      { path: "img/project2-480.webp", width: 480, height: 240 },
      { path: "img/project2-960.webp", width: 960, height: 480 },
      { path: "img/project2.webp", width: 1200, height: 600 },
    ],
  },
  {
    fallback: "project3.jpg",
    sources: [
      { path: "img/project3-480.webp", width: 480, height: 264 },
      { path: "img/project3-960.webp", width: 960, height: 528 },
      { path: "img/project3-1200.webp", width: 1200, height: 660 },
      { path: "img/project3.webp", width: 1280, height: 704 },
    ],
  },
  {
    fallback: "vscode-theme-changer.png",
    sources: [
      { path: "img/vscode-theme-changer-480.webp", width: 480, height: 270 },
      { path: "img/vscode-theme-changer-960.webp", width: 960, height: 540 },
      { path: "img/vscode-theme-changer-1200.webp", width: 1200, height: 675 },
      { path: "img/vscode-theme-changer.webp", width: 1672, height: 941 },
    ],
  },
  {
    fallback: "qia.png",
    sources: [
      { path: "img/qia-112.webp", width: 112, height: 112 },
      { path: "img/qia-168.webp", width: 168, height: 168 },
      { path: "img/qia.webp", width: 512, height: 512 },
    ],
  },
];

describe("トップページの表示性能契約", () => {
  it("背景の最初のSVGを先読みし、3D資産を読み込まない", () => {
    expect(moduleScriptSrc).toBe("site-src/motion.js");
    expect(existsSync(layoutPath)).toBe(true);
    expect(html).not.toMatch(/\.glb|src="_astro\/.*\.js/);
    expect(html).toMatch(
      /<link\s+rel="preload"\s+href="img\/sig\/action\/frame-01.svg"\s+as="image"\s+fetchpriority="high"\s*\/?\s*>/,
    );
    expect(html).toContain('id="ambient-scene"');
    expect(html).not.toContain('class="art-window"');
    const manifest = JSON.parse(
      readFileSync(new URL("img/sig/action/frames.json", root), "utf8"),
    );
    expect(manifest.frames).toHaveLength(10);
    for (const frame of manifest.frames) {
      const svg = readFileSync(new URL(frame.svg, root), "utf8");
      expect(svg).toContain("<path ");
      expect(svg).not.toMatch(/<image\b|<foreignObject\b|data:image/);
      expect(svg).toContain(`viewBox="0 0 ${frame.width} ${frame.height}"`);
      expect(svg.length).toBeLessThan(2_000_000);
      expect(existsSync(new URL(frame.png, root))).toBe(true);
    }
  });

  it("既存のローカルフォントをswapで読み込み、外部フォントを要求しない", () => {
    expect(html).not.toContain("fonts.googleapis.com");
    expect(css.match(/font-display: swap/g)).toHaveLength(2);
    for (const [, font] of css.matchAll(/url\(["']?\.\.\/([^"')]+\.woff2)/g)) {
      expect(existsSync(new URL(font, root))).toBe(true);
    }
  });

  it.each(optimizedImages)(
    "$fallback は可逆圧縮WebPを優先し、元画像をフォールバックに残す",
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
    "$fallback のカード画像にPCとモバイルの実表示幅を宣言する",
    ({ fallback }) => {
      const matchingPictures = pictures.filter((picture) =>
        picture.includes(`src="img/${fallback}"`),
      );

      expect(matchingPictures).toHaveLength(1);
      expect(matchingPictures[0]).toContain(
        'sizes="(max-width: 700px) calc(100vw - 40px), (max-width: 1000px) 54vw, (max-width: 1125px) 48vw, 540px"',
      );
    },
  );

  it("コンテンツ画像を遅延読み込みし、画像デコードでメインスレッドを塞がない", () => {
    const imageTags = [
      ...html.matchAll(/<img\b[^>]+src="img\/[^"]+"[^>]*>/g),
    ].map(([tag]) => tag);

    expect(imageTags.length).toBeGreaterThan(0);
    for (const tag of imageTags) {
      if (tag.includes('class="scene-frame')) {
        if (tag.includes("scene-frame--base"))
          expect(tag).toContain('fetchpriority="high"');
        expect(tag).not.toContain('loading="lazy"');
      } else {
        expect(tag).toContain('loading="lazy"');
      }
      expect(tag).toContain('decoding="async"');
      expect(tag).toMatch(/\bwidth="\d+"/);
      expect(tag).toMatch(/\bheight="\d+"/);
    }
  });

  it("主要JavaScriptを既存の配信サイズから肥大化させない", () => {
    const layout = readFileSync(layoutPath);

    expect(layout.byteLength).toBeLessThanOrEqual(8_000);
    expect(gzipSync(layout, { level: 9 }).byteLength).toBeLessThanOrEqual(
      3_000,
    );
  });

  it("既存の記事更新境界と連絡先を維持する", () => {
    expect(html.match(/<!-- ARTICLES_START -->/g)).toHaveLength(1);
    expect(html.match(/<!-- ARTICLES_END -->/g)).toHaveLength(1);
    expect(html).toContain("mailto:sikre04@gmail.com");
    const links = [...html.matchAll(/href="(articles\/[^"#]+\.html)"/g)];
    expect(links.length).toBeGreaterThan(0);
    for (const [, path] of links)
      expect(existsSync(new URL(path, root))).toBe(true);
  });
});
