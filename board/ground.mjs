// Paints the ground of a place onto a QML Canvas 2D context: the earth and
// its patches, short strokes of grass or snow, the shade under every tree, a
// beach, and the trail, worn pale along the middle and ragged at the edges.
// The 3D scene lays this over the rolling ground; the holes, stones and
// growth that need a crisp edge are meshes (board/scene.mjs).
//
// Every mark is a stroke of its own: Qt takes many seconds over one path that
// holds them all.

import { WORLD, PLACES, LENGTH, samples, along, skunkS, shoreX, SKUNK_LINES, rng, plantings } from './trail.mjs';

const SHADE = { pine: 34, maple: 34, birch: 18, bush: 18, rock: 22, log: 26 };

// `scale` is canvas pixels per world unit.
export function paint(g, placeName, scale) {
  const P = PLACES[placeName];
  g.save();
  g.scale(scale, scale);
  const r = rng(placeName.length * 977 + 13);
  g.globalAlpha = 1;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = P.ground;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  const glow = function (x, y, rad, inner, outer) {
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, inner);
    grd.addColorStop(1, outer || 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  for (let i = 0; i < 150; i++) glow(r() * WORLD.w, r() * WORLD.h, 70 + r() * 210, P.patches[i % 2]);

  // Strokes that lie with the slope of the land, so the ground has a grain.
  const strokes = function (n, color, length, width, alpha, where) {
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.strokeStyle = color;
    for (let i = 0; i < n; i++) {
      const at = where ? where() : [r() * WORLD.w, r() * WORLD.h];
      const lean = Math.sin(at[0] / 173) * 0.8 + Math.cos(at[1] / 140) * 0.6 + (r() - 0.5) * 1.1, l = length * (0.5 + r());
      g.beginPath();
      g.moveTo(at[0], at[1]);
      g.lineTo(at[0] + Math.sin(lean) * l, at[1] - Math.cos(lean) * l * 0.7);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  P.strokes.forEach(function (color, i) { strokes(P.snow ? 900 : 9000, color, P.snow ? 26 : 5.5, P.snow ? 5 : 2.4, P.snow ? 0.22 : 0.42, null); });
  if (P.leaves) P.leaves.forEach(function (color) { strokes(2600, color, 3.4, 3, 0.55, null); });

  if (P.water) {
    const shore = function (off) {
      g.beginPath();
      g.moveTo(WORLD.w, 0);
      for (let y = 0; y <= WORLD.h; y += 10) g.lineTo(shoreX(y) + off, y);
      g.lineTo(WORLD.w, WORLD.h);
      g.closePath();
      g.fill();
    };
    g.fillStyle = P.beach;
    [[-34, 0.25], [-22, 0.45], [-10, 1]].forEach(function (s) { g.globalAlpha = s[1]; shore(s[0]); });
    g.globalAlpha = 0.5;
    g.fillStyle = '#5b4634';                    // wet sand
    shore(14);
    g.globalAlpha = 1;
  }

  // The shade each thing stands in, whichever way the sun lies.
  plantings(placeName).forEach(function (stand) {
    const wide = SHADE[stand.kind];
    stand.spots.forEach(function (s) {
      if (s[0] < 0 || s[1] < 0 || s[0] > WORLD.w || s[1] > WORLD.h) return;
      glow(s[0], s[1], wide * s[2] * 1.25, P.shade);
    });
  });

  // ---- The trail. Each pass wanders a little, so no edge is a ruled line.
  const line = function (w, color, alpha, stray, seed, off) {
    g.beginPath();
    for (let i = 0; i < samples.length; i += 4) {
      const p = samples[i], q = samples[Math.min(samples.length - 1, i + 4)], o = samples[Math.max(0, i - 4)];
      const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1;
      const k = (off || 0) + stray * (Math.sin(i / 11 + seed) + 0.6 * Math.sin(i / 4.3 + seed * 2.1));
      const x = p[0] - dy / l * k, y = p[1] + dx / l * k;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.globalAlpha = alpha;
    g.lineWidth = w;
    g.strokeStyle = color;
    g.stroke();
    g.globalAlpha = 1;
  };
  line(98, P.pathDark, 0.16, 2.5, 1);
  line(88, P.pathDark, 0.3, 2.2, 2);
  line(79, P.pathDark, 0.85, 1.6, 3);
  line(70, P.path, 1, 1.3, 4);
  line(58, P.path, 1, 1.5, 5);
  line(20, P.pathLight, 0.16, 1.2, 6);
  line(12, P.pathLight, 0.16, 1.6, 7);
  line(11, P.pathLight, 0.12, 1.2, 8, 25);
  line(11, P.pathLight, 0.12, 1.2, 9, -25);
  const onTrail = function (reach) {
    return function () {
      const p = along(r() * LENGTH), o = (r() - 0.5) * 2 * reach;
      return [p.x + p.nx * o, p.y + p.ny * o];
    };
  };
  // Tufts creep in over the edges.
  const verge = function () {
    const p = along(r() * LENGTH), o = (r() < 0.5 ? -1 : 1) * (35 + r() * 9);
    return [p.x + p.nx * o, p.y + p.ny * o];
  };
  P.strokes.slice(0, 3).forEach(function (color) { strokes(2600, color, 7, 2.6, 0.75, verge); });
  // Grit: a dark speck and a pale one, scattered.
  strokes(4200, P.pathDark, 1.4, 1.7, 0.35, onTrail(33));
  strokes(4200, P.pathLight, 1.6, 1.9, 0.6, onTrail(31));
  if (P.leaves) P.leaves.forEach(function (color) {
    strokes(420, color, 2.6, 2.8, 0.85, function () {
      const p = along(r() * LENGTH), o = (r() < 0.5 ? -1 : 1) * (22 + r() * 18);
      return [p.x + p.nx * o, p.y + p.ny * o];
    });
  });

  // Skunk lines: a black band with a white stripe across the trail, just
  // past hole 90 (skunk) and hole 60 (double skunk, two stripes).
  for (let s = 0; s < SKUNK_LINES.length; s++) {
    const k = SKUNK_LINES[s][0], stripes = SKUNK_LINES[s][1];
    const p = along(skunkS(k));
    const across = function (w, color, off) {
      g.beginPath();
      g.moveTo(p.x - p.nx * 36 - p.ny * off, p.y - p.ny * 36 + p.nx * off);
      g.lineTo(p.x + p.nx * 36 - p.ny * off, p.y + p.ny * 36 + p.nx * off);
      g.lineWidth = w;
      g.strokeStyle = color;
      g.lineCap = 'butt';
      g.stroke();
    };
    across(stripes === 2 ? 14 : 10, '#141414', 0);
    if (stripes === 2) { across(2.4, '#F8F8FF', -3); across(2.4, '#F8F8FF', 3); } else across(3, '#F8F8FF', 0);
  }
  g.restore();
}
