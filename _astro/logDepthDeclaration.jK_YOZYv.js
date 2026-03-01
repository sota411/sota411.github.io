import {
  S as e
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
const a = "mainUVVaryingDeclaration",
  r = `#ifdef MAINUV{X}
varying vec2 vMainUV{X};
#endif
`;
e.IncludesShadersStore[a] || (e.IncludesShadersStore[a] = r);
const n = "logDepthDeclaration",
  t = `#ifdef LOGARITHMICDEPTH
uniform float logarithmicDepthConstant;varying float vFragmentDepth;
#endif
`;
e.IncludesShadersStore[n] || (e.IncludesShadersStore[n] = t);