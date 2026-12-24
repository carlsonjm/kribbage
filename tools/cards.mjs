// Draws the pictures on the cards into cards/: node tools/cards.mjs
//
// Every number card has its pips, every court card a creature of the woods
// (Jack a fox, Queen an owl, King a stag) in its suit's colours, and there is
// a back for each trail. All of it is Kribbage's own drawing. The number and
// suit in the corner are not here: Card.qml writes them in the app's font.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const W = 200, H = 282;
const INK = { h: '#C2402F', d: '#C2402F', s: '#1B1D24', c: '#1B1D24' };
export const SUITS = {
  h: 'M12 21.2s-7.6-4.7-9.7-9.4C.8 8.3 3 4.8 6.5 4.8c2.2 0 3.7 1.3 4.6 2.8L12 9l.9-1.4c.9-1.5 2.4-2.8 4.6-2.8 3.5 0 5.7 3.5 4.2 7-2.1 4.7-9.7 9.4-9.7 9.4z',
  d: 'M12 2.2 20.2 12 12 21.8 3.8 12z',
  s: 'M12 2.2S2.8 9.2 2.8 14.2c0 2.8 2.2 4.6 4.6 4.6 1.7 0 3-.8 3.8-2L9.9 21.8h4.2l-1.3-5c.8 1.2 2.1 2 3.8 2 2.4 0 4.6-1.8 4.6-4.6C21.2 9.2 12 2.2 12 2.2z',
  c: 'M12 2.4a4.3 4.3 0 0 0-3.8 6.3 4.3 4.3 0 1 0 2.6 7.6l-1.1 5.5h4.6l-1.1-5.5a4.3 4.3 0 1 0 2.6-7.6A4.3 4.3 0 0 0 12 2.4z'
};

const n = (v) => +v.toFixed(2);
function shade(hex, k) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))).toString(16).padStart(2, '0')).join('');
}
// A facet, with a hairline of its own colour so no seam shows between two.
function facet(points, fill) {
  return `<path d="M${points.map((p) => n(p[0]) + ' ' + n(p[1])).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width=".6" stroke-linejoin="round"/>`;
}
function pip(suit, x, y, size, turned, fill) {
  const k = size / 24;
  return `<path transform="translate(${n(x)} ${n(y)})${turned ? ' rotate(180)' : ''} scale(${n(k)}) translate(-12 -12)" d="${SUITS[suit]}" fill="${fill || INK[suit]}"/>`;
}
function svg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n${body}\n</svg>\n`;
}

// ---- Number cards.
const L = 84, C = 116, R = 148, TOP = 48, END = H - 48, MID = H / 2;
const third = (END - TOP) / 3;
const four = [[L, TOP], [R, TOP], [L, END], [R, END]];
const eight = four.concat([[L, TOP + third], [R, TOP + third], [L, END - third], [R, END - third]]);
export const LAYOUTS = {
  2: [[C, TOP], [C, END]],
  3: [[C, TOP], [C, MID], [C, END]],
  4: four,
  5: four.concat([[C, MID]]),
  6: four.concat([[L, MID], [R, MID]]),
  7: four.concat([[L, MID], [R, MID], [C, (TOP + MID) / 2]]),
  8: four.concat([[L, MID], [R, MID], [C, (TOP + MID) / 2], [C, (MID + END) / 2]]),
  9: eight.concat([[C, MID]]),
  10: eight.concat([[C, TOP + third / 2], [C, END - third / 2]])
};
function pips(rank, suit) {
  return LAYOUTS[rank].map((p) => pip(suit, p[0], p[1], rank > 8 ? 40 : 46, p[1] > MID + 1)).join('\n');
}

// The ace: its pip, big enough to hold three pines and a bend of the trail.
function ace(suit) {
  const C = 106, y = MID, paper = '#FCFAF4', at = suit === 'd' ? 4 : suit === 'c' ? 12 : 6;
  const trees = [[-17, 0, 26], [18, 1, 23], [0, 4, 40]].map((p) => pine(C + p[0], y + at + p[1], p[2], paper)).join('');
  const dots = suit === 'c' ? '' : [[-13, 11], [-5, 14.5], [4, 15], [12, 12]].map((p) => `<circle cx="${C + p[0]}" cy="${y + at + p[1]}" r="1.9" fill="${paper}"/>`).join('');
  return pip(suit, C, y, 152) + trees + dots;
}

// ---- Court cards.
// The picture's frame, and x = 0 down its middle.
const F = { x: 48, y: 18, w: 136, h: 246 }, CX = F.x + F.w / 2, FLOOR = F.y + F.h;
const COURT = {
  h: { sky: ['#F7C9A8', '#D4644F'], disc: '#FBE6C2', hill: '#A83F3A', near: '#6E2630', coat: '#B3303A', trim: '#F0C063' },
  d: { sky: ['#FBE9B7', '#E9A84E'], disc: '#FFF7DC', hill: '#B9692F', near: '#6F3A22', coat: '#C2532B', trim: '#F6D27A' },
  s: { sky: ['#1F2C54', '#6A84B8'], disc: '#EEF2FF', hill: '#33477C', near: '#18213F', coat: '#2F4488', trim: '#D9C07A' },
  c: { sky: ['#1F4A44', '#93BE98'], disc: '#F3F6D8', hill: '#2F6A56', near: '#14352E', coat: '#2C6B4C', trim: '#E2C46C' }
};
// Lit from the left: the same facet on both sides, the right one darker.
function both(half, fill) {
  return facet(half.map((p) => [CX - p[0], p[1]]), shade(fill, 1.06)) + facet(half.map((p) => [CX + p[0], p[1]]), shade(fill, 0.86));
}
function twin(half, make) { return make(CX - half[0], half[1]) + make(CX + half[0], half[1]); }
function pine(x, y, h, fill) {
  const w = h * 0.3, out = [];
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.24, low = top + h * (0.4 + i * 0.03), s = w * (0.55 + i * 0.24);
    out.push(facet([[x, top], [x - s, low], [x, low + h * 0.03]], shade(fill, 1.1)), facet([[x, top], [x + s, low], [x, low + h * 0.03]], shade(fill, 0.86)));
  }
  return out.join('');
}

const CREATURES = {
  // Jack: a fox in a cap with a feather.
  11(t) {
    const fur = '#E2712B', cream = '#FBEBD6', dark = '#4A2418';
    return coat(t, '#FBEBD6')
      + both([[14, 104], [40, 58], [47, 116]], fur) + both([[24, 100], [38, 74], [42, 112]], dark)
      + both([[0, 98], [15, 100], [20, 122], [0, 130]], shade(fur, 1.12))
      + both([[15, 100], [47, 114], [36, 132], [20, 122]], shade(fur, 1.24))
      + both([[47, 114], [60, 146], [38, 140], [36, 132]], shade(fur, 0.86))
      + both([[60, 146], [38, 140], [20, 134], [11, 166], [26, 172]], cream)
      + both([[36, 132], [38, 140], [20, 134], [20, 122]], fur)
      + both([[0, 130], [20, 122], [20, 134], [11, 166], [0, 172]], shade(fur, 1.06))
      + both([[11, 166], [26, 172], [0, 190], [0, 172]], shade(cream, 0.94))
      + both([[0, 166], [9, 163], [6, 174], [0, 178]], dark)
      + twin([24, 131], (x, y) => `<circle cx="${n(x)}" cy="${y}" r="5" fill="${dark}"/><circle cx="${n(x - 1.6)}" cy="${y - 1.8}" r="1.6" fill="#fff"/>`)
      + facet([[CX - 24, 103], [CX - 14, 74], [CX + 8, 66], [CX + 26, 103]], t.coat) + facet([[CX + 8, 66], [CX + 26, 103], [CX + 4, 103]], shade(t.coat, 0.8))
      + facet([[CX - 27, 106], [CX - 24, 97], [CX + 24, 97], [CX + 29, 106]], t.trim)
      + `<path d="M${CX + 16} 98C${CX + 22} 72 ${CX + 40} 52 ${CX + 58} 44C${CX + 54} 66 ${CX + 40} 88 ${CX + 16} 98Z" fill="${cream}"/><path d="M${CX + 16} 98L${CX + 54} 50" stroke="${shade(t.trim, 0.8)}" stroke-width="1.6" fill="none"/>`;
  },
  // Queen: an owl with a jewelled band.
  12(t) {
    const brown = '#8A5A3A', pale = '#F1DDBD', gold = '#F2B638';
    const eye = [24, 134], ring = [[0, 116], [15, 103], [36, 106], [48, 124], [48, 144], [36, 162], [14, 162], [0, 146]];
    let disc = '';
    for (let i = 0; i < ring.length - 1; i++) disc += both([ring[i], ring[i + 1], eye], shade(pale, i % 2 ? 0.93 : 1.05));
    let chest = '';
    for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) {
      const x = i * 13 + (row % 2) * 6.5, y = 190 + row * 17;
      chest += both([[x - 6.5, y], [x + 6.5, y], [x, y + 15]], shade(pale, row % 2 ? 0.9 : 1));
    }
    return both([[0, 160], [44, 164], [60, 200], [64, FLOOR], [0, FLOOR]], shade(brown, 0.9))
      + both([[0, 176], [30, 178], [38, 210], [36, FLOOR], [0, FLOOR]], shade(pale, 0.82)) + chest
      + both([[40, 172], [62, 196], [66, FLOOR], [40, FLOOR], [32, 214]], t.coat) + both([[40, 172], [32, 214], [40, FLOOR], [34, FLOOR], [26, 212], [33, 172]], t.trim)
      + both([[8, 100], [50, 70], [56, 112]], brown) + both([[22, 98], [46, 78], [50, 106]], shade(brown, 0.7))
      + both([[0, 98], [12, 96], [56, 110], [62, 140], [48, 172], [0, 186]], shade(brown, 1.05)) + both([[56, 110], [62, 140], [48, 172], [50, 140]], shade(brown, 0.85))
      + disc + both([[0, 94], [14, 92], [30, 104], [15, 106], [0, 122]], shade(brown, 0.82))
      + twin(eye, (x, y) => `<circle cx="${n(x)}" cy="${y}" r="15" fill="${shade(gold, 0.82)}"/><circle cx="${n(x)}" cy="${y}" r="13" fill="${gold}"/><circle cx="${n(x)}" cy="${y}" r="7.6" fill="#1d1512"/><circle cx="${n(x - 2.8)}" cy="${y - 3}" r="2.4" fill="#fff"/>`)
      + both([[0, 136], [7, 146], [0, 166]], '#E08B2C')
      + both([[0, 58], [8, 78], [20, 66], [25, 82], [36, 76], [33, 98], [0, 93]], t.trim) + both([[0, 87], [33, 92], [33, 98], [0, 93]], shade(t.trim, 0.78))
      + `<circle cx="${CX}" cy="80" r="4.4" fill="${t.coat}"/>` + twin([22, 84], (x, y) => `<circle cx="${n(x)}" cy="${y}" r="2.8" fill="${t.coat}"/>`);
  },
  // King: a stag with a crown between his antlers.
  13(t) {
    const hide = '#A9683C', cream = '#F4E3CB', horn = '#E9D2A6', dark = '#33201A';
    const antler = (s) => {
      const p = (x, y) => (CX + s * x) + ' ' + y;
      return `M${p(11, 104)}L${p(20, 82)}L${p(42, 66)}L${p(52, 34)}M${p(20, 82)}L${p(18, 50)}M${p(33, 73)}L${p(35, 42)}M${p(46, 54)}L${p(62, 48)}`;
    };
    const horns = [-1, 1].map((s) => `<path d="${antler(s)}" fill="none" stroke="${shade(horn, 0.55)}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`
      + `<path d="${antler(s)}" fill="none" stroke="${s < 0 ? horn : shade(horn, 0.9)}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    return both([[0, 150], [24, 150], [36, 206], [0, 220]], shade(hide, 0.8)) + coat(t, cream, 20) + horns
      + both([[18, 110], [54, 98], [46, 118], [24, 124]], hide) + both([[26, 113], [48, 103], [42, 115], [27, 120]], shade(cream, 0.85))
      + both([[0, 100], [16, 102], [23, 124], [0, 138]], shade(hide, 1.14))
      + both([[16, 102], [28, 116], [25, 146], [23, 124]], shade(hide, 0.92))
      + both([[0, 138], [23, 124], [25, 146], [15, 176], [0, 180]], hide)
      + both([[0, 164], [13, 162], [17, 172], [11, 187], [0, 190]], cream)
      + both([[0, 164], [10, 163], [7, 173], [0, 176]], dark)
      + twin([20, 133], (x, y) => `<circle cx="${n(x)}" cy="${y}" r="4.8" fill="${dark}"/><circle cx="${n(x - 1.5)}" cy="${y - 1.7}" r="1.5" fill="#fff"/>`)
      + both([[0, 70], [6, 88], [15, 74], [19, 108], [0, 112]], t.trim) + both([[0, 104], [18, 100], [19, 108], [0, 112]], shade(t.trim, 0.78))
      + `<circle cx="${CX}" cy="96" r="3.6" fill="${t.coat}"/>`;
  }
};
// Shoulders and a collar, from `drop` lower for a longer neck.
function coat(t, collar, drop) {
  const d = drop || 0;
  return both([[0, 178 + d], [36, 172 + d], [58, 196 + d], [66, FLOOR], [0, FLOOR]], t.coat)
    + both([[36, 172 + d], [58, 196 + d], [66, FLOOR], [44, FLOOR]], shade(t.coat, 0.84))
    + both([[0, 208 + d], [6, 206 + d], [6, FLOOR], [0, FLOOR]], t.trim)
    + both([[0, 178 + d], [34, 164 + d], [46, 184 + d], [30, 192 + d], [26, 204 + d], [14, 202 + d], [8, 214 + d], [0, 210 + d]], shade(collar, 0.95))
    + both([[0, 178 + d], [34, 164 + d], [30, 192 + d], [0, 200 + d]], shade(collar, 1.05));
}
function court(rank, suit) {
  const t = COURT[suit];
  const trees = [[75, 60], [86, 44], [148, 46], [157, 60], [104, 34], [131, 36]].map((p) => pine(p[0], 226, p[1] + 30, t.hill)).join('');
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient></defs>
<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" fill="url(#sky)"/>
<circle cx="${CX}" cy="112" r="58" fill="${t.disc}" opacity=".85"/>
${trees}<path d="M${F.x} 222Q${CX} 208 ${F.x + F.w} 222V${FLOOR}H${F.x}Z" fill="${t.near}"/>
${CREATURES[rank](t)}
<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="5" fill="none" stroke="#FCFAF4" stroke-width="7"/>
<rect x="${F.x + 3}" y="${F.y + 3}" width="${F.w - 6}" height="${F.h - 6}" rx="3" fill="none" stroke="${INK[suit]}" stroke-width="1.6"/>`;
}

export function face(rank, suit) {
  return svg(rank === 1 ? ace(suit) : rank > 10 ? court(rank, suit) : pips(rank, suit));
}

// ---- The backs: a wood seen from above the trees, and the trail through it.
const BACKS = {
  forest: { ground: ['#2E6B43', '#1C4A33'], tree: '#3F8C55', path: '#D8AE6E' },
  autumn: { ground: ['#8C3B22', '#5F2419'], tree: '#E08A2E', path: '#E8BE80' },
  winter: { ground: ['#5C7FB0', '#34507F'], tree: '#DCE8F6', path: '#A9BBD6' }
};
export function back(place) {
  const P = BACKS[place], out = [];
  const bend = (y) => W / 2 + Math.sin((y - H / 2) / 34) * 44;
  for (let row = 0; row < 12; row++) for (let i = 0; i < 8; i++) {
    const x = 14 + i * 25 + (row % 2 ? 12.5 : 0), y = 36 + row * 21;
    if (x < 22 || x > W - 22 || y > H - 15 || Math.abs(x - bend(y - 9)) < 25) continue;
    out.push(pine(x, y, 25, place === 'autumn' && (row + i) % 3 === 0 ? '#C8472B' : place === 'autumn' && (row * 2 + i) % 5 === 0 ? '#F0B840' : P.tree));
  }
  let path = '';
  for (let y = 10; y <= H - 10; y += 3) path += (path ? 'L' : 'M') + n(bend(y)) + ' ' + y;
  const holes = [];
  for (let y = 26; y < H - 14; y += 15) for (const s of [-1, 1]) {
    const slope = Math.cos((y - H / 2) / 34) * 44 / 34, l = Math.hypot(1, slope);
    holes.push(`<circle cx="${n(bend(y) + s * 4.6 / l)}" cy="${n(y - s * 4.6 * slope / l)}" r="1.7" fill="#2A1A10"/>`);
  }
  const peg = (y, s, fill) => `<circle cx="${n(bend(y) + s * 5)}" cy="${y}" r="6" fill="${shade(fill, 0.7)}"/><circle cx="${n(bend(y) + s * 5 - 0.6)}" cy="${y - 1}" r="4.9" fill="${fill}"/><circle cx="${n(bend(y) + s * 5 - 2)}" cy="${y - 2.8}" r="1.5" fill="#fff" opacity=".8"/>`;
  return svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.ground[0]}"/><stop offset="1" stop-color="${P.ground[1]}"/></linearGradient></defs>
<rect x="11" y="11" width="${W - 22}" height="${H - 22}" rx="8" fill="url(#g)"/>
<path d="${path}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="27"/>
<path d="${path}" fill="none" stroke="${P.path}" stroke-width="22"/>
${holes.join('')}${out.join('')}
${peg(104, -1, '#E2352B')}${peg(178, 1, '#2F72E8')}
<path d="M12 1H188Q199 1 199 12V270Q199 281 188 281H12Q1 281 1 270V12Q1 1 12 1ZM19 11Q11 11 11 19V263Q11 271 19 271H181Q189 271 189 263V19Q189 11 181 11Z" fill="#FCFAF4"/>
<rect x="11" y="11" width="${W - 22}" height="${H - 22}" rx="8" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../cards/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  for (const suit of 'shdc') for (let rank = 1; rank <= 13; rank++) writeFileSync(dir + suit + rank + '.svg', face(rank, suit));
  for (const suit in SUITS) writeFileSync(dir + 'pip-' + suit + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="${SUITS[suit]}" fill="${INK[suit]}"/></svg>\n`);
  for (const place in BACKS) writeFileSync(dir + 'back-' + place + '.svg', back(place));
}
