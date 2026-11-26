import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAREER_META, CAREER_TREE } from '../mycareer/mycareer-data.js';

const root = new URL('../', import.meta.url);
const mycareerHtml = readFileSync(new URL('mycareer/index.html', root), 'utf8');
const mycareerCss = readFileSync(new URL('mycareer/mycareer.css', root), 'utf8');
const mycareerJs = readFileSync(new URL('mycareer/mycareer.js', root), 'utf8');
const portfolioIndex = readFileSync(new URL('index.html', root), 'utf8');
const articleTemplate = readFileSync(new URL('articles/_template.html', root), 'utf8');

function flattenTree(node, list = []) {
  list.push(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      flattenTree(child, list);
    }
  }
  return list;
}

function collectNodeText(node) {
  const parts = [node.label || ''];
  if (Array.isArray(node.paragraphs)) parts.push(...node.paragraphs);
  if (node.quote) parts.push(node.quote);
  if (node.copyText) parts.push(node.copyText);
  return parts.join('\n');
}

describe('/mycareer ロジックツリーページ', () => {
  it('noindex, nofollow を設定し、外部CDN・外部JSに依存しない', () => {
    expect(mycareerHtml).toMatch(/<meta\s+name="robots"\s+content="noindex,\s*nofollow">/i);
    expect(mycareerHtml).not.toMatch(/https?:\/\/(?:cdn|unpkg|jsdelivr|fonts\.googleapis|fonts\.gstatic)/i);
    expect(mycareerCss).not.toMatch(/https?:\/\//i);
    expect(existsSync(new URL('mycareer/mycareer.css', root))).toBe(true);
    expect(existsSync(new URL('mycareer/mycareer.js', root))).toBe(true);
    expect(existsSync(new URL('mycareer/mycareer-data.js', root))).toBe(true);
    expect(mycareerHtml).toContain('<noscript>');
  });

  it('ポートフォリオのトップページや記事テンプレートからリンクしない', () => {
    expect(portfolioIndex).not.toContain('mycareer');
    expect(articleTemplate).not.toContain('mycareer');
  });

  it('7大枝・8中枝・35末端カード（総ノード51）のクリーンなロジックツリー構造を持つ', () => {
    const branches = CAREER_TREE.children || [];
    const groups = branches.flatMap((b) => (b.children || []).filter((c) => Array.isArray(c.children) && c.children.length > 0));
    const nodes = flattenTree(CAREER_TREE);
    const leaves = nodes.filter((n) => !Array.isArray(n.children) || n.children.length === 0);

    expect(branches).toHaveLength(7);
    expect(groups).toHaveLength(8);
    expect(leaves).toHaveLength(35);
    expect(nodes).toHaveLength(51);
    expect(mycareerHtml).toContain('id="btn-overview"');

    const idSet = new Set(nodes.map((n) => n.id));
    expect(idSet.size).toBe(nodes.length);

    for (const node of nodes) {
      if (Array.isArray(node.children)) {
        const minChildren = node.id === 'gap-open' ? 1 : 2;
        expect(node.children.length, `node ${node.id} must have at least ${minChildren} children`).toBeGreaterThanOrEqual(
          minChildren,
        );
      }
      expect(node.badge).toBeUndefined();
      expect(node.sublabel).toBeUndefined();
      expect(node.part).toBeUndefined();
      expect(node.accent).toBeUndefined();
      expect(node.priority).toBeUndefined();
    }
  });

  it('不要になった冒頭イントロや一文まとめを含まない', () => {
    expect(CAREER_META).toEqual({ title: 'キャリア観の整理' });
    const nodes = flattenTree(CAREER_TREE);
    const fullDataText = [JSON.stringify(CAREER_META), ...nodes.map(collectNodeText)].join('\n');

    for (const removedPhrase of ['一文で伝えるなら', '2026年11月22日', 'リクルートのインターン1on1']) {
      expect(fullDataText, `removed phrase should not appear in data: ${removedPhrase}`).not.toContain(removedPhrase);
      expect(mycareerHtml, `removed phrase should not appear in HTML: ${removedPhrase}`).not.toContain(removedPhrase);
    }

    expect(mycareerHtml).not.toContain('intro-section');
    expect(mycareerHtml).not.toContain('oneliner-card');
    expect(mycareerCss).not.toContain('intro-section');
    expect(mycareerCss).not.toContain('oneliner-card');
  });

  it('セカンダリラベルや内部編集メモ・免責表現を露出しない', () => {
    for (const bannedClass of ['node-badge', 'node-sub', 'subtitle-pill', 'detail-tags', 'map-hint', 'eyebrow']) {
      expect(mycareerHtml).not.toContain(bannedClass);
      expect(mycareerCss).not.toContain(bannedClass);
      expect(mycareerJs).not.toContain(bannedClass);
    }

    const nodes = flattenTree(CAREER_TREE);
    const fullText = [CAREER_META.title, ...nodes.map(collectNodeText)].join('\n');

    const bannedPhrases = [
      '第1部',
      '第2部',
      '§',
      '※',
      '納得させた',
      '学歴がないから',
      '原体験④',
      'ポイント①',
      'ポイント②',
      'ポイント③',
      '石原',
      '550万',
      'ホットペッパー',
      '起立性調節障害',
      '専門卒',
      'リモート',
      'SIer',
      'BASE',
      'CARTA',
      'Hopscotch',
      'qia',
      'SmartHR',
      'Sansan',
      'DeNA',
      'GMO',
      'bitA',
      'デジタルガレージ',
      'AWS',
      'IBM',
    ];

    for (const phrase of bannedPhrases) {
      expect(fullText, `banned phrase in data: ${phrase}`).not.toContain(phrase);
      expect(mycareerHtml, `banned phrase in HTML: ${phrase}`).not.toContain(phrase);
    }
  });

  it('7軸の構成・原体験・7つの問い・強み・留保の観点をすべて網羅する', () => {
    const nodes = flattenTree(CAREER_TREE);
    const fullText = [CAREER_META.title, ...nodes.map(collectNodeText)].join('\n');

    const requiredSnippets = [
      '誰かの課題を解決し、価値を届けたい',
      '原動力・やりがい',
      '強み・再現できる力',
      '仕事の流儀・スタンス',
      'キャリアの方向性',
      '環境・企業選びの軸',
      '現在地の課題と検証テーマ',
      '1on1で相談したい問い',
      'Discordでの会話を字幕と音声での両方で翻訳するBot',
      'メディア系ベンチャーの長期インターン',
      'かかる工数',
      '期待できる価値',
      '不登校',
      '最小構成',
      '技術と実装の経験をそのまま活かせる',
      '報酬',
      'LLM',
      '心理的安全性',
      'harnessやガードレール',
      '価値を提供できるユーザー数',
      '計画的偶発性',
      '自走',
      '設計意図',
      '断る判断',
      '会社の価値を上げる挑戦',
      '定量的に観測できる数値',
      '任される範囲が広がった',
      '優秀なメンバーから信頼される技術理解の水準とは？',
      'EM・PdM・事業側で、課題設定や意思決定はどう違うか？',
      '共感と客観基準で合意をつくる強みはどの役割で活きるか？',
      '課題解決志向の人に合う、開発・管理職以外の選択肢は？',
      'エンジニアから他職種へ領域を広げる人の共通点は？',
      '将来の選択肢を広げるために若手のうち積むべき経験は？',
      '「マネジメント＝価値最大化の手段」という仮説の盲点は？',
      '技術的に優秀なエンジニアをマネジメントする人には、どの水準の技術的理解が求められると思いますか？',
      'エンジニアリングマネージャー、PdM、事業側の役割では、課題設定・意思決定・組織づくりへの関与がどう違いますか？',
      '相手の感情を汲み取りつつ、客観的な判断基準でチームを前に進めることに手応えがあります。この強みはどんな役割で活きると思いますか？',
      '自分のように、実装そのものよりも顧客の課題解決と価値の実現にやりがいを感じる人には、エンジニアやマネージャー以外にどんなキャリアが考えられますか？',
      'エンジニアとして入社した後に、人事・データサイエンス・営業など異なる職種へ進む人には、どんな共通点がありますか？',
      '将来の選択肢を広く持つために、若手エンジニアのうちに優先して経験しておくべきことは何でしょうか？',
      '自分はマネジメントが価値を最大化する合理的な選択肢だと考えていますが、この考え方に見落としている点はありますか？',
    ];

    for (const snippet of requiredSnippets) {
      expect(fullText, `missing snippet in data: ${snippet}`).toContain(snippet);
      expect(mycareerHtml, `missing snippet in noscript HTML: ${snippet}`).toContain(snippet);
    }

    for (const qid of ['q-1', 'q-2', 'q-3', 'q-4', 'q-5', 'q-6', 'q-7']) {
      const qNode = nodes.find((n) => n.id === qid);
      expect(qNode).toBeDefined();
      expect(qNode.copyText).toBeTruthy();
    }
  });

  it('SHIG に沿った Undo・検索移動UIと、否定左・肯定右の確認ボタン順序を持つ', () => {
    expect(mycareerHtml).toContain('id="undo-banner"');
    expect(mycareerHtml).toContain('id="btn-undo"');
    expect(mycareerHtml).toContain('id="search-prev"');
    expect(mycareerHtml).toContain('id="search-next"');
    expect(mycareerHtml).toMatch(
      /id="btn-delete-cancel"[^>]*>キャンセル<\/button>\s*<button[^>]*id="btn-delete-execute"[^>]*>削除する<\/button>/,
    );
    expect(mycareerHtml).toMatch(
      /id="btn-reset-cancel"[^>]*>キャンセル<\/button>\s*<button[^>]*id="btn-reset-execute"[^>]*>初期データに戻す<\/button>/,
    );
  });

  it('初期 HTML とローカル限定編集ガードで公開先を閲覧専用に保つ', () => {
    expect(mycareerHtml).toMatch(/<button[^>]*id="btn-data-modal"[^>]*\shidden(?=[\s>])/);
    expect(mycareerHtml).toContain('aria-label="表示と検索の操作"');
    expect(mycareerJs).toContain('EDITABLE_HOSTNAMES');
    expect(mycareerJs).toContain("'localhost'");
    expect(mycareerJs).toContain("'127.0.0.1'");
    expect(mycareerJs).toContain("params.get('readonly') !== '1'");
    expect(mycareerJs).not.toMatch(/searchParams\.get\(['"]edit['"]\)/);
  });

  it('カードや引用にアクセント色の border-left 装飾を使わない', () => {
    expect(mycareerCss).not.toMatch(/border-left[^;]*var\(--accent\)/);
    expect(mycareerCss).not.toContain('border-left-color');
  });
});
