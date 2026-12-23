import QtQuick

// The colours and sizes the table's panels share, from the prototype.
QtObject {
    readonly property color piano: "#141414"
    readonly property color ghost: "#F8F8FF"
    readonly property color ghostSoft: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
    readonly property color glass: Qt.rgba(20 / 255, 20 / 255, 20 / 255, 0.72)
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
