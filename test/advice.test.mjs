import test from 'node:test';
import assert from 'node:assert/strict';
import { cards, newDeck, shuffle, rng, sameCard } from '../engine/cards.mjs';
import { rankThrows, judgeThrow, CLOSE } from '../engine/advice.mjs';
import { OWN, THEIRS } from '../engine/cribworth.mjs';
import { newTally, noteEvent, noteThrow } from '../engine/record.mjs';

const ids = (list) => list.map((c) => c.id).sort().join(' ');

test('all fifteen throws, best first, each keeping four', () => {
  const six = cards('5h 5s Jd Qc 2s 8h');
  const ranked = rankThrows(six, false);
  assert.equal(ranked.length, 15);
  assert.equal(new Set(ranked.map((t) => ids(t.toss))).size, 15);
  for (let i = 1; i < 15; i++) assert.ok(ranked[i - 1].net >= ranked[i].net);
  for (const t of ranked) {
    assert.equal(t.keep.length, 4);
    assert.ok(!t.keep.some((c) => t.toss.some((x) => sameCard(x, c))));
  }
});

test('throws any player would agree on', () => {
  assert.equal(ids(rankThrows(cards('5h 5s Jd Jc 2s 8h'), false)[0].toss), '2s 8h');
  assert.equal(ids(rankThrows(cards('4h 5s 6d 6c Ks 9h'), false)[0].toss), '9h Ks');
  // Fives go to your own crib long before they go to the other player's.
  const six = cards('5h 5s Ad 3c 9s Kh');
  const net = (deal) => rankThrows(six, deal).find((t) => ids(t.toss) === '5h 5s').net;
  assert.ok(net(true) - net(false) > 15);
});

test('the crib tables read the same both ways and favour your own crib', () => {
  let own = 0, theirs = 0;
  for (let a = 1; a <= 13; a++) for (let b = 1; b <= 13; b++) {
    assert.equal(OWN[a][b], OWN[b][a]);
    assert.equal(THEIRS[a][b], THEIRS[b][a]);
    own += OWN[a][b]; theirs += THEIRS[a][b];
  }
  assert.ok(OWN[5][5] > 8 && OWN[10][13] < 3.5);
  assert.ok(theirs > own, 'the dealer throws the crib more');
});

test('a throw is judged against the best one, whichever way round it was picked', () => {
  const random = rng(4);
  for (let n = 0; n < 40; n++) {
    const six = shuffle(newDeck(), random).slice(0, 6), deals = n % 2 === 0;
    const ranked = rankThrows(six, deals);
    const top = judgeThrow(six, ranked[0].toss.slice().reverse(), deals);
    assert.equal(top.cost, 0);
    assert.ok(top.good);
    const last = judgeThrow(six, ranked[14].toss, deals);
    assert.ok(last.cost > CLOSE && !last.good);
  }
  assert.throws(() => judgeThrow(cards('5h 5s Jd Qc 2s 8h'), cards('Kh Ks'), true), /not from this hand/);
});

test('a hinted throw does not count, and the next deal starts clean', () => {
  const tally = newTally(), six = cards('5h 5s Jd Qc 2s 8h');
  const judged = judgeThrow(six, rankThrows(six, true)[0].toss, true);
  noteThrow(tally, judged);
  assert.deepEqual([tally.throws, tally.goodThrows, tally.lastThrow.hinted], [1, 1, false]);
  noteEvent(tally, { type: 'deal', hand: 2 });
  assert.equal(tally.lastThrow, null);
  tally.hinted = true;
  noteThrow(tally, judged);
  assert.deepEqual([tally.throws, tally.lastThrow.hinted], [1, true]);
});
