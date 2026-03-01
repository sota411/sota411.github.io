import {
  F
}
from "./flowGraphCachedOperationBlock.CkXnwMJz.js";
import {
  an as l,
  ao as n,
  az as h,
  a as g,
  aj as o,
  ap as V,
  aA as c,
  V as D,
  a3 as G,
  a6 as _,
  a1 as i,
  aB as I,
  aC as w,
  aD as m,
  aE as d
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import "./_commonjsHelpers.CqkleIqs.js";
class s extends F {
  constructor(t, a, e) {
    super(a, e);
    for (let p = 0; p < t; p++) this.registerDataInput(`input_${p}`, _, 0)
  }

}
class r extends G {
  constructor(t, a, e) {
    super(e), this.registerDataInput("input", a);
    for (let p = 0; p < t; p++) this.registerDataOutput(`output_${p}`, _, 0)
  }

}
class B extends s {
  constructor(t) {
    super(2, c, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedVector") || t._setExecutionVariable(this, "cachedVector", new D);
    const a = t._getExecutionVariable(this, "cachedVector", null);
    return a.set(this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t)), a
  }
  getClassName() {
    return "FlowGraphCombineVector2Block"
  }

}
i("FlowGraphCombineVector2Block", B);
class k extends s {
  constructor(t) {
    super(3, o, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedVector") || t._setExecutionVariable(this, "cachedVector", new V);
    const a = t._getExecutionVariable(this, "cachedVector", null);
    return a.set(this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_2").getValue(t)), a
  }
  getClassName() {
    return "FlowGraphCombineVector3Block"
  }

}
i("FlowGraphCombineVector3Block", k);
class b extends s {
  constructor(t) {
    super(4, h, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedVector") || t._setExecutionVariable(this, "cachedVector", new g);
    const a = t._getExecutionVariable(this, "cachedVector", null);
    return a.set(this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_3").getValue(t)), a
  }
  getClassName() {
    return "FlowGraphCombineVector4Block"
  }

}
i("FlowGraphCombineVector4Block", b);
class E extends s {
  constructor(t) {
    super(16, l, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedMatrix") || t._setExecutionVariable(this, "cachedMatrix", new n);
    const a = t._getExecutionVariable(this, "cachedMatrix", null);
    return this.config?.inputIsColumnMajor ? a.set(this.getDataInput("input_0").getValue(t), this.getDataInput("input_4").getValue(t), this.getDataInput("input_8").getValue(t), this.getDataInput("input_12").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_5").getValue(t), this.getDataInput("input_9").getValue(t), this.getDataInput("input_13").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_6").getValue(t), this.getDataInput("input_10").getValue(t), this.getDataInput("input_14").getValue(t), this.getDataInput("input_3").getValue(t), this.getDataInput("input_7").getValue(t), this.getDataInput("input_11").getValue(t), this.getDataInput("input_15").getValue(t)) : a.set(this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_3").getValue(t), this.getDataInput("input_4").getValue(t), this.getDataInput("input_5").getValue(t), this.getDataInput("input_6").getValue(t), this.getDataInput("input_7").getValue(t), this.getDataInput("input_8").getValue(t), this.getDataInput("input_9").getValue(t), this.getDataInput("input_10").getValue(t), this.getDataInput("input_11").getValue(t), this.getDataInput("input_12").getValue(t), this.getDataInput("input_13").getValue(t), this.getDataInput("input_14").getValue(t), this.getDataInput("input_15").getValue(t)), a
  }
  getClassName() {
    return "FlowGraphCombineMatrixBlock"
  }

}
i("FlowGraphCombineMatrixBlock", E);
class M extends s {
  constructor(t) {
    super(4, I, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedMatrix") || t._setExecutionVariable(this, "cachedMatrix", new w);
    const a = t._getExecutionVariable(this, "cachedMatrix", null),
      e = this.config?.inputIsColumnMajor ? [this.getDataInput("input_0").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_3").getValue(t)] : [this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_3").getValue(t)];
    return a.fromArray(e), a
  }
  getClassName() {
    return "FlowGraphCombineMatrix2DBlock"
  }

}
i("FlowGraphCombineMatrix2DBlock", M);
class C extends s {
  constructor(t) {
    super(9, m, t)
  }
  _doOperation(t) {
    t._hasExecutionVariable(this, "cachedMatrix") || t._setExecutionVariable(this, "cachedMatrix", new d);
    const a = t._getExecutionVariable(this, "cachedMatrix", null),
      e = this.config?.inputIsColumnMajor ? [this.getDataInput("input_0").getValue(t), this.getDataInput("input_3").getValue(t), this.getDataInput("input_6").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_4").getValue(t), this.getDataInput("input_7").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_5").getValue(t), this.getDataInput("input_8").getValue(t)] : [this.getDataInput("input_0").getValue(t), this.getDataInput("input_1").getValue(t), this.getDataInput("input_2").getValue(t), this.getDataInput("input_3").getValue(t), this.getDataInput("input_4").getValue(t), this.getDataInput("input_5").getValue(t), this.getDataInput("input_6").getValue(t), this.getDataInput("input_7").getValue(t), this.getDataInput("input_8").getValue(t)];
    return a.fromArray(e), a
  }
  getClassName() {
    return "FlowGraphCombineMatrix3DBlock"
  }

}
i("FlowGraphCombineMatrix3DBlock", C);
class O extends r {
  constructor(t) {
    super(2, c, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = D.Zero(), this.getDataInput("input").setValue(a, t)), this.getDataOutput("output_0").setValue(a.x, t), this.getDataOutput("output_1").setValue(a.y, t)
  }
  getClassName() {
    return "FlowGraphExtractVector2Block"
  }

}
i("FlowGraphExtractVector2Block", O);
class f extends r {
  constructor(t) {
    super(3, o, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = V.Zero(), this.getDataInput("input").setValue(a, t)), this.getDataOutput("output_0").setValue(a.x, t), this.getDataOutput("output_1").setValue(a.y, t), this.getDataOutput("output_2").setValue(a.z, t)
  }
  getClassName() {
    return "FlowGraphExtractVector3Block"
  }

}
i("FlowGraphExtractVector3Block", f);
class y extends r {
  constructor(t) {
    super(4, h, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = g.Zero(), this.getDataInput("input").setValue(a, t)), this.getDataOutput("output_0").setValue(a.x, t), this.getDataOutput("output_1").setValue(a.y, t), this.getDataOutput("output_2").setValue(a.z, t), this.getDataOutput("output_3").setValue(a.w, t)
  }
  getClassName() {
    return "FlowGraphExtractVector4Block"
  }

}
i("FlowGraphExtractVector4Block", y);
class N extends r {
  constructor(t) {
    super(16, l, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = n.Identity(), this.getDataInput("input").setValue(a, t));
    for (let e = 0; e < 16; e++) this.getDataOutput(`output_${e}`).setValue(a.m[e], t)
  }
  getClassName() {
    return "FlowGraphExtractMatrixBlock"
  }

}
i("FlowGraphExtractMatrixBlock", N);
class R extends r {
  constructor(t) {
    super(4, I, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = new w, this.getDataInput("input").setValue(a, t));
    for (let e = 0; e < 4; e++) this.getDataOutput(`output_${e}`).setValue(a.m[e], t)
  }
  getClassName() {
    return "FlowGraphExtractMatrix2DBlock"
  }

}
i("FlowGraphExtractMatrix2DBlock", R);
class T extends r {
  constructor(t) {
    super(9, m, t)
  }
  _updateOutputs(t) {
    let a = this.getDataInput("input")?.getValue(t);
    a || (a = new d, this.getDataInput("input").setValue(a, t));
    for (let e = 0; e < 9; e++) this.getDataOutput(`output_${e}`).setValue(a.m[e], t)
  }
  getClassName() {
    return "FlowGraphExtractMatrix3DBlock"
  }

}
i("FlowGraphExtractMatrix3DBlock", T);
export {
  M as FlowGraphCombineMatrix2DBlock, C as FlowGraphCombineMatrix3DBlock, E as FlowGraphCombineMatrixBlock, B as FlowGraphCombineVector2Block, k as FlowGraphCombineVector3Block, b as FlowGraphCombineVector4Block, R as FlowGraphExtractMatrix2DBlock, T as FlowGraphExtractMatrix3DBlock, N as FlowGraphExtractMatrixBlock, O as FlowGraphExtractVector2Block, f as FlowGraphExtractVector3Block, y as FlowGraphExtractVector4Block
};