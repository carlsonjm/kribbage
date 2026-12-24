import * as Trail from '../../board/trail.mjs';
import * as Cards from '../../engine/cards.mjs';
import * as Match from '../../engine/match.mjs';
import * as Record from '../../engine/record.mjs';
import * as Save from '../../engine/save.mjs';
import * as Guide from '../../engine/guide.mjs';
import * as Words from '../../engine/words.mjs';
import { Controller, YOU } from './controller.mjs';
import { read, write } from './store.mjs';

const SYMBOLS = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const same = (a, b) => !!a && !!b && a.rank === b.rank && a.suit === b.suit;
export const lineName = (l) => l.kind === 'run' ? 'Run of ' + l.points : l.kind.charAt(0).toUpperCase() + l.kind.slice(1);
export const cardText = (c) => Cards.RANK_LABELS[c.rank] + SYMBOLS[c.suit];
const pegged = (lines) => lines.map((l) => (l.kind === 'run' ? 'run of ' + l.points : l.kind) + ' for ' + l.points).join(', ');

const DEAL_FOR = 680 + 11 * 70 + 300 + 60;       // the riffle, twelve cards, the last one's flight

// Everything the page shows, and the order it shows it in: what
// qml/GameView.qml does for the desktop game. What the rules do arrives as
// events; they play here one at a time, and the computer waits its turn.
export class Table {
  constructor(woods, sounds, still) {
    this.woods = woods;
    this.sounds = sounds;
    this.still = still;
    this.listeners = new Set();
    this.settings = Object.assign({ place: 'forest', pegStyle: 'boots', fateOn: true, advice: true, sound: 'table', length: 1,
                                    level: 'steady', welcomed: false, guide: false, lessons: {} }, read('table', {}));
    if (!Trail.PLACES[this.settings.place]) this.settings.place = 'forest';

    this.shownScores = [0, 0];
    this.laid = [];                    // { card, player, past, lit, from }
    this.receipt = null;               // { step, player, cards, lines, total }
    this.hilite = -1;                  // a line of the receipt, lifted
    this.picked = [];
    this.hinted = null;
    this.suggested = null;
    this.dealing = null;               // { seat, id } while the cards go round
    this.fatedStarter = false;
    this.running = false;
    this.gains = [];                   // "+n" over a peg that just scored
    this.event = '';                   // what just happened, in words
    this.menuOpen = false;
    this.rulesOpen = false;
    this.welcoming = false;
    this.tip = null;
    this.spoken = '';
    this.queue = [];
    this.waits = [];
    this.generation = 0;
    this.serial = 0;

    this.controller = new Controller({
      happened: (event) => this.enqueue(event),
      refused: (reason) => this.say(reason),
      changed: () => { this.keep(); this.changed(); }
    });
    woods.busy = () => this.waits.length > 0 || this.gains.length > 0;
    woods.frames.add((now) => this.tick(now));
    this.dress();
  }

  // ---- Telling the page.
  changed() {
    this.guideNow();
    this.askAloud();
    for (const f of this.listeners) f();
  }
  set(values) { Object.assign(this, values); this.changed(); }
  choose(values) {
    Object.assign(this.settings, values);
    write('table', this.settings);
    this.dress();
    this.changed();
  }
  dress() {
    this.woods.setPegStyle(this.settings.pegStyle);
    this.woods.setPlace(this.settings.place);
    this.sounds.set(this.settings.sound, this.settings.place);
  }
  keep() {
    if (!this.controller.game) return;
    write('game', this.controller.save());
    write('record', JSON.stringify(this.controller.record));
  }
  open() {
    const c = this.controller, s = this.settings;
    c.record = Record.readRecord(read('record', ''));
    c.level = s.level;
    c.setFateOn(s.fateOn);
    if (this.resume()) { s.welcomed = true; this.changed(); }
    else if (!s.welcomed) { this.resetBoard(); this.set({ welcoming: true }); }
    else this.startMatch(s.length);
  }

  get game() { return this.controller.game; }
  get phase() { return this.controller.phase; }
  get yourTurn() { return this.controller.yourTurn; }
  // Two still to lay in the crib.
  get choosing() { return this.phase === 'discard' && !this.game.discarded[YOU]; }
  get settled() { return !this.running && !this.dealing; }
  get awaitingFate() { return this.controller.fateReady && !this.running; }
  get laidCount() { return this.laid.reduce((sum, c) => c.past ? sum : sum + Cards.value(c.card), 0); }
  // True when `c` is one of the cards in the lifted line of the count.
  counted(c) {
    const line = c && this.receipt && this.receipt.lines[this.hilite];
    return !!line && line.cards.some((x) => same(x, c));
  }

  // ---- Time: every wait runs on the woods' clock, so the table and the
  // trail keep together and both stop while the page is out of sight.
  wait(ms) {
    return new Promise((done) => {
      this.waits.push({ at: this.woods.now + (this.still ? Math.min(ms, 200) : ms), done });
      this.woods.wake();
    });
  }
  tick(now) {
    if (this.waits.length) {
      const due = this.waits.filter((w) => w.at <= now);
      if (due.length) { this.waits = this.waits.filter((w) => w.at > now); for (const w of due) w.done(); }
    }
    if (this.gains.some((g) => now - g.t0 >= 1300)) this.set({ gains: this.gains.filter((g) => now - g.t0 < 1300) });
  }

  // ---- Events, one at a time.
  enqueue(event) {
    this.queue.push(event);
    if (!this.running) this.run();
  }
  async run() {
    this.running = true;
    this.controller.hold = true;
    const mine = this.generation;
    while (this.queue.length) {
      const steps = this.handle(this.queue.shift());
      for (let step = steps.next(); !step.done; step = steps.next()) {
        this.changed();
        await step.value;
        if (mine !== this.generation) return;
      }
    }
    this.running = false;
    this.controller.hold = false;
    this.changed();
  }
  // Drops whatever was still to play, for a new game.
  abandon() {
    this.generation++;
    this.queue = [];
    this.waits = [];
    this.gains = [];
    this.dealing = null;
    this.sounds.hush();
    this.running = false;
    this.controller.hold = false;
  }

  * handle(e) {
    const c = this.controller;
    if (e.type === 'deal') {
      Object.assign(this, { laid: [], receipt: null, picked: [], hinted: null, suggested: null, hilite: -1, fatedStarter: false });
      this.say(e.dealer === YOU ? 'Your deal, so the crib is yours' : 'The computer deals, so the crib is its');
      if (!this.still) {
        this.dealing = { seat: e.dealer, id: ++this.serial };
        this.sounds.play('deal');
        yield this.wait(DEAL_FOR);
        this.dealing = null;
      }
      yield this.wait(200);
    } else if (e.type === 'discard') {
      this.sounds.play('card');
    } else if (e.type === 'cut') {
      if (!c.fateReady) this.say(e.player === YOU ? 'You cut the deck' : 'The computer cuts the deck');
    } else if (e.type === 'starter') {
      this.fatedStarter = c.fatedStarter;
      this.sounds.play(this.fatedStarter ? 'fate' : 'turn');
      this.say((this.fatedStarter ? 'Fate: the cut falls on the ' : 'Starter: ') + Words.cardName(e.card));
      yield this.wait(this.fatedStarter ? 1300 : 700);
    } else if (e.type === 'play') {
      this.light([]);
      this.lay(e.card, e.player, this.still ? null : this.whereHeld(e.card, e.player));
      this.sounds.play('card');
      this.tell((e.player === YOU ? 'You lay the ' : 'The computer lays the ') + Words.cardName(e.card) + ', count ' + e.count);
      yield this.wait(300);
    } else if (e.type === 'go') {
      this.say(e.player === YOU ? 'You say go' : 'Computer says go');
      this.sounds.play('go');
      yield this.wait(800);
    } else if (e.type === 'reset') {
      yield this.wait(900);
      this.backToZero();
      if (this.phase === 'play') this.tell('The count goes back to zero');
      yield this.wait(200);
    } else if (e.type === 'show') {
      const s = this.game.show;
      Object.assign(this, { hilite: -1, laid: [], receipt: { step: e.step, player: e.player, cards: s.cards.slice(), lines: s.lines, total: e.total } });
      this.sounds.play(e.total >= 12 ? 'good' : 'turn');
      this.tell(this.showTitle + '. ' + (s.lines.length ? s.lines.map((l) => Words.countLine(lineName(l), l)).join('. ') + '. Total ' + e.total : 'Nothing scores'));
      yield this.wait(600);
    } else if (e.type === 'score') {
      if (e.reason === 'play') this.light(e.lines);
      yield* this.peg(e.player, e.points, this.why(e));
    } else if (e.type === 'over') {
      this.sounds.play(e.winner === YOU ? 'won' : 'lost');
      this.tell(this.bannerLines.join(' '));
    }
  }
  why(e) {
    return { hand: 'hand of ' + e.points, crib: 'crib of ' + e.points, go: 'one for the go', 'last card': 'one for last card',
             'his heels': 'two for his heels' }[e.reason] || pegged(e.lines);
  }

  // The panels over the trail just now, for the camera to keep clear of.
  get covers() {
    return [...document.querySelectorAll('.scores, .theirs, .receipt, .tip, .map, .table, .prompt, .actions, .hand .card')].map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, width: b.width, height: b.height };
    });
  }

  // Scoring: the back peg leapfrogs the front one, hole by hole. The camera
  // gets there first, or travels along when the move is too long for that.
  * peg(player, n, reason) {
    if (n <= 0) return;
    const w = this.woods, front = w.fronts[player], back = w.backs[player], target = Math.min(121, front + n);
    const path = [];
    for (let k = front; k <= target; k++) path.push(Trail.holeAt(player, k));
    const looks = w.framesFor(path, Trail.holeAt(player, back), Trail.holeAt(1 - player, w.fronts[1 - player]), this.covers);
    if (looks[0]) yield w.lookAt(looks[0]);
    if (reason) this.say((player === YOU ? 'You: ' : 'Computer: ') + reason);
    const follow = looks[1] ? w.lookAt(looks[1]) : null;
    const step = this.still ? 0 : Math.max(55, Math.min(230, 1500 / (target - back)));
    for (let k = Math.max(back, 0) + 1; k <= target; k++) {
      if (k <= front && k !== target) continue;
      // Over its partner in one long leap.
      const time = k > front && w.backs[player] < front ? step * 1.6 : step;
      w.stepBack(player, k, time);
      if (step && k < target) this.sounds.play('peg');
      if (step) yield this.wait(time);
    }
    this.sounds.play('home');
    yield follow;
    w.setPegs(player, target, front);
    const h = Trail.holeAt(player, target);
    this.gains = this.gains.concat({ id: ++this.serial, x: h.x, y: h.y, n, player, t0: w.now });
    this.shownScores = this.shownScores.map((s, p) => p === player ? target : s);
    yield this.wait(260);
  }

  // ---- The cards laid in the play.
  lay(card, player, from) { this.laid = this.laid.concat({ card, player, from, past: false, lit: false }); }
  light(lines) { this.laid = this.laid.map((c) => Object.assign({}, c, { lit: !c.past && lines.some((l) => l.cards.some((x) => same(x, c.card))) })); }
  backToZero() { this.laid = this.laid.map((c) => Object.assign({}, c, { past: true, lit: false })); }
  // Where a card is about to leave from, on the page.
  whereHeld(card, player) {
    const el = document.querySelector(player === YOU ? `[data-held="${card.suit}${card.rank}"]` : '.theirs .card:last-child');
    if (!el) return null;
    // Its middle and its width, whatever way it leans.
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: el.offsetWidth };
  }

  // ---- Moves.
  can(card) {
    return this.choosing || (this.yourTurn && this.controller.playable().some((l) => same(l, card)));
  }
  tap(card) {
    if (this.running || !this.game || !this.can(card)) return;
    if (this.phase === 'discard') {
      const at = this.picked.findIndex((p) => same(p, card));
      const picked = at >= 0 ? this.picked.filter((p, i) => i !== at) : this.picked.slice(-1).concat(card);
      this.sounds.play('pick');
      this.set({ picked });
    } else {
      this.suggested = null;
      this.controller.play(card);
    }
  }
  get canHint() {
    return this.settings.advice && this.settled
      && (this.phase === 'discard' ? this.choosing && !this.hinted : this.yourTurn && !this.suggested && this.controller.playable().length > 1);
  }
  // Lifts the two cards best laid in the crib, or the one best played; the
  // choice stays theirs.
  takeHint() {
    if (!this.canHint) return;
    this.sounds.play('pick');
    if (this.phase === 'play') return this.set({ suggested: this.controller.suggest() });
    const hinted = this.controller.hint();
    if (hinted) this.set({ hinted, picked: hinted.toss.slice() });
  }
  get hintHeld() {
    return !!this.hinted && this.picked.length === 2 && this.picked.every((c) => this.hinted.toss.some((t) => same(t, c)));
  }
  get suggestion() {
    const s = this.suggested, name = cardText(s.card);
    if (s.reason === 'scores') return name + ' makes ' + pegged(s.lines);
    if (s.reason === 'safe') return name + ': nothing makes fifteen on it';
    if (s.reason === 'answer') return name + ': if the computer pairs it, you have another';
    return name + ' does best over the rest of the play';
  }
  act() {
    if (!this.canAct) return;
    const c = this.controller;
    if (this.awaitingFate) c.callFate();
    else if (this.phase === 'discard') { const p = this.picked; this.picked = []; c.discard(p); }
    else if (this.phase === 'play') c.sayGo();
    else if (this.phase === 'show') { this.receipt = null; c.nextShow(); }
    else if (this.phase === 'over') {
      if (c.matchOver || c.match.bestOf === 1) this.startMatch(c.match.bestOf);
      else { this.resetBoard(); c.nextGame(); }
    }
  }
  justCut() { if (!this.running) this.controller.justCut(); }
  resetBoard() {
    this.abandon();
    // A new game's moments are not the last one's.
    for (const id in this.settings.lessons) this.settings.lessons[id] = 'before';
    this.tip = null;
    Object.assign(this, { shownScores: [0, 0], receipt: null, laid: [], picked: [], hinted: null, suggested: null, hilite: -1 });
    this.woods.setPegs(0, 0, 0);
    this.woods.setPegs(1, 0, 0);
    this.woods.rest(Trail.holeAt(0, this.woods.tall ? 2 : 4));
  }
  startMatch(length) {
    this.welcoming = false;
    this.resetBoard();
    this.controller.newMatch(length);
  }
  newGame(length, level) {
    this.choose({ length, level });
    this.controller.level = level;
    this.menuOpen = false;
    this.startMatch(length);
  }
  setFate(on) { this.choose({ fateOn: on }); this.controller.setFateOn(on); this.keep(); }

  // Lays the table as it was left. False when there is nothing to go back to.
  resume() {
    const text = read('game', '');
    if (!text || !this.controller.resume(text)) return false;
    const g = this.game, w = this.woods;
    for (const player of [0, 1]) w.setPegs(player, g.scores[player], g.backPegs[player]);
    w.rest(Trail.holeAt(0, Math.max(w.tall ? 2 : 4, g.scores[0])));
    this.shownScores = g.scores.slice();
    this.fatedStarter = this.controller.fatedStarter;
    if (g.phase === 'play') {
      for (const pile of g.pastPiles) for (const c of pile) this.lay(c, Save.laidBy(g, c), null);
      this.backToZero();
      for (const c of g.pile) this.lay(c, Save.laidBy(g, c), null);
    }
    if (g.phase === 'show') this.receipt = { step: g.show.step, player: g.show.player, cards: g.show.cards.slice(), lines: g.show.lines, total: g.show.total };
    const you = g.scores[0], them = g.scores[1];
    if (g.phase !== 'over')
      this.say('Welcome back. ' + (you === them ? "It's level at " + you : you > them ? 'You lead ' + you + ' to ' + them : 'The computer leads ' + them + ' to ' + you), 5000);
    return true;
  }

  // ---- The guide: a word about each moment the first time it comes up.
  guideNow() {
    const s = this.settings;
    if (!s.guide) { this.tip = null; return; }
    if (!this.settled || !this.game) return;
    const before = this.tip, met = JSON.stringify(s.lessons);
    this.tip = Guide.lesson(this.game, YOU, s.lessons);
    if (this.tip && (!before || before.id !== this.tip.id)) this.tell(this.tip.title + '. ' + this.tip.text);
    if (!this.tip && Guide.allMet(s.lessons)) s.guide = false;
    if (met !== JSON.stringify(s.lessons) || !s.guide) write('table', s);
  }
  setGuide(on) { this.choose({ guide: on, lessons: {} }); }
  welcome(isNew) {
    this.welcoming = false;
    this.choose({ welcomed: true });
    this.setGuide(isNew);
    if (!this.game) this.startMatch(this.settings.length);
  }

  // ---- Said aloud by a screen reader, and shown at the top of the stage.
  tell(text) { this.spoken = Words.spoken(text); for (const f of this.listeners) f(); }
  say(text, ms) {
    clearTimeout(this.eventTimer);
    this.event = this.lastEvent = text;
    this.tell(text);
    this.eventTimer = setTimeout(() => { this.event = ''; for (const f of this.listeners) f(); }, ms || 1900);
  }
  askAloud() {
    const now = this.settled && !this.welcoming && !this.menuOpen && !this.rulesOpen
      && (this.choosing || this.awaitingFate || this.yourTurn) ? this.prompt : '';
    const before = this.asked;
    this.asked = now;
    if (now && now !== before) this.spoken = (this.spoken && this.spoken !== before ? this.spoken + '. ' : '') + Words.spoken(now);
  }

  // ---- Words for the moment.
  get showTitle() {
    const r = this.receipt;
    return !r ? '' : r.step === 'crib' ? (r.player === YOU ? 'Your crib' : "The computer's crib") : r.player === YOU ? 'Your hand' : "The computer's hand";
  }
  get prompt() {
    const g = this.game, mine = g && g.dealer === YOU, h = this.hinted;
    if (!g) return '';
    if (this.dealing) return '';
    switch (this.phase) {
      case 'discard':
        return !this.choosing ? 'The computer is choosing' : this.hintHeld ? 'Averages ' + h.hand.toFixed(1) + ' in hand, and ' + (mine ? 'your crib ' : "gives the computer's crib ") + h.crib.toFixed(1)
          : 'Choose two cards for ' + (mine ? 'your crib' : "the computer's crib");
      case 'cut': return this.awaitingFate ? 'Fate is full. Call on it for the best cut for your hand.' : 'Cutting for the starter';
      case 'play': return !this.yourTurn ? 'The computer is thinking' : this.controller.youMustSayGo ? 'Nothing fits under 31. Say go.'
        : this.suggested ? this.suggestion : g.goSaid[1] ? 'The computer said go. Lay another card.' : 'Your turn. Lay a card.';
      case 'show': return this.receipt ? this.showTitle + ' counts ' + this.receipt.total : 'Counting';
      case 'over': return this.running ? 'Pegging out' : g.winner === YOU ? 'You pegged out' : 'The computer pegged out';
    }
    return '';
  }
  get actText() {
    const g = this.game, c = this.controller;
    if (!g || this.dealing) return '';
    switch (this.phase) {
      case 'discard': return this.choosing ? 'Lay two in the crib' : '';
      case 'cut': return this.awaitingFate ? 'Call on Fate' : '';
      case 'play': return this.yourTurn && c.youMustSayGo ? 'Go' : '';
      case 'show': return !this.receipt ? '' : this.receipt.step === 'crib' ? 'Deal the next hand' : g.showStep === 0 ? "Count the dealer's hand" : 'Turn the crib';
      case 'over': return this.running ? '' : c.match.bestOf === 1 ? 'Play again' : c.matchOver ? 'New match' : 'Next game';
    }
    return '';
  }
  get canAct() { return this.actText !== '' && !this.running && (this.phase !== 'discard' || this.picked.length === 2); }
  get note() {
    if (this.phase !== 'discard' || this.picked.length !== 2 || this.hintHeld) return '';
    return 'The four you keep: ' + this.controller.keptWorth(this.game.hands[YOU], this.picked) + ' in hand';
  }
  // How the two laid in the crib compare with the best two: words, and cards.
  get lookBack() {
    const r = this.receipt, t = this.settings.advice && r && r.player === YOU && r.step !== 'crib' ? this.controller.tally.lastThrow : null;
    if (!t) return null;
    const laid = ['You laid ', t.toss, ' in the crib'];
    if (t.hinted && t.good) return laid.concat(', as the hint said.');
    if (t.cost < 0.005) return laid.concat(', the best choice.');
    if (t.good) return laid.concat(', as good as any.');
    const cost = t.cost.toFixed(1);
    return laid.concat('. ', [t.better], ' would average ' + cost + (cost === '1.0' ? ' point' : ' points') + ' more.');
  }
  get bannerLines() {
    const g = this.game;
    if (!g || this.phase !== 'over') return [];
    const m = this.controller.match, w = m.wins, other = g.scores[1 - g.winner], won = g.winner === YOU;
    const done = m.bestOf > 1 && this.controller.matchOver;
    const lines = [done ? (w[0] > w[1] ? 'Match won' : 'Match lost') : (won ? 'You won, 121 to ' : 'The computer won, 121 to ') + other];
    if (done) lines.push((won ? 'You' : 'The computer') + ' won the last game, 121 to ' + other + '.');
    lines.push(g.skunk === 2 ? 'A double skunk: under 61.' + (m.bestOf > 1 ? ' That counts as three games.' : '')
      : g.skunk === 1 ? 'A skunk: under 91.' + (m.bestOf > 1 ? ' That counts as two games.' : '') : 'Pegged out on the trail.');
    if (m.bestOf > 1) {
      const lead = Math.max(...w), trail = Math.min(...w), ahead = w[0] > w[1];
      lines.push(done ? (ahead ? 'You win the match, ' : 'The computer wins the match, ') + lead + ' to ' + trail + '.'
        : w[0] === w[1] ? 'The match is level at ' + w[0] + ' each.'
        : (ahead ? 'You lead the match ' : 'The computer leads the match ') + lead + ' to ' + trail + '. First to ' + Match.needed(m) + '.');
    }
    return lines;
  }
}
