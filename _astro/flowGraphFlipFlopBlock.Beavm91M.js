import {
  ar as t,
  a7 as l,
  a1 as i
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends t {
  constructor(a) {
    super(a), this.onOn = this._registerSignalOutput("onOn"), this.onOff = this._registerSignalOutput("onOff"), this.value = this.registerDataOutput("value", l)
  }
  _execute(a, r) {
    let e = a._getExecutionVariable(this, "value", typeof this.config?.startValue == "boolean" ? !this.config.startValue : !1);
    e = !e, a._setExecutionVariable(this, "value", e), this.value.setValue(e, a), e ? this.onOn._activateSignal(a) : this.onOff._activateSignal(a)
  }
  getClassName() {
    return "FlowGraphFlipFlopBlock"
  }

}
i("FlowGraphFlipFlopBlock", s);
export {
  s as FlowGraphFlipFlopBlock
};