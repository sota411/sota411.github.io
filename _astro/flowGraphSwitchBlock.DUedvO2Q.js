import {
  ar as a,
  a4 as u,
  av as c,
  at as l,
  a1 as o
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class r extends a {
  constructor(t) {
    super(t), this.config = t, this.default = this._registerSignalOutput("default"), this._caseToOutputFlow = new Map, this.case = this.registerDataInput("case", u);
    const e = this.config.cases || [];
    for (const s of e) this._caseToOutputFlow.set(s, this._registerSignalOutput(`out_${s}`))
  }
  _execute(t, e) {
    const s = this.case.getValue(t);
    let i;
    c(s) ? i = this._getOutputFlowForCase(l(s)) : i = this._getOutputFlowForCase(s), i ? i._activateSignal(t) : this.default._activateSignal(t)
  }
  addCase(t) {
    this.config.cases.includes(t) || (this.config.cases.push(t), this._caseToOutputFlow.set(t, this._registerSignalOutput(`out_${t}`)))
  }
  removeCase(t) {
    if (!this.config.cases.includes(t)) return;
    const e = this.config.cases.indexOf(t);
    this.config.cases.splice(e, 1), this._caseToOutputFlow.delete(t)
  }
  _getOutputFlowForCase(t) {
    return this._caseToOutputFlow.get(t)
  }
  getClassName() {
    return "FlowGraphSwitchBlock"
  }
  serialize(t) {
    super.serialize(t), t.cases = this.config.cases
  }

}
o("FlowGraphSwitchBlock", r);
export {
  r as FlowGraphSwitchBlock
};