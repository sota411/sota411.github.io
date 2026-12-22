#!/usr/bin/env python3
"""
publish.py — Markdown記事をHTMLに変換し、index.htmlの記事一覧を更新するCLIスクリプト。

使い方:
    python3 publish.py

処理:
    1. articles/*.md（README.md除外）を読み込み
    2. フロントマター（YAML）をパース
    3. Markdown本文をHTMLに変換
    4. articles/_template.html をベースに記事詳細HTMLを生成
    5. index.html 内の <!-- ARTICLES_START --> 〜 <!-- ARTICLES_END --> を更新
    6. 共通CSSと冒頭のSVG画像をトップページへ埋め込み
    7. トップページと記事の正規URLをsitemap.xmlに出力
"""

import base64
import hashlib
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from html import escape
from urllib.parse import quote, urlsplit

SITE_URL = "https://sota411.me/"
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ARTICLES_DIR = os.path.join(SCRIPT_DIR, "articles")
TEMPLATE_PATH = os.path.join(ARTICLES_DIR, "_template.html")
INDEX_PATH = os.path.join(SCRIPT_DIR, "index.html")

ARTICLES_START = "<!-- ARTICLES_START -->"
ARTICLES_END = "<!-- ARTICLES_END -->"
STANDALONE_URL_RE = re.compile(r"https?://[^\s<>\"]+\Z")


def escape_html(text: str, *, quote: bool = True) -> str:
    """HTML用にエスケープする。"""
    return escape(text, quote=quote)


def is_standalone_url(text: str) -> bool:
    """単独行のHTTP(S) URLかどうかを判定する。"""
    if not STANDALONE_URL_RE.fullmatch(text):
        return False
    parsed = urlsplit(text)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def link_card_html(url: str) -> str:
    """単独行URLを記事本文用のリンクカードHTMLに変換する。"""
    parsed = urlsplit(url)
    safe_url = escape_html(url)
    safe_domain = escape_html(parsed.netloc, quote=False)
    return (
        '<p class="article-link-card-wrap">'
        f'<a class="article-link-card" href="{safe_url}">'
        '<span class="article-link-card__text">'
        f'<span class="article-link-card__domain">{safe_domain}</span>'
        f'<span class="article-link-card__url">{safe_url}</span>'
        "</span>"
        '<span class="article-link-card__action" aria-hidden="true">↗</span>'
        "</a>"
        "</p>"
    )


def parse_frontmatter(text: str) -> tuple[dict[str, str], str]:
    """フロントマター（---で囲まれたYAML部分）をパースし、メタデータと本文を返す。"""
    match = re.match(r"\A---\s*\n(.*?)\n---\s*\n(.*)\Z", text, re.DOTALL)
    if not match:
        raise ValueError("フロントマターが見つかりません。---で囲まれたYAMLブロックが必要です。")

    yaml_block = match.group(1)
    body = match.group(2)

    meta: dict[str, str] = {}
    for line in yaml_block.strip().split("\n"):
        colon_idx = line.find(":")
        if colon_idx == -1:
            raise ValueError(f"フロントマターの行が不正です: {line!r}")
        key = line[:colon_idx].strip()
        value = line[colon_idx + 1 :].strip()
        meta[key] = value

    for required in ("title", "date", "description"):
        if required not in meta:
            raise ValueError(f"フロントマターに '{required}' が必要です。")

    return meta, body


def md_to_html(md: str) -> tuple[str, str, str]:
    """簡易的なMarkdown→HTML変換。"""
    lines = md.split("\n")
    html_lines: list[str] = []
    toc_items: list[tuple[str, str]] = []
    in_code_block = False
    code_lines: list[str] = []
    in_list: str | None = None  # "ul" or "ol"
    in_blockquote = False
    blockquote_lines: list[str] = []
    paragraph_lines: list[str] = []
    section_index = 0

    def flush_code_block() -> None:
        nonlocal in_code_block
        html_lines[-1] = f"{html_lines[-1]}{''.join(code_lines)}</code></pre></div>"
        code_lines.clear()
        in_code_block = False

    def flush_paragraph() -> None:
        if paragraph_lines:
            text = " ".join(paragraph_lines)
            html_lines.append(f"<p>{inline_format(text)}</p>")
            paragraph_lines.clear()

    def flush_list() -> None:
        nonlocal in_list
        if in_list:
            html_lines.append(f"</{in_list}>")
            in_list = None

    def flush_blockquote() -> None:
        nonlocal in_blockquote
        if in_blockquote:
            text = " ".join(blockquote_lines)
            html_lines.append(f"<blockquote><p>{inline_format(text)}</p></blockquote>")
            blockquote_lines.clear()
            in_blockquote = False

    def inline_format(text: str) -> str:
        # 画像: ![alt](url)
        text = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", r'<img src="\2" alt="\1">', text)
        # リンク: [text](url)
        text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
        # 太字: **text**
        text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
        # 斜体: *text*
        text = re.sub(r"\*(.+?)\*", r"<em>\1</em>", text)
        # インラインコード: `code`（中身はHTMLエスケープする）
        def _escape_inline_code(m: re.Match[str]) -> str:
            content = escape_html(m.group(1), quote=False)
            return f"<code>{content}</code>"
        text = re.sub(r"`([^`]+)`", _escape_inline_code, text)
        return text

    def toc_label(text: str) -> str:
        text = re.sub(r"!\[([^\]]*)\]\([^)]+\)", r"\1", text)
        text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
        text = re.sub(r"`([^`]+)`", r"\1", text)
        text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
        text = re.sub(r"\*(.+?)\*", r"\1", text)
        return escape_html(text, quote=False)

    for line in lines:
        # コードブロック
        if line.startswith("```"):
            if in_code_block:
                flush_code_block()
            else:
                flush_paragraph()
                flush_list()
                flush_blockquote()
                info = line[3:].strip()
                lang = info.split(maxsplit=1)[0] if info else ""
                lang_attr = f' class="language-{escape_html(lang)}"' if lang else ""
                label = f'<span class="code-block__label">{escape_html(info)}</span>' if info else ""
                html_lines.append(
                    '<div class="code-block"><div class="code-block__toolbar">'
                    f'{label}<button class="code-copy" type="button" aria-live="polite" '
                    'title="コードをクリップボードにコピー" hidden>コピー</button></div>'
                    f'<pre><code{lang_attr}>'
                )
                in_code_block = True
            continue

        if in_code_block:
            # HTMLエスケープ
            escaped = escape_html(line, quote=False)
            code_lines.append(f"{escaped}\n")
            continue

        stripped = line.strip()

        # 1行で完結するHTMLブロックは、段落で囲まずに保持する。
        if re.match(r"^<(div|figure|iframe|table)\b[^>]*>.*</\1>$", stripped):
            flush_paragraph()
            flush_list()
            flush_blockquote()
            html_lines.append(stripped)
            continue

        # 空行
        if not stripped:
            flush_paragraph()
            flush_blockquote()
            continue

        # 水平線
        if re.match(r"^(-{3,}|\*{3,}|_{3,})$", stripped):
            flush_paragraph()
            flush_list()
            flush_blockquote()
            html_lines.append("<hr>")
            continue

        # 単独行URL
        if is_standalone_url(stripped):
            flush_paragraph()
            flush_list()
            flush_blockquote()
            html_lines.append(link_card_html(stripped))
            continue

        # 見出し
        heading_match = re.match(r"^(#{2,6})\s+(.+)$", stripped)
        if heading_match:
            flush_paragraph()
            flush_list()
            flush_blockquote()
            level = len(heading_match.group(1))
            text = inline_format(heading_match.group(2))
            if level == 2:
                section_index += 1
                section_id = f"section-{section_index}"
                toc_items.append((section_id, toc_label(heading_match.group(2))))
                html_lines.append(f'<h{level} id="{section_id}">{text}</h{level}>')
            else:
                html_lines.append(f"<h{level}>{text}</h{level}>")
            continue

        # 引用
        if stripped.startswith("> "):
            flush_paragraph()
            flush_list()
            if not in_blockquote:
                in_blockquote = True
            blockquote_lines.append(stripped[2:])
            continue

        # 順序なしリスト
        ul_match = re.match(r"^[-*+]\s+(.+)$", stripped)
        if ul_match:
            flush_paragraph()
            flush_blockquote()
            if in_list != "ul":
                flush_list()
                in_list = "ul"
                html_lines.append("<ul>")
            html_lines.append(f"<li>{inline_format(ul_match.group(1))}</li>")
            continue

        # 順序ありリスト
        ol_match = re.match(r"^\d+\.\s+(.+)$", stripped)
        if ol_match:
            flush_paragraph()
            flush_blockquote()
            if in_list != "ol":
                flush_list()
                in_list = "ol"
                html_lines.append("<ol>")
            html_lines.append(f"<li>{inline_format(ol_match.group(1))}</li>")
            continue

        # リスト以外に遭遇したらリストを閉じる
        flush_list()
        flush_blockquote()

        # 段落
        paragraph_lines.append(stripped)

    # 残り物をフラッシュ
    flush_paragraph()
    flush_list()
    flush_blockquote()

    if in_code_block:
        flush_code_block()

    toc_html = ""
    toc_class = "article-page__layout--single"
    if toc_items:
        toc_class = ""
        toc_links = "\n".join(
            f'          <li><a href="#{section_id}">{label}</a></li>'
            for section_id, label in toc_items
        )
        toc_html = (
            '      <nav class="article-page__toc" aria-label="記事内セクション">\n'
            '        <p class="article-page__toc-title">Sections</p>\n'
            '        <ol class="article-page__toc-list">\n'
            f"{toc_links}\n"
            "        </ol>\n"
            "      </nav>"
        )

    return "\n".join(html_lines), toc_html, toc_class


def slug_from_filename(filename: str) -> str:
    """ファイル名からスラッグを生成。"""
    return os.path.splitext(filename)[0]


def build_article_card(meta: dict[str, str], path: str) -> str:
    """index.html用の記事カードHTMLを生成。"""
    return (
        f'                    <a href="{path}" class="article-card article-text-reveal" data-no-swup>\n'
        f'                      <span class="article-card__date">{meta["date"]}</span>\n'
        f'                      <div class="article-card__body">\n'
        f'                        <h3 class="article-card__title">{meta["title"]}</h3>\n'
        f'                        <p class="article-card__desc">{meta["description"]}</p>\n'
        f"                      </div>\n"
        f'                      <span class="article-card__arrow">→</span>\n'
        f"                    </a>"
    )


def inline_top_assets(index_content: str) -> str:
    with open(os.path.join(SCRIPT_DIR, "assets/weave/site.css"), encoding="utf-8") as f:
        styles = f.read()
    content, count = re.subn(
        r'<style id="site-styles">[\s\S]*?</style>',
        lambda _: '<style id="site-styles">\n' + styles + "</style>",
        index_content,
    )
    if count != 1:
        raise ValueError('index.html の <style id="site-styles"> は1つ必要です。')
    with open(os.path.join(SCRIPT_DIR, "img/discord-translate.svg"), "rb") as f:
        image = "data:image/svg+xml;base64," + base64.b64encode(f.read()).decode("ascii")
    content, count = re.subn(
        r'(<img data-hero-preview src=")[^"]+(")',
        lambda match: match[1] + image + match[2],
        content,
    )
    if count != 1:
        raise ValueError("index.html の data-hero-preview は1つ必要です。")
    icons = list(dict.fromkeys(re.findall(r'data-tech-src="([^"]+)"', content)))
    if not icons:
        raise ValueError("index.html に data-tech-src が必要です。")
    sprite = ['<svg xmlns="http://www.w3.org/2000/svg" width="336" height="336" viewBox="0 0 336 336">']
    for index, path in enumerate(icons):
        match = re.fullmatch(r"img/tech/([a-z0-9-]+)\.(svg|png|webp)", path)
        if not match:
            raise ValueError("技術ロゴのパスが不正です: " + path)
        name, extension = match.groups()
        mime = "svg+xml" if extension == "svg" else extension
        with open(os.path.join(SCRIPT_DIR, path), "rb") as f:
            data = base64.b64encode(f.read()).decode("ascii")
        y = index * 336
        sprite.append(f'<view id="{name}" viewBox="0 {y} 336 336"/>')
        sprite.append(f'<image y="{y}" width="336" height="336" href="data:image/{mime};base64,{data}"/>')
    sprite.append("</svg>\n")
    sprite = "\n".join(sprite)
    version = hashlib.sha256(sprite.encode("utf-8")).hexdigest()[:12]
    content, count = re.subn(
        r'(<img data-tech-src="img/tech/([a-z0-9-]+)\.(?:svg|png|webp)" src=")[^"]+("[^>]*>)',
        lambda match: match[1] + f"assets/weave/tech-icons.svg?v={version}#{match[2]}" + match[3],
        content,
    )
    if count != len(re.findall(r'data-tech-src="', content)):
        raise ValueError("すべての data-tech-src に対応する img と src が必要です。")
    with open(os.path.join(SCRIPT_DIR, "assets/weave/tech-icons.svg"), "w", encoding="utf-8") as f:
        f.write(sprite)
    return content


def main() -> None:
    # テンプレート読み込み
    with open(TEMPLATE_PATH, encoding="utf-8") as f:
        template = f.read()

    # 記事ファイル一覧
    md_files = [
        fname
        for fname in os.listdir(ARTICLES_DIR)
        if fname.endswith(".md") and fname != "README.md"
    ]

    if not md_files:
        print("記事ファイルが見つかりません。articles/ にMarkdownファイルを配置してください。")
        sys.exit(1)

    articles: list[tuple[dict[str, str], str]] = []  # (HTML用メタデータ, 相対URL)

    for fname in md_files:
        filepath = os.path.join(ARTICLES_DIR, fname)
        with open(filepath, encoding="utf-8") as f:
            content = f.read()

        meta, body = parse_frontmatter(content)
        html_body, toc_html, toc_class = md_to_html(body)
        slug = slug_from_filename(fname)

        path = f"articles/{quote(slug)}.html"
        url = SITE_URL + path
        article = {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "url": url,
            "headline": meta["title"],
            "description": meta["description"],
            "datePublished": meta["date"],
            "author": {
                "@type": "Person",
                "@id": SITE_URL + "#about",
                "name": "Sota Haraguchi",
                "alternateName": "Sota411",
                "url": SITE_URL,
            },
        }
        # HTMLパーサーが記事名などに含まれる </script> でJSONを切らないようにする。
        article_json = json.dumps(article, ensure_ascii=False).replace("<", "\\u003c")
        escaped = {key: escape_html(value) for key, value in meta.items()}
        fields = {
            "TITLE": escaped["title"],
            "DATE": escaped["date"],
            "DESCRIPTION": escaped["description"],
            "URL": url,
            "ARTICLE_JSON": article_json,
            "CONTENT": html_body,
            "TOC": toc_html,
            "TOC_CLASS": toc_class,
        }
        article_html = re.sub(r"\{\{([A-Z_]+)\}\}", lambda m: fields[m[1]], template)

        output_path = os.path.join(ARTICLES_DIR, f"{slug}.html")
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(article_html)

        print(f"  ✓ {fname} → articles/{slug}.html")
        articles.append((escaped, path))

    # 日付降順でソート
    articles.sort(key=lambda x: x[0]["date"], reverse=True)

    # index.html の記事一覧を更新
    with open(INDEX_PATH, encoding="utf-8") as f:
        index_content = f.read()

    start_idx = index_content.find(ARTICLES_START)
    end_idx = index_content.find(ARTICLES_END)

    if start_idx == -1 or end_idx == -1:
        raise ValueError(
            f"index.html に {ARTICLES_START} と {ARTICLES_END} マーカーが見つかりません。"
        )

    cards = "\n".join(build_article_card(meta, path) for meta, path in articles)

    new_content = (
        index_content[: start_idx + len(ARTICLES_START)]
        + "\n"
        + cards
        + "\n                    "
        + index_content[end_idx:]
    )

    new_content = inline_top_assets(new_content)
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        f.write(new_content)

    print(f"\n  ✓ index.html の記事一覧を更新しました（{len(articles)}件）")
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in ["", *sorted(path for _, path in articles)]:
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = SITE_URL + path
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(
        os.path.join(SCRIPT_DIR, "sitemap.xml"), encoding="utf-8", xml_declaration=True
    )
    print(f"  ✓ sitemap.xml を更新しました（{len(sitemap)}件）")
    print("\n完了！")


if __name__ == "__main__":
    main()
