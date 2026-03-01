import {
  ag as n,
  a6 as h,
  a4 as r,
  al as i,
  a1 as a
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class o extends n {
  constructor(t) {
    super(t), this.type = "PointerOut", this.pointerId = this.registerDataOutput("pointerId", h), this.targetMesh = this.registerDataInput("targetMesh", r, t?.targetMesh), this.meshOutOfPointer = this.registerDataOutput("meshOutOfPointer", r)
  }
  _executeEvent(t, e) {
    const s = this.targetMesh.getValue(t);
    return this.meshOutOfPointer.setValue(e.mesh, t), this.pointerId.setValue(e.pointerId, t), !(e.over && i(e.mesh, s)) && (e.mesh === s || i(e.mesh, s)) ? (this._execute(t), !this.config?.stopPropagation) : !0
  }
  _preparePendingTasks(t) {

  }
  _cancelPendingTasks(t) {

  }
  getClassName() {
    return "FlowGraphPointerOutEventBlock"
  }

}
a("FlowGraphPointerOutEventBlock", o);
export {
  o as FlowGraphPointerOutEventBlock
};