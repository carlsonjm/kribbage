import test from 'node:test';
import assert from 'node:assert/strict';
import { cards } from '../engine/cards.mjs';
import { cardName, inOrder, spoken, countLine } from '../engine/words.mjs';

test('cards are said by name', () => {
  assert.deepEqual(cards('Ah 10c Jd Qs Kh 5c').map(cardName),
    ['ace of hearts', '10 of clubs', 'jack of diamonds', 'queen of spades', 'king of hearts', '5 of clubs']);
  assert.equal(inOrder(['a']), 'a');
  assert.equal(inOrder(['a', 'b', 'c']), 'a, b and c');
});

test('what is written can be said', () => {
  assert.equal(spoken("You laid <font color='#FF8A7A'>J♥</font> <font color='#A8A8AE'>10♣</font> in the crib"),
    'You laid jack of hearts 10 of clubs in the crib');
  assert.equal(spoken('A♠ makes pair for 2'), 'ace of spades makes pair for 2');
  assert.equal(spoken('A hand of 16. King me.'), 'A hand of 16. King me.');
  assert.equal(countLine('Fifteen', { cards: cards('Jh 5c'), points: 2 }), 'Fifteen, 5 of clubs and jack of hearts, 2');
});
