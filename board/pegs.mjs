// The pegs. Each set is a pair for a player, the one in front and the one
// behind, and the two are never just the same shape in a darker colour: the
// frog in the lead wears the crown, the bird behind is asleep. Red is you and
// blue the computer, in every set.
//
// A peg stands on its hole at the origin, faces +z, and is a list of parts,
// { vertices, count, finish, node }. `finish` names a material PegUnit.qml
// knows: `paint` carries its colours in the mesh. `node` names what moves on
// its own there: eyes and lids (a blink), wingL and wingR, swing.
import { matrix, multiply, linear, merge, cylinder, cone, sphere, torus, box, lump, bud, tube } from './meshes.mjs';

export const TONES = [
  { main: '#D42A20', light: '#ff8a7a' },
  { main: '#2467DC', light: '#8ab4ff' }
];
export const PEG_STYLES = ['boots', 'frogs', 'birds', 'gnomes', 'lanterns', 'toadstools', 'brass'];
export const PEG_NAMES = {
  boots: 'Boots', frogs: 'Leapfrogs', birds: 'Songbirds', gnomes: 'Gnomes',
  lanterns: 'Lanterns', toadstools: 'Toadstools', brass: 'Brass'
};
// A set from an older version, or a name mistyped, falls back to the first.
// How much each is enlarged, to weigh the same on the trail as the others.
export const PEG_SIZES = { boots: 1.36, frogs: 1.12, birds: 1.38, gnomes: 1.18, lanterns: 1.2, toadstools: 1.14, brass: 1.05 };
export function styleOf(name) { return PEG_STYLES.indexOf(name) >= 0 ? name : PEG_STYLES[0]; }

// The ring on the ground that marks a front peg.
export const ringMesh = merge([{ tris: torus(17, 1.2, 4, 36), matrix: matrix(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.5) }]);

const DARK = '#22201f', CREAM = '#f3e6cb', WOOD = '#8a5d38', GOLD = '#f0b53a';

export function at(x, y, z, rx, ry, rz, sx, sy, sz) { return matrix(x, y, z, rx, ry, rz, sx, sy, sz); }
// A little light from above baked in, so a shape reads even in tree shade.
function lit(x, y, z, nx, ny) { return 0.86 + 0.24 * ny; }
export function piece(tris, color, m, shade) { return { tris: tris, color: color, matrix: m, shade: shade || lit }; }
export function ball(r, color, x, y, z, sx, sy, sz) { return piece(sphere(r, 10, 7, Math.PI, false), color, at(x, y, z, 0, 0, 0, sx || 1, sy || 1, sz || 1)); }
export function both(make) { return make(-1).concat(make(1)); }
export function sides(put) { put(-1); put(1); }
export function part(pieces, finish, node) {
  const mesh = merge(pieces);
  return { vertices: mesh.vertices, count: mesh.count, finish: finish || 'paint', node: node || '' };
}
export function mixed(hex, other, t) {
  const a = [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); });
  const b = [1, 3, 5].map(function (i) { return parseInt(other.slice(i, i + 2), 16); });
  return '#' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0'); }).join('');
}

// Eyes that look up at whoever is playing, and lids for a blink or a sleep.
export function eyes(x, y, z, r, white) {
  const f = [0, 0.5, 0.86];
  return both(function (s) {
    const out = [];
    if (white) out.push(ball(r, white, s * x, y, z));
    const k = white ? 0.62 : 0, p = white ? 0.62 * r : r;
    out.push(ball(p, DARK, s * x, y + f[1] * r * k, z + f[2] * r * k));
    out.push(ball(p * 0.36, '#ffffff', s * x - p * 0.35, y + f[1] * r * k + p * 0.72, z + f[2] * r * k + p * 0.62));
    return out;
  });
}
export function lids(x, y, z, r, skin) {
  return both(function (s) {
    const out = [];
    if (skin) out.push(ball(r * 1.04, skin, s * x, y, z));
    out.push(piece(tube([[s * x - r * 0.95, y + r * 0.1, z + r * 0.72, 0.5], [s * x, y - r * 0.3, z + r * 1.02, 0.6], [s * x + r * 0.95, y + r * 0.1, z + r * 0.72, 0.5]], 4), DARK));
    return out;
  });
}
function crown(x, y, z, r, lean) {
  const out = [], m = at(x, y, z, lean || 0);
  out.push(piece(cylinder(r, r * 0.86, r * 0.6, 8), GOLD, m));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + Math.PI / 2;
    out.push(piece(cone(r * 0.36, r * 1.05, 4), GOLD, multiply(m, at(Math.cos(a) * r * 0.8, r * 0.72, Math.sin(a) * r * 0.8))));
  }
  return out;
}

// ---- The sets.
const SETS = {
  // A pair of walking boots: the one in front planted, the one behind with
  // its heel up and its lace undone, about to take the next step.
  boots(T, front) {
    const leather = T.main, deep = mixed(T.main, '#1a0f10', 0.45), pose = front ? at(0, 0, 0) : multiply(at(0, 2.5, 13, 0.5), at(0, 0, -13));
    const put = function (tris, color, m) { return piece(tris, color, m ? multiply(pose, m) : pose); };
    const list = [
      // Sole and heel, the foot, the ankle, a padded collar and its dark inside.
      put(tube([[0, 2.2, -13, 6.4, 2.2], [0, 2.2, -4, 6, 2.2], [0, 2.2, 6, 7.6, 2.2], [0, 2.4, 15, 6.8, 2.2], [0, 3, 19, 3.6, 1.6]], 8), '#e9dcc0'),
      put(tube([[0, 7, -13, 5.4, 4], [0, 9, -8, 6.6, 6.5], [0, 10, 0, 6.8, 7], [0, 8.2, 8, 7.4, 5.2], [0, 7, 14, 6.6, 4], [0, 5.4, 18.4, 3.6, 2]], 8), leather),
      put(tube([[0, 6, -5, 7, 8], [0, 18, -5.5, 7.2, 7.8], [0, 30, -6.4, 8.2, 8.8]], 8), leather),
      put(tube([[0, 29, -6.3, 9.4, 10], [0, 33.4, -6.6, 9.2, 9.8]], 10), CREAM),
      put(tube([[0, 33.2, -6.6, 6.8, 7.4], [0, 33.8, -6.6, 6.6, 7.2]], 10), '#2a1a16'),
      put(tube([[0, 4.6, 12, 7.2, 3.6], [0, 6, 16, 5.6, 3], [0, 5, 19.2, 3.2, 1.8]], 8), deep),
      put(tube([[0, 7, -14, 4, 3], [0, 14, -13.4, 3.4, 1.4], [0, 25, -14.6, 2.4, 1.2]], 6), deep),
      // The tongue, standing up out of the collar.
      put(tube([[0, 16, 2.6, 4.4, 1.4], [0, 26, 2.8, 4.6, 1.4], [0, 38, 4.6, 4, 1]], 6), deep)
    ];
    [[16.4, 6.2, 5], [21, 4.3, 5.2], [25.6, 4.2, 5.4]].forEach(function (l) {
      list.push(put(tube([[-l[2], l[0] - 1.2, l[1] - 2.4, 0.9], [0, l[0], l[1], 0.9], [l[2], l[0] - 1.2, l[1] - 2.4, 0.9]], 4), CREAM));
    });
    if (front) sides(function (s) {
      list.push(put(tube([[0, 28.4, 5, 0.9], [s * 5, 31.5, 7, 0.9], [s * 8, 28, 8, 0.9], [s * 4, 26.4, 7, 0.8], [0, 28, 5, 0.8]], 4), CREAM));
    });
    else sides(function (s) {
      list.push(put(tube([[s * 3, 27, 4, 0.9], [s * 8, 24, 7, 0.9], [s * 10, 15, 8, 0.9], [s * 12, 8, 11, 0.8]], 4), CREAM));
    });
    return [part(list)];
  },

  // Poison dart frogs really do come in red and in blue. The leader wears the
  // crown; the other sits low with its eyes shut until it is time to leap.
  frogs(T, front) {
    const skin = T.main, spot = mixed(T.main, '#0c0c14', 0.8), k = front ? 1 : 0.72;
    const y = function (v) { return v * k; };
    const back = function (x, yy, z, nx, ny, nz) { return ny < -0.05 && nz > -0.5 ? linear(CREAM) : 0.86 + 0.24 * ny; };
    const body = [
      piece(tube([[0, y(6), -14, 4.5, 3], [0, y(10), -9, 10, 7], [0, y(14), -2, 12.4, 9 * k], [0, y(20), 5, 12, 8.4 * k], [0, y(24), 10, 12.4, 7 * k], [0, y(23), 16, 9.6, 5 * k], [0, y(22), 19, 5, 2.6]], 10), skin, null, back)
    ];
    sides(function (s) {
      body.push(piece(tube([[s * 8, y(8), -11, 4.6, 5], [s * 14, y(11), -3, 4.8, 6.4 * k], [s * 13, y(6), 5, 3, 4]], 7), skin));
      body.push(piece(tube([[s * 12, 2.4, -8, 3, 2], [s * 16, 1.9, 2, 3.6, 1.6], [s * 18, 1.4, 9, 5, 1.1]], 6), skin));
      body.push(piece(tube([[s * 9, y(15), 9, 3.4, 3], [s * 11, y(8), 13, 2.4, 2.4], [s * 10, 2, 15, 2.6, 1.8], [s * 10, 1.2, 20, 4.2, 1]], 6), spot));
      body.push(ball(5.2, skin, s * 7.6, y(30) + (front ? 0 : 1), 9));
    });
    [[0, 23.4, -4, 3.4], [-6.5, 21, -7, 2.4], [6, 21.6, -1, 2.8], [-7, 24.4, 1, 2.2], [1.5, 28, 5, 2]].forEach(function (p) {
      body.push(piece(lump(p[3], 0, 0.3, p[3]), spot, at(p[0], y(p[1]) - (front ? 0.5 : 0), p[2], -0.5, 0, 0, 1, 0.4, 1.1)));
    });
    const out = [part(front ? body.concat(crown(0, 36.5, 5, 5.6, -0.1)) : body)];
    const ey = y(30) + (front ? 0.6 : 1.6);
    if (front) out.push(part(eyes(7.8, ey, 11, 4.4, '#fff4cf'), 'paint', 'eyes'));
    out.push(part(front ? lids(7.8, ey, 11, 4.7, skin) : lids(7.6, y(30) + 1, 9.4, 5.4, skin), 'paint', 'lids'));
    return out;
  },

  // A cardinal and a blue jay, each on its own wooden peg. The one behind has
  // puffed itself up and gone to sleep.
  birds(T, front, player) {
    const coat = T.main, wing = mixed(T.main, '#14101c', 0.42), jay = player === 1, belly = jay ? '#eef2f7' : mixed(T.main, '#ffb08a', 0.35);
    const list = [
      piece(cylinder(3.4, 2.8, 14, 8), WOOD, at(0, 7, 0)), piece(cylinder(5.2, 4.4, 3, 8), mixed(WOOD, '#ffffff', 0.2), at(0, 15, 0))
    ];
    const chest = function (x, y, z, nx, ny, nz) { return nz > 0.35 && Math.abs(nx) < 0.75 ? linear(belly).map(function (c) { return c * (0.86 + 0.2 * ny); }) : 0.86 + 0.24 * ny; };
    const h = front ? 41 : 32, hz = front ? 5 : 4;
    if (front) {
      list.push(piece(tube([[0, 17, -20, 4.2, 1.2], [0, 21, -11, 4, 2.4], [0, 25, -5, 8, 7], [0, 28, 0, 9.4, 9], [0, 34, 3, 8.2, 8], [0, 40, 5, 6.4, 6.4]], 9), coat, null, chest));
    } else {
      list.push(piece(tube([[0, 17, -20, 4, 1.2], [0, 19, -11, 6, 4], [0, 24, -4, 12, 10], [0, 25, 2, 12.6, 11], [0, 27, 8, 9, 8]], 10), coat, null, chest));
    }
    list.push(ball(7.8, coat, 0, h, hz));
    // Crest: up when awake, laid back in sleep.
    list.push(piece(tube(front ? [[0, h + 3, hz + 1, 5, 5], [0, h + 9, hz - 3, 3.2, 3], [0, h + 16, hz - 8, 0.4]] : [[0, h + 3, hz, 5, 4], [0, h + 7, hz - 6, 3, 2.4], [0, h + 8, hz - 13, 0.4]], 6), coat));
    if (jay) {
      list.push(ball(6.2, '#eef2f7', 0, h - 2, hz + 2.8, 1.05, 0.8, 0.9));
      list.push(piece(torus(7.4, 1.1, 5, 14), DARK, at(0, h - 6, hz - 0.5, 1.25, 0, 0, 1, 1, 1)));
    } else list.push(ball(5.4, DARK, 0, h - 1.6, hz + 3.6, 1.05, 0.85, 0.9));
    const beak = jay ? '#2b2c33' : '#ff9a2e', bz = hz + 7;
    if (front) {
      list.push(piece(tube([[0, h, bz - 1, 3.4, 2.4], [0, h + 0.8, bz + 8, 0.3]], 5), beak));
      list.push(piece(tube([[0, h - 2.4, bz - 1, 2.6, 1.4], [0, h - 5, bz + 5.5, 0.3]], 5), mixed(beak, '#000000', 0.25)));
    } else list.push(piece(tube([[0, h - 1.6, bz - 1, 3, 2.2], [0, h - 5.6, bz + 5, 0.3]], 5), beak));
    const out = [part(list)];
    const ex = 5.3, ey = h + 2.6, ez = hz + 4.4;
    if (front) out.push(part(eyes(ex, ey, ez, 2, null), 'paint', 'eyes'));
    out.push(part(lids(ex, ey, ez, 2, null), 'paint', 'lids'));
    // Wings hang from the shoulder, so a flap turns them there.
    [-1, 1].forEach(function (s) {
      const w = front ? 0 : 3;
      const feathers = [piece(tube([[0, -1, 5, 1.2, 2.6], [s * 1.6, -3, -1, 1.8, 5.6], [s * 0.4, -7, -9, 1.4, 4.4], [s * -2.4, -11, -18, 0.6, 1.2]], 6), wing)];
      if (jay) feathers.push(piece(tube([[s * 2.6, -6, -3, 0.9, 1.2], [s * 2.2, -10, -10, 0.9, 1.1]], 4), '#eef2f7'));
      const p = part(feathers, 'paint', s < 0 ? 'wingL' : 'wingR');
      p.pivot = [s * (8.2 + w), front ? 31 : 27, 0];
      out.push(p);
    });
    return out;
  },

  // Gnomes: all hat, nose and beard. The one behind nodded off, and so did
  // his hat.
  gnomes(T, front) {
    const hat = T.main, coat = mixed(T.main, '#20242e', 0.62), skin = '#eeb48c', d = front ? 0 : -6;
    const list = both(function (s) {
      return front
        ? [piece(tube([[s * 5, 3, -3, 3.6, 3], [s * 5.4, 2.8, 4, 4.4, 2.8], [s * 5.6, 2.4, 9, 3, 2]], 7), '#4a3122'),
           piece(tube([[s * 9, 22, 0, 3.6], [s * 13, 15, 3, 3.4], [s * 12, 11, 7, 3]], 7), coat), ball(3.2, '#3b2a20', s * 12, 10, 8)]
        : [piece(tube([[s * 5, 3.4, 4, 3.8, 3.4], [s * 7, 3.4, 13, 3.8, 3.4], [s * 7.4, 6, 16, 3.6, 2]], 7), '#4a3122'),
           piece(tube([[s * 9, 17, 0, 3.6], [s * 12, 10, 5, 3.4], [s * 6, 8, 10, 3]], 7), coat), ball(3.2, '#3b2a20', s * 4.6, 8, 11)];
    });
    list.push(piece(tube([[0, 4 + d * 0.4, 0, 11, 9.6], [0, 13 + d, 0, 11.2, 9.8], [0, 25 + d, 0, 8, 7.4]], 9), coat));
    if (front) list.push(piece(tube([[0, 11, 0, 11.6, 10.2], [0, 14, 0, 11.5, 10.1]], 9), '#3b2a20'), piece(box(5, 4.4, 2), GOLD, at(0, 12.6, 10.4)));
    list.push(ball(8, skin, 0, 27 + d, 1.5));
    // Beard and moustache.
    list.push(piece(tube([[0, 26 + d, 6, 8.2, 4], [0, 20 + d, 9.4, 7.4, 3.6], [0, 13 + d, 11.4, 4.6, 2.6], [0, 7 + d * 0.5, 12, 0.5]], 7), '#f6f1e6'));
    sides(function (s) { list.push(piece(tube([[0, 26 + d, 10.4, 2.6, 2.2], [s * 5, 25 + d, 11, 2.4, 2], [s * 9.4, 27 + d, 8.4, 0.4]], 5), '#ffffff')); });
    list.push(ball(3.5, mixed(skin, '#e0604c', 0.4), 0, 28.6 + d, 10.6));
    // The hat sits low over the eyes.
    list.push(piece(tube([[0, 29.4 + d, 0.6, 11.8, 11.4], [0, 32.2 + d, 0.2, 11.6, 11.2]], 10), mixed(hat, '#ffffff', 0.14)));
    list.push(piece(tube(front
      ? [[0, 31, 0.3, 10.6, 10.2], [0, 40, -1, 7.6], [1, 49, -2.4, 4.8], [3.4, 57, -3, 2.4], [7, 62.5, -2, 0.4]]
      : [[0, 31 + d, 0.3, 10.6, 10.2], [1, 39 + d, -1, 8], [6, 45 + d, -1, 5.6], [13, 44 + d, 1, 3.6], [17, 37 + d, 3, 1.8], [18, 32 + d, 3.6, 0.6]], 8), hat));
    if (!front) list.push(ball(2.8, '#ffffff', 18.2, 30.6 + d, 3.8));
    return [part(list)];
  },

  // A trail lantern on a crook, burning in front, out behind.
  lanterns(T, front) {
    const iron = '#3a3f49', post = '#6b472c';
    const list = [
      piece(cylinder(1.9, 2.5, 50, 6), post, at(0, 25, 0)),
      piece(tube([[0, 48, 0, 1.5], [2, 53, 0, 1.4], [7, 55.4, 0, 1.3], [12, 54, 0, 1.2], [13.4, 51, 0, 1]], 6), iron),
      piece(tube([[0, 40, 0, 1.1], [5, 49, 0, 1], [8, 54.6, 0, 0.8]], 5), iron)
    ];
    [[-4.4, 2, 7], [4.6, -1.6, 9], [0.4, 5, 3], [-1, -5, 5]].forEach(function (r) { list.push(piece(lump(4.2, 0, 0.35, r[2]), '#8b8f96', at(r[0], 1.8, r[1], 0, r[2], 0, 1, 0.75, 1))); });
    const hung = [
      piece(torus(1.8, 0.5, 4, 10), iron, at(0, -2, 0)),
      piece(cone(8.2, 6.4, 6), T.main, at(0, -6.6, 0)), piece(cylinder(8.4, 8.4, 1.2, 6), mixed(T.main, '#000000', 0.35), at(0, -10, 0)),
      piece(cylinder(6.8, 7.6, 2.6, 6), T.main, at(0, -24.4, 0)), piece(cylinder(3, 2, 2, 6), iron, at(0, -26.4, 0))
    ];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      hung.push(piece(cylinder(0.6, 0.6, 13, 4), iron, at(Math.sin(a) * 6.3, -16.8, Math.cos(a) * 6.3)));
    }
    const swing = [part(hung, 'paint', 'swing'), part([piece(cylinder(5.4, 5.4, 12.6, 6), '#ffffff', at(0, -16.8, 0))], front ? 'glow' : 'soot', 'swing')];
    if (front) swing.push(part([piece(sphere(13, 14, 10), '#ffffff', at(0, -16.8, 0))], 'halo', 'swing'));
    swing.forEach(function (p) { p.pivot = [13.4, 51, 0]; });
    return [part(list)].concat(swing);
  },

  // Toadstools with something to say, and a young one still shut and asleep.
  toadstools(T, front) {
    const cap = T.main, stem = '#f1e8d6';
    const spot = function (r, x, y, z, up, turn) { return piece(lump(r, 0, 0.15, r), '#fffaf0', at(x, y, z, 0, turn || 0, 0, 1, up || 0.5, 1)); };
    const list = [];
    if (front) {
      list.push(piece(tube([[0, 0, 0, 8.6], [0, 6, 0, 8.4], [0, 16, 0, 6.8], [0, 27, 0, 6]], 9), stem));
      list.push(piece(cylinder(17, 6, 4, 12), mixed(stem, '#c9a88a', 0.4), at(0, 27, 0)));
      list.push(piece(tube([[0, 28.6, 0, 18.4], [0, 32, 0, 18], [0, 38, 0, 14.6], [0, 43, 0, 8.6], [0, 45, 0, 2]], 12), cap));
      list.push(spot(4.6, 1, 43.4, 5, 0.5), spot(3.6, -9.4, 38.6, 6.6, 0.8), spot(3.8, 10.6, 37.4, 7.4, 0.8), spot(2.8, 1, 36, 14.4, 0.9), spot(3.2, -11, 38, -6, 0.8), spot(3, 9, 40, -6, 0.7), spot(2.2, -14.4, 34, 9, 1), spot(2, 16, 34, 2, 1));
      list.push(piece(tube([[-2.4, 10.6, 8, 0.5], [0, 9.2, 8.6, 0.6], [2.4, 10.6, 8, 0.5]], 4), DARK));
      sides(function (s) { list.push(ball(1.5, '#f0a08c', s * 5.4, 11.4, 6.2, 1, 0.7, 0.6)); });
      return [part(list), part(eyes(3.2, 15, 6.6, 1.6, null), 'paint', 'eyes'), part(lids(3.2, 15, 6.6, 1.6, null), 'paint', 'lids')];
    }
    list.push(piece(tube([[0, 0, 0, 9], [0, 5, 0, 9], [0, 14, 0, 7.4], [0, 19, 0, 7]], 9), stem));
    list.push(piece(tube([[0, 14.5, 0, 9.4], [0, 18, 0, 11.4], [0, 25, 0, 11], [0, 31, 0, 7.4], [0, 34, 0, 2]], 10), cap));
    list.push(spot(3.4, 1, 32.4, 3, 0.5), spot(2.8, -6, 27.6, 7.4, 0.9), spot(2.8, 7.4, 26, 6.8, 0.9), spot(2.2, 1.4, 22, 10.8, 1), spot(2.6, -8, 27, -5, 0.9));
    return [part(list), part(lids(3.4, 9.6, 7.4, 1.7, null), 'paint', 'lids')];
  },

  // The tournament peg, turned in brass with an enamel top.
  brass(T, front) {
    const k = 1.55, m = function (x, y, z, rx, sy) { return at(x, y * k, z, rx || 0, 0, 0, k, k * (sy || 1), k); };
    const enamel = [piece(sphere(5.8, 20, 10, Math.PI / 2), front ? T.main : mixed(T.main, '#0a0a10', 0.55), m(0, 37.2, 0, 0, 0.62), function () { return 1; })];
    const metal = [
      piece(cylinder(2.5, 1.6, 26, 16, true), '#ffffff', m(0, 13, 0)), piece(torus(3, 0.9, 8, 20), '#ffffff', at(0, 26 * k, 0, Math.PI / 2, 0, 0, k)),
      piece(cylinder(4.6, 2.6, 4, 16, true), '#ffffff', m(0, 28.4, 0)), piece(cylinder(6, 4.9, 6, 20, true), '#ffffff', m(0, 33.6, 0)),
      piece(torus(5.9, 0.7, 6, 24), '#ffffff', at(0, 36.8 * k, 0, Math.PI / 2, 0, 0, k)), piece(torus(2.4, 0.6, 6, 16), '#ffffff', at(0, 8 * k, 0, Math.PI / 2, 0, 0, k))
    ];
    return [part(metal, front ? 'brass' : 'tarnish'), part(enamel, 'enamel')];
  }
};

export function pegParts(style, front, player) {
  const T = TONES[player || 0];
  return SETS[styleOf(style)](T, front, player || 0);
}
