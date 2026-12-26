import { h, Fragment, render } from 'preact';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import * as Trail from '../../board/trail.mjs';
import * as Pegs from '../../board/pegs.mjs';
import * as Cards from '../../engine/cards.mjs';
import * as Fate from '../../engine/fate.mjs';
import * as Guide from '../../engine/guide.mjs';
import * as Match from '../../engine/match.mjs';
import * as Record from '../../engine/record.mjs';
import * as Words from '../../engine/words.mjs';
import { Woods, NoWoods } from './woods.mjs';
import { Table, cardText, lineName, same } from './table.mjs';
import { Sounds } from './sounds.mjs';

const SIDES = [[1, 'Computer'], [0, 'You']];
const LEVELS = [['easy', 'Easy'], ['steady', 'Steady'], ['sharp', 'Sharp']];
const sorted = (hand) => hand.slice().sort((a, b) => a.rank - b.rank || (a.suit < b.suit ? -1 : 1));
const cls = (...names) => names.filter(Boolean).join(' ');

// ---- Small pieces.
// A playing card, face down without `card`. The pictures are in cards/.
function Card({ card, place, class: more, as: Tag = 'span', innerRef, ...rest }) {
  const red = card && (card.suit === 'h' || card.suit === 'd');
  return (
    <Tag ref={innerRef} class={cls('card', red && 'red', more)} {...rest}>
      <img src={'cards/' + (card ? card.suit + card.rank : 'back-' + place) + '.svg'} alt="" draggable={false} />
      {card && <b>{Cards.RANK_LABELS[card.rank]}</b>}
      {card && <img class="pip" src={'cards/pip-' + card.suit + '.svg'} alt="" draggable={false} />}
    </Tag>
  );
}
// Cards as words in a line of text, red suits in red.
const InWords = ({ cards }) => cards.map((c, i) => <Fragment>{i ? ' ' : ''}<i class={c.suit === 'h' || c.suit === 'd' ? 'red' : ''}>{cardText(c)}</i></Fragment>);
const Pill = ({ primary, glowing, big, children, ...rest }) =>
  <button type="button" class={cls('pill', primary && 'primary', glowing && 'glowing', big && 'big')} {...rest}>{children}</button>;

// ---- The top of the page.
function Header({ t }) {
  const m = t.controller.match, level = t.controller.level;
  return (
    <header>
      <h1>Kribbage</h1>
      {!t.welcoming && <p>{m.bestOf === 1 ? 'Single game' : 'Best of ' + m.bestOf} against {level === 'easy' ? 'an easy' : 'a ' + level} opponent</p>}
      <Pill aria-expanded={t.menuOpen} onClick={() => t.set({ menuOpen: !t.menuOpen, rulesOpen: false })}>Menu</Pill>
    </header>
  );
}
function Scores({ t }) {
  const c = t.controller, level = Math.round(c.fate.level), full = Fate.isFull(c.fate);
  return (
    <section class="glass scores" aria-label="Scores">
      {SIDES.map(([side, name]) => (
        <p class={side ? 'them' : 'you'}><i /><span>{name}</span><b>{t.shownScores[side]}</b></p>
      ))}
      {c.match.bestOf > 1 && (
        <div class="match">
          <small>Best of {c.match.bestOf}</small>
          {SIDES.map(([side, name]) => (
            <p class={side ? 'them' : 'you'} aria-label={name + ' has won ' + c.match.wins[side] + ' of ' + Match.needed(c.match)}>
              <span>{name}</span>{Array.from({ length: Match.needed(c.match) }, (_, i) => <i class={i < c.match.wins[side] ? 'won' : ''} />)}
            </p>
          ))}
        </div>
      )}
      {c.fate.on && (
        <div class={cls('fate', full && 'full')} aria-label={'Fate, ' + (full ? 'ready' : level + '%')}>
          <span>Fate</span><span class="bar"><i style={{ width: Math.min(100, level) + '%' }} /></span><small>{full ? 'Ready' : level + '%'}</small>
        </div>
      )}
    </section>
  );
}

// ---- The middle: starter, crib, the cards laid, and the count.
function Laid({ t, c, last, lastPast }) {
  const ref = useRef();
  // Flies in from the hand it was held in.
  useLayoutEffect(() => {
    if (!c.from || !ref.current.animate) return;
    const box = ref.current.getBoundingClientRect();
    const dx = c.from.x - (box.x + box.width / 2), dy = c.from.y - (box.y + box.height / 2), k = c.from.width / ref.current.offsetWidth;
    ref.current.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})`, zIndex: 5 }, { transform: 'none', zIndex: 5 }],
                        { duration: 280, easing: 'cubic-bezier(.33,1,.68,1)' });
  }, []);
  return (
    <span class={cls('spot', c.player ? 'high' : 'low', c.past && !last && !lastPast && 'close', lastPast && 'parted', last && 'last')}>
      <Card innerRef={ref} card={c.card} class={cls(c.past && 'shaded', c.lit && 'raised', c.player === 1 && 'theirs-ring')} role="img"
            aria-label={(c.player ? 'The computer laid the ' : 'You laid the ') + Words.cardName(c.card) + (c.past ? ', in an earlier count' : '')} />
    </span>
  );
}
function Middle({ t, place }) {
  const g = t.game, r = t.receipt, crib = g ? g.crib.length : 0;
  const past = t.laid.reduce((n, c) => n + (c.past ? 1 : 0), 0);
  return (
    <section class="glass table" aria-label="The table">
      <div class="slot">
        <Card card={g && g.starter} place={place} class={cls(g && g.starter && t.fatedStarter && 'fated', g && t.counted(g.starter) && 'raised')} role="img"
              aria-label={g && g.starter ? 'Starter, ' + Words.cardName(g.starter) : 'No starter yet'} />
        <small>Starter</small>
      </div>
      {!(r && r.step === 'crib') && (
        <div class="slot crib" role="img" aria-label={(g && g.dealer === 0 ? 'Your crib, ' : "The computer's crib, ") + crib + ' cards'}>
          <span class="stack">{Array.from({ length: Math.max(1, crib) }, () => <Card place={place} class={crib ? '' : 'faint'} />)}</span>
          <small>{g && g.dealer === 0 ? 'Your crib' : 'Its crib'}</small>
        </div>
      )}
      <hr />
      {r ? <div class="counted">{r.cards.map((c) => <Card key={c.suit + c.rank} card={c} class={t.counted(c) ? 'raised up' : ''} role="img" aria-label={Words.cardName(c)} />)}</div>
        : t.laid.length ? <div class="pile">{t.laid.map((c, i) => <Laid key={c.card.suit + c.card.rank} t={t} c={c} last={i === t.laid.length - 1} lastPast={i === past - 1} />)}</div>
        : <p class="pile empty">{t.phase !== 'play' ? 'The play starts here' : t.yourTurn ? 'Lay a card' : 'The computer lays first'}</p>}
      <div class="count"><b>{r ? r.total : t.laidCount}</b><small>{r ? 'points' : 'of 31'}</small></div>
    </section>
  );
}

// ---- Your hand, held as a fan.
function Hand({ t }) {
  const g = t.game, shown = g && !t.dealing && (t.phase === 'discard' || t.phase === 'play');
  const cards = shown ? sorted(g.hands[0]) : [];
  return (
    <div class="hand" role="group" aria-label="Your hand">
      {cards.map((c, i) => {
        const off = i - (cards.length - 1) / 2, can = t.can(c), chosen = t.picked.some((p) => same(p, c)) || (!!t.suggested && same(t.suggested.card, c));
        return (
          <Card key={c.suit + c.rank} as="button" type="button" card={c} data-held={c.suit + c.rank}
                class={cls(chosen && 'chosen', t.phase === 'play' && (!can || (t.running && !t.yourTurn)) && 'dim')}
                style={{ '--off': off, '--drop': off * off }} aria-pressed={chosen} aria-disabled={t.running || !can}
                aria-label={Words.cardName(c) + (t.phase === 'play' && t.yourTurn && !can ? ', too high to lay' : '')}
                onClick={() => t.tap(c)} />
        );
      })}
    </div>
  );
}

// ---- What to do now, and the button for it.
function Prompt({ t }) {
  if (!t.prompt) return null;
  return (
    <div class="glass prompt"><span>{t.prompt}</span>{t.canHint && <Pill onClick={() => t.takeHint()}>Hint</Pill>}</div>
  );
}
function Actions({ t }) {
  return (
    <div class="actions">
      {t.note && <small>{t.note}</small>}
      {t.awaitingFate && <Pill big onClick={() => t.justCut()}>Just cut</Pill>}
      {t.actText && <Pill big primary={!t.awaitingFate} glowing={t.awaitingFate} disabled={!t.canAct} onClick={() => t.act()}>{t.actText}</Pill>}
    </div>
  );
}

// ---- The count of a hand, line by line.
function Receipt({ t }) {
  const r = t.receipt;
  let sum = 0;
  return (
    <section class="glass receipt">
      <h2>{t.showTitle}</h2>
      {r.lines.map((l, i) => (
        <button type="button" class={i === t.hilite ? 'on' : ''} onClick={() => t.set({ hilite: t.hilite === i && !t.hovering ? -1 : i })}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') { t.hovering = true; t.set({ hilite: i }); } }}
                onPointerLeave={() => { t.hovering = false; }} onFocus={(e) => { if (e.target.matches(':focus-visible')) t.set({ hilite: i }); }}
                aria-label={Words.countLine(lineName(l), l) + ', ' + (sum + l.points) + ' so far'}>
          <span>{lineName(l)}</span><span class="which"><InWords cards={l.cards} /></span><span>+{l.points}</span><b>{sum += l.points}</b>
        </button>
      ))}
      {!r.lines.length && <p>Nothing scores. Nineteen, as they say.</p>}
      <div class="total"><span>Total</span><b>{r.total}</b></div>
      {t.lookBack && <p>{t.lookBack.map((x) => typeof x === 'string' ? x : <InWords cards={Array.isArray(x[0]) ? x[0] : x} />)}</p>}
    </section>
  );
}
function Banner({ t }) {
  const tally = t.controller.tally, level = t.controller.level, line = t.controller.record.levels[level], [first, ...rest] = t.bannerLines;
  const mean = (p) => { const a = Record.averageHand(tally, p); return a === null ? '–' : a.toFixed(1); };
  return (
    <section class="glass banner">
      <h2>{first}</h2>
      {rest.map((l) => <p>{l}</p>)}
      <table>
        <tr><th /><th>You</th><th>Computer</th></tr>
        {[['The play', ...tally.play], ['Hands', ...tally.hands], ['Cribs', ...tally.cribs], ['Average hand', mean(0), mean(1)]]
          .map((row) => <tr><th>{row[0]}</th><td>{row[1]}</td><td>{row[2]}</td></tr>)}
      </table>
      <p>Against {LEVELS.find((l) => l[0] === level)[1]}: {line.won} won, {line.lost} lost</p>
    </section>
  );
}

// ---- A short riffle, then six cards each, one at a time.
function Dealer({ t, place }) {
  const w = innerWidth, high = innerHeight, tall = w < 760;
  return (
    <div class="dealer" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => <Card place={place} class="riffle" style={{ '--side': i % 2 ? 1 : -1, '--i': i }} />)}
      {Array.from({ length: 12 }, (_, i) => {
        const you = (i % 2 === 0) === (t.dealing.seat === 1), n = Math.floor(i / 2) - 2.5;
        const x = you ? 0 : w / 2 - (tall ? 60 : 130), y = you ? high * 0.58 - 70 : -high * 0.42 + (tall ? 110 : 90);
        return <Card place={place} class="dealt" style={{ '--i': i, '--x': x + n * (you ? 30 : 14) + 'px', '--y': y + 'px', '--turn': n * 4 + 'deg', '--k': you ? 1 : 0.6 }} />;
      })}
    </div>
  );
}

// ---- "+n" over the peg that just moved.
function Gains({ t }) {
  const refs = useRef({});
  useEffect(() => {
    const move = (now) => {
      for (const g of t.gains) {
        const el = refs.current[g.id], k = Math.min(1, (now - g.t0) / 1300);
        const p = el && t.woods.project(g.x, g.y, 95 + k * 50), top = el && el.parentElement.offsetTop;
        if (!p) continue;
        el.style.transform = `translate(${p.x}px, ${p.y - top}px) translate(-50%, 0)`;
        el.style.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      }
    };
    t.woods.frames.add(move);
    return () => t.woods.frames.delete(move);
  }, []);
  return t.gains.map((g) => <b key={g.id} ref={(el) => { refs.current[g.id] = el; }} class={cls('glass gain', g.player ? 'them' : 'you')} aria-hidden="true">+{g.n}</b>);
}

// ---- The map in the corner: the whole trail, the skunk lines, both front
// pegs, and a viewfinder round what the camera frames.
const BOX = { x: 400, y: 400, w: 1800, h: 2000 };
const PATH = 'M' + Trail.samples.filter((_, i) => i % 6 === 0).map((p) => Math.round(p[0]) + ' ' + Math.round(p[1])).join('L');
const tick = (hole) => { const p = Trail.along(Trail.skunkS(hole)); return `M${p.x - p.nx * 70} ${p.y - p.ny * 70}L${p.x + p.nx * 70} ${p.y + p.ny * 70}`; };
function Map({ t }) {
  const finder = useRef(), dots = useRef([]), svg = useRef();
  useEffect(() => {
    let was = '';
    const move = () => {
      const w = t.woods, key = [w.camX, w.camY, w.lift, w.fronts].join();
      if (key === was) return;
      was = key;
      const s = 1 + w.lift * 1.7, dx = 300 * s, dy = 190 * s, l = 70, x0 = w.camX - dx, x1 = w.camX + dx, y0 = w.middle - dy, y1 = w.middle + dy;
      finder.current.setAttribute('d', `M${x0} ${y0 + l}V${y0}H${x0 + l}M${x1 - l} ${y0}H${x1}V${y0 + l}M${x1} ${y1 - l}V${y1}H${x1 - l}M${x0 + l} ${y1}H${x0}V${y1 - l}`);
      for (const side of [0, 1]) { const at = Trail.holeAt(side, w.fronts[side]); dots.current[side].setAttribute('cx', at.x); dots.current[side].setAttribute('cy', at.y); }
    };
    move();
    t.woods.frames.add(move);
    return () => t.woods.frames.delete(move);
  }, []);
  const look = (side) => t.woods.lookAt(Trail.holeAt(side, t.woods.fronts[side]));
  const tap = (e) => {
    const b = svg.current.getBoundingClientRect(), x = (e.clientX - b.x) / b.width * BOX.w + BOX.x, y = (e.clientY - b.y) / b.height * BOX.h + BOX.y;
    for (const side of [0, 1]) { const at = Trail.holeAt(side, t.woods.fronts[side]); if (Math.hypot(at.x - x, at.y - y) < 160) return look(side); }
    const near = Trail.nearestOnTrail(x, y);
    if (near.distance < 260) t.woods.lookAt(near);
  };
  return (
    <section class="glass map">
      <svg ref={svg} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} onClick={tap} role="group" aria-label="Map of the trail. Choose a peg to look at it.">
        <path d={PATH} class="way" />
        {[60, 90].map((k) => <Fragment><path d={tick(k)} class="skunk" stroke-width={k === 60 ? 44 : 36} /><path d={tick(k)} class="skunk white" /></Fragment>)}
        <path ref={finder} class="finder" />
        {SIDES.map(([side, name]) => (
          <circle ref={(el) => { dots.current[side] = el; }} r="60" class={side ? 'them' : 'you'} tabindex="0" role="button"
                  aria-label={side ? "Look at the computer's peg" : 'Look at your peg'}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); look(side); } }} />
        ))}
      </svg>
    </section>
  );
}

// ---- The menu.
const Options = ({ name, list, value, onPick }) => (
  <div class="options" role="radiogroup" aria-label={name}>
    {list.map(([id, label]) => <button type="button" role="radio" aria-checked={value === id} class={cls('pill', value === id && 'on')} onClick={() => onPick(id)}>{label}</button>)}
  </div>
);
const Switch = ({ title, about, on, fate, onToggle }) => (
  <label class={cls('switch', fate && 'fated')}><span><b>{title}</b><small>{about}</small></span><input type="checkbox" role="switch" checked={on} onChange={() => onToggle(!on)} /></label>
);
function Menu({ t }) {
  const s = t.settings, g = t.game, record = t.controller.record, [length, setLength] = useState(s.length), [level, setLevel] = useState(s.level), ref = useRef();
  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);
  const ending = g && t.phase !== 'over' && !(g.handNumber === 1 && t.phase === 'discard');
  return (
    <section class="menu" ref={ref} tabindex="-1" role="dialog" aria-label="Menu">
      <h2>New game</h2>
      <Options name="Length" list={[[1, 'Single'], [3, 'Best of 3'], [5, 'Best of 5'], [7, 'Best of 7']]} value={length} onPick={setLength} />
      <Options name="Opponent" list={LEVELS} value={level} onPick={setLevel} />
      <Pill primary onClick={() => t.newGame(length, level)}>Start</Pill>
      {ending && <small class="ending">Ends the {t.controller.match.bestOf > 1 ? 'match' : 'game'} you're in, at {t.shownScores[0]} to {t.shownScores[1]}.</small>}
      <hr />
      <h2>Trail</h2>
      <Options name="Trail" list={[['forest', 'Forest'], ['autumn', 'Autumn'], ['winter', 'Winter']]} value={s.place} onPick={(place) => t.choose({ place })} />
      <h2>Pegs</h2>
      <div class="pegs" role="radiogroup" aria-label="Pegs">
        {Pegs.PEG_STYLES.map((id) => (
          <button type="button" role="radio" aria-checked={s.pegStyle === id} class={s.pegStyle === id ? 'on' : ''} onClick={() => t.choose({ pegStyle: id })}>
            <img src={'pegs/' + id + '.png'} alt="" width="288" height="224" />{Pegs.PEG_NAMES[id]}
          </button>
        ))}
      </div>
      <h2>Sound</h2>
      <Options name="Sound" list={[['off', 'Off'], ['table', 'Cards and pegs'], ['woods', 'Cards, pegs and woods']]} value={s.sound} onPick={(sound) => t.choose({ sound })} />
      <hr />
      <Switch fate title="Fate meter" about="Fills on bad luck, and the fuller it is, the kinder some cuts are. When it's full, call on it for the best card." on={t.controller.fate.on} onToggle={(on) => t.setFate(on)} />
      <Switch title="Advice" about="Hints when you ask, and after the count, how your crib cards compare." on={s.advice} onToggle={(advice) => t.choose({ advice })} />
      <Switch title="Guide" about="For a first game: explains each moment the first time it comes up." on={s.guide} onToggle={(on) => t.setGuide(on)} />
      <Pill onClick={() => t.set({ menuOpen: false, rulesOpen: true })}>How to play</Pill>
      {Record.gamesPlayed(record) > 0 && (
        <div class="record">
          <hr />
          <h2>Your record</h2>
          {LEVELS.map(([id, name]) => { const l = record.levels[id]; return l.won + l.lost > 0 && <p><span>{name}</span><span>{l.won} won, {l.lost} lost{l.streak > 1 ? ', ' + l.streak + ' in a row' : ''}</span></p>; })}
          {record.shown > 0 && <small>Best hand {record.best}, average {(record.shownPoints / Math.max(1, record.shown)).toFixed(1)}</small>}
          {s.advice && record.throws > 0 && <small>Good choices for the crib: {record.goodThrows} of {record.throws}</small>}
        </div>
      )}
      <hr />
      <small>Your game is kept in this browser. Kribbage is also <a href="https://github.com/carlsonjm/kribbage" target="_blank" rel="noopener">an app for KDE Plasma</a>.</small>
    </section>
  );
}

// ---- How to play.
function Rules({ t }) {
  const ref = useRef();
  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);
  return (
    <section class="rules" ref={ref} tabindex="-1" role="dialog" aria-label="How to play">
      <div class="top"><h2>How to play</h2><Pill onClick={() => t.set({ rulesOpen: false })}>Close</Pill></div>
      {Guide.rules().map((r) => (
        <section>
          <h3>{r.title}</h3>
          <p>{r.text}</p>
          {r.hand && <div class="example">{r.hand.map((c) => <Card card={c} role="img" aria-label={Words.cardName(c)} />)}<Card class="starter" card={r.starter} role="img" aria-label={'Starter, ' + Words.cardName(r.starter)} /></div>}
          {(r.points || r.lines) && (
            <table>
              {(r.points || []).map(([label, value]) => <tr><th>{label}</th><td>{value}</td></tr>)}
              {(r.lines || []).map((l) => <tr><th>{lineName(l)}<span class="which"><InWords cards={l.cards} /></span></th><td>{l.points}</td></tr>)}
            </table>
          )}
        </section>
      ))}
      <Pill primary onClick={() => { t.set({ rulesOpen: false }); t.welcome(true); }}>Show me as I play</Pill>
    </section>
  );
}
function Welcome({ t }) {
  return (
    <section class="glass welcome">
      <h2>New to Cribbage?</h2>
      <p>Kribbage can explain each part of the game the first time it comes up, while you play.</p>
      <Pill big primary onClick={() => t.welcome(true)}>Show me as I play</Pill>
      <Pill big onClick={() => t.welcome(false)}>I know the game</Pill>
    </section>
  );
}

// ---- The keyboard: 1 to 6 for the cards in your hand, the arrows to walk
// along them, Enter for the button, H for a hint, M for the menu, F1 for how
// to play.
function keys(t, e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const on = e.target.closest ? e.target : document.body, held = [...document.querySelectorAll('.hand .card')];
  const used = () => e.preventDefault();
  if (e.key === 'F1') { used(); t.set({ menuOpen: false, rulesOpen: true }); }
  else if (e.key === 'Escape') { if (t.welcoming && !t.menuOpen && !t.rulesOpen) t.welcome(false); t.set({ menuOpen: false, rulesOpen: false }); }
  else if (e.key === 'm' || e.key === 'M') t.set({ menuOpen: !t.menuOpen, rulesOpen: false });
  else if (t.menuOpen || t.rulesOpen) return;
  else if (e.key === 'Enter' && !e.repeat) {
    // On a card: carry on if everything is ready, or else choose it.
    if (on.closest('.hand')) { if (t.canAct) { used(); t.act(); } }
    else if (!on.closest('button, a, [role=button]')) { used(); if (t.welcoming) t.welcome(true); else t.act(); }
  }
  else if (t.welcoming) return;
  else if (/^[1-6]$/.test(e.key)) { const c = held[e.key - 1]; if (c) c.click(); }
  else if (e.key === 'h' || e.key === 'H') t.takeHint();
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const step = e.key === 'ArrowRight' ? 1 : -1, can = held.filter((c) => c.getAttribute('aria-disabled') !== 'true');
    if (!can.length) return;
    used();
    const at = can.indexOf(document.activeElement);
    can[at < 0 ? (step > 0 ? 0 : can.length - 1) : (at + step + can.length) % can.length].focus();
  }
}

// ---- The whole page.
function App({ t }) {
  const [, again] = useReducer((n) => n + 1, 0), place = t.settings.place, over = t.phase === 'over' && !t.running;
  // Before the first paint, so nothing said while opening is missed.
  useLayoutEffect(() => {
    t.listeners.add(again);
    const press = (e) => keys(t, e);
    addEventListener('keydown', press);
    return () => { t.listeners.delete(again); removeEventListener('keydown', press); };
  }, []);
  // A finger or the mouse on the trail looks along it; a tap closes the menu.
  const down = (e) => {
    let x = e.clientX, y = e.clientY, moved = 0;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => {
      moved += Math.abs(m.clientX - x) + Math.abs(m.clientY - y);
      if (moved > 6 && !t.menuOpen) t.woods.drag(m.clientX - x, m.clientY - y);
      x = m.clientX; y = m.clientY;
    };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = null;
      if (moved <= 6 && (t.menuOpen || t.rulesOpen)) t.set({ menuOpen: false, rulesOpen: false });
    };
  };
  const theirs = t.game && !t.dealing && (t.phase === 'discard' || t.phase === 'play') ? t.game.hands[1].length : 0;
  return (
    <main class={cls('stage', place, 'phase-' + (t.welcoming ? 'welcome' : t.phase), t.receipt && 'counting', over && 'ended', t.tip && 'guided')}>
      <div class="ground" onPointerDown={down} />
      <Header t={t} />
      {!t.welcoming && <Scores t={t} />}
      <div class={cls('glass event', t.event && 'on')} aria-hidden="true">{t.lastEvent}</div>
      {theirs > 0 && <div class="theirs" role="img" aria-label={'The computer holds ' + theirs + (theirs === 1 ? ' card' : ' cards')}>{Array.from({ length: theirs }, () => <Card place={place} />)}</div>}
      <Gains t={t} />
      {!t.welcoming && <Map t={t} />}
      {!t.welcoming && (
        <div class="dock">
          {t.tip && t.phase !== 'over' && !t.dealing && <section class="glass tip"><h2>{t.tip.title}</h2><p>{t.tip.text}</p></section>}
          {t.receipt && t.phase !== 'over' && <Receipt t={t} />}
          {!over && <Prompt t={t} />}
          {over ? <Banner t={t} /> : <Middle t={t} place={place} />}
          <Actions t={t} />
          <Hand t={t} />
        </div>
      )}
      {t.dealing && <Dealer key={t.dealing.id} t={t} place={place} />}
      {t.welcoming && !t.rulesOpen && <Welcome t={t} />}
      {t.menuOpen && <Menu t={t} />}
      {t.rulesOpen && <Rules t={t} />}
      <div class="aloud" aria-live="polite">{t.spoken}</div>
    </main>
  );
}

function start() {
  const canvas = document.getElementById('woods'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let woods;
  try { woods = new Woods(canvas, { still }); } catch (e) {
    console.warn('No 3D here, so the trail is left out.', e);
    canvas.remove();
    woods = new NoWoods();
  }
  const table = new Table(woods, new Sounds(), still);
  render(<App t={table} />, document.getElementById('app'));
  document.body.classList.add('ready');
  table.open();
  // For the checks in web/check.mjs.
  window.kribbage = table;
}
// Lets the name and the woods' colour be seen before the trail is built.
requestAnimationFrame(() => setTimeout(start, 0));
