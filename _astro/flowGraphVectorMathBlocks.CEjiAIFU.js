import {
  aq as u,
  ae as x,
  ap as F,
  aj as s,
  am as c,
  a3 as f,
  a6 as i,
  a7 as y,
  an as A,
  a9 as w,
  aA as d,
  a4 as h,
  aV as p,
  a as C,
  a1 as a
}
from "./Layout.astro_astro_type_script_index_0_lang.DuVT18vk.js";
import {
  F as n
}
from "./flowGraphBinaryOperationBlock.D4u_q6KA.js";
import {
  F as B
}
from "./flowGraphUnaryOperationBlock._pJJOZqU.js";
import "./_commonjsHelpers.CqkleIqs.js";
import "./flowGraphCachedOperationBlock.CkXnwMJz.js";

function D(e, o) {
  return e.x * o.x + e.y * o.y + e.z * o.z
}

function T(e, o) {
  return Math.acos(x(u.Dot(e, o))) * 2
}

function N(e, o) {
  const r = new u;
  return R(e, o, r), r
}

function R(e, o, r) {
  const t = F.Cross(e, o),
    l = Math.acos(x(D(e, o), -1, 1));
  return u.RotationAxisToRef(t, l, r), r
}
const G = "cachedOperationAxis",
  V = "cachedOperationAngle",
  k = "cachedExecutionId";
class Q extends B {
  constructor(o) {
    super(h, i, r => this._polymorphicLength(r), "FlowGraphLengthBlock", o)
  }
  _polymorphicLength(o) {
    switch (p(o)) {
      case "Vector2":
      case "Vector3":
      case "Vector4":
      case "Quaternion":
        return o.length();
      default:
        throw new Error(`Cannot compute length of value ${o}`)
    }

  }

}
a("FlowGraphLengthBlock", Q);
class z extends B {
  constructor(o) {
    super(h, h, r => this._polymorphicNormalize(r), "FlowGraphNormalizeBlock", o)
  }
  _polymorphicNormalize(o) {
    const r = p(o);
    let t;
    switch (r) {
      case "Vector2":
      case "Vector3":
      case "Vector4":
      case "Quaternion":
        return t = o.normalizeToNew(), this.config?.nanOnZeroLength && o.length() === 0 && t.setAll(NaN), t;
      default:
        throw new Error(`Cannot normalize value ${o}`)
    }

  }

}
a("FlowGraphNormalizeBlock", z);
class _ extends n {
  constructor(o) {
    super(h, h, i, (r, t) => this._polymorphicDot(r, t), "FlowGraphDotBlock", o)
  }
  _polymorphicDot(o, r) {
    switch (p(o)) {
      case "Vector2":
      case "Vector3":
      case "Vector4":
      case "Quaternion":
        return o.dot(r);
      default:
        throw new Error(`Cannot get dot product of ${o} and ${r}`)
    }

  }

}
a("FlowGraphDotBlock", _);
class E extends n {
  constructor(o) {
    super(s, s, s, (r, t) => F.Cross(r, t), "FlowGraphCrossBlock", o)
  }

}
a("FlowGraphCrossBlock", E);
class O extends n {
  constructor(o) {
    super(d, i, d, (r, t) => r.rotate(t), "FlowGraphRotate2DBlock", o)
  }

}
a("FlowGraphRotate2DBlock", O);
class I extends n {
  constructor(o) {
    super(s, c, s, (r, t) => r.applyRotationQuaternion(t), "FlowGraphRotate3DBlock", o)
  }

}
a("FlowGraphRotate3DBlock", I);

function L(e, o) {
  switch (p(e)) {
    case "Vector2":
      return o.transformVector(e);
    case "Vector3":
      return o.transformVector(e);
    case "Vector4":
      return e = e, new C(e.x * o.m[0] + e.y * o.m[1] + e.z * o.m[2] + e.w * o.m[3], e.x * o.m[4] + e.y * o.m[5] + e.z * o.m[6] + e.w * o.m[7], e.x * o.m[8] + e.y * o.m[9] + e.z * o.m[10] + e.w * o.m[11], e.x * o.m[12] + e.y * o.m[13] + e.z * o.m[14] + e.w * o.m[15]);
    default:
      throw new Error(`Cannot transform value ${e}`)
  }

}
class M extends n {
  constructor(o) {
    const r = o?.vectorType || "Vector3",
      t = r === "Vector2" ? "Matrix2D" : r === "Vector3" ? "Matrix3D" : "Matrix";
    super(w(r), w(t), w(r), L, "FlowGraphTransformVectorBlock", o)
  }

}
a("FlowGraphTransformVectorBlock", M);
class j extends n {
  constructor(o) {
    super(s, A, s, (r, t) => F.TransformCoordinates(r, t), "FlowGraphTransformCoordinatesBlock", o)
  }

}
a("FlowGraphTransformCoordinatesBlock", j);
class v extends B {
  constructor(o) {
    super(c, c, r => r.conjugate(), "FlowGraphConjugateBlock", o)
  }

}
a("FlowGraphConjugateBlock", v);
class $ extends n {
  constructor(o) {
    super(c, c, i, (r, t) => T(r, t), "FlowGraphAngleBetweenBlock", o)
  }

}
a("FlowGraphAngleBetweenBlock", $);
class q extends n {
  constructor(o) {
    super(s, i, c, (r, t) => u.RotationAxis(r, t), "FlowGraphQuaternionFromAxisAngleBlock", o)
  }

}
a("FlowGraphQuaternionFromAxisAngleBlock", q);
class U extends f {
  constructor(o) {
    super(o), this.a = this.registerDataInput("a", c), this.axis = this.registerDataOutput("axis", s), this.angle = this.registerDataOutput("angle", i), this.isValid = this.registerDataOutput("isValid", y)
  }
  _updateOutputs(o) {
    const r = o._getExecutionVariable(this, k, -1),
      t = o._getExecutionVariable(this, G, null),
      l = o._getExecutionVariable(this, V, null);
    if (t != null && l !== void 0 && l !== null && r === o.executionId) this.axis.setValue(t, o), this.angle.setValue(l, o);
    else try {
      const {
        axis: m,
        angle: g
      } = this.a.getValue(o).toAxisAngle();
      o._setExecutionVariable(this, G, m), o._setExecutionVariable(this, V, g), o._setExecutionVariable(this, k, o.executionId), this.axis.setValue(m, o), this.angle.setValue(g, o), this.isValid.setValue(!0, o)
    }
    catch {
      this.isValid.setValue(!1, o)
    }

  }
  getClassName() {
    return "FlowGraphAxisAngleFromQuaternionBlock"
  }

}
a("FlowGraphAxisAngleFromQuaternionBlock", U);
class S extends n {
  constructor(o) {
    super(s, s, c, (r, t) => N(r, t), "FlowGraphQuaternionFromDirectionsBlock", o)
  }

}
export {
  $ as FlowGraphAngleBetweenBlock, U as FlowGraphAxisAngleFromQuaternionBlock, v as FlowGraphConjugateBlock, E as FlowGraphCrossBlock, _ as FlowGraphDotBlock, Q as FlowGraphLengthBlock, z as FlowGraphNormalizeBlock, q as FlowGraphQuaternionFromAxisAngleBlock, S as FlowGraphQuaternionFromDirectionsBlock, O as FlowGraphRotate2DBlock, I as FlowGraphRotate3DBlock, M as FlowGraphTransformBlock, j as FlowGraphTransformCoordinatesBlock
};