import QtQuick
import QtQuick3D
import co.goodinput.Kribbage.Mesh
import "../../board/pegs.mjs" as Pegs
import "../../board/finish.mjs" as End

// What waits at the end of the trail, to match the pegs in use.
Node {
    id: finish

    property string style: Pegs.PEG_STYLES[0]
    scale: Qt.vector3d(1.15, 1.15, 1.15)
    readonly property string kind: Pegs.styleOf(style)
    readonly property var parts: End.finishParts(kind)
    readonly property var lamp: End.FINISH_LIGHT[kind] || null

    readonly property var finishes: ({ paint: paint, brass: brass, ember: ember })
    PrincipledMaterial { id: paint; vertexColorsEnabled: true; roughness: 0.75; specularAmount: 0.3; cullMode: Material.BackFaceCulling }
    PrincipledMaterial { id: brass; baseColor: "#edbf62"; metalness: 0.15; roughness: 0.28; specularAmount: 1; cullMode: Material.NoCulling }
    PrincipledMaterial { id: ember; vertexColorsEnabled: true; baseColor: "#ffc56b"; emissiveFactor: Qt.vector3d(0.75, 0.24, 0.03); roughness: 1; cullMode: Material.NoCulling }

    Repeater3D {
        model: finish.parts.length
        delegate: Model {
            required property int index
            readonly property var part: finish.parts[index]
            castsShadows: part.finish !== "ember"
            receivesShadows: true
            geometry: MeshGeometry { vertices: part.vertices.buffer }
            materials: [finish.finishes[part.finish]]
        }
    }
    PointLight {
        visible: !!finish.lamp
        position: finish.lamp ? Qt.vector3d(0, finish.lamp[0], finish.lamp[1]) : Qt.vector3d(0, 0, 0)
        brightness: finish.lamp ? finish.lamp[2] : 0
        color: "#ffb060"
        quadraticFade: 1
        castsShadow: false
    }
}
