// What stands on the trail board, as meshes for the 3D scene: the rolling
// ground, the trees, bushes and rocks of each place, the pegs in each style,
// and the campfire, critter and birds.

import { WORLD, PLACES, heightAt, plantings, growth, holeAt, shoreX, rng } from './trail.mjs';
import { STRIDE, matrix, multiply as multiplyM, linear, merge, stamp, cylinder, cone, sphere, icosahedron, dodecahedron, box, torus, wing, card,
         lump, bud, skirt, tuft, leaf, bore } from './meshes.mjs';

// ---- The ground: a grid over the board, lifted to the place's hills, with
// texture coordinates for the painted ground (board/ground.mjs).
export const GROUND_COLS = 260, GROUND_ROWS = 280;
export function ground(placeName) {
  const cols = GROUND_COLS, rows = GROUND_ROWS;
  const n = (cols + 1) * (rows + 1);
  const heights = new Float32Array(n);
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) heights[j * (cols + 1) + i] = heightAt(placeName, i / cols * WORLD.w, j / rows * WORLD.h);
  }
  const dx = WORLD.w / cols, dz = WORLD.h / rows;
  const h = function (i, j) {
    return heights[Math.max(0, Math.min(rows, j)) * (cols + 1) + Math.max(0, Math.min(cols, i))];
  };
  const vertices = new Float32Array(n * STRIDE);
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const o = (j * (cols + 1) + i) * STRIDE;
      // Normal from the slopes either side.
      const sx = (h(i + 1, j) - h(i - 1, j)) / (2 * dx), sz = (h(i, j + 1) - h(i, j - 1)) / (2 * dz);
      const l = Math.hypot(sx, 1, sz);
      vertices[o] = i * dx; vertices[o + 1] = h(i, j); vertices[o + 2] = j * dz;
      vertices[o + 3] = -sx / l; vertices[o + 4] = 1 / l; vertices[o + 5] = -sz / l;
      vertices[o + 6] = i / cols; vertices[o + 7] = 1 - j / rows;
      vertices[o + 8] = 1; vertices[o + 9] = 1; vertices[o + 10] = 1; vertices[o + 11] = 1;
    }
  }
  const indices = new Uint32Array(cols * rows * 6);
  let k = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      // Counter-clockwise seen from above (+y).
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  return { vertices: vertices, indices: indices, count: n };
}

// ---- Trees, bushes and rocks. Light falls from above and in front of every
// one, so each is darker low down and deep inside: painted into the corners,
// it costs nothing to draw.
function M(x, y, z, rx, ry, rz, sx, sy, sz) {
  return matrix(x, y, z, rx, ry, rz, sx || 1, sy || 1, sz || 1);
}
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function clamp(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
// From dark at `low` to light at `high`.
function rise(low, high, dark, light) {
  return function (x, y) { return dark + (light - dark) * clamp((y - low) / (high - low)); };
}
// A leafy crown: each lump dark beneath and light on top, and darker where
// it sinks into the rest.
function crown(lumps, colors, low, high) {
  return lumps.map(function (l, i) {
    return { tris: lump(l[3], l[4] || 0, 0.34, i * 7 + l[3]), matrix: M(l[0], l[1], l[2], 0, l[0], 0, 1, 0.86, 1), color: colors[l[5] || 0],
             shade: function (x, y, z, nx, ny) { return (0.42 + 0.72 * clamp((y - low) / (high - low))) * (0.86 + 0.2 * ny); } };
  });
}
const SNOW = '#f2f6fc';
export function treeParts(kind, colors, snow, shape, moss) {
  shape = shape || 0;
  if (kind === 'pine') {
    // Tiers of boughs, long and short, each in the shade of the one above.
    const parts = [{ tris: cylinder(2, 4, 30, 6), matrix: M(0, 14), color: '#5b3f2b', own: true, shade: rise(0, 30, 1, 0.4) }];
    const tiers = shape === 1 ? [[35, 40, 15], [29, 36, 34], [22, 33, 53], [14, 30, 72]] : shape === 2 ? [[27, 42, 18], [23, 38, 42], [17, 34, 64], [10, 28, 84]] : [[32, 42, 14], [26, 38, 36], [20, 34, 57], [12, 30, 77]];
    tiers.forEach(function (t, i) {
      const seed = shape * 10 + i, turn = i * 0.55 + shape, r = t[0], h = t[1], y = t[2];
      parts.push({ tris: skirt(r, h, 7, seed), matrix: M(0, y, 0, 0, turn, 0), color: i > 1 ? colors[1] : colors[0],
                   shade: function (px, py, pz) { const out = clamp(Math.hypot(px, pz) / r); return (0.4 + 1.25 * out * out) * (0.72 + 0.14 * i) + (i === 3 ? 0.6 * (1 - out) : 0); } });
      if (snow) parts.push({ tris: skirt(r * (0.8 + 0.04 * i), h * 0.86, 7, seed), matrix: M(0, y + h * 0.17, 0, 0, turn + 0.1, 0), color: SNOW, own: true,
                             shade: function (px, py, pz) { return 0.72 + 0.28 * clamp(Math.hypot(px, pz) / r * 1.2); } });
    });
    return parts;
  }
  if (kind === 'birch') {
    const lean = shape === 1 ? 0.05 : -0.03;
    const parts = [{ tris: cylinder(1.7, 3.2, 104, 7), matrix: M(0, 52, 0, 0, 0, lean), color: colors[0], own: true, shade: rise(0, 40, 0.7, 1) }];
    [[34, 0.75, 0.3, 30], [48, -0.8, 1.9, 30], [62, 0.7, 3.4, 26], [74, -0.65, 5, 24], [86, 0.5, 0.9, 20], [94, -0.45, 2.6, 16]].forEach(function (b) {
      const at = multiplyM(matrix(0, b[0], 0, 0, b[2] + shape, 0), matrix(0, 0, 0, 0, 0, b[1]));
      parts.push({ tris: cylinder(0.4, 1.1, b[3], 4), matrix: multiplyM(at, matrix(0, b[3] / 2, 0)), color: snow ? '#a59c98' : colors[0], own: true });
    });
    [12, 25, 41, 52, 68, 80].forEach(function (y, i) { parts.push({ tris: cylinder(3.02 - y * 0.0135, 3.1 - y * 0.0135, 1.6 + i % 3, 7), matrix: M(-Math.sin(lean) * (y - 52), y, 0), color: '#33302f', own: true }); });
    if (colors[1]) return parts.concat(crown([[0, 98, 0, 20, 1], [-15, 84, 6, 14, 0, 0], [14, 86, -5, 15, 0, 0], [3, 78, 13, 12, 0, 0], [2, 116, 0, 12, 0, 0]], [colors[1]], 66, 122));
    return parts;
  }
  if (kind === 'maple') {
    // A broad crown of leafy lumps on a forked trunk.
    const parts = [{ tris: cylinder(2.4, 4.4, 42, 7), matrix: M(0, 20), color: '#5a3e2e', own: true, shade: rise(0, 42, 1, 0.45) },
                   { tris: cylinder(1, 1.8, 26, 5), matrix: M(-8, 40, 0, 0, 0, 0.7), color: '#5a3e2e', own: true, shade: function () { return 0.6; } },
                   { tris: cylinder(1, 1.8, 24, 5), matrix: M(8, 42, 2, 0, 0, -0.65), color: '#5a3e2e', own: true, shade: function () { return 0.6; } }];
    const lumps = shape === 1 ? [[0, 62, 0, 25, 1, 0], [-19, 52, 7, 17, 0, 0], [18, 55, -3, 18, 0, 1], [4, 50, 18, 15, 0, 0], [-6, 78, -3, 16, 0, 1], [11, 74, 8, 13, 0, 1]]
      : shape === 2 ? [[0, 66, 0, 23, 1, 0], [-15, 56, 9, 17, 0, 1], [15, 52, 6, 16, 0, 0], [0, 84, -2, 17, 0, 1], [-10, 72, -10, 14, 0, 0], [12, 70, 9, 12, 0, 1]]
      : [[0, 60, 0, 27, 1, 0], [-20, 54, 4, 18, 0, 1], [20, 52, 2, 17, 0, 0], [6, 48, 19, 14, 0, 1], [8, 78, -4, 17, 0, 1], [-12, 73, 6, 14, 0, 0]];
    return parts.concat(crown(lumps, colors, 34, 92));
  }
  if (kind === 'bush') {
    const lumps = shape === 1 ? [[0, 7, 0, 12, 0, 0], [10, 5, 3, 8, 0, 1], [-9, 5, 4, 8, 0, 0], [1, 13, -2, 7, 0, 1]] : shape === 2 ? [[-5, 6, 0, 10, 0, 0], [7, 7, -1, 10, 0, 1], [2, 4, 9, 7, 0, 0]] : [[0, 7, -2, 11, 0, 1], [-10, 4, 2, 7, 0, 0], [9, 4, 5, 7, 0, 0], [-3, 4, 9, 6, 0, 1]];
    const parts = crown(lumps, colors, -4, 17);
    if (snow) lumps.forEach(function (l, i) { parts.push({ tris: lump(l[3] * 0.86, 0, 0.3, i), matrix: M(l[0], l[1] + l[3] * 0.42, l[2], 0, l[0], 0, 1, 0.55, 1), color: SNOW, own: true }); });
    return parts;
  }
  if (kind === 'log') {
    // A fallen trunk with a pale cut end, or a stump.
    const bark = { color: colors[0], own: true };
    const wood = '#c49a68';
    if (shape === 2) return [{ tris: cylinder(8, 10.5, 13, 9), matrix: M(0, 6), color: bark.color, own: true, shade: rise(0, 12, 0.6, 1.1) },
                             { tris: cylinder(7, 7, 0.6, 9), matrix: M(0, 12.8), color: snow ? SNOW : wood, own: true }];
    const parts = [{ tris: cylinder(6.4, 7.6, 60, 9), matrix: M(0, 6, 0, 0, 0, Math.PI / 2), color: bark.color, own: true,
                     shade: function (x, y, z, nx, ny) { return ny > 0.35 && moss && (snow || Math.sin(x / 7 + shape * 2) > -0.1) ? mix(linear(moss), linear(colors[0]), snow ? 0 : 0.45) : 0.6 + 0.6 * clamp(y / 12); } },
                   { tris: cylinder(6.2, 6.2, 0.6, 9), matrix: M(30, 6, 0, 0, 0, Math.PI / 2), color: wood, own: true },
                   { tris: cylinder(6.2, 6.2, 0.6, 9), matrix: M(-30, 6, 0, 0, 0, Math.PI / 2), color: wood, own: true }];
    return parts;
  }
  // A boulder, with moss or snow on whatever faces the sky.
  const top = moss ? linear(moss) : null, stone = linear(colors[0]);
  const skin = function (x, y, z, nx, ny) {
    const k = 0.5 + 0.6 * clamp((y + 4) / 18);
    return top && ny > (snow ? 0.5 : 0.8) ? mix(top, stone, snow ? 0 : 0.35).map(function (c) { return c * (snow ? 1 : k); }) : [stone[0] * k, stone[1] * k, stone[2] * k];
  };
  const parts = [{ tris: lump(1, 1, 0.3, shape * 5 + 2), matrix: M(0, 4, 0, 0, 0, 0, 20, 14, 16), own: true, shade: skin }];
  if (shape !== 1) parts.push({ tris: lump(1, 0, 0.4, shape + 9), matrix: M(17, 1, 7, 0, 0, 0, 9, 7, 8), own: true, shade: skin });
  return parts;
}

// A little warmer or cooler, lighter or darker, so no two trees match.
function tintOf(k, much) {
  const light = 1 + (k - 0.5) * much, warm = (Math.sin(k * 97) * 0.5) * much * 0.5;
  return [light * (1 + warm), light, light * (1 - warm)];
}

// Every tree of a place, one mesh per kind and colourway, in three shapes.
export function forest(placeName) {
  const P = PLACES[placeName];
  return plantings(placeName).map(function (stand) {
    const groups = [0, 1, 2].map(function (shape) {
      return { parts: treeParts(stand.kind, stand.colors, !!P.snow, shape, P.moss), placements: [], tints: [] };
    });
    stand.spots.forEach(function (s, i) {
      const sink = stand.kind === 'log' ? 1.5 : 1;
      groups[i % 3].placements.push(matrix(s[0], heightAt(placeName, s[0], s[1]) - sink, s[1], s[5], s[4], 0, s[2], s[3], s[2]));
      groups[i % 3].tints.push(tintOf((i * 0.618) % 1, 0.42));
    });
    return stamp(groups);
  });
}

// ---- Small growth, too low to cast a shadow worth drawing: one mesh.
function growthParts(kind, P) {
  const blade = function (dark, light, top) { return function (x, y) { return dark + (light - dark) * clamp(y / top); }; };
  if (kind === 'grass') return [{ tris: tuft(5, 13, 2.8, 7, 3), color: P.grass, shade: blade(0.42, 1.3, 13) }];
  if (kind === 'reed') return [{ tris: tuft(7, 34, 2.2, 7, 5), color: '#b59a4a', shade: blade(0.4, 1.1, 34) },
                               { tris: cylinder(1.3, 1.3, 7, 5), matrix: M(1, 31, 0), color: '#5e3a22', own: true }];
  if (kind === 'fern') return [{ tris: tuft(7, 9, 5.5, 14, 8), color: '#3f7434', shade: function (x, y, z) { return 0.4 + 0.75 * clamp(Math.hypot(x, z) / 15); } }];
  if (kind === 'flower' || kind === 'daisy') {
    const petals = kind === 'daisy' ? '#f6f3e6' : '#a47ce6';
    const out = [{ tris: tuft(4, 9, 2, 5, 2), color: P.grass, shade: blade(0.4, 1.1, 9), own: true }];
    [[0, 11, 0], [5, 8.5, 3], [-4, 9.5, 4]].forEach(function (f) {
      out.push({ tris: bud(kind === 'daisy' ? 2.5 : 2.2), matrix: M(f[0], f[1], f[2], 0, 0, 0, 1, 0.55, 1), color: petals });
      if (kind === 'daisy') out.push({ tris: bud(1), matrix: M(f[0], f[1] + 1, f[2]), color: '#f0b429', own: true });
    });
    return out;
  }
  if (kind === 'mushroom') {
    const out = [];
    [[0, 0, 1], [5.5, 2.5, 0.7], [-3.5, 4.5, 0.55]].forEach(function (f) {
      const k = f[2];
      out.push({ tris: cylinder(1.1 * k, 1.5 * k, 7 * k, 6), matrix: M(f[0], 3.5 * k, f[1]), color: '#efe6d4', own: true });
      out.push({ tris: sphere(4 * k, 8, 3, Math.PI / 2, false), matrix: M(f[0], 6.4 * k, f[1], 0, 0, 0, 1, 0.75, 1), color: '#c98f56' });
    });
    return out;
  }
  if (kind === 'pebble') return [{ tris: lump(1, 0, 0.5, 4), matrix: M(0, 0.8, 0, 0, 0, 0, 4.4, 3, 3.6), color: P.stone, shade: function (x, y, z, nx, ny) { return P.snow && ny > 0.6 ? 1.9 : 0.75 + 0.3 * ny; } }];
  // Dry stalks standing out of the snow, each with its seed head.
  if (kind === 'twig') return [[-0.2, 17, 0.3], [0.16, 22, 2.2], [0.42, 14, 4.1]].reduce(function (all, t) {
    const stalk = matrix(0, 0, 0, 0, t[2], t[0]);
    return all.concat([
      { tris: cylinder(0.3, 0.55, t[1], 4), matrix: multiplyM(stalk, matrix(0, t[1] / 2, 0)), color: '#6b5240', own: true },
      { tris: bud(1.1), matrix: multiplyM(stalk, matrix(0, t[1], 0, 0, 0, 0, 1.5, 2.6, 1.5)), color: '#a3673c', own: true }
    ]);
  }, []);
  return [{ tris: leaf(6, 4) , matrix: M(0, 0.7, 0) }];
}
export function undergrowth(placeName) {
  const P = PLACES[placeName];
  return stamp(growth(placeName).map(function (it) {
    const colors = it.kind === 'leaf' ? P.leaves.map(linear) : null;
    const group = { parts: growthParts(it.kind, P), placements: [], tints: [] };
    it.spots.forEach(function (s, i) {
      const flat = it.kind === 'leaf', y = heightAt(placeName, s[0], s[1]);
      const tilt = flat ? Math.atan((heightAt(placeName, s[0], s[1] + 8) - y) / 8) : 0;
      group.placements.push(matrix(s[0], y - (flat ? 0 : 0.6), s[1], -tilt, s[3], 0, s[2], s[2] * (0.8 + 0.4 * s[4]), s[2]));
      group.tints.push(colors ? colors[i % colors.length].map(function (c) { return c * (0.7 + 0.5 * s[4]); }) : tintOf(s[4], 0.6));
    });
    return group;
  }));
}

// ---- The holes, drilled rather than painted, so they stay crisp up close.
export function holes(placeName) {
  const P = PLACES[placeName], deep = linear(P.hole), wall = linear(P.holeWall), rim = linear(P.rim);
  const drilled = function (r) {
    return [{ tris: bore(r, 1.7, 18), own: true, shade: function (x, y, z, nx, ny) {
      const d = Math.hypot(x, z);
      if (d > r + 0.1) return mix(rim, linear(P.path), 0.55);
      if (ny < 0.95) return rim;
      return d < 0.1 ? deep : mix(deep, wall, clamp(0.15 - z / r * 0.85));   // the far wall catches the light
    } }];
  };
  const at = function (h) { return matrix(h.x, heightAt(placeName, h.x, h.y) + 0.35, h.y); };
  const small = [], start = [];
  for (let k = 0; k <= 120; k++) for (let p = 0; p < 2; p++) (k === 0 ? start : small).push(at(holeAt(p, k)));
  return stamp([{ parts: drilled(4.3), placements: small }, { parts: drilled(5.4), placements: start }, { parts: drilled(6.8), placements: [at(holeAt(0, 121))] }]);
}

// ---- The lake: facets that each take the light a little differently, pale
// over the shallows, deep further out, with foam along the shore.
export function lake() {
  const steps = [-34, -14, -4, 4, 26, 60, 112, 160, 220, 295, 390, 510, 660, 850, 1100, 1450, 2000, 3200], rows = 150, y0 = -700, y1 = WORLD.h + 900;
  const r = rng(41), foam = linear('#f3f1e6'), shallow = linear('#5fa9a6'), mid = linear('#2a7088'), deep = linear('#1a4a68');
  const grid = [];
  for (let j = 0; j <= rows; j++) {
    const y = y0 + (y1 - y0) * j / rows, row = [];
    for (let i = 0; i < steps.length; i++) {
      const loose = i < 2 ? 0 : 1, gap = i ? steps[i] - steps[i - 1] : 0;
      row.push([shoreX(y) + steps[i] + (r() - 0.5) * Math.min(gap, 60) * 0.6 * loose, (r() - 0.5) * Math.min(9, 0.5 + i * 0.9) * loose, y + (r() - 0.5) * 14 * loose]);
    }
    grid.push(row);
  }
  const tint = function (p) {
    const d = p[0] - shoreX(p[2]);
    if (d < 1) return foam;
    if (d < 120) return mix(shallow, mid, clamp((d - 1) / 90));
    return mix(mid, deep, clamp((d - 120) / 500));
  };
  const tris = [], face = function (a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1, s = n[1] < 0 ? -1 : 1;
    n = [n[0] / l * s, n[1] / l * s, n[2] / l * s];
    tris.push({ p: s > 0 ? [a, b, c] : [a, c, b], n: [n, n, n] });
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i + 1 < steps.length; i++) {
    const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
    if ((i + j) % 2) { face(a, c, b); face(b, c, d); } else { face(a, c, d); face(a, d, b); }
  }
  return merge([{ tris: tris, shade: function (x, y, z) { return tint([x, y, z]); } }]);
}

// ---- Pegs. Player colours: red for you, blue for the computer, on every
// set. A peg is a list of parts, each a mesh with its own finish:
// { vertices, count, finish, node }. `finish` names a material the scene
// knows; `node` names a part that moves on its own (the firefly's orb, the
// crystal's main point).
export const TONES = [
  { main: '#C8241C', dark: '#5e1612', light: '#ff8a7a' },
  { main: '#1F5BC8', dark: '#14306a', light: '#8ab4ff' }
];
export const PEG_STYLES = ['brass', 'slim', 'firefly', 'toadstool', 'crystal'];
export const PEG_NAMES = { brass: 'Brass', slim: 'Classic', firefly: 'Fireflies', toadstool: 'Toadstools', crystal: 'Crystals' };

function part(tris, m, finish, node) {
  const mesh = merge([{ tris: tris, matrix: m }]);
  return { vertices: mesh.vertices, count: mesh.count, finish: finish, node: node || '' };
}
function parts(list, finish, node) {
  const mesh = merge(list);
  return { vertices: mesh.vertices, count: mesh.count, finish: finish, node: node || '' };
}

// Finishes: brass, darkwood, enamel (the player's colour, lit or not),
// glow (bright, the firefly orb), halo (soft see-through glow), stem,
// spot, glass (crystal), stone, core (crystal's lit heart).
// The ring that marks where a front peg stands.
export const ringMesh = merge([{ tris: torus(6.6, 0.75, 4, 28), matrix: M(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.5) }]);

export function pegParts(style, lit) {
  if (style === 'brass') {
    // A tournament-board peg: polished brass, enamel top in red or blue.
    return [
      part(cylinder(2.6, 1.6, 30, 16, true), M(0, 15), 'brass'),
      part(torus(3.2, 0.9, 8, 20), M(0, 30, 0, Math.PI / 2), 'brass'),
      part(cylinder(5.6, 4.6, 6, 20, true), M(0, 34), 'brass'),
      part(sphere(5.4, 20, 10, Math.PI / 2), M(0, 37, 0, 0, 0, 0, 1, 0.55, 1), 'enamel')
    ];
  }
  if (style === 'firefly') {
    // A thin stake with a glowing orb that drifts above it.
    const out = [
      part(cylinder(0.9, 1.3, 26, 6), M(0, 13), 'darkwood'),
      part(torus(2.4, 0.5, 6, 14), M(0, 26, 0, Math.PI / 2), 'brass'),
      part(sphere(lit ? 4 : 2.6, 18, 12), M(0, 0, 0), 'glow', 'orb')
    ];
    if (lit) out.push(part(sphere(7, 16, 10), M(0, 0, 0), 'halo', 'orb'));
    return out;
  }
  if (style === 'toadstool') {
    // A pale stem, a cap in the player's colour, soft spots.
    const spots = [[0, 25.2, 0], [5, 22.5, 3], [-5, 22.4, 3.2], [3.5, 23, -5], [-4.2, 22.8, -4.4]].map(function (s) {
      return { tris: sphere(1.3, 8, 6), matrix: M(s[0], s[1], s[2], 0, 0, 0, 1, 0.45, 1) };
    });
    return [
      part(cylinder(2.6, 3.4, 20, 12, true), M(0, 10), 'stem'),
      part(sphere(9, 20, 12, Math.PI / 2), M(0, 19, 0, 0, 0, 0, 1, 0.75, 1), 'enamel'),
      parts(spots, 'spot')
    ];
  }
  if (style === 'crystal') {
    // A cluster of six-sided quartz points on a rough stone, lit from a
    // core inside the main point. The dark one is smoky quartz.
    const point = function (r, h) {
      return [{ tris: cylinder(r, r * 1.05, h, 6), matrix: M(0, h / 2) },
              { tris: cone(r, r * 2.1, 6), matrix: M(0, h + r * 1.05) }];
    };
    const placed = function (r, h, x, z, lean, turn, tilt) {
      const outer = matrix(x, 4, z, tilt || 0, turn, lean);
      return point(r, h).map(function (p) {
        return { tris: p.tris, matrix: multiplyM(outer, p.matrix) };
      });
    };
    const out = [
      parts(point(4.6, 26), 'glass', 'main'),
      parts(placed(2.6, 13, 5.2, 2.4, -0.42, 1.1).concat(placed(2.1, 9, -4.6, 1.8, 0.5, 2.3), placed(1.6, 7, -1.2, -4.6, 0.25, 0.8, -0.45)), 'glass'),
      part(dodecahedron(7), M(0, 2.5, 0, 0, 0, 0, 1.25, 0.55, 1.1), 'stone')
    ];
    if (lit) out.push(part(cylinder(1.4, 1.4, 22, 6), M(0, 15), 'core'));
    return out;
  }
  // Classic: a slim shaft with a rounded head.
  return [
    part(cylinder(3.2, 2.4, 34, 14, true), M(0, 17), 'enamel'),
    part(cylinder(4.2, 4.2, 2.4, 16, true), M(0, 33), 'enamel'),
    part(sphere(4.2, 16, 10, Math.PI / 2), M(0, 34), 'enamel')
  ];
}

// ---- Life along the trail.
export function campfireParts(stoneColor) {
  const stones = [], logs = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    stones.push({ tris: dodecahedron(4.2), matrix: M(Math.cos(a) * 15, 2, Math.sin(a) * 15, i, i * 2, 0), color: stoneColor });
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.4;
    // A log leaning into the fire: turned to face out, then tipped.
    logs.push({ tris: cylinder(1.8, 2.2, 26, 6), matrix: multiplyM(matrix(Math.cos(a) * 4, 7, Math.sin(a) * 4, 0, -a, 0), matrix(0, 0, 0, 0, 0, 1.05)), color: '#5b3f2a' });
  }
  logs.push({ tris: cylinder(5, 5, 40, 8), matrix: M(-38, 5, 14, 0, 0.5, Math.PI / 2), color: '#5b3f2a' });
  return merge(stones.concat(logs));
}

export function critterParts(fox, coat, pale) {
  const ball = sphere(1, 10, 8);
  const body = [], head = [];
  const add = function (to, tris, color, px, py, pz, sx, sy, sz, rx, rz) {
    to.push({ tris: tris, matrix: M(px, py, pz, rx || 0, 0, rz || 0, sx || 1, sy || 1, sz || 1), color: color });
  };
  const dark = '#2a2522';
  if (fox) {
    add(body, ball, coat, 0, 13, 0, 7, 6.5, 13);
    add(body, ball, pale, 0, 10, 4, 5, 4.5, 7);
    [[-3.5, 7], [3.5, 7], [-3.5, -7], [3.5, -7]].forEach(function (l) { add(body, cylinder(1.3, 1.1, 9, 5), dark, l[0], 4.5, l[1]); });
    add(body, ball, coat, 0, 14, -17, 4, 4, 11, -0.6);
    add(body, ball, pale, 0, 17.5, -25, 2.6, 2.6, 3.6, 0.5);
    add(head, ball, coat, 0, 0, 0, 5.5, 5, 5.5);
    add(head, cone(2.6, 8, 5), pale, 0, -1.2, 6, 1, 1, 1, Math.PI / 2);
    add(head, ball, dark, 0, -1.2, 10, 1.1, 1.1, 1.1);
    add(head, cone(2.4, 6, 4), coat, -3, 5.5, -0.5);
    add(head, cone(2.4, 6, 4), coat, 3, 5.5, -0.5);
  } else {
    add(body, ball, coat, 0, 10, 0, 7, 7.5, 9.5);
    add(body, ball, pale, 0, 12, -9, 3.2, 3.2, 3.2);
    [[-4, 6], [4, 6]].forEach(function (l) { add(body, ball, coat, l[0], 3, l[1], 1.6, 2.4, 2.6); });
    [[-5, -4], [5, -4]].forEach(function (l) { add(body, ball, coat, l[0], 3, l[1], 2.6, 2.8, 6); });
    add(head, ball, coat, 0, 0, 0, 4.6, 4.8, 5.6);
    add(head, ball, dark, 0, -0.8, 5.4, 0.9, 0.8, 0.8);
    add(head, ball, coat, -1.8, 9, -1.5, 1.4, 6, 0.8, -0.15, 0.15);
    add(head, ball, coat, 1.8, 9, -1.5, 1.4, 6, 0.8, -0.15, -0.15);
  }
  return { body: merge(body), head: merge(head), headAt: fox ? [0, 21, 12] : [0, 18, 8] };
}

export function birdParts() {
  return {
    body: merge([{ tris: sphere(1, 6, 4, Math.PI, false), matrix: M(0, 0, 0, 0, 0, 0, 2, 2, 6), color: '#2b2a28' }]),
    wing: merge([{ tris: wing([0, 0, -3], [0, 0, 4], [13, 0, -1]), color: '#2b2a28' }]),
    flame: merge([{ tris: cone(1, 1, 6), matrix: M(0, 0.5) }]),
    puff: merge([{ tris: icosahedron(5) }])
  };
}

// The finish flag and the sign boards.
export function signParts(board) {
  return {
    pole: merge([{ tris: box(5, 52, 5), matrix: M(0, 26), color: board }]),
    board: merge([{ tris: box(52, 26, 4), matrix: M(0, 52), color: board }])
  };
}
// A chequered flag, caught as it ripples; its near edge is on the pole.
export function flagParts() {
  const squares = [], light = linear('#F8F8FF'), dark = linear('#1b1d24'), w = 7, h = 7;
  const at = function (i, j) { return [i * w, j * h - i * i * 0.12, Math.sin(i * 1.15) * 3.2 * Math.min(1, i / 2)]; };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    const slope = (b[2] - a[2]) / w, l = Math.hypot(slope, 1), f = [-slope / l, 0, 1 / l], k = [slope / l, 0, -1 / l];
    const shine = 1 - slope * 0.5, tone = ((i + j) % 2 ? dark : light).map(function (v) { return v * shine; });
    squares.push({ tris: [{ p: [a, b, c], n: [f, f, f] }, { p: [a, c, d], n: [f, f, f] }, { p: [a, c, b], n: [k, k, k] }, { p: [a, d, c], n: [k, k, k] }],
                   own: true, shade: function () { return tone; } });
  }
  return {
    pole: merge([{ tris: cylinder(1.4, 1.8, 104, 8, true), color: '#c9a35a' }, { tris: sphere(3, 10, 6), matrix: M(0, 53), color: '#e0b45c' }]),
    cloth: merge(squares)
  };
}
