import {
  ar as a,
  a7 as e,
  a1 as i
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends a {
  constructor(t) {
    super(t), this.condition = this.registerDataInput("condition", e), this.onTrue = this._registerSignalOutput("onTrue"), this.onFalse = this._registerSignalOutput("onFalse")
  }
  _execute(t) {
    this.condition.getValue(t) ? this.onTrue._activateSignal(t) : this.onFalse._activateSignal(t)
  }
  getClassName() {
    return "FlowGraphBranchBlock"
  }

}
i("FlowGraphBranchBlock", s);
export {
  s as FlowGraphBranchBlock
};