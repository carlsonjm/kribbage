// The sounds of the table, and the woods round it. Browsers let a page make a
// sound only after the first tap or key, and nothing is fetched before then.
const TAKES = { card: ['card1', 'card2', 'card3'], peg: ['peg1', 'peg3', 'peg2', 'peg4'], bird: ['bird1', 'bird3', 'bird2'] };
const TABLE = ['deal', 'pick', 'turn', 'home', 'go', 'good', 'won', 'lost', 'fate', ...TAKES.card, ...TAKES.peg];

export class Sounds {
  constructor() {
    this.choice = 'table';             // off, table, woods
    this.place = 'forest';
    this.clips = {};
    this.at = {};
    for (const type of ['pointerup', 'keydown']) addEventListener(type, () => this.start(), { capture: true });
    document.addEventListener('visibilitychange', () => this.settle());
  }
  start() {
    if (this.choice === 'off') return;
    if (!this.audio) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      this.audio = new Audio();
      for (const name of TABLE) this.clip(name);
      this.settle();
    }
    if (this.audio.state === 'suspended' && !document.hidden) this.audio.resume().catch(() => {});
  }
  clip(name) {
    return this.clips[name] ||= fetch('sounds/' + name + '.mp3').then((r) => r.arrayBuffer())
      .then((data) => new Promise((ok, no) => this.audio.decodeAudioData(data, ok, no))).catch(() => null);
  }
  async play(name) {
    if (this.choice === 'off' || !this.audio || document.hidden) return;
    const takes = TAKES[name], asked = performance.now();
    if (takes) { const i = this.at[name] = ((this.at[name] ?? -1) + 1) % takes.length; name = takes[i]; }
    const data = await this.clip(name);
    // Still on its way when it was wanted: better silent than late.
    if (!data || performance.now() - asked > 250) return;
    const source = this.audio.createBufferSource();
    source.buffer = data;
    source.connect(this.audio.destination);
    source.start();
    if (name === 'deal') this.deal = source;
  }
  // A deal cut short by a new game.
  hush() { if (this.deal) { try { this.deal.stop(); } catch { /* over already */ } this.deal = null; } }

  set(choice, place) {
    this.choice = choice;
    this.place = place;
    this.settle();
  }
  // The woods, only while the page is in use. Snow muffles the wind and keeps
  // the birds away.
  async settle() {
    if (!this.audio) return;
    if (document.hidden) { this.audio.suspend().catch(() => {}); return; }
    this.audio.resume().catch(() => {});
    const outdoors = this.choice === 'woods';
    if (outdoors && !this.wind) {
      this.wind = this.audio.createGain();
      this.wind.gain.value = 0;
      this.wind.connect(this.audio.destination);
      const data = await this.clip('wind');
      if (data) {
        const source = this.audio.createBufferSource();
        source.buffer = data;
        source.loop = true;
        source.connect(this.wind);
        source.start();
      }
    }
    if (this.wind) this.wind.gain.setTargetAtTime(this.choice !== 'woods' ? 0 : { winter: 0.6, autumn: 1, forest: 0.7 }[this.place], this.audio.currentTime, 0.5);
    clearTimeout(this.song);
    if (this.choice === 'woods' && this.place !== 'winter') this.sing(9000);
  }
  sing(after) {
    this.song = setTimeout(() => {
      this.play('bird');
      this.sing(8000 + Math.random() * (this.place === 'autumn' ? 40000 : 20000));
    }, after);
  }
}
