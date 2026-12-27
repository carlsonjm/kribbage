import QtQuick
import "../qml/scene"
import "../board/camera.mjs" as Camera

// Checks how much the trail asks of the graphics chip, on the real scene:
// how many dots it is drawn with as the window grows to fill a monitor, and
// how often it is given a new picture to draw into while the window is being
// resized. For a monitor of 3840 by 2560 at a scale of 1.75 (it needs Qt 6.11):
//   QT_SCALE_FACTOR=1.75 QSG_RENDER_LOOP=basic xvfb-run -a -s "-screen 0 3840x2560x24" \
//     python3 tools/scenerun.py tools/DrawnSize.qml none 0
Window {
    id: window
    width: 1200
    height: 800
    visible: true

    property int pictures: 0
    property int faults: 0
    function expect(what, ok) {
        console.log(ok ? "PASS" : "FAIL", what);
        if (!ok) faults++;
    }

    // Sized by hand, as the window manager here has no say in it.
    TrailScene {
        id: scene
        width: 1200
        height: 800
        onEffectiveTextureSizeChanged: window.pictures++
    }

    // Everything standing in the scene, hidden while only sizes count: a
    // computer without a graphics chip takes half a second over each picture.
    function show(all) {
        const parts = scene.scene.children;
        for (let i = 0; i < parts.length; i++) if (parts[i].visible !== undefined) parts[i].visible = all;
    }

    SequentialAnimation {
        running: true
        PauseAnimation { duration: 1500 }
        ScriptAction {
            script: {
                const size = scene.effectiveTextureSize, dpr = Screen.devicePixelRatio;
                window.expect("a small window is drawn dot for dot: " + size.width + " x " + size.height,
                              size.width === Math.round(1200 * dpr) && size.height === Math.round(800 * dpr));
                window.show(false);
            }
        }
        PauseAnimation { duration: 500 }
        ScriptAction { script: { window.pictures = 0; drag.began = Date.now(); drag.start(); } }
    }
    // Sixty sizes, one after another, as a hand on the window's edge gives.
    // Small ones, to be quick.
    Timer {
        id: drag
        readonly property int steps: 60
        property int i: 0
        property real began: 0
        interval: 8
        repeat: true
        onTriggered: {
            scene.width = 240 + ++i;
            scene.height = 160 + i;
            if (i < steps) return;
            stop();
            const took = Date.now() - began, most = Math.ceil(took / 100) + 1;
            window.expect(steps + " steps of a resize in " + took + " ms made " + window.pictures + " new pictures, " + most + " at most",
                          window.pictures <= most);
            rested.start();
        }
    }
    Timer {
        id: rested
        interval: 500
        onTriggered: {
            const size = scene.effectiveTextureSize, dpr = Screen.devicePixelRatio;
            window.expect("and settled on the last size: " + size.width + " x " + size.height,
                          Math.abs(size.width - scene.width * dpr) <= 1 && Math.abs(size.height - scene.height * dpr) <= 1);
            window.show(true);
            scene.width = 2194;
            scene.height = 1463;
            filled.start();
        }
    }
    Timer {
        id: filled
        interval: 1500
        onTriggered: {
            const size = scene.effectiveTextureSize, dots = size.width * size.height;
            window.expect("filling the monitor draws no more than a tablet's screen: " + size.width + " x " + size.height,
                          dots <= Camera.MOST_DOTS && dots > Camera.MOST_DOTS * 0.99);
            window.expect("and keeps the picture's shape", Math.abs(size.width / size.height - 2194 / 1463) < 0.002);
            Qt.exit(window.faults ? 1 : 0);
        }
    }
}
