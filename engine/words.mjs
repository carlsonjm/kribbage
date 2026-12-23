// The table in words, for people who listen to the game (a screen reader
// says these; nothing here is drawn).

const RANKS = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
const LETTERS = { A: 'ace', J: 'jack', Q: 'queen', K: 'king' };
const SUITS = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const SIGNS = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };

export function cardName(c) {
  return RANKS[c.rank] + ' of ' + SUITS[c.suit];
}

export function inOrder(names) {
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

// What is written on screen, fit to be said: "J♥ 5♣" is read as cards, and
// the colours are dropped.
export function spoken(text) {
  return text.replace(/<[^>]*>/g, '')
    .replace(/(10|[2-9AJQK])([♠♥♦♣])/g, function (_, rank, sign) { return (LETTERS[rank] || rank) + ' of ' + SIGNS[sign]; });
}

// A line of the count, low card first: "Fifteen, 5 of clubs and jack of
// hearts, 2".
export function countLine(name, line) {
  return name + ', ' + inOrder(line.cards.slice().sort(function (a, b) { return a.rank - b.rank; }).map(cardName)) + ', ' + line.points;
}
