import QtQuick

// The colours the table's panels share.
QtObject {
    readonly property color piano: "#141414"
    readonly property color ghost: "#F8F8FF"
    readonly property color ghostSoft: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
    // Dark glass, with a little of the wood it lies over.
    property string place: "forest"
    readonly property color glass: ({ forest: "#d8101e17", autumn: "#d8251410", winter: "#dc131e36" })[place]
    readonly property color edge: Qt.rgba(1, 1, 1, 0.13)
    readonly property color raised: "#242424"
    readonly property color line: Qt.rgba(248 / 255, 248 / 255, 1, 0.14)
    readonly property color pressed: Qt.rgba(248 / 255, 248 / 255, 1, 0.24)
    readonly property color you: "#C8241C"
    readonly property color them: "#1F5BC8"
    // The same red and blue, light enough to read as words on dark glass.
    readonly property color youText: "#FF8A7A"
    readonly property color themText: "#8DB4FF"
    readonly property color fate: "#C49BFF"
    readonly property color fateFull: "#DCC2FF"
    readonly property color redSuit: "#C2402F"
}
