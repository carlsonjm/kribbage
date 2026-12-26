// The guide for someone new to Cribbage: a word about each moment the first
// time it comes up, while they play a real game. And the page of rules,
// whose numbers come from the same scoring the game uses.
//
// Lessons are short on purpose: they sit beside the hand in a small window.

import { mustSayGo } from './game.mjs';
import { cards, parse } from './cards.mjs';
import { scoreHand } from './score.mjs';

const LESSONS = {
  yourCrib: ['The crib', 'Keep four cards and lay two in the crib. This crib is yours, so a pair, or two cards that make fifteen, still count for you.'],
  theirCrib: ['The crib', 'Keep four cards and lay two in the crib. This one is the computer\'s, so give it cards that don\'t go together.'],
  keep: ['What to keep', 'Keep cards that make fifteens, pairs and runs. A ten, jack, queen or king counts ten, so a 5 goes with any of them.'],
  trail: ['The trail', 'First to 121 wins. A loser who hasn\'t reached 91 is skunked, which counts as two games in a match.'],
  heels: ['His heels', 'The starter is a jack, so the dealer pegs two.'],
  play: ['The play', 'Take turns laying a card, adding up as you go, never past 31. You peg for a fifteen, a pair, a run, or 31 exactly.'],
  go: ['Go', 'None of your cards fits under 31, so you say go. Whoever lays the last card pegs one.'],
  again: ['Back to zero', 'After 31, or when nobody can lay, the count starts again. The very last card pegs one.'],
  count: ['The count', 'Each hand counts with the starter as a fifth card. Every fifteen is 2, every pair 2, a run 1 a card. Tap a line to see its cards.'],
  order: ['Who counts first', 'The dealer always counts second. Near the end, counting first can win the game.'],
  crib: ['The crib counts', 'Last, the dealer counts the crib like another hand. Next time the deal, and the crib, go to the other player.'],
  nobs: ['Nobs', 'A jack in the hand, of the same suit as the starter, is one more point.'],
  flush: ['A flush', 'Four cards of one suit in a hand are 4, or 5 if the starter matches. In the crib, all five must match.']
};

// Which lessons fit this moment, the most particular first.
function fitting(game, you) {
  if (game.phase === 'discard') {
    return [game.dealer === you ? 'yourCrib' : 'theirCrib', 'keep', 'trail'];
  }
  if (game.phase === 'play') {
    const out = [];
    if (mustSayGo(game, you)) out.push('go');
    if (game.starter.rank === 11 && !game.pastPiles.length) out.push('heels');
    if (game.pastPiles.length) out.push('again');
    return out.concat('play');
  }
  if (game.phase === 'show') {
    const has = (kind) => game.show.lines.some((l) => l.kind === kind);
    const out = [];
    if (game.show.step !== 'pone') out.push(game.show.step === 'crib' ? 'crib' : 'order');
    else out.push('count');
    if (has('nobs')) out.push('nobs');
    if (has('flush')) out.push('flush');
    return out;
  }
  return [];
}

// The moment, as a word: a lesson stays up until it changes.
function moment(game) {
  return [game.handNumber, game.phase, game.showStep, game.pastPiles.length].join('.');
}

// The lesson for now, or null: { id, title, text }. `seen` remembers which
// moment each lesson first came up in, and is added to here. Go cuts in on
// the play, which comes back after it.
export function lesson(game, you, seen) {
  if (!game) return null;
  const now = moment(game), fits = fitting(game, you);
  // Saying go can't wait; otherwise the one already up stays, then a new one.
  const id = fits[0] === 'go' && !seen.go ? 'go'
    : fits.find((x) => seen[x] === now) || fits.find((x) => !seen[x]);
  if (!id) return null;
  seen[id] = now;
  return { id, title: LESSONS[id][0], text: LESSONS[id][1] };
}

export function allMet(seen) {
  return Object.keys(LESSONS).every((id) => seen[id]);
}

export function allLessons() {
  return Object.keys(LESSONS).map((id) => ({ id, title: LESSONS[id][0], text: LESSONS[id][1] }));
}

// ---- The page of rules.
const EXAMPLE = { hand: cards('4h 5c 6s 6d'), starter: parse('9c') };

export function rules() {
  const counted = scoreHand(EXAMPLE.hand, EXAMPLE.starter);
  return [
    { title: 'The aim', text: 'Be first along the trail to 121. Each side has two pegs, and the back one leaps over the front one, so you can always see the last score.' },
    { title: 'The deal and the crib', text: 'Six cards each. You both lay two face down in the crib, a spare hand that belongs to the dealer. The deal changes sides every hand.' },
    { title: 'The starter', text: 'A card is cut from the deck and turned up. It belongs to every hand at the count. If it is a jack, the dealer pegs two.' },
    { title: 'The play', text: 'Take turns laying cards face up, adding their values. The count may not pass 31. Aces are one; tens, jacks, queens and kings are ten. If you can\'t lay, you say go.',
      points: [['Making fifteen', 2], ['Making thirty-one', 2], ['A pair', 2], ['Three of a kind', 6], ['Four of a kind', 12], ['A run of three or more, in any order', '1 a card'], ['The last card, when nobody can lay', 1]] },
    { title: 'The count', text: 'Everyone picks their cards back up and counts them with the starter. The dealer\'s opponent goes first, then the dealer, then the dealer\'s crib. A card can be used again and again.',
      points: [['Every set of cards that adds to fifteen', 2], ['Every pair', 2], ['Every run', '1 a card'], ['Four of a suit in the hand', 4], ['Five of a suit, with the starter', 5], ['The jack of the starter\'s suit', 1]] },
    { title: 'A hand of ' + counted.total, text: 'With the 9 turned up, this hand counts:', hand: EXAMPLE.hand, starter: EXAMPLE.starter, lines: counted.lines },
    { title: 'Winning', text: 'The game stops the moment someone pegs 121, even part way through the count. A loser short of 91 is skunked, and short of 61 double skunked. In a match those count as two games and three.' },
    { title: 'Fate', text: 'Not part of ordinary Cribbage. Bad luck fills the meter. The fuller it is, the likelier a cut leans your way, and when it is full you may call on it for the best card for your hand. You can switch it off in the menu.' }
  ];
}
