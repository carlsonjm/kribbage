import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, discard, cutAt, play, sayGo, nextShow, mustSayGo, takeEvents } from '../engine/game.mjs';
import { chooseDiscard, choosePlay } from '../engine/ai.mjs';
import { newFate, noteEvent, chooseCut, isFull } from '../engine/fate.mjs';
import { newMatch, recordGame } from '../engine/match.mjs';
import * as record from '../engine/record.mjs';
import { rng } from '../engine/cards.mjs';
import { write, read, laidBy } from '../engine/save.mjs';

function newTable(seed, bestOf = 3) {
  return { game: newGame({ seed, manualCut: true }), match: newMatch(bestOf), fate: newFate(),
    fateRandom: rng(seed ^ 0x0fa7e), fatedStarter: false, tally: record.newTally(), level: 'steady' };
}

// One move of whatever the table is waiting for.
function step(t, random) {
  const g = t.game;
  if (g.phase === 'discard') {
    const p = g.discarded[0] ? 1 : 0;
    discard(g, p, chooseDiscard(g.hands[p], g.dealer === p, 'easy', random));
  } else if (g.phase === 'cut') {
    const c = chooseCut(t.fate, g, isFull(t.fate), t.fateRandom);
    t.fatedStarter = c.fated;
    cutAt(g, c.index);
  } else if (g.phase === 'play') {
    if (mustSayGo(g, g.turn)) sayGo(g, g.turn);
    else play(g, g.turn, choosePlay(g, g.turn, 'steady', random));
  } else if (g.phase === 'show') {
    nextShow(g);
  }
  for (const e of takeEvents(g)) {
    noteEvent(t.fate, e);
    record.noteEvent(t.tally, e);
    if (e.type === 'over') recordGame(t.match, e.winner, e.skunk);
  }
}

test('a game put down after every move plays out the same as one never put down', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const straight = newTable(seed);
    let saved = newTable(seed);
    const a = rng(seed + 1), b = rng(seed + 1);
    while (straight.game.phase !== 'over') {
      step(straight, a);
      step(saved, b);
      saved = read(write(saved));
      // A match that a triple win has ended is not kept.
      if (!saved) { assert.equal(straight.game.phase, 'over'); break; }
      assert.equal(write(saved), write(straight));
    }
  }
});

test('nothing is resumed from an empty, damaged or finished save', () => {
  assert.equal(read(''), null);
  assert.equal(read('{'), null);
  assert.equal(read('null'), null);
  assert.equal(read('{"version":1}'), null);
  const good = JSON.parse(write(newTable(5)));
  assert.ok(read(JSON.stringify(good)));
  const spoil = (change) => { const t = structuredClone(good); change(t); return read(JSON.stringify(t)); };
  assert.equal(spoil((t) => { t.version = 99; }), null);
  assert.equal(spoil((t) => { t.game.deck.pop(); }), null, 'a card short');
  assert.equal(spoil((t) => { t.game.deck[0] = t.game.deck[1]; }), null, 'a card twice');
  assert.equal(spoil((t) => { t.game.scores[0] = 500; }), null);
  assert.equal(spoil((t) => { t.game.random = null; }), null);
  assert.equal(spoil((t) => { t.level = 'psychic'; }), null);

  const single = newTable(6, 1);
  const random = rng(6);
  while (single.game.phase !== 'over') step(single, random);
  assert.equal(read(write(single)), null, 'a finished single game');
});

test('each card of the pile goes back to whoever laid it', () => {
  const t = newTable(11);
  const random = rng(11);
  let checked = 0;
  while (t.game.phase !== 'over') {
    const who = t.game.turn, before = t.game.pile.length, playing = t.game.phase === 'play';
    step(t, random);
    if (playing && t.game.phase === 'play' && t.game.pile.length === before + 1) {
      assert.equal(laidBy(t.game, t.game.pile[before]), who);
      checked++;
    }
  }
  assert.ok(checked > 20);
});
