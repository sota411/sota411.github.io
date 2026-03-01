import {
  a3 as l,
  a4 as i,
  a1 as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends l {
  constructor(a) {
    super(a), this.config = a, this.value = this.registerDataOutput("value", i, a.initialValue)
  }
  _updateOutputs(a) {
    const e = this.config.variable;
    a.hasVariable(e) && this.value.setValue(a.getVariable(e), a)
  }
  serialize(a) {
    super.serialize(a), a.config.variable = this.config.variable
  }
  getClassName() {
    return "FlowGraphGetVariableBlock"
  }

}
r("FlowGraphGetVariableBlock", s);
export {
  s as FlowGraphGetVariableBlock
};