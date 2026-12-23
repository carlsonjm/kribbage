import QtQuick
import QtQuick3D
import "../qml/scene"
import "../board/pegs.mjs" as Pegs

// Draws the pictures of the pegs in the menu into pegs/, one for each set:
//   xvfb-run -a python3 tools/scenerun.py tools/PegPictures.qml x.png 0
// In front the peg in the lead, behind it the one that waits.
Window {
    id: window
    signal finished()
    width: 1200
    height: 600
    visible: true
    color: "#444"
    property int left: Pegs.PEG_STYLES.length
    Grid {
        columns: 4
        Repeater {
            id: views
            model: Pegs.PEG_STYLES
            View3D {
                id: view
                required property string modelData
                width: 288
                height: 224
                environment: SceneEnvironment { backgroundMode: SceneEnvironment.Transparent; antialiasingMode: SceneEnvironment.MSAA; antialiasingQuality: SceneEnvironment.VeryHigh }
                PerspectiveCamera {
                    position: Qt.vector3d(2, 178, 262)
                    eulerRotation.x: -30
                    fieldOfView: 20
                }
                DirectionalLight { eulerRotation: Qt.vector3d(-50, -35, 0); brightness: 1.35; color: "#fff0d8"; ambientColor: "#6a7078"; castsShadow: true }
                PegUnit { style: view.modelData; ringed: false; player: 0; front: true; position: Qt.vector3d(24, 0, 12); eulerRotation.y: 14 }
                PegUnit { style: view.modelData; player: 0; front: false; position: Qt.vector3d(-27, 0, -14); eulerRotation.y: 22 }
            }
        }
    }
    Timer {
        running: true
        interval: 900
        onTriggered: { for (let i = 0; i < views.count; i++) {
            const v = views.itemAt(i);
            v.grabToImage(function (shot) {
                shot.saveToFile(Qt.resolvedUrl("../pegs/" + v.modelData + ".png").toString().replace("file://", ""));
                if (!--window.left) window.finished();
            });
        } }
    }
}
