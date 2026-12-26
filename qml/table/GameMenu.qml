import QtQuick
import "../../board/pegs.mjs" as Pegs
import "../../engine/record.mjs" as Record

// The menu: what a new game will be, where the trail runs, which pegs,
// the switches, how to play, and how the person has done so far. It scrolls when the
// window is too short for all of it.
Rectangle {
    id: menu

    property int length: 1
    property string level: "steady"
    property string place: "forest"
    property string pegStyle: "boots"
    property bool fateOn: true
    property var record: Record.newRecord()
    property string ending: ""         // what Start would put an end to, if anything
    signal start(int length, string level)
    signal placeChosen(string place)
    signal pegChosen(string style)
    signal fateToggled(bool on)
    property bool advice: true
    signal adviceToggled(bool on)
    property string sound: "table"
    signal soundChosen(string sound)
    property real size: 1
    signal sizeChosen(real size)
    property bool guide: false
    signal guideToggled(bool on)
    signal rulesAsked()
    signal closed()

    color: Qt.rgba(20 / 255, 20 / 255, 20 / 255, 0.92)
    radius: 12
    implicitHeight: body.implicitHeight + 24
    Accessible.role: Accessible.Dialog
    Accessible.name: "Menu"
    Keys.onEscapePressed: closed()

    // Taps on the menu stay on the menu.
    MouseArea { anchors.fill: parent }

    // Brings whatever Tab lands on into view.
    readonly property Item focused: Window.activeFocusItem
    onFocusedChanged: {
        for (let i = focused; i; i = i.parent) {
            if (i !== body) continue;
            const y = focused.mapToItem(body, 0, 0).y;
            const top = y - 24, bottom = y + focused.height + 24;
            if (top < scroller.contentY) scroller.contentY = Math.max(0, top);
            else if (bottom > scroller.contentY + scroller.height)
                scroller.contentY = Math.max(0, Math.min(scroller.contentHeight, bottom) - scroller.height);
            return;
        }
    }

    component Heading: Text {
        topPadding: 14
        bottomPadding: 8
        color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
        font.pixelSize: 12
        font.weight: Font.DemiBold
        font.capitalization: Font.AllUppercase
        font.letterSpacing: 0.7
    }
    component Option: PillButton {
        option: true
        pillHeight: 36
        fontSize: 13
    }
    // A switch with what it does beside it.
    component Choice: Item {
        id: choice
        property string title: ""
        property string about: ""
        property bool on: false
        property color tint: Qt.rgba(248 / 255, 248 / 255, 1, 0.5)
        signal toggled()
        width: parent.width
        height: Math.max(words.implicitHeight, 28) + 16
        Column {
            id: words
            y: 14
            width: parent.width - 58
            Text { text: choice.title; color: "#F8F8FF"; font.pixelSize: 14 }
            Text {
                width: parent.width
                wrapMode: Text.WordWrap
                text: choice.about
                color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
                font.pixelSize: 12
            }
        }
        Rectangle {
            id: toggle
            anchors.right: parent.right
            y: 14
            width: 46
            height: 28
            radius: 14
            color: choice.on ? choice.tint : "#3a3a3a"
            Accessible.role: Accessible.CheckBox
            Accessible.name: choice.title
            Accessible.description: choice.about
            Accessible.checkable: true
            Accessible.checked: choice.on
            Accessible.onToggleAction: choice.toggled()
            Accessible.onPressAction: choice.toggled()
            activeFocusOnTab: true
            Keys.onSpacePressed: choice.toggled()
            Keys.onReturnPressed: choice.toggled()
            Rectangle {
                x: choice.on ? 21 : 3
                y: 3
                width: 22
                height: 22
                radius: 11
                color: "#F8F8FF"
                Behavior on x { NumberAnimation { duration: 160; easing.type: Easing.OutCubic } }
            }
            Rectangle {
                visible: toggle.activeFocus
                anchors.fill: parent; anchors.margins: -4; radius: 18
                color: "transparent"; border.width: 2; border.color: "#F8F8FF"
            }
            TapHandler { onTapped: choice.toggled() }
        }
    }
    component Divider: Rectangle { width: parent.width; height: 1; color: Qt.rgba(248 / 255, 248 / 255, 1, 0.14) }

    Flickable {
        id: scroller
        anchors.fill: parent
        contentHeight: body.implicitHeight + 24
        boundsBehavior: Flickable.StopAtBounds
        clip: true

        Column {
            id: body
            x: 16
            y: 8
            width: scroller.width - 32
            spacing: 0

            Heading { text: "New game" }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: [[1, "Single"], [3, "Best of 3"], [5, "Best of 5"], [7, "Best of 7"]]
                    Option {
                        required property var modelData
                        text: modelData[1]
                        pressedOn: menu.length === modelData[0]
                        onClicked: menu.length = modelData[0]
                    }
                }
            }
            Item { width: 1; height: 10 }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: [["easy", "Easy"], ["steady", "Steady"], ["sharp", "Sharp"]]
                    Option {
                        required property var modelData
                        text: modelData[1]
                        pressedOn: menu.level === modelData[0]
                        onClicked: menu.level = modelData[0]
                    }
                }
            }
            Item { width: 1; height: 10 }
            PillButton {
                width: parent.width
                primary: true
                text: "Start"
                onClicked: menu.start(menu.length, menu.level)
            }
            Text {
                visible: menu.ending !== ""
                width: parent.width
                topPadding: 8
                horizontalAlignment: Text.AlignHCenter
                wrapMode: Text.WordWrap
                text: menu.ending
                color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
                font.pixelSize: 12
            }
            Item { width: 1; height: 16 }
            Divider {}

            Heading { text: "Trail" }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: [["forest", "Forest"], ["autumn", "Autumn"], ["winter", "Winter"]]
                    Option {
                        required property var modelData
                        text: modelData[1]
                        pressedOn: menu.place === modelData[0]
                        onClicked: menu.placeChosen(modelData[0])
                    }
                }
            }
            Heading { text: "Pegs" }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: Pegs.PEG_STYLES
                    Rectangle {
                        id: tile
                        required property string modelData
                        readonly property bool chosen: Pegs.styleOf(menu.pegStyle) === modelData
                        width: Math.floor((parent.width - 18) / 4)
                        height: picture.height + tileName.implicitHeight + 10
                        radius: 12
                        color: chosen ? Qt.rgba(248 / 255, 248 / 255, 1, 0.24) : tileHover.hovered ? "#333333" : "#242424"
                        Behavior on color { ColorAnimation { duration: 140 } }
                        Image {
                            id: picture
                            y: 2
                            width: parent.width
                            height: Math.round(width * 7 / 9)
                            source: "../../pegs/" + tile.modelData + ".png"
                            mipmap: true
                        }
                        Text {
                            id: tileName
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: picture.height + 3
                            text: Pegs.PEG_NAMES[tile.modelData]
                            color: "#F8F8FF"
                            font.pixelSize: 12
                        }
                        Rectangle {
                            visible: tile.activeFocus
                            anchors.fill: parent
                            anchors.margins: -3
                            radius: 14
                            color: "transparent"
                            border.width: 2
                            border.color: "#F8F8FF"
                        }
                        Accessible.role: Accessible.RadioButton
                        Accessible.name: tileName.text
                        Accessible.checkable: true
                        Accessible.checked: chosen
                        Accessible.onPressAction: menu.pegChosen(modelData)
                        activeFocusOnTab: true
                        Keys.onReturnPressed: menu.pegChosen(modelData)
                        Keys.onEnterPressed: menu.pegChosen(modelData)
                        Keys.onSpacePressed: menu.pegChosen(modelData)
                        HoverHandler { id: tileHover; cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: menu.pegChosen(tile.modelData) }
                    }
                }
            }
            Heading { text: "Sound" }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: [["off", "Off"], ["table", "Cards and pegs"], ["woods", "Cards, pegs and woods"]]
                    Option {
                        required property var modelData
                        text: modelData[1]
                        pressedOn: menu.sound === modelData[0]
                        onClicked: menu.soundChosen(modelData[0])
                    }
                }
            }
            Heading { text: "Text and buttons" }
            Flow {
                width: parent.width
                spacing: 6
                Repeater {
                    model: [[1, "Normal"], [1.25, "Large"], [1.5, "Larger"]]
                    Option {
                        required property var modelData
                        text: modelData[1]
                        pressedOn: menu.size === modelData[0]
                        onClicked: menu.sizeChosen(modelData[0])
                    }
                }
            }
            Item { width: 1; height: 16 }
            Divider {}

            Choice {
                title: "Fate meter"
                about: "Fills on bad luck, and the fuller it is, the kinder some cuts are. When it's full, call on it for the best card."
                tint: "#C49BFF"
                on: menu.fateOn
                onToggled: menu.fateToggled(!menu.fateOn)
            }
            Choice {
                title: "Advice"
                about: "Hints when you ask, and after the count, how your crib cards compare."
                on: menu.advice
                onToggled: menu.adviceToggled(!menu.advice)
            }
            Choice {
                title: "Guide"
                about: "For a first game: explains each moment the first time it comes up."
                on: menu.guide
                onToggled: menu.guideToggled(!menu.guide)
            }
            Item { width: 1; height: 12 }
            PillButton {
                width: parent.width
                text: "How to play"
                onClicked: menu.rulesAsked()
            }

            // How it has gone, a line for each opponent met.
            Column {
                visible: Record.gamesPlayed(menu.record) > 0
                width: parent.width
                spacing: 4
                topPadding: 12
                Divider {}
                Heading { text: "Your record" }
                Repeater {
                    model: [["easy", "Easy"], ["steady", "Steady"], ["sharp", "Sharp"]]
                    Item {
                        required property var modelData
                        readonly property var line: menu.record.levels[modelData[0]]
                        visible: line.won + line.lost > 0
                        width: parent.width
                        height: 22
                        Accessible.role: Accessible.StaticText
                        Accessible.name: modelData[1] + ": " + tallied.text
                        Text { text: modelData[1]; color: "#F8F8FF"; font.pixelSize: 14 }
                        Text {
                            id: tallied
                            anchors.right: parent.right
                            text: parent.line.won + " won, " + parent.line.lost + " lost"
                                + (parent.line.streak > 1 ? ", " + parent.line.streak + " in a row" : "")
                            color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
                            font.pixelSize: 14
                        }
                    }
                }
                Text {
                    visible: menu.record.shown > 0
                    topPadding: 4
                    text: "Best hand " + menu.record.best + ", average "
                        + (menu.record.shownPoints / Math.max(1, menu.record.shown)).toFixed(1)
                    color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
                    font.pixelSize: 12
                }
                Text {
                    visible: menu.advice && menu.record.throws > 0
                    text: "Good choices for the crib: " + menu.record.goodThrows + " of " + menu.record.throws
                    color: Qt.rgba(248 / 255, 248 / 255, 1, 0.66)
                    font.pixelSize: 12
                }
            }
        }
    }

    // A thin bar down the side while there is more to scroll to.
    Rectangle {
        visible: scroller.contentHeight > scroller.height + 1
        anchors.right: parent.right
        anchors.rightMargin: 4
        width: 4
        radius: 2
        y: 8 + scroller.visibleArea.yPosition * (menu.height - 16)
        height: scroller.visibleArea.heightRatio * (menu.height - 16)
        color: Qt.rgba(248 / 255, 248 / 255, 1, 0.24)
    }
}
