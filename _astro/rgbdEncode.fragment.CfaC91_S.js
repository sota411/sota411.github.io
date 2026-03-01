import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./helperFunctions.x1idrN1i.js";
import "./_commonjsHelpers.CqkleIqs.js";
const e = "rgbdEncodePixelShader",
  t = `varying vUV: vec2f;var textureSamplerSampler: sampler;var textureSampler: texture_2d<f32>;
#include<helperFunctions>
#define CUSTOM_FRAGMENT_DEFINITIONS
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {fragmentOutputs.color=toRGBD(textureSample(textureSampler,textureSamplerSampler,input.vUV).rgb);}`;
r.ShadersStoreWGSL[e] || (r.ShadersStoreWGSL[e] = t);
const m = {
  name: e,
  shader: t
};
export {
  m as rgbdEncodePixelShaderWGSL
};