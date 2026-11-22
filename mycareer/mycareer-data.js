export const CAREER_META = {
  title: 'キャリア観の整理 — リクルート インターン 1on1用（原文＆フィードバック統合版）',
  shortTitle: '自分のキャリア観',
  createdAt: '2026年11月22日（追加エピソード反映版）',
  purpose: 'メンターとの1on1で、自分の価値観・将来像を共有し、キャリアの選択肢について意見をもらう。',
  oneLiner:
    '誰かの課題を解決することを軸に、相手の立場を理解する力と技術・事業の視点を組み合わせ、チームで生み出す価値を大きくしたい。今はエンジニアから始め、将来的なマネジメントや他職種への展開も柔軟に考えている。',
  partLabels: {
    all: 'すべて',
    '1': '第1部：キャリア観',
    '2': '第2部：FB・1on1活用',
  },
  accentPalette: {
    ink: { label: '中心', stroke: '#252528', tint: '#252528' },
    blue: { label: '価値観・結論', stroke: '#2464a6', tint: '#edf3fa' },
    teal: { label: '原体験', stroke: '#1f7a6e', tint: '#ebf6f4' },
    purple: { label: '強みと留保', stroke: '#5b528c', tint: '#f1eff9' },
    amber: { label: 'キャリア選択', stroke: '#9a6324', tint: '#faf3e8' },
    rose: { label: '課題と質問', stroke: '#a63a50', tint: '#fbeff2' },
    moss: { label: '1on1実践・FB', stroke: '#4d7042', tint: '#eff5ed' },
  },
};

export const CAREER_TREE = {
  id: 'root',
  label: '自分のキャリア観',
  sublabel: 'リクルート インターン 1on1用',
  accent: 'ink',
  part: 'both',
  sections: [
    {
      kind: 'meta',
      items: [
        { label: 'ドキュメント', value: CAREER_META.title },
        { label: '作成日', value: CAREER_META.createdAt },
        { label: '目的', value: CAREER_META.purpose },
      ],
    },
    {
      kind: 'quote',
      title: '第1部 1. 現時点の結論',
      text: '自分が関わることで誰かの課題が解決され、価値が届くことに一番やりがいを感じる。その価値をより大きくするために、自分の技術だけでなく、他者の専門性や組織の力も活用したい。今はエンジニアとしてキャリアを始め、将来的にはマネジメントも有力な選択肢として考えている。ただし、役職や職種自体が目的ではなく、より価値を生み出せる立場がほかにあるなら柔軟に考えたい。',
    },
    {
      kind: 'paragraph',
      text: '「管理職になりたい」と断言するよりも、管理職に合理性を感じているが、手段は限定したくないというスタンスが今の考えに近い。',
    },
    {
      kind: 'quote',
      title: '第1部 10. 一文で伝えるなら',
      text: CAREER_META.oneLiner,
    },
  ],
  copyText: {
    label: '一文まとめをコピー',
    text: CAREER_META.oneLiner,
  },
  relatedIds: ['core-conclusion', 'core-one-liner', 'script-overview', 'tactics-p3'],
  children: [
    {
      id: 'branch-core',
      side: 'left',
      label: '結論・やりがい・価値の出し方',
      sublabel: '第1部 §1, §2, §10',
      accent: 'blue',
      part: '1',
      badge: '第1部',
      sections: [
        {
          kind: 'paragraph',
          title: 'この枝のまとめ',
          text: 'キャリア全体の原点となる結論、根本のやりがい、価値を生み出す方法、そして一言で伝える要約をまとめています。',
        },
        {
          kind: 'quote',
          title: '現時点の結論',
          text: '自分が関わることで誰かの課題が解決され、価値が届くことに一番やりがいを感じる。その価値をより大きくするために、自分の技術だけでなく、他者の専門性や組織の力も活用したい。今はエンジニアとしてキャリアを始め、将来的にはマネジメントも有力な選択肢として考えている。ただし、役職や職種自体が目的ではなく、より価値を生み出せる立場がほかにあるなら柔軟に考えたい。',
        },
      ],
      relatedIds: ['branch-experiences', 'choice-mgmt', 'review-1'],
      children: [
        {
          id: 'core-conclusion',
          label: '現時点の結論（スタンス）',
          sublabel: '手段は限定しない',
          accent: 'blue',
          part: '1',
          sections: [
            {
              kind: 'quote',
              title: '1. 現時点の結論',
              text: '自分が関わることで誰かの課題が解決され、価値が届くことに一番やりがいを感じる。その価値をより大きくするために、自分の技術だけでなく、他者の専門性や組織の力も活用したい。今はエンジニアとしてキャリアを始め、将来的にはマネジメントも有力な選択肢として考えている。ただし、役職や職種自体が目的ではなく、より価値を生み出せる立場がほかにあるなら柔軟に考えたい。',
            },
            {
              kind: 'paragraph',
              title: 'スタンスの補足',
              text: '「管理職になりたい」と断言するよりも、管理職に合理性を感じているが、手段は限定したくないというスタンスが今の考えに近い。',
            },
          ],
          relatedIds: ['review-1', 'open-points'],
          children: [
            {
              id: 'core-conclusion-1',
              label: '価値が届くことに一番やりがい',
              accent: 'blue',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '自分が関わることで誰かの課題が解決され、価値が届くことに一番やりがいを感じる。',
                },
              ],
              relatedIds: ['core-motivation', 'exp-discord', 'exp-media'],
            },
            {
              id: 'core-conclusion-2',
              label: '技術と他者・組織の力を活用',
              accent: 'blue',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'その価値をより大きくするために、自分の技術だけでなく、他者の専門性や組織の力も活用したい。',
                },
              ],
              relatedIds: ['core-method', 'choice-mgmt'],
            },
            {
              id: 'core-conclusion-3',
              label: '管理職に合理性／手段は柔軟に',
              accent: 'blue',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '今はエンジニアとしてキャリアを始め、将来的にはマネジメントも有力な選択肢として考えている。ただし、役職や職種自体が目的ではなく、より価値を生み出せる立場がほかにあるなら柔軟に考えたい。',
                },
                {
                  kind: 'paragraph',
                  text: '「管理職になりたい」と断言するよりも、管理職に合理性を感じているが、手段は限定したくないというスタンスが今の考えに近い。',
                },
              ],
              relatedIds: ['review-1', 'open-points'],
            },
          ],
        },
        {
          id: 'core-motivation',
          label: '根本のやりがい',
          sublabel: '誰かの課題と体験',
          accent: 'blue',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 根本のやりがい',
              items: [
                '誰かの悩み・不便を解決する',
                '誰かの体験を良くする／ワクワクさせる',
                '自分の関わった価値が相手に届いたと実感する',
              ],
            },
          ],
          relatedIds: ['exp-discord', 'exp-media', 'open-2'],
          children: [
            {
              id: 'mot-1',
              label: '誰かの悩み・不便を解決する',
              accent: 'blue',
              part: '1',
              sections: [{ kind: 'paragraph', text: '誰かの悩み・不便を解決する。' }],
              relatedIds: ['exp-discord'],
            },
            {
              id: 'mot-2',
              label: '体験を良くする／ワクワクさせる',
              accent: 'blue',
              part: '1',
              sections: [{ kind: 'paragraph', text: '誰かの体験を良くする／ワクワクさせる。' }],
              relatedIds: ['exp-media'],
            },
            {
              id: 'mot-3',
              label: '価値が届いたと実感する',
              accent: 'blue',
              part: '1',
              sections: [
                { kind: 'paragraph', text: '自分の関わった価値が相手に届いたと実感する。' },
              ],
              relatedIds: ['exp-media', 'open-2', 'tactics-p2'],
            },
          ],
        },
        {
          id: 'core-method',
          label: '価値を生み出す方法',
          sublabel: '実装も委任もチームも',
          accent: 'blue',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 価値を生み出す方法',
              items: [
                '課題を見つけ、解決方法を考える',
                '必要なら自分で実装する',
                'より適任な人がいれば実装を任せる',
                '個人の能力だけでなく、チーム・仕組みで成果を広げる',
              ],
            },
          ],
          relatedIds: ['choice-mgmt', 'exp-team'],
          children: [
            {
              id: 'method-1',
              label: '課題を見つけ解決方法を考える',
              accent: 'blue',
              part: '1',
              sections: [{ kind: 'paragraph', text: '課題を見つけ、解決方法を考える。' }],
            },
            {
              id: 'method-2',
              label: '必要なら自分で実装する',
              accent: 'blue',
              part: '1',
              sections: [{ kind: 'paragraph', text: '必要なら自分で実装する。' }],
              relatedIds: ['exp-discord', 'choice-eng'],
            },
            {
              id: 'method-3',
              label: 'より適任な人がいれば実装を任せる',
              accent: 'blue',
              part: '1',
              sections: [{ kind: 'paragraph', text: 'より適任な人がいれば実装を任せる。' }],
              relatedIds: ['choice-mgmt'],
            },
            {
              id: 'method-4',
              label: 'チーム・仕組みで成果を広げる',
              accent: 'blue',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '個人の能力だけでなく、チーム・仕組みで成果を広げる。',
                },
              ],
              relatedIds: ['exp-team', 'choice-mgmt'],
            },
          ],
        },
        {
          id: 'core-one-liner',
          label: '一文で伝えるなら',
          sublabel: '第1部 §10（冒頭共有用）',
          accent: 'blue',
          part: '1',
          badge: 'コピー可',
          sections: [
            {
              kind: 'quote',
              title: '10. 一文で伝えるなら',
              text: CAREER_META.oneLiner,
            },
          ],
          copyText: {
            label: '一文まとめをコピー',
            text: CAREER_META.oneLiner,
          },
          relatedIds: ['tactics-p3', 'script-overview'],
        },
      ],
    },
    {
      id: 'branch-experiences',
      side: 'left',
      label: '価値観の根拠になった原体験',
      sublabel: '第1部 §3（①〜④）',
      accent: 'teal',
      part: '1',
      badge: '4つの原体験',
      sections: [
        {
          kind: 'paragraph',
          title: '3. 価値観の根拠になった原体験',
          text: '「課題解決と価値の実感」「対人理解と客観的な判断基準の両立」という現在のキャリア観をかたちづくった4つの原体験です。',
        },
      ],
      relatedIds: ['core-motivation', 'strength-bg'],
      children: [
        {
          id: 'exp-discord',
          label: '① 韓国の友人とのDiscord翻訳Bot',
          sublabel: '身近な困りごとを技術で解決',
          accent: 'teal',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '① 韓国の友人とのDiscord翻訳Bot',
              items: [
                '韓国の友人と通話やゲームをするとき、言語の違いで意思疎通が難しかった。',
                '双方がDiscordを利用していたため、リアルタイムに翻訳するBotを自作した。',
                '結果としてコミュニケーションが取りやすくなり、お互いに喜べた。',
                '面白かったのは単に実装できたことではなく、身近な人の困りごとを技術で解決できたこと。',
              ],
            },
          ],
          relatedIds: ['mot-1', 'script-1', 'choice-eng'],
          children: [
            {
              id: 'exp-discord-1',
              label: '言語の壁による意思疎通の難しさ',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '韓国の友人と通話やゲームをするとき、言語の違いで意思疎通が難しかった。',
                },
              ],
            },
            {
              id: 'exp-discord-2',
              label: 'リアルタイム翻訳Bot自作で喜びを共有',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '双方がDiscordを利用していたため、リアルタイムに翻訳するBotを自作した。',
                    '結果としてコミュニケーションが取りやすくなり、お互いに喜べた。',
                  ],
                },
              ],
            },
            {
              id: 'exp-discord-3',
              label: '本質：実装自体より身近な困りごと解決',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: '面白かったのは単に実装できたことではなく、身近な人の困りごとを技術で解決できたこと。',
                },
              ],
            },
          ],
        },
        {
          id: 'exp-media',
          label: '② メディア系ベンチャー長期インターン',
          sublabel: 'ユーザー反応による価値の実感',
          accent: 'teal',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '② メディア系ベンチャーでの長期インターン',
              items: [
                '人を楽しませたり、ワクワクさせたりすることが事業の目的にある。',
                '自分が関わったプロダクトについて、X（Twitter）などでユーザーの生の感想を見られる。',
                '「楽しい」「いいね」といった反応を見て、作ってよかったと感じる。',
                '自分の仕事がユーザーの体験につながったと分かることがやりがい。',
              ],
            },
          ],
          relatedIds: ['mot-2', 'mot-3', 'open-2', 'tactics-p2'],
          children: [
            {
              id: 'exp-media-1',
              label: '楽しませ・ワクワクさせる事業目的',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '人を楽しませたり、ワクワクさせたりすることが事業の目的にある。',
                },
              ],
            },
            {
              id: 'exp-media-2',
              label: 'Xで「楽しい」「いいね」の生の感想',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '自分が関わったプロダクトについて、X（Twitter）などでユーザーの生の感想を見られる。',
                    '「楽しい」「いいね」といった反応を見て、作ってよかったと感じる。',
                  ],
                },
              ],
            },
            {
              id: 'exp-media-3',
              label: '本質：ユーザー体験につながった実感',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: '自分の仕事がユーザーの体験につながったと分かることがやりがい。',
                },
              ],
            },
          ],
        },
        {
          id: 'exp-team',
          label: '③ 別インターンでのチーム開発：対立整理',
          sublabel: '共感 × 工数と価値の定量比較',
          accent: 'teal',
          part: '1',
          badge: '※表現補足あり',
          sections: [
            {
              kind: 'list',
              title: '③ 別のインターンでのチーム開発：対立の整理と目標達成',
              items: [
                '技術力の高いエンジニア志望のインターン生が集まり、それぞれにやりたいことがあった。',
                '意見が対立して方向性が決まらず、何日もチームとして進捗が出ない状況になっていた。',
                'そこで、それぞれの気持ちや希望を汲み取りながら議論を交通整理した。',
                '単に折衷するのではなく、工数と期待できる価値を定量的な観点で比較し、より少ない工数で成果につながりやすい案を説明した。',
                'メンバーに納得してもらったうえで優先順位を決め、タスクを進めてチームの目標を達成した。',
                '相手の感情を理解することと、合理的な意思決定を促すことを両立した経験として語れる。',
              ],
            },
            {
              kind: 'note',
              title: '※ 1on1での伝え方の補足',
              text: '「納得させた」ことを強調するよりも、「各自の希望を尊重したうえで、判断基準を共有し納得を得た」と説明する方が、どのように協働したかが伝わる。',
            },
          ],
          relatedIds: ['strength-bg', 'review-2', 'q-6', 'challenge-people'],
          children: [
            {
              id: 'exp-team-1',
              label: 'メンバー間で方向性が対立し停滞',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '技術力の高いエンジニア志望のインターン生が集まり、それぞれにやりたいことがあった。',
                    '意見が対立して方向性が決まらず、何日もチームとして進捗が出ない状況になっていた。',
                  ],
                },
              ],
            },
            {
              id: 'exp-team-2',
              label: '気持ち・希望を汲み取り議論を交通整理',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'そこで、それぞれの気持ちや希望を汲み取りながら議論を交通整理した。',
                },
              ],
            },
            {
              id: 'exp-team-3',
              label: '工数と期待価値を定量比較し優先順位合意',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '単に折衷するのではなく、工数と期待できる価値を定量的な観点で比較し、より少ない工数で成果につながりやすい案を説明した。',
                    'メンバーに納得してもらったうえで優先順位を決め、タスクを進めてチームの目標を達成した。',
                  ],
                },
                {
                  kind: 'note',
                  title: '※ 伝え方のポイント',
                  text: '「納得させた」ことを強調するよりも、「各自の希望を尊重したうえで、判断基準を共有し納得を得た」と説明する方が、どのように協働したかが伝わる。',
                },
              ],
            },
            {
              id: 'exp-team-4',
              label: '本質：感情理解と合理的意思決定の両立',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: '相手の感情を理解することと、合理的な意思決定を促すことを両立した経験として語れる。',
                },
              ],
              relatedIds: ['review-2'],
            },
          ],
        },
        {
          id: 'exp-school',
          label: '④ 不登校だった経験と対人理解',
          sublabel: '表面に出ていない感情を想像する力',
          accent: 'teal',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '④ 不登校だった経験と対人理解',
              items: [
                '過去に不登校だった経験がある。',
                'その経験が関係しているのか、相手が「ここはつらいのでは」「何か悩みがあるのでは」「こういうことが嫌なのでは」といった、表面に出ていない感情を想像しやすいと感じている。',
                'そのため、人と打ち解けたり、相手の立場を考えてコミュニケーションを取ったりすることを自分の強みだと捉えている。',
                'これは「人が好きだから管理職になりたい」という意味ではなく、相手への理解をチームの協働と成果につなげられる可能性があるという自己認識。',
                '不登校経験が必ずしも対人理解を生んだと断定するのではなく、本人が感じているつながりとして表現する。',
              ],
            },
          ],
          relatedIds: ['strength-bg', 'review-3', 'challenge-people'],
          children: [
            {
              id: 'exp-school-1',
              label: '表面に出ないつらさ・悩みを想像しやすい',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '過去に不登校だった経験がある。',
                    'その経験が関係しているのか、相手が「ここはつらいのでは」「何か悩みがあるのでは」「こういうことが嫌なのでは」といった、表面に出ていない感情を想像しやすいと感じている。',
                  ],
                },
              ],
            },
            {
              id: 'exp-school-2',
              label: '相手の立場を考えた対話を強みと認識',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'そのため、人と打ち解けたり、相手の立場を考えてコミュニケーションを取ったりすることを自分の強みだと捉えている。',
                },
              ],
            },
            {
              id: 'exp-school-3',
              label: 'チーム協働・成果へつなぐ可能性（非断定）',
              accent: 'teal',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: 'これは「人が好きだから管理職になりたい」という意味ではなく、相手への理解をチームの協働と成果につなげられる可能性があるという自己認識。',
                },
                {
                  kind: 'paragraph',
                  text: '不登校経験が必ずしも対人理解を生んだと断定するのではなく、本人が感じているつながりとして表現する。',
                },
              ],
              relatedIds: ['review-3'],
            },
          ],
        },
      ],
    },
    {
      id: 'branch-strength-open',
      side: 'left',
      label: '自分の強みとまだ断定しないこと',
      sublabel: '第1部 §2（強み）, §7',
      accent: 'purple',
      part: '1',
      badge: 'メタ認知',
      sections: [
        {
          kind: 'paragraph',
          title: '強みと留保の両面',
          text: '対人理解と合理的判断を掛け合わせた強みの整理と、現時点では断定せずに検証したい留保事項をまとめています。',
        },
      ],
      relatedIds: ['review-3', 'review-4'],
      children: [
        {
          id: 'strength-bg',
          label: '自分の強みとその背景',
          sublabel: '対人理解 × 定量比較',
          accent: 'purple',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 自分の強みとその背景',
              items: [
                '不登校経験を通じて育まれたと感じる対人理解',
                '相手の負担・悩み・嫌だと感じる点を察する',
                '共感と工数・価値の比較を両立し、対立を整理した経験',
              ],
            },
          ],
          relatedIds: ['exp-team', 'exp-school', 'review-2', 'review-3', 'q-6'],
          children: [
            {
              id: 'str-1',
              label: '不登校経験を通じたと感じる対人理解',
              accent: 'purple',
              part: '1',
              sections: [
                { kind: 'paragraph', text: '不登校経験を通じて育まれたと感じる対人理解。' },
              ],
              relatedIds: ['exp-school', 'review-3'],
            },
            {
              id: 'str-2',
              label: '相手の負担・悩み・嫌な点を察する',
              accent: 'purple',
              part: '1',
              sections: [
                { kind: 'paragraph', text: '相手の負担・悩み・嫌だと感じる点を察する。' },
              ],
            },
            {
              id: 'str-3',
              label: '共感と工数・価値比較の両立で対立整理',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '共感と工数・価値の比較を両立し、対立を整理した経験。',
                },
              ],
              relatedIds: ['exp-team', 'review-2', 'q-6'],
            },
          ],
        },
        {
          id: 'open-points',
          label: 'まだ断定しないこと（留保・仮説）',
          sublabel: '第1部 §7（5つの留保）',
          accent: 'purple',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '7. まだ断定しないこと',
              items: [
                '「管理職になる」とは言い切らない。現在有力だと考える選択肢として位置づける。',
                '感謝やレビューがない状況でも同じ喜びを感じるかは、想像が難しく、まだ分からない。',
                '「価値の最大化」がユーザー数、課題の深さ、事業成果、顧客満足のどれを重視するのかは未整理。',
                '将来LLMがエンジニアを全面的に代替するとは断定しない。あくまで自身の不安・仮説。',
                '役職や職種は目的ではなく、課題解決のための手段。',
              ],
            },
          ],
          relatedIds: ['tactics-p2', 'review-4', 'choice-mgmt'],
          children: [
            {
              id: 'open-1',
              label: '「管理職になる」とは言い切らない',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '「管理職になる」とは言い切らない。現在有力だと考える選択肢として位置づける。',
                },
              ],
            },
            {
              id: 'open-2',
              label: '感謝・レビュー不在時のやりがいは未検証',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '感謝やレビューがない状況でも同じ喜びを感じるかは、想像が難しく、まだ分からない。',
                },
              ],
              relatedIds: ['tactics-p2', 'exp-media'],
            },
            {
              id: 'open-3',
              label: '「価値の最大化」の評価軸が未整理',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '「価値の最大化」がユーザー数、課題の深さ、事業成果、顧客満足のどれを重視するのかは未整理。',
                },
              ],
              relatedIds: ['ch-q-1'],
            },
            {
              id: 'open-4',
              label: 'LLMによるエンジニア代替は仮説に留める',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '将来LLMがエンジニアを全面的に代替するとは断定しない。あくまで自身の不安・仮説。',
                },
              ],
              relatedIds: ['mgmt-real-2', 'review-4'],
            },
            {
              id: 'open-5',
              label: '役職や職種は課題解決のための手段',
              accent: 'purple',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '役職や職種は目的ではなく、課題解決のための手段。',
                },
              ],
              relatedIds: ['review-1'],
            },
          ],
        },
      ],
    },
    {
      id: 'branch-choices',
      side: 'right',
      label: 'キャリアの選択と判断要因',
      sublabel: '第1部 §2, §4, §5',
      accent: 'amber',
      part: '1',
      badge: '第1部',
      sections: [
        {
          kind: 'paragraph',
          title: '入口としてのエンジニアと将来の選択肢',
          text: '新卒ではこれまでの経験・スキルを活かせるエンジニアを選びつつ、将来的にはマネジメント・PdMや他職種も含めて最も価値を出せる立ち位置を模索しています。',
        },
        {
          kind: 'list',
          title: '2. 価値観の構造 — 現実的な判断要因',
          items: [
            '報酬を高めたい',
            'LLMの進化と実装職の将来への不安',
            '自分の市場価値・選択肢を広げたい',
          ],
        },
      ],
      relatedIds: ['core-conclusion', 'open-points', 'review-1'],
      children: [
        {
          id: 'choice-eng',
          label: '新卒ではエンジニアを志望',
          sublabel: '第1部 §4（技術経験を活かす入口）',
          accent: 'amber',
          part: '1',
          badge: '※表現補足あり',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 新卒エンジニア志望',
              items: [
                '現在の経験・技術的な強みを活かせる',
                '技術で課題を仕組みとして解決できる',
              ],
            },
            {
              kind: 'list',
              title: '4. なぜエンジニアとして就職するのか',
              items: [
                '現時点でのスキル・経験を活かしやすい職種であり、新卒としての入り口として納得感がある。',
                '以前から、技術や仕組みによって課題を解決することに関心がある。',
                '一方で、エンジニアであり続けること自体を最終目的にはしていない。',
                '将来、より大きな価値を提供できるなら、職種を変える可能性も残しておきたい。',
              ],
            },
            {
              kind: 'note',
              title: '※ 1on1での伝え方の補足',
              text: '「学歴がないから」という自己評価を前面に出すよりも、「これまで培った技術経験を活かせるため」という説明が、1on1では意図を正確に伝えやすい。',
            },
          ],
          relatedIds: ['exp-discord', 'choice-other'],
          children: [
            {
              id: 'eng-1',
              label: '現在のスキル・技術経験を活かせる入口',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '現時点でのスキル・経験を活かしやすい職種であり、新卒としての入り口として納得感がある。',
                },
                {
                  kind: 'note',
                  title: '※ 伝え方のポイント',
                  text: '「学歴がないから」という自己評価を前面に出すよりも、「これまで培った技術経験を活かせるため」という説明が、1on1では意図を正確に伝えやすい。',
                },
              ],
            },
            {
              id: 'eng-2',
              label: '技術や仕組みで課題を解決する関心',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '以前から、技術や仕組みによって課題を解決することに関心がある。',
                },
              ],
            },
            {
              id: 'eng-3',
              label: 'エンジニア継続自体は最終目的にしない',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '一方で、エンジニアであり続けること自体を最終目的にはしていない。',
                },
              ],
            },
            {
              id: 'eng-4',
              label: '大きな価値を出せるなら職種転換も可',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '将来、より大きな価値を提供できるなら、職種を変える可能性も残しておきたい。',
                },
              ],
              relatedIds: ['choice-other'],
            },
          ],
        },
        {
          id: 'choice-mgmt',
          label: '将来は管理職／PMなども有力候補',
          sublabel: '第1部 §2, §5（前向き・現実的・留保）',
          accent: 'amber',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 将来の候補と現実的要因',
              items: [
                '優秀な人の強みを組み合わせる',
                '技術と事業を橋渡しする',
                'チームとして生む価値を大きくする',
                '報酬を高めたい / 市場価値・選択肢を広げたい',
                'LLMの進化と実装職の将来への不安',
              ],
            },
            {
              kind: 'list',
              title: '5. 前向きな理由',
              items: [
                '一人で実装するより、各分野に強い人の能力を組み合わせる方が、より大きな価値を生み出せる場合がある。',
                '自分が必ずしも実装担当である必要はなく、課題設定や解決方法の検討だけに関わる形でも、課題が解決されるなら満足できる。',
                'エンジニアとビジネスの両方を理解し、適切な役割分担や意思決定を通してチームの成果に貢献したい。',
              ],
            },
            {
              kind: 'list',
              title: '5. 現実的・防衛的な理由',
              items: [
                '管理職の方が報酬面で魅力的に見えるという本音がある。',
                '今後LLMが高品質なコードを書くようになる可能性を考え、実装能力だけをキャリアの中心に据えることには不安がある。',
                'ただし、管理職ならAIの影響を受けないとは限らない。この不安だけでキャリアを決めるべきかは考える余地がある。',
              ],
            },
            {
              kind: 'list',
              title: '5. 留保',
              items: [
                '管理職という肩書きそのものを欲しているわけではない。',
                'もし自分がエンジニアとして手を動かす方が成果に直結するなら、それでも構わない。',
                'マネジメント以外にも、プロダクトマネジメント、事業企画、データサイエンス、人事、営業など、価値の生み出し方は複数ある。',
              ],
            },
          ],
          relatedIds: ['review-1', 'review-4', 'q-7', 'open-1'],
          children: [
            {
              id: 'mgmt-pos-1',
              label: '前向き：優秀な人の強みを組み合わせる',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '一人で実装するより、各分野に強い人の能力を組み合わせる方が、より大きな価値を生み出せる場合がある。',
                },
              ],
            },
            {
              id: 'mgmt-pos-2',
              label: '前向き：課題設定・検討の関与でも満足',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '自分が必ずしも実装担当である必要はなく、課題設定や解決方法の検討だけに関わる形でも、課題が解決されるなら満足できる。',
                },
              ],
            },
            {
              id: 'mgmt-pos-3',
              label: '前向き：技術と事業を橋渡しする',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'エンジニアとビジネスの両方を理解し、適切な役割分担や意思決定を通してチームの成果に貢献したい。',
                },
              ],
              relatedIds: ['q-3'],
            },
            {
              id: 'mgmt-real-1',
              label: '現実的：報酬の魅力と市場価値の拡大',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '管理職の方が報酬面で魅力的に見えるという本音がある。',
                    '自分の市場価値・選択肢を広げたい。',
                  ],
                },
              ],
            },
            {
              id: 'mgmt-real-2',
              label: '現実的：LLM進化への不安（要再考）',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '今後LLMが高品質なコードを書くようになる可能性を考え、実装能力だけをキャリアの中心に据えることには不安がある。',
                },
                {
                  kind: 'quote',
                  text: 'ただし、管理職ならAIの影響を受けないとは限らない。この不安だけでキャリアを決めるべきかは考える余地がある。',
                },
              ],
              relatedIds: ['open-4', 'review-4'],
            },
            {
              id: 'mgmt-reserve',
              label: '留保：肩書き目的でなく成果直結重視',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '管理職という肩書きそのものを欲しているわけではない。',
                    'もし自分がエンジニアとして手を動かす方が成果に直結するなら、それでも構わない。',
                  ],
                },
              ],
              relatedIds: ['review-1'],
            },
          ],
        },
        {
          id: 'choice-other',
          label: 'ほかの職種も検討余地あり',
          sublabel: 'PdM・事業企画・DS・人事・営業',
          accent: 'amber',
          part: '1',
          sections: [
            {
              kind: 'paragraph',
              text: 'マネジメント以外にも、プロダクトマネジメント、事業企画、データサイエンス、人事、営業など、価値の生み出し方は複数ある。',
            },
          ],
          relatedIds: ['q-1', 'q-3', 'q-4'],
          children: [
            {
              id: 'other-1',
              label: 'プロダクトマネジメント・事業企画',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '技術と事業をつなぎ、課題設定やプロダクトの意思決定を担う役割として候補に挙げている。',
                },
              ],
              relatedIds: ['q-3'],
            },
            {
              id: 'other-2',
              label: 'データサイエンス・人事・営業など',
              accent: 'amber',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'エンジニアとして入社した後の展開も含め、人事・データサイエンス・営業など他職種の可能性も開いている。',
                },
              ],
              relatedIds: ['q-1', 'q-4'],
            },
          ],
        },
      ],
    },
    {
      id: 'branch-challenges',
      side: 'right',
      label: '課題とメンターに聞きたいこと',
      sublabel: '第1部 §2, §6, §9',
      accent: 'rose',
      part: '1',
      badge: '質問全7問',
      sections: [
        {
          kind: 'paragraph',
          title: '6. マネジメントに進むうえで感じている課題と、9. 質問リスト',
          text: '現時点で言語化されている課題・問いと、メンターとの1on1で意見をもらいたい7つの質問をまとめています。',
        },
      ],
      relatedIds: ['tactics-p1', 'open-points'],
      children: [
        {
          id: 'challenge-tech',
          label: '課題① 技術的な信頼',
          sublabel: '必要な技術理解の水準',
          accent: 'rose',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '6. マネジメントに進むうえで感じている課題 — 技術的な信頼',
              items: [
                '自分が専門性の高いエンジニアの立場なら、技術を理解している上司の方が信頼しやすいと思う。',
                '技術的に優秀なメンバーと協働するためには、ある程度の技術力・知識が必要だと感じる。',
                'ただし、誰よりも優れた実装者である必要があるのか、必要な理解の水準はどこなのかは分かっていない。',
              ],
            },
          ],
          relatedIds: ['q-2'],
          children: [
            {
              id: 'ch-tech-1',
              label: '技術を理解する上司の方が信頼しやすい',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'list',
                  items: [
                    '自分が専門性の高いエンジニアの立場なら、技術を理解している上司の方が信頼しやすいと思う。',
                    '技術的に優秀なメンバーと協働するためには、ある程度の技術力・知識が必要だと感じる。',
                  ],
                },
              ],
            },
            {
              id: 'ch-tech-2',
              label: '必要な技術理解の水準が未把握',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '誰よりも優れた実装者である必要があるのか、必要な理解の水準はどこなのかは分かっていない。',
                },
              ],
              relatedIds: ['q-2'],
            },
          ],
        },
        {
          id: 'challenge-people',
          label: '課題② 人・組織への働きかけ',
          sublabel: '共感力 ≠ マネジメント能力',
          accent: 'rose',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '6. マネジメントに進むうえで感じている課題 — 人・組織への働きかけ',
              items: [
                'メンバーの専門性、個性、やりたいことを尊重しながら方向性をそろえる力が必要。',
                '心理的安全性や円滑なコミュニケーションも重要だと考えている。',
                '自分には、相手が感じている負担や言語化されていない気持ちを察しやすいという強みがあると感じる。',
                'チーム開発では、その理解を踏まえつつ定量的な判断基準を提示し、対立していた意見を整理して目標達成につなげた。',
                'ただし、共感力とマネジメント能力は同一ではない。今後も再現性を持ってチームに貢献できるかを検証したい。',
                '技術力も対人スキルも単一の絶対的指標では測りづらく、どう成長・評価すべきかは悩んでいる。',
              ],
            },
          ],
          relatedIds: ['exp-team', 'exp-school', 'q-6'],
          children: [
            {
              id: 'ch-ppl-1',
              label: '個性を尊重し方向性をそろえる力',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: 'メンバーの専門性、個性、やりたいことを尊重しながら方向性をそろえる力が必要。',
                },
              ],
            },
            {
              id: 'ch-ppl-2',
              label: '心理的安全性・対話の身につけ方',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '心理的安全性や円滑なコミュニケーションも重要だと考えている（2. 課題・問い：「心理的安全性やコミュニケーションをどう身につけるか？」）。',
                },
              ],
            },
            {
              id: 'ch-ppl-3',
              label: '共感力≠マネジメント能力の再現性検証',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: 'ただし、共感力とマネジメント能力は同一ではない。今後も再現性を持ってチームに貢献できるかを検証したい。',
                },
              ],
              relatedIds: ['exp-team', 'q-6'],
            },
            {
              id: 'ch-ppl-4',
              label: '単一指標がなく成長・評価に悩む',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '技術力も対人スキルも単一の絶対的指標では測りづらく、どう成長・評価すべきかは悩んでいる。',
                },
              ],
            },
          ],
        },
        {
          id: 'challenge-core-q',
          label: '根本の問い（価値定義・最適役割）',
          sublabel: '第1部 §2（課題・問い）',
          accent: 'rose',
          part: '1',
          sections: [
            {
              kind: 'list',
              title: '2. 価値観の構造 — 課題・問い',
              items: [
                '技術的に優秀な人から信頼されるには？',
                '必要な技術的理解はどの程度か？',
                '心理的安全性やコミュニケーションをどう身につけるか？',
                '最大化したい「価値」をどう定義するか？',
                '自分に最も適した役割はどれか？',
              ],
            },
          ],
          relatedIds: ['open-points', 'q-1'],
          children: [
            {
              id: 'ch-q-1',
              label: '最大化したい「価値」の定義',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '最大化したい「価値」をどう定義するか？（ユーザー数、課題の深さ、事業成果、顧客満足のどれを重視するか）',
                },
              ],
              relatedIds: ['open-3'],
            },
            {
              id: 'ch-q-2',
              label: '自分に最も適した役割はどれか',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'paragraph',
                  text: '自分に最も適した役割はどれか？',
                },
              ],
              relatedIds: ['q-1', 'q-6'],
            },
          ],
        },
        {
          id: 'mentor-questions',
          label: 'メンターに聞きたいこと（全7問）',
          sublabel: '第1部 §9（★＝優先3問）',
          accent: 'rose',
          part: '1',
          badge: '★ 優先3問あり',
          sections: [
            {
              kind: 'list',
              ordered: true,
              title: '9. メンターに聞きたいこと',
              items: [
                '職種の選択肢：「自分のように、実装そのものよりも顧客の課題解決と価値の実現にやりがいを感じる人には、エンジニアやマネージャー以外にどんなキャリアが考えられますか？」',
                '★ 技術力と信頼：「技術的に優秀なエンジニアをマネジメントする人には、どの水準の技術的理解が求められると思いますか？」',
                '★ 仕事の実態：「エンジニアリングマネージャー、PdM、事業側の役割では、課題設定・意思決定・組織づくりへの関与がどう違いますか？」',
                'キャリアの広がり：「エンジニアとして入社した後に、人事・データサイエンス・営業など異なる職種へ進む人には、どんな共通点がありますか？」',
                '今から積むべき経験：「将来の選択肢を広く持つために、若手エンジニアのうちに優先して経験しておくべきことは何でしょうか？」',
                '★ 自分の強みの活かし方：「相手の感情を汲み取りつつ、客観的な判断基準でチームを前に進めることに手応えがあります。この強みはどんな役割で活きると思いますか？」',
                '現時点の仮説へのFB：「自分はマネジメントが価値を最大化する合理的な選択肢だと考えていますが、この考え方に見落としている点はありますか？」',
              ],
            },
          ],
          relatedIds: ['tactics-p1'],
          children: [
            {
              id: 'q-1',
              label: '1. 職種の選択肢',
              sublabel: '課題解決志向のキャリア',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  title: '1. 職種の選択肢',
                  text: '自分のように、実装そのものよりも顧客の課題解決と価値の実現にやりがいを感じる人には、エンジニアやマネージャー以外にどんなキャリアが考えられますか？',
                },
              ],
              copyText: {
                label: '質問1をコピー',
                text: '自分のように、実装そのものよりも顧客の課題解決と価値の実現にやりがいを感じる人には、エンジニアやマネージャー以外にどんなキャリアが考えられますか？',
              },
              relatedIds: ['choice-other'],
            },
            {
              id: 'q-2',
              label: '★ 2. 技術力と信頼',
              sublabel: '求められる技術理解の水準',
              accent: 'rose',
              part: '1',
              priority: true,
              badge: '優先質問',
              sections: [
                {
                  kind: 'quote',
                  title: '2. 技術力と信頼（優先質問）',
                  text: '技術的に優秀なエンジニアをマネジメントする人には、どの水準の技術的理解が求められると思いますか？',
                },
              ],
              copyText: {
                label: '質問2をコピー',
                text: '技術的に優秀なエンジニアをマネジメントする人には、どの水準の技術的理解が求められると思いますか？',
              },
              relatedIds: ['challenge-tech', 'tactics-p1'],
            },
            {
              id: 'q-3',
              label: '★ 3. 仕事の実態',
              sublabel: 'EM・PdM・事業側の違い',
              accent: 'rose',
              part: '1',
              priority: true,
              badge: '優先質問',
              sections: [
                {
                  kind: 'quote',
                  title: '3. 仕事の実態（優先質問）',
                  text: 'エンジニアリングマネージャー、PdM、事業側の役割では、課題設定・意思決定・組織づくりへの関与がどう違いますか？',
                },
              ],
              copyText: {
                label: '質問3をコピー',
                text: 'エンジニアリングマネージャー、PdM、事業側の役割では、課題設定・意思決定・組織づくりへの関与がどう違いますか？',
              },
              relatedIds: ['choice-mgmt', 'choice-other', 'tactics-p1'],
            },
            {
              id: 'q-4',
              label: '4. キャリアの広がり',
              sublabel: '他職種へ進む人の共通点',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  title: '4. キャリアの広がり',
                  text: 'エンジニアとして入社した後に、人事・データサイエンス・営業など異なる職種へ進む人には、どんな共通点がありますか？',
                },
              ],
              copyText: {
                label: '質問4をコピー',
                text: 'エンジニアとして入社した後に、人事・データサイエンス・営業など異なる職種へ進む人には、どんな共通点がありますか？',
              },
              relatedIds: ['other-2'],
            },
            {
              id: 'q-5',
              label: '5. 今から積むべき経験',
              sublabel: '若手エンジニア期の優先事項',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  title: '5. 今から積むべき経験',
                  text: '将来の選択肢を広く持つために、若手エンジニアのうちに優先して経験しておくべきことは何でしょうか？',
                },
              ],
              copyText: {
                label: '質問5をコピー',
                text: '将来の選択肢を広く持つために、若手エンジニアのうちに優先して経験しておくべきことは何でしょうか？',
              },
              relatedIds: ['script-5'],
            },
            {
              id: 'q-6',
              label: '★ 6. 自分の強みの活かし方',
              sublabel: '対人理解×客観的判断基準',
              accent: 'rose',
              part: '1',
              priority: true,
              badge: '優先質問',
              sections: [
                {
                  kind: 'quote',
                  title: '6. 自分の強みの活かし方（優先質問）',
                  text: '相手の感情を汲み取りつつ、客観的な判断基準でチームを前に進めることに手応えがあります。この強みはどんな役割で活きると思いますか？',
                },
              ],
              copyText: {
                label: '質問6をコピー',
                text: '相手の感情を汲み取りつつ、客観的な判断基準でチームを前に進めることに手応えがあります。この強みはどんな役割で活きると思いますか？',
              },
              relatedIds: ['exp-team', 'strength-bg', 'review-2', 'tactics-p1'],
            },
            {
              id: 'q-7',
              label: '7. 現時点の仮説へのFB',
              sublabel: 'マネジメント合理性の見落とし',
              accent: 'rose',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  title: '7. 現時点の仮説へのFB',
                  text: '自分はマネジメントが価値を最大化する合理的な選択肢だと考えていますが、この考え方に見落としている点はありますか？',
                },
              ],
              copyText: {
                label: '質問7をコピー',
                text: '自分はマネジメントが価値を最大化する合理的な選択肢だと考えていますが、この考え方に見落としている点はありますか？',
              },
              relatedIds: ['choice-mgmt', 'review-1'],
            },
          ],
        },
      ],
    },
    {
      id: 'branch-1on1-review',
      side: 'right',
      label: '1on1の実践と客観レビュー',
      sublabel: '第1部 §8 ＆ 第2部 §1, §2',
      accent: 'moss',
      part: 'both',
      badge: '第1部§8 / 第2部',
      sections: [
        {
          kind: 'paragraph',
          title: '1on1本番での伝え方と客観フィードバック',
          text: '第1部§8の「1on1で伝える話し方の例」と、第2部全体の「客観的レビュー（強み・一貫性）」「1on1本番を実りあるものにする活用ポイント」をまとめています。',
        },
      ],
      relatedIds: ['core-one-liner', 'mentor-questions'],
      children: [
        {
          id: 'script-overview',
          label: '1on1で伝える話し方の例',
          sublabel: '第1部 §8（6段落全文）',
          accent: 'moss',
          part: '1',
          badge: '第1部 / コピー可',
          sections: [
            {
              kind: 'quote',
              title: '8. 1on1で伝える話し方の例',
              text: [
                '自分は、誰かの抱えている課題を解決して、その人の体験が良くなったと実感できることに一番やりがいを感じます。たとえば韓国の友人との言葉の壁を解消するためにDiscordのリアルタイム翻訳Botを作った経験や、インターンで自分の関わったプロダクトへのユーザーの反応を見られた経験が印象に残っています。',
                'そのため、実装すること自体に強くこだわっているわけではなく、課題の発見や解決策の検討、チームでの実現なども含めて、結果としてより大きな価値を生み出せる役割を担いたいと思っています。',
                '新卒では、これまでの経験やスキルを活かせるエンジニアを志望しています。一方、長期的には、技術とビジネスの両方を理解した上で、専門性の高い人たちの力を引き出せるマネジメントにも魅力を感じています。ただ、それが絶対の目標というわけではありません。',
                'また、過去に不登校だった経験もあってか、相手が何に悩んでいるのか、どんなことを負担に感じているのかを察することは、自分の強みだと感じています。実際に別のインターンのチーム開発では、技術力の高いメンバーのやりたいことが対立して進捗が止まった際に、意向を整理し、工数や期待できる価値を比較する判断基準を示して、納得感を持って優先順位を決められるようにしました。結果としてチームの目標を達成できた経験があります。',
                'こうした対人理解と合理的な判断を組み合わせる強みも、チームの価値を高めるために活かせるのではないかと考えています。',
                'まだ自分にとって最も適したキャリアが何なのかは模索中です。今の考え方を踏まえて、ほかにどのような職種やキャリアの選択肢があり得るのか、またそのために今からどのような経験を積むべきか、意見を伺いたいです。',
              ].join('\n\n'),
            },
          ],
          copyText: {
            label: '話し方の例をコピー',
            text: [
              '自分は、誰かの抱えている課題を解決して、その人の体験が良くなったと実感できることに一番やりがいを感じます。たとえば韓国の友人との言葉の壁を解消するためにDiscordのリアルタイム翻訳Botを作った経験や、インターンで自分の関わったプロダクトへのユーザーの反応を見られた経験が印象に残っています。',
              'そのため、実装すること自体に強くこだわっているわけではなく、課題の発見や解決策の検討、チームでの実現なども含めて、結果としてより大きな価値を生み出せる役割を担いたいと思っています。',
              '新卒では、これまでの経験やスキルを活かせるエンジニアを志望しています。一方、長期的には、技術とビジネスの両方を理解した上で、専門性の高い人たちの力を引き出せるマネジメントにも魅力を感じています。ただ、それが絶対の目標というわけではありません。',
              'また、過去に不登校だった経験もあってか、相手が何に悩んでいるのか、どんなことを負担に感じているのかを察することは、自分の強みだと感じています。実際に別のインターンのチーム開発では、技術力の高いメンバーのやりたいことが対立して進捗が止まった際に、意向を整理し、工数や期待できる価値を比較する判断基準を示して、納得感を持って優先順位を決められるようにしました。結果としてチームの目標を達成できた経験があります。',
              'こうした対人理解と合理的な判断を組み合わせる強みも、チームの価値を高めるために活かせるのではないかと考えています。',
              'まだ自分にとって最も適したキャリアが何なのかは模索中です。今の考え方を踏まえて、ほかにどのような職種やキャリアの選択肢があり得るのか、またそのために今からどのような経験を積むべきか、意見を伺いたいです。',
            ].join('\n\n'),
          },
          relatedIds: ['core-one-liner', 'tactics-p3'],
          children: [
            {
              id: 'script-1',
              label: '導入：課題解決・体験向上＋原体験①②',
              accent: 'moss',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: '自分は、誰かの抱えている課題を解決して、その人の体験が良くなったと実感できることに一番やりがいを感じます。たとえば韓国の友人との言葉の壁を解消するためにDiscordのリアルタイム翻訳Botを作った経験や、インターンで自分の関わったプロダクトへのユーザーの反応を見られた経験が印象に残っています。',
                },
              ],
            },
            {
              id: 'script-2',
              label: '立場：実装に固執せず大きな価値の役割へ',
              accent: 'moss',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: 'そのため、実装すること自体に強くこだわっているわけではなく、課題の発見や解決策の検討、チームでの実現なども含めて、結果としてより大きな価値を生み出せる役割を担いたいと思っています。',
                },
              ],
            },
            {
              id: 'script-3',
              label: 'キャリア像：新卒エンジニア→長期的管理職',
              accent: 'moss',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: '新卒では、これまでの経験やスキルを活かせるエンジニアを志望しています。一方、長期的には、技術とビジネスの両方を理解した上で、専門性の高い人たちの力を引き出せるマネジメントにも魅力を感じています。ただ、それが絶対の目標というわけではありません。',
                },
              ],
            },
            {
              id: 'script-4',
              label: '強みと根拠：不登校経験×定量比較で対立整理',
              accent: 'moss',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: 'また、過去に不登校だった経験もあってか、相手が何に悩んでいるのか、どんなことを負担に感じているのかを察することは、自分の強みだと感じています。実際に別のインターンのチーム開発では、技術力の高いメンバーのやりたいことが対立して進捗が止まった際に、意向を整理し、工数や期待できる価値を比較する判断基準を示して、納得感を持って優先順位を決められるようにしました。結果としてチームの目標を達成できた経験があります。\n\nこうした対人理解と合理的な判断を組み合わせる強みも、チームの価値を高めるために活かせるのではないかと考えています。',
                },
              ],
            },
            {
              id: 'script-5',
              label: '相談：他職種の選択肢と今から積む経験',
              accent: 'moss',
              part: '1',
              sections: [
                {
                  kind: 'quote',
                  text: 'まだ自分にとって最も適したキャリアが何なのかは模索中です。今の考え方を踏まえて、ほかにどのような職種やキャリアの選択肢があり得るのか、またそのために今からどのような経験を積むべきか、意見を伺いたいです。',
                },
              ],
              relatedIds: ['q-1', 'q-5'],
            },
          ],
        },
        {
          id: 'review-strengths',
          label: '客観的レビュー：優れている点',
          sublabel: '第2部 §1（強み・一貫性4点）',
          accent: 'moss',
          part: '2',
          badge: '第2部',
          sections: [
            {
              kind: 'paragraph',
              title: '第2部 1. この整理の優れている点（強み・一貫性）',
              text: '第1部のキャリア観の整理を客観的に評価した4つの強み・一貫性のポイントです。',
            },
          ],
          children: [
            {
              id: 'review-1',
              label: '① 「管理職志向」から「価値最大化手段」へ昇華',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: '① 「管理職になりたい」から「価値最大化のための手段」への昇華',
                  text: '役職や職種を目的にせず、「誰かの課題が解決され、価値が届くこと」を軸に据え、管理職はそのための有力な選択肢の一つと位置づけられています。この整理によって、「手段を選ばないこと」と「管理職志向」の間の論理的な矛盾がきれいに解消されています。',
                },
              ],
              relatedIds: ['core-conclusion-3', 'mgmt-reserve', 'open-5'],
            },
            {
              id: 'review-2',
              label: '② 「共感 × 合理的な判断基準」という武器の言語化',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: '② 「共感 × 合理的な判断基準」という具体的な武器の言語化',
                  text: 'チーム開発のエピソードにおいて、単に意見を折衷するのではなく、各自の希望を汲み取ったうえで「工数と期待できる価値を定量的な観点で比較」し、納得感を持って優先順位を決めた点が具体化されています。専門性の高いエンジニアは感情論だけでは動きにくいからこそ、対人理解と客観的基準を両立できた経験は、現場のマネージャーやPdMに求められる資質そのものです。',
                },
              ],
              relatedIds: ['exp-team', 'str-3', 'q-6'],
            },
            {
              id: 'review-3',
              label: '③ 原体験④の誠実で的確な位置づけ',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: '③ 原体験④（不登校経験と対人理解）の誠実で的確な位置づけ',
                  text: '過去の不登校経験から、相手の表面に出ていない負担や悩みを想像しやすいと感じている点を、「人が好きだから」ではなく「チームの協働と成果につなげられる可能性」として整理できています。また、経験と強みの因果関係を断定しすぎず、本人が感じているつながりとして表現しているバランス感覚も非常に優れています。',
                },
              ],
              relatedIds: ['exp-school', 'str-1'],
            },
            {
              id: 'review-4',
              label: '④ メタ認知と留保のバランス',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: '④ メタ認知と留保のバランス',
                  text: '報酬面やLLMの進化に対する不安といった本音を隠さず整理しつつも、「管理職ならAIの影響を受けないとは限らない」「共感力とマネジメント能力は同一ではない」「まだ断定しない」と一歩引いて客観視できており、メンターから見ても非常に誠実で対話しやすいスタンスになっています。',
                },
              ],
              relatedIds: ['open-points', 'mgmt-real-2', 'ch-ppl-3'],
            },
          ],
        },
        {
          id: 'tactics-1on1',
          label: '1on1本番の活用ポイント',
          sublabel: '第2部 §2（3つの実践ポイント）',
          accent: 'moss',
          part: '2',
          badge: '第2部',
          sections: [
            {
              kind: 'paragraph',
              title: '第2部 2. 1on1本番をさらに実りあるものにするための活用ポイント',
              text: '限られた1on1の時間（30分〜1時間）で対話を深めるための3つの実践ポイントです。',
            },
          ],
          children: [
            {
              id: 'tactics-p1',
              label: 'ポイント① 質問は②③⑥の2〜3個に絞って優先順位',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: 'ポイント①：質問は「絶対に聞きたい2〜3個」に優先順位をつけておく',
                  text: 'セクション9の質問はどれも鋭いですが、1on1が30分〜1時間だとすべてを深掘りするのは時間的に厳しくなりがちです。特に今のモヤモヤや強みに直結する以下の3つを軸にし、残りは話の流れで聞く予備にしておくと議論が深まります。',
                },
                {
                  kind: 'list',
                  items: [
                    '② 技術力と信頼（どの水準の技術的理解が求められるか）',
                    '③ 仕事の実態（EM、PdM、事業側の関与の違い）',
                    '⑥ 自分の強みの活かし方（対人理解×客観的判断基準がどんな役割で活きるか）',
                  ],
                },
              ],
              relatedIds: ['q-2', 'q-3', 'q-6'],
            },
            {
              id: 'tactics-p2',
              label: 'ポイント② 感謝やレビューが見えにくい領域も話題に',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: 'ポイント②：「感謝やレビューが見えにくい領域」への感覚も話題に出してみる',
                  text: 'セクション7にある「感謝やレビューがない状況でも同じ喜びを感じるかはまだ分からない」という気づきは、今後の配属やキャリア（ユーザーに近いプロダクト側か、基盤・インフラ側か）を選ぶ上で本質的な分岐点になります。ここをそのままメンターにぶつけてみると、現場ならではのリアルな視点が返ってくるはずです。',
                },
              ],
              relatedIds: ['open-2', 'exp-media'],
            },
            {
              id: 'tactics-p3',
              label: 'ポイント③ 冒頭は一文・結論で区切りキャッチボール',
              accent: 'moss',
              part: '2',
              sections: [
                {
                  kind: 'paragraph',
                  title: 'ポイント③：冒頭の共有は「会話のキャッチボール」を意識して区切る',
                  text: 'セクション8の「話し方の例」は内容が充実しているため、一気にすべて話し切るよりも、まずはセクション10の「一文で伝えるなら」や結論部分を共有し、メンターの反応を見ながら原体験③・④を補足していく形にすると、より自然な対話になりやすいです。',
                },
              ],
              relatedIds: ['core-one-liner', 'script-overview', 'exp-team', 'exp-school'],
            },
          ],
        },
      ],
    },
  ],
};
