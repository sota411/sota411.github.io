import {
  a8 as a,
  a7 as l,
  L as n,
  a1 as s
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class t extends a {
  constructor(i) {
    super(i), this.config = i, this.condition = this.registerDataInput("condition", l), this.executionFlow = this._registerSignalOutput("executionFlow"), this.completed = this._registerSignalOutput("completed"), this._unregisterSignalOutput("out")
  }
  _execute(i, r) {
    let e = this.condition.getValue(i);
    this.config?.doWhile && !e && this.executionFlow._activateSignal(i);
    let o = 0;
    for (; e;) {
      if (this.executionFlow._activateSignal(i), ++o, o >= t.MaxLoopCount) {
        n.Warn("FlowGraphWhileLoopBlock: Max loop count reached. Breaking.");
        break
      }
      e = this.condition.getValue(i)
    }
    this.completed._activateSignal(i)
  }
  getClassName() {
    return "FlowGraphWhileLoopBlock"
  }

}
t.MaxLoopCount = 1e3;
s("FlowGraphWhileLoopBlock", t);
export {
  t as FlowGraphWhileLoopBlock
};