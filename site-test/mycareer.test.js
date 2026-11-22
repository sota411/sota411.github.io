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
  if (node.copyText?.text) parts.push(node.copyText.text);
  for (const sec of node.sections || []) {
    if (sec.title) parts.push(sec.title);
    if (sec.text) parts.push(sec.text);
    for (const item of sec.items || []) {
      if (typeof item === 'string') parts.push(item);
      else if (item && typeof item === 'object') parts.push(item.label || '', item.value || '');
    }
  }
  return parts.join('\n');
}

describe('/mycareer マインドマップページ', () => {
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

  it('セカンダリラベルや内部編集メモ・免責表現を露出しない', () => {
    const nodes = flattenTree(CAREER_TREE);
    for (const node of nodes) {
      expect(node.badge).toBeUndefined();
      expect(node.sublabel).toBeUndefined();
      expect(node.part).toBeUndefined();
      expect(node.accent).toBeUndefined();
      expect(node.priority).toBeUndefined();
    }

    for (const bannedClass of ['node-badge', 'node-sub', 'subtitle-pill', 'detail-tags', 'map-hint', 'eyebrow']) {
      expect(mycareerHtml).not.toContain(bannedClass);
      expect(mycareerCss).not.toContain(bannedClass);
      expect(mycareerJs).not.toContain(bannedClass);
    }

    const fullText = [
      CAREER_META.title,
      CAREER_META.createdAt,
      CAREER_META.purpose,
      CAREER_META.oneLiner,
      ...nodes.map(collectNodeText),
    ].join('\n');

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
    ];

    for (const phrase of bannedPhrases) {
      expect(fullText, `banned phrase in data: ${phrase}`).not.toContain(phrase);
      expect(mycareerHtml, `banned phrase in HTML: ${phrase}`).not.toContain(phrase);
    }
  });

  it('全ノードIDが一意で、relatedIds の参照先がすべて実在する', () => {
    const nodes = flattenTree(CAREER_TREE);
    const idSet = new Set(nodes.map((n) => n.id));
    expect(idSet.size).toBe(nodes.length);

    for (const branch of CAREER_TREE.children || []) {
      expect(['left', 'right']).toContain(branch.side);
    }

    for (const node of nodes) {
      for (const relId of node.relatedIds || []) {
        expect(idSet.has(relId), `broken relatedId: ${node.id} -> ${relId}`).toBe(true);
      }
    }
  });

  it('4つの原体験・7つの質問・結論・強み・留保・1on1進行の観点をすべて網羅する', () => {
    const nodes = flattenTree(CAREER_TREE);
    const fullText = [
      CAREER_META.title,
      CAREER_META.createdAt,
      CAREER_META.purpose,
      CAREER_META.oneLiner,
      ...nodes.map(collectNodeText),
    ].join('\n');

    const requiredSnippets = [
      '2026年11月22日',
      'リクルートのインターン1on1',
      '誰かの課題を解決することを軸に',
      '韓国の友人とのDiscord翻訳Bot',
      'メディア系ベンチャーでの長期インターン',
      'チーム開発での対立整理と目標達成',
      '工数と期待できる価値',
      '不登校',
      '技術と実装の経験をそのまま活かせる',
      '報酬',
      'LLM',
      '心理的安全性',
      '感謝やレビュー',
      '会話のキャッチボール',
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
      expect(qNode.copyText?.text).toBeTruthy();
    }
  });
});
