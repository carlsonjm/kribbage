// What waits at the end of the trail: a piece for each set of pegs, built
// like them (board/pegs.mjs) and facing +z. Whoever gets there first, it is
// theirs, so none of them is red or blue.
import { matrix, multiply, linear, cylinder, cone, sphere, torus, box, lump, tube } from './meshes.mjs';
import { at, piece, ball, part, mixed, eyes, sides, styleOf } from './pegs.mjs';

const WOOD = '#8a5d38', DARK = '#22201f', CREAM = '#f3e6cb', GOLD = '#f0b53a', STONE = '#8d9198', LEAF = '#4f9a4a';

// A chequered flag, caught as it ripples; its near edge is on the pole.
function flag() {
  const squares = [], light = linear('#F8F8FF'), dark = linear('#1b1d24'), w = 7, h = 7;
  const corner = function (i, j) { return [i * w, j * h - i * i * 0.12, Math.sin(i * 1.15) * 3.2 * Math.min(1, i / 2)]; };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
    const slope = (b[2] - a[2]) / w, l = Math.hypot(slope, 1), f = [-slope / l, 0, 1 / l], k = [slope / l, 0, -1 / l];
    const shine = 1 - slope * 0.5, tone = ((i + j) % 2 ? dark : light).map(function (v) { return v * shine; });
    squares.push({ tris: [{ p: [a, b, c], n: [f, f, f] }, { p: [a, c, d], n: [f, f, f] }, { p: [a, c, b], n: [k, k, k] }, { p: [a, d, c], n: [k, k, k] }],
                   own: true, shade: function () { return tone; } });
  }
  const cloth = squares.map(function (q) { q.matrix = at(1, 74, 0); return q; });
  return cloth.concat([piece(cylinder(1.4, 1.8, 104, 8), WOOD, at(0, 52, 0)), ball(3, GOLD, 0, 105, 0)]);
}

function stones(n, r, size, seed, squash) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, k = size * (0.8 + 0.4 * ((i * 0.618 + seed * 0.37) % 1));
    out.push(piece(lump(k, 0, 0.35, i + seed), mixed(STONE, i % 2 ? '#b9b4a6' : '#6f747d', 0.35), at(Math.cos(a) * r, k * 0.4, Math.sin(a) * r * (squash || 1), 0, i, 0, 1, 0.8, 1)));
  }
  return out;
}
// Petals or pads standing round a middle.
function petal(turn, lean, long, wide, color, y, z) {
  const m = multiply(at(0, y, z || 0, 0, turn, 0), at(0, 0, 0, lean));
  return piece(tube([[0, 0, 0, wide * 0.35, 1.2], [0, long * 0.5, 0, wide, 1.4], [0, long * 0.85, 0, wide * 0.6, 1], [0, long, 0, 0.4]], 6), color, m);
}
function toadstool(x, z, h, r, cap, spots) {
  const out = [piece(tube([[x, 0, z, h * 0.2], [x, h * 0.6, z, h * 0.14]], 7), '#f1e8d6'),
    piece(tube([[x, h * 0.58, z, r], [x, h * 0.72, z, r * 0.94], [x, h * 0.95, z, r * 0.5], [x, h, z, r * 0.12]], 8), cap)];
  if (spots) [[0.1, 0.93, 0.42], [-0.6, 0.8, 0.55], [0.66, 0.78, 0.5]].forEach(function (s) {
    out.push(piece(lump(r * 0.16, 0, 0.1, 2), '#fffaf0', at(x + s[0] * r, h * s[1], z + s[2] * r, 0, 0, 0, 1, 0.6, 1)));
  });
  return out;
}

const PIECES = {
  // Boots: camp at last. A tent with a light on inside.
  boots() {
    const canvas = '#ead7a8', list = [], roof = function (s, z0, z1, color) {
      const top = [0, 58], foot = [s * 40, 0], n = [s * 58 / 70.5, 40 / 70.5, 0];
      const a = [top[0], top[1], z0], b = [top[0], top[1], z1], c = [foot[0], foot[1], z1], d = [foot[0], foot[1], z0];
      const back = [-n[0], -n[1], 0], q = s > 0 ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]];
      const tris = q.map(function (t) { return { p: t, n: [n, n, n] }; }).concat(q.map(function (t) { return { p: [t[0], t[2], t[1]], n: [back, back, back] }; }));
      return piece(tris, color, null, function (x, y) { return 0.72 + 0.4 * y / 58; });
    };
    sides(function (s) {
      for (let i = 0; i < 5; i++) list.push(roof(s, -34 + i * 14, -20 + i * 14, i % 2 ? '#c9803f' : canvas));
      // The front flap, tied back.
      list.push(piece(tube([[s * 1, 55, 36, 0.8], [s * 19, 27, 38, 3.4, 2], [s * 36, 2, 37, 4.6, 2.4]], 6), mixed(canvas, '#ffffff', 0.3)));
      list.push(piece(tube([[s * 1.5, -1, 38, 1.4], [s * -0.2, 32, 38, 1.3], [s * -3.4, 66, 38, 1.2]], 5), WOOD, at(0, 0, 0, 0, 0, s * 0.02)));
      list.push(piece(tube([[s * 26, 21, 36, 0.5], [s * 52, 0, 50, 0.5]], 4), CREAM), piece(cone(1.8, 7, 5), WOOD, at(s * 52, 2, 50)));
    });
    list.push(piece(box(30, 1.4, 18), '#a8573a', at(0, 1.2, 46)), piece(box(24, 1.8, 12), '#d99a55', at(0, 1.2, 46)));
    // A mug and a rolled blanket by the door.
    list.push(piece(tube([[30, 5, 46, 5], [46, 5, 42, 5]], 8), '#5f7f5a'), piece(cylinder(3.4, 3, 6, 8), '#dfe3e8', at(-24, 3, 50)));
    const inside = [piece([{ p: [[-34, 2, 6], [34, 2, 6], [0, 52, 6]], n: [[0, 0, 1], [0, 0, 1], [0, 0, 1]] }], '#ffffff', null, function (x, y) { return 1.1 - y / 90; })];
    return [part(list), part(inside, 'ember')];
  },

  // Leapfrogs: a pond, and a throne in the middle of it.
  frogs() {
    const list = stones(17, 47, 8, 3, 0.8);
    const water = [];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2, up = [0, 1, 0], p = function (t, r) { return [Math.cos(t) * r, 2.2, Math.sin(t) * r * 0.8]; };
      water.push(piece([{ p: [[0, 2.2, 0], p(b, 26), p(a, 26)], n: [up, up, up] }], i % 2 ? '#3f94a0' : '#4aa3ab', null, function () { return 1; }));
      water.push(piece([{ p: [p(a, 26), p(b, 26), p(b, 46)], n: [up, up, up] }, { p: [p(a, 26), p(b, 46), p(a, 46)], n: [up, up, up] }], i % 3 ? '#2b7488' : '#317f91', null, function () { return 1; }));
    }
    [[-28, 13, 10, 0.4], [27, 18, 9, 2.2], [30, -12, 8, 4], [-23, -18, 8, 5]].forEach(function (q) {
      list.push(piece(cylinder(q[2], q[2] * 0.94, 1.6, 9), LEAF, at(q[0], 3.4, q[1], 0, q[3], 0)));
      list.push(piece(cone(q[2] * 0.3, 0.6, 5), '#79bb62', at(q[0], 4.4, q[1])));
    });
    for (let i = 0; i < 8; i++) list.push(petal(i / 8 * Math.PI * 2, 1.05, 24, 6.4, '#f7a9c4', 4));
    for (let i = 0; i < 7; i++) list.push(petal((i + 0.5) / 7 * Math.PI * 2, 0.55, 23, 5.6, '#fbd0de', 6));
    list.push(piece(cylinder(8.4, 6, 8, 9), GOLD, at(0, 10, 0)), piece(cylinder(7, 8, 2, 9), '#ffdf8a', at(0, 15, 0)));
    sides(function (s) {
      [[33, -30, 44], [38, -25, 34]].forEach(function (r) {
        list.push(piece(tube([[s * r[0], 0, r[1], 0.9], [s * r[0], r[2], r[1], 0.7]], 4), '#6f8f42'), piece(cylinder(2.2, 2.2, 11, 6), '#6b4327', at(s * r[0], r[2], r[1])));
      });
    });
    return [part(list.concat(water))];
  },

  // Songbirds: a house to come home to, and a smaller one for a friend.
  birds() {
    const list = [piece(cylinder(2.8, 3.6, 62, 7), WOOD, at(0, 31, 0))].concat(stones(6, 6, 5, 5));
    const house = function (x, y, z, k, wall, roof, turn) {
      const m = multiply(at(x, y, z, 0, turn), at(0, 0, 0, 0, 0, 0, k)), put = function (tris, color, q) { list.push(piece(tris, color, multiply(m, q))); };
      put(box(26, 24, 22), wall, at(0, 12, 0));
      put(cylinder(0.01, 18.4, 9.4, 4), wall, at(0, 28.6, 0, 0, Math.PI / 4, 0, 1, 1, 0.85));
      sides(function (s) {
        for (let i = 0; i < 3; i++) put(box(9.6, 2.2, 30), mixed(roof, '#000000', i * 0.1), at(s * (17.4 - i * 6.2), 23 + i * 5, 0, 0, 0, s * -0.66));
      });
      put(cylinder(5.6, 5.6, 0.8, 12), CREAM, at(0, 15, 11.2, Math.PI / 2)); put(cylinder(4.2, 4.2, 1.2, 12), DARK, at(0, 15, 11.4, Math.PI / 2));
      put(cylinder(0.9, 0.9, 7, 5), WOOD, at(0, 7, 14, Math.PI / 2)); put(box(29, 2, 25), WOOD, at(0, 0, 0));
    };
    house(0, 60, 0, 1.15, '#f0dfb8', '#4e8c86', -0.16);
    list.push(piece(tube([[0, 34, 0, 1.6], [16, 36, 2, 1.6], [24, 40, 3, 1.6]], 5), WOOD));
    house(26, 40, 3, 0.62, '#e5a55a', '#7a5a8c', 0.2);
    // A string of flags down to the ground, and a nest with three eggs.
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6, x = -14 - t * 38, y = 62 - t * 60 - Math.sin(t * Math.PI) * 9, up = [0, 0, 1], dn = [0, 0, -1];
      const a = [x - 3.4, y - 2.6, 4 + t * 10], b = [x + 3.4, y + 3, 4 + t * 10], c = [x + 1, y - 9, 4 + t * 10];
      list.push(piece([{ p: [a, c, b], n: [up, up, up] }, { p: [a, b, c], n: [dn, dn, dn] }], [GOLD, CREAM, '#7fb069'][i % 3], null, function () { return 1; }));
    }
    list.push(piece(tube([[-12, 64, 4, 0.5], [-32, 27, 9, 0.5], [-52, 1, 14, 0.5]], 4), CREAM), piece(cone(1.8, 6, 5), WOOD, at(-52, 2, 14)));
    list.push(piece(torus(8, 3.6, 5, 10), '#7a5a35', at(28, 4, 26, Math.PI / 2)), piece(cylinder(8, 6, 2, 8), '#5a4026', at(28, 2, 26)));
    [[25, 26], [31, 25], [28, 30]].forEach(function (e) { list.push(ball(3.1, '#bfe3e0', e[0], 6, e[1], 0.85, 1.1, 0.85)); });
    return [part(list)];
  },

  // Gnomes: a tree stump with the door open and the lamps lit.
  gnomes() {
    const bark = '#7a5638', list = [
      piece(tube([[0, 0, 0, 34, 30], [0, 8, 0, 28, 25], [0, 26, 0, 25, 22], [0, 46, 0, 26, 23]], 10), bark),
      piece(tube([[0, 45, 0, 40, 36], [0, 49, 0, 39, 35], [0, 66, -1, 24, 22], [2, 84, -3, 11], [6, 97, -4, 4], [10, 104, -3, 0.5]], 10), '#5f7d3a'),
      // A round door in a stone frame, with a step.
      piece(torus(12.4, 2.6, 5, 14), STONE, at(0, 15, 25)), piece(cylinder(11.6, 11.6, 2, 14), '#c98a45', at(0, 15, 25, Math.PI / 2)),
      piece(box(0.8, 22, 0.6), '#8f5a2a', at(-3, 15, 26.3)), piece(box(0.8, 22, 0.6), '#8f5a2a', at(3.4, 15, 26.3)), ball(1.5, GOLD, 7, 14, 26.8),
      piece(cylinder(13, 14, 3, 9), STONE, at(0, 1.5, 34)),
      // The chimney.
      piece(cylinder(4, 4.6, 20, 6), STONE, at(-19, 74, 4)), piece(cylinder(5.4, 5.4, 2.4, 6), '#6f747d', at(-19, 84, 4))
    ];
    sides(function (s) {
      list.push(piece(tube([[s * 20, 10, 14, 7, 6], [s * 34, 3, 22, 5, 4], [s * 44, 0, 26, 1.6]], 6), bark));
      list.push(piece(torus(5, 1.3, 4, 10), WOOD, at(s * 18.6, 33, 18, 0, s * 0.75)));
    });
    [[4, 60, 29], [-15, 55, 29], [18, 56, 26], [-6, 74, 17], [12, 75, 14]].forEach(function (p, i) { list.push(piece(lump(3.6, 0, 0.2, i), '#fffaf0', at(p[0], p[1], p[2], 0.6, 0, 0, 1, 0.5, 1))); });
    toadstool(38, 34, 17, 8, '#d98a3a', true).concat(toadstool(47, 28, 11, 5.4, '#d98a3a')).forEach(function (p) { list.push(p); });
    [[-4, 47], [6, 55]].forEach(function (p, i) { list.push(piece(lump(7, 0, 0.3, i), STONE, at(p[0], 0.6, p[1], 0, i, 0, 1, 0.25, 0.7))); });
    const lamps = [];
    sides(function (s) { lamps.push(piece(cylinder(4.8, 4.8, 1, 10), '#ffffff', multiply(at(s * 18.6, 33, 18, 0, s * 0.75), at(0, 0, 0, Math.PI / 2)))); });
    return [part(list), part(lamps, 'ember')];
  },

  // Lanterns: the beacon they were all lit from.
  lanterns() {
    const list = [], fire = [];
    [[30, 9], [26, 9], [22.5, 9], [19.5, 9], [17, 9]].forEach(function (c, row) {
      const n = 11 - row;
      for (let i = 0; i < n; i++) {
        const a = (i + (row % 2) * 0.5) / n * Math.PI * 2;
        list.push(piece(lump(1, 0, 0.3, row * 7 + i), mixed(STONE, i % 3 ? '#a9a390' : '#5f646d', 0.4), at(Math.cos(a) * c[0] * 0.8, 5 + row * 9.4, Math.sin(a) * c[0] * 0.8, 0, -a, 0, 7.6, 6.8, 9.4)));
      }
      list.push(piece(cylinder(c[0] * 0.8, c[0] * 0.86, 10, 9), '#5a5e66', at(0, 5 + row * 9.4, 0)));
    });
    list.push(piece(cylinder(21, 10, 13, 9), '#3a3f49', at(0, 57, 0)), piece(torus(21, 1.6, 5, 18), '#4b515d', at(0, 63.6, 0, Math.PI / 2)));
    for (let i = 0; i < 5; i++) list.push(piece(cylinder(2.6, 2.6, 26, 6), WOOD, multiply(at(0, 64, 0, 0, i * 1.26, 0), at(0, 0, 0, 0.35, 0, Math.PI / 2 - 0.3))));
    [[0, 0, 11, 40], [-8, 5, 8, 27], [8, 4, 8, 30], [2, 9, 7, 21], [-3, -8, 8, 28]].forEach(function (f, i) {
      const lean = f[0] * 0.25;
      fire.push(piece(tube([[f[0], 62, f[1], f[2] * 0.6], [f[0], 62 + f[3] * 0.28, f[1], f[2]], [f[0] - lean, 62 + f[3] * 0.65, f[1], f[2] * 0.55], [f[0] + lean, 62 + f[3], f[1], 0.4]], 6), i === 3 || i === 0 ? '#fff2c0' : '#ff8a4a'));
    });
    return [part(list), part(fire, 'ember')];
  },

  // Toadstools: a fairy ring, and the oldest one of all.
  toadstools() {
    let list = [
      piece(tube([[0, 0, 0, 21], [0, 12, 0, 20], [0, 34, 0, 15], [0, 52, 0, 13]], 10), '#efe4cf'),
      piece(cylinder(39, 13, 9, 14), '#cfae8c', at(0, 52, 0)),
      piece(tube([[0, 55, 0, 42], [0, 62, 0, 41], [0, 76, 0, 33], [0, 88, 0, 19], [0, 93, 0, 4]], 14), '#e3a233'),
      // Eyebrows, a long beard and a smile.
      piece(tube([[-10, 33.5, 15, 0.8], [-6.4, 35.6, 17, 1.6], [-2.6, 33.6, 17.4, 0.8]], 5), '#ffffff'), piece(tube([[2.6, 33.6, 17.4, 0.8], [6.4, 35.6, 17, 1.6], [10, 33.5, 15, 0.8]], 5), '#ffffff'),
      piece(tube([[0, 21, 18, 9, 4], [0, 14, 21.4, 7.6, 3.6], [0, 5, 23, 4.4, 2.6], [0, 0, 24, 0.6]], 8), '#ffffff'),
      piece(tube([[-4, 22.6, 20.6, 0.6], [0, 20.8, 22.2, 0.9], [4, 22.6, 20.6, 0.6]], 4), DARK), ball(3, '#efb79a', 0, 26, 18.6)
    ].concat(eyes(5.6, 29, 15.6, 2.6, null));
    [[2, 88, 16, 8], [-22, 78, 18, 7], [24, 76, 18, 7], [4, 70, 34, 6], [-30, 68, -8, 6], [30, 68, -10, 6], [-33, 62, 20, 5], [34, 62, 22, 5], [-14, 64, 37, 4]].forEach(function (p) {
      list.push(piece(lump(p[3], 0, 0.12, p[3]), '#fffaf0', at(p[0], p[1], p[2], 0, 0, 0, 1, 0.7, 1)));
    });
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2 + 0.28, k = 0.7 + 0.5 * ((i * 0.618) % 1);
      list = list.concat(toadstool(Math.cos(a) * 50, Math.sin(a) * 42, 17 * k, 8.6 * k, i % 2 ? '#c98f56' : '#e3a233', i % 2 === 0));
    }
    return [part(list)];
  },

  // Brass: the cup, on a plinth, with the chequered flag flying.
  brass() {
    const one = function () { return 1; }, cup = [
      piece(cylinder(15, 17, 4, 18, true), '#ffffff', at(0, 30, 0), one), piece(cylinder(4, 11, 8, 18, true), '#ffffff', at(0, 36, 0), one),
      piece(cylinder(3.4, 3.4, 8, 14, true), '#ffffff', at(0, 43, 0), one), piece(sphere(5.6, 14, 8), '#ffffff', at(0, 46, 0, 0, 0, 0, 1, 0.7, 1), one),
      piece(cylinder(19, 8, 15, 20, true), '#ffffff', at(0, 57, 0), one), piece(cylinder(20.6, 19, 14, 20, true), '#ffffff', at(0, 71, 0), one),
      piece(torus(20.6, 1.5, 6, 26), '#ffffff', at(0, 78, 0, Math.PI / 2), one)
    ];
    sides(function (s) {
      cup.push(piece(tube([[s * 19, 74, 0, 1.8], [s * 31, 76, 0, 2], [s * 33, 66, 0, 2], [s * 25, 56, 0, 1.8], [s * 15, 55, 0, 1.6]], 7), '#ffffff', null, one));
    });
    const list = [
      piece(cylinder(27, 29, 8, 8), '#6b472c', at(0, 4, 0)), piece(cylinder(22, 24, 18, 8), WOOD, at(0, 17, 0)), piece(cylinder(24, 24, 3, 8), '#6b472c', at(0, 27, 0)),
      piece(box(20, 9, 1.4), GOLD, at(0, 17, 22)), piece(cylinder(18, 18, 0.6, 18), '#5a3f1a', at(0, 77, 0))
    ];
    const pole = at(-44, 0, -14);
    return [part(list), part(cup, 'brass'), part(flag().map(function (q) { q.matrix = multiply(pole, q.matrix || matrix()); return q; }))];
  }
};
// Which of them light the ground, from how high, and how brightly.
export const FINISH_LIGHT = { boots: [24, 44, 0.9], gnomes: [30, 50, 0.8], lanterns: [92, 30, 1.1] };

export function finishParts(style) { return PIECES[styleOf(style)](); }
