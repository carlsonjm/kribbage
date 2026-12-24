import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, discard, play, sayGo, nextShow, mustSayGo, playable, takeEvents } from '../engine/game.mjs';
import { chooseDiscard, choosePlay } from '../engine/ai.mjs';
import { pegPoints, rankPlays, suggestPlay } from '../engine/pegging.mjs';
import { scorePlay } from '../engine/score.mjs';
import { cards, parse, newDeck, shuffle, rng, value } from '../engine/cards.mjs';

test('the quick count of the play agrees with the real one', () => {
  const random = rng(1);
  for (let n = 0; n < 8000; n++) {
    // Half the piles are low cards only, for long runs and fours of a kind.
    const deck = shuffle(newDeck().filter((c) => n % 2 || c.rank < 6), random), pile = [];
    let count = 0;
    for (const c of deck) {
      if (count + value(c) > 31) break;
      pile.push(c);
      count += value(c);
      assert.equal(pegPoints(pile.map((x) => x.rank), count), scorePlay(pile).total, pile.map((x) => x.id).join(' '));
    }
  }
});

// A table in the middle of the play, set by hand. Player 0 is to lay.
function table(hand, pile, { past = '', score = [0, 0], theirs = 4 } = {}) {
  const g = newGame({ seed: 1, dealer: 1 });
  Object.assign(g, { phase: 'play', turn: 0, starter: parse('Kd'), thrown: [cards('Qc Qd'), []],
    hands: [cards(hand), new Array(theirs).fill(null)], pile: pile ? cards(pile) : [], pastPiles: past ? [cards(past)] : [], scores: score });
  return g;
}
const suggest = (g) => suggestPlay(g, 0, playable(g, 0), rng(9));

test('it takes what is there, and leads safely', () => {
  let s = suggest(table('5h 9s 2c', 'Jh', { theirs: 3 }));
  assert.equal(s.card.id, '5h');
  assert.equal(s.reason, 'scores');
  s = suggest(table('4h 7s 8c Kh', ''));
  assert.equal(s.card.id, '4h');
  assert.equal(s.reason, 'safe');
});

test('a go is remembered: they hold nothing that would have fitted', () => {
  // They said go with room for a nine, so both their cards count ten, and a
  // five led would hand them fifteen for certain.
  const g = table('5h 7s', '', { past: '10h Js 2c', theirs: 2 });
  g.goRoom = [0, 9];
  const ranked = rankPlays(g, 0, playable(g, 0), rng(2));
  assert.deepEqual(ranked.map((r) => [r.card.id, r.worth]), [['7s', 0], ['5h', -2]]);
  const real = newGame({ seed: 12 });
  const random = rng(12);
  let gos = 0;
  for (let n = 0; n < 3000 && gos < 5 && real.phase !== 'over'; n++) {
    if (real.phase === 'discard') for (const p of [0, 1]) discard(real, p, chooseDiscard(real.hands[p], real.dealer === p, 'easy', random));
    else if (real.phase === 'play') {
      const p = real.turn;
      if (mustSayGo(real, p)) {
        sayGo(real, p);
        gos++;
        assert.ok(real.hands[p].every((c) => value(c) > real.goRoom[p]));
      } else play(real, p, choosePlay(real, p, 'easy', random));
    } else nextShow(real);
    takeEvents(real);
  }
  assert.equal(gos, 5);
});
