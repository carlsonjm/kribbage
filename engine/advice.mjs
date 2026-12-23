// What to keep. Weighs all fifteen ways to throw two cards from a hand of
// six: what the four kept average over every card the cut could turn, and
// what the two thrown are worth to whoever has the crib. The hint before a
// throw, the look back after one, and the Sharp opponent all use it.
//
// It knows only the six cards in hand, as the person does.

import { newDeck, sameCard, without } from './cards.mjs';
import { handTotal } from './score.mjs';
import { OWN, THEIRS } from './cribworth.mjs';

// Two throws closer than this are as good as each other: over a whole game
// the difference comes to a point or two.
export const CLOSE = 0.25;

function weigh(six, toss, unseen, isDealer) {
  const keep = without(six, toss);
  let sum = 0;
  for (const s of unseen) sum += handTotal(keep, s);
  const hand = sum / unseen.length;
  const crib = (isDealer ? OWN : THEIRS)[toss[0].rank][toss[1].rank];
  return { toss, keep, hand, crib, net: isDealer ? hand + crib : hand - crib };
}

// Every throw, best first: { toss, keep, hand, crib, net }.
export function rankThrows(six, isDealer) {
  const unseen = without(newDeck(), six), out = [];
  for (let i = 0; i < six.length; i++) {
    for (let j = i + 1; j < six.length; j++) out.push(weigh(six, [six[i], six[j]], unseen, isDealer));
  }
  return out.sort((a, b) => b.net - a.net);
}

// How a throw compares: { yours, best, cost, good }. `cost` is the points
// it gives up on average; `good` means none worth speaking of.
export function judgeThrow(six, toss, isDealer) {
  const ranked = rankThrows(six, isDealer);
  const yours = ranked.find((t) => toss.every((c) => t.toss.some((x) => sameCard(x, c))));
  if (!yours) throw new Error('That throw is not from this hand');
  const cost = ranked[0].net - yours.net;
  return { yours, best: ranked[0], cost, good: cost < CLOSE };
}
