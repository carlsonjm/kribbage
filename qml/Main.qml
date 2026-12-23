import QtQuick
import org.kde.config as KConfig
import org.kde.kirigami as Kirigami

// The window. Everything inside is the game screen (GameView.qml), built
// to the approved prototype in design/trail-prototype.html.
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

    GameView {
        width: parent.width / zoom
        height: parent.height / zoom
        // Plasma's "animation speed" at its slowest turns flights and the deal off.
        reducedMotion: Kirigami.Units.longDuration <= 1
        focus: true
        // Finds the window through the item it sits in.
        KConfig.WindowStateSaver { configGroupName: "Window" }
    }
}
