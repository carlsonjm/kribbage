import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, discard, play, sayGo, nextShow, mustSayGo, takeEvents } from '../engine/game.mjs';
import { chooseDiscard, choosePlay } from '../engine/ai.mjs';
import { rng } from '../engine/cards.mjs';
import { lesson, allLessons, rules } from '../engine/guide.mjs';

test('every lesson comes up in its own moment, once', () => {
  const met = {};
  for (let seed = 1; seed <= 30; seed++) {
    const g = newGame({ seed }), random = rng(seed), seen = {}, runs = [];
    while (g.phase !== 'over') {
      const l = lesson(g, 0, seen), again = lesson(g, 0, seen);
      assert.deepEqual(again, l, 'asking twice changes nothing');
      if (l) {
        met[l.id] = true;
        if (runs[runs.length - 1] !== l.id) runs.push(l.id);
        if (l.id === 'go') assert.ok(mustSayGo(g, 0));
        if (l.id === 'yourCrib') assert.equal(g.dealer, 0);
        if (l.id === 'theirCrib') assert.equal(g.dealer, 1);
        if (l.id === 'heels') assert.equal(g.starter.rank, 11);
        if (l.id === 'nobs' || l.id === 'flush') assert.ok(g.show.lines.some((x) => x.kind === l.id));
      }
      if (g.phase === 'discard') for (const p of [0, 1]) discard(g, p, chooseDiscard(g.hands[p], g.dealer === p, 'easy', random));
      else if (g.phase === 'play') {
        if (mustSayGo(g, g.turn)) sayGo(g, g.turn);
        else play(g, g.turn, choosePlay(g, g.turn, 'steady', random));
      } else nextShow(g);
      takeEvents(g);
    }
    const once = runs.filter((id, i) => !(id === 'play' && runs[i - 1] === 'go'));
    assert.equal(new Set(once).size, once.length, 'no lesson comes back: ' + runs.join(' '));
  }
  assert.deepEqual(Object.keys(met).sort(), allLessons().map((l) => l.id).sort());
});

test('lessons are short enough for the small window', () => {
  for (const l of allLessons()) assert.ok(l.text.length <= 150, l.id + ' ' + l.text.length);
});

test('the worked example is what the game would score', () => {
  const page = rules().find((r) => r.lines);
  assert.equal(page.title, 'A hand of 16');
  assert.equal(page.lines.reduce((s, l) => s + l.points, 0), 16);
});
