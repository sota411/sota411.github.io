import {
  a3 as a,
  a4 as e
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class l extends a {
  constructor(t) {
    super(t), this.config = t, this.executionFunction = this.registerDataInput("function", e), this.value = this.registerDataInput("value", e), this.result = this.registerDataOutput("result", e)
  }
  _updateOutputs(t) {
    const s = this.executionFunction.getValue(t),
      u = this.value.getValue(t);
    s && this.result.setValue(s(u, t), t)
  }
  getClassName() {
    return "FlowGraphCodeExecutionBlock"
  }

}
export {
  l as FlowGraphCodeExecutionBlock
};