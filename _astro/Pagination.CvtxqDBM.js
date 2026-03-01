import {
  j as a
}
from "./getUrl.w0RFnpvo.js";
import "./index.Cd_vQiNd.js";
const d = i => {
  const l = (() => {
    const e = new Set;
    for (let t = 1; t <= Math.min(3, i.total); t++) e.add(t);
    for (let t = i.crnt - 2; t <= i.crnt + 2; t++) t >= 1 && t <= i.total && e.add(t);
    for (let t = Math.max(1, i.total - 2); t <= i.total; t++) e.add(t);
    return Array.from(e).sort((t, s) => t - s)
  })();
  return a.jsx("div", {
    className: "Pagination",
    children: a.jsx("div", {
      className: "Pagination__inner",
      children: l.map((e, t) => {
        const s = [];
        return t > 0 && e - l[t - 1] > 1 && s.push(a.jsx("div", {
          className: "points",
          children: a.jsx("p", {
            children: "…"
          })
        }, `points-${e}`)), i.type === "link" ? s.push(i.crnt === e ? a.jsx("div", {
          className: "num is-crnt",
          children: a.jsx("p", {
            children: e
          })
        }, e) : a.jsx("a", {
          className: "num",
          href: `${i.url}${e}/`,
          "aria-label": `${e}ページ目に移動`,
          children: a.jsx("p", {
            children: e
          })
        }, e)) : s.push(i.crnt === e ? a.jsx("div", {
          className: "num is-crnt",
          children: a.jsx("p", {
            children: e
          })
        }, e) : a.jsx("button", {
          className: "num",
          "aria-label": `${e}ページ目に移動`,
          onClick: () => i.onclick?.(e),
          children: a.jsx("p", {
            children: e
          })
        }, e)), s
      })
    })
  })
};
export {
  d as C
};