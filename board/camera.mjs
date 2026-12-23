// Where the camera stands so that a move can be seen: pegs well inside the
// picture, and never behind a panel. Plain numbers, so the app and the
// browser version frame the trail alike.
//
// A view is { x, z, r, width, height }: the point of the board looked at, how
// far off the camera is, and the size of the picture. Covers are the panels
// over it, as { x, y, width, height } in the picture's own points.
export const PITCH = 50, FOV = 36;     // degrees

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
// `sees(at, pt)` says whether `pt` is clear with the camera resting at `at`,
// or as it is now when `at` is null. `back`, where the peg leaps in from, is
// taken into the picture as well when the camera moves and there is room.
export function frames(path, back, sees) {
  const from = path[0], to = path[path.length - 1];
  const whole = function (at) { return path.every(function (pt) { return sees(at, pt); }); };
  if (whole(null)) return [];
  const between = function (a) { return { x: (a.x + to.x) / 2, y: (a.y + to.y) / 2 }; };
  const one = [to, between(from), between(back)].filter(whole);
  const both = one.filter(function (at) { return sees(at, back); });
  if (one.length) return [both[0] || one[0]];
  return sees(null, from) ? [null, to] : [from, to];
}
