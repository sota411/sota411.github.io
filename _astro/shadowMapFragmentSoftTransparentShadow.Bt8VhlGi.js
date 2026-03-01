import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
const a = "shadowMapFragmentSoftTransparentShadow",
  o = `#if SM_SOFTTRANSPARENTSHADOW==1
if ((bayerDither8(floor(((fragmentInputs.position.xy)%(8.0)))))/64.0>=uniforms.softTransparentShadowSM.x*alpha) {discard;}
#endif
`;
r.IncludesShadersStoreWGSL[a] || (r.IncludesShadersStoreWGSL[a] = o);
const S = {
  name: a,
  shader: o
};
export {
  S as shadowMapFragmentSoftTransparentShadowWGSL
};