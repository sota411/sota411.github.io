import {
  ag as a,
  a6 as i,
  a1 as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends a {
  constructor() {
    super(), this.type = "SceneBeforeRender", this.timeSinceStart = this.registerDataOutput("timeSinceStart", i), this.deltaTime = this.registerDataOutput("deltaTime", i)
  }
  _preparePendingTasks(e) {

  }
  _executeEvent(e, t) {
    return this.timeSinceStart.setValue(t.timeSinceStart, e), this.deltaTime.setValue(t.deltaTime, e), this._execute(e), !0
  }
  _cancelPendingTasks(e) {

  }
  getClassName() {
    return "FlowGraphSceneTickEventBlock"
  }

}
r("FlowGraphSceneTickEventBlock", s);
export {
  s as FlowGraphSceneTickEventBlock
};