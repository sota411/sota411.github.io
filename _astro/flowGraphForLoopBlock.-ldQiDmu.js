import {
  a8 as h,
  a4 as o,
  a6 as u,
  as as p,
  au as n,
  at as t,
  a1 as d
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends h {
  constructor(e) {
    super(e), this.startIndex = this.registerDataInput("startIndex", o, 0), this.endIndex = this.registerDataInput("endIndex", o), this.step = this.registerDataInput("step", u, 1), this.index = this.registerDataOutput("index", p, new n(t(e?.initialIndex ?? 0))), this.executionFlow = this._registerSignalOutput("executionFlow"), this.completed = this._registerSignalOutput("completed"), this._unregisterSignalOutput("out")
  }
  _execute(e) {
    const l = t(this.startIndex.getValue(e)),
      a = this.step.getValue(e);
    let r = t(this.endIndex.getValue(e));
    for (let i = l; i < r && (this.index.setValue(new n(i), e), this.executionFlow._activateSignal(e), r = t(this.endIndex.getValue(e)), !(i > s.MaxLoopIterations * a)); i += a);
    this.config?.incrementIndexWhenLoopDone && this.index.setValue(new n(t(this.index.getValue(e)) + a), e), this.completed._activateSignal(e)
  }
  getClassName() {
    return "FlowGraphForLoopBlock"
  }

}
s.MaxLoopIterations = 1e3;
d("FlowGraphForLoopBlock", s);
export {
  s as FlowGraphForLoopBlock
};