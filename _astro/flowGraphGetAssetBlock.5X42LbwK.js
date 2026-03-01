import {
  a3 as p,
  a4 as t,
  au as u,
  at as s,
  ay as l,
  a1 as h
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class o extends p {
  constructor(e) {
    super(e), this.config = e, this.type = this.registerDataInput("type", t, e.type), this.value = this.registerDataOutput("value", t), this.index = this.registerDataInput("index", t, new u(s(e.index ?? -1)))
  }
  _updateOutputs(e) {
    const a = this.type.getValue(e),
      i = this.index.getValue(e),
      r = l(e.assetsContext, a, s(i), this.config.useIndexAsUniqueId);
    this.value.setValue(r, e)
  }
  getClassName() {
    return "FlowGraphGetAssetBlock"
  }

}
h("FlowGraphGetAssetBlock", o);
export {
  o as FlowGraphGetAssetBlock
};