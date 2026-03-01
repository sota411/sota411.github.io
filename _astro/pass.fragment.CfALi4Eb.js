import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
const e = "passPixelShader",
  a = `varying vec2 vUV;uniform sampler2D textureSampler;
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) 
{gl_FragColor=texture2D(textureSampler,vUV);}`;
r.ShadersStore[e] || (r.ShadersStore[e] = a);
const S = {
  name: e,
  shader: a
};
export {
  S as passPixelShader
};