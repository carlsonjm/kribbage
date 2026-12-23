import QtQuick
import "../../engine/guide.mjs" as Guide
import "../../engine/words.mjs" as Words

// How to play, on one page: the rules, the points, and a hand counted line
// by line by the same scoring the game uses.
Rectangle {
    id: page

    property var inWords: function (cards) { return ""; }
    property var lineName: function (line) { return ""; }
    property real detail: 1
    property string place: "forest"
    signal guideMe()
    signal closed()

    color: Qt.rgba(20 / 255, 20 / 255, 20 / 255, 0.96)
    radius: 12
    Accessible.role: Accessible.Dialog
    Accessible.name: "How to play"

    Style { id: theme }

    // Taps on the page stay on the page.
    MouseArea { anchors.fill: parent }

    Keys.onPressed: (event) => {
        event.accepted = true;
        const page = scroller.height - 60;
        if (event.key === Qt.Key_Escape || event.key === Qt.Key_F1) closed();
        else if (event.key === Qt.Key_Down) scroller.by(60);
        else if (event.key === Qt.Key_Up) scroller.by(-60);
        else if (event.key === Qt.Key_PageDown || event.key === Qt.Key_Space) scroller.by(page);
        else if (event.key === Qt.Key_PageUp) scroller.by(-page);
        else if (event.key === Qt.Key_Home) scroller.by(-scroller.contentHeight);
        else if (event.key === Qt.Key_End) scroller.by(scroller.contentHeight);
        else event.accepted = false;
    }
    onVisibleChanged: if (visible) { scroller.contentY = 0; forceActiveFocus(); }

    // A line of a table: what it is, and what it brings.
    component Entry: Item {
        id: entry
        property string label: ""
        property string cards: ""
        property string value: ""
        width: parent.width
        height: Math.max(26, name.implicitHeight + 8)
        Accessible.role: Accessible.StaticText
        Accessible.name: Words.spoken(label + ", " + (cards ? cards + ", " : "") + value)
        Text {
            id: name
            anchors.verticalCenter: parent.verticalCenter
            width: entry.cards ? 90 : parent.width - 80
            wrapMode: Text.WordWrap
            text: entry.label
            color: theme.ghost
            font.pixelSize: 14
        }
        Text {
            x: 90
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.StyledText
            text: entry.cards
            font.pixelSize: 14
        }
        Text {
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            text: entry.value
            color: theme.ghost
            font.pixelSize: 14
            font.weight: Font.DemiBold
        }
        Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1; color: theme.line }
    }

    Item {
        id: top
        x: 24
        width: parent.width - 48
        height: 64
        Text {
            anchors.verticalCenter: parent.verticalCenter
            text: "How to play"
            color: theme.ghost
            font.pixelSize: 22
            font.weight: Font.DemiBold
        }
        PillButton {
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            pillHeight: 36; fontSize: 13
            text: "Close"
            onClicked: page.closed()
        }
    }

    Flickable {
        id: scroller
        anchors.top: top.bottom
        anchors.bottom: parent.bottom
        width: parent.width
        contentHeight: body.implicitHeight + 24
        boundsBehavior: Flickable.StopAtBounds
        clip: true
        function by(dy) { contentY = Math.max(0, Math.min(Math.max(0, contentHeight - height), contentY + dy)); }

        Column {
            id: body
            x: 24
            width: scroller.width - 48
            spacing: 24

            Repeater {
                model: Guide.rules()
                Column {
                    id: section
                    required property var modelData
                    width: body.width
                    spacing: 8
                    Text {
                        text: section.modelData.title
                        color: theme.ghost
                        font.pixelSize: 16
                        font.weight: Font.DemiBold
                        Accessible.role: Accessible.Heading
                        Accessible.name: text
                    }
                    Text {
                        width: parent.width
                        wrapMode: Text.WordWrap
                        text: section.modelData.text
                        Accessible.role: Accessible.StaticText
                        Accessible.name: text
                        color: theme.ghostSoft
                        font.pixelSize: 14
                        lineHeight: 1.25
                    }
                    // The hand counted, the starter set a little apart.
                    Row {
                        visible: !!section.modelData.hand
                        topPadding: 4
                        bottomPadding: 12
                        spacing: 8
                        Repeater {
                            model: section.modelData.hand || []
                            Card { required property var modelData; card: modelData; cardWidth: 56; detail: page.detail; place: page.place }
                        }
                        Item { width: 12; height: 1 }
                        Card { visible: !!section.modelData.starter; card: section.modelData.starter || null; cardWidth: 56; detail: page.detail; place: page.place }
                    }
                    Column {
                        width: parent.width
                        Repeater {
                            model: section.modelData.points || []
                            Entry { required property var modelData; label: modelData[0]; value: modelData[1] }
                        }
                        Repeater {
                            model: section.modelData.lines || []
                            Entry {
                                required property var modelData
                                label: page.lineName(modelData)
                                cards: page.inWords(modelData.cards)
                                value: modelData.points
                            }
                        }
                    }
                }
            }
            PillButton {
                primary: true
                text: "Show me as I play"
                onClicked: page.guideMe()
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
        y: scroller.y + scroller.visibleArea.yPosition * (scroller.height - 8)
        height: scroller.visibleArea.heightRatio * (scroller.height - 8)
        color: theme.pressed
    }
}
