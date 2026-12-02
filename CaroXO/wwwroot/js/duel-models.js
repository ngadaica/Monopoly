import * as THREE from '../lib/three/three.module.min.js';
import { duelLayout, duelSymbol } from './duel-art.js';

const profile = [
    [0, 0], [.29, 0], [.357, .037], [.371, .09], [.356, .145], [.324, .173],
    [.287, .178], [.25, .22], [.199, .265], [.164, .34]
];

export function createDuelPieces(variant) {
    const chess = variant === 'co-vua';
    const layout = duelLayout(variant);
    const body = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: .42, clearcoatRoughness: .34 });
    const shells = chess ? [body(0xf4dfb8, .27), body(0x173e35, .29)] : [body(0x8b2c24, .25), body(0x282c2a, .31)];
    const bronze = new THREE.MeshStandardMaterial({ color: chess ? 0xa97a40 : 0xc09959, metalness: .68, roughness: .34 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e2522, roughness: .57 });
    const ivory = body(0xe6c88f, .38);
    const resources = new Set([...shells, bronze, dark, ivory]);
    const templates = new Map();
    function remember(resource) { resources.add(resource); return resource; }

    function part(parent, geometry, material, x = 0, y = 0, z = 0) {
        const mesh = new THREE.Mesh(remember(geometry), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function turn(parent, outline, material) {
        return part(parent, new THREE.LatheGeometry(outline.map(pair => new THREE.Vector2(...pair)), 32), material);
    }

    function ring(parent, radius, tube, y) {
        part(parent, new THREE.TorusGeometry(radius, tube, 8, 32), bronze, 0, y).rotation.x = -Math.PI / 2;
    }

    function sphere(parent, radius, y, material, x = 0, z = 0) {
        return part(parent, new THREE.SphereGeometry(radius, 18, 12), material, x, y, z);
    }

    function knight(parent, shell, side) {
        const outline = [[-.17, .42], [-.24, .64], [-.22, .88], [-.10, 1.04], [-.055, 1.23], [.015, 1.16],
            [.085, 1.24], [.11, 1.075], [.22, .98], [.285, .81], [.245, .72], [.12, .73],
            [.06, .81], [.016, .70], [.10, .54], [.20, .42]];
        const shape = new THREE.Shape(outline.map(pair => new THREE.Vector2(...pair)));
        shape.closePath();
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: .243, bevelEnabled: true, bevelThickness: .052, bevelSize: .041, bevelSegments: 3 });
        geometry.translate(0, 0, -.1215);
        const horse = new THREE.Group();
        horse.rotation.y = -.40 + side * Math.PI;
        parent.add(horse);
        part(horse, geometry, shell);
        for (const face of [-1, 1]) {
            sphere(horse, .031, .959, bronze, .13, face * .155);
            sphere(horse, .014, .959, dark, .133, face * .176);
        }
        for (const [x, y] of [[-.16, .76], [-.146, .88], [-.083, 1.0]]) {
            const detail = part(horse, new THREE.BoxGeometry(.064, .023, .30), bronze, x, y);
            detail.rotation.z = .92;
        }
    }

    function sculptChess(parent, kind, side) {
        const shell = shells[side];
        ring(parent, .346, .013, .14);
        if (kind === 'n') {
            turn(parent, [...profile, [.20, .43], [.25, .45], [.25, .49], [0, .49]], shell);
            knight(parent, shell, side);
            return;
        }
        if (kind === 'p') {
            turn(parent, [...profile, [.145, .42], [.17, .49], [.213, .53], [.21, .572], [.118, .61], [0, .62]], shell);
            ring(parent, .19, .010, .55);
            sphere(parent, .172, .718, shell);
            return;
        }
        if (kind === 'r') {
            turn(parent, [...profile, [.189, .42], [.203, .65], [.245, .72], [.278, .75], [.281, .84], [.215, .865], [0, .84]], shell);
            ring(parent, .258, .013, .764);
            for (let i = 0; i < 6; i++) {
                const angle = i * Math.PI / 3;
                part(parent, new THREE.BoxGeometry(.121, .137, .133), shell, Math.sin(angle) * .224, .914,
                    Math.cos(angle) * .224).rotation.y = angle;
            }
            return;
        }
        const collarY = kind === 'b' ? .79 : kind === 'q' ? .90 : .99;
        turn(parent, [...profile, [.128, .43], [.117, collarY - .22], [.141, collarY - .093],
            [.235, collarY - .045], [.231, collarY + .02], [.166, collarY + .055], [0, collarY + .055]], shell);
        ring(parent, .224, .014, collarY - .018);
        if (kind === 'b') {
            const top = turn(parent, [[0, .84], [.128, .87], [.172, .955], [.151, 1.06], [.09, 1.17],
                [.025, 1.266], [0, 1.272]], shell);
            top.rotation.y = Math.PI / 8;
            for (const sign of [-1, 1]) {
                part(parent, new THREE.BoxGeometry(.15, .022, .014), bronze, .024, 1.094, sign * .132).rotation.z = .71;
            }
            sphere(parent, .046, 1.278, bronze);
        } else if (kind === 'q') {
            turn(parent, [[0, .925], [.134, .939], [.172, 1.051], [.243, 1.19], [.205, 1.217], [.119, 1.12], [0, 1.155]], shell);
            ring(parent, .217, .016, 1.175);
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4;
                sphere(parent, .040, 1.211, bronze, Math.cos(a) * .216, Math.sin(a) * .216);
            }
            sphere(parent, .075, 1.238, shell);
        } else {
            turn(parent, [[0, .996], [.137, .998], [.175, 1.09], [.207, 1.135], [.189, 1.196],
                [.114, 1.235], [0, 1.25]], shell);
            ring(parent, .184, .014, 1.145);
            part(parent, new THREE.BoxGeometry(.067, .211, .067), bronze, 0, 1.321);
            part(parent, new THREE.BoxGeometry(.205, .059, .067), bronze, 0, 1.345);
            sphere(parent, .036, 1.428, bronze);
        }
    }

    function sealMaterial(kind, side) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const shading = ctx.createRadialGradient(101, 92, 20, 128, 128, 127);
        shading.addColorStop(0, '#fff0cb');
        shading.addColorStop(1, '#dcb078');
        ctx.fillStyle = shading;
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = side === 0 ? '#9c4b37' : '#5d564c';
        ctx.lineWidth = 2;
        for (const radius of [114, 108]) {
            ctx.beginPath(); ctx.arc(128, 128, radius, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = side === 0 ? '#822b23' : '#252c29';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.font = '700 114px "Duel CJK", "Microsoft JhengHei", serif';
        ctx.fillText(duelSymbol(variant, { kind, side }), 128, 113, 148);
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.fillText(layout.names[kind].toUpperCase(), 128, 192, 142);
        const texture = remember(new THREE.CanvasTexture(canvas));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        return remember(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    }

    function sculptSeal(parent, kind, side) {
        turn(parent, [[0, 0], [.32, 0], [.382, .034], [.411, .084], [.414, .24], [.397, .28], [.366, .292], [0, .292]], shells[side]);
        ring(parent, .406, .012, .107);
        ring(parent, .399, .013, .245);
        part(parent, new THREE.CylinderGeometry(.351, .368, .032, 40), ivory, 0, .296);
        part(parent, new THREE.CircleGeometry(.350, 40), sealMaterial(kind, side), 0, .314).rotation.x = -Math.PI / 2;
    }

    return {
        clone(piece) {
            const key = piece.kind + piece.side;
            if (!templates.has(key)) {
                const parent = new THREE.Group();
                if (chess) sculptChess(parent, piece.kind, piece.side);
                else sculptSeal(parent, piece.kind, piece.side);
                templates.set(key, parent);
            }
            return templates.get(key).clone();
        },
        dispose() { for (const resource of resources) resource.dispose(); }
    };
}
