import QtQuick
import QtQuick.Effects
import "../../engine/words.mjs" as Words

// A playing card, face up (`card` set) or face down (`card` null). The
// pictures are in cards/, drawn by tools/cards.mjs.
Item {
    id: root

    property var card: null
    property real cardWidth: 70
    property string place: "forest"  // the trail on its back
    property bool dim: false
    property bool raised: false      // lifted, ringed: part of a counted line
    property bool shaded: false      // done with, but still worth a look
    property bool fated: false       // turned by Fate: a violet glow
    property color ring: "transparent"
    property bool interactive: false
    property bool enabled_: true
    property bool chosen: false      // picked, for a screen reader; the hand lifts it
    property string spoken: card ? Words.cardName(card) : "A card, face down"
    property bool silent: false      // one of many: the group speaks for it
    property real detail: 1          // how much the screen is enlarged, to stay sharp
    signal clicked()
    signal confirmed()               // Enter: choose it, or carry on if ready

    readonly property bool red: !!card && (card.suit === "h" || card.suit === "d")
    readonly property var rankLabels: ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]
    readonly property color ink: red ? "#C2402F" : "#1B1D24"
    readonly property real corner: Math.max(3, cardWidth * 0.075)

    width: cardWidth
    height: cardWidth * 1.41
    opacity: dim && !card ? 0.38 : 1
    Behavior on opacity { NumberAnimation { duration: 160 } }

    Accessible.role: interactive ? Accessible.Button : Accessible.StaticText
    Accessible.name: spoken
    Accessible.ignored: silent
    Accessible.checkable: interactive
    Accessible.checked: chosen
    Accessible.onPressAction: if (interactive && enabled_) clicked()
    activeFocusOnTab: interactive && (enabled_ || activeFocus)
    Keys.onReturnPressed: if (enabled_) confirmed()
    Keys.onEnterPressed: if (enabled_) confirmed()
    Keys.onSpacePressed: if (enabled_) clicked()

    Rectangle {
        id: face
        anchors.fill: parent
        radius: root.corner
        color: hover.hovered && root.interactive && root.enabled_ ? "#ffffff" : "#FCFAF4"
        layer.enabled: true
        // Drawn at twice its size on screen: a small or tilted card's number
        // blurs otherwise.
        readonly property real fine: 2 * root.detail * Screen.devicePixelRatio
        layer.textureSize: Qt.size(Math.ceil(width * fine), Math.ceil(height * fine))
        layer.effect: MultiEffect {
            shadowEnabled: true
            shadowColor: root.fated ? "#C49BFF" : "#000000"
            shadowOpacity: root.fated ? 0.9 : 0.45
            shadowBlur: root.fated ? 1 : 0.6
            shadowVerticalOffset: root.fated ? 0 : 6
            autoPaddingEnabled: true
        }

        Image {
            anchors.fill: parent
            source: "../../cards/" + (root.card ? root.card.suit + root.card.rank : "back-" + root.place) + ".svg"
            sourceSize: face.layer.textureSize
        }
        // The number and suit, where they show however the cards overlap.
        Text {
            id: index
            visible: !!root.card
            x: root.width * 0.15 - width / 2
            y: root.height * 0.035
            text: root.card ? root.rankLabels[root.card.rank] : ""
            color: root.ink
            font.pixelSize: root.width * 0.25
            font.weight: Font.Bold
            font.letterSpacing: text === "10" ? -root.width * 0.022 : 0
        }
        Image {
            visible: !!root.card
            anchors.horizontalCenter: index.horizontalCenter
            y: root.height * 0.245
            width: root.width * 0.17
            height: width
            source: root.card ? "../../cards/pip-" + root.card.suit + ".svg" : ""
            sourceSize: Qt.size(Math.ceil(width * face.fine), Math.ceil(width * face.fine))
        }
    }
    Rectangle {
        anchors.fill: parent
        radius: root.corner
        color: "#141414"
        opacity: root.shaded ? 0.55 : root.dim && root.card ? 0.45 : 0
        visible: opacity > 0
        Behavior on opacity { NumberAnimation { duration: 200 } }
    }
    // Rings: white for a counted card, the player's colour on the pile.
    Rectangle {
        anchors.fill: parent
        anchors.margins: root.raised ? -3 : -2
        radius: root.corner + 3
        color: "transparent"
        border.width: root.raised ? 3 : root.fated ? 3 : 2
        border.color: root.raised ? "#F8F8FF" : root.fated ? "#C49BFF" : root.ring
        visible: root.raised || root.fated || root.ring.a > 0
    }
    Rectangle {
        visible: root.activeFocus
        anchors.fill: parent
        anchors.margins: -5
        radius: root.corner + 5
        color: "transparent"
        border.width: 2
        border.color: "#F8F8FF"
    }

    HoverHandler { id: hover; enabled: root.interactive; cursorShape: root.enabled_ ? Qt.PointingHandCursor : Qt.ArrowCursor }
    TapHandler { enabled: root.interactive && root.enabled_; onTapped: root.clicked() }
}
