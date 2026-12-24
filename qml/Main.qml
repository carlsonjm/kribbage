import QtQuick
import org.kde.config as KConfig
import org.kde.kirigami as Kirigami
import "qrc:/goodinput/topbar"

// The window. Everything inside is the game screen (GameView.qml), and the
// window's own bar floats over it in place of the desktop's title bar.
Kirigami.ApplicationWindow {
    id: window
    title: "Kribbage"
    // The first time, as large as was drawn for or as the screen has room for.
    // After that it opens at the size it was left.
    width: Math.min(1440, Math.round(Screen.desktopAvailableWidth * 0.94))
    height: Math.min(820, Math.round(Screen.desktopAvailableHeight * 0.94))
    // A later change of screen is no reason to resize it.
    Component.onCompleted: { width = width; height = height; }
    minimumWidth: 720
    minimumHeight: 560
    color: "#141414"
    flags: Qt.Window | Qt.FramelessWindowHint

    GameView {
        width: parent.width / zoom
        height: parent.height / zoom
        // Plasma's "animation speed" at its slowest turns flights and the deal off.
        reducedMotion: Kirigami.Units.longDuration <= 1
        focus: true
        bar: headerRoom
        // Finds the window through the item it sits in.
        KConfig.WindowStateSaver { configGroupName: "Window" }
    }

    TopBar {
        z: 2
        window: window
        icon: "qrc:/packaging/co.goodinput.Kribbage.svg"
        // The header says the name.
        name: window.title
        named: false
        ink: "#F8F8FF"
        ground: "transparent"
        Item { id: headerRoom; anchors.fill: parent }
    }
}
