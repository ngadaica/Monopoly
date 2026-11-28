import * as THREE from '../lib/three/three.module.min.js';

export const playerColors = [0xcd514b, 0x4298bc, 0xeaae46, 0x58aa82];

export function createCityModels() {
    const materials = new Map();
    const instances = [];
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const sphere = new THREE.IcosahedronGeometry(.5, 1);
    const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 20);
    const cone = new THREE.ConeGeometry(.5, 1, 20);
    const roof = new THREE.CylinderGeometry(0, Math.SQRT1_2, 1, 4, 1);

    function material(color) {
        if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .82 }));
        return materials.get(color);
    }

    function part(parent, geometry, color, size, position) {
        const mesh = new THREE.Mesh(geometry, material(color));
        mesh.position.set(...position);
        mesh.scale.set(...size);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    const box = (parent, color, w, h, d, x, y, z) => part(parent, cube, color, [w, h, d], [x, y, z]);
    const round = (parent, color, w, h, d, x, y, z) => part(parent, cylinder, color, [w, h, d], [x, y, z]);

    function tree(parent, x, y, z, scale = 1, greenery = 0x7a9760) {
        round(parent, 0x927256, .14 * scale, .62 * scale, .14 * scale, x, y + .31 * scale, z);
        part(parent, sphere, greenery, [.68 * scale, .9 * scale, .72 * scale], [x, y + .87 * scale, z]);
    }

    function house(parent, x, z, scale = 1, color = 0x43856a, y = 0) {
        const building = new THREE.Group();
        building.position.set(x, y, z);
        building.scale.setScalar(scale);
        parent.add(building);
        box(building, 0xc8b492, .83, .08, .79, 0, .04, 0);
        box(building, 0xf2ddb4, .66, .43, .61, 0, .25, 0);
        const cap = part(building, roof, color, [.78, .31, .73], [0, .59, 0]);
        cap.rotation.y = Math.PI / 4;
        box(building, 0xde825c, .13, .23, .14, .2, .59, -.09);
        box(building, 0x38665e, .13, .22, .021, 0, .14, .312);
        for (const side of [-1, 1]) box(building, 0x82b4a7, .12, .12, .024, side * .22, .28, .315);
        box(building, 0x82b4a7, .02, .13, .14, .337, .29, .055);
        return building;
    }

    function hotel(parent) {
        box(parent, 0x79654f, .82, .09, .73, 0, .045, 0);
        box(parent, 0xc85c4d, .7, .86, .6, 0, .48, 0);
        box(parent, 0xe9b754, .8, .1, .72, 0, .91, 0);
        box(parent, 0xffdb80, .69, .045, .57, 0, .98, 0);
        for (const y of [.32, .53, .74]) {
            for (const x of [-.21, 0, .21]) box(parent, 0xffdda3, .105, .095, .015, x, y, .302);
            box(parent, 0xf6ce8b, .017, .095, .19, .353, y, .025);
        }
    }

    function pawn(seat) {
        const token = new THREE.Group();
        const color = playerColors[seat];
        round(token, 0xe8e6cd, .35, .07, .35, 0, .035, 0);
        round(token, color, .38, .09, .38, 0, .08, 0);
        switch (seat) {
            case 0:
                part(token, cone, 0xffd68b, [.35, .21, .35], [0, .235, 0]);
                round(token, 0xe5a44b, .37, .035, .37, 0, .13, 0);
                break;
            case 1:
                for (const x of [-.11, .11]) {
                    const wheel = round(token, 0x293e49, .112, .035, .112, x, .155, 0);
                    wheel.rotation.x = Math.PI / 2;
                }
                box(token, 0x91d3e0, .25, .095, .11, 0, .209, 0);
                box(token, 0xf5dfad, .12, .038, .09, -.06, .277, 0);
                box(token, 0xf5dfad, .055, .144, .055, .11, .285, 0).rotation.z = .25;
                break;
            case 2:
                box(token, 0xf0a15f, .27, .07, .13, 0, .17, 0);
                box(token, 0x634d3d, .022, .22, .022, -.008, .28, 0);
                part(token, cone, 0xfff0c5, [.17, .2, .023], [.049, .308, 0]).rotation.z = -.13;
                break;
            case 3:
                box(token, 0xd3d3a1, .023, .22, .023, 0, .235, 0);
                box(token, 0xf3bf83, .176, .176, .041, 0, .32, 0).rotation.z = Math.PI / 4;
                box(token, 0xe17d6e, .085, .085, .006, 0, .32, .024).rotation.z = Math.PI / 4;
                break;
        }
        return token;
    }

    function tower(parent, x, z, w, h, d, color) {
        const level = -.63;
        const facade = new THREE.Group();
        facade.position.set(x, level, z);
        parent.add(facade);
        box(facade, 0xa4a393, w + .2, .1, d + .2, 0, .07, 0);
        box(facade, color, w, h, d, 0, h / 2 + .1, 0);
        box(facade, 0xe8d1a4, w + .12, .11, d + .12, 0, h + .15, 0);
        box(facade, 0x899d92, w * .57, .12, d * .52, -.1, h + .24, -.12);
        const floors = Math.max(2, Math.round(h * 2));
        const windows = new THREE.InstancedMesh(cube, material(0xa4c7c7), floors * 6);
        const transform = new THREE.Object3D();
        let slot = 0;
        for (let levelIndex = 0; levelIndex < floors; levelIndex++) {
            const height = (levelIndex + .65) * h / floors;
            for (let pane = -1; pane <= 1; pane++) {
                transform.position.set(pane * w * .285, height, d / 2 + .012);
                transform.scale.set(w * .184, .21, .03);
                transform.updateMatrix();
                windows.setMatrixAt(slot++, transform.matrix);
                transform.position.set(w / 2 + .012, height, pane * d * .285);
                transform.scale.set(.03, .21, d * .184);
                transform.updateMatrix();
                windows.setMatrixAt(slot++, transform.matrix);
            }
        }
        windows.receiveShadow = true;
        instances.push(windows);
        facade.add(windows);
    }

    function town(parent) {
        const ground = box(parent, 0xb5bfad, 30, .16, 30, 0, -.88, 0);
        ground.castShadow = false;
        for (const edge of [-1, 1]) {
            box(parent, 0x687d77, 22, .026, 1.53, 0, -.784, edge * 7.94);
            box(parent, 0x687d77, 1.53, .026, 22, edge * 7.94, -.784, 0);
            for (const side of [6.96, 8.89]) {
                box(parent, 0xd2d3bd, 22, .12, .24, 0, -.745, side * edge);
                box(parent, 0xd2d3bd, .24, .12, 22, side * edge, -.745, 0);
            }
            for (const value of [-5.1, -2.6, 0, 2.6, 5.1]) {
                box(parent, 0xe1d5aa, .54, .024, .035, value, -.761, 7.95 * edge).castShadow = false;
                box(parent, 0xe1d5aa, .035, .024, .54, 7.95 * edge, -.761, value).castShadow = false;
            }
        }
        tower(parent, -5.4, -9.95, 2.45, 2.6, 1.49, 0x8ca9a1);
        tower(parent, -2.48, -10, 2.18, 2, 1.58, 0xc69373);
        tower(parent, -9.72, -4.12, 1.43, 2.25, 2.25, 0x638d92);
        tower(parent, 4.65, -10.05, 2.48, 2.15, 1.65, 0xa89a7c);
        tower(parent, 9.65, -3.72, 1.29, 1.6, 1.9, 0x8ea88c);
        house(parent, 9.75, 2.8, 1.58, 0x376d61, -.65);
        house(parent, 9.8, 4.35, 1.35, 0xb95d46, -.65);
        house(parent, -4.9, 9.6, 1.46, 0xc57c49, -.65);
        house(parent, -2.8, 9.65, 1.25, 0x4a8578, -.65);
        box(parent, 0x91a963, 4.3, .1, 2.2, 2.4, -.71, -9.85);
        box(parent, 0xcfc49c, 3.7, .025, .32, 2.4, -.647, -9.55);
        for (const [x, z, size, color] of [[0.5,-10,1.1,0xdaa65b],[2.1,-10.6,1.22,0x9ea85c],[3.4,-9.87,.85,0xcb9557],
            [-9.5,1.35,1.2,0x83a166],[-6.4,-7.1,1.1,0xd3a453],[6.9,-5.5,.95,0x81a271],[6.88,5.3,1.16,0xd9a657],
            [1.4,9.75,1.25,0x9fa85c],[4.9,9.18,1.12,0x86a167],[-8.95,6.4,1.1,0xb7ac56]]) tree(parent,x,-.72,z,size,color);
        for (const [x, z, color, angle] of [[-3.4,-7.85,0xe8ba60,0],[5.3,-8.04,0xbedbc2,0],[-8.02,3.47,0xd18068,Math.PI/2],[7.75,4.3,0x83b4ba,Math.PI/2]]) {
            const car = new THREE.Group();
            car.position.set(x,-.75,z);
            car.rotation.y = angle;
            parent.add(car);
            box(car,color,.59,.16,.31,0,.13,0);
            box(car,0xccddd5,.29,.13,.26,0,.265,0);
            for (const end of [-1,1]) for (const side of [-1,1]) box(car,0x43564f,.105,.105,.055,end*.188,.065,side*.15);
        }
    }

    function dispose() {
        for (const geometry of [cube, sphere, cylinder, cone, roof]) geometry.dispose();
        for (const entry of materials.values()) entry.dispose();
        for (const entry of instances) entry.dispose();
    }

    return { box, round, tree, house, hotel, pawn, town, dispose };
}
