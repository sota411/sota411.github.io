import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./helperFunctions.CP-oCG6d.js";
import "./_commonjsHelpers.CqkleIqs.js";
const e = "rgbdDecodePixelShader",
  o = `varying vec2 vUV;uniform sampler2D textureSampler;
#include<helperFunctions>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) 
{gl_FragColor=vec4(fromRGBD(texture2D(textureSampler,vUV)),1.0);}`;
r.ShadersStore[e] || (r.ShadersStore[e] = o);
const i = {
  name: e,
  shader: o
};
export {
  i as rgbdDecodePixelShader
};