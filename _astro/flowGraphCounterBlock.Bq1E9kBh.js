import {
  a8 as a,
  a6 as i,
  a1 as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class u extends a {
  constructor(t) {
    super(t), this.count = this.registerDataOutput("count", i), this.reset = this._registerSignalInput("reset")
  }
  _execute(t, s) {
    if (s === this.reset) {
      t._setExecutionVariable(this, "count", 0), this.count.setValue(0, t);
      return
    }
    const e = t._getExecutionVariable(this, "count", 0) + 1;
    t._setExecutionVariable(this, "count", e), this.count.setValue(e, t), this.out._activateSignal(t)
  }
  getClassName() {
    return "FlowGraphCallCounterBlock"
  }

}
r("FlowGraphCallCounterBlock", u);
export {
  u as FlowGraphCallCounterBlock
};