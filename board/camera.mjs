// Where the camera stands so that a move can be seen: pegs well inside the
// picture, and never behind a panel. Plain numbers, so the app and the
// browser version frame the trail alike.
//
// A view is { x, z, r, width, height }: the point of the board looked at, how
// far off the camera is, and the size of the picture. Covers are the panels
// over it, as { x, y, width, height } in the picture's own points.
export const PITCH = 50, FOV = 36;     // degrees

// The most dots the trail is drawn with: a tablet's full screen, 2560 by 1600.
// Each dot costs the graphics chip the same work on any screen, and a monitor
// has far more of them.
export const MOST_DOTS = 2560 * 1600;

// How many dots across and down to draw a picture of this size with, on a
// screen with `density` dots to a point. A larger picture than MOST_DOTS allows
// keeps its shape and is enlarged to fit. The cards and words over it are not
// part of it, and stay as sharp as the screen.
export function drawSize(width, height, density) {
  const w = Math.max(1, width * density), h = Math.max(1, height * density);
  const k = Math.min(1, Math.sqrt(MOST_DOTS / (w * h)));
  return k < 1 ? { width: Math.floor(w * k), height: Math.floor(h * k) } : { width: Math.round(w), height: Math.round(h) };
}

const S = Math.sin(PITCH * Math.PI / 180), C = Math.cos(PITCH * Math.PI / 180), T = Math.tan(FOV * Math.PI / 360);
const TALL = 78;                       // the head of the tallest peg

// Where a point of the board, `up` off sea level, lands in the picture.
export function project(view, x, y, up) {
  const dx = x - view.x, dy = up - S * view.r, dz = y - view.z - C * view.r;
  const k = view.height / 2 / T / (-S * dy - C * dz);
  return { x: view.width / 2 + dx * k, y: view.height / 2 - (C * dy - S * dz) * k, scale: k };
}

// True when a peg standing at `pt`, on ground `up` high, is in plain sight:
// clear of the edges, the shade along the top, and every panel.
export function clear(view, pt, up, covers) {
  const foot = project(view, pt.x, pt.y, up), head = project(view, pt.x, pt.y, up + TALL);
  const side = Math.max(36, view.width * 0.13), half = 26 * foot.scale;
  if (foot.x < side || foot.x > view.width - side) return false;
  if (head.y < Math.min(64, view.height * 0.13) || foot.y > view.height * 0.62) return false;
  return !(covers || []).some(function (c) {
    return foot.x + half > c.x && foot.x - half < c.x + c.width && foot.y + 6 > c.y && head.y < c.y + c.height;
  });
}

// Where to look, in turn, for a peg to go along `path`, a list of points. None
// when all of it can be seen already; one when a single picture holds the
// whole move, which the camera reaches before the peg sets off; two when it
// is too long for that, and the camera travels with the peg.
//
// `rival` is the other player's front peg, which stays in the picture whenever
// one picture can hold both; `back` is where the peg leaps in from, shown when
// there is room for that too. `sees(at, pt)` says whether `pt` is clear with
// the camera resting at `at`, or as it is now when `at` is null.
export function frames(path, back, rival, sees) {
  const from = path[0], to = path[path.length - 1];
  const whole = function (at) { return path.every(function (pt) { return sees(at, pt); }); };
  const middle = function (pts) {
    const xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    return { x: (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, y: (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 };
  };
  const fits = whole(null);
  if (fits && sees(null, rival)) return [];
  const one = [to, middle(path), middle([to, rival]), middle(path.concat([rival])), middle(path.concat([back])), middle(path.concat([rival, back]))].filter(whole);
  const both = one.filter(function (at) { return sees(at, rival); });
  if (fits && !both.length) return [];
  const best = both.length ? both : one;
  if (best.length) return [best.filter(function (at) { return sees(at, back); })[0] || best[0]];
  return sees(null, from) ? [null, to] : [from, to];
}
