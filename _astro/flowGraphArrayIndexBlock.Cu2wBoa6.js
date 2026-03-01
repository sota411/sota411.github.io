import {
  a3 as t,
  a4 as s,
  au as i,
  at as l,
  a1 as u
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class h extends t {
  constructor(a) {
    super(a), this.config = a, this.array = this.registerDataInput("array", s), this.index = this.registerDataInput("index", s, new i(-1)), this.value = this.registerDataOutput("value", s)
  }
  _updateOutputs(a) {
    const e = this.array.getValue(a),
      r = l(this.index.getValue(a));
    e && r >= 0 && r < e.length ? this.value.setValue(e[r], a) : this.value.setValue(null, a)
  }
  serialize(a) {
    super.serialize(a)
  }
  getClassName() {
    return "FlowGraphArrayIndexBlock"
  }

}
u("FlowGraphArrayIndexBlock", h);
export {
  h as FlowGraphArrayIndexBlock
};