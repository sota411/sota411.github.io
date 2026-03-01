import {
  a3 as s,
  aw as e,
  ax as o,
  a1 as u
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class l extends s {
  constructor(t) {
    super(t), this.config = t, this.output = this.registerDataOutput("output", e(t.value))
  }
  _updateOutputs(t) {
    this.output.setValue(this.config.value, t)
  }
  getClassName() {
    return "FlowGraphConstantBlock"
  }
  serialize(t = {

  }, a = o) {
    super.serialize(t), a("value", this.config.value, t.config)
  }

}
u("FlowGraphConstantBlock", l);
export {
  l as FlowGraphConstantBlock
};