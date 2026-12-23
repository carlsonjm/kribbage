import QtQuick
import QtQuick3D
import co.goodinput.Kribbage.Mesh
import "../../board/pegs.mjs" as Pegs
import "../../board/meshes.mjs" as Meshes

// One peg on the trail, in the chosen set and the player's colour. `front` is
// the one in the lead (or on its way there); the other rests where it stands.
// The shapes are in board/pegs.mjs; how each set moves is here.
Node {
    id: unit

    property int player: 0
    property string style: Pegs.PEG_STYLES[0]
    property bool front: true
    property real air: 0               // 0 on the ground, 1 when a hop lands
    property bool step: false          // left foot, right foot
    property bool blinking: false
    property bool ringed: true         // a ring on the ground under the front one

    readonly property string kind: Pegs.styleOf(style)
    readonly property var tone: Pegs.TONES[player]
    readonly property var parts: Pegs.pegParts(kind, front, player)
    // Up and down again, once a hop.
    readonly property real arc: Math.sin(Math.PI * Math.min(1, air))
    readonly property real side: step ? 1 : -1

    function vec(hex, k) {
        const c = Meshes.linear(hex);
        return Qt.vector3d(c[0] * k, c[1] * k, c[2] * k);
    }

    readonly property var finishes: ({
        paint: paint, brass: brass, tarnish: tarnish, enamel: enamel, glow: glow, soot: soot, halo: halo
    })
    PrincipledMaterial { id: paint; vertexColorsEnabled: true; roughness: 0.62; specularAmount: 0.4 }
    // No sky to reflect, so brass is mostly a warm, glossy colour.
    PrincipledMaterial { id: brass; baseColor: "#edbf62"; metalness: 0.15; roughness: 0.28; specularAmount: 1 }
    PrincipledMaterial { id: tarnish; baseColor: "#9a7b48"; metalness: 0.15; roughness: 0.5 }
    PrincipledMaterial { id: enamel; vertexColorsEnabled: true; roughness: 0.2; emissiveFactor: unit.front ? unit.vec(unit.tone.main, 0.16) : Qt.vector3d(0, 0, 0) }
    PrincipledMaterial { id: glow; baseColor: unit.tone.light; emissiveFactor: unit.vec(unit.tone.main, 2.2).plus(Qt.vector3d(0.25, 0.16, 0.06)); roughness: 0.3 }
    PrincipledMaterial { id: soot; baseColor: "#4a4d55"; roughness: 0.3 }
    PrincipledMaterial {
        id: halo
        baseColor: unit.tone.main
        emissiveFactor: unit.vec(unit.tone.main, 0.6)
        opacity: 0.16
        alphaMode: PrincipledMaterial.Blend
        depthDrawMode: Material.NeverDepthDraw
    }

    // Repeaters count parts by index: handing them the parts themselves
    // would copy each vertex array into a Qt list.
    Node {
        id: figure
        // Frogs stretch, toadstools bounce, gnomes waddle, boots roll from heel
        // to toe; a lantern or a brass peg is simply carried.
        readonly property real give: unit.kind === "frogs" ? 0.16 : unit.kind === "toadstools" ? 0.24 : unit.kind === "birds" ? 0.05 : 0
        readonly property real size: Pegs.PEG_SIZES[unit.kind]
        scale: Qt.vector3d(1 - give * unit.arc * 0.5, 1 + give * unit.arc, 1 - give * unit.arc * 0.5).times(size)
        eulerRotation: Qt.vector3d(unit.kind === "boots" ? 26 * Math.sin(2 * Math.PI * unit.air) : unit.kind === "frogs" ? -20 * Math.cos(Math.PI * unit.air) * unit.arc : 0,
                                   0, unit.kind === "gnomes" ? 13 * unit.side * unit.arc : 0)
        Repeater3D {
            model: unit.parts.length
            delegate: Model {
                required property int index
                readonly property var part: unit.parts[index]
                readonly property string node: part.node
                visible: node === "eyes" ? !unit.blinking : node === "lids" ? !unit.front || unit.blinking : true
                position: part.pivot ? Qt.vector3d(part.pivot[0], part.pivot[1], part.pivot[2]) : Qt.vector3d(0, 0, 0)
                eulerRotation.z: node === "wingL" ? -flap : node === "wingR" ? flap : node === "swing" ? 24 * unit.side * Math.sin(2 * Math.PI * unit.air) : 0
                readonly property real flap: 95 * unit.arc
                castsShadows: part.finish !== "halo"
                geometry: MeshGeometry { vertices: part.vertices.buffer }
                materials: [unit.finishes[part.finish]]
            }
        }
    }

    // A ring in the player's colour round the hole, to find the front peg by.
    Model {
        visible: unit.ringed && unit.front && unit.air === 0
        y: 3
        geometry: MeshGeometry { vertices: Pegs.ringMesh.vertices.buffer }
        materials: PrincipledMaterial { lighting: PrincipledMaterial.NoLighting; baseColor: unit.tone.main }
        castsShadows: false
        receivesShadows: false
    }

    // A little light of its own, so the front peg reads from across the trail.
    PointLight {
        visible: unit.front
        position: unit.kind === "lanterns" ? Qt.vector3d(13, 34, 4) : Qt.vector3d(0, 52, 14)
        color: unit.tone.light
        brightness: unit.kind === "lanterns" ? 0.9 : 0.5
        constantFade: 1
        linearFade: 0
        quadraticFade: unit.kind === "lanterns" ? 0.4 : 0.8
        castsShadow: false
    }
}
