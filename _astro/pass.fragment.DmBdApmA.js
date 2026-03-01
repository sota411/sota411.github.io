import {
  S as r
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
const e = "passPixelShader",
  t = `varying vUV: vec2f;var textureSamplerSampler: sampler;var textureSampler: texture_2d<f32>;
#define CUSTOM_FRAGMENT_DEFINITIONS
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {fragmentOutputs.color=textureSample(textureSampler,textureSamplerSampler,input.vUV);}`;
r.ShadersStoreWGSL[e] || (r.ShadersStoreWGSL[e] = t);
const p = {
  name: e,
  shader: t
};
export {
  p as passPixelShaderWGSL
};