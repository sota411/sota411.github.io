import {
  a3 as s,
  a4 as a,
  a6 as t,
  a1 as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class i extends s {
  constructor(e) {
    super(e), this.userVariables = this.registerDataOutput("userVariables", a), this.executionId = this.registerDataOutput("executionId", t)
  }
  _updateOutputs(e) {
    this.userVariables.setValue(e.userVariables, e), this.executionId.setValue(e.executionId, e)
  }
  serialize(e) {
    super.serialize(e)
  }
  getClassName() {
    return "FlowGraphContextBlock"
  }

}
r("FlowGraphContextBlock", i);
export {
  i as FlowGraphContextBlock
};