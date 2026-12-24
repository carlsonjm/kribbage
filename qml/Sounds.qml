import QtQuick
import QtMultimedia

// The sounds of the table, and the woods round it. GameView loads this only
// while sound is on, so Kribbage opens no audio at all when it is off, and
// carries on in silence where Qt Multimedia is not installed.
// The files are made by tools/sounds.py.
Item {
    id: sounds

    property bool woods: false         // the wind and the birds as well
    property string place: "forest"

    function play(name) {
        if (name === "card") cards.next();
        else if (name === "peg") pegs.next();
        else if (single[name]) single[name].play();
    }
    // A deal cut short by a new game.
    function hush() { deal.stop(); }

    readonly property var single: ({ deal: deal, pick: pick, turn: turn, home: home, go: go,
                                     good: good, won: won, lost: lost, fate: fate })
    component Sound: SoundEffect {
        property string file: ""
        source: file ? Qt.resolvedUrl("../sounds/" + file + ".wav") : ""
    }
    Sound { id: deal; file: "deal" }
    Sound { id: pick; file: "pick" }
    Sound { id: turn; file: "turn" }
    Sound { id: home; file: "home" }
    Sound { id: go; file: "go" }
    Sound { id: good; file: "good" }
    Sound { id: won; file: "won" }
    Sound { id: lost; file: "lost" }
    Sound { id: fate; file: "fate" }

    // Several of a kind, taken in turn: no two cards land quite alike, and a
    // peg climbing hole by hole never cuts its last tap short.
    component Round: Item {
        property int at: 0
        function next() {
            data[at].play();
            at = (at + 1) % data.length;
        }
    }
    Round {
        id: cards
        Sound { file: "card1" }
        Sound { file: "card2" }
        Sound { file: "card3" }
    }
    Round {
        id: pegs
        Sound { file: "peg1" }
        Sound { file: "peg3" }
        Sound { file: "peg2" }
        Sound { file: "peg4" }
    }

    // ---- The woods, only while the window is the one in use. Snow muffles
    // the wind and keeps the birds away.
    readonly property bool outdoors: woods && Qt.application.state === Qt.ApplicationActive
    Sound {
        id: wind
        file: "wind"
        loops: SoundEffect.Infinite
        property real level: !sounds.outdoors ? 0 : sounds.place === "winter" ? 0.6 : sounds.place === "autumn" ? 1 : 0.7
        Behavior on level { NumberAnimation { duration: 1500 } }
        volume: level
        readonly property bool heard: level > 0
        onHeardChanged: if (heard) play(); else stop()
    }
    Round {
        id: birds
        Sound { file: "bird1" }
        Sound { file: "bird3" }
        Sound { file: "bird2" }
    }
    Timer {
        running: sounds.outdoors && sounds.place !== "winter"
        repeat: true
        interval: 9000
        onTriggered: {
            birds.at = Math.floor(Math.random() * 3);
            birds.next();
            interval = 8000 + Math.random() * (sounds.place === "autumn" ? 40000 : 20000);
        }
    }
}
