import {
  a3 as r,
  a6 as u,
  aA as a,
  a4 as c,
  aL as h,
  a1 as g
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class l extends r {
  constructor(t) {
    super(t), this.config = t, this._easingFunctions = {

    }, this.mode = this.registerDataInput("mode", u, 0), this.controlPoint1 = this.registerDataInput("controlPoint1", a), this.controlPoint2 = this.registerDataInput("controlPoint2", a), this.easingFunction = this.registerDataOutput("easingFunction", c)
  }
  _updateOutputs(t) {
    const e = this.mode.getValue(t),
      s = this.controlPoint1.getValue(t),
      i = this.controlPoint2.getValue(t);
    if (e === void 0) return;
    const n = `${e}-${s.x}-${s.y}-${i.x}-${i.y}`;
    if (!this._easingFunctions[n]) {
      const o = new h(s.x, s.y, i.x, i.y);
      o.setEasingMode(e), this._easingFunctions[n] = o
    }
    this.easingFunction.setValue(this._easingFunctions[n], t)
  }
  getClassName() {
    return "FlowGraphBezierCurveEasing"
  }

}
g("FlowGraphBezierCurveEasing", l);
export {
  l as FlowGraphBezierCurveEasingBlock
};