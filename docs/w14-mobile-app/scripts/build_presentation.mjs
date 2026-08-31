import fs from "node:fs/promises";
import path from "node:path";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const [repoRootArg, outputDirArg] = process.argv.slice(2);
if (!repoRootArg || !outputDirArg) {
  throw new Error("Usage: node build_presentation.mjs <repo-root> <output-dir>");
}

const repoRoot = path.resolve(repoRootArg);
const outputDir = path.resolve(outputDirArg);
const evidenceDir = path.join(repoRoot, "docs/w14-mobile-app/evidence");
const architecturePath = path.join(
  repoRoot,
  "docs/w14-mobile-app/diagrams/capture-mobile-architecture.png",
);

const C = {
  paper: "#F7F7F5",
  surface: "#FFFFFF",
  ink: "#151515",
  muted: "#767676",
  rule: "#D9D9D6",
  soft: "#ECECE8",
  accent: "#3F7A54",
  accentSoft: "#E4EFE7",
  error: "#B4233A",
};
const FONT = "Noto Sans CJK JP";

async function writeBlob(target, blob) {
  await fs.writeFile(target, new Uint8Array(await blob.arrayBuffer()));
}

async function readBytes(target) {
  const bytes = await fs.readFile(target);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function addShape(slide, position, options = {}) {
  return slide.shapes.add({
    geometry: options.geometry ?? "rect",
    name: options.name,
    position,
    fill: options.fill ?? "none",
    line: options.line ?? { style: "solid", fill: "none", width: 0 },
    ...(options.borderRadius ? { borderRadius: options.borderRadius } : {}),
    ...(options.shadow ? { shadow: options.shadow } : {}),
  });
}

function addText(slide, text, position, options = {}) {
  const shape = addShape(slide, position, {
    geometry: "textbox",
    name: options.name,
  });
  shape.text = text;
  shape.text.style = {
    typeface: FONT,
    fontSize: options.fontSize ?? 24,
    bold: options.bold ?? false,
    color: options.color ?? C.ink,
    alignment: options.alignment ?? "left",
    verticalAlignment: options.verticalAlignment ?? "top",
    autoFit: options.autoFit ?? "shrinkText",
    insets: options.insets ?? { top: 0, right: 0, bottom: 0, left: 0 },
    ...(options.lineSpacing ? { lineSpacing: options.lineSpacing } : {}),
  };
  return shape;
}

function addChrome(slide, section, number) {
  slide.background.fill = C.paper;
  addShape(slide, { left: 54, top: 36, width: 8, height: 28 }, { fill: C.accent });
  addText(slide, section.toUpperCase(), { left: 78, top: 38, width: 390, height: 24 }, {
    fontSize: 12,
    bold: true,
    color: C.muted,
  });
  addText(slide, String(number).padStart(2, "0"), { left: 1160, top: 38, width: 64, height: 24 }, {
    fontSize: 12,
    bold: true,
    color: C.muted,
    alignment: "right",
  });
}

function addPill(slide, label, left, top, width, options = {}) {
  const fill = options.fill ?? C.surface;
  const color = options.color ?? C.ink;
  addShape(slide, { left, top, width, height: 42 }, {
    geometry: "roundRect",
    fill,
    line: { style: "solid", fill: options.line ?? C.rule, width: 1 },
    borderRadius: "rounded-full",
  });
  addText(slide, label, { left: left + 12, top: top + 9, width: width - 24, height: 24 }, {
    fontSize: 14,
    bold: true,
    color,
    alignment: "center",
  });
}

async function addImageOrPlaceholder(slide, target, alt, position, options = {}) {
  try {
    const blob = await readBytes(target);
    addShape(slide, {
      left: position.left - 5,
      top: position.top - 5,
      width: position.width + 10,
      height: position.height + 10,
    }, {
      geometry: "roundRect",
      fill: C.ink,
      line: { style: "solid", fill: C.ink, width: 1 },
      borderRadius: options.frameRadius ?? "rounded-2xl",
      shadow: "shadow-sm",
    });
    slide.images.add({
      blob,
      contentType: "image/png",
      alt,
      fit: options.fit ?? "cover",
      position,
      geometry: "roundRect",
      borderRadius: options.imageRadius ?? "rounded-xl",
      ...(options.crop ? { crop: options.crop } : {}),
    });
    return true;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    addShape(slide, position, {
      geometry: "roundRect",
      fill: C.soft,
      line: { style: "solid", fill: C.rule, width: 1 },
      borderRadius: "rounded-2xl",
    });
    addText(slide, `E2E画面\n${path.basename(target)}`, {
      left: position.left + 20,
      top: position.top + position.height / 2 - 34,
      width: position.width - 40,
      height: 68,
    }, {
      fontSize: 16,
      bold: true,
      color: C.muted,
      alignment: "center",
      verticalAlignment: "middle",
    });
    return false;
  }
}

const presentation = Presentation.create({ slideSize: { width: 1280, height: 720 } });

// 1. Title
{
  const slide = presentation.slides.add();
  slide.background.fill = C.paper;
  addShape(slide, { left: 0, top: 0, width: 22, height: 720 }, { fill: C.accent });
  addText(slide, "MOBILE APPLICATION DEVELOPMENT", { left: 82, top: 66, width: 470, height: 28 }, {
    fontSize: 13,
    bold: true,
    color: C.accent,
  });
  addText(slide, "Capture\nMobile", { left: 78, top: 160, width: 620, height: 230 }, {
    fontSize: 76,
    bold: true,
    lineSpacing: 0.9,
  });
  addText(slide, "思いつきとURLを、\n忘れる前に個人Vaultへ。", { left: 82, top: 438, width: 620, height: 112 }, {
    fontSize: 28,
    bold: true,
    color: C.muted,
  });
  addShape(slide, { left: 830, top: 94, width: 288, height: 532 }, {
    geometry: "roundRect",
    fill: C.ink,
    line: { style: "solid", fill: C.ink, width: 1 },
    borderRadius: "rounded-3xl",
    shadow: "shadow-sm",
  });
  addShape(slide, { left: 848, top: 122, width: 252, height: 474 }, {
    geometry: "roundRect",
    fill: C.surface,
    line: { style: "solid", fill: C.rule, width: 1 },
    borderRadius: "rounded-2xl",
  });
  addText(slide, "メモ", { left: 882, top: 166, width: 184, height: 32 }, {
    fontSize: 18,
    bold: true,
    color: C.muted,
  });
  addText(slide, "移動中に思いついた\nデモの改善案", { left: 882, top: 216, width: 184, height: 92 }, {
    fontSize: 22,
    bold: true,
  });
  addPill(slide, "自動 → journal", 878, 342, 194, { fill: C.accentSoft, color: C.accent, line: C.accent });
  addShape(slide, { left: 878, top: 430, width: 194, height: 66 }, {
    geometry: "roundRect",
    fill: C.accent,
    line: { style: "solid", fill: C.accent, width: 1 },
    borderRadius: "rounded-xl",
  });
  addText(slide, "Vaultへ保存", { left: 894, top: 449, width: 162, height: 28 }, {
    fontSize: 18,
    bold: true,
    color: C.surface,
    alignment: "center",
  });
  addText(slide, "Kotlin / Jetpack Compose / Cloudflare Worker", { left: 82, top: 642, width: 620, height: 28 }, {
    fontSize: 14,
    color: C.muted,
  });
}

// 2. Motivation
{
  const slide = presentation.slides.add();
  addChrome(slide, "Motivation", 2);
  addText(slide, "入口が端末ごとに分かれると、\n残す前に忘れてしまう。", { left: 78, top: 104, width: 560, height: 130 }, {
    fontSize: 38,
    bold: true,
  });
  addText(slide, "2026年6月15日の設計相談", { left: 82, top: 260, width: 400, height: 26 }, {
    fontSize: 14,
    bold: true,
    color: C.accent,
  });
  addText(slide, "AndroidとArch LinuxのPCから同じ入口へ送り、\nprivate GitHubを介して複数PCへ同期したかった。", { left: 82, top: 302, width: 540, height: 100 }, {
    fontSize: 23,
    color: C.muted,
  });
  const flowX = 710;
  const cards = [
    ["Android / PC", "思いつき・URL", C.surface, C.ink],
    ["capture.sota411.me", "本人だけの入口", C.ink, C.surface],
    ["03_journal", "URLなし", C.surface, C.ink],
    ["04_knowledge", "URLあり", C.accentSoft, C.accent],
  ];
  cards.forEach(([title, detail, fill, color], index) => {
    const left = index < 2 ? flowX : flowX + (index - 2) * 240;
    const top = index < 2 ? 126 + index * 162 : 472;
    const width = index < 2 ? 470 : 220;
    addShape(slide, { left, top, width, height: 112 }, {
      geometry: "roundRect",
      fill,
      line: { style: "solid", fill: index === 1 ? C.ink : C.rule, width: 1 },
      borderRadius: "rounded-2xl",
    });
    addText(slide, title, { left: left + 22, top: top + 22, width: width - 44, height: 34 }, {
      fontSize: 22,
      bold: true,
      color,
      alignment: "center",
    });
    addText(slide, detail, { left: left + 22, top: top + 64, width: width - 44, height: 24 }, {
      fontSize: 14,
      color: index === 1 ? C.soft : C.muted,
      alignment: "center",
    });
  });
  addText(slide, "↓", { left: 895, top: 244, width: 100, height: 42 }, { fontSize: 30, bold: true, color: C.accent, alignment: "center" });
  addText(slide, "↙　　　　　　　↘", { left: 790, top: 414, width: 310, height: 46 }, { fontSize: 27, bold: true, color: C.accent, alignment: "center" });
}

// 3. Architecture
{
  const slide = presentation.slides.add();
  addChrome(slide, "Architecture", 3);
  addText(slide, "秘密情報を端末へ移さず、既存の安全な保存経路へつないだ", { left: 78, top: 84, width: 1120, height: 58 }, {
    fontSize: 30,
    bold: true,
  });
  const bytes = await readBytes(architecturePath);
  slide.images.add({
    blob: bytes,
    contentType: "image/png",
    alt: "Capture Mobileの安全な保存経路",
    fit: "contain",
    position: { left: 100, top: 154, width: 1080, height: 540 },
  });
}

// 4. Native entry
{
  const slide = presentation.slides.add();
  addChrome(slide, "Native entry", 4);
  addText(slide, "Androidらしい入口を、2つ追加した", { left: 78, top: 82, width: 930, height: 58 }, {
    fontSize: 36,
    bold: true,
  });
  await addImageOrPlaceholder(
    slide,
    path.join(evidenceDir, "capture-form.png"),
    "Composeで作ったCapture入力画面",
    { left: 172, top: 170, width: 240, height: 450 },
    { fit: "cover" },
  );
  await addImageOrPlaceholder(
    slide,
    path.join(evidenceDir, "shared-url.png"),
    "共有IntentからURLを取り込んだ画面",
    { left: 744, top: 170, width: 240, height: 450 },
    { fit: "cover" },
  );
  addText(slide, "Compose入力", { left: 92, top: 238, width: 150, height: 34 }, { fontSize: 20, bold: true, color: C.accent });
  addText(slide, "本文を主役にし、\n詳細は折りたたむ", { left: 92, top: 290, width: 150, height: 82 }, { fontSize: 17, color: C.muted });
  addText(slide, "共有Intent", { left: 1010, top: 238, width: 170, height: 34 }, { fontSize: 20, bold: true, color: C.accent });
  addText(slide, "URLを受け取り、\nknowledgeへ自動判定", { left: 1010, top: 290, width: 180, height: 82 }, { fontSize: 17, color: C.muted });
}

// 5. Five destinations
{
  const slide = presentation.slides.add();
  addChrome(slide, "Five destinations", 5);
  addText(slide, "CaptureはCompose、4画面は既存Web資産を再利用", { left: 78, top: 82, width: 1020, height: 58 }, {
    fontSize: 34,
    bold: true,
  });
  const screens = [
    ["Capture", "capture-form.png", "Native"],
    ["質問", "questions.png", "WebView"],
    ["Memo", "memo.png", "WebView"],
    ["回答", "answers.png", "WebView"],
    ["学習", "study.png", "WebView"],
  ];
  for (const [index, [label, file, kind]] of screens.entries()) {
    const left = 76 + index * 232;
    await addImageOrPlaceholder(slide, path.join(evidenceDir, file), `${label}画面`, {
      left,
      top: 174,
      width: 188,
      height: 382,
    });
    addText(slide, label, { left, top: 582, width: 188, height: 30 }, {
      fontSize: 19,
      bold: true,
      alignment: "center",
    });
    addText(slide, kind, { left, top: 620, width: 188, height: 22 }, {
      fontSize: 12,
      bold: true,
      color: kind === "Native" ? C.accent : C.muted,
      alignment: "center",
    });
  }
}

// 6. Verification
{
  const slide = presentation.slides.add();
  addChrome(slide, "Verification", 6);
  addText(slide, "外から確認できる境界を、先に失敗させてから実装した", { left: 78, top: 82, width: 1120, height: 58 }, {
    fontSize: 32,
    bold: true,
  });
  const metrics = [
    ["122", "Worker境界テスト"],
    ["22", "Android単体テスト"],
    ["5", "API 36 計装テスト"],
  ];
  metrics.forEach(([value, label], index) => {
    const left = 78 + index * 376;
    addShape(slide, { left, top: 180, width: 330, height: 184 }, {
      geometry: "roundRect",
      fill: index === 0 ? C.ink : C.surface,
      line: { style: "solid", fill: index === 0 ? C.ink : C.rule, width: 1 },
      borderRadius: "rounded-2xl",
    });
    addText(slide, value, { left: left + 22, top: 208, width: 286, height: 80 }, {
      fontSize: 62,
      bold: true,
      color: index === 0 ? C.surface : C.accent,
      alignment: "center",
    });
    addText(slide, label, { left: left + 20, top: 306, width: 290, height: 32 }, {
      fontSize: 16,
      bold: true,
      color: index === 0 ? C.soft : C.muted,
      alignment: "center",
    });
  });
  addShape(slide, { left: 78, top: 416, width: 1082, height: 178 }, {
    geometry: "roundRect",
    fill: C.accentSoft,
    line: { style: "solid", fill: C.accent, width: 1 },
    borderRadius: "rounded-2xl",
  });
  addText(slide, "守った境界", { left: 110, top: 448, width: 180, height: 32 }, {
    fontSize: 18,
    bold: true,
    color: C.accent,
  });
  addText(slide, "GitHub tokenはAPKに置かない", { left: 110, top: 500, width: 304, height: 44 }, { fontSize: 22, bold: true });
  addText(slide, "Access CookieとnonceはWeb側に閉じる", { left: 466, top: 500, width: 360, height: 44 }, { fontSize: 22, bold: true });
  addText(slide, "失敗時も下書きを消さない", { left: 872, top: 500, width: 260, height: 44 }, { fontSize: 22, bold: true });
  addText(slide, "lint 0 errors  /  debug APK installed on API 36 emulator", { left: 82, top: 632, width: 760, height: 24 }, { fontSize: 13, color: C.muted });
}

// 7. Close
{
  const slide = presentation.slides.add();
  addChrome(slide, "Conclusion", 7);
  addText(slide, "入口だけを\nネイティブ化した。", { left: 78, top: 126, width: 610, height: 168 }, {
    fontSize: 52,
    bold: true,
  });
  addText(slide, "だから、既存PWAを壊さず、\n当初ほしかった利用場面までつながった。", { left: 82, top: 330, width: 600, height: 112 }, {
    fontSize: 26,
    bold: true,
    color: C.accent,
  });
  addText(slide, "次は、実機の共有互換性と重複しないオフライン下書きを検証する。", { left: 82, top: 520, width: 610, height: 68 }, {
    fontSize: 18,
    color: C.muted,
  });
  const summary = [
    ["1", "Android共有", "別アプリからそのまま取り込む"],
    ["2", "保存規則はSSOT", "Workerとprivate GitHubを再利用"],
    ["3", "入力を守る", "成功応答まで下書きを保持"],
  ];
  summary.forEach(([number, title, detail], index) => {
    const top = 140 + index * 154;
    addShape(slide, { left: 760, top, width: 420, height: 122 }, {
      geometry: "roundRect",
      fill: index === 0 ? C.ink : C.surface,
      line: { style: "solid", fill: index === 0 ? C.ink : C.rule, width: 1 },
      borderRadius: "rounded-2xl",
    });
    addPill(slide, number, 784, top + 38, 52, {
      fill: index === 0 ? C.accent : C.accentSoft,
      color: index === 0 ? C.surface : C.accent,
      line: index === 0 ? C.accent : C.accentSoft,
    });
    addText(slide, title, { left: 862, top: top + 24, width: 286, height: 34 }, {
      fontSize: 22,
      bold: true,
      color: index === 0 ? C.surface : C.ink,
    });
    addText(slide, detail, { left: 862, top: top + 70, width: 286, height: 26 }, {
      fontSize: 14,
      color: index === 0 ? C.soft : C.muted,
    });
  });
  addText(slide, "VOICEVOX:ずんだもん", { left: 920, top: 656, width: 260, height: 20 }, {
    fontSize: 11,
    color: C.muted,
    alignment: "right",
  });
}

await fs.mkdir(outputDir, { recursive: true });
for (const [index, slide] of presentation.slides.items.entries()) {
  const stem = `slide-${String(index + 1).padStart(2, "0")}`;
  await writeBlob(path.join(outputDir, `${stem}.png`), await presentation.export({ slide, format: "png", scale: 2 }));
  const layout = await slide.export({ format: "layout" });
  await fs.writeFile(path.join(outputDir, `${stem}.layout.json`), await layout.text());
}
await writeBlob(
  path.join(outputDir, "deck-montage.webp"),
  await presentation.export({ format: "webp", montage: true, scale: 1 }),
);
const pptx = await PresentationFile.exportPptx(presentation);
await pptx.save(path.join(outputDir, "Capture-Mobile-発表資料.pptx"));
