const __vite__mapDeps = (i, m = __vite__mapDeps, d = (m.f || (m.f = ["_astro/openpbr.vertex.CjoHWqC-.js", "_astro/Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js", "_astro/_commonjsHelpers.CqkleIqs.js", "_astro/openpbrUboDeclaration.BJB6SSw8.js", "_astro/meshUboDeclaration.D7BS71Jh.js", "_astro/logDepthVertex.DrOHx5y8.js", "_astro/logDepthDeclaration.CjJT7Car.js", "_astro/helperFunctions.x1idrN1i.js", "_astro/harmonicsFunctions.Ce-gFgNj.js", "_astro/clipPlaneVertex.CfqfEEsj.js", "_astro/instancesDeclaration.DIGTTMF1.js", "_astro/openpbr.fragment.DT8lSnjC.js", "_astro/oitFragment.BJGhBp0S.js", "_astro/pbrDebug.B9rnqG8y.js", "_astro/clipPlaneFragment.DTEJoged.js", "_astro/openpbr.vertex.DcsqZnDU.js", "_astro/logDepthVertex.0QC0_gRN.js", "_astro/openpbrUboDeclaration.ChG4eZYq.js", "_astro/meshUboDeclaration.Dos1dLax.js", "_astro/logDepthDeclaration.jK_YOZYv.js", "_astro/helperFunctions.CP-oCG6d.js", "_astro/harmonicsFunctions.TGSf1f3S.js", "_astro/openpbr.fragment.4BdwC6NG.js", "_astro/oitFragment.D-6LOfei.js", "_astro/pbrDebug.CHBCTXy0.js"]))) => i.map(i => d[i]);
import {
  I as Y,
  V as D,
  M as R,
  C as N,
  a as z,
  b as K,
  L as M,
  T as j,
  c as O,
  G as Q,
  P as B,
  d as w,
  e as P,
  f as Z,
  g as U,
  B as $,
  h as q,
  i as J,
  j as d,
  k as ee,
  l as te,
  m as se,
  n as ie,
  o as re,
  p as ae,
  q as oe,
  E as ne,
  H as le,
  r as he,
  s as ue,
  t as _e,
  u as Ae,
  v as Te,
  A as ce,
  w as k,
  x as fe,
  _ as b,
  y as pe,
  z as me,
  D as Ee,
  F as ge,
  J as Re,
  K as Se,
  N as Le,
  O as Ie,
  Q as Oe,
  U as Pe,
  R as de,
  W as ye,
  X as Ce,
  Y as i,
  Z as u,
  $ as A,
  a0 as T,
  a1 as Ne
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
const y = {
  effect: null,
  subMesh: null
};
class C {
  populateVectorFromLinkedProperties(t) {
    const e = t.dimension[0];
    for (const h in this.linkedProperties) {
      const r = this.linkedProperties[h],
        n = r.numComponents;
      if (e < n || r.targetUniformComponentOffset > e - n) {
        n == 1 ? M.Error(`Float property ${r.name} has an offset that is too large.`) : M.Error(`Vector${n} property ${r.name} won't fit in Vector${e} or has an offset that is too large.`);
        return
      }
      typeof r.value == "number" ? C._tmpArray[r.targetUniformComponentOffset] = r.value : r.value.toArray(C._tmpArray, r.targetUniformComponentOffset)
    }
    t.fromArray(C._tmpArray)
  }
  constructor(t, e) {
    this.linkedProperties = {

    }, this.name = t, this.numComponents = e
  }

}
C._tmpArray = [0, 0, 0, 0];
class f {
  constructor(t, e, h, r, n = 0) {
    this.targetUniformComponentNum = 4, this.targetUniformComponentOffset = 0, this.name = t, this.targetUniformName = h, this.defaultValue = e, this.value = e, this.targetUniformComponentNum = r, this.targetUniformComponentOffset = n
  }
  get numComponents() {
    return typeof this.defaultValue == "number" ? 1 : this.defaultValue.dimension[0]
  }

}
class p {
  get samplerName() {
    return this.samplerPrefix + "Sampler"
  }
  get samplerInfoName() {
    return "v" + this.samplerPrefix.charAt(0).toUpperCase() + this.samplerPrefix.slice(1) + "Infos"
  }
  get samplerMatrixName() {
    return this.samplerPrefix + "Matrix"
  }
  constructor(t, e, h) {
    this.value = null, this.samplerPrefix = "", this.textureDefine = "", this.name = t, this.samplerPrefix = e, this.textureDefine = h
  }

}
class Me extends Pe(de) {

}
class V extends Y(Me) {
  constructor(t) {
    super(t), this.NUM_SAMPLES = "0", this.REALTIME_FILTERING = !1, this.IBL_CDF_FILTERING = !1, this.VERTEXCOLOR = !1, this.BAKED_VERTEX_ANIMATION_TEXTURE = !1, this.VERTEXALPHA = !1, this.ALPHATEST = !1, this.DEPTHPREPASS = !1, this.ALPHABLEND = !1, this.ALPHA_FROM_BASE_COLOR_TEXTURE = !1, this.ALPHATESTVALUE = "0.5", this.PREMULTIPLYALPHA = !1, this.REFLECTIVITY_GAMMA = !1, this.REFLECTIVITYDIRECTUV = 0, this.SPECULARTERM = !1, this.LODBASEDMICROSFURACE = !0, this.METALLICWORKFLOW = !0, this.ROUGHNESSSTOREINMETALMAPALPHA = !1, this.ROUGHNESSSTOREINMETALMAPGREEN = !1, this.METALLNESSSTOREINMETALMAPBLUE = !1, this.AOSTOREINMETALMAPRED = !1, this.SPECULAR_WEIGHT_IN_ALPHA = !1, this.SPECULAR_WEIGHT_FROM_SPECULAR_COLOR_TEXTURE = !1, this.SPECULAR_ROUGHNESS_ANISOTROPY_FROM_TANGENT_TEXTURE = !1, this.COAT_ROUGHNESS_ANISOTROPY_FROM_TANGENT_TEXTURE = !1, this.USE_GLTF_STYLE_ANISOTROPY = !1, this.ENVIRONMENTBRDF = !1, this.ENVIRONMENTBRDF_RGBD = !1, this.NORMAL = !1, this.TANGENT = !1, this.OBJECTSPACE_NORMALMAP = !1, this.PARALLAX = !1, this.PARALLAX_RHS = !1, this.PARALLAXOCCLUSION = !1, this.NORMALXYSCALE = !0, this.ANISOTROPIC = !1, this.ANISOTROPIC_OPENPBR = !0, this.ANISOTROPIC_BASE = !1, this.ANISOTROPIC_COAT = !1, this.REFLECTION = !1, this.REFLECTIONMAP_3D = !1, this.REFLECTIONMAP_SPHERICAL = !1, this.REFLECTIONMAP_PLANAR = !1, this.REFLECTIONMAP_CUBIC = !1, this.USE_LOCAL_REFLECTIONMAP_CUBIC = !1, this.REFLECTIONMAP_PROJECTION = !1, this.REFLECTIONMAP_SKYBOX = !1, this.REFLECTIONMAP_EXPLICIT = !1, this.REFLECTIONMAP_EQUIRECTANGULAR = !1, this.REFLECTIONMAP_EQUIRECTANGULAR_FIXED = !1, this.REFLECTIONMAP_MIRROREDEQUIRECTANGULAR_FIXED = !1, this.INVERTCUBICMAP = !1, this.USESPHERICALFROMREFLECTIONMAP = !1, this.USEIRRADIANCEMAP = !1, this.USE_IRRADIANCE_DOMINANT_DIRECTION = !1, this.USESPHERICALINVERTEX = !1, this.REFLECTIONMAP_OPPOSITEZ = !1, this.LODINREFLECTIONALPHA = !1, this.GAMMAREFLECTION = !1, this.RGBDREFLECTION = !1, this.RADIANCEOCCLUSION = !1, this.HORIZONOCCLUSION = !1, this.INSTANCES = !1, this.THIN_INSTANCES = !1, this.INSTANCESCOLOR = !1, this.PREPASS = !1, this.PREPASS_COLOR = !1, this.PREPASS_COLOR_INDEX = -1, this.PREPASS_IRRADIANCE = !1, this.PREPASS_IRRADIANCE_INDEX = -1, this.PREPASS_ALBEDO = !1, this.PREPASS_ALBEDO_INDEX = -1, this.PREPASS_ALBEDO_SQRT = !1, this.PREPASS_ALBEDO_SQRT_INDEX = -1, this.PREPASS_DEPTH = !1, this.PREPASS_DEPTH_INDEX = -1, this.PREPASS_SCREENSPACE_DEPTH = !1, this.PREPASS_SCREENSPACE_DEPTH_INDEX = -1, this.PREPASS_NORMALIZED_VIEW_DEPTH = !1, this.PREPASS_NORMALIZED_VIEW_DEPTH_INDEX = -1, this.PREPASS_NORMAL = !1, this.PREPASS_NORMAL_INDEX = -1, this.PREPASS_NORMAL_WORLDSPACE = !1, this.PREPASS_WORLD_NORMAL = !1, this.PREPASS_WORLD_NORMAL_INDEX = -1, this.PREPASS_POSITION = !1, this.PREPASS_POSITION_INDEX = -1, this.PREPASS_LOCAL_POSITION = !1, this.PREPASS_LOCAL_POSITION_INDEX = -1, this.PREPASS_VELOCITY = !1, this.PREPASS_VELOCITY_INDEX = -1, this.PREPASS_VELOCITY_LINEAR = !1, this.PREPASS_VELOCITY_LINEAR_INDEX = -1, this.PREPASS_REFLECTIVITY = !1, this.PREPASS_REFLECTIVITY_INDEX = -1, this.SCENE_MRT_COUNT = 0, this.NUM_BONE_INFLUENCERS = 0, this.BonesPerMesh = 0, this.BONETEXTURE = !1, this.BONES_VELOCITY_ENABLED = !1, this.NONUNIFORMSCALING = !1, this.MORPHTARGETS = !1, this.MORPHTARGETS_POSITION = !1, this.MORPHTARGETS_NORMAL = !1, this.MORPHTARGETS_TANGENT = !1, this.MORPHTARGETS_UV = !1, this.MORPHTARGETS_UV2 = !1, this.MORPHTARGETS_COLOR = !1, this.MORPHTARGETTEXTURE_HASPOSITIONS = !1, this.MORPHTARGETTEXTURE_HASNORMALS = !1, this.MORPHTARGETTEXTURE_HASTANGENTS = !1, this.MORPHTARGETTEXTURE_HASUVS = !1, this.MORPHTARGETTEXTURE_HASUV2S = !1, this.MORPHTARGETTEXTURE_HASCOLORS = !1, this.NUM_MORPH_INFLUENCERS = 0, this.MORPHTARGETS_TEXTURE = !1, this.USEPHYSICALLIGHTFALLOFF = !1, this.USEGLTFLIGHTFALLOFF = !1, this.TWOSIDEDLIGHTING = !1, this.MIRRORED = !1, this.SHADOWFLOAT = !1, this.CLIPPLANE = !1, this.CLIPPLANE2 = !1, this.CLIPPLANE3 = !1, this.CLIPPLANE4 = !1, this.CLIPPLANE5 = !1, this.CLIPPLANE6 = !1, this.POINTSIZE = !1, this.FOG = !1, this.LOGARITHMICDEPTH = !1, this.CAMERA_ORTHOGRAPHIC = !1, this.CAMERA_PERSPECTIVE = !1, this.AREALIGHTSUPPORTED = !0, this.FORCENORMALFORWARD = !1, this.SPECULARAA = !1, this.UNLIT = !1, this.DECAL_AFTER_DETAIL = !1, this.DEBUGMODE = 0, this.BRDF_V_HEIGHT_CORRELATED = !0, this.MS_BRDF_ENERGY_CONSERVATION = !0, this.SPHERICAL_HARMONICS = !0, this.SPECULAR_GLOSSINESS_ENERGY_CONSERVATION = !0, this.MIX_IBL_RADIANCE_WITH_IRRADIANCE = !0, this.LEGACY_SPECULAR_ENERGY_CONSERVATION = !1, this.BASE_DIFFUSE_MODEL = 0, this.DIELECTRIC_SPECULAR_MODEL = 1, this.CONDUCTOR_SPECULAR_MODEL = 1, this.rebuild()
  }
  reset() {
    super.reset(), this.ALPHATESTVALUE = "0.5", this.NORMALXYSCALE = !0
  }

}
class xe extends ye(Ce) {

}
class s extends xe {
  get geometryTangentAngle() {
    return Math.atan2(this.geometryTangent.y, this.geometryTangent.x)
  }
  set geometryTangentAngle(t) {
    this.geometryTangent = new D(Math.cos(t), Math.sin(t))
  }
  get geometryCoatTangentAngle() {
    return Math.atan2(this.geometryCoatTangent.y, this.geometryCoatTangent.x)
  }
  set geometryCoatTangentAngle(t) {
    this.geometryCoatTangent = new D(Math.cos(t), Math.sin(t))
  }
  get usePhysicalLightFalloff() {
    return this._lightFalloff === R.LIGHTFALLOFF_PHYSICAL
  }
  set usePhysicalLightFalloff(t) {
    t !== this.usePhysicalLightFalloff && (this._markAllSubMeshesAsTexturesDirty(), t ? this._lightFalloff = R.LIGHTFALLOFF_PHYSICAL : this._lightFalloff = R.LIGHTFALLOFF_STANDARD)
  }
  get useGLTFLightFalloff() {
    return this._lightFalloff === R.LIGHTFALLOFF_GLTF
  }
  set useGLTFLightFalloff(t) {
    t !== this.useGLTFLightFalloff && (this._markAllSubMeshesAsTexturesDirty(), t ? this._lightFalloff = R.LIGHTFALLOFF_GLTF : this._lightFalloff = R.LIGHTFALLOFF_STANDARD)
  }
  get realTimeFiltering() {
    return this._realTimeFiltering
  }
  set realTimeFiltering(t) {
    this._realTimeFiltering = t, this.markAsDirty(1)
  }
  get realTimeFilteringQuality() {
    return this._realTimeFilteringQuality
  }
  set realTimeFilteringQuality(t) {
    this._realTimeFilteringQuality = t, this.markAsDirty(1)
  }
  get canRenderToMRT() {
    return !0
  }
  constructor(t, e, h = !1) {
    super(t, e, void 0, h || s.ForceGLSL), this._baseWeight = new f("base_weight", 1, "vBaseWeight", 1), this._baseWeightTexture = new p("base_weight", "baseWeight", "BASE_WEIGHT"), this._baseColor = new f("base_color", N.White(), "vBaseColor", 4), this._baseColorTexture = new p("base_color", "baseColor", "BASE_COLOR"), this._baseDiffuseRoughness = new f("base_diffuse_roughness", 0, "vBaseDiffuseRoughness", 1), this._baseDiffuseRoughnessTexture = new p("base_diffuse_roughness", "baseDiffuseRoughness", "BASE_DIFFUSE_ROUGHNESS"), this._baseMetalness = new f("base_metalness", 0, "vReflectanceInfo", 4, 0), this._baseMetalnessTexture = new p("base_metalness", "baseMetalness", "BASE_METALNESS"), this._specularWeight = new f("specular_weight", 1, "vReflectanceInfo", 4, 3), this._specularWeightTexture = new p("specular_weight", "specularWeight", "SPECULAR_WEIGHT"), this._specularColor = new f("specular_color", N.White(), "vSpecularColor", 4), this._specularColorTexture = new p("specular_color", "specularColor", "SPECULAR_COLOR"), this._specularRoughness = new f("specular_roughness", .3, "vReflectanceInfo", 4, 1), this._specularRoughnessTexture = new p("specular_roughness", "specularRoughness", "SPECULAR_ROUGHNESS"), this._specularRoughnessAnisotropy = new f("specular_roughness_anisotropy", 0, "vSpecularAnisotropy", 3, 2), this._specularRoughnessAnisotropyTexture = new p("specular_roughness_anisotropy", "specularRoughnessAnisotropy", "SPECULAR_ROUGHNESS_ANISOTROPY"), this._specularIor = new f("specular_ior", 1.5, "vReflectanceInfo", 4, 2), this._coatWeight = new f("coat_weight", 0, "vCoatWeight", 1, 0), this._coatWeightTexture = new p("coat_weight", "coatWeight", "COAT_WEIGHT"), this._coatColor = new f("coat_color", N.White(), "vCoatColor", 3, 0), this._coatColorTexture = new p("coat_color", "coatColor", "COAT_COLOR"), this._coatRoughness = new f("coat_roughness", 0, "vCoatRoughness", 1, 0), this._coatRoughnessTexture = new p("coat_roughness", "coatRoughness", "COAT_ROUGHNESS"), this._coatRoughnessAnisotropy = new f("coat_roughness_anisotropy", 0, "vCoatRoughnessAnisotropy", 1), this._coatRoughnessAnisotropyTexture = new p("coat_roughness_anisotropy", "coatRoughnessAnisotropy", "COAT_ROUGHNESS_ANISOTROPY"), this._coatIor = new f("coat_ior", 1.5, "vCoatIor", 1, 0), this._coatDarkening = new f("coat_darkening", 1, "vCoatDarkening", 1, 0), this._coatDarkeningTexture = new p("coat_darkening", "coatDarkening", "COAT_DARKENING"), this.useCoatRoughnessFromWeightTexture = !1, this._geometryNormalTexture = new p("geometry_normal", "geometryNormal", "GEOMETRY_NORMAL"), this._geometryTangent = new f("geometry_tangent", new D(1, 0), "vSpecularAnisotropy", 3, 0), this._geometryTangentTexture = new p("geometry_tangent", "geometryTangent", "GEOMETRY_TANGENT"), this._geometryCoatNormalTexture = new p("geometry_coat_normal", "geometryCoatNormal", "GEOMETRY_COAT_NORMAL"), this._geometryCoatTangent = new f("geometry_coat_tangent", new D(1, 0), "vGeometryCoatTangent", 2, 0), this._geometryCoatTangentTexture = new p("geometry_coat_tangent", "geometryCoatTangent", "GEOMETRY_COAT_TANGENT"), this._geometryOpacity = new f("geometry_opacity", 1, "vBaseColor", 4, 3), this._geometryOpacityTexture = new p("geometry_opacity", "geometryOpacity", "GEOMETRY_OPACITY"), this._emissionLuminance = new f("emission_luminance", 1, "vLightingIntensity", 4, 1), this._emissionColor = new f("emission_color", N.Black(), "vEmissionColor", 3), this._emissionColorTexture = new p("emission_color", "emissionColor", "EMISSION_COLOR"), this._ambientOcclusionTexture = new p("ambient_occlusion", "ambientOcclusion", "AMBIENT_OCCLUSION"), this._uniformsList = {

    }, this._samplersList = {

    }, this._samplerDefines = {

    }, this.directIntensity = 1, this.environmentIntensity = 1, this.useSpecularWeightFromTextureAlpha = !1, this.forceAlphaTest = !1, this.alphaCutOff = .4, this.useAmbientOcclusionFromMetallicTextureRed = !1, this.useAmbientInGrayScale = !1, this.useObjectSpaceNormalMap = !1, this.useParallax = !1, this.useParallaxOcclusion = !1, this.parallaxScaleBias = .05, this.disableLighting = !1, this.forceIrradianceInFragment = !1, this.maxSimultaneousLights = 4, this.invertNormalMapX = !1, this.invertNormalMapY = !1, this.twoSidedLighting = !1, this.useAlphaFresnel = !1, this.useLinearAlphaFresnel = !1, this.environmentBRDFTexture = null, this.forceNormalForward = !1, this.enableSpecularAntiAliasing = !1, this.useHorizonOcclusion = !0, this.useRadianceOcclusion = !0, this.unlit = !1, this.applyDecalMapAfterDetailMap = !1, this._lightingInfos = new z(this.directIntensity, 1, this.environmentIntensity, 1), this._radianceTexture = null, this._useSpecularWeightFromAlpha = !1, this._useSpecularWeightFromSpecularColorTexture = !1, this._useSpecularRoughnessAnisotropyFromTangentTexture = !1, this._useCoatRoughnessAnisotropyFromTangentTexture = !1, this._useGltfStyleAnisotropy = !1, this._useHorizonOcclusion = !0, this._useRadianceOcclusion = !0, this._useAlphaFromBaseColorTexture = !1, this._useAmbientOcclusionFromMetallicTextureRed = !1, this._useRoughnessFromMetallicTextureGreen = !1, this._useMetallicFromMetallicTextureBlue = !1, this._lightFalloff = R.LIGHTFALLOFF_PHYSICAL, this._useObjectSpaceNormalMap = !1, this._useParallax = !1, this._useParallaxOcclusion = !1, this._parallaxScaleBias = .05, this._disableLighting = !1, this._maxSimultaneousLights = 4, this._invertNormalMapX = !1, this._invertNormalMapY = !1, this._twoSidedLighting = !1, this._alphaCutOff = .4, this._useAlphaFresnel = !1, this._useLinearAlphaFresnel = !1, this._environmentBRDFTexture = null, this._forceIrradianceInFragment = !1, this._realTimeFiltering = !1, this._realTimeFilteringQuality = 8, this._forceNormalForward = !1, this._enableSpecularAntiAliasing = !1, this._renderTargets = new K(16), this._unlit = !1, this._applyDecalMapAfterDetailMap = !1, this._debugMode = 0, this._shadersLoaded = !1, this._breakShaderLoadedCheck = !1, this.debugMode = 0, this.debugLimit = -1, this.debugFactor = 1, this._cacheHasRenderTargetTextures = !1, this._transparencyMode = R.MATERIAL_OPAQUE, this.getScene() && !this.getScene()?.getEngine().isWebGPU && this.getScene().getEngine().webGLVersion < 2 && M.Error("OpenPBRMaterial: WebGL 2.0 or above is required for this material."), s._noiseTextures[this.getScene().uniqueId] || (s._noiseTextures[this.getScene().uniqueId] = new j("/vendor/babylon/textures/blue_noise/blue_noise_rgb.png", this.getScene(), !1, !0, 1), this.getScene().onDisposeObservable.addOnce(() => {
      s._noiseTextures[this.getScene().uniqueId]?.dispose(), delete s._noiseTextures[this.getScene().uniqueId]
    })), this._attachImageProcessingConfiguration(null), this.getRenderTargetTextures = () => (this._renderTargets.reset(), O.ReflectionTextureEnabled && this._radianceTexture && this._radianceTexture.isRenderTarget && this._renderTargets.push(this._radianceTexture), this._eventInfo.renderTargets = this._renderTargets, this._callbackPluginEventFillRenderTargetTextures(this._eventInfo), this._renderTargets), this._environmentBRDFTexture = Q(this.getScene()), this.prePassConfiguration = new B, this._propertyList = {

    };
    for (const n of Object.getOwnPropertyNames(this)) {
      const a = this[n];
      a instanceof f && (this._propertyList[n] = a)
    }
    Object.keys(this._propertyList).forEach(n => {
      const a = this._propertyList[n];
      let c = this._uniformsList[a.targetUniformName];
      c ? c.numComponents !== a.targetUniformComponentNum && M.Error(`Uniform ${a.targetUniformName} already exists of size ${c.numComponents}, but trying to set it to ${a.targetUniformComponentNum}.`) : (c = new C(a.targetUniformName, a.targetUniformComponentNum), this._uniformsList[a.targetUniformName] = c), c.linkedProperties[a.name] = a
    }), this._samplersList = {

    };
    for (const n of Object.getOwnPropertyNames(this)) {
      const a = this[n];
      a instanceof p && (this._samplersList[n] = a)
    }
    for (const n in this._samplersList) {
      const c = this._samplersList[n].textureDefine;
      this._samplerDefines[c] = {
        type: "boolean",
        default: !1
      }, this._samplerDefines[c + "DIRECTUV"] = {
        type: "number",
        default: 0
      }, this._samplerDefines[c + "_GAMMA"] = {
        type: "boolean",
        default: !1
      }

    }
    this._baseWeight, this._baseWeightTexture, this._baseColor, this._baseColorTexture, this._baseDiffuseRoughness, this._baseDiffuseRoughnessTexture, this._baseMetalness, this._baseMetalnessTexture, this._specularWeight, this._specularWeightTexture, this._specularColor, this._specularColorTexture, this._specularRoughness, this._specularIor, this._specularRoughnessTexture, this._specularRoughnessAnisotropy, this._specularRoughnessAnisotropyTexture, this._coatWeight, this._coatWeightTexture, this._coatColor, this._coatColorTexture, this._coatRoughness, this._coatRoughnessTexture, this._coatRoughnessAnisotropy, this._coatRoughnessAnisotropyTexture, this._coatIor, this._coatDarkening, this._coatDarkeningTexture, this._geometryNormalTexture, this._geometryTangent, this._geometryTangentTexture, this._geometryCoatNormalTexture, this._geometryCoatTangent, this._geometryCoatTangentTexture, this._geometryOpacity, this._geometryOpacityTexture, this._emissionLuminance, this._emissionColor, this._emissionColorTexture, this._ambientOcclusionTexture
  }
  get hasRenderTargetTextures() {
    return O.ReflectionTextureEnabled && this._radianceTexture && this._radianceTexture.isRenderTarget ? !0 : this._cacheHasRenderTargetTextures
  }
  get isPrePassCapable() {
    return !this.disableDepthWrite
  }
  getClassName() {
    return "OpenPBRMaterial"
  }
  get transparencyMode() {
    return this._transparencyMode
  }
  set transparencyMode(t) {
    this._transparencyMode !== t && (this._transparencyMode = t, this._markAllSubMeshesAsTexturesAndMiscDirty())
  }
  _shouldUseAlphaFromBaseColorTexture() {
    return this._hasAlphaChannel() && this._transparencyMode !== R.MATERIAL_OPAQUE && !this.geometryOpacityTexture
  }
  _hasAlphaChannel() {
    return this.baseColorTexture != null && this.baseColorTexture.hasAlpha && this._useAlphaFromBaseColorTexture || this.geometryOpacityTexture != null
  }
  clone(t, e = !0, h = "") {
    const r = w.Clone(() => new s(t, this.getScene()), this, {
      cloneTexturesOnlyOnce: e
    });
    return r.id = t, r.name = t, this.stencil.copyTo(r.stencil), this._clonePlugins(r, h), r
  }
  serialize() {
    const t = super.serialize();
    return t.customType = "BABYLON.OpenPBRMaterial", t
  }
  static Parse(t, e, h) {
    const r = w.Parse(() => new s(t.name, e), t, e, h);
    return t.stencil && r.stencil.parse(t.stencil, e, h), R._ParsePlugins(t, r, e, h), r
  }
  forceCompilation(t, e, h) {
    const r = {
      clipPlane: !1,
      useInstances: !1,
      ...h
    };
    this._uniformBufferLayoutBuilt || this.buildUniformLayout(), this._callbackPluginEventGeneric(4, this._eventInfo), (() => {
      if (this._breakShaderLoadedCheck) return;
      const a = new V({
          ...this._eventInfo.defineNames || {

          },
          ...this._samplerDefines || {

          }

        }),
        c = this._prepareEffect(t, a, void 0, void 0, r.useInstances, r.clipPlane, t.hasThinInstances);
      this._onEffectCreatedObservable && (y.effect = c, y.subMesh = null, this._onEffectCreatedObservable.notifyObservers(y)), c.isReady() ? e && e(this) : c.onCompileObservable.add(() => {
        e && e(this)
      })
    })()
  }
  isReadyForSubMesh(t, e, h) {
    this._uniformBufferLayoutBuilt || this.buildUniformLayout();
    const r = e._drawWrapper;
    if (r.effect && this.isFrozen && r._wasPreviouslyReady && r._wasPreviouslyUsingInstances === h) return !0;
    e.materialDefines || (this._callbackPluginEventGeneric(4, this._eventInfo), e.materialDefines = new V({
      ...this._eventInfo.defineNames || {

      },
      ...this._samplerDefines || {

      }

    }));
    const n = e.materialDefines;
    if (this._isReadyForSubMesh(e)) return !0;
    const a = this.getScene(),
      c = a.getEngine();
    if (n._areTexturesDirty && (this._eventInfo.hasRenderTargetTextures = !1, this._callbackPluginEventHasRenderTargetTextures(this._eventInfo), this._cacheHasRenderTargetTextures = this._eventInfo.hasRenderTargetTextures, a.texturesEnabled)) {
      for (const m in this._samplersList) {
        const E = this._samplersList[m];
        if (E.value && !E.value.isReadyOrNotBlocking()) return !1
      }
      const o = this._getRadianceTexture();
      if (o && O.ReflectionTextureEnabled) {
        if (!o.isReadyOrNotBlocking()) return !1;
        if (o.irradianceTexture) {
          if (!o.irradianceTexture.isReadyOrNotBlocking()) return !1
        } else if (!o.sphericalPolynomial && o.getInternalTexture()?._sphericalPolynomialPromise) return !1
      }
      if (this._environmentBRDFTexture && O.ReflectionTextureEnabled && !this._environmentBRDFTexture.isReady() || s._noiseTextures[a.uniqueId] && !s._noiseTextures[a.uniqueId].isReady()) return !1
    }
    if (this._eventInfo.isReadyForSubMesh = !0, this._eventInfo.defines = n, this._eventInfo.subMesh = e, this._callbackPluginEventIsReadyForSubMesh(this._eventInfo), !this._eventInfo.isReadyForSubMesh || n._areImageProcessingDirty && this._imageProcessingConfiguration && !this._imageProcessingConfiguration.isReady()) return !1;
    if (n.AREALIGHTUSED) {
      for (let o = 0; o < t.lightSources.length; o++)
        if (!t.lightSources[o]._isReady()) return !1
    }!c.getCaps().standardDerivatives && !t.isVerticesDataPresent(P.NormalKind) && (t.createNormals(!0), M.Warn("OpenPBRMaterial: Normals have been created for the mesh: " + t.name));
    const S = e.effect,
      g = n._areLightsDisposed;
    let _ = this._prepareEffect(t, n, this.onCompiled, this.onError, h, null, e.getRenderingMesh().hasThinInstances),
      l = !1;
    if (_)
      if (this._onEffectCreatedObservable && (y.effect = _, y.subMesh = e, this._onEffectCreatedObservable.notifyObservers(y)), this.allowShaderHotSwapping && S && !_.isReady()) {
        if (_ = S, n.markAsUnprocessed(), l = this.isFrozen, g) return n._areLightsDisposed = !0, !1
      }
    else a.resetCachedMaterial(), e.setEffect(_, n, this._materialContext);
    return !e.effect || !e.effect.isReady() ? !1 : (n._renderId = a.getRenderId(), r._wasPreviouslyReady = !l, r._wasPreviouslyUsingInstances = !!h, this._checkScenePerformancePriority(), !0)
  }
  buildUniformLayout() {
    const t = this._uniformBuffer;
    t.addUniform("vTangentSpaceParams", 2), t.addUniform("vLightingIntensity", 4), t.addUniform("pointSize", 1), t.addUniform("vDebugMode", 2), t.addUniform("cameraInfo", 4), Z(t, !0, !0, !0, !0, !0), Object.values(this._uniformsList).forEach(e => {
      t.addUniform(e.name, e.numComponents)
    }), Object.values(this._samplersList).forEach(e => {
      t.addUniform(e.samplerInfoName, 2), t.addUniform(e.samplerMatrixName, 16)
    }), super.buildUniformLayout()
  }
  bindForSubMesh(t, e, h) {
    const r = this.getScene(),
      n = h.materialDefines;
    if (!n) return;
    const a = h.effect;
    if (!a) return;
    this._activeEffect = a, e.getMeshUniformBuffer().bindToEffect(a, "Mesh"), e.transferToEffect(t);
    const c = r.getEngine();
    this._uniformBuffer.bindToEffect(a, "Material"), this.prePassConfiguration.bindForSubMesh(this._activeEffect, r, e, t, this.isFrozen), U.Bind(c.currentRenderPassId, this._activeEffect, e, t, this);
    const S = r.activeCamera;
    S ? this._uniformBuffer.updateFloat4("cameraInfo", S.minZ, S.maxZ, 0, 0) : this._uniformBuffer.updateFloat4("cameraInfo", 0, 0, 0, 0), this._eventInfo.subMesh = h, this._callbackPluginEventHardBindForSubMesh(this._eventInfo), n.OBJECTSPACE_NORMALMAP && (t.toNormalMatrix(this._normalMatrix), this.bindOnlyNormalMatrix(this._normalMatrix));
    const g = this._mustRebind(r, a, h, e.visibility);
    $(e, this._activeEffect, this.prePassConfiguration);
    let _ = null;
    const l = this._uniformBuffer;
    if (g) {
      if (this.bindViewProjection(a), _ = this._getRadianceTexture(), !l.useUbo || !this.isFrozen || !l.isSync || h._drawWrapper._forceRebindOnNextCall) {
        if (r.texturesEnabled) {
          for (const o in this._samplersList) {
            const m = this._samplersList[o];
            m.value && (l.updateFloat2(m.samplerInfoName, m.value.coordinatesIndex, m.value.level), q(m.value, l, m.samplerPrefix))
          }
          this.geometryNormalTexture && (r._mirroredCameraPosition ? l.updateFloat2("vTangentSpaceParams", this._invertNormalMapX ? 1 : -1, this._invertNormalMapY ? 1 : -1) : l.updateFloat2("vTangentSpaceParams", this._invertNormalMapX ? -1 : 1, this._invertNormalMapY ? -1 : 1)), J(r, n, l, _, this.realTimeFiltering, !0, !0, !0, !0, !0, N.White())
        }
        this.pointsCloud && l.updateFloat("pointSize", this.pointSize), Object.values(this._uniformsList).forEach(o => {
          o.numComponents === 4 ? (o.populateVectorFromLinkedProperties(d.Vector4[0]), l.updateVector4(o.name, d.Vector4[0])) : o.numComponents === 3 ? (o.populateVectorFromLinkedProperties(d.Vector3[0]), l.updateVector3(o.name, d.Vector3[0])) : o.numComponents === 2 ? (o.populateVectorFromLinkedProperties(d.Vector2[0]), l.updateFloat2(o.name, d.Vector2[0].x, d.Vector2[0].y)) : o.numComponents === 1 && l.updateFloat(o.name, o.linkedProperties[Object.keys(o.linkedProperties)[0]].value)
        }), this._lightingInfos.x = this.directIntensity, this._lightingInfos.y = this.emissionLuminance, this._lightingInfos.z = this.environmentIntensity * r.environmentIntensity, this._lightingInfos.w = 1, l.updateVector4("vLightingIntensity", this._lightingInfos), l.updateFloat2("vDebugMode", this.debugLimit, this.debugFactor)
      }
      if (r.texturesEnabled) {
        for (const o in this._samplersList) {
          const m = this._samplersList[o];
          m.value && l.setTexture(m.samplerName, m.value)
        }
        ee(r, n, l, _, this.realTimeFiltering), n.ENVIRONMENTBRDF && l.setTexture("environmentBrdfSampler", this._environmentBRDFTexture), n.ANISOTROPIC && l.setTexture("blueNoiseSampler", s._noiseTextures[this.getScene().uniqueId])
      }
      this.getScene().useOrderIndependentTransparency && this.needAlphaBlendingForMesh(e) && this.getScene().depthPeelingRenderer.bind(a), this._eventInfo.subMesh = h, this._callbackPluginEventBindForSubMesh(this._eventInfo), te(this._activeEffect, this, r), this.bindEyePosition(a)
    } else r.getEngine()._features.needToAlwaysBindUniformBuffers && (this._needToBindSceneUbo = !0);
    (g || !this.isFrozen) && (r.lightsEnabled && !this._disableLighting && se(r, e, this._activeEffect, n, this._maxSimultaneousLights), (r.fogEnabled && e.applyFog && r.fogMode !== ie.FOGMODE_NONE || _ || e.receiveShadows || n.PREPASS) && this.bindView(a), re(r, e, this._activeEffect, !0), n.NUM_MORPH_INFLUENCERS && ae(e, this._activeEffect), n.BAKED_VERTEX_ANIMATION_TEXTURE && e.bakedVertexAnimationManager?.bind(a, n.INSTANCES), this._imageProcessingConfiguration.bind(this._activeEffect), oe(n, this._activeEffect, r)), this._afterBind(e, this._activeEffect, h), l.update()
  }
  getAnimatables() {
    const t = super.getAnimatables();
    for (const e in this._samplersList) {
      const h = this._samplersList[e];
      h.value && h.value.animations && h.value.animations.length > 0 && t.push(h.value)
    }
    return this._radianceTexture && this._radianceTexture.animations && this._radianceTexture.animations.length > 0 && t.push(this._radianceTexture), t
  }
  getActiveTextures() {
    const t = super.getActiveTextures();
    for (const e in this._samplersList) {
      const h = this._samplersList[e];
      h.value && t.push(h.value)
    }
    return this._radianceTexture && t.push(this._radianceTexture), t
  }
  hasTexture(t) {
    if (super.hasTexture(t)) return !0;
    for (const e in this._samplersList)
      if (this._samplersList[e].value === t) return !0;
    return this._radianceTexture === t
  }
  setPrePassRenderer() {
    return !1
  }
  dispose(t, e) {
    if (this._breakShaderLoadedCheck = !0, e) {
      this._environmentBRDFTexture && this.getScene().environmentBRDFTexture !== this._environmentBRDFTexture && this._environmentBRDFTexture.dispose();
      for (const h in this._samplersList) this._samplersList[h].value?.dispose();
      this._radianceTexture?.dispose()
    }
    this._renderTargets.dispose(), this._imageProcessingConfiguration && this._imageProcessingObserver && this._imageProcessingConfiguration.onUpdateParameters.remove(this._imageProcessingObserver), super.dispose(t, e)
  }
  _getRadianceTexture() {
    return this._radianceTexture ? this._radianceTexture : this.getScene().environmentTexture
  }
  _prepareEffect(t, e, h = null, r = null, n = null, a = null, c) {
    if (this._prepareDefines(t, e, n, a, c), !e.isDirty) return null;
    e.markAsProcessed();
    const g = this.getScene().getEngine(),
      _ = new ne;
    let l = 0;
    e.USESPHERICALINVERTEX && _.addFallback(l++, "USESPHERICALINVERTEX"), e.FOG && _.addFallback(l, "FOG"), e.SPECULARAA && _.addFallback(l, "SPECULARAA"), e.POINTSIZE && _.addFallback(l, "POINTSIZE"), e.LOGARITHMICDEPTH && _.addFallback(l, "LOGARITHMICDEPTH"), e.PARALLAX && _.addFallback(l, "PARALLAX"), e.PARALLAX_RHS && _.addFallback(l, "PARALLAX_RHS"), e.PARALLAXOCCLUSION && _.addFallback(l++, "PARALLAXOCCLUSION"), e.ENVIRONMENTBRDF && _.addFallback(l++, "ENVIRONMENTBRDF"), e.TANGENT && _.addFallback(l++, "TANGENT"), l = le(e, _, this._maxSimultaneousLights, l++), e.SPECULARTERM && _.addFallback(l++, "SPECULARTERM"), e.USESPHERICALFROMREFLECTIONMAP && _.addFallback(l++, "USESPHERICALFROMREFLECTIONMAP"), e.USEIRRADIANCEMAP && _.addFallback(l++, "USEIRRADIANCEMAP"), e.NORMAL && _.addFallback(l++, "NORMAL"), e.VERTEXCOLOR && _.addFallback(l++, "VERTEXCOLOR"), e.MORPHTARGETS && _.addFallback(l++, "MORPHTARGETS"), e.MULTIVIEW && _.addFallback(0, "MULTIVIEW");
    const o = [P.PositionKind];
    e.NORMAL && o.push(P.NormalKind), e.TANGENT && o.push(P.TangentKind);
    for (let L = 1; L <= 6;
      ++L) e["UV" + L] && o.push(`uv${L===1?"":L}`);
    e.VERTEXCOLOR && o.push(P.ColorKind), he(o, t, e, _), ue(o, e), _e(o, t, e), Ae(o, t, e);
    let m = "openpbr";
    const E = ["world", "view", "viewProjection", "vEyePosition", "vLightsType", "visibility", "vFogInfos", "vFogColor", "pointSize", "mBones", "normalMatrix", "vLightingIntensity", "logarithmicDepthConstant", "vTangentSpaceParams", "boneTextureWidth", "vDebugMode", "morphTargetTextureInfo", "morphTargetTextureIndices", "cameraInfo"];
    for (const L in this._uniformsList) E.push(L);
    const I = ["environmentBrdfSampler", "blueNoiseSampler", "boneSampler", "morphTargets", "oitDepthSampler", "oitFrontColorSampler", "areaLightsLTC1Sampler", "areaLightsLTC2Sampler"];
    for (const L in this._samplersList) {
      const v = this._samplersList[L];
      I.push(v.samplerName), E.push(v.samplerInfoName), E.push(v.samplerMatrixName)
    }
    Te(E, I, !0);
    const F = ["Material", "Scene", "Mesh"],
      G = {
        maxSimultaneousLights: this._maxSimultaneousLights,
        maxSimultaneousMorphTargets: e.NUM_MORPH_INFLUENCERS
      };
    this._eventInfo.fallbacks = _, this._eventInfo.fallbackRank = l, this._eventInfo.defines = e, this._eventInfo.uniforms = E, this._eventInfo.attributes = o, this._eventInfo.samplers = I, this._eventInfo.uniformBuffersNames = F, this._eventInfo.customCode = void 0, this._eventInfo.mesh = t, this._eventInfo.indexParameters = G, this._callbackPluginEventGeneric(128, this._eventInfo), U.AddUniformsAndSamplers(E, I), B.AddUniforms(E), ce(E), k && (k.PrepareUniforms(E, e), k.PrepareSamplers(I, e)), fe({
      uniformsNames: E,
      uniformBuffersNames: F,
      samplers: I,
      defines: e,
      maxSimultaneousLights: this._maxSimultaneousLights
    });
    const H = {

    };
    this.customShaderNameResolve && (m = this.customShaderNameResolve(m, E, F, I, e, o, H));
    const W = e.toString(),
      X = g.createEffect(m, {
        attributes: o,
        uniformsNames: E,
        uniformBuffersNames: F,
        samplers: I,
        defines: W,
        fallbacks: _,
        onCompiled: h,
        onError: r,
        indexParameters: G,
        processFinalCode: H.processFinalCode,
        processCodeAfterIncludes: this._eventInfo.customCode,
        multiTarget: e.PREPASS,
        shaderLanguage: this._shaderLanguage,
        extraInitializationsAsync: this._shadersLoaded ? void 0 : async () => {
          this.shaderLanguage === 1 ? await Promise.all([b(() => import("./openpbr.vertex.CjoHWqC-.js"), __vite__mapDeps([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])), b(() => import("./openpbr.fragment.DT8lSnjC.js"), __vite__mapDeps([11, 1, 2, 12, 3, 4, 13, 6, 14, 7, 8]))]) : await Promise.all([b(() => import("./openpbr.vertex.DcsqZnDU.js"), __vite__mapDeps([15, 1, 2, 16, 17, 18, 19, 20, 21])), b(() => import("./openpbr.fragment.4BdwC6NG.js"), __vite__mapDeps([22, 1, 2, 23, 17, 18, 24, 19, 20, 21]))]), this._shadersLoaded = !0
        }

      }, g);
    return this._eventInfo.customCode = void 0, X
  }
  _prepareDefines(t, e, h = null, r = null, n = !1) {
    const a = this.getScene(),
      c = a.getEngine();
    pe(a, t, e, !0, this._maxSimultaneousLights, this._disableLighting), e._needNormals = !0, me(a, e);
    const S = this.needAlphaBlendingForMesh(t) && this.getScene().useOrderIndependentTransparency;
    if (Ee(a, e, this.canRenderToMRT && !S), ge(a, e, S), U.PrepareDefines(c.currentRenderPassId, t, e), e.METALLICWORKFLOW = !0, e._areTexturesDirty) {
      e._needUVs = !1;
      for (let g = 1; g <= 6;
        ++g) e["MAINUV" + g] = !1;
      if (a.texturesEnabled) {
        for (const l in this._samplersList) {
          const o = this._samplersList[l];
          o.value ? (Re(o.value, e, o.textureDefine), e[o.textureDefine + "_GAMMA"] = o.value.gammaSpace) : e[o.textureDefine] = !1
        }
        const g = this._getRadianceTexture(),
          _ = this._forceIrradianceInFragment || this.realTimeFiltering || this._twoSidedLighting || c.getCaps().maxVaryingVectors <= 8 || this._baseDiffuseRoughnessTexture != null;
        Se(a, g, e, this.realTimeFiltering, this.realTimeFilteringQuality, !_), this._baseMetalnessTexture && (e.AOSTOREINMETALMAPRED = this._useAmbientOcclusionFromMetallicTextureRed), e.SPECULAR_WEIGHT_IN_ALPHA = this._useSpecularWeightFromAlpha, e.SPECULAR_WEIGHT_FROM_SPECULAR_COLOR_TEXTURE = this._useSpecularWeightFromSpecularColorTexture, e.SPECULAR_ROUGHNESS_ANISOTROPY_FROM_TANGENT_TEXTURE = this._useSpecularRoughnessAnisotropyFromTangentTexture, e.COAT_ROUGHNESS_ANISOTROPY_FROM_TANGENT_TEXTURE = this._useCoatRoughnessAnisotropyFromTangentTexture, e.ROUGHNESSSTOREINMETALMAPGREEN = this._useRoughnessFromMetallicTextureGreen, e.METALLNESSSTOREINMETALMAPBLUE = this._useMetallicFromMetallicTextureBlue, this.geometryNormalTexture ? (this._useParallax && this.baseColorTexture && O.DiffuseTextureEnabled ? (e.PARALLAX = !0, e.PARALLAX_RHS = a.useRightHandedSystem, e.PARALLAXOCCLUSION = !!this._useParallaxOcclusion) : e.PARALLAX = !1, e.OBJECTSPACE_NORMALMAP = this._useObjectSpaceNormalMap) : (e.PARALLAX = !1, e.PARALLAX_RHS = !1, e.PARALLAXOCCLUSION = !1, e.OBJECTSPACE_NORMALMAP = !1), this._environmentBRDFTexture && O.ReflectionTextureEnabled ? (e.ENVIRONMENTBRDF = !0, e.ENVIRONMENTBRDF_RGBD = this._environmentBRDFTexture.isRGBD) : (e.ENVIRONMENTBRDF = !1, e.ENVIRONMENTBRDF_RGBD = !1), this._shouldUseAlphaFromBaseColorTexture() ? e.ALPHA_FROM_BASE_COLOR_TEXTURE = !0 : e.ALPHA_FROM_BASE_COLOR_TEXTURE = !1
      }
      this._lightFalloff === R.LIGHTFALLOFF_STANDARD ? (e.USEPHYSICALLIGHTFALLOFF = !1, e.USEGLTFLIGHTFALLOFF = !1) : this._lightFalloff === R.LIGHTFALLOFF_GLTF ? (e.USEPHYSICALLIGHTFALLOFF = !1, e.USEGLTFLIGHTFALLOFF = !0) : (e.USEPHYSICALLIGHTFALLOFF = !0, e.USEGLTFLIGHTFALLOFF = !1), !this.backFaceCulling && this._twoSidedLighting ? e.TWOSIDEDLIGHTING = !0 : e.TWOSIDEDLIGHTING = !1, e.MIRRORED = !!a._mirroredCameraPosition, e.SPECULARAA = c.getCaps().standardDerivatives && this._enableSpecularAntiAliasing
    }
    (e._areTexturesDirty || e._areMiscDirty) && (e.ALPHATESTVALUE = `${this._alphaCutOff}${this._alphaCutOff%1===0?".":""}`, e.PREMULTIPLYALPHA = this.alphaMode === 7 || this.alphaMode === 8, e.ALPHABLEND = this.needAlphaBlendingForMesh(t)), e._areImageProcessingDirty && this._imageProcessingConfiguration && this._imageProcessingConfiguration.prepareDefines(e), e.FORCENORMALFORWARD = this._forceNormalForward, e.RADIANCEOCCLUSION = this._useRadianceOcclusion, e.HORIZONOCCLUSION = this._useHorizonOcclusion, (this.specularRoughnessAnisotropy > 0 || this.coatRoughnessAnisotropy > 0) && s._noiseTextures[a.uniqueId] && O.ReflectionTextureEnabled ? (e.ANISOTROPIC = !0, t.isVerticesDataPresent(P.TangentKind) || (e._needUVs = !0, e.MAINUV1 = !0), this._useGltfStyleAnisotropy && (e.USE_GLTF_STYLE_ANISOTROPY = !0), e.ANISOTROPIC_BASE = this.specularRoughnessAnisotropy > 0, e.ANISOTROPIC_COAT = this.coatRoughnessAnisotropy > 0) : (e.ANISOTROPIC = !1, e.USE_GLTF_STYLE_ANISOTROPY = !1, e.ANISOTROPIC_BASE = !1, e.ANISOTROPIC_COAT = !1), e._areMiscDirty && (Le(t, a, this._useLogarithmicDepth, this.pointsCloud, this.fogEnabled, this.needAlphaTestingForMesh(t), e, this._applyDecalMapAfterDetailMap), e.UNLIT = this._unlit || (this.pointsCloud || this.wireframe) && !t.isVerticesDataPresent(P.NormalKind), e.DEBUGMODE = this._debugMode), Ie(a, c, this, e, !!h, r, n), this._eventInfo.defines = e, this._eventInfo.mesh = t, this._callbackPluginEventPrepareDefinesBeforeAttributes(this._eventInfo), Oe(t, e, !0, !0, !0, this._transparencyMode !== R.MATERIAL_OPAQUE), this._callbackPluginEventPrepareDefines(this._eventInfo)
  }

}
s._noiseTextures = {

};
s.ForceGLSL = !1;
i([u("_markAllSubMeshesAsTexturesDirty", "baseWeight")], s.prototype, "_baseWeight", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseWeightTexture")], s.prototype, "_baseWeightTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseColor")], s.prototype, "_baseColor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseColorTexture")], s.prototype, "_baseColorTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseDiffuseRoughness")], s.prototype, "_baseDiffuseRoughness", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseDiffuseRoughnessTexture")], s.prototype, "_baseDiffuseRoughnessTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseMetalness")], s.prototype, "_baseMetalness", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "baseMetalnessTexture")], s.prototype, "_baseMetalnessTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularWeight")], s.prototype, "_specularWeight", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularWeightTexture")], s.prototype, "_specularWeightTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularColor")], s.prototype, "_specularColor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularColorTexture")], s.prototype, "_specularColorTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularRoughness")], s.prototype, "_specularRoughness", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularRoughnessTexture")], s.prototype, "_specularRoughnessTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularRoughnessAnisotropy")], s.prototype, "_specularRoughnessAnisotropy", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularRoughnessAnisotropyTexture")], s.prototype, "_specularRoughnessAnisotropyTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "specularIor")], s.prototype, "_specularIor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatWeight")], s.prototype, "_coatWeight", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatWeightTexture")], s.prototype, "_coatWeightTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatColor")], s.prototype, "_coatColor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatColorTexture")], s.prototype, "_coatColorTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatRoughness")], s.prototype, "_coatRoughness", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatRoughnessTexture")], s.prototype, "_coatRoughnessTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatRoughnessAnisotropy")], s.prototype, "_coatRoughnessAnisotropy", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatRoughnessAnisotropyTexture")], s.prototype, "_coatRoughnessAnisotropyTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatIor")], s.prototype, "_coatIor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatDarkening")], s.prototype, "_coatDarkening", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "coatDarkeningTexture")], s.prototype, "_coatDarkeningTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryNormalTexture")], s.prototype, "_geometryNormalTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryTangent")], s.prototype, "_geometryTangent", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryTangentTexture")], s.prototype, "_geometryTangentTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryCoatNormalTexture")], s.prototype, "_geometryCoatNormalTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryCoatTangent")], s.prototype, "_geometryCoatTangent", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryCoatTangentTexture")], s.prototype, "_geometryCoatTangentTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryOpacity")], s.prototype, "_geometryOpacity", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "geometryOpacityTexture")], s.prototype, "_geometryOpacityTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "emissionLuminance")], s.prototype, "_emissionLuminance", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "emissionColor")], s.prototype, "_emissionColor", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "emissionColorTexture")], s.prototype, "_emissionColorTexture", void 0);
i([u("_markAllSubMeshesAsTexturesDirty", "ambientOcclusionTexture")], s.prototype, "_ambientOcclusionTexture", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "directIntensity", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "environmentIntensity", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useSpecularWeightFromTextureAlpha", void 0);
i([A(), T("_markAllSubMeshesAsTexturesAndMiscDirty")], s.prototype, "forceAlphaTest", void 0);
i([A(), T("_markAllSubMeshesAsTexturesAndMiscDirty")], s.prototype, "alphaCutOff", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useAmbientOcclusionFromMetallicTextureRed", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useAmbientInGrayScale", void 0);
i([A()], s.prototype, "usePhysicalLightFalloff", null);
i([A()], s.prototype, "useGLTFLightFalloff", null);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useObjectSpaceNormalMap", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useParallax", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useParallaxOcclusion", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "parallaxScaleBias", void 0);
i([A(), T("_markAllSubMeshesAsLightsDirty")], s.prototype, "disableLighting", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "forceIrradianceInFragment", void 0);
i([A(), T("_markAllSubMeshesAsLightsDirty")], s.prototype, "maxSimultaneousLights", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "invertNormalMapX", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "invertNormalMapY", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "twoSidedLighting", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useAlphaFresnel", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useLinearAlphaFresnel", void 0);
i([T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "environmentBRDFTexture", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "forceNormalForward", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "enableSpecularAntiAliasing", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useHorizonOcclusion", void 0);
i([A(), T("_markAllSubMeshesAsTexturesDirty")], s.prototype, "useRadianceOcclusion", void 0);
i([A(), T("_markAllSubMeshesAsMiscDirty")], s.prototype, "unlit", void 0);
i([A(), T("_markAllSubMeshesAsMiscDirty")], s.prototype, "applyDecalMapAfterDetailMap", void 0);
i([T("_markAllSubMeshesAsMiscDirty")], s.prototype, "debugMode", void 0);
i([A()], s.prototype, "transparencyMode", null);
Ne("BABYLON.OpenPBRMaterial", s);
export {
  s as OpenPBRMaterial, V as OpenPBRMaterialDefines
};