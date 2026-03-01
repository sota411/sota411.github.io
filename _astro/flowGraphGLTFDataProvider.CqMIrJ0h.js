import {
  a3 as i,
  a4 as t
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class u extends i {
  constructor(s) {
    super();
    const o = s.glTF,
      r = o.animations?.map(a => a._babylonAnimationGroup) || [];
    this.animationGroups = this.registerDataOutput("animationGroups", t, r);
    const n = o.nodes?.map(a => a._babylonTransformNode) || [];
    this.nodes = this.registerDataOutput("nodes", t, n)
  }
  getClassName() {
    return "FlowGraphGLTFDataProvider"
  }

}
export {
  u as FlowGraphGLTFDataProvider
};