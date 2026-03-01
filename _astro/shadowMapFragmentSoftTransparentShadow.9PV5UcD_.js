import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
const a = "shadowMapFragmentSoftTransparentShadow",
  o = `#if SM_SOFTTRANSPARENTSHADOW==1
if ((bayerDither8(floor(mod(gl_FragCoord.xy,8.0))))/64.0>=softTransparentShadowSM.x*alpha) discard;
#endif
`;
r.IncludesShadersStore[a] || (r.IncludesShadersStore[a] = o);
const S = {
  name: a,
  shader: o
};
export {
  S as shadowMapFragmentSoftTransparentShadow
};