# 記事（Articles）機能

Markdownで記事を書き、CLIスクリプトでHTMLに変換してサイトに公開する仕組みです。

## 記事の書き方

### 1. Markdownファイルを作成

`articles/` フォルダに `.md` ファイルを作成します。

```markdown
---
title: 記事のタイトル
date: 2026-03-02
description: 記事の概要説明（一覧に表示されます）
---

## 見出し

本文をMarkdownで記述します。
```

### 2. フロントマター（必須）

ファイル冒頭に `---` で囲んだYAMLブロックが必要です。

| フィールド | 必須 | 説明 |
|---|---|---|
| `title` | ✓ | 記事のタイトル |
| `date` | ✓ | 公開日（YYYY-MM-DD形式） |
| `description` | ✓ | 概要説明（一覧カードに表示） |

### 3. 対応するMarkdown記法

- 見出し（`##` 〜 `######`）
- 段落
- 順序なしリスト（`-`, `*`, `+`）
- 順序ありリスト（`1.`, `2.`）
- コードブロック（` ``` `）
- インラインコード（`` ` ``）
- 強調（`**太字**`, `*斜体*`）
- リンク（`[テキスト](URL)`）
- 単独行のURL（リンクカードとして表示）
- 画像（`![alt](URL)`）
- 引用（`> テキスト`）
- 水平線（`---`）

### 4. HTML図解の埋め込み

図解は `articles/diagrams/` に単独で開けるHTMLとして置けます。記事では、タイトル付きの `iframe` を1行で記述します。表示幅に合わせて縮小できるようにし、図だけを開くリンクも添えてください。

```html
<iframe src="diagrams/piko-grok-navigation.html" title="Grokの履歴更新に追加した表示判定" loading="lazy" style="display:block;width:100%;max-width:384px;height:auto;aspect-ratio:10/19;margin:24px auto;border:0;"></iframe>
```

上記の縦横比はこの図専用です。新しい図では、その図の寸法に合わせます。

## ビルド

```bash
python3 publish.py
```

これにより以下が実行されます：

1. `articles/*.md` を読み込み（`README.md` は除外）
2. 各記事のHTMLファイルを `articles/{slug}.html` に生成
3. `index.html` の記事一覧セクションを日付降順で更新

## 公開済みの記事を改稿する場合

Markdownの原稿を編集し、`python3 publish.py` でHTMLと記事一覧を再生成します。原稿と生成物を同じPRに含め、本文、目次、一覧のタイトル・概要を確認してください。

文章の改稿ではファイル名と公開日を維持します。コード、計測値、参照リンク、検証した範囲を原稿と照合し、過去の調査結果と現在の動作確認を区別します。

## ファイル構成

```
articles/
├── README.md          # このドキュメント
├── _template.html     # 記事詳細ページのHTMLテンプレート
├── sample.md          # サンプル記事（Markdown）
└── sample.html        # 生成された記事ページ
```

## 注意事項

- Python 3.10以上が必要です（型ヒントの `|` 構文を使用）
- 外部パッケージのインストールは不要です（標準ライブラリのみ使用）
- `_template.html` を編集するとすべての記事ページのデザインが変わります
- 記事を削除する場合は `.md` ファイルと `.html` ファイルの両方を削除してから `publish.py` を再実行してください
