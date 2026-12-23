// A game put down and picked up again. The whole table goes to one line of
// JSON after every move: the game, the match, the Fate meter, the tally and
// both sets of dice, so the next cut is the one that was always coming and
// closing the window never buys a second chance.

import { rng, newDeck, sameCard } from './cards.mjs';
import { LEVELS } from './ai.mjs';
import { LENGTHS } from './match.mjs';
import { TARGET } from './game.mjs';
import { newTally } from './record.mjs';

const VERSION = 1;
const PHASES = ['discard', 'cut', 'play', 'show', 'over'];

// `table` is { game, match, fate, fateRandom, fatedStarter, tally, level }.
export function write(table) {
  const game = Object.assign({}, table.game, { random: table.game.random.state(), events: [] });
  return JSON.stringify(Object.assign({}, table, { version: VERSION, game, fateRandom: table.fateRandom.state() }));
}

function pairOf(list, ok) {
  return Array.isArray(list) && list.length === 2 && list.every(ok);
}

function isScore(n) {
  return Number.isInteger(n) && n >= 0 && n <= TARGET;
}

// True when the cards on the table are one whole deck, none lost or doubled.
function wholeDeck(g) {
  const kept = g.kept[0].length ? g.kept : g.hands;
  const all = g.deck.concat(kept[0], kept[1], g.crib, g.starter ? [g.starter] : []);
  return all.length === 52 && newDeck().every((c) => all.some((x) => sameCard(x, c)));
}

function sound(t) {
  const g = t.game;
  return t.version === VERSION
    && PHASES.includes(g.phase)
    && pairOf(g.scores, isScore) && pairOf(g.backPegs, isScore)
    && (g.dealer === 0 || g.dealer === 1)
    && Number.isInteger(g.random) && Number.isInteger(t.fateRandom)
    && wholeDeck(g)
    && (g.phase !== 'show' || !!g.show)
    && (g.phase !== 'over' || g.winner === 0 || g.winner === 1)
    && LEVELS.includes(t.level)
    && LENGTHS.includes(t.match.bestOf) && pairOf(t.match.wins, Number.isInteger)
    && typeof t.fate.on === 'boolean' && t.fate.level >= 0 && t.fate.level <= 100
    && pairOf(t.tally.scores, isScore);
}

// The table as it was left, or null when there is none worth going back to:
// nothing saved, a save that does not add up, or a finished match.
export function read(text) {
  let t = null;
  try {
    t = JSON.parse(text);
    if (!t || !sound(t)) return null;
  } catch (e) {
    return null;
  }
  if (t.game.phase === 'over' && (t.match.bestOf === 1 || t.match.winner !== null)) return null;
  // Saved before these were kept: nothing known, rather than a guess.
  t.game.thrown = t.game.thrown || [[], []];
  t.game.goRoom = t.game.goRoom || [0, 0];
  t.game.random = rng(t.game.random);
  t.fateRandom = rng(t.fateRandom);
  // A game saved before the tally kept something starts that part at zero.
  t.tally = Object.assign(newTally(), t.tally);
  delete t.version;
  return t;
}

// Who laid each card of a pile. The pile keeps only the cards, and each
// player's four are known from the cut.
export function laidBy(game, card) {
  return game.kept[0].some((c) => sameCard(c, card)) ? 0 : 1;
}
