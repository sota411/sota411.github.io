import {
  aS as l,
  aT as t,
  aU as d
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class f {
  constructor() {
    this.supportCascades = !1
  }
  loadCubeData(o, a, p, i, n) {
    if (Array.isArray(o)) return;
    const e = l(o);
    if (e) {
      a.width = e.width, a.height = e.width;
      try {
        t(a, e), d(a, o, e).then(() => {
          a.isReady = !0, a.onLoadedObservable.notifyObservers(a), a.onLoadedObservable.clear(), i && i()
        }, s => {
          n?.("Can not upload environment levels", s)
        })
      } catch (s) {
        n?.("Can not upload environment file", s)
      }

    } else n && n("Can not parse the environment file", null)
  }
  loadData() {
    throw ".env not supported in 2d."
  }

}
export {
  f as _ENVTextureLoader
};