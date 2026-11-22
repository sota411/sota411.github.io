import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAREER_META, CAREER_TREE } from '../mycareer/mycareer-data.js';

const root = new URL('../', import.meta.url);
const mycareerHtml = readFileSync(new URL('mycareer/index.html', root), 'utf8');
const mycareerCss = readFileSync(new URL('mycareer/mycareer.css', root), 'utf8');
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
  const parts = [node.label || '', node.sublabel || '', node.badge || ''];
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

  it('第1部・第2部のすべての要素（結論・原体験①〜④・注記・質問7問・FB・活用ポイント）を網羅する', () => {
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
      'リクルート インターン 1on1用',
      '管理職に合理性を感じているが、手段は限定したくない',
      '韓国の友人とのDiscord翻訳Bot',
      'メディア系ベンチャーでの長期インターン',
      '別のインターンでのチーム開発：対立の整理と目標達成',
      '工数と期待できる価値を定量的な観点で比較',
      '不登校だった経験と対人理解',
      '各自の希望を尊重したうえで、判断基準を共有し納得を得た',
      'これまで培った技術経験を活かせるため',
      '管理職ならAIの影響を受けないとは限らない',
      '共感力とマネジメント能力は同一ではない',
      '感謝やレビューがない状況でも同じ喜びを感じるかは、想像が難しく、まだ分からない',
      'エンジニアリングマネージャー、PdM、事業側の役割では、課題設定・意思決定・組織づくりへの関与がどう違いますか？',
      '人事・データサイエンス・営業など異なる職種へ進む人には、どんな共通点がありますか？',
      '「管理職になりたい」から「価値最大化のための手段」への昇華',
      '「共感 × 合理的な判断基準」という具体的な武器の言語化',
      'メタ認知と留保のバランス',
      '会話のキャッチボール',
      '感謝やレビューが見えにくい領域',
    ];

    for (const snippet of requiredSnippets) {
      expect(fullText).toContain(snippet);
      expect(mycareerHtml).toContain(snippet);
    }

    const questionIds = ['q-1', 'q-2', 'q-3', 'q-4', 'q-5', 'q-6', 'q-7'];
    for (const qid of questionIds) {
      const qNode = nodes.find((n) => n.id === qid);
      expect(qNode).toBeDefined();
      expect(qNode.copyText?.text).toBeTruthy();
    }

    const priorityQuestions = nodes.filter((n) => n.priority === true).map((n) => n.id);
    expect(priorityQuestions).toEqual(['q-2', 'q-3', 'q-6']);
  });
});
