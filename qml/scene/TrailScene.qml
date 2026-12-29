import QtQuick
import QtQuick3D
import QtQuick3D.Helpers
import co.goodinput.Kribbage.Mesh
import "../../board/trail.mjs" as Trail
import "../../board/scene.mjs" as Scene
import "../../board/ground.mjs" as Ground
import "../../board/camera.mjs" as Camera

// The trail in 3D: rolling ground with the trail painted on it, trees,
// signs, a little life, and the four pegs. The camera rests on a point of
// the trail and, to reach one out of view, lifts, pans and settles.
View3D {
    id: view

    property string place: "forest"
    property string pegStyle: "brass"
    // Holes of each player's front and back peg.
    property var fronts: [0, 0]
    property var backs: [0, 0]
    // Off when the person asks for less motion: no drifting, no flights.
    property bool reducedMotion: false

    // Where the camera rests, in world units, and how far it has lifted.
    property real camX: 0
    property real camY: 0
    property real lift: 0
    readonly property real ahead: 150
    readonly property real pitch: Camera.PITCH
    readonly property real baseR: {
        const hfov = 2 * Math.atan(Math.tan(camera.fieldOfView * Math.PI / 360) * width / Math.max(1, height));
        return Math.max(700, Math.min(2000, 520 / Math.tan(hfov / 2)));
    }
    readonly property var look: Trail.PLACES[place]

    // How many dots the trail is drawn with (board/camera.mjs). A new size
    // means new pictures for the graphics chip to draw into, hundreds of
    // megabytes on a large screen. So while a window is being resized they
    // are made at most ten times a second, and stretched in between.
    readonly property real density: (Window.window ? Window.window.devicePixelRatio : 0) || Screen.devicePixelRatio
    property size drawn: Qt.size(1, 1)
    explicitTextureWidth: drawn.width
    explicitTextureHeight: drawn.height
    onDensityChanged: redraw()
    function redraw() {
        if (sized.running) return;
        const d = Camera.drawSize(width, height, density);
        if (d.width === drawn.width && d.height === drawn.height) return;
        drawn = Qt.size(d.width, d.height);
        Qt.callLater(sized.start);          // once width and height are both in
    }
    Timer {
        id: sized
        interval: 100
        onTriggered: view.redraw()
    }

    // Two clocks, in milliseconds, and neither runs without a reason: every
    // tick redraws the whole trail, which costs battery.
    //
    // `now` times the game: pegs, flights, waits. It runs at the screen's own
    // pace while something is under way (`busy`, or a flight or hop here).
    property real now: 0
    property bool busy: false
    property real hopsEnd: -1
    readonly property bool ticking: busy || flight.running || now < hopsEnd
    FrameAnimation {
        running: view.ticking
        onTriggered: {
            view.now += frameTime * 1000;
            if (view.alive) view.lifeTime += frameTime * 1000;
        }
    }
    // `lifeTime` is for the fire and the animals. With nothing
    // else going on it ticks gently, only while one of them is in the
    // picture and the window is the one in use.
    property real lifeTime: 0
    readonly property bool alive: !reducedMotion && visible && Window.active && Window.visibility !== Window.Minimized
    property var lifeSeen: [true, true, true]
    Timer {
        interval: 33
        repeat: true
        running: view.alive && !view.ticking && view.lifeSeen.indexOf(true) >= 0
        onTriggered: view.lifeTime += interval
    }
    // Which of the fire, the animal and the birds can be seen from here.
    function survey() {
        lifeSeen = Trail.ambientSpots().map(function (at, i) {
            const reach = i === 2 ? 220 : 40, top = i === 2 ? 210 : 150;
            const corners = [[-reach, 0], [reach, 0], [-reach, top], [reach, top]].map(function (c) { return project(at.x + c[0], at.y, c[1]); });
            const xs = corners.map(function (p) { return p.x; }), ys = corners.map(function (p) { return p.y; });
            return Math.max.apply(null, xs) > 0 && Math.min.apply(null, xs) < width
                && Math.max.apply(null, ys) > 0 && Math.min.apply(null, ys) < height;
        });
    }
    onCamXChanged: if (!flight.running) Qt.callLater(survey)
    onCamYChanged: if (!flight.running) Qt.callLater(survey)
    onWidthChanged: { redraw(); Qt.callLater(survey); }
    onHeightChanged: { redraw(); Qt.callLater(survey); }

    camera: camera
    environment: ExtendedSceneEnvironment {
        backgroundMode: SceneEnvironment.Color
        clearColor: view.look.sky
        antialiasingMode: SceneEnvironment.MSAA
        antialiasingQuality: SceneEnvironment.High
        tonemapMode: SceneEnvironment.TonemapModeFilmic
        exposure: view.look.exposure * 0.8
        colorAdjustmentsEnabled: true
        adjustmentSaturation: view.look.saturation
        adjustmentContrast: view.look.contrast
        vignetteEnabled: true
        vignetteStrength: 30
        vignetteRadius: 0.12
        fog: Fog {
            enabled: true
            color: view.look.fog
            depthEnabled: true
            depthNear: view.radius * 0.95
            depthFar: view.radius * 2.6
            depthCurve: 1
        }
    }
    readonly property color hemi: look.hemiSky
    readonly property real radius: baseR * (1 + lift * 1.7)

    PerspectiveCamera {
        id: camera
        fieldOfView: Camera.FOV
        clipNear: 10
        clipFar: 9000
        readonly property real tz: view.camY + view.ahead
        position: Qt.vector3d(view.camX, Math.sin(view.pitch * Math.PI / 180) * view.radius,
                              tz + Math.cos(view.pitch * Math.PI / 180) * view.radius)
        eulerRotation.x: -view.pitch
    }

    // The sun, low in the south-west, and the sky's light from all round.
    DirectionalLight {
        id: sun
        color: view.look.sun
        brightness: view.look.sunI * 0.85
        ambientColor: Qt.rgba(view.hemi.r * view.look.hemiI * 0.8, view.hemi.g * view.look.hemiI * 0.8, view.hemi.b * view.look.hemiI * 0.8, 1)
        castsShadow: true
        shadowMapQuality: Light.ShadowMapQualityHigh
        shadowFactor: 85
        shadowBias: 6
        pcfFactor: 4
        softShadowQuality: Light.PCF8
        // Pointing from (-500, 1100, 300) towards (0, 0, -150).
        eulerRotation: Qt.vector3d(-62, -48, 0)
    }
    DirectionalLight {
        // The sky's colour from above, faintly, for the hemisphere fill.
        color: view.look.hemiSky
        brightness: view.look.hemiI * 0.3
        eulerRotation.x: -90
    }

    // ---- The ground.
    Model {
        id: groundModel
        receivesShadows: true
        geometry: MeshGeometry { id: groundMesh }
        materials: PrincipledMaterial {
            roughness: 1
            baseColorMap: Texture {
                generateMipmaps: true
                mipFilter: Texture.Linear
                sourceItem: Canvas {
                    id: groundCanvas
                    width: 3250
                    height: 3500
                    renderTarget: Canvas.Image
                    onPaint: Ground.paint(getContext("2d"), view.place, width / Trail.WORLD.w)
                }
            }
        }
    }
    // A wide skirt beyond the board so the horizon never shows an edge.
    Model {
        source: "#Rectangle"
        position: Qt.vector3d(Trail.WORLD.w / 2, -140, Trail.WORLD.h / 2)
        eulerRotation.x: -90
        scale: Qt.vector3d(200, 200, 1)
        materials: PrincipledMaterial { baseColor: view.look.ground; roughness: 1 }
    }
    Model {
        visible: !!view.look.water
        receivesShadows: true
        y: -13
        geometry: MeshGeometry { id: lakeMesh }
        materials: PrincipledMaterial { vertexColorsEnabled: true; roughness: 0.28; specularAmount: 0.7 }
    }
    // Holes, and the grass, flowers, leaves and pebbles.
    Model {
        receivesShadows: true
        castsShadows: false
        geometry: MeshGeometry { id: holeMesh }
        materials: PrincipledMaterial { vertexColorsEnabled: true; roughness: 1; specularAmount: 0 }
    }
    Model {
        receivesShadows: true
        castsShadows: false
        geometry: MeshGeometry { id: growthMesh }
        materials: PrincipledMaterial { vertexColorsEnabled: true; roughness: 1; specularAmount: 0.2 }
    }

    // ---- Trees, bushes and rocks: one mesh per kind.
    property var stands: []
    Repeater3D {
        model: view.stands.length
        delegate: Model {
            required property int index
            readonly property var modelData: view.stands[index]
            castsShadows: true
            receivesShadows: true
            geometry: MeshGeometry { vertices: modelData.vertices.buffer }
            materials: PrincipledMaterial { vertexColorsEnabled: true; roughness: 0.9 }
        }
    }

    // ---- Trail markers at each quarter, the skunk boards, and what waits at the finish.
    Repeater3D {
        model: Trail.signs()
        delegate: Node {
            id: sign
            required property var modelData
            readonly property color board: modelData.sub ? "#1b1b1b" : view.place === "winter" ? "#7b6248" : "#7a5c3c"
            position: Qt.vector3d(modelData.x, Trail.heightAt(view.place, modelData.x, modelData.y), modelData.y)
            Model {
                source: "#Cube"; y: 26; z: -1; scale: Qt.vector3d(0.05, 0.52, 0.05); castsShadows: true   // behind the words
                materials: PrincipledMaterial { baseColor: sign.board; roughness: 0.9 }
            }
            Model {
                source: "#Cube"; y: 52; scale: Qt.vector3d(0.52, 0.26, 0.04); castsShadows: true
                materials: PrincipledMaterial { baseColor: sign.board; roughness: 0.9 }
            }
            Model {
                source: "#Rectangle"; y: 52; z: 2.05; scale: Qt.vector3d(0.52, 0.26, 1)
                materials: PrincipledMaterial {
                    roughness: 0.9
                    baseColorMap: Texture {
                        sourceItem: Rectangle {
                            width: 256; height: 128
                            color: sign.board
                            Column {
                                visible: !sign.modelData.sub
                                anchors.fill: parent
                                spacing: 0
                                Repeater {
                                    model: 6
                                    Item { width: 256; height: 20; Rectangle { y: 16; width: 256; height: 4; color: Qt.rgba(0, 0, 0, 0.18) } }
                                }
                            }
                            Rectangle { visible: !!sign.modelData.sub; y: 58; width: 256; height: 10; color: "#F8F8FF" }
                            Text {
                                anchors.horizontalCenter: parent.horizontalCenter
                                y: sign.modelData.sub ? 6 : 26
                                text: sign.modelData.text
                                color: "#F8F8FF"
                                font.pixelSize: sign.modelData.sub ? 46 : 66
                                font.weight: Font.DemiBold
                            }
                            Text {
                                visible: !!sign.modelData.sub
                                anchors.horizontalCenter: parent.horizontalCenter
                                y: 76
                                text: sign.modelData.sub
                                color: "#F8F8FF"
                                font.pixelSize: 33
                                font.weight: Font.DemiBold
                            }
                        }
                    }
                }
            }
        }
    }
    Finish {
        readonly property var at: Trail.finishSpot()
        style: view.pegStyle
        position: Qt.vector3d(at.x, Trail.heightAt(view.place, at.x, at.y) - 1, at.y)
    }

    // ---- Life along the trail.
    Ambient {
        place: view.place
        now: view.lifeTime
        still: view.reducedMotion
        seen: view.lifeSeen
    }

    // ---- Pegs: a front and a back peg for each player.
    property var units: [[frontYou, backYou], [frontThem, backThem]]
    component Peg: PegUnit {
        property int hole: 0
        property real nudge: 0
        // A hop in progress: from which hole, since when, for how long, how high.
        property int from: 0
        property real hopAt: -1e9
        property real hopFor: 1
        property real high: 20
        air: { const t = (view.now - hopAt) / hopFor; return t >= 0 && t < 1 ? t : 0; }
        readonly property bool aloft: air > 0 || view.now === hopAt
        readonly property var here: spot(hole)
        readonly property var there: spot(from)
        readonly property real along: aloft ? air : 1
        readonly property real px: there.x + (here.x - there.x) * along + nudge
        readonly property real pz: there.y + (here.y - there.y) * along
        function spot(k) {
            const h = Trail.holeAt(player, k), n = Trail.holeAt(player, k < 121 ? k + 1 : 120), way = k < 121 ? 1 : -1;
            // Turned the way the trail runs, but never so far that its face is lost.
            return { x: h.x, y: h.y, turn: (n.x - h.x) * way / (Math.hypot(n.x - h.x, n.y - h.y) || 1) * 38 };
        }
        style: view.pegStyle
        blinking: front && view.blink === player + 1
        eulerRotation.y: there.turn + (here.turn - there.turn) * along
        position: Qt.vector3d(px, Trail.heightAt(view.place, px, pz) - 1 + arc * high, pz)
    }
    // While a player pegs, their back peg wakes and climbs past the front.
    property var moving: [false, false]
    Peg { id: frontYou; player: 0; front: true; hole: view.fronts[0] }
    Peg { id: backYou; player: 0; front: view.moving[0]; hole: view.backs[0]; nudge: view.backs[0] === view.fronts[0] && !view.moving[0] ? -46 : 0 }
    Peg { id: frontThem; player: 1; front: true; hole: view.fronts[1]; nudge: view.fronts[1] ? 0 : 22 }
    Peg { id: backThem; player: 1; front: view.moving[1]; hole: view.backs[1]; nudge: view.backs[1] === view.fronts[1] && !view.moving[1] ? -24 : 0 }

    // A blink now and then from a front peg that has eyes: two frames drawn
    // every few seconds, and none while the window is out of use.
    property int blink: 0              // 1 for you, 2 for the computer
    Timer {
        interval: view.blink ? 130 : 3800
        repeat: true
        running: view.alive && ["frogs", "birds", "toadstools"].indexOf(view.pegStyle) >= 0
        onRunningChanged: view.blink = 0
        onTriggered: { view.blink = view.blink ? 0 : last; if (!view.blink) last = 3 - last; }
        property int last: 1
    }

    // ---- Building a place.
    function build() {
        const g = Scene.ground(place);
        groundMesh.indices = g.indices.buffer;
        groundMesh.vertices = g.vertices.buffer;
        stands = Scene.forest(place);
        holeMesh.vertices = Scene.holes(place).vertices.buffer;
        growthMesh.vertices = Scene.undergrowth(place).vertices.buffer;
        if (look.water && !lakeMesh.vertices.byteLength) lakeMesh.vertices = Scene.lake().vertices.buffer;
        groundCanvas.requestPaint();
        Qt.callLater(survey);
    }
    onPlaceChanged: build()
    Component.onCompleted: build()

    // ---- The camera.
    // Where a point of the board lands on screen; `up` lifts it off the ground.
    function project(x, y, up) {
        return mapFrom3DScene(Qt.vector3d(x, Trail.heightAt(place, x, y) + (up || 0), y));
    }
    // Where to look for a peg to go along a path of points (board/camera.mjs).
    // `covers` lists the panels over the trail, in this item's own points.
    function framesFor(path, back, rival, covers) {
        return Camera.frames(path, back, rival, function (at, pt) {
            return Camera.clear({ x: at ? at.x : camX, z: (at ? at.y : camY) + ahead, r: baseR, width: width, height: height },
                                pt, Trail.heightAt(place, pt.x, pt.y), covers);
        });
    }
    function rest(pt) {
        flight.stop();
        camX = pt.x; camY = pt.y; lift = 0;
    }
    // Flies to a point of the board. Calls `done(moved)` when it settles.
    function lookAt(pt, done) {
        const dist = Math.hypot(pt.x - camX, pt.y - camY);
        if (!flight.running && dist < 4) { if (done) done(false); return; }
        if (reducedMotion) { rest(pt); if (done) done(true); return; }
        flight.finish(false);
        flight.fromX = camX; flight.fromY = camY; flight.toX = pt.x; flight.toY = pt.y;
        flight.peak = Math.min(0.55, dist / 2200);
        flight.duration = Math.max(800, Math.min(1900, 600 + dist * 0.9));
        flight.done = done || null;
        flight.t0 = now;
        lifeSeen = [true, true, true];      // until it lands and looks round
        flight.running = true;
    }
    FrameAnimation {
        id: flight
        property real fromX; property real fromY; property real toX; property real toY
        property real peak; property real duration: 1000; property real t0
        property var done: null
        function finish(moved) {
            running = false;
            view.survey();
            const d = done; done = null;
            if (d) d(moved);
        }
        onTriggered: {
            const t = Math.min(1, (view.now - t0) / duration);
            const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            view.camX = fromX + (toX - fromX) * e;
            view.camY = fromY + (toY - fromY) * e;
            view.lift = peak * Math.sin(Math.PI * t);
            if (t >= 1) { view.lift = 0; finish(true); }
        }
    }

    // ---- Moving pegs. The back peg leapfrogs the front one, hole by hole.
    function setPegs(player, front, back) {
        const f = fronts.slice(), b = backs.slice(), m = moving.slice();
        f[player] = front; b[player] = back; m[player] = false;
        fronts = f; backs = b; moving = m;
    }
    // One hop forward for the climbing peg, to `hole`, taking `ms`. It clears
    // its partner with the highest hop of all.
    function stepBack(player, hole, ms) {
        const unit = units[player][1], before = backs[player];
        const b = backs.slice(), m = moving.slice();
        b[player] = hole; m[player] = true;
        unit.from = before;
        unit.step = !unit.step;
        unit.high = before < fronts[player] && hole > fronts[player] ? 58 : pegStyle === "frogs" || pegStyle === "birds" ? 26 : 13;
        unit.hopFor = Math.max(1, ms);
        unit.hopAt = now;
        backs = b; moving = m;
        hopsEnd = now + ms;
    }
}
