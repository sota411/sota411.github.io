import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const [outputDirArg] = process.argv.slice(2);
if (!outputDirArg) {
  throw new Error("Usage: node build_requirements_sheet.mjs <output-dir>");
}

const outputDir = path.resolve(outputDirArg);
const outputPath = path.join(outputDir, "Capture-Mobile-機能要求一覧.xlsx");
const previewPath = path.join(outputDir, "Capture-Mobile-機能要求一覧.png");

const MOSCOW_VALUES = [
  "Must（必須）",
  "Should（重要）",
  "Could（任意）",
  "Won't（今回は対象外）",
];

const requirements = [
  ["FR-01", "メモ本文を入力し、個人Vaultへ保存できる", "Must（必須）"],
  ["FR-02", "任意のタイトルとURLを入力できる", "Should（重要）"],
  ["FR-03", "URLの有無からjournalまたはknowledgeを自動判定できる", "Must（必須）"],
  ["FR-04", "保存先をjournalまたはknowledgeへ手動指定できる", "Should（重要）"],
  ["FR-05", "Androidの共有メニューから文章とURLを受け取れる", "Must（必須）"],
  ["FR-06", "共有内容から最初のHTTP(S) URLを取り出せる", "Must（必須）"],
  ["FR-07", "入力済みの下書きを共有内容で置換する前に確認できる", "Must（必須）"],
  ["FR-08", "Cloudflare Accessで本人だけがログインできる", "Must（必須）"],
  ["FR-09", "既存Workerを介してprivate GitHub repositoryへ保存できる", "Must（必須）"],
  ["FR-10", "保存中、成功、失敗、再認証の状態を表示できる", "Must（必須）"],
  ["FR-11", "通信や認証に失敗しても入力した下書きを保持できる", "Must（必須）"],
  ["FR-12", "保存結果が不明な再起動後に自動再送せず確認を促せる", "Should（重要）"],
  ["FR-13", "Capture、質問、Memo、回答、学習の5画面を移動できる", "Must（必須）"],
  ["FR-14", "5画面で同じAccessログイン状態を共有できる", "Must（必須）"],
  ["FR-15", "埋め込み表示ではPWA側の重複ナビゲーションを隠せる", "Should（重要）"],
  ["FR-16", "外部HTTPSリンクを端末のブラウザーで開ける", "Should（重要）"],
  ["FR-17", "bridge非対応やWebView停止時に再試行手段を表示できる", "Could（任意）"],
  ["FR-18", "通信復旧後にオフライン下書きを重複なく再送できる", "Won't（今回は対象外）"],
];

const workbook = Workbook.create();
const sheet = workbook.worksheets.add("機能要求一覧");
sheet.showGridLines = false;
sheet.mergeCells("A1:C1");
sheet.mergeCells("A2:C2");
sheet.getRange("A1").values = [["Capture Mobile　機能要求一覧"]];
sheet.getRange("A2").values = [["利用者本人がAndroidからメモやURLを個人Vaultへ安全に残すための要求"]];
sheet.getRange("A4:C22").values = [
  ["機能ID", "機能項目", "MoSCoW分析"],
  ...requirements,
];
sheet.freezePanes.freezeRows(4);

sheet.getRange("A1:C1").format = {
  fill: "#151515",
  font: { bold: true, color: "#FFFFFF", size: 18 },
  verticalAlignment: "center",
};
sheet.getRange("A2:C2").format = {
  fill: "#E4EFE7",
  font: { color: "#3F7A54", size: 10 },
  verticalAlignment: "center",
  wrapText: true,
};
sheet.getRange("A4:C4").format = {
  fill: "#3F7A54",
  font: { bold: true, color: "#FFFFFF" },
  horizontalAlignment: "center",
  verticalAlignment: "center",
  borders: { preset: "all", style: "thin", color: "#D9D9D6" },
};
sheet.getRange("A5:C22").format = {
  fill: "#FFFFFF",
  font: { color: "#151515", size: 10 },
  verticalAlignment: "center",
  wrapText: true,
  borders: { preset: "all", style: "thin", color: "#D9D9D6" },
};
sheet.getRange("A5:A22").format.horizontalAlignment = "center";
sheet.getRange("C5:C22").format.horizontalAlignment = "center";
sheet.getRange("C5:C22").dataValidation = {
  rule: { type: "list", values: MOSCOW_VALUES },
};

for (const [rowOffset, requirement] of requirements.entries()) {
  const row = rowOffset + 5;
  const category = requirement[2];
  const fill = category.startsWith("Must")
    ? "#FCE8EC"
    : category.startsWith("Should")
      ? "#FFF2D8"
      : category.startsWith("Could")
        ? "#E4EFE7"
        : "#ECECE8";
  sheet.getRange(`C${row}`).format.fill = fill;
  sheet.getRange(`C${row}`).format.font = { bold: true, color: "#151515", size: 9 };
}

sheet.getRange("A1:C1").format.rowHeightPx = 46;
sheet.getRange("A2:C2").format.rowHeightPx = 38;
sheet.getRange("A3:C3").format.rowHeightPx = 12;
sheet.getRange("A4:C4").format.rowHeightPx = 34;
sheet.getRange("A5:C22").format.rowHeightPx = 38;
sheet.getRange("A1:A22").format.columnWidthPx = 110;
sheet.getRange("B1:B22").format.columnWidthPx = 560;
sheet.getRange("C1:C22").format.columnWidthPx = 190;

const definitions = workbook.worksheets.add("MoSCoW定義");
definitions.showGridLines = false;
definitions.getRange("A1:B5").values = [
  ["区分", "この企画での意味"],
  ["Must（必須）", "初回提出で成立させる必要がある機能"],
  ["Should（重要）", "価値や信頼性を高めるため、できるだけ含める機能"],
  ["Could（任意）", "時間に余裕があれば含める機能"],
  ["Won't（今回は対象外）", "将来候補だが今回の提出範囲には含めない機能"],
];
definitions.freezePanes.freezeRows(1);
definitions.getRange("A1:B1").format = {
  fill: "#151515",
  font: { bold: true, color: "#FFFFFF" },
  borders: { preset: "all", style: "thin", color: "#D9D9D6" },
};
definitions.getRange("A2:B5").format = {
  wrapText: true,
  verticalAlignment: "center",
  borders: { preset: "all", style: "thin", color: "#D9D9D6" },
};
definitions.getRange("A1:A5").format.columnWidthPx = 210;
definitions.getRange("B1:B5").format.columnWidthPx = 510;
definitions.getRange("A1:B5").format.rowHeightPx = 42;

await fs.mkdir(outputDir, { recursive: true });
const preview = await workbook.render({
  sheetName: "機能要求一覧",
  autoCrop: "all",
  scale: 1,
  format: "png",
});
await fs.writeFile(previewPath, new Uint8Array(await preview.arrayBuffer()));
const xlsx = await SpreadsheetFile.exportXlsx(workbook);
await xlsx.save(outputPath);

const inspect = await workbook.inspect({
  kind: "table",
  range: "機能要求一覧!A4:C22",
  include: "values,formulas",
  tableMaxRows: 25,
  tableMaxCols: 3,
});
console.log(inspect.ndjson);
