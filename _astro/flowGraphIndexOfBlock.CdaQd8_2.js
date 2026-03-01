import {
  a3 as i,
  a4 as t,
  as as o,
  au as s,
  a1 as h
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class l extends i {
  constructor(e) {
    super(e), this.config = e, this.object = this.registerDataInput("object", t), this.array = this.registerDataInput("array", t), this.index = this.registerDataOutput("index", o, new s(-1))
  }
  _updateOutputs(e) {
    const r = this.object.getValue(e),
      a = this.array.getValue(e);
    a && this.index.setValue(new s(a.indexOf(r)), e)
  }
  serialize(e) {
    super.serialize(e)
  }
  getClassName() {
    return "FlowGraphIndexOfBlock"
  }

}
h("FlowGraphIndexOfBlock", l);
export {
  l as FlowGraphIndexOfBlock
};