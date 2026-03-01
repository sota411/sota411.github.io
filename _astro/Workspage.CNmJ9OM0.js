import {
  j as s,
  c as m,
  p as R
}
from "./getUrl.w0RFnpvo.js";
import {
  r as l
}
from "./index.Cd_vQiNd.js";
import O from "./Workspost.C4DheSRQ.js";
import {
  C as A
}
from "./Pagination.CvtxqDBM.js";
import "./_commonjsHelpers.CqkleIqs.js";
const u = {
    SELECTED_TERMS: "works-selectedTerms",
    CURRENT_PAGE: "works-crntPage",
    VIEW_MODE: "worksViewMode"
  },
  j = {
    "cat-service": [],
    "cat-type": []
  },
  k = [{
    name: "cat-service",
    label: "サービス",
    multipleSelection: !1
  }, {
    name: "cat-type",
    label: "タイプ",
    multipleSelection: !0
  }],
  w = 10,
  G = () => {
    try {
      const n = sessionStorage.getItem(u.SELECTED_TERMS),
        o = sessionStorage.getItem(u.CURRENT_PAGE);
      return {
        terms: n ? JSON.parse(n) : null,
        page: o ? Number(o) : null
      }

    } catch {
      return {
        terms: null,
        page: null
      }

    }

  },
  b = (n, o) => {
    sessionStorage.setItem(u.SELECTED_TERMS, JSON.stringify(n)), sessionStorage.setItem(u.CURRENT_PAGE, String(o))
  },
  U = () => {
    const n = new URLSearchParams(window.location.search);
    let o = !1;
    const c = {
      ...j
    };
    return k.forEach(({
      name: d
    }) => {
      const _ = n.get(d);
      _ && (o = !0, c[d] = _.split(",").map(Number))
    }), o ? c : null
  },
  D = () => {
    const n = U();
    if (n) return b(n, 1), {
      terms: n,
      page: 1
    };
    const {
      terms: o,
      page: c
    } = G();
    return o ? {
        terms: o,
        page: c ?? 1
      } :
      {
        terms: {
          ...j
        },
        page: 1
      }

  },
  $ = ({
    worksData: n
  }) => {
    const o = l.useRef(null),
      c = l.useRef(null),
      [d, _] = l.useState(!1),
      [a, C] = l.useState(j),
      [p, M] = l.useState(null),
      [g, E] = l.useState(1),
      P = l.useMemo(() => k.map(e => ({
        ...e,
        tax: n[e.name]
      })), [n]),
      S = l.useMemo(() => n.posts ? n.posts.filter(e => Object.entries(a).every(([t, r]) => {
        if (r.length === 0) return !0;
        const i = `works-${t}`,
          f = e.terms[i]?.map(h => h.term_id) || [];
        return r.every(h => f.includes(h))
      })) : [], [n.posts, a]),
      y = l.useMemo(() => {
        const e = (g - 1) * w,
          t = e + w;
        return S.slice(e, t)
      }, [S, g]),
      T = l.useMemo(() => Math.ceil(S.length / w), [S.length]);
    l.useEffect(() => {
      const {
        terms: e,
        page: t
      } = D();
      C(e), E(t);
      const r = localStorage.getItem(u.VIEW_MODE);
      M(r === "view" || r === "list" ? r : "view"), _(!0)
    }, []), l.useEffect(() => {
      d && g > T && T > 0 && (E(1), b(a, 1))
    }, [T, g, d, a]);
    const v = (e, t = 300) => {
        o.current?.classList.add("is-filtering"), setTimeout(() => {
          e(), o.current?.classList.remove("is-filtering")
        }, t)
      },
      I = e => {
        v(() => {
          E(e), b(a, e), c.current?.scrollIntoView({
            behavior: "smooth",
            block: "start"
          })
        })
      },
      N = (e, t, r) => {
        let i = [...a[e] || []];
        t === 0 ? i = [] : r ? i = i.includes(t) ? i.filter(h => h !== t) : [...i, t] : i = [t];
        const f = {
          ...a,
          [e]: i
        };
        v(() => {
          C(f), E(1), b(f, 1)
        })
      },
      L = e => {
        v(() => {
          M(e), localStorage.setItem(u.VIEW_MODE, e)
        }, 200)
      },
      x = (e, t) => {
        const r = a[e] || [];
        return t === 0 ? r.length === 0 : r.includes(t)
      },
      V = l.useMemo(() => [{
        txt: "View",
        al: "ビューモードに変更",
        mode: "view"
      }, {
        txt: "List",
        al: "リストモードに変更",
        mode: "list"
      }], []);
    return s.jsx(s.Fragment, {
      children: s.jsxs("div", {
        ref: c,
        className: m(["works__inner", {
          "view-mode-is-selected": p
        }]),
        children: [s.jsx("div", {
          className: "Taxs",
          children: P.map((e, t) => s.jsx("div", {
            className: m(["Taxs__tax", {
              "type-ms": e?.multipleSelection
            }]),
            role: "group",
            "aria-label": `${e.label}フィルター`,
            children: s.jsxs("div", {
              className: "Taxs__taxTerms",
              children: [s.jsxs("button", {
                type: "button",
                className: m(["Taxs__taxTermsTerm", {
                  "is-crnt": x(e.name, 0)
                }]),
                onClick: () => N(e.name, 0, e.multipleSelection),
                "aria-pressed": x(e.name, 0),
                "aria-label": "全ての項目を表示",
                children: [e?.multipleSelection && s.jsx("picture", {
                  className: "arrow",
                  inert: !0,
                  children: s.jsx("img", {
                    src: R("/img/ico_check.svg"),
                    alt: "",
                    loading: "lazy"
                  })
                }), s.jsx("p", {
                  children: "全て"
                })]
              }), e?.tax?.map((r, i) => s.jsxs("button", {
                type: "button",
                className: m(["Taxs__taxTermsTerm", {
                  "is-crnt": x(e.name, r.term_id)
                }]),
                onClick: () => N(e.name, r.term_id, e.multipleSelection),
                role: e.multipleSelection ? "checkbox" : "radio",
                "aria-checked": x(e.name, r.term_id),
                "aria-label": r?.name,
                children: [e?.multipleSelection && s.jsx("picture", {
                  className: "arrow",
                  inert: !0,
                  children: s.jsx("img", {
                    src: R("/img/ico_check.svg"),
                    alt: "",
                    loading: "lazy"
                  })
                }), s.jsx("p", {
                  children: r?.name
                })]
              }, i))]
            })
          }, t))
        }), s.jsxs("div", {
          className: "works__innerShowtype Colorbtns type-not-colors",
          children: [V.map(e => s.jsx("button", {
            type: "button",
            className: m(["Colorbtns__btn", {
              "is-active": p === e.mode
            }]),
            onClick: () => L(e.mode),
            "aria-pressed": p === e.mode,
            "aria-label": e.al,
            "data-color-mode": e.txt.toLowerCase(),
            children: s.jsx("p", {
              dangerouslySetInnerHTML: {
                __html: e.txt
              }

            })
          }, e.mode)), s.jsx("div", {
            className: "Colorbtns__bg"
          })]
        }), s.jsx("div", {
          className: "works__innerPosts",
          ref: o,
          children: y.length > 0 ? y.map((e, t) => s.jsx(O, {
            post: e,
            index: t,
            type: p === "list" ? "txt" : "",
            klass: m([{
              "type-card": p === "view"
            }]),
            h2: !0
          }, e.ID)) : s.jsx("p", {
            children: "該当の記事が存在しません"
          })
        }), S.length > 0 && s.jsx(A, {
          total: T,
          crnt: g,
          type: "btn",
          onclick: I
        })]
      })
    })
  };
export {
  $ as Workspage
};