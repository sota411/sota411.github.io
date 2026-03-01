import {
  a8 as t,
  a4 as i,
  a1 as e
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class o extends t {
  constructor(a) {
    super(a), this.animationToPause = this.registerDataInput("animationToPause", i)
  }
  _execute(a) {
    this.animationToPause.getValue(a).pause(), this.out._activateSignal(a)
  }
  getClassName() {
    return "FlowGraphPauseAnimationBlock"
  }

}
e("FlowGraphPauseAnimationBlock", o);
export {
  o as FlowGraphPauseAnimationBlock
};