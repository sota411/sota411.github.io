import {
  a8 as t,
  as as i,
  at as s,
  a1 as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class n extends t {
  constructor(e) {
    super(e), this.delayIndex = this.registerDataInput("delayIndex", i)
  }
  _execute(e, c) {
    const a = s(this.delayIndex.getValue(e));
    if (a <= 0 || isNaN(a) || !isFinite(a)) return this._reportError(e, "Invalid delay index");
    const l = e._getGlobalContextVariable("pendingDelays", [])[a];
    l && l.dispose(), this.out._activateSignal(e)
  }
  getClassName() {
    return "FlowGraphCancelDelayBlock"
  }

}
r("FlowGraphCancelDelayBlock", n);
export {
  n as FlowGraphCancelDelayBlock
};