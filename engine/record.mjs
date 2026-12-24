// What a game was made of, and how the person has done over all of them.
//
// The tally belongs to one game: where each player's points came from and
// how good their hands were. The record is kept between games, one line per
// strength of opponent. Both are plain objects, so they save as JSON.

import { LEVELS } from './ai.mjs';

// Seat 0 is the person, 1 the computer.
export function newTally() {
  return { scores: [0, 0], play: [0, 0], hands: [0, 0], cribs: [0, 0], shown: [0, 0], shownPoints: [0, 0], best: [0, 0],
    throws: 0, goodThrows: 0, hinted: false, lastThrow: null };
}

// The person's throw this hand, as judged by advice.mjs. One made on a hint
// is remembered for the look back but does not count for or against them.
export function noteThrow(tally, judged) {
  tally.lastThrow = { toss: judged.yours.toss, better: judged.best.toss, cost: judged.cost, good: judged.good, hinted: tally.hinted };
  if (tally.hinted) return;
  tally.throws++;
  if (judged.good) tally.goodThrows++;
}

// Feeds one game event to the tally. Points are what the pegs moved, so the
// three sources always add up to the score, even on the hand that pegs out.
export function noteEvent(tally, event) {
  if (event.type === 'deal') {
    tally.hinted = false;
    tally.lastThrow = null;
  } else if (event.type === 'score') {
    const moved = event.score - tally.scores[event.player];
    tally.scores[event.player] = event.score;
    const source = event.reason === 'hand' ? tally.hands : event.reason === 'crib' ? tally.cribs : tally.play;
    source[event.player] += moved;
  } else if (event.type === 'show' && event.step !== 'crib') {
    tally.shown[event.player]++;
    tally.shownPoints[event.player] += event.total;
    tally.best[event.player] = Math.max(tally.best[event.player], event.total);
  }
}

// The average hand counted at the show, to one decimal, or null before one.
export function averageHand(tally, player) {
  return tally.shown[player] ? Math.round(tally.shownPoints[player] / tally.shown[player] * 10) / 10 : null;
}

function newLine() {
  return { won: 0, lost: 0, skunks: 0, skunked: 0, streak: 0, bestStreak: 0 };
}

export function newRecord() {
  const record = { best: 0, shown: 0, shownPoints: 0, throws: 0, goodThrows: 0, levels: {} };
  for (const level of LEVELS) record.levels[level] = newLine();
  return record;
}

// Adds a finished game. A game left unfinished counts for nothing.
export function recordGame(record, level, winner, skunk, tally) {
  const line = record.levels[level];
  if (!line) throw new Error('No such opponent: ' + level);
  if (winner === 0) {
    line.won++;
    if (skunk) line.skunks++;
    line.streak++;
    line.bestStreak = Math.max(line.bestStreak, line.streak);
  } else {
    line.lost++;
    if (skunk) line.skunked++;
    line.streak = 0;
  }
  record.shown += tally.shown[0];
  record.shownPoints += tally.shownPoints[0];
  record.throws += tally.throws;
  record.goodThrows += tally.goodThrows;
  record.best = Math.max(record.best, tally.best[0]);
}

export function gamesPlayed(record) {
  return LEVELS.reduce((sum, level) => sum + record.levels[level].won + record.levels[level].lost, 0);
}

function isCount(n) {
  return Number.isInteger(n) && n >= 0;
}

// Reads a saved record. Anything missing or damaged starts again from zero,
// one number at a time, so an older save keeps what it has.
export function readRecord(text) {
  const record = newRecord();
  let saved = null;
  try { saved = JSON.parse(text); } catch (e) { return record; }
  if (!saved || typeof saved !== 'object') return record;
  for (const key of ['best', 'shown', 'shownPoints', 'throws', 'goodThrows']) if (isCount(saved[key])) record[key] = saved[key];
  for (const level of LEVELS) {
    const from = saved.levels && saved.levels[level], to = record.levels[level];
    if (from) for (const key of Object.keys(to)) if (isCount(from[key])) to[key] = from[key];
  }
  return record;
}
