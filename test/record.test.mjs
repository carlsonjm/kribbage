import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, discard, play, sayGo, nextShow, mustSayGo, takeEvents } from '../engine/game.mjs';
import { chooseDiscard, choosePlay } from '../engine/ai.mjs';
import { rng } from '../engine/cards.mjs';
import { newTally, noteEvent, averageHand, newRecord, recordGame, readRecord, gamesPlayed } from '../engine/record.mjs';

test('the play, hands and cribs add up to both scores in every game', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const g = newGame({ seed }), random = rng(seed), tally = newTally();
    while (g.phase !== 'over') {
      if (g.phase === 'discard') for (const p of [0, 1]) discard(g, p, chooseDiscard(g.hands[p], g.dealer === p, 'easy', random));
      else if (g.phase === 'play') {
        if (mustSayGo(g, g.turn)) sayGo(g, g.turn);
        else play(g, g.turn, choosePlay(g, g.turn, 'steady', random));
      } else nextShow(g);
      for (const e of takeEvents(g)) noteEvent(tally, e);
    }
    for (const p of [0, 1]) assert.equal(tally.play[p] + tally.hands[p] + tally.cribs[p], g.scores[p]);
    assert.ok(averageHand(tally, 0) > 0 && averageHand(tally, 0) <= tally.best[0]);
  }
});

test('the record keeps wins, skunks and streaks for each opponent', () => {
  const r = newRecord();
  const tally = Object.assign(newTally(), { shown: [4, 4], shownPoints: [30, 20], best: [16, 8] });
  recordGame(r, 'steady', 0, 1, tally);
  recordGame(r, 'steady', 0, 0, tally);
  recordGame(r, 'steady', 1, 2, tally);
  recordGame(r, 'sharp', 1, 0, tally);
  assert.deepEqual(r.levels.steady, { won: 2, lost: 1, skunks: 1, skunked: 1, streak: 0, bestStreak: 2 });
  assert.equal(r.levels.sharp.lost, 1);
  assert.equal(r.best, 16);
  assert.equal(r.shownPoints / r.shown, 7.5);
  assert.equal(gamesPlayed(r), 4);
  assert.deepEqual(readRecord(JSON.stringify(r)), r);
});

test('a damaged record keeps what it can', () => {
  assert.deepEqual(readRecord(''), newRecord());
  assert.deepEqual(readRecord('[]'), newRecord());
  const r = readRecord('{"best":-3,"levels":{"easy":{"won":4,"lost":"x"}}}');
  assert.equal(r.best, 0);
  assert.equal(r.levels.easy.won, 4);
  assert.equal(r.levels.easy.lost, 0);
});
