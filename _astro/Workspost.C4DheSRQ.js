import {
  j as e,
  c,
  p as h,
  a as k,
  f as j
}
from "./getUrl.w0RFnpvo.js";
import {
  r as l
}
from "./index.Cd_vQiNd.js";
import "./_commonjsHelpers.CqkleIqs.js";
const y = ({
    en: a = "",
    klass: s = "",
    tabindex: t = ""
  }) => e.jsx("div", {
    className: c(["Dottxt", s]),
    ...!t && {
      inert: !0
    },
    ...t && {
      tabIndex: parseInt(t, 10)
    },
    children: e.jsx("p", {
      dangerouslySetInnerHTML: {
        __html: a
      }

    })
  }),
  N = ({
    klass: a = ""
  }) => e.jsxs("div", {
    className: c(["Arrow", a]),
    children: [e.jsx("picture", {
      children: e.jsx("img", {
        src: h("/img/ico_arrow.svg"),
        alt: "",
        loading: "lazy"
      })
    }), e.jsx("picture", {
      children: e.jsx("img", {
        src: h("/img/ico_arrow.svg"),
        alt: "",
        loading: "lazy"
      })
    })]
  }),
  S = ({
    index: a = 0,
    post: s,
    type: t = "",
    klass: _ = "",
    a11y: g = {
      selection: {
        class: ""
      }

    },
    h2: p = !1
  }) => {
    const m = l.useRef(null),
      d = l.useRef(null),
      i = l.useRef(!1),
      u = ["Workspost", _];
    t && u.push(`type-${t}`);
    const o = [];
    s?.terms?.["works-cat-service"] && o.push(...s.terms["works-cat-service"]), s?.terms?.["works-cat-type"] && o.push(...s.terms["works-cat-type"]);
    const v = o.map(n => n.name);
    return l.useEffect(() => {
      const n = m.current,
        r = d.current;
      if (t === "" && r && (i.current = !1), !n || !r || !s?.acf?.tm) return;
      const f = () => {
        if (!i.current) {
          const x = r.getAttribute("data-src");
          x && (r.setAttribute("src", x), i.current = !0)
        }
        r.currentTime = 0, r.play()
      };
      return n.addEventListener("mouseenter", f), () => {
        n.removeEventListener("mouseenter", f)
      }

    }, [s?.acf?.tm, t]), e.jsx("article", {
      className: c(u),
      children: e.jsxs("a", {
        href: k(s),
        ref: m,
        "data-a11y-selection-class": c([g?.selection?.class, "type-no-pad"]),
        children: [(t === "" || t === "top-img") && e.jsx(e.Fragment, {
          children: e.jsx(y, {
            en: (a + 1).toString().padStart(2, "0"),
            klass: "color-only-white attr-txt-num"
          })
        }), e.jsxs("div", {
          className: "media",
          children: [e.jsx("picture", {
            children: e.jsx("img", {
              src: s?.thumbnail,
              alt: `${s?.post_title}のイメージ画像`,
              loading: "lazy"
            })
          }), s?.acf?.tm && e.jsx("video", {
            ref: d,
            "data-src": s.acf.tm.url,
            src: null,
            loop: !0,
            autoPlay: !0,
            playsInline: !0,
            muted: !0,
            inert: !0
          })]
        }), e.jsxs("div", {
          className: "block",
          children: [e.jsxs("div", {
            className: "block__ttl",
            children: [e.jsx("p", {
              className: "cp",
              dangerouslySetInnerHTML: {
                __html: s?.acf?.com || ""
              }

            }), p ? e.jsxs("h2", {
              children: [e.jsx("span", {
                dangerouslySetInnerHTML: {
                  __html: s?.acf?.fttl || s?.post_title || ""
                }

              }), e.jsx("span", {
                dangerouslySetInnerHTML: {
                  __html: s?.acf?.fttl || s?.post_title || ""
                },
                inert: !0
              })]
            }) : e.jsxs("h3", {
              children: [e.jsx("span", {
                dangerouslySetInnerHTML: {
                  __html: s?.acf?.fttl || s?.post_title || ""
                }

              }), e.jsx("span", {
                dangerouslySetInnerHTML: {
                  __html: s?.acf?.fttl || s?.post_title || ""
                },
                inert: !0
              })]
            })]
          }), e.jsx("div", {
            className: "block__dtags",
            children: e.jsx("p", {
              dangerouslySetInnerHTML: {
                __html: v.join('<span class="comma">,</span>')
              }

            })
          }), e.jsx("div", {
            className: "block__date",
            children: e.jsx("p", {
              dangerouslySetInnerHTML: {
                __html: j(s?.post_date).slice(0, 4)
              }

            })
          }), (t === "txt" || t === "txt-small") && e.jsx(N, {

          })]
        }), t === "top-img" && e.jsx("p", {
          className: "date",
          inert: !0,
          dangerouslySetInnerHTML: {
            __html: j(s?.post_date).slice(0, 4)
          }

        })]
      })
    })
  };
export {
  S as
  default
};