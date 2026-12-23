import * as Game from '../../engine/game.mjs';
import * as Ai from '../../engine/ai.mjs';
import * as Cards from '../../engine/cards.mjs';
import * as Score from '../../engine/score.mjs';
import * as Advice from '../../engine/advice.mjs';
import * as Pegging from '../../engine/pegging.mjs';
import * as Fate from '../../engine/fate.mjs';
import * as Match from '../../engine/match.mjs';
import * as Record from '../../engine/record.mjs';
import * as Save from '../../engine/save.mjs';

export const YOU = 0, COMPUTER = 1;
const PACE = 800;                      // the computer's wait before each move, ms

// Sits between the page and the rules, as qml/GameController.qml does for the
// desktop game. `happened` hears each event in order; `changed` hears that
// the game moved on.
export class Controller {
  constructor({ happened, refused, changed }) {
    this.happened = happened;
    this.refused = refused;
    this.changed = changed;
    this.level = 'steady';
    this.game = null;
    this.fate = Fate.newFate();
    this.fateRandom = null;
    this.fatedStarter = false;
    this.match = Match.newMatch(1);
    this.tally = Record.newTally();
    this.record = Record.newRecord();
    this.held = false;
  }
  // Set while the page is still showing what happened: the computer waits.
  get hold() { return this.held; }
  set hold(on) { this.held = on; if (!on) this.soon(); }

  get phase() { return this.game ? this.game.phase : ''; }
  get yourTurn() { return this.phase === 'play' && this.game.turn === YOU; }
  get youMustSayGo() { return !!this.game && Game.mustSayGo(this.game, YOU); }
  // Paused at the cut, waiting for "Call on Fate" or "Just cut".
  get fateReady() { return this.phase === 'cut' && Fate.isFull(this.fate); }
  get matchOver() { return this.match.winner !== null; }

  newMatch(bestOf) {
    this.match = Match.newMatch(bestOf);
    this.newGame();
  }
  // The next game of the match; the loser of the last one deals.
  nextGame() {
    if (this.phase === 'over' && !this.matchOver) this.newGame(1 - this.game.winner);
  }
  newGame(dealer = null) {
    const seed = Date.now();
    this.game = Game.newGame({ seed, manualCut: true, dealer });
    this.fateRandom = Cards.rng(seed ^ 0x0fa7e);
    this.fate.level = 0;
    this.fatedStarter = false;
    this.tally = Record.newTally();
    this.moved();
  }

  save() {
    return Save.write({ game: this.game, match: this.match, fate: this.fate, fateRandom: this.fateRandom,
                        fatedStarter: this.fatedStarter, tally: this.tally, level: this.level });
  }
  resume(text) {
    const t = Save.read(text);
    if (!t) return false;
    Object.assign(this, { game: t.game, match: t.match, fate: t.fate, fateRandom: t.fateRandom,
                          fatedStarter: t.fatedStarter, tally: t.tally, level: t.level });
    this.soon();
    return true;
  }

  discard(cards) {
    this.act(() => {
      const six = this.game.hands[YOU];
      Game.discard(this.game, YOU, cards);
      Record.noteThrow(this.tally, Advice.judgeThrow(six, cards, this.game.dealer === YOU));
    });
  }
  hint() {
    if (this.phase !== 'discard' || this.game.discarded[YOU]) return null;
    this.tally.hinted = true;
    return Advice.rankThrows(this.game.hands[YOU], this.game.dealer === YOU)[0];
  }
  suggest() {
    const legal = this.yourTurn ? this.playable() : [];
    return legal.length ? Pegging.suggestPlay(this.game, YOU, legal, Math.random) : null;
  }
  play(card) { this.act(() => Game.play(this.game, YOU, card)); }
  sayGo() { this.act(() => Game.sayGo(this.game, YOU)); }
  nextShow() { this.act(() => Game.nextShow(this.game)); }
  callFate() { this.act(() => this.cut(true)); }
  justCut() { this.act(() => this.cut(false)); }
  setFateOn(on) { Fate.setOn(this.fate, on); this.soon(); this.changed(); }
  cut(call) {
    const c = Fate.chooseCut(this.fate, this.game, call, this.fateRandom);
    this.fatedStarter = c.fated;
    Game.cutAt(this.game, c.index);
  }
  playable() { return this.game ? Game.playable(this.game, YOU) : []; }
  keptWorth(hand, toss) { return Score.handTotal(Cards.without(hand, toss), null); }

  act(move) {
    try { move(); } catch (e) { this.refused(e.message); return; }
    this.moved();
  }
  moved() {
    for (const event of Game.takeEvents(this.game)) {
      if (event.type === 'deal') this.fatedStarter = false;
      Fate.noteEvent(this.fate, event);
      Record.noteEvent(this.tally, event);
      if (event.type === 'over') {
        Match.recordGame(this.match, event.winner, event.skunk);
        Record.recordGame(this.record, this.level, event.winner, event.skunk, this.tally);
      }
      this.happened(event);
    }
    this.changed();
    this.soon();
  }
  soon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (!this.held && this.computerStep()) this.moved(); }, PACE);
  }
  computerStep() {
    const g = this.game;
    if (!g) return false;
    if (g.phase === 'discard' && !g.discarded[COMPUTER]) {
      Game.discard(g, COMPUTER, Ai.chooseDiscard(g.hands[COMPUTER], g.dealer === COMPUTER, this.level));
      return true;
    }
    // Whoever cuts, it happens on its own unless a full meter waits for the person.
    if (g.phase === 'cut' && !Fate.isFull(this.fate)) { this.cut(false); return true; }
    if (g.phase === 'play' && g.turn === COMPUTER) {
      if (Game.mustSayGo(g, COMPUTER)) Game.sayGo(g, COMPUTER);
      else Game.play(g, COMPUTER, Ai.choosePlay(g, COMPUTER, this.level));
      return true;
    }
    return false;
  }
}
