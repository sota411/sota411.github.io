import {
  S as e
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
const n = "mainUVVaryingDeclaration",
  r = `#ifdef MAINUV{X}
varying vMainUV{X}: vec2f;
#endif
`;
e.IncludesShadersStoreWGSL[n] || (e.IncludesShadersStoreWGSL[n] = r);
const a = "logDepthDeclaration",
  t = `#ifdef LOGARITHMICDEPTH
uniform logarithmicDepthConstant: f32;varying vFragmentDepth: f32;
#endif
`;
e.IncludesShadersStoreWGSL[a] || (e.IncludesShadersStoreWGSL[a] = t);