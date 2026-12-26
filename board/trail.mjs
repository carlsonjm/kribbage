// The trail board, as numbers: where the path runs, where every hole sits,
// the skunk lines, the three places it can run through and the shape of the
// ground in each. Plain JavaScript with no dependencies, shared by the 3D
// scene (qml/scene/TrailScene.qml), the corner map and the node tests.
//
// World units began in design/trail-prototype.html:
// x runs east, y runs south on the map; in the 3D scene y becomes z and the
// height of the ground is up.

export const WORLD = { w: 2600, h: 2800 };
// Ground beyond the trail, so the camera never sees an edge.
export const PAD = 400;

// Seeded random so each place grows the same trees every time.
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A switchback path, four turns, a quarter of the game between each.
const CTRL = [
  [180, 1880], [520, 1895], [900, 1865], [1260, 1810], [1520, 1710], [1600, 1550], [1460, 1425],
  [1100, 1400], [760, 1390], [460, 1345], [290, 1250], [240, 1100], [380, 995], [640, 965],
  [960, 955], [1300, 925], [1530, 820], [1590, 650], [1450, 530], [1060, 515], [700, 500],
  [420, 455], [260, 360], [240, 210], [380, 125], [760, 110], [1150, 120]
].map(function (c) { return [c[0] + PAD, c[1] + PAD]; });

// Centripetal Catmull-Rom: passes through every point without overshoot or
// little loops at the tight turns.
function catmull(p0, p1, p2, p3, t) {
  const d = function (a, b) { return Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-4; };
  const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t;
  const L = function (a, b, ta, tb) {
    return [((tb - u) * a[0] + (u - ta) * b[0]) / (tb - ta), ((tb - u) * a[1] + (u - ta) * b[1]) / (tb - ta)];
  };
  const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  return L(L(A1, A2, 0, t2), L(A2, A3, t1, t3), t1, t2);
}

// The path as a dense polyline, and the distance along it at each point.
export const samples = [];
(function () {
  for (let i = 0; i < CTRL.length - 1; i++) {
    const p1 = CTRL[i], p2 = CTRL[i + 1];
    const p0 = i > 0 ? CTRL[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3 = i + 2 < CTRL.length ? CTRL[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    for (let j = 0; j < 80; j++) samples.push(catmull(p0, p1, p2, p3, j / 80));
  }
  samples.push(CTRL[CTRL.length - 1]);
})();
const arc = [0];
for (let i = 1; i < samples.length; i++) {
  arc.push(arc[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
}
export const LENGTH = arc[arc.length - 1];

// The point `s` along the trail, with the unit normal (left of travel).
export function along(s) {
  s = Math.max(0, Math.min(LENGTH, s));
  let lo = 0, hi = arc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arc[mid] < s) lo = mid; else hi = mid;
  }
  const f = (s - arc[lo]) / ((arc[hi] - arc[lo]) || 1);
  const a = samples[lo], b = samples[hi];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * f, y: a[1] + dy * f, nx: -dy / len, ny: dx / len };
}

// Holes 1..120 in groups of five, a start hole pair and one shared finish.
const START = 90, END_PAD = 90, GAP = 16;
const STEP = (LENGTH - START - END_PAD - 23 * GAP) / 119;
// You on one side, the computer on the other.
export const LANE = [14, -14];

export function sAt(k) {
  if (k <= 0) return START - 46;
  if (k >= 121) return START + 119 * STEP + 23 * GAP + 46;
  return START + (k - 1) * STEP + Math.floor((k - 1) / 5) * GAP;
}

// Where the piece at the finish stands (board/finish.mjs), and whether a spot
// is one it needs to itself: nothing grows there or stands in front of it.
export function finishSpot() {
  const h = holeAt(0, 121);
  return { x: h.x + 118, y: h.y - 8 };
}
function atFinish(x, y, low) {
  const f = finishSpot();
  return Math.abs(x - f.x) < (low ? 58 : 86) && y > f.y - (low ? 46 : 70) && y < f.y + (low ? 52 : 150);
}

// Skunk lines cross halfway between hole k and the next: [hole, stripes].
export const SKUNK_LINES = [[90, 1], [60, 2]];
export function skunkS(k) {
  return (sAt(k) + sAt(k + 1)) / 2;
}

export function holeAt(player, k) {
  const p = along(sAt(k));
  const off = k >= 121 ? 0 : LANE[player];
  return { x: p.x + p.nx * off, y: p.y + p.ny * off };
}

// The nearest point of the trail to (x, y), for a tap on the map.
export function nearestOnTrail(x, y) {
  let best = null, bd = 1e9;
  for (let i = 0; i < samples.length; i += 4) {
    const d = Math.hypot(samples[i][0] - x, samples[i][1] - y);
    if (d < bd) { bd = d; best = samples[i]; }
  }
  return { x: best[0], y: best[1], distance: bd };
}

// ---- Places. Each is a ground, a sky, and what grows beside the trail.
export const PLACE_NAMES = ['forest', 'autumn', 'winter'];
export const PLACES = {
  forest: {
    ground: '#2b3f24', strokes: ['#38512a', '#22341d', '#405c2f', '#2f4827', '#4b6a35'], patches: ['rgba(112,142,62,0.34)', 'rgba(14,26,16,0.5)'],
    path: '#7d654c', pathDark: '#463628', pathLight: '#a08663', hole: '#0d0805', holeWall: '#5a4128', rim: '#c2a076', shade: 'rgba(6,14,8,0.34)',
    sky: '#9db7b4', fog: '#7fa09a', hemiSky: '#a9cfe0', sun: '#ffdca0', sunI: 2.5, hemiI: 0.6, hills: 30, exposure: 1.12, saturation: 1.04, contrast: 1.06,
    grass: '#4c7a34', moss: '#4f7034', stone: '#7b7f80', bark: '#5b3d28',
    trees: [{ kind: 'pine', n: 540, s: 1.08, colors: ['#1c4a2e', '#24583a'] },
            { kind: 'pine', n: 280, s: 0.7, colors: ['#2f6a34', '#3b7a3a'] },
            { kind: 'maple', n: 70, s: 0.85, colors: ['#3f7436', '#5a8a3c'] },
            { kind: 'bush', n: 190, s: 1, colors: ['#33602f', '#477638'] },
            { kind: 'rock', n: 70, s: 1, colors: ['#7b7f80'] },
            { kind: 'log', n: 22, s: 1, colors: ['#5b3d28'] }]
  },
  autumn: {
    ground: '#4e3228', strokes: ['#694030', '#3c2622', '#7a4c30', '#5a4430', '#6b5a34'], patches: ['rgba(108,98,48,0.42)', 'rgba(40,18,30,0.5)'],
    path: '#9b846a', pathDark: '#54402f', pathLight: '#c0a684', hole: '#120b08', holeWall: '#63492f', rim: '#cfb18a', shade: 'rgba(24,8,12,0.34)',
    sky: '#d9b796', fog: '#c09a86', hemiSky: '#b9c4e0', sun: '#ffc583', sunI: 2.3, hemiI: 0.52, hills: 24, water: true, exposure: 1.05, saturation: 1.05, contrast: 1.05, beach: '#a58a66',
    grass: '#a8842f', moss: '#8a7a38', stone: '#8c8480', bark: '#533a2b', leaves: ['#d2542a', '#e8a530', '#b2332c', '#efc044', '#8f2f3a'],
    trees: [{ kind: 'maple', n: 190, s: 1, colors: ['#c9472a', '#e0702c'] },
            { kind: 'maple', n: 170, s: 0.92, colors: ['#e09a2a', '#f0bd3e'] },
            { kind: 'maple', n: 100, s: 0.88, colors: ['#8a2a3e', '#a83c46'] },
            { kind: 'birch', n: 90, s: 1, colors: ['#ecebe6', '#edbf3e'] },
            { kind: 'pine', n: 130, s: 0.95, colors: ['#24483a', '#2f5a44'] },
            { kind: 'bush', n: 170, s: 1, colors: ['#a8462c', '#c96c30'] },
            { kind: 'rock', n: 70, s: 1.1, colors: ['#8c8480'] },
            { kind: 'log', n: 24, s: 1, colors: ['#533a2b'] }]
  },
  winter: {
    ground: '#c2d0e2', strokes: ['#d9e4f0', '#b4c5da', '#e4edf6', '#c0cfe2'], patches: ['rgba(240,246,255,0.5)', 'rgba(104,136,184,0.5)'],
    path: '#8f9db2', pathDark: '#6c7c95', pathLight: '#aebbcd', hole: '#141a24', holeWall: '#4c5a70', rim: '#dfe8f4', shade: 'rgba(52,78,122,0.3)',
    sky: '#b7c8de', fog: '#a3b7d2', hemiSky: '#8fb4ea', sun: '#ffe4c8', sunI: 1.7, hemiI: 0.7, hills: 34, snow: true, exposure: 0.76, saturation: 1.14, contrast: 1.08,
    grass: '#b39a68', moss: '#eef4fb', stone: '#7e8898', bark: '#4f4038',
    trees: [{ kind: 'pine', n: 440, s: 1.08, colors: ['#1f4a40', '#2a5a4c'] },
            { kind: 'birch', n: 150, s: 1, colors: ['#e6e8ea', null] },
            { kind: 'pine', n: 170, s: 0.68, colors: ['#2a5648', '#356656'] },
            { kind: 'bush', n: 110, s: 0.9, colors: ['#4a6a5c', '#5c7a68'] },
            { kind: 'rock', n: 70, s: 1, colors: ['#7e8898'] },
            { kind: 'log', n: 18, s: 1, colors: ['#4f4038'] }]
  }
};

export function shoreX(y) {
  return 2040 + Math.sin(y / 140) * 60 + Math.sin(y / 53) * 18;
}
export function inWater(x, y) {
  return x > shoreX(y);
}

// Distance from any point to the trail, on a coarse grid, so the ground can
// stay flat along the trail and roll into hills away from it.
const CELL = 20, GW = Math.ceil(WORLD.w / CELL) + 1, GH = Math.ceil(WORLD.h / CELL) + 1;
let distGrid = null;
function buildDistGrid() {
  distGrid = new Float32Array(GW * GH);
  const pts = samples.filter(function (_, i) { return i % 3 === 0; });
  const px = new Float32Array(pts.length), py = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i++) { px[i] = pts[i][0]; py[i] = pts[i][1]; }
  let step = 0, last = 0;
  for (let i = 1; i < px.length; i++) step = Math.max(step, Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]));
  step *= 1.001;
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const x = i * CELL, y = j * CELL;
      // No further than from the next square along, and the step between.
      let best = i ? last + CELL + 0.001 : 1e9;
      for (let k = 0; k < px.length;) {
        const dx = px[k] - x, dy = py[k] - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < best) best = d;
        // From a point this far off, the trail needs so many points to come
        // any closer than the best: they can be passed over.
        const skip = (d - best) / step;
        k += skip > 1 ? skip | 0 : 1;
      }
      distGrid[j * GW + i] = last = best;
    }
  }
}
export function distToTrail(x, y) {
  if (!distGrid) buildDistGrid();
  const i = Math.max(0, Math.min(GW - 1, Math.round(x / CELL)));
  const j = Math.max(0, Math.min(GH - 1, Math.round(y / CELL)));
  return distGrid[j * GW + i];
}
export function nearPath(x, y, d) {
  return distToTrail(x, y) < d;
}

function smooth(a, b, t) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// The height of the ground in a place: flat along the trail, rolling away
// from it, and sunk well below the water past the shore so no hilltop
// breaks the lake.
export function heightAt(placeName, x, y) {
  const P = PLACES[placeName];
  const d = distToTrail(x, y);
  let h = P.hills * (Math.sin(x / 173) * Math.cos(y / 211) + 0.6 * Math.sin((x + 2 * y) / 97) + 0.35 * Math.cos((x - y) / 61));
  h = (h + P.hills * 0.4) * smooth(60, 300, d);
  if (P.water) h -= (46 + P.hills * 2.5) * smooth(shoreX(y) - 40, shoreX(y) + 90, x);
  return h;
}

// Life along the trail, about one thing every 40 holes: a campfire, a
// critter, birds, each well off the path on one side.
export const AMBIENT_AT = [[20, 1], [62, -1], [102, 1]];
export function ambientSpots() {
  return AMBIENT_AT.map(function (a) {
    const p = along(sAt(a[0]));
    return { x: p.x + p.nx * 105 * a[1], y: p.y + p.ny * 105 * a[1] };
  });
}

// Trail markers: Start, each quarter, and the two skunk boards. Each is
// { x, y, text, sub } with sub set on the black skunk boards.
export function signs() {
  const out = [];
  const post = function (k, text, sub) {
    const p = k === 0 ? along(sAt(0) - 70) : along(sub ? skunkS(k) : sAt(k));
    const side = k === 0 ? -58 : sub ? -66 : 60;
    out.push({ x: p.x + p.nx * side, y: p.y + p.ny * side, text: text, sub: sub || '' });
  };
  post(0, 'Start'); post(30, '30'); post(60, '60'); post(90, '90');
  post(90, 'Skunk', 'under 91'); post(60, 'Double', 'under 61');
  return out;
}

// How tall each kind stands, and how wide, before its own scale.
const SIZES = { pine: [112, 32], maple: [92, 34], birch: [118, 26], bush: [20, 18], rock: [20, 20], log: [16, 30] };

// True when a thing standing at (x, y) would hide the trail from the camera,
// which looks north and down: its top is drawn over the ground behind it.
export function hidesTrail(x, y, kind, scale) {
  const tall = SIZES[kind][0] * scale * 0.84, wide = SIZES[kind][1] * scale;
  for (let t = 0; t <= 1; t += 0.25) if (nearPath(x, y - tall * t, 34 + wide * (1 - t * 0.75))) return true;
  return false;
}
// Woods gather in groves and open into glades. 0 is open ground, 1 a thicket.
export function grove(x, y) {
  const n = Math.sin(x / 210 + 1.3) * Math.cos(y / 170 - 0.4) + 0.6 * Math.sin((x - 1.6 * y) / 260) + 0.35 * Math.cos((x + y) / 90);
  return smooth(-0.9, 1.1, n);
}

// Where the trees, bushes and rocks of one place stand: per kind, a list of
// [x, y, scale, scaleY, turn, tilt], the same every time.
export function plantings(placeName) {
  const P = PLACES[placeName];
  const r = rng(placeName.length * 131 + 7);
  const clear = ambientSpots().slice(0, 2);
  return P.trees.map(function (it) {
    const placed = [], low = it.kind === 'bush' || it.kind === 'rock' || it.kind === 'log';
    let tries = 0;
    while (placed.length < it.n && tries++ < it.n * 40) {
      const x = -300 + r() * (WORLD.w + 600), y = -300 + r() * (WORLD.h + 600);
      const sc = it.s * (0.72 + r() * 0.6), pick = r();
      if (P.water && inWater(x + 14, y)) continue;
      if (hidesTrail(x, y, it.kind, sc)) continue;
      if (!low && pick > 0.12 + grove(x, y)) continue;
      if (it.kind === 'bush' && !nearPath(x, y, 190) && pick > 0.3) continue;
      // The fire and the animal keep a clearing, and nothing hides them.
      if (clear.some(function (c) { return Math.abs(c.x - x) < 70 && y > c.y - 70 && y < c.y + (low ? 60 : 130); })) continue;
      // Signs keep one too.
      if (signSpots().some(function (c) { return Math.abs(c.x - x) < 62 && y > c.y - 40 && y < c.y + (low ? 34 : 120); })) continue;
      const tilt = it.kind === 'rock' ? r() * 0.4 : low ? 0 : (r() - 0.5) * 0.09;
      placed.push([x, y, sc, sc * (it.kind === 'rock' ? 0.7 + r() * 0.6 : 0.9 + r() * 0.24), r() * Math.PI * 2, tilt]);
    }
    // Taken out afterwards, so the rest of the wood stands where it did.
    const start = signs()[0];
    return { kind: it.kind, colors: it.colors, spots: placed.filter(function (s) {
      return !atFinish(s[0], s[1], false) && !(Math.abs(s[0] - start.x) < 50 && Math.abs(s[1] - start.y) < 34);
    }) };
  });
}
let signCache = null;
function signSpots() {
  if (!signCache) {
    // The start sign once stood on the trail itself, and the woods were
    // planted round it there.
    const p = along(sAt(0) - 70);
    signCache = [{ x: p.x, y: p.y }].concat(signs().slice(1));
  }
  return signCache;
}

// ---- Small growth: grass, flowers, ferns, leaves, pebbles. Thick beside the
// trail, where the eye is, and thinner away from it. Each kind is a list of
// [x, y, scale, turn, shade], shade from 0 to 1 to vary the colour.
export const GROWTH = {
  forest: [['grass', 5200], ['fern', 420], ['flower', 620], ['daisy', 420], ['mushroom', 110], ['pebble', 620]],
  autumn: [['grass', 2100], ['leaf', 6800], ['mushroom', 130], ['pebble', 620], ['reed', 420]],
  winter: [['grass', 900], ['pebble', 380], ['twig', 170]]
};
export function growth(placeName) {
  const P = PLACES[placeName], r = rng(placeName.length * 577 + 29);
  return GROWTH[placeName].map(function (it) {
    const kind = it[0], spots = [];
    let tries = 0;
    while (spots.length < it[1] && tries++ < it[1] * 12) {
      let x, y;
      const edge = kind === 'pebble' || (kind === 'leaf' ? r() < 0.35 : r() < 0.62);
      if (kind === 'reed') {
        y = r() * WORLD.h;
        x = shoreX(y) - 6 + r() * 26;
        if (Math.sin(y / 61) + Math.sin(y / 23) < 0.5) continue;
      } else if (edge) {
        // Along the edge: thickest where the trail ends.
        const p = along(r() * LENGTH), side = r() < 0.5 ? -1 : 1;
        const o = kind === 'pebble' ? 33 + r() * 9 : kind === 'leaf' ? 20 + r() * 60 : 36 + Math.pow(r(), 1.6) * 120;
        x = p.x + p.nx * o * side; y = p.y + p.ny * o * side;
      } else {
        x = r() * WORLD.w; y = r() * WORLD.h;
      }
      const d = distToTrail(x, y), room = kind === 'leaf' ? 0 : kind === 'pebble' ? 30 : 37;
      if (d < room) continue;
      if (P.water && kind !== 'reed' && inWater(x + 10, y)) continue;
      if ((kind === 'flower' || kind === 'daisy' || kind === 'mushroom') && Math.sin(x / 47 + (kind === 'daisy' ? 2 : 0)) + Math.cos(y / 39 + x / 83) < 0.55) continue;   // in drifts
      if (kind === 'fern' && grove(x, y) < 0.45) continue;
      spots.push([x, y, 0.7 + r() * 0.7, r() * Math.PI * 2, r()]);
    }
    return { kind: kind, spots: spots.filter(function (s) { return kind === 'leaf' || !atFinish(s[0], s[1], true); }) };
  });
}
