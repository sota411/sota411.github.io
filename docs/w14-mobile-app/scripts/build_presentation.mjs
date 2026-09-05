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
const requirementsPreviewPath = path.join(
  repoRoot,
  "output/capture-mobile/Capture-Mobile-機能要求一覧.png",
);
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
const REQUIREMENTS_SHEET_URL = "https://docs.google.com/spreadsheets/d/1-gEkuPzLICcnNTmB3qhDyF3n_GHjZiV9amQD7M9rkhI/edit?usp=drivesdk";
const FIGMA_URL = "Figma URLを生成後に反映";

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
  addText(slide, "私が欲しかった、\nスマホからVaultへ送る入口。", { left: 82, top: 438, width: 650, height: 112 }, {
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
  addText(slide, "移動中の\n改善メモ", { left: 882, top: 216, width: 184, height: 92 }, {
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
  addText(slide, "共有メニューまたは入力画面から、メモとURLを自分のVaultへ安全に残す", { left: 82, top: 636, width: 690, height: 36 }, {
    fontSize: 15,
    bold: true,
    color: C.muted,
  });
}

// 2. Functional requirements
{
  const slide = presentation.slides.add();
  addChrome(slide, "Functional requirements", 2);
  addText(slide, "提出版の範囲を、\nMoSCoWで先に固定した", { left: 78, top: 96, width: 470, height: 112 }, {
    fontSize: 37,
    bold: true,
  });
  addText(slide, "機能ID・機能項目・MoSCoW分析を、\nGoogleスプレッドシートで一元管理", { left: 82, top: 242, width: 450, height: 76 }, {
    fontSize: 20,
    color: C.muted,
  });
  const priorities = [
    ["Must", "入力・共有・認証・保存結果", C.ink, C.surface],
    ["Should", "手動指定・下書き保護・5画面", C.accentSoft, C.accent],
    ["Could", "オフライン下書き・通知", C.surface, C.ink],
    ["Won't", "Play Store公開・全面Compose化", C.surface, C.muted],
  ];
  priorities.forEach(([title, detail, fill, color], index) => {
    const top = 350 + index * 66;
    addShape(slide, { left: 80, top, width: 470, height: 52 }, {
      geometry: "roundRect",
      fill,
      line: { style: "solid", fill: index === 0 ? C.ink : C.rule, width: 1 },
      borderRadius: "rounded-xl",
    });
    addText(slide, title, { left: 98, top: top + 13, width: 86, height: 26 }, {
      fontSize: 15,
      bold: true,
      color,
    });
    addText(slide, detail, { left: 190, top: top + 13, width: 338, height: 26 }, {
      fontSize: 14,
      color: index === 0 ? C.soft : C.muted,
    });
  });
  await addImageOrPlaceholder(
    slide,
    requirementsPreviewPath,
    "Googleスプレッドシートで作成した機能要求一覧",
    { left: 610, top: 132, width: 570, height: 468 },
    { fit: "contain" },
  );
  addText(slide, REQUIREMENTS_SHEET_URL, { left: 610, top: 626, width: 570, height: 32 }, {
    fontSize: 10,
    color: C.muted,
    alignment: "center",
  });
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
  addText(slide, "メモは、成功応答まで消さない", { left: 78, top: 82, width: 930, height: 58 }, {
    fontSize: 36,
    bold: true,
  });
  await addImageOrPlaceholder(
    slide,
    path.join(evidenceDir, "capture-form.png"),
    "Composeで作ったCapture入力画面",
    { left: 122, top: 164, width: 270, height: 486 },
    { fit: "cover" },
  );
  const nativeSteps = [
    ["01", "入力", "Memoを常時表示。TitleとURLは任意の詳細へ"],
    ["02", "判定", "URLがなければjournal。送信前に保存先を表示"],
    ["03", "保存", "成功パスとsource: androidを画面内で確認"],
    ["04", "失敗", "下書きを保持し、同じ画面から再試行"],
  ];
  nativeSteps.forEach(([number, title, detail], index) => {
    const top = 168 + index * 116;
    addShape(slide, { left: 510, top, width: 650, height: 92 }, {
      geometry: "roundRect",
      fill: index === 2 ? C.accentSoft : C.surface,
      line: { style: "solid", fill: index === 2 ? C.accent : C.rule, width: 1 },
      borderRadius: "rounded-xl",
    });
    addPill(slide, number, 532, top + 25, 60, {
      fill: index === 2 ? C.accent : C.ink,
      color: C.surface,
      line: index === 2 ? C.accent : C.ink,
    });
    addText(slide, title, { left: 620, top: top + 16, width: 126, height: 30 }, {
      fontSize: 20,
      bold: true,
      color: index === 2 ? C.accent : C.ink,
    });
    addText(slide, detail, { left: 620, top: top + 50, width: 506, height: 26 }, {
      fontSize: 15,
      color: C.muted,
    });
  });
}

// 5. Android share
{
  const slide = presentation.slides.add();
  addChrome(slide, "Android share", 5);
  addText(slide, "別アプリのURLを、共有からknowledgeへ", { left: 78, top: 82, width: 1040, height: 58 }, {
    fontSize: 34,
    bold: true,
  });
  await addImageOrPlaceholder(
    slide,
    path.join(evidenceDir, "shared-url.png"),
    "Android共有からURLを取り込んだ画面",
    { left: 120, top: 166, width: 258, height: 474 },
    { fit: "cover" },
  );
  await addImageOrPlaceholder(
    slide,
    path.join(evidenceDir, "share-replacement-confirmation.png"),
    "入力中の下書きを共有内容で置き換える前の確認画面",
    { left: 480, top: 166, width: 258, height: 474 },
    { fit: "cover" },
  );
  addText(slide, "共有内容を分解", { left: 830, top: 196, width: 330, height: 40 }, { fontSize: 24, bold: true, color: C.accent });
  addText(slide, "タイトル・本文・最初のHTTP(S) URLを入力欄へ反映", { left: 830, top: 256, width: 330, height: 82 }, { fontSize: 18, color: C.muted });
  addText(slide, "下書きを守る", { left: 830, top: 388, width: 330, height: 40 }, { fontSize: 24, bold: true, color: C.accent });
  addText(slide, "入力済みなら確認を出し、承認されるまで置き換えない", { left: 830, top: 448, width: 330, height: 82 }, { fontSize: 18, color: C.muted });
}

// 6. Five destinations
{
  const slide = presentation.slides.add();
  addChrome(slide, "Five destinations", 6);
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

// 7. Figma external design
{
  const slide = presentation.slides.add();
  addChrome(slide, "Figma external design", 7);
  addText(slide, "状態を並べ、保存前後の変化を外から確認できる設計にした", { left: 78, top: 82, width: 1120, height: 58 }, {
    fontSize: 31,
    bold: true,
  });
  const designStates = [
    ["空状態", "capture-form.png", "Memoを主役にする"],
    ["共有受信", "shared-url.png", "knowledgeを予測する"],
    ["置換確認", "share-replacement-confirmation.png", "入力の所有権を守る"],
  ];
  for (const [index, [label, file, detail]] of designStates.entries()) {
    const left = 126 + index * 372;
    await addImageOrPlaceholder(slide, path.join(evidenceDir, file), `Figma外部設計の${label}`, {
      left,
      top: 162,
      width: 222,
      height: 398,
    });
    addText(slide, label, { left, top: 586, width: 222, height: 30 }, {
      fontSize: 19,
      bold: true,
      alignment: "center",
    });
    addText(slide, detail, { left: left - 24, top: 622, width: 270, height: 24 }, {
      fontSize: 13,
      color: C.muted,
      alignment: "center",
    });
  }
  addText(slide, FIGMA_URL, { left: 160, top: 670, width: 960, height: 20 }, {
    fontSize: 10,
    color: C.muted,
    alignment: "center",
  });
}

// 8. Three-role review and verification
{
  const slide = presentation.slides.add();
  addChrome(slide, "Three-role AI review", 8);
  addText(slide, "3つの役割が、同じ外部設計を別の失敗条件から確認した", { left: 78, top: 82, width: 1120, height: 58 }, {
    fontSize: 31,
    bold: true,
  });
  const reviewers = [
    ["UI・情報設計", "入力の優先順位\nフィードバック\nエラー回復", "条件付き提出可"],
    ["Android開発", "共有Intent\n下書き・認証\nWebView状態", "提出前修正が必要"],
    ["a11y・授業評価", "48dp操作\n反証条件\n課題の証拠", "条件付き提出可"],
  ];
  reviewers.forEach(([role, focus, verdict], index) => {
    const left = 78 + index * 376;
    addShape(slide, { left, top: 176, width: 330, height: 250 }, {
      geometry: "roundRect",
      fill: index === 0 ? C.ink : C.surface,
      line: { style: "solid", fill: index === 0 ? C.ink : C.rule, width: 1 },
      borderRadius: "rounded-2xl",
    });
    addPill(slide, String(index + 1), left + 24, 200, 54, {
      fill: C.accent,
      color: C.surface,
      line: C.accent,
    });
    addText(slide, role, { left: left + 24, top: 264, width: 282, height: 36 }, {
      fontSize: 21,
      bold: true,
      color: index === 0 ? C.surface : C.ink,
    });
    addText(slide, focus, { left: left + 24, top: 316, width: 282, height: 62 }, {
      fontSize: 15,
      color: index === 0 ? C.soft : C.muted,
      lineSpacing: 1.05,
    });
    addText(slide, verdict, { left: left + 24, top: 388, width: 282, height: 24 }, {
      fontSize: 14,
      bold: true,
      color: index === 1 ? C.error : C.accent,
    });
  });
  addText(slide, "統合判断: 条件付き提出可", { left: 82, top: 482, width: 360, height: 32 }, {
    fontSize: 18,
    bold: true,
    color: C.accent,
  });
  const metrics = [
    ["122", "Worker"],
    ["22", "Android単体"],
    ["5", "API 36 計装"],
    ["0", "lint errors"],
  ];
  metrics.forEach(([value, label], index) => {
    const left = 78 + index * 280;
    addText(slide, value, { left, top: 526, width: 110, height: 62 }, {
      fontSize: 44,
      bold: true,
      color: C.accent,
      alignment: "center",
    });
    addText(slide, label, { left: left + 108, top: 546, width: 150, height: 28 }, {
      fontSize: 14,
      bold: true,
      color: C.muted,
    });
  });
  addText(slide, "共通条件: 認証復帰・TalkBack・保存中／失敗／認証切れの状態証拠を補う", { left: 82, top: 632, width: 920, height: 24 }, { fontSize: 13, color: C.muted });
}

// 9. Close
{
  const slide = presentation.slides.add();
  addChrome(slide, "Conclusion", 9);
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
