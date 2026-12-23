// Works out engine/cribworth.mjs: what two cards bring a crib on average,
// for every pair of ranks, thrown in your own crib or in the other player's.
//   node tools/cribworth.mjs > engine/cribworth.mjs     (about a minute)
//
// Two players who both throw as well as this table says they should are
// dealt thousands of hands, and each pair is laid beside what the other one
// threw. The first pass throws on hand value alone; the later ones use the
// table from the pass before.

import { newDeck, shuffle, rng, without, card } from '../engine/cards.mjs';
import { handTotal } from '../engine/score.mjs';

const DEALS = 9000, PASSES = 3, STARTERS = 4;
const random = rng(20261223);
const deck = newDeck();

function throwBest(six, worth, sign) {
  const unseen = without(deck, six);
  let best = null;
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const keep = six.filter((c, k) => k !== i && k !== j);
    let sum = 0;
    for (const s of unseen) sum += handTotal(keep, s);
    const net = sum / unseen.length + (worth ? sign * worth[six[i].rank][six[j].rank] : 0);
    if (!best || net > best.net) best = { net, toss: [six[i], six[j]], six };
  }
  return best;
}

let own = null, theirs = null;
for (let pass = 0; pass < PASSES; pass++) {
  const byDealer = [], byPone = [];
  for (let n = 0; n < DEALS; n++) {
    const six = shuffle(deck, random).slice(0, 6);
    byDealer.push(throwBest(six, own, 1));
    byPone.push(throwBest(six, theirs, -1));
  }
  const table = (others) => {
    const out = Array.from({ length: 14 }, () => new Array(14).fill(0));
    for (let a = 1; a <= 13; a++) for (let b = a; b <= 13; b++) {
      const mine = [card(a, 's'), card(b, 'h')];
      let sum = 0, count = 0;
      for (const o of others) {
        if (o.six.some((c) => mine.some((m) => m.id === c.id))) continue;
        for (let k = 0; k < STARTERS; k++) {
          let s;
          do s = deck[Math.floor(random() * 52)]; while (mine.some((m) => m.id === s.id) || o.six.some((c) => c.id === s.id));
          sum += handTotal(mine.concat(o.toss), s, true);
          count++;
        }
      }
      out[a][b] = out[b][a] = sum / count;
    }
    return out;
  };
  own = table(byPone);
  theirs = table(byDealer);
}

const rows = (t) => t.slice(1).map((r) => '  [' + ['0'].concat(r.slice(1).map((n) => n.toFixed(2))).join(', ') + ']').join(',\n');
console.log(`// What two cards bring a crib on average, by their ranks: OWN[a][b] when the
// crib is yours, THEIRS[a][b] when it is the other player's, who throws you
// less. Row and column 0 are empty. Made by tools/cribworth.mjs; not edited
// by hand.

export const OWN = [
  [],
${rows(own)}
];

export const THEIRS = [
  [],
${rows(theirs)}
];`);
