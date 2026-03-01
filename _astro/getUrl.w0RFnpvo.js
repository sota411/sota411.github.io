import {
  g as d
}
from "./_commonjsHelpers.CqkleIqs.js";
var c = {
    exports: {

    }

  },
  i = {

  };
/**
 * @license React
 * react-jsx-runtime.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var p;

function v() {
  if (p) return i;
  p = 1;
  var r = Symbol.for("react.transitional.element"),
    o = Symbol.for("react.fragment");

  function e(u, s, t) {
    var n = null;
    if (t !== void 0 && (n = "" + t), s.key !== void 0 && (n = "" + s.key), "key" in s) {
      t = {

      };
      for (var a in s) a !== "key" && (t[a] = s[a])
    } else t = s;
    return s = t.ref, {
      $$typeof: r,
      type: u,
      key: n,
      ref: s !== void 0 ? s : null,
      props: t
    }

  }
  return i.Fragment = o, i.jsx = e, i.jsxs = e, i
}
var f;

function $() {
  return f || (f = 1, c.exports = v()), c.exports
}
var h = $(),
  l = {
    exports: {

    }

  };
/*!
	Copyright (c) 2018 Jed Watson.
	Licensed under the MIT License (MIT), see
	http://jedwatson.github.io/classnames
*/
var x;

function R() {
  return x || (x = 1, (function(r) {
    (function() {
      var o = {

        }
        .hasOwnProperty;

      function e() {
        for (var t = "", n = 0; n < arguments.length; n++) {
          var a = arguments[n];
          a && (t = s(t, u(a)))
        }
        return t
      }

      function u(t) {
        if (typeof t == "string" || typeof t == "number") return t;
        if (typeof t != "object") return "";
        if (Array.isArray(t)) return e.apply(null, t);
        if (t.toString !== Object.prototype.toString && !t.toString.toString().includes("[native code]")) return t.toString();
        var n = "";
        for (var a in t) o.call(t, a) && t[a] && (n = s(n, a));
        return n
      }

      function s(t, n) {
        return n ? t ? t + " " + n : t + n : t
      }
      r.exports ? (e.default = e, r.exports = e) : window.classNames = e
    })()
  })(l)), l.exports
}
var S = R();
const j = d(S),
  m = r => {
    r || (r = "");
    const o = "/".replace(/\/+$/, "") + "/",
      e = r.replace(/^\/+/, "").replace(/\/+$/, "");
    return e ? `${o}${e}/` : o
  },
  _ = r => {
    r || (r = "");
    const e = r.replace(/^\/+/, "").replace(/\/+$/, ""),
      u = "/".replace(/\/+$/, "");
    return e ? `${u}/${e}` : u
  },
  y = r => {
    const o = new Date(r),
      e = o.getFullYear(),
      u = String(o.getMonth() + 1).padStart(2, "0"),
      s = String(o.getDate()).padStart(2, "0");
    return `${e}.${u}.${s}`
  },
  P = r => {
    const o = r?.acf?.external_url;
    return o && /^https?:\/\//.test(o) ? o : m(`/works/${r?.post_name}`)
  },
  T = r => m(`/news/${r?.terms.category[0]?.slug}/${r?.ID}`);
export {
  P as a, j as c, y as f, T as g, h as j, _ as p
};