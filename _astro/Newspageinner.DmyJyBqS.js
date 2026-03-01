import {
  j as s,
  c as g,
  g as x,
  f as u
}
from "./getUrl.w0RFnpvo.js";
import {
  r as o
}
from "./index.Cd_vQiNd.js";
import {
  C as _
}
from "./Pagination.CvtxqDBM.js";
import "./_commonjsHelpers.CqkleIqs.js";
const j = ({
    post: e,
    type: t = "",
    klass: d = "",
    h2: l = !1
  }) => {
    const i = ["Newspost", d];
    return t && i.push(`type-${t}`), s.jsx("article", {
      className: g(i),
      children: s.jsxs("a", {
        href: x(e),
        children: [s.jsx("div", {
          className: "img",
          children: s.jsx("picture", {
            children: s.jsx("img", {
              src: e?.thumbnail,
              alt: `${e?.post_title}のサムネイル`,
              role: "img",
              loading: "lazy"
            })
          })
        }), s.jsxs("div", {
          className: "right",
          children: [l ? s.jsx("h2", {
            dangerouslySetInnerHTML: {
              __html: e?.post_title
            }

          }) : s.jsx("h3", {
            dangerouslySetInnerHTML: {
              __html: e?.post_title
            }

          }), s.jsxs("div", {
            className: "right__info",
            children: [s.jsx("p", {
              className: "date",
              dangerouslySetInnerHTML: {
                __html: u(e?.post_date)
              }

            }), s.jsx("p", {
              className: "cat",
              children: e?.terms?.category[0]?.name
            })]
          })]
        })]
      })
    })
  },
  P = ({
    newsData: e
  }) => {
    const [t, d] = o.useState(e.posts), [l, i] = o.useState(e.posts), a = 10, [c, m] = o.useState(1);
    o.useEffect(() => {
      const n = Math.ceil(t.length / a);
      c > n && n > 0 && m(1);
      const r = (c - 1) * a,
        h = r + a;
      i(t.slice(r, h))
    }, [t, c, a]), o.useEffect(() => {
      m(1)
    }, [t]);
    const p = n => {
      const r = document.querySelector(".news__innerPosts");
      r?.classList.add("is-filtering"), setTimeout(() => {
        m(n), r?.classList.remove("is-filtering"), document.querySelector(".news__inner")?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        })
      }, 300)
    };
    return s.jsx(s.Fragment, {
      children: s.jsxs("div", {
        className: g(["news__inner"]),
        children: [s.jsx("div", {
          className: "news__innerPosts",
          children: l.length > 0 ? l?.map((n, r) => s.jsx(j, {
            post: n,
            klass: "type-small",
            h2: !0
          }, n?.ID)) : s.jsx("p", {
            children: "該当の記事が存在しません"
          })
        }), t.length > 0 && s.jsx(_, {
          total: Math.ceil(t.length / a),
          crnt: c,
          type: "btn",
          onclick: p
        })]
      })
    })
  };
export {
  P as Newspageinner
};