import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../board/trail.mjs';
import * as M from '../board/meshes.mjs';
import * as S from '../board/scene.mjs';
import * as P from '../board/pegs.mjs';
import * as F from '../board/finish.mjs';
import * as C from '../board/camera.mjs';
import * as G from '../board/ground.mjs';

test('holes run forward along the trail, the two lanes apart', () => {
  let last = -1;
  for (let k = 0; k <= 121; k++) {
    const s = T.sAt(k);
    assert.ok(s > last, 'hole ' + k + ' comes after the one before');
    last = s;
  }
  for (let k = 1; k <= 120; k++) {
    const a = T.holeAt(0, k), b = T.holeAt(1, k);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 28) < 1, 'lanes 28 apart at hole ' + k);
  }
  assert.ok(T.sAt(121) <= T.LENGTH, 'the finish is on the trail');
});

test('skunk lines sit between holes 90 and 91, and 60 and 61', () => {
  for (const [k] of T.SKUNK_LINES) {
    assert.ok(T.skunkS(k) > T.sAt(k) && T.skunkS(k) < T.sAt(k + 1));
  }
});

test('the ground is flat along the trail in every place', () => {
  for (const place of T.PLACE_NAMES) {
    for (let k = 0; k <= 121; k += 7) {
      const h = T.holeAt(0, k);
      assert.ok(Math.abs(T.heightAt(place, h.x, h.y)) < 1e-6, place + ' hole ' + k);
    }
  }
});

test('trees keep off the trail and out of the lake', () => {
  for (const place of T.PLACE_NAMES) {
    for (const stand of T.plantings(place)) {
      assert.ok(stand.spots.length > 0, place + ' grows ' + stand.kind);
      for (const s of stand.spots) {
        assert.ok(T.distToTrail(s[0], s[1]) >= 40, place + ' ' + stand.kind + ' off the trail');
        assert.ok(!T.hidesTrail(s[0], s[1], stand.kind, s[2]), place + ' ' + stand.kind + ' hides no holes');
        if (T.PLACES[place].water) assert.ok(!T.inWater(s[0], s[1]));
      }
    }
  }
  assert.deepEqual(T.plantings('forest')[0].spots.slice(0, 3), T.plantings('forest')[0].spots.slice(0, 3), 'the same every time');
});

test('the polyhedra are made of hull faces', () => {
  for (const name of Object.keys(M.POLYHEDRA)) {
    const [V, F] = M.POLYHEDRA[name];
    const pts = [];
    for (let i = 0; i < V.length; i += 3) pts.push([V[i], V[i + 1], V[i + 2]]);
    for (let f = 0; f < F.length; f += 3) {
      const [a, b, c] = [pts[F[f]], pts[F[f + 1]], pts[F[f + 2]]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const sides = pts.map((p) => n[0] * (p[0] - a[0]) + n[1] * (p[1] - a[1]) + n[2] * (p[2] - a[2]));
      assert.ok(sides.every((d) => d <= 1e-9) || sides.every((d) => d >= -1e-9), name + ' face ' + f / 3);
    }
  }
});

test('every triangle faces outward', () => {
  const shapes = [M.lump(5, 1, 0.3, 2), M.lump(5, 0, 0.3, 3), M.cylinder(3, 4, 10, 7), M.cone(3, 6, 5), M.sphere(5, 12, 8), M.icosahedron(4), M.dodecahedron(4), M.box(2, 3, 4)];
  for (const tris of shapes) {
    for (const t of tris) {
      const [a, b, c] = t.p;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const centre = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      assert.ok(n[0] * centre[0] + n[1] * centre[1] + n[2] * centre[2] > 0);
    }
  }
});

test('the scene builds for every place and peg', () => {
  for (const place of T.PLACE_NAMES) {
    const g = S.ground(place);
    assert.equal(g.vertices.length, g.count * M.STRIDE);
    assert.ok(g.indices.every((i) => i < g.count));
    for (const mesh of S.forest(place).concat(S.undergrowth(place), S.holes(place), S.lake())) {
      assert.ok(mesh.count > 0 && mesh.vertices.length === mesh.count * M.STRIDE && mesh.vertices.every(Number.isFinite), place);
    }
  }
  for (const style of P.PEG_STYLES) {
    for (const p of F.finishParts(style)) assert.ok(p.count > 0 && p.vertices.every(Number.isFinite), style);
    for (const lit of [true, false]) {
      const parts = P.pegParts(style, lit, 1);
      assert.ok(parts.length > 0);
      for (const p of parts) assert.ok(p.count > 0 && p.vertices.every(Number.isFinite), style);
    }
  }
});

test('nothing stands on the finish piece or in front of it', () => {
  const f = T.finishSpot();
  for (const place of T.PLACE_NAMES) {
    assert.ok(!T.inWater(f.x + 60, f.y));
    for (const stand of T.plantings(place)) for (const s of stand.spots) {
      assert.ok(Math.hypot(s[0] - f.x, s[1] - f.y) > 60, place + ' ' + stand.kind);
    }
  }
});

test('the camera finds every move a place in plain sight', () => {
  // Pictures from a phone to a large screen, with panels about where they lie.
  const pictures = [
    { width: 1440, height: 820, r: 700, ahead: 150, covers: [[12, 72, 190, 112], [1108, 72, 320, 250], [505, 430, 430, 190]] },
    { width: 1200, height: 508, r: 700, ahead: 150, covers: [[12, 72, 180, 112], [868, 72, 320, 170], [12, 380, 400, 110]] },
    { width: 844, height: 390, r: 740, ahead: 150, covers: [[12, 50, 150, 86], [542, 50, 290, 240], [12, 280, 340, 100]] },
    { width: 390, height: 844, r: 1350, ahead: 285, covers: [[8, 56, 374, 42], [262, 108, 116, 38], [8, 470, 374, 370]] }
  ];
  for (const p of pictures) for (const place of T.PLACE_NAMES) for (const player of [0, 1]) {
    const covers = p.covers.map((c) => ({ x: c[0], y: c[1], width: c[2], height: c[3] }));
    const z = (y) => p.height > p.width ? Math.min(y + p.ahead, T.WORLD.h - 270) : y + p.ahead;
    const sees = (at, pt) => C.clear({ x: at.x, z: z(at.y), r: p.r, width: p.width, height: p.height }, pt, T.heightAt(place, pt.x, pt.y), covers);
    let now = T.holeAt(0, 2);
    for (let front = 0; front < 121; front++) for (const n of [1, 2, 5, 8, 14, 29]) {
      const from = T.holeAt(player, front), to = T.holeAt(player, Math.min(121, front + n));
      const rival = T.holeAt(1 - player, Math.max(0, Math.min(121, front + n - 9)));
      const path = [];
      for (let k = front; k <= Math.min(121, front + n); k++) path.push(T.holeAt(player, k));
      const looks = C.frames(path, T.holeAt(player, Math.max(0, front - 6)), rival, (at, pt) => sees(at || now, pt));
      const start = looks[0] || now, end = looks[looks.length - 1] || now;
      const where = p.width + 'x' + p.height + ' ' + place + ' ' + front + '+' + n;
      assert.ok(sees(start, from), 'sets off in sight, ' + where);
      assert.ok(sees(end, to), 'lands in sight, ' + where);
      if (looks.length < 2) assert.ok(path.every((pt) => sees(end, pt)), 'in sight all the way, ' + where);
      now = end;
    }
  }
});

test('an unknown set of pegs falls back to the first', () => {
  assert.equal(P.styleOf('crystal'), P.PEG_STYLES[0]);
  assert.equal(P.styleOf('gnomes'), 'gnomes');
});

test('the ground paints with the calls QML offers', () => {
  const calls = {};
  const ctx = new Proxy({}, {
    get(target, name) {
      if (name === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...args) => { calls[name] = (calls[name] || 0) + 1; return args; };
    },
    set() { return true; }
  });
  for (const place of T.PLACE_NAMES) G.paint(ctx, place, 1);
  assert.ok(calls.lineTo > 1000 && calls.stroke > 0);
});

test('the distance to the trail is the true one, shortcuts and all', () => {
  const pts = T.samples.filter((_, i) => i % 3 === 0);
  for (let x = 0; x <= T.WORLD.w; x += 260) {
    for (let y = 0; y <= T.WORLD.h; y += 140) {
      const far = Math.min(...pts.map((p) => Math.hypot(p[0] - x, p[1] - y)));
      assert.ok(Math.abs(T.distToTrail(x, y) - far) < 0.01, x + ', ' + y);
    }
  }
});

test('the trail is drawn dot for dot up to a full tablet screen, and no further', () => {
  assert.deepEqual(C.drawSize(1280, 800, 2), { width: 2560, height: 1600 });
  assert.deepEqual(C.drawSize(1440, 863, 1.75), { width: 2520, height: 1510 });
  // A monitor of 3840 by 2560 at 1.75, half of it, and one far larger.
  for (const [w, h, density] of [[2194.3, 1462.9, 1.75], [1097, 1463, 3], [5120, 2880, 2]]) {
    const d = C.drawSize(w, h, density), dots = d.width * d.height;
    assert.ok(dots <= C.MOST_DOTS && dots > C.MOST_DOTS * 0.99, w + ' by ' + h + ' is drawn with ' + dots);
    assert.ok(Math.abs(d.width / d.height - w / h) < 0.002, 'and keeps its shape');
  }
  // Before the window has a size.
  assert.deepEqual(C.drawSize(0, 0, 2), { width: 1, height: 1 });
});
