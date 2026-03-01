import {
  a3 as s,
  a7 as i,
  a4 as a,
  a1 as e
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class n extends s {
  constructor(t) {
    super(t), this.condition = this.registerDataInput("condition", i), this.onTrue = this.registerDataInput("onTrue", a), this.onFalse = this.registerDataInput("onFalse", a), this.output = this.registerDataOutput("output", a)
  }
  _updateOutputs(t) {
    const o = this.condition.getValue(t);
    this.output.setValue(o ? this.onTrue.getValue(t) : this.onFalse.getValue(t), t)
  }
  getClassName() {
    return "FlowGraphConditionalBlock"
  }

}
e("FlowGraphConditionalBlock", n);
export {
  n as FlowGraphConditionalDataBlock
};