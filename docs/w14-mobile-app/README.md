# w14 モバイルアプリ開発 提出物

授業資料`w14-モバイルアプリ開発.pdf`の指定に合わせ、Capture Mobileの提出物を生成するための正本を置いている。

## 成果物

| 成果物 | 出力先 |
|---|---|
| Android debug APK | `output/capture-mobile/Capture-Mobile-debug.apk` |
| 開発ドキュメント | `output/capture-mobile/Capture-Mobile-開発ドキュメント.docx` / `.pdf` |
| 発表資料 | `output/capture-mobile/Capture-Mobile-発表資料.pptx` |
| 3〜5分デモ | `output/capture-mobile/Capture-Mobile-デモ.mp4` |

`output/`はGit管理外である。提出時は上記4点の存在と内容を確認する。

## 正本

- `development-report.md`: 企画書、仕様書、開発レポート
- `demo-script.md`: 合成音声と字幕に共通で使う台本
- `diagrams/capture-mobile-architecture.html`: アーキテクチャ図の編集用HTML
- `scripts/build_development_docx.py`: DOCX生成
- `scripts/build_presentation.mjs`: PPTX生成

## 動画の音声

音声合成にはVOICEVOXのずんだもんを使用し、動画末尾と資料に`VOICEVOX:ずんだもん`と表示する。

## 確認済みの境界

- Worker境界テスト: 122件
- Android単体テスト: 22件
- Android計装テスト: API 36エミュレータで5件（UI 4件、端末永続化1件）
- Android lint: エラー0件

本番Cloudflare Accessからprivate GitHubへの保存は、ネイティブ入力とAndroid共有の2経路で確認済みである。保存パスと`source: android`は開発ドキュメントに記録している。
