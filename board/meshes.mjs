// Shapes for the trail scene, built as flat vertex arrays the scene hands to
// MeshGeometry (src/meshgeometry.h). Every vertex is 12 floats: position,
// normal, texture coordinate, then colour (linear RGBA).
//
// A part is { tris, color, matrix }: a list of triangles from one of the
// primitives below, its colour, and where it sits. `merge` joins parts into
// one array, so a tree of a trunk and three cones is a single mesh.

export const STRIDE = 12;

// ---- Colour: '#rrggbb' to linear RGB, as the scene's lighting expects.
function toLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
export function linear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

// ---- Matrices: column-major 4x4, three.js Euler order XYZ.
export function matrix(x, y, z, rx, ry, rz, sx, sy, sz) {
  rx = rx || 0; ry = ry || 0; rz = rz || 0;
  sx = sx === undefined ? 1 : sx; sy = sy === undefined ? sx : sy; sz = sz === undefined ? sx : sz;
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  // Rotation R = Rx * Ry * Rz, as three.js composes 'XYZ'.
  const r = [
    c * e, af + be * d, bf - ae * d,
    -c * f, ae - bf * d, be + af * d,
    d, -b * c, a * c
  ];
  return [
    r[0] * sx, r[1] * sx, r[2] * sx, 0,
    r[3] * sy, r[4] * sy, r[5] * sy, 0,
    r[6] * sz, r[7] * sz, r[8] * sz, 0,
    x || 0, y || 0, z || 0, 1
  ];
}
export function multiply(m, n) {
  const o = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += m[k * 4 + row] * n[col * 4 + k];
      o[col * 4 + row] = s;
    }
  }
  return o;
}

// ---- Triangles. Each is [ax, ay, az, bx, by, bz, cx, cy, cz] with its
// normals [na, nb, nc] (each [x, y, z]), counter-clockwise seen from outside.
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

// A triangle of a convex shape around the origin: turned to face outward,
// with a flat normal unless smooth normals are given.
function outward(out, a, b, c, na, nb, nc) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
  const centre = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const flat = norm(n);
  if (dot(n, centre) < 0) {
    out.push({ p: [a, c, b], n: na ? [na, nc, nb] : [[-flat[0], -flat[1], -flat[2]], [-flat[0], -flat[1], -flat[2]], [-flat[0], -flat[1], -flat[2]]] });
  } else {
    out.push({ p: [a, b, c], n: na ? [na, nb, nc] : [flat, flat, flat] });
  }
}

// Centred on the origin, from -h/2 to h/2, like three's CylinderGeometry.
export function cylinder(rTop, rBottom, h, seg, smooth) {
  const out = [];
  const slope = (rBottom - rTop) / h;
  const ring = function (r, y) {
    const pts = [];
    for (let i = 0; i < seg; i++) {
      const t = i / seg * Math.PI * 2;
      pts.push([r * Math.sin(t), y, r * Math.cos(t)]);
    }
    return pts;
  };
  const top = ring(rTop, h / 2), bottom = ring(rBottom, -h / 2);
  const sideN = function (i) {
    const t = i / seg * Math.PI * 2;
    return norm([Math.sin(t), slope, Math.cos(t)]);
  };
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const n = smooth ? [sideN(i), sideN(j)] : null;
    if (rTop > 0) outward(out, top[i], bottom[i], top[j], n && n[0], n && n[0], n && n[1]);
    outward(out, bottom[i], bottom[j], top[j], n && n[0], n && n[1], n && n[1]);
    if (rTop > 0) outward(out, [0, h / 2, 0], top[i], top[j]);
    outward(out, [0, -h / 2, 0], bottom[i], bottom[j]);
  }
  return out;
}
export function cone(r, h, seg, smooth) {
  return cylinder(0, r, h, seg, smooth);
}

// A sphere, or the top part of one (thetaLength below PI), like three's.
export function sphere(r, ws, hs, thetaLength, smooth) {
  thetaLength = thetaLength === undefined ? Math.PI : thetaLength;
  smooth = smooth === undefined ? true : smooth;
  const out = [];
  const at = function (u, v) {
    const phi = u / ws * Math.PI * 2, theta = v / hs * thetaLength;
    return [-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta)];
  };
  for (let v = 0; v < hs; v++) {
    for (let u = 0; u < ws; u++) {
      const a = at(u, v), b = at(u + 1, v), c = at(u + 1, v + 1), d = at(u, v + 1);
      const n = function (p) { return smooth ? norm(p) : null; };
      if (v > 0) outward(out, a, d, b, n(a), n(d), n(b));
      outward(out, b, d, c, n(b), n(d), n(c));
    }
  }
  return out;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [-1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, 0, 0, -1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, PHI, 0, -1, PHI, 0, 1, -PHI, 0, -1, -PHI, 0, 1];
const ICO_F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
const IR = 1 / PHI;
const DOD_V = [-1, -1, -1, -1, -1, 1, -1, 1, -1, -1, 1, 1, 1, -1, -1, 1, -1, 1, 1, 1, -1, 1, 1, 1,
  0, -IR, -PHI, 0, -IR, PHI, 0, IR, -PHI, 0, IR, PHI, -IR, -PHI, 0, -IR, PHI, 0, IR, -PHI, 0, IR, PHI, 0,
  -PHI, 0, -IR, PHI, 0, -IR, -PHI, 0, IR, PHI, 0, IR];
const DOD_F = [3, 11, 7, 3, 7, 15, 3, 15, 13, 7, 19, 17, 7, 17, 6, 7, 6, 15, 17, 4, 8, 17, 8, 10, 17, 10, 6,
  8, 0, 16, 8, 16, 2, 8, 2, 10, 0, 12, 1, 0, 1, 18, 0, 18, 16, 6, 10, 2, 6, 2, 13, 6, 13, 15,
  2, 16, 18, 2, 18, 3, 2, 3, 13, 18, 1, 9, 18, 9, 11, 18, 11, 3, 4, 14, 12, 4, 12, 0, 4, 0, 8,
  11, 9, 5, 11, 5, 19, 11, 19, 7, 19, 5, 14, 19, 14, 4, 19, 4, 17, 1, 12, 14, 1, 14, 5, 1, 5, 9];
function polyhedron(V, F, r) {
  const pts = [];
  for (let i = 0; i < V.length; i += 3) {
    const n = norm([V[i], V[i + 1], V[i + 2]]);
    pts.push([n[0] * r, n[1] * r, n[2] * r]);
  }
  const out = [];
  for (let i = 0; i < F.length; i += 3) outward(out, pts[F[i]], pts[F[i + 1]], pts[F[i + 2]]);
  return out;
}
export function icosahedron(r) { return polyhedron(ICO_V, ICO_F, r); }
export function dodecahedron(r) { return polyhedron(DOD_V, DOD_F, r); }
// For the tests: the faces of each, to prove each is a face of the hull.
export const POLYHEDRA = { icosahedron: [ICO_V, ICO_F], dodecahedron: [DOD_V, DOD_F] };

export function box(w, h, d) {
  const out = [];
  const x = w / 2, y = h / 2, z = d / 2;
  const c = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
  faces.forEach(function (f) {
    outward(out, c[f[0]], c[f[1]], c[f[2]]);
    outward(out, c[f[0]], c[f[2]], c[f[3]]);
  });
  return out;
}

// A ring in the XY plane, like three's TorusGeometry; normals point away
// from the tube's centre line.
export function torus(R, tube, radialSeg, tubularSeg) {
  const out = [];
  const at = function (j, i) {
    const u = i / tubularSeg * Math.PI * 2, v = j / radialSeg * Math.PI * 2;
    const p = [(R + tube * Math.cos(v)) * Math.cos(u), (R + tube * Math.cos(v)) * Math.sin(u), tube * Math.sin(v)];
    const c = [R * Math.cos(u), R * Math.sin(u), 0];
    return { p: p, n: norm(sub(p, c)) };
  };
  for (let j = 0; j < radialSeg; j++) {
    for (let i = 0; i < tubularSeg; i++) {
      const a = at(j, i), b = at(j + 1, i), c = at(j + 1, i + 1), d = at(j, i + 1);
      const tri = function (p, q, s) {
        const n = cross(sub(q.p, p.p), sub(s.p, p.p));
        if (dot(n, p.n) < 0) out.push({ p: [p.p, s.p, q.p], n: [p.n, s.n, q.n] });
        else out.push({ p: [p.p, q.p, s.p], n: [p.n, q.n, s.n] });
      };
      tri(a, b, d);
      tri(b, c, d);
    }
  }
  return out;
}

// One flat triangle, seen from both sides (a bird's wing).
export function wing(a, b, c) {
  const n = norm(cross(sub(b, a), sub(c, a)));
  const m = [-n[0], -n[1], -n[2]];
  return [{ p: [a, b, c], n: [n, n, n] }, { p: [a, c, b], n: [m, m, m] }];
}

// A w by h rectangle facing +z, seen from both sides (a flag).
export function card(w, h) {
  const x = w / 2, y = h / 2;
  const f = [0, 0, 1], k = [0, 0, -1];
  const a = [-x, -y, 0], b = [x, -y, 0], c = [x, y, 0], d = [-x, y, 0];
  return [{ p: [a, b, c], n: [f, f, f] }, { p: [a, c, d], n: [f, f, f] },
          { p: [a, c, b], n: [k, k, k] }, { p: [a, d, c], n: [k, k, k] }];
}

// ---- Shapes that grow. The same corner always moves the same way, so faces
// that share one stay joined.
function wobble(p, seed) {
  const s = Math.sin(p[0] * 12.9898 + p[1] * 78.233 + p[2] * 37.719 + seed * 4.137) * 43758.5453;
  return s - Math.floor(s);
}

// A round lump with uneven sides: a leafy crown, a bush, a boulder. `fine`
// splits each face in four. `rough` is how far a corner strays, 0 to 1.
export function lump(r, fine, rough, seed) {
  let pts = [], faces = ICO_F.slice();
  for (let i = 0; i < ICO_V.length; i += 3) pts.push(norm([ICO_V[i], ICO_V[i + 1], ICO_V[i + 2]]));
  if (fine) {
    const mid = {}, next = [];
    const half = function (a, b) {
      const key = Math.min(a, b) + '/' + Math.max(a, b);
      if (mid[key] === undefined) {
        mid[key] = pts.length;
        pts.push(norm([pts[a][0] + pts[b][0], pts[a][1] + pts[b][1], pts[a][2] + pts[b][2]]));
      }
      return mid[key];
    };
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i], b = faces[i + 1], c = faces[i + 2], ab = half(a, b), bc = half(b, c), ca = half(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    faces = next;
  }
  pts = pts.map(function (p) {
    const k = r * (1 + (wobble(p, seed) - 0.5) * rough);
    return [p[0] * k, p[1] * k, p[2] * k];
  });
  const out = [];
  for (let i = 0; i < faces.length; i += 3) outward(out, pts[faces[i]], pts[faces[i + 1]], pts[faces[i + 2]]);
  return out;
}

// One tier of a fir: a skirt of boughs from a point, long and short in turn,
// the tips hanging. Open below, where nobody looks.
export function skirt(r, h, boughs, seed) {
  const out = [], ring = [];
  for (let i = 0; i < boughs * 2; i++) {
    const long = i % 2 === 0, k = wobble([i, boughs, 0], seed);
    const t = (i + (k - 0.5) * 0.5) / (boughs * 2) * Math.PI * 2;
    const reach = r * (long ? 0.92 + 0.22 * k : 0.66 + 0.1 * k);
    ring.push([Math.sin(t) * reach, long ? -h * 0.1 * k : h * 0.2, Math.cos(t) * reach]);
  }
  for (let i = 0; i < ring.length; i++) outward(out, [0, h, 0], ring[i], ring[(i + 1) % ring.length]);
  return out;
}

// Blades from one root, bent outward. Their normals lean up, so grass takes
// the light the ground under it does, on both sides.
export function tuft(blades, h, width, spread, seed) {
  const out = [];
  for (let i = 0; i < blades; i++) {
    const k = wobble([i, 1, 0], seed), t = (i + k) / blades * Math.PI * 2;
    const x = Math.sin(t), z = Math.cos(t), tall = h * (0.65 + 0.5 * wobble([i, 2, 0], seed));
    const a = [x * 0.8 - z * width / 2, 0, z * 0.8 + x * width / 2], b = [x * 0.8 + z * width / 2, 0, z * 0.8 - x * width / 2];
    const n = norm([x * 0.35, 1, z * 0.35]);
    const tip = [x * spread, tall, z * spread];
    out.push({ p: [a, b, tip], n: [n, n, n] }, { p: [b, a, tip], n: [n, n, n] });
  }
  return out;
}

// A body drawn round a line: at each point of `spine`, [x, y, z, wide, deep],
// an oval as wide as that to left and right and as deep the other way, and
// the ends closed. For limbs, hats, boots and small animals.
export function tube(spine, seg) {
  let last = null;
  const rings = spine.map(function (s, i) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
    const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    // Each oval carries on from the one before, so a line that doubles back
    // does not twist what is drawn round it.
    const k = last ? dot(last, t) : 0;
    const side = last ? norm([last[0] - t[0] * k, last[1] - t[1] * k, last[2] - t[2] * k]) : cross(norm([0, t[2], -t[1]]), t), up = cross(t, side);
    last = side;
    const ring = [];
    for (let k = 0; k < seg; k++) {
      const u = (k + 0.5) / seg * Math.PI * 2, c = Math.cos(u) * s[3], d = Math.sin(u) * (s[4] === undefined ? s[3] : s[4]);
      ring.push([s[0] + side[0] * c + up[0] * d, s[1] + side[1] * c + up[1] * d, s[2] + side[2] * c + up[2] * d]);
    }
    return ring;
  });
  const out = [], face = function (a, b, c, from) {
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-6) return;
    const o = [(a[0] + b[0] + c[0]) / 3 - from[0], (a[1] + b[1] + c[1]) / 3 - from[1], (a[2] + b[2] + c[2]) / 3 - from[2]];
    const flat = norm(n);
    if (dot(n, o) >= 0) out.push({ p: [a, b, c], n: [flat, flat, flat] });
    else { const back = [-flat[0], -flat[1], -flat[2]]; out.push({ p: [a, c, b], n: [back, back, back] }); }
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const m = [0, 1, 2].map(function (k) { return (spine[i][k] + spine[i + 1][k]) / 2; });
    for (let k = 0; k < seg; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % seg], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % seg];
      face(a, b, d, m); face(a, d, c, m);
    }
  }
  [0, rings.length - 1].forEach(function (i) {
    const inner = spine[i ? i - 1 : 1];
    for (let k = 1; k + 1 < seg; k++) face(rings[i][0], rings[i][k], rings[i][k + 1], inner);
  });
  return out;
}

// Eight facets, for buds and petals too small to need more.
export function bud(r) {
  const out = [], k = r * 1.15;
  for (let i = 0; i < 4; i++) {
    const t = i / 4 * Math.PI * 2, u = t + Math.PI / 2;
    const a = [Math.cos(t) * k, 0, Math.sin(t) * k], b = [Math.cos(u) * k, 0, Math.sin(u) * k];
    [1, -1].forEach(function (up) {
      const n = norm([a[0] + b[0], up * k, a[2] + b[2]]), top = [0, up * k, 0];
      out.push({ p: up > 0 ? [a, top, b] : [a, b, top], n: [n, n, n] });
    });
  }
  return out;
}

// A flat leaf or petal lying on the ground, facing up.
export function leaf(length, width) {
  const n = [0, 1, 0], a = [-length / 2, 0, 0], b = [0, 0.4, width / 2], c = [length / 2, 0, 0], d = [0, 0.4, -width / 2];
  return [{ p: [a, b, c], n: [n, n, n] }, { p: [a, c, d], n: [n, n, n] }];
}

// A hole drilled in the ground, drawn flat: a worn lip that slopes in, then
// the far wall catching a little light and the near one in the dark.
export function bore(r, lip, seg) {
  const out = [], up = [0, 1, 0];
  const ring = function (k, y) {
    const pts = [];
    for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2; pts.push([Math.sin(t) * k, y, Math.cos(t) * k]); }
    return pts;
  };
  const wide = ring(r + lip, 0.25), edge = ring(r, 0.7);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const n = function (p) { return norm([-p[0] / r * 0.55, 1, -p[2] / r * 0.55]); };
    out.push({ p: [wide[i], wide[j], edge[j]], n: [up, up, n(edge[j])] });
    out.push({ p: [wide[i], edge[j], edge[i]], n: [up, n(edge[j]), n(edge[i])] });
    out.push({ p: [[0, 0.7, 0], edge[i], edge[j]], n: [up, up, up] });
  }
  return out;
}

// ---- Joining parts. Returns { vertices: Float32Array, count }.
export function countVertices(parts) {
  let n = 0;
  for (let i = 0; i < parts.length; i++) n += parts[i].tris.length * 3;
  return n;
}

// A part's corners in one plain run of numbers, position, normal and colour,
// already where the part sits: a place has half a million of them, and Qt's
// engine reads these far quicker than triangles made of arrays.
//
// `part.shade(x, y, z, nx, ny, nz)` gives each corner its own light and dark:
// a number to multiply the colour by, or a colour of its own as [r, g, b].
// `part.own` keeps a part (a trunk, snow) out of a planting's tint.
const RUN = 9;
function flatten(part) {
  const tris = part.tris, out = new Float64Array(tris.length * 3 * RUN);
  const m = part.matrix || matrix(), color = part.color ? linear(part.color) : [1, 1, 1], shade = part.shade;
  // Normals take the inverse transpose; for rotation with scale that is the
  // rotation with the scale divided out, so scaling by its inverse squared works.
  const sa = 1 / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), sb = 1 / (m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), sc = 1 / (m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
  let o = 0;
  for (let t = 0; t < tris.length; t++) {
    for (let v = 0; v < 3; v++) {
      const p = tris[t].p[v], n = tris[t].n[v];
      const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
      const a = n[0] * sa, b = n[1] * sb, c = n[2] * sc;
      let nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const k = shade ? shade(x, y, z, nx, ny, nz) : 1, own = typeof k !== 'number';
      out[o] = x; out[o + 1] = y; out[o + 2] = z;
      out[o + 3] = nx; out[o + 4] = ny; out[o + 5] = nz;
      out[o + 6] = own ? k[0] : color[0] * k; out[o + 7] = own ? k[1] : color[1] * k; out[o + 8] = own ? k[2] : color[2] * k;
      o += RUN;
    }
  }
  return { corners: out, alpha: part.alpha === undefined ? 1 : part.alpha, own: !!part.own };
}

// Writes flattened parts into `into` (a Float32Array) from vertex `at`, moved
// by `m` (a matrix) and tinted. Returns the next vertex.
function write(into, at, flats, m, tint) {
  let o = at * STRIDE;
  m = m || matrix();
  const a0 = m[0], a1 = m[1], a2 = m[2], b0 = m[4], b1 = m[5], b2 = m[6], c0 = m[8], c1 = m[9], c2 = m[10];
  const x = m[12], y = m[13], z = m[14];
  const sa = 1 / (a0 * a0 + a1 * a1 + a2 * a2), sb = 1 / (b0 * b0 + b1 * b1 + b2 * b2), sc = 1 / (c0 * c0 + c1 * c1 + c2 * c2);
  for (let i = 0; i < flats.length; i++) {
    const from = flats[i].corners, end = from.length, alpha = flats[i].alpha;
    const plain = !tint || flats[i].own, tr = plain ? 1 : tint[0], tg = plain ? 1 : tint[1], tb = plain ? 1 : tint[2];
    for (let k = 0; k < end; k += RUN) {
      const px = from[k], py = from[k + 1], pz = from[k + 2];
      const nx = from[k + 3] * sa, ny = from[k + 4] * sb, nz = from[k + 5] * sc;
      const u = a0 * nx + b0 * ny + c0 * nz, v = a1 * nx + b1 * ny + c1 * nz, w = a2 * nx + b2 * ny + c2 * nz;
      const l = Math.sqrt(u * u + v * v + w * w) || 1;
      into[o] = a0 * px + b0 * py + c0 * pz + x;
      into[o + 1] = a1 * px + b1 * py + c1 * pz + y;
      into[o + 2] = a2 * px + b2 * py + c2 * pz + z;
      into[o + 3] = u / l; into[o + 4] = v / l; into[o + 5] = w / l;
      into[o + 8] = from[k + 6] * tr; into[o + 9] = from[k + 7] * tg; into[o + 10] = from[k + 8] * tb; into[o + 11] = alpha;
      o += STRIDE;
    }
  }
  return o / STRIDE;
}

export function merge(parts) {
  return stamp([{ parts: parts, placements: [null] }]);
}

// Many things stamped at many places (a whole stand of pines), in one array
// so it draws in one go. Each group is { parts, placements, tints }: the parts
// of one shape, a matrix for each place it stands, and a colour to multiply
// by, or none.
export function stamp(groups) {
  let count = 0;
  for (let i = 0; i < groups.length; i++) count += countVertices(groups[i].parts) * groups[i].placements.length;
  const vertices = new Float32Array(count * STRIDE);
  let at = 0;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i], flats = g.parts.map(flatten);
    for (let k = 0; k < g.placements.length; k++) at = write(vertices, at, flats, g.placements[k], g.tints && g.tints[k]);
  }
  return { vertices: vertices, count: at };
}
