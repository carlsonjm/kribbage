import QtQuick
import QtCore
import "scene"
import "table"
import "../board/trail.mjs" as Trail
import "../engine/game.mjs" as Game
import "../engine/score.mjs" as Score
import "../engine/cards.mjs" as Cards
import "../engine/match.mjs" as Match
import "../engine/record.mjs" as Record
import "../engine/save.mjs" as Save
import "../engine/guide.mjs" as Guide
import "../engine/words.mjs" as Words

// The whole game screen: the trail in 3D filling the window, with quiet
// glass panels over it for the scores, Fate, the map, the cards and
// the one button for what to do next.
//
// Everything the rules do arrives as events from GameController. They play
// here one at a time, each with its animation, and the computer waits
// (controller.hold) until the screen has caught up.
Rectangle {
    id: root

    // Less motion when the person asks for it: no flights, no deal.
    property bool reducedMotion: false
    // Picks up the game left on the table last time, and keeps the record.
    // Off for the previews in tools/, which always start afresh.
    property bool remember: true
    readonly property alias controller: controller
    readonly property alias settings: saved

    color: theme.piano

    // Larger text and buttons: everything but the trail is laid out in a
    // smaller space and enlarged, never so far that it stops fitting. The
    // window gives this screen its own size divided by `zoom`.
    readonly property real wanted: saved.size > 0 ? saved.size : systemSize
    readonly property real systemSize: Application.font.pointSize >= 14 ? 1.5 : Application.font.pointSize >= 12 ? 1.25 : 1
    readonly property real zoom: Math.max(1, Math.min(wanted, Window.width / 720, Window.height / 560))
    scale: zoom
    transformOrigin: Item.TopLeft

    Style { id: theme; place: saved.place }
    component TableCard: Card { place: saved.place; detail: root.zoom }
    component Glass: Panel { color: theme.glass; border.color: theme.edge }

    GameController {
        id: controller
        onHappened: (event) => root.enqueue(event)
        onRefused: (reason) => root.say(reason)
    }

    // What a new game will be, and how the trail looks, kept between runs.
    Settings {
        id: saved
        category: "Table"
        property string place: "forest"
        property string pegStyle: "boots"
        property bool fateOn: true
        property bool advice: true
        property string sound: "table"     // off, table, woods
        property int length: 1
        property string level: "steady"
        property real size: 0              // text and buttons; 0 follows the system's text
        property bool welcomed: false      // asked once whether Cribbage is new to them
        property bool guide: false         // explain each moment the first time
        property string lessons: ""        // those already met, as text
    }

    // The game on the table and the games so far, as text (engine/save.mjs,
    // engine/record.mjs). Written after every move.
    Settings {
        id: memory
        category: "Game"
        property string table: ""
        property string record: ""
    }
    Connections {
        target: controller
        enabled: root.remember
        function onRevisionChanged() {
            if (!controller.game) return;
            memory.table = controller.save();
            memory.record = JSON.stringify(controller.record);
        }
    }

    // ---- Sound. Not there when it is off, or Qt Multimedia is missing.
    signal sounded(string name)
    Loader {
        id: speaker
        active: saved.sound !== "off"
        source: "Sounds.qml"
        onLoaded: {
            item.woods = Qt.binding(function () { return saved.sound === "woods"; });
            item.place = Qt.binding(function () { return saved.place; });
        }
    }
    function sound(name) {
        if (!speaker.item) return;
        speaker.item.play(name);
        sounded(name);
    }

    // ---- What the screen shows, which runs behind the rules while events play.
    property var shownScores: [0, 0]
    // Every card laid this hand, in order: { rank, suit, player, past, lit,
    // fromX, fromY, fromWidth }. `past` once the count has gone back to zero,
    // `lit` while it is part of what was just scored, and where on the stage
    // it flew in from (fromWidth 0: it was already there).
    ListModel { id: laid }
    property int laidCount: 0          // what the cards of this count add to
    property int laidPast: 0           // how many are from counts before it
    property var receipt: null         // { step, player, cards, lines, total }
    property int hilite: -1            // a line of the receipt, lifted
    property var picked: []            // the two cards chosen for the crib
    property var hinted: null          // the hint taken this hand, from advice.mjs
    property var suggested: null       // a hint for the play, until a card is laid
    property bool dealing: false
    property bool fatedStarter: false
    property bool running: false
    // The game object stays the same while its contents change, so
    // bindings that read inside it also read `rev` to hear each change.
    readonly property int rev: controller.revision
    readonly property var g: rev >= 0 ? controller.game : null
    readonly property string phase: controller.phase
    // Two still to lay in the crib.
    readonly property bool choosing: phase === "discard" && rev >= 0 && !g.discarded[0]
    readonly property bool awaitingFate: controller.fateReady && !running

    // True when `c` is one of the cards in the lifted line of the count.
    function counted(c) {
        const line = c && receipt && hilite >= 0 ? receipt.lines[hilite] : null;
        return !!line && line.cards.some(function (x) { return same(x, c); });
    }
    function same(a, b) { return !!a && !!b && a.rank === b.rank && a.suit === b.suit; }
    function sorted(hand) {
        return hand.slice().sort(function (a, b) { return a.rank - b.rank || (a.suit < b.suit ? -1 : a.suit > b.suit ? 1 : 0); });
    }
    readonly property var rankLabels: ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]
    readonly property var suitSymbols: ({ s: "♠", h: "♥", d: "♦", c: "♣" })

    // Cards as words in a line of text, red suits in red.
    function inWords(cards) {
        return cards.map(function (c) {
            const red = c.suit === "h" || c.suit === "d";
            return "<font color='" + (red ? "#FF8A7A" : "#A8A8AE") + "'>" + rankLabels[c.rank] + suitSymbols[c.suit] + "</font>";
        }).join(" ");
    }

    // A line of the count, named.
    function lineName(l) {
        return l.kind === "run" ? "Run of " + l.points : l.kind.charAt(0).toUpperCase() + l.kind.slice(1);
    }

    // ---- The guide: a word about each moment the first time it comes up
    // (engine/guide.mjs). It changes only once the screen has settled.
    property bool welcoming: false
    property bool rulesOpen: false
    property var tip: null
    readonly property bool settled: !running && !dealing
    onSettledChanged: { guideNow(); Qt.callLater(ask); }
    onRevChanged: guideNow()
    function lessonsMet() {
        try { return Object.assign({}, JSON.parse(saved.lessons)); } catch (e) { return {}; }
    }
    function guideNow() {
        if (!saved.guide) { tip = null; return; }
        if (!settled || !g) return;
        const met = lessonsMet();
        const before = tip;
        tip = Guide.lesson(g, 0, met);
        if (tip && (!before || before.id !== tip.id)) tell(tip.title + ". " + tip.text);
        saved.lessons = JSON.stringify(met);
        if (!tip && Guide.allMet(met)) saved.guide = false;
    }
    function setGuide(on) {
        saved.lessons = "";
        saved.guide = on;
        guideNow();
    }
    // A new game's moments are not the last one's.
    function closeLessons() {
        const met = lessonsMet();
        for (const id in met) met[id] = "before";
        saved.lessons = JSON.stringify(met);
        tip = null;
    }
    function welcome(isNew) {
        welcoming = false;
        saved.welcomed = true;
        setGuide(isNew);
        if (!g) startMatch(saved.length);
        forceActiveFocus();
    }

    // ---- Time: one clock for every wait, driven by the scene's frames.
    property var waits: []
    function wait(ms) {
        return new Promise(function (resolve) {
            const w = waits.slice();
            w.push({ at: scene.now + (reducedMotion ? Math.min(ms, 200) : ms), resolve: resolve });
            waits = w;
        });
    }
    Connections {
        target: scene
        function onNowChanged() {
            if (!root.waits.length) return;
            const due = [], rest = [];
            for (let i = 0; i < root.waits.length; i++) (root.waits[i].at <= scene.now ? due : rest).push(root.waits[i]);
            if (!due.length) return;
            root.waits = rest;
            for (let i = 0; i < due.length; i++) due[i].resolve();
        }
    }
    function fly(point) {
        return new Promise(function (resolve) { scene.lookAt(point, resolve); });
    }
    // The panels over the trail just now, for the camera to keep clear of.
    function covers() {
        return [scores, theirsRow, mapPanel, promptPanel, table, receiptPanel, guidePanel].filter(function (p) { return p.visible; }).map(function (p) {
            return { x: (stage.x + p.x) * zoom, y: (stage.y + p.y) * zoom, width: p.width * zoom, height: p.height * zoom };
        });
    }

    // ---- Events, one at a time. Each handler is a generator: it yields a
    // promise, and the runner carries on when the promise settles.
    property var queue: []
    property int generation: 0
    function enqueue(event) {
        const q = queue.slice();
        q.push(event);
        queue = q;
        if (!running) runQueue();
    }
    function runQueue() {
        running = true;
        controller.hold = true;
        const mine = generation;
        const next = function () {
            if (mine !== generation) return;
            if (!queue.length) { running = false; controller.hold = false; return; }
            const event = queue[0];
            queue = queue.slice(1);
            const steps = handle(event);
            const step = function (value) {
                if (mine !== generation) return;
                const r = steps.next(value);
                if (r.done) next(); else Promise.resolve(r.value).then(step);
            };
            step();
        };
        next();
    }
    // Drops whatever was still to play, for a new game.
    function abandon() {
        generation++;
        queue = [];
        waits = [];
        if (speaker.item) speaker.item.hush();
        running = false;
        controller.hold = false;
    }

    function why(e) {
        if (e.reason === "hand") return "hand of " + e.points;
        if (e.reason === "crib") return "crib of " + e.points;
        if (e.reason === "go") return "one for the go";
        if (e.reason === "last card") return "one for last card";
        if (e.reason === "his heels") return "two for his heels";
        return pegged(e.lines);
    }

    function* handle(e) {
        if (e.type === "deal") {
            clearLaid(); receipt = null; picked = []; hinted = null; suggested = null; hilite = -1; fatedStarter = false;
            say(e.dealer === 0 ? "Your deal, so the crib is yours" : "The computer deals, so the crib is its");
            if (!reducedMotion) {
                dealing = true;
                dealer.dealerSeat = e.dealer;
                dealer.t0 = scene.now;
                sound("deal");
                yield wait(dealer.duration);
                dealing = false;
            }
            yield wait(200);
        } else if (e.type === "discard") {
            sound("card");
        } else if (e.type === "cut") {
            if (!controller.fateReady) {
                say(e.player === 0 ? "You cut the deck" : "The computer cuts the deck");
            }
        } else if (e.type === "starter") {
            fatedStarter = controller.fatedStarter;
            sound(fatedStarter ? "fate" : "turn");
            say((fatedStarter ? "Fate: the cut falls on the " : "Starter: ") + Words.cardName(e.card));
            yield wait(fatedStarter ? 1300 : 700);
        } else if (e.type === "play") {
            light([]);
            lay(e.card, e.player, whereHeld(e.card, e.player));
            sound("card");
            tell((e.player === 0 ? "You lay the " : "The computer lays the ") + Words.cardName(e.card) + ", count " + e.count);
            yield wait(300);
        } else if (e.type === "go") {
            say(e.player === 0 ? "You say go" : "Computer says go");
            sound("go");
            yield wait(800);
        } else if (e.type === "reset") {
            yield wait(900);
            backToZero();
            if (controller.phase === "play") tell("The count goes back to zero");
            yield wait(200);
        } else if (e.type === "show") {
            const s = controller.game.show;
            hilite = -1;
            clearLaid();
            receipt = { step: e.step, player: e.player, cards: s.cards.slice(), lines: s.lines, total: e.total };
            sound(e.total >= 12 ? "good" : "turn");
            tell(showTitle + ". " + (s.lines.length ? s.lines.map(function (l) { return Words.countLine(lineName(l), l); }).join(". ") + ". Total " + e.total : "Nothing scores"));
            yield wait(600);
        } else if (e.type === "score") {
            if (e.reason === "play") light(e.lines);
            yield* peg(e.player, e.points, why(e));
        } else if (e.type === "over") {
            sound(e.winner === 0 ? "won" : "lost");
            tell(bannerLines.join(" "));
        }
    }

    // Scoring: the back peg leapfrogs the front one, hole by hole. The camera
    // gets there first, or travels along when the move is too long for that.
    function* peg(player, n, reason) {
        if (n <= 0) return;
        const front = scene.fronts[player], back = scene.backs[player];
        const target = Math.min(121, front + n);
        const path = [];
        for (let k = front; k <= target; k++) path.push(Trail.holeAt(player, k));
        const looks = scene.framesFor(path, Trail.holeAt(player, back),
                                      Trail.holeAt(1 - player, scene.fronts[1 - player]), covers());
        if (looks[0]) yield fly(looks[0]);
        if (reason) say((player === 0 ? "You: " : "Computer: ") + reason);
        const follow = looks[1] ? fly(looks[1]) : null;
        const step = reducedMotion ? 0 : Math.max(55, Math.min(230, 1500 / (target - back)));
        for (let k = Math.max(back, 0) + 1; k <= target; k++) {
            if (k <= front && k !== target) continue;
            // Over its partner in one long leap.
            const time = k > front && scene.backs[player] < front ? step * 1.6 : step;
            scene.stepBack(player, k, time);
            if (step && k < target) sound("peg");
            if (step) yield wait(time);
        }
        sound("home");
        yield follow;
        scene.setPegs(player, target, front);
        gains.add(player, target, n);
        const s = shownScores.slice();
        s[player] = target;
        shownScores = s;
        yield wait(260);
    }

    // ---- The cards laid in the play.
    function lay(card, player, from) {
        laid.append({ rank: card.rank, suit: card.suit, player: player, past: false, lit: false,
                      fromX: from ? from.x : 0, fromY: from ? from.y : 0, fromWidth: from ? from.width : 0 });
        laidCount += Cards.value(card);
    }
    function light(lines) {
        for (let i = 0; i < laid.count; i++) {
            const c = laid.get(i);
            laid.setProperty(i, "lit", !c.past && lines.some(function (l) { return l.cards.some(function (x) { return same(x, c); }); }));
        }
    }
    function backToZero() {
        light([]);
        for (let i = 0; i < laid.count; i++) laid.setProperty(i, "past", true);
        laidPast = laid.count;
        laidCount = 0;
    }
    function clearLaid() {
        laid.clear();
        laidPast = 0;
        laidCount = 0;
    }
    // Where a card is about to leave from, on the stage.
    function whereHeld(card, player) {
        if (reducedMotion) return null;
        if (player === 1) {
            const last = theirs.itemAt(theirs.count - 1);
            if (!last) return null;
            const p = last.mapToItem(stage, 0, 0);
            return { x: p.x, y: p.y, width: last.width };
        }
        for (let i = 0; i < held.count; i++) {
            const c = held.itemAt(i);
            if (!same(c.modelData, card)) continue;
            const p = c.mapToItem(stage, 0, 0);
            return { x: p.x, y: p.y, width: c.width };
        }
        return null;
    }

    // ---- Moves.
    function choose(c) {
        if (running || !g) return;
        if (choosing) {
            const p = picked.slice();
            const i = p.findIndex(function (s) { return same(s, c); });
            if (i >= 0) p.splice(i, 1);
            else if (p.length < 2) p.push(c);
            else { p.shift(); p.push(c); }
            picked = p;
            sound("pick");
        } else if (phase === "play" && controller.yourTurn) {
            suggested = null;
            controller.play(c);
        }
    }
    // Lifts the two cards best laid in the crib, or the one best played;
    // the choice stays theirs.
    function takeHint() {
        if (!canHint) return;
        if (phase === "play") { suggested = controller.suggest(); sound("pick"); return; }
        hinted = controller.hint();
        if (hinted) { picked = hinted.toss.slice(); sound("pick"); }
    }
    readonly property bool hintHeld: !!hinted && picked.length === 2
        && picked.every(function (c) { return hinted.toss.some(function (t) { return same(t, c); }); })
    readonly property bool canHint: saved.advice && !running && !dealing
        && (phase === "discard" ? choosing && !hinted : controller.yourTurn && !suggested && controller.playable(0).length > 1)
    readonly property string suggestion: {
        if (!suggested) return "";
        const name = rankLabels[suggested.card.rank] + suitSymbols[suggested.card.suit];
        if (suggested.reason === "scores") return name + " makes " + pegged(suggested.lines);
        if (suggested.reason === "safe") return name + ": nothing makes fifteen on it";
        if (suggested.reason === "answer") return name + ": if the computer pairs it, you have another";
        return name + " does best over the rest of the play";
    }
    function pegged(lines) {
        return lines.map(function (l) { return (l.kind === "run" ? "run of " + l.points : l.kind) + " for " + l.points; }).join(", ");
    }
    function act() {
        if (running || !g) return;
        if (awaitingFate) { controller.callFate(); return; }
        if (phase === "discard") { const p = picked; picked = []; controller.discard(p); }
        else if (phase === "play") controller.sayGo();
        else if (phase === "show") { receipt = null; controller.nextShow(); }
        else if (phase === "over") {
            if (controller.matchOver || controller.match.bestOf === 1) startMatch(controller.match.bestOf);
            else { resetBoard(); controller.nextGame(); }
        }
    }
    function resetBoard() {
        abandon();
        closeLessons();
        shownScores = [0, 0];
        scene.setPegs(0, 0, 0);
        scene.setPegs(1, 0, 0);
        scene.rest(Trail.holeAt(0, 4));
        receipt = null; clearLaid(); picked = []; hinted = null; suggested = null; hilite = -1;
    }
    function startMatch(length) {
        welcoming = false;
        resetBoard();
        controller.newMatch(length);
    }

    // Lays the table as it was left: pegs in their holes, the cards already
    // played, the hand being counted. False when there is nothing to go back to.
    function resume() {
        if (!memory.table || !controller.resume(memory.table)) return false;
        const g = controller.game;
        for (const player of [0, 1]) scene.setPegs(player, g.scores[player], g.backPegs[player]);
        scene.rest(Trail.holeAt(0, Math.max(4, g.scores[0])));
        shownScores = g.scores.slice();
        fatedStarter = controller.fatedStarter;
        clearLaid();
        if (g.phase === "play") {
            for (const pile of g.pastPiles) for (const c of pile) lay(c, Save.laidBy(g, c), null);
            backToZero();
            for (const c of g.pile) lay(c, Save.laidBy(g, c), null);
        }
        if (g.phase === "show")
            receipt = { step: g.show.step, player: g.show.player, cards: g.show.cards.slice(), lines: g.show.lines, total: g.show.total };
        const you = g.scores[0], them = g.scores[1];
        if (g.phase !== "over")
            say("Welcome back. " + (you === them ? "It's level at " + you : you > them ? "You lead " + you + " to " + them : "The computer leads " + them + " to " + you), 5000);
        return true;
    }

    // ---- Said aloud by a screen reader, where there is one: what happens,
    // then what to do about it.
    signal told(string text)
    function tell(text) {
        const words = Words.spoken(text);
        if (typeof root.Accessible.announce === "function") root.Accessible.announce(words, Accessible.Polite);
        told(words);
    }
    property string lastAsked: ""
    function ask() {
        const now = welcoming && !menuOpen && !rulesOpen ? welcomeAsk.text + " " + welcomeAbout.text : settled && !menuOpen && !rulesOpen
            && (choosing || awaitingFate || (phase === "play" && controller.yourTurn)) ? prompt : "";
        if (now && now !== lastAsked) tell(now);
        lastAsked = now;
    }
    onPromptChanged: Qt.callLater(ask)
    onWelcomingChanged: Qt.callLater(ask)

    // ---- A word about what just happened, at the top of the stage.
    function say(text, ms) {
        tell(text);
        eventText.text = text;
        eventPanel.opacity = 1;
        eventTimer.interval = ms || 1900;
        eventTimer.restart();
    }
    Timer { id: eventTimer; onTriggered: eventPanel.opacity = 0 }

    // ---- Layout. The woods fill the window; everything else lies over them.
    TrailScene {
        id: scene
        // Drawn at the window's own size, so it stays sharp.
        width: parent.width * root.zoom
        height: parent.height * root.zoom
        scale: 1 / root.zoom
        transformOrigin: Item.TopLeft
        place: saved.place
        pegStyle: saved.pegStyle
        reducedMotion: root.reducedMotion
        busy: root.waits.length > 0 || root.dealing || now < gains.end
    }
    // Shade at the top, so the name and what just happened read over any tree.
    Rectangle {
        width: parent.width
        height: 140
        gradient: Gradient {
            GradientStop { position: 0; color: Qt.rgba(0, 0, 0, 0.62) }
            GradientStop { position: 0.45; color: Qt.rgba(0, 0, 0, 0.3) }
            GradientStop { position: 1; color: "transparent" }
        }
    }

    // The header: the name, what kind of game this is, New game and Menu. In
    // the window it stands in the window's own bar, over the trail; `bar` is
    // the room it has there. The bar isn't enlarged with the table, so there
    // the header enlarges itself, as far as the bar is tall.
    property Item bar: null
    readonly property real barTall: bar ? 44 / zoom : 0
    Item {
        id: header
        parent: root.bar ?? root
        readonly property real grown: root.bar ? Math.min(root.zoom, 1.25) : 1
        readonly property real pill: root.bar ? Math.min(40, 32 * grown) : 40
        x: root.bar ? 0 : 16
        width: parent.width - (root.bar ? 12 : 32)
        height: root.bar ? 44 : 64
        Row {
            anchors.verticalCenter: parent.verticalCenter
            spacing: 12
            Text { text: "Kribbage"; color: theme.ghost; font.pixelSize: 16 * header.grown; font.weight: Font.DemiBold; anchors.verticalCenter: parent.verticalCenter }
            Text {
                anchors.verticalCenter: parent.verticalCenter
                color: theme.ghostSoft
                font.pixelSize: 13 * header.grown
                visible: !root.welcoming
                text: (controller.match.bestOf === 1 ? "Single game" : "Best of " + controller.match.bestOf)
                    + " against " + (controller.level === "easy" ? "an easy" : "a " + controller.level) + " opponent"
            }
        }
        Row {
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            spacing: root.bar ? 8 : 12
            PillButton { primary: true; text: "New game"; pillHeight: header.pill; fontSize: 14 * header.grown; onClicked: root.menuOpen = true }
            PillButton {
                text: "☰  Menu"
                pillHeight: header.pill
                fontSize: 14 * header.grown
                Accessible.name: "Menu"
                onClicked: root.menuOpen = !root.menuOpen
            }
        }
    }
    property bool menuOpen: false

    Item {
        id: stage
        x: 16
        y: root.bar ? root.barTall + 8 : header.height
        width: parent.width - 32
        height: parent.height - y - 16
        readonly property bool narrow: width < 760
        // No room for the button beside the hand: it goes above it instead.
        readonly property bool buttonAbove: width / 2 < 2.7 * cw + 380
        // While a hand is counted in a small window, the table steps aside to
        // the left corner so the count and the button have the right.
        readonly property bool aside: !!root.receipt && (width < 1180 || height < 620)
        readonly property real cw: Math.max(54, Math.min(100, root.width * 0.07))
        readonly property real pw: Math.max(40, Math.min(64, root.width * 0.046))

        // Tapping the trail closes the menu.
        TapHandler { enabled: root.menuOpen; onTapped: root.menuOpen = false }

        // ---- Floating "+n" over the peg that just moved.
        Item {
            id: gains
            anchors.fill: parent
            property var list: []
            property int serial: 0
            property real end: -1
            function add(player, hole, n) {
                const h = Trail.holeAt(player, hole);
                const l = list.filter(function (f) { return scene.now - f.t0 < 1300; });
                l.push({ id: serial++, x: h.x, y: h.y, n: n, player: player, t0: scene.now });
                list = l;
                end = scene.now + 1300;
            }
            Repeater {
                model: gains.list
                delegate: Rectangle {
                    required property var modelData
                    readonly property real t: (scene.now - modelData.t0) / 1300
                    readonly property point p: scene.project(modelData.x, modelData.y, 95 + Math.min(1, t) * 50)
                    visible: t < 1
                    x: p.x / root.zoom - width / 2 - stage.x
                    y: p.y / root.zoom - stage.y
                    width: gainText.implicitWidth + 20
                    height: gainText.implicitHeight + 8
                    radius: 10
                    color: theme.glass
                    opacity: t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4)
                    Text {
                        id: gainText
                        anchors.centerIn: parent
                        text: "+" + modelData.n
                        color: modelData.player === 0 ? theme.youText : theme.themText
                        font.pixelSize: 30
                        font.weight: Font.DemiBold
                    }
                }
            }
        }

        // ---- Scores, the match and Fate, top left.
        Glass {
            id: scores
            // The end of a game says it all in words, where there is no room for both.
            visible: !root.welcoming && !(banner.visible && banner.x < x + width + 8 && banner.y < y + height + 8)
            x: 12
            y: 12
            width: scoreGrid.implicitWidth + 24
            height: scoreGrid.implicitHeight + 24
            Column {
                id: scoreGrid
                x: 12
                y: 12
                spacing: 6
                Repeater {
                    model: [[1, "Computer"], [0, "You"]]
                    Row {
                        required property var modelData
                        spacing: 12
                        Rectangle { width: 10; height: 10; radius: 5; anchors.verticalCenter: parent.verticalCenter; color: modelData[0] === 0 ? theme.you : theme.them }
                        Text { width: 72; text: modelData[1]; color: theme.ghostSoft; font.pixelSize: 14; anchors.verticalCenter: parent.verticalCenter }
                        Text {
                            width: 44
                            horizontalAlignment: Text.AlignRight
                            text: root.shownScores[modelData[0]]
                            color: theme.ghost
                            font.pixelSize: stage.narrow ? 18 : 22
                            font.weight: Font.DemiBold
                            font.features: { "tnum": 1 }
                            Accessible.name: modelData[1] + " " + text
                        }
                    }
                }
                // The match, when it is more than one game: a pip per game needed.
                Column {
                    visible: root.rev >= 0 && controller.match.bestOf > 1
                    spacing: 4
                    topPadding: 4
                    Rectangle { width: 170; height: 1; color: theme.line }
                    Item { width: 1; height: 4 }
                    Text { text: "Match  ·  Best of " + controller.match.bestOf; color: theme.ghostSoft; font.pixelSize: 12 }
                    Repeater {
                        model: [[1, "Computer"], [0, "You"]]
                        Row {
                            required property var modelData
                            spacing: 8
                            Text { width: 64; text: modelData[1]; color: theme.ghostSoft; font.pixelSize: 12 }
                            Row {
                                anchors.verticalCenter: parent.verticalCenter
                                spacing: 4
                                Repeater {
                                    model: root.rev >= 0 ? Match.needed(controller.match) : 0
                                    Rectangle {
                                        required property int index
                                        readonly property color tone: modelData[0] === 0 ? theme.you : theme.them
                                        width: 9; height: 9; radius: 4.5
                                        color: root.rev >= 0 && index < controller.match.wins[modelData[0]] ? tone : "transparent"
                                        border.width: 1.5
                                        border.color: tone
                                    }
                                }
                            }
                        }
                    }
                }
                // Fate.
                Row {
                    visible: controller.fateOn
                    spacing: 8
                    topPadding: 4
                    readonly property bool full: controller.fateLevel >= 100
                    Text { text: "Fate"; color: theme.ghostSoft; font.pixelSize: 12; anchors.verticalCenter: parent.verticalCenter }
                    Rectangle {
                        anchors.verticalCenter: parent.verticalCenter
                        width: 104; height: 6; radius: 3
                        color: theme.line
                        Rectangle {
                            height: parent.height
                            radius: 3
                            width: parent.width * Math.min(100, controller.fateLevel) / 100
                            color: parent.parent.full ? theme.fateFull : theme.fate
                            Behavior on width { NumberAnimation { duration: 600; easing.type: Easing.OutCubic } }
                        }
                    }
                    Text {
                        anchors.verticalCenter: parent.verticalCenter
                        text: parent.full ? "Ready" : Math.round(controller.fateLevel) + "%"
                        Accessible.role: Accessible.StaticText
                        Accessible.name: "Fate, " + text
                        color: parent.full ? theme.fateFull : theme.ghostSoft
                        font.pixelSize: 12
                        font.weight: parent.full ? Font.DemiBold : Font.Normal
                    }
                }
            }
        }

        // ---- What just happened, top centre.
        Glass {
            id: eventPanel
            anchors.horizontalCenter: parent.horizontalCenter
            y: 12
            width: eventText.implicitWidth + 28
            height: eventText.implicitHeight + 16
            opacity: 0
            visible: !stage.aside
            Behavior on opacity { NumberAnimation { duration: 200 } }
            Text { id: eventText; anchors.centerIn: parent; color: theme.ghost; font.pixelSize: 14 }
            Accessible.role: Accessible.StaticText
            Accessible.name: eventText.text
        }

        // ---- The computer's hand, face down, top right.
        Row {
            id: theirsRow
            anchors.right: parent.right
            anchors.rightMargin: 12
            y: 12
            spacing: 4
            visible: !root.dealing && (root.phase === "discard" || root.phase === "play")
            Accessible.role: Accessible.StaticText
            Accessible.name: "The computer holds " + theirs.count + (theirs.count === 1 ? " card" : " cards")
            Repeater {
                id: theirs
                model: root.rev >= 0 && root.g ? root.g.hands[1].length : 0
                TableCard { cardWidth: 34; silent: true }
            }
        }

        // ---- The map, bottom right.
        Glass {
            id: mapPanel
            visible: !stage.narrow && !root.welcoming && !(receiptPanel.visible && receiptPanel.y + receiptPanel.height > y - 8)
            anchors.right: parent.right
            anchors.bottom: parent.bottom
            anchors.margins: 12
            width: map.width + 16
            height: map.height + 16
            TrailMap {
                id: map
                x: 8
                y: 8
                width: 120
                height: implicitHeight
                scene: scene
                fronts: scene.fronts
                onLook: (point) => scene.lookAt(point)
            }
        }

        // ---- What to do now, above the table.
        Glass {
            id: promptPanel
            // In the middle, or as near as it gets without covering the scores.
            x: Math.max((stage.width - width) / 2,
                        y < scores.y + scores.height + 8 ? Math.min(scores.x + scores.width + 8, stage.width - width - 12) : 0)
            y: table.y - height - 12
            width: promptRow.width + 28
            height: promptRow.height + 16
            visible: promptText.text !== "" && !banner.visible && !stage.aside
            Row {
                id: promptRow
                anchors.centerIn: parent
                spacing: 12
                Text {
                    id: promptText
                    anchors.verticalCenter: parent.verticalCenter
                    width: Math.min(implicitWidth, stage.width - 60 - (hintButton.visible ? hintButton.width + 12 : 0))
                    wrapMode: Text.WordWrap
                    horizontalAlignment: Text.AlignHCenter
                    color: theme.ghost
                    font.pixelSize: 15
                    text: root.prompt
                }
                PillButton {
                    id: hintButton
                    visible: root.canHint
                    pillHeight: 36; fontSize: 13
                    text: "Hint"
                    onClicked: root.takeHint()
                }
            }
            Accessible.role: Accessible.StaticText
            Accessible.name: Words.spoken(promptText.text)
        }

        // ---- The table: starter, crib, the cards laid, and the count.
        Glass {
            id: table
            z: 1       // a card on its way here crosses over the hand
            visible: !banner.visible && !root.welcoming
            x: stage.aside ? 12 : (stage.width - width) / 2
            // Where the button sits above the hand, the table moves up for it.
            y: stage.aside ? stage.height - height - 12 : stage.height - stage.cw * 1.41 - 48 - height - (stage.buttonAbove ? 64 : 0)
            width: Math.min(tableRow.implicitWidth + 32, stage.width - 32)
            height: tableRow.implicitHeight + 24
            Row {
                id: tableRow
                x: 16
                y: 12
                spacing: 16
                component Slot: Column {
                    property string label: ""
                    default property alias cards: holder.data
                    spacing: 4
                    Row { id: holder; anchors.horizontalCenter: parent.horizontalCenter; spacing: -stage.pw * 0.8 }
                    property string spoken: ""
                    Text {
                        anchors.horizontalCenter: parent.horizontalCenter
                        text: parent.label
                        color: theme.ghostSoft
                        font.pixelSize: 11
                        Accessible.role: Accessible.StaticText
                        Accessible.name: parent.spoken
                    }
                }
                Slot {
                    label: "Starter"
                    spoken: root.rev >= 0 && root.g && root.g.starter ? "Starter, " + Words.cardName(root.g.starter) : "No starter yet"
                    TableCard {
                        silent: true
                        cardWidth: stage.pw
                        card: root.rev >= 0 && root.g ? root.g.starter : null
                        fated: root.fatedStarter && !!card
                        raised: root.counted(card)
                    }
                }
                Slot {
                    visible: !stage.aside && !(root.receipt && root.receipt.step === "crib")
                    label: root.rev >= 0 && root.g && root.g.dealer === 0 ? "Your crib" : "Its crib"
                    spoken: (root.rev >= 0 && root.g && root.g.dealer === 0 ? "Your crib, " : "The computer's crib, ") + (root.rev >= 0 && root.g ? root.g.crib.length : 0) + " cards"
                    Repeater {
                        model: root.rev >= 0 && root.g ? Math.max(1, root.g.crib.length) : 1
                        TableCard { silent: true; cardWidth: stage.pw; dim: root.rev >= 0 && (!root.g || root.g.crib.length === 0) }
                    }
                }
                Rectangle { width: 1; height: stage.pw * 1.41 + 20; color: theme.line; anchors.verticalCenter: parent.verticalCenter }
                // The pile: yours sit low, the computer's sit high with a blue ring.
                Item {
                    width: Math.max(stage.pw * 2, root.receipt ? countRow.implicitWidth : pileRow.implicitWidth)
                    height: stage.pw * 1.41 + 28
                    Text {
                        visible: !root.receipt && laid.count === 0
                        anchors.centerIn: parent
                        width: parent.width
                        wrapMode: Text.WordWrap
                        horizontalAlignment: Text.AlignHCenter
                        text: root.phase !== "play" ? "The play starts here" : controller.yourTurn ? "Lay a card" : "The computer lays first"
                        color: theme.ghostSoft
                        font.pixelSize: 12
                    }
                    // Cards from before the count went back stay, close together and
                    // in shade; the ones being added up stand apart from them.
                    Row {
                        id: pileRow
                        visible: !root.receipt
                        anchors.verticalCenter: parent.verticalCenter
                        Repeater {
                            id: pile
                            model: laid
                            Item {
                                id: spot
                                required property int index
                                required property int rank
                                required property string suit
                                required property int player
                                required property bool past
                                required property bool lit
                                required property real fromX
                                required property real fromY
                                required property real fromWidth
                                readonly property bool last: index === laid.count - 1
                                readonly property bool lastPast: !last && index === root.laidPast - 1
                                width: last ? stage.pw : lastPast ? stage.pw + 10 : stage.pw * (past ? 0.4 : 0.58)
                                height: stage.pw * 1.41
                                // 1 in the hand it came from, 0 in its place here.
                                property real away: fromWidth > 0 ? 1 : 0
                                NumberAnimation on away { running: spot.fromWidth > 0; to: 0; duration: 280; easing.type: Easing.OutCubic }
                                readonly property point start: {
                                    if (!away) return Qt.point(0, 0);
                                    const here = spot.mapFromItem(stage, fromX, fromY);
                                    return Qt.point(here.x * away, (here.y - seat) * away);
                                }
                                readonly property real seat: player === 1 ? -12 : 12
                                TableCard {
                                    x: spot.start.x
                                    y: spot.seat + spot.start.y
                                    transformOrigin: Item.TopLeft
                                    scale: 1 + (spot.fromWidth / stage.pw - 1) * spot.away
                                    cardWidth: stage.pw
                                    card: ({ rank: spot.rank, suit: spot.suit })
                                    spoken: (spot.player === 0 ? "You laid the " : "The computer laid the ") + Words.cardName(card) + (spot.past ? ", in an earlier count" : "")
                                    shaded: spot.past
                                    raised: spot.lit
                                    ring: spot.player === 1 ? theme.them : "transparent"
                                }
                            }
                        }
                    }
                    Row {
                        id: countRow
                        visible: !!root.receipt
                        anchors.verticalCenter: parent.verticalCenter
                        spacing: -stage.pw * 0.42
                        Repeater {
                            model: root.receipt ? root.receipt.cards : []
                            TableCard {
                                required property var modelData
                                cardWidth: stage.pw
                                card: modelData
                                raised: root.counted(modelData)
                                transform: Translate {
                                    y: raised ? -14 : 0
                                    Behavior on y { NumberAnimation { duration: 220; easing.type: Easing.OutCubic } }
                                }
                            }
                        }
                    }
                }
                Column {
                    anchors.verticalCenter: parent.verticalCenter
                    width: 64
                    Text {
                        text: root.receipt ? root.receipt.total : root.laidCount
                        color: theme.ghost
                        font.pixelSize: 44
                        font.weight: Font.DemiBold
                        font.features: { "tnum": 1 }
                    }
                    Text {
                        text: root.receipt ? "points" : "of 31"
                        color: theme.ghostSoft
                        font.pixelSize: 11
                        Accessible.role: Accessible.StaticText
                        Accessible.name: root.receipt ? root.receipt.total + " points" : "Count " + root.laidCount + " of 31"
                    }
                }
            }
        }

        // ---- Your hand, held as a fan.
        Item {
            id: hand
            anchors.horizontalCenter: parent.horizontalCenter
            y: stage.height - 10 - height
            width: 0
            height: stage.cw * 1.41 + 30
            readonly property var cards: root.rev >= 0 && !root.dealing && root.g && (root.phase === "discard" || root.phase === "play") ? root.sorted(root.g.hands[0]) : []
            readonly property var legal: root.rev >= 0 && root.phase === "play" ? controller.playable(0) : cards
            Repeater {
                id: held
                model: hand.cards
                TableCard {
                    required property var modelData
                    required property int index
                    readonly property real off: index - (hand.cards.length - 1) / 2
                    chosen: root.picked.some(function (s) { return root.same(s, modelData); })
                        || (!!root.suggested && root.same(root.suggested.card, modelData))
                    readonly property bool can: root.choosing || (controller.yourTurn && hand.legal.some(function (l) { return root.same(l, modelData); }))
                    card: modelData
                    spoken: Words.cardName(modelData) + (root.phase === "play" && controller.yourTurn && !can ? ", too high to lay" : "")
                    cardWidth: stage.cw
                    interactive: true
                    enabled_: !root.running && can
                    dim: root.phase === "play" && (!can || (root.running && !controller.yourTurn))
                    x: -width / 2
                    y: hand.height - height
                    transformOrigin: Item.Bottom
                    transform: [
                        Rotation { origin.x: stage.cw / 2; origin.y: stage.cw * 1.41 * 1.2; angle: off * 5 },
                        Translate {
                            x: off * 0.8 * stage.cw
                            // A chosen card stands clear of the whole fan, wherever it sat in it.
                            y: chosen ? -34 : off * off * 5
                            Behavior on y { NumberAnimation { duration: 220; easing.type: Easing.OutCubic } }
                        }
                    ]
                    onClicked: root.choose(modelData)
                    onConfirmed: if (root.canAct) root.act(); else root.choose(modelData)
                }
            }
        }

        // ---- The one button for what to do next.
        Column {
            id: actions
            anchors.right: parent.right
            anchors.rightMargin: stage.narrow ? 12 : 160
            anchors.bottom: parent.bottom
            anchors.bottomMargin: root.receipt || root.phase === "over" ? 24 : stage.buttonAbove ? stage.cw * 1.41 + 40 : 24
            spacing: 6
            Text {
                anchors.right: parent.right
                visible: text !== ""
                text: root.note
                color: theme.ghost
                font.pixelSize: 12
                style: Text.Raised
                styleColor: Qt.rgba(0, 0, 0, 0.8)
            }
            Row {
                anchors.right: parent.right
                spacing: 8
                PillButton {
                    visible: root.awaitingFate
                    pillHeight: 48; fontSize: 15
                    text: "Just cut"
                    onClicked: if (!root.running) controller.justCut()
                }
                PillButton {
                    visible: root.actText !== ""
                    enabled: root.actEnabled
                    primary: !root.awaitingFate
                    glowing: root.awaitingFate
                    pillHeight: 48; fontSize: 15
                    text: root.actText
                    onClicked: root.act()
                }
            }
        }

        // ---- The count of a hand, line by line.
        Glass {
            id: receiptPanel
            visible: !!root.receipt && root.phase !== "over"
            anchors.right: parent.right
            anchors.rightMargin: 12
            y: 12
            width: Math.min(320, stage.width - 24)
            height: receiptBody.implicitHeight + 24
            // Lines close up when a big count would run into the button below.
            readonly property int lineFont: lineHeight < 17 ? 12 : 14
            readonly property real lineHeight: {
                const n = root.receipt ? root.receipt.lines.length : 0;
                const room = stage.height - 12 - 24 - 84 - 72 - (lookBack.visible ? lookBack.height + 2 : 0);
                return n ? Math.max(14, Math.min(40, room / n - 2)) : 40;
            }
            Column {
                id: receiptBody
                x: 12
                y: 12
                width: parent.width - 24
                spacing: 2
                Text {
                    leftPadding: 8
                    bottomPadding: 6
                    text: root.showTitle
                    color: theme.ghost
                    font.pixelSize: 15
                    font.weight: Font.DemiBold
                }
                Repeater {
                    model: root.receipt ? root.receipt.lines : []
                    Rectangle {
                        id: lineRow
                        required property var modelData
                        required property int index
                        readonly property int runningTotal: root.receipt.lines.slice(0, index + 1).reduce(function (s, l) { return s + l.points; }, 0)
                        width: receiptBody.width
                        height: receiptPanel.lineHeight
                        radius: 10
                        color: index === root.hilite || lineHover.hovered ? theme.pressed : "transparent"
                        activeFocusOnTab: true
                        onActiveFocusChanged: if (activeFocus) root.hilite = index
                        Accessible.role: Accessible.Button
                        Accessible.name: Words.countLine(lineLabel.text, modelData) + ", " + runningTotal + " so far"
                        Row {
                            x: 8
                            anchors.verticalCenter: parent.verticalCenter
                            spacing: 6
                            Text {
                                id: lineLabel
                                width: 76
                                text: root.lineName(modelData)
                                color: theme.ghost
                                font.pixelSize: receiptPanel.lineFont
                            }
                            Text {
                                width: lineRow.width - 16 - 76 - 64 - 18
                                textFormat: Text.StyledText
                                text: root.inWords(modelData.cards)
                                font.pixelSize: receiptPanel.lineFont
                                elide: Text.ElideRight
                            }
                            Text { width: 32; horizontalAlignment: Text.AlignRight; text: "+" + modelData.points; color: theme.ghostSoft; font.pixelSize: receiptPanel.lineFont }
                            Text { width: 32; horizontalAlignment: Text.AlignRight; text: lineRow.runningTotal; color: theme.ghost; font.pixelSize: receiptPanel.lineFont; font.weight: Font.DemiBold }
                        }
                        HoverHandler { id: lineHover; onHoveredChanged: if (hovered) root.hilite = lineRow.index }
                        TapHandler { onTapped: root.hilite = root.hilite === lineRow.index ? -1 : lineRow.index }
                    }
                }
                Text {
                    visible: !!root.receipt && root.receipt.lines.length === 0
                    padding: 8
                    text: "Nothing scores. Nineteen, as they say."
                    color: theme.ghostSoft
                    font.pixelSize: 14
                }
                Rectangle { width: receiptBody.width; height: 1; color: theme.line }
                Item {
                    width: receiptBody.width
                    height: 36
                    Text { x: 8; anchors.bottom: parent.bottom; text: "Total"; color: theme.ghost; font.pixelSize: 15; font.weight: Font.DemiBold }
                    Text {
                        anchors.right: parent.right; anchors.rightMargin: 8; anchors.bottom: parent.bottom
                        text: root.receipt ? root.receipt.total : ""
                        color: theme.ghost; font.pixelSize: 22; font.weight: Font.DemiBold
                    }
                }
                // How the two laid in the crib compare with the best two.
                Text {
                    id: lookBack
                    visible: root.lookBackText !== ""
                    width: receiptBody.width
                    leftPadding: 8
                    rightPadding: 8
                    topPadding: 10
                    bottomPadding: 4
                    wrapMode: Text.WordWrap
                    textFormat: Text.StyledText
                    text: root.lookBackText
                    Accessible.role: Accessible.StaticText
                    Accessible.name: Words.spoken(text)
                    color: theme.ghostSoft
                    font.pixelSize: 13
                }
            }
        }

        // ---- The guide's word about this moment: under the scores, or beside
        // the hand where the window is too short for that.
        Glass {
            id: guidePanel
            readonly property bool beside: !stage.aside && stage.height < 700
            visible: !!root.tip && root.phase !== "over" && !root.dealing
            x: 12
            y: beside ? stage.height - height - 12 : scores.y + scores.height + 8
            width: Math.min(280, beside ? stage.width / 2 - 2.7 * stage.cw - 30
                : stage.aside ? receiptPanel.x - 24 : stage.width - 24)
            height: guideBody.implicitHeight + 24
            Column {
                id: guideBody
                x: 12
                y: 12
                width: parent.width - 24
                spacing: 4
                Text { text: root.tip ? root.tip.title : ""; color: theme.ghost; font.pixelSize: 14; font.weight: Font.DemiBold }
                Text {
                    width: parent.width
                    wrapMode: Text.WordWrap
                    text: root.tip ? root.tip.text : ""
                    color: theme.ghost
                    opacity: 0.8
                    font.pixelSize: guidePanel.width < 220 ? 13 : 14
                }
            }
            Accessible.role: Accessible.StaticText
            Accessible.name: root.tip ? root.tip.title + ". " + root.tip.text : ""
        }

        // ---- Asked once, before the first hand.
        Glass {
            id: welcomePanel
            visible: root.welcoming && !root.rulesOpen
            anchors.centerIn: parent
            width: Math.min(420, stage.width - 32)
            height: welcomeBody.implicitHeight + 48
            Column {
                id: welcomeBody
                x: 24
                y: 24
                width: parent.width - 48
                spacing: 8
                Text {
                    id: welcomeAsk
                    width: parent.width
                    horizontalAlignment: Text.AlignHCenter
                    text: "New to Cribbage?"
                    color: theme.ghost
                    font.pixelSize: 28
                    font.weight: Font.DemiBold
                    Accessible.role: Accessible.Heading
                    Accessible.name: text
                }
                Text {
                    id: welcomeAbout
                    Accessible.role: Accessible.StaticText
                    Accessible.name: text
                    width: parent.width
                    horizontalAlignment: Text.AlignHCenter
                    wrapMode: Text.WordWrap
                    bottomPadding: 12
                    text: "Kribbage can explain each part of the game the first time it comes up, while you play."
                    color: theme.ghostSoft
                    font.pixelSize: 14
                }
                Flow {
                    anchors.horizontalCenter: parent.horizontalCenter
                    spacing: 8
                    PillButton { primary: true; pillHeight: 48; fontSize: 15; text: "Show me as I play"; onClicked: root.welcome(true) }
                    PillButton { pillHeight: 48; fontSize: 15; text: "I know the game"; onClicked: root.welcome(false) }
                }
            }
        }

        // ---- The end of a game.
        Glass {
            id: banner
            visible: root.phase === "over" && !root.running
            // In the middle, or left of the button in a small window.
            x: Math.max(12, Math.min((stage.width - width) / 2, actions.x - 12 - width))
            // Where the table was, so the peg that got home stays in sight.
            y: Math.max(12, stage.height - height - (stage.narrow ? 12 : 48))
            width: Math.min(bannerBody.implicitWidth + 56, stage.width - 32)
            height: bannerBody.implicitHeight + 48
            Column {
                id: bannerBody
                anchors.centerIn: parent
                spacing: 8
                Repeater {
                    model: root.bannerLines
                    Text {
                        required property var modelData
                        required property int index
                        anchors.horizontalCenter: parent.horizontalCenter
                        text: modelData
                        Accessible.role: Accessible.StaticText
                        Accessible.name: text
                        color: index === 0 ? theme.ghost : theme.ghostSoft
                        font.pixelSize: index === 0 ? 28 : 14
                        font.weight: index === 0 ? Font.DemiBold : Font.Normal
                    }
                }
                // Where the points came from.
                Column {
                    id: sources
                    anchors.horizontalCenter: parent.horizontalCenter
                    topPadding: 8
                    spacing: 4
                    readonly property var rows: {
                        if (root.rev < 0 || root.phase !== "over") return [];
                        const t = controller.tally;
                        const mean = function (p) { const a = Record.averageHand(t, p); return a === null ? "–" : a.toFixed(1); };
                        return [["", "You", "Computer"],
                            ["The play", t.play[0], t.play[1]],
                            ["Hands", t.hands[0], t.hands[1]],
                            ["Cribs", t.cribs[0], t.cribs[1]],
                            ["Average hand", mean(0), mean(1)]];
                    }
                    Rectangle { width: 300; height: 1; color: theme.line }
                    Item { width: 1; height: 2 }
                    Repeater {
                        model: sources.rows
                        Row {
                            id: sourceRow
                            required property var modelData
                            required property int index
                            Accessible.role: Accessible.StaticText
                            Accessible.name: index === 0 ? "Where the points came from" : modelData[0] + ": you " + modelData[1] + ", the computer " + modelData[2]
                            Repeater {
                                model: 3
                                Text {
                                    required property int index
                                    width: index === 0 ? 120 : 90
                                    horizontalAlignment: index === 0 ? Text.AlignLeft : Text.AlignRight
                                    text: sourceRow.modelData[index]
                                    color: index === 0 || sourceRow.index === 0 ? theme.ghostSoft : theme.ghost
                                    font.pixelSize: sourceRow.index === 0 ? 12 : 14
                                    font.features: { "tnum": 1 }
                                }
                            }
                        }
                    }
                }
                Text {
                    anchors.horizontalCenter: parent.horizontalCenter
                    topPadding: 4
                    text: {
                        if (root.rev < 0) return "";
                        const level = controller.level, line = controller.record.levels[level];
                        return "Against " + level.charAt(0).toUpperCase() + level.slice(1) + ": " + line.won + " won, " + line.lost + " lost";
                    }
                    color: theme.ghostSoft
                    font.pixelSize: 14
                }
            }
        }

        // ---- A short riffle shuffle, then six cards each, one at a time.
        Item {
            id: dealer
            anchors.fill: parent
            visible: root.dealing
            property int dealerSeat: 0
            property real t0: 0
            readonly property real duration: 680 + 11 * 70 + 300 + 60
            readonly property real elapsed: scene.now - t0
            readonly property real cw: stage.pw
            readonly property real cx: width / 2 - cw / 2
            readonly property real cy: height * 0.42 - cw * 0.7
            function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
            // Two halves part, lean and riffle back together, twice.
            Repeater {
                model: 4
                TableCard {
                    required property int index
                    readonly property real pass: Math.max(0, Math.min(1, (dealer.elapsed % 340) / 340))
                    readonly property bool shuffling: dealer.elapsed < 680
                    readonly property real out: shuffling ? (pass < 0.45 ? dealer.ease(pass / 0.45) : 1 - dealer.ease((pass - 0.45) / 0.55)) : 0
                    readonly property real side: index % 2 ? 1 : -1
                    cardWidth: dealer.cw
                    x: dealer.cx + side * dealer.cw * 0.62 * out
                    y: dealer.cy - index * 1.5 - 4 * out
                    rotation: side * 7 * out
                    visible: dealer.elapsed < dealer.duration - 60
                }
            }
            // Then the deal, the pone first.
            Repeater {
                model: 12
                TableCard {
                    required property int index
                    readonly property real t: dealer.ease((dealer.elapsed - 680 - index * 70) / 300)
                    readonly property bool toYou: (index % 2 === 0) === (dealer.dealerSeat === 1)
                    readonly property real spread: (Math.floor(index / 2) - 2.5) * dealer.cw * 0.45
                    readonly property real tx: toYou ? dealer.width / 2 - dealer.cw / 2 : dealer.width - dealer.cw * 3.4
                    readonly property real ty: toYou ? dealer.height - dealer.cw * 1.6 : 12
                    cardWidth: dealer.cw
                    visible: dealer.elapsed >= 680 + index * 70
                    x: dealer.cx + (tx + spread - dealer.cx) * t
                    y: dealer.cy - 6 + (ty - dealer.cy + 6) * t
                    rotation: (Math.floor(index / 2) - 2.5) * 4 * t
                }
            }
        }

        // ---- The menu.
        GameMenu {
            id: menu
            visible: root.menuOpen
            anchors.right: parent.right
            anchors.rightMargin: 12
            y: 12
            z: 5
            width: Math.min(380, stage.width - 24)
            height: Math.min(implicitHeight, stage.height - 24)
            clip: true
            length: saved.length
            level: saved.level
            place: saved.place
            pegStyle: saved.pegStyle
            fateOn: controller.fateOn
            record: root.rev >= 0 ? Object.assign({}, controller.record) : controller.record
            ending: !root.g || root.phase === "over" || (root.g.handNumber === 1 && root.phase === "discard") ? ""
                : "Ends the " + (controller.match.bestOf > 1 ? "match" : "game") + " you're in, at " + root.shownScores[0] + " to " + root.shownScores[1] + "."
            onVisibleChanged: if (visible) forceActiveFocus()
            onClosed: root.menuOpen = false
            onStart: (length, level) => {
                saved.length = length;
                saved.level = level;
                controller.level = level;
                root.menuOpen = false;
                root.startMatch(length);
            }
            onPlaceChosen: (place) => saved.place = place
            onPegChosen: (style) => saved.pegStyle = style
            advice: saved.advice
            sound: saved.sound
            onSoundChosen: (sound) => saved.sound = sound
            size: root.wanted
            onSizeChosen: (size) => saved.size = size
            onAdviceToggled: (on) => saved.advice = on
            onFateToggled: (on) => { saved.fateOn = on; controller.setFateOn(on); }
            guide: saved.guide
            onGuideToggled: (on) => root.setGuide(on)
            onRulesAsked: { root.menuOpen = false; root.rulesOpen = true; }
        }

        // ---- How to play.
        Rules {
            id: rules
            visible: root.rulesOpen
            anchors.horizontalCenter: parent.horizontalCenter
            y: 12
            z: 6
            width: Math.min(560, stage.width - 24)
            height: stage.height - 24
            detail: root.zoom
            place: saved.place
            inWords: root.inWords
            lineName: root.lineName
            onClosed: root.rulesOpen = false
            onGuideMe: { root.rulesOpen = false; root.welcome(true); }
        }
    }

    // ---- Words for the moment.
    readonly property string showTitle: !receipt ? ""
        : receipt.step === "crib" ? (receipt.player === 0 ? "Your crib" : "The computer's crib")
        : (receipt.player === 0 ? "Your hand" : "The computer's hand")
    readonly property string prompt: {
        if (rev < 0 || !g) return "";
        if (dealing) return "Shuffling and dealing";
        if (phase === "discard" && hintHeld)
            return "Averages " + hinted.hand.toFixed(1) + " in hand, and " + (g.dealer === 0 ? "your crib " : "gives the computer's crib ") + hinted.crib.toFixed(1);
        if (phase === "discard" && !choosing) return "The computer is choosing";
        if (phase === "discard") return "Choose two cards for " + (g.dealer === 0 ? "your crib" : "the computer's crib");
        if (phase === "cut" && awaitingFate) return "Fate is full. Call on it for the best cut for your hand.";
        if (phase === "cut") return "Cutting for the starter";
        if (phase === "play") return controller.yourTurn ? (controller.youMustSayGo ? "Nothing fits under 31. Say go." : suggested ? suggestion
            : g.goSaid[1] ? "The computer said go. Lay another card." : "Your turn. Lay a card.") : "The computer is thinking";
        if (phase === "show" && !receipt) return "Counting";
        if (phase === "show") return showTitle + " counts " + receipt.total;
        if (phase === "over" && running) return "Pegging out";
        if (phase === "over") return g.winner === 0 ? "You pegged out" : "The computer pegged out";
        return "";
    }
    readonly property string actText: {
        if (rev < 0 || !g || dealing) return "";
        if (phase === "discard") return choosing ? "Lay two in the crib" : "";
        if (phase === "cut") return awaitingFate ? "Call on Fate" : "";
        if (phase === "play") return controller.yourTurn && controller.youMustSayGo ? "Go" : "";
        if (phase === "show") return !receipt ? "" : receipt.step === "crib" ? "Deal the next hand" : g.showStep === 0 ? "Count the dealer's hand" : "Turn the crib";
        if (phase === "over") return running ? "" : controller.match.bestOf === 1 ? "Play again" : controller.matchOver ? "New match" : "Next game";
        return "";
    }
    readonly property bool canAct: actText !== "" && actEnabled
    readonly property bool actEnabled: !running && (phase !== "discard" || picked.length === 2)
    readonly property string note: {
        if (phase !== "discard" || picked.length !== 2 || !g || hintHeld) return "";
        return "The four you keep: " + controller.keptWorth(g.hands[0], picked) + " in hand";
    }
    readonly property string lookBackText: {
        const t = rev >= 0 && saved.advice && receipt && receipt.player === 0 && receipt.step !== "crib" ? controller.tally.lastThrow : null;
        if (!t) return "";
        const laid = "You laid " + inWords(t.toss) + " in the crib";
        if (t.hinted && t.good) return laid + ", as the hint said.";
        if (t.cost < 0.005) return laid + ", the best choice.";
        if (t.good) return laid + ", as good as any.";
        return laid + ". " + inWords(t.better) + " would average " + t.cost.toFixed(1) + (t.cost.toFixed(1) === "1.0" ? " point" : " points") + " more.";
    }
    readonly property var bannerLines: {
        if (rev < 0 || !g || phase !== "over") return [];
        const m = controller.match, w = m.wins, other = g.scores[1 - g.winner];
        const done = m.bestOf > 1 && controller.matchOver;
        const lines = [done ? (w[0] > w[1] ? "Match won" : "Match lost")
            : g.winner === 0 ? "You won, 121 to " + other : "The computer won, 121 to " + other];
        if (done) lines.push((g.winner === 0 ? "You won the last game, 121 to " : "The computer won the last game, 121 to ") + other + ".");
        lines.push(g.skunk === 2 ? "A double skunk: under 61." + (m.bestOf > 1 ? " That counts as three games." : "")
            : g.skunk === 1 ? "A skunk: under 91." + (m.bestOf > 1 ? " That counts as two games." : "")
            : "Pegged out on the trail.");
        if (m.bestOf > 1) {
            const lead = Math.max(w[0], w[1]), trail = Math.min(w[0], w[1]);
            lines.push(done ? (w[0] > w[1] ? "You win the match, " : "The computer wins the match, ") + lead + " to " + trail + "."
                : w[0] === w[1] ? "The match is level at " + w[0] + " each."
                : (w[0] > w[1] ? "You lead the match " : "The computer leads the match ") + lead + " to " + trail + ". First to " + Match.needed(m) + ".");
        }
        return lines;
    }

    // ---- Playing from the keyboard: 1 to 6 for the cards in your hand from
    // the left, the arrows to walk along them, Enter for the button, H for a
    // hint, M for the menu, F1 for how to play.
    Keys.onPressed: (event) => {
        if (event.modifiers & (Qt.ControlModifier | Qt.AltModifier | Qt.MetaModifier)) return;
        event.accepted = true;
        if (event.key === Qt.Key_F1) { menuOpen = false; rulesOpen = true; }
        else if (event.key === Qt.Key_Escape) { if (welcoming && !menuOpen) welcome(false); menuOpen = false; }
        else if (event.key === Qt.Key_M) { rulesOpen = false; menuOpen = !menuOpen; }
        else if (menuOpen || rulesOpen) event.accepted = false;
        else if (welcoming && (event.key === Qt.Key_Return || event.key === Qt.Key_Enter)) welcome(true);
        else if (event.key >= Qt.Key_1 && event.key <= Qt.Key_6) {
            const card = held.itemAt(event.key - Qt.Key_1);
            if (card && card.enabled_) choose(card.modelData);
        } else if (event.key === Qt.Key_Left) walk(-1);
        else if (event.key === Qt.Key_Right) walk(1);
        else if (event.key === Qt.Key_H) takeHint();
        else if ((event.key === Qt.Key_Return || event.key === Qt.Key_Enter) && !event.isAutoRepeat) { if (canAct) act(); }
        else event.accepted = false;
    }
    // Moves the focus to the next card that can be chosen, round the ends.
    function walk(step) {
        const n = held.count;
        let at = -1;
        for (let i = 0; i < n; i++) if (held.itemAt(i).activeFocus) at = i;
        if (at < 0) at = step > 0 ? -1 : n;
        for (let i = 0; i < n; i++) {
            at = (at + step + n) % n;
            if (held.itemAt(at).enabled_) { held.itemAt(at).forceActiveFocus(Qt.TabFocusReason); return; }
        }
    }
    // A card or button that had the focus can leave the table, or be hidden
    // with the menu; the keys come back to the screen, so they never go dead
    // or press something out of sight.
    readonly property Item focused: Window.activeFocusItem
    onFocusedChanged: Qt.callLater(keepFocus)
    function keepFocus() {
        const holder = Window.activeFocusItem;
        for (let i = holder; i; i = i.parent) if (i === root && holder.visible) return;
        root.forceActiveFocus();
    }
    onMenuOpenChanged: if (!menuOpen) forceActiveFocus()
    onRulesOpenChanged: if (!rulesOpen) forceActiveFocus()

    Component.onCompleted: {
        if (remember) controller.record = Record.readRecord(memory.record);
        controller.level = saved.level;
        controller.setFateOn(saved.fateOn);
        if (remember && resume()) { saved.welcomed = true; guideNow(); }
        else if (remember && !saved.welcomed) { resetBoard(); welcoming = true; }
        else startMatch(saved.length);
    }
}
