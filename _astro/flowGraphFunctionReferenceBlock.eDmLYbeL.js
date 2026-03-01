import {
  a3 as o,
  aM as u,
  a4 as s,
  a1 as c
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class r extends o {
  constructor(t) {
    super(t), this.functionName = this.registerDataInput("functionName", u), this.object = this.registerDataInput("object", s), this.context = this.registerDataInput("context", s, null), this.output = this.registerDataOutput("output", s)
  }
  _updateOutputs(t) {
    const n = this.functionName.getValue(t),
      a = this.object.getValue(t),
      i = this.context.getValue(t);
    if (a && n) {
      const e = a[n];
      e && typeof e == "function" && this.output.setValue(e.bind(i), t)
    }

  }
  getClassName() {
    return "FlowGraphFunctionReference"
  }

}
c("FlowGraphFunctionReference", r);
export {
  r as FlowGraphFunctionReferenceBlock
};