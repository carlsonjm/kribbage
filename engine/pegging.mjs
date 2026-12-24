// Thinking ahead in the play. For each card that could be laid, deals the
// other player many hands they might hold, plays each one out to the last
// card, and keeps the card that does best on average.
//
// It knows what a person in the seat knows: its own cards, the starter,
// everything laid so far, and what a "go" gave away. Suits never score in
// the play, so cards here are plain ranks, which keeps it quick.

import { newDeck, value, without } from './cards.mjs';
import { scorePlay } from './score.mjs';
import { TARGET } from './game.mjs';

const WORTH = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10];
const DEALS = 200;
// Pegging out ends the game, whatever else was to come.
const GAME = 25;

// Points for the last card of `pile` (ranks), as scorePlay counts them.
export function pegPoints(pile, count) {
  const n = pile.length;
  let points = count === 15 || count === 31 ? 2 : 0;
  let same = 1;
  while (same < n && pile[n - 1 - same] === pile[n - 1]) same++;
  if (same > 1) return points + same * (same - 1);
  let low = 14, high = 0, seen = 0, run = 0;
  for (let k = 1; k <= n; k++) {
    const r = pile[n - k];
    if (seen & (1 << r)) break;
    seen |= 1 << r;
    if (r < low) low = r;
    if (r > high) high = r;
    if (k >= 3 && high - low === k - 1) run = k;
  }
  return points + run;
}

// What a sensible player lays without thinking far: the most points now,
// then not leaving an easy fifteen or thirty-one, then the bigger card.
function quick(hand, pile, count) {
  let best = -1, most = -99;
  for (let i = 0; i < hand.length; i++) {
    const r = hand[i], total = count + WORTH[r];
    if (total > 31) continue;
    pile.push(r);
    let worth = pegPoints(pile, total) + WORTH[r] * 0.05;
    pile.pop();
    if (total === 5 || total === 21) worth -= 1.5;
    if (count === 0 && r === 5) worth -= 1;
    if (worth > most) { most = worth; best = i; }
  }
  return best;
}

// Lays `first` and plays the rest out. Returns my points less theirs.
function playOut(mine, theirs, startPile, startCount, theyAreOut, first, need) {
  const hands = [mine.slice(), theirs.slice()], pile = startPile.slice(), got = [0, 0];
  const gone = [false, theyAreOut];
  let count = startCount, who = 0, pick = hands[0].indexOf(first), last = 0;
  const add = function (seat, points) {
    got[seat] += points;
    return got[seat] >= need[seat];
  };
  const finish = function (winner) { return got[0] - got[1] + (winner === 0 ? GAME : winner === 1 ? -GAME : 0); };
  for (;;) {
    if (pick < 0 && hands[who].length) pick = quick(hands[who], pile, count);
    if (pick < 0) {
      // This seat has nothing that fits, or nothing at all.
      gone[who] = true;
      if (gone[0] && gone[1]) {
        if (add(last, 1)) return finish(last);
        if (!hands[0].length && !hands[1].length) return finish(-1);
        who = hands[1 - last].length ? 1 - last : last;
        pile.length = 0; count = 0; gone[0] = gone[1] = false;
      } else {
        who = 1 - who;
      }
      continue;
    }
    const r = hands[who].splice(pick, 1)[0];
    pick = -1;
    pile.push(r);
    count += WORTH[r];
    last = who;
    if (add(who, pegPoints(pile, count))) return finish(who);
    if (count === 31) {
      if (!hands[0].length && !hands[1].length) return finish(-1);
      who = hands[1 - who].length ? 1 - who : who;
      pile.length = 0; count = 0; gone[0] = gone[1] = false;
    } else if (!gone[1 - who]) {
      who = 1 - who;
    }
  }
}

// Every card that could be laid, best first: { card, worth }. `worth` is
// the points it comes out ahead by over the rest of the play, on average.
export function rankPlays(state, player, legal, random, deals = DEALS) {
  const other = 1 - player, hand = state.hands[player];
  const seen = hand.concat(state.thrown[player], [state.starter], ...state.pastPiles, state.pile);
  // A player who said go held nothing that fitted, and has drawn nothing since.
  const hidden = without(newDeck(), seen).map((c) => c.rank).filter((r) => WORTH[r] > state.goRoom[other]);
  const held = state.hands[other].length;
  const mine = hand.map((c) => c.rank), pile = state.pile.map((c) => c.rank);
  const count = pile.reduce((sum, r) => sum + WORTH[r], 0);
  const need = [TARGET - state.scores[player], TARGET - state.scores[other]];
  const firsts = legal.filter((c, i) => legal.findIndex((x) => x.rank === c.rank) === i);
  const sums = firsts.map(() => 0);
  for (let n = 0; n < deals; n++) {
    // The same deals for every card, so luck does not choose between them.
    for (let i = 0; i < held; i++) {
      const j = i + Math.floor(random() * (hidden.length - i));
      const t = hidden[i]; hidden[i] = hidden[j]; hidden[j] = t;
    }
    const theirs = hidden.slice(0, held);
    for (let k = 0; k < firsts.length; k++) {
      sums[k] += playOut(mine, theirs, pile, count, state.goSaid[other] || held === 0, firsts[k].rank, need);
    }
  }
  return firsts.map((card, k) => ({ card, worth: sums[k] / deals })).sort((a, b) => b.worth - a.worth);
}

// The card to lay and the plainest true reason for it:
//   { card, worth, reason: 'scores' | 'safe' | 'answer' | 'best', lines }
export function suggestPlay(state, player, legal, random) {
  const top = rankPlays(state, player, legal, random)[0], c = top.card;
  const pile = state.pile.concat([c]), count = pile.reduce((sum, x) => sum + value(x), 0);
  const scored = scorePlay(pile);
  const pairLeft = without(state.hands[player], [c]).some((x) => x.rank === c.rank);
  const reason = scored.total ? 'scores'
    : count < 5 ? 'safe'
      : pairLeft && count + 2 * value(c) <= 31 ? 'answer' : 'best';
  return Object.assign({ reason, lines: scored.lines }, top);
}
