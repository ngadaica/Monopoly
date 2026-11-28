import * as THREE from '../lib/three/three.module.min.js';
import { cityTiles, cityLabels, groupColors } from './city.js?v=4';
import { cityPoint } from './city-layout.js';
import { createCityModels, playerColors } from './city-3d-models.js?v=1';

const spacing = 1.34;
const surface = .46;
const tileCount = cityTiles.length;
const baseAngle = .72;
const elevation = .96;
const sideTicks = [0x2c604d, 0x3c715f, 0x4a8169];
const specialColors = {
    chance: '#edbb5b', post: '#93bcc8', start: '#6eab82', park: '#9dad68',
    jail: '#d3aa6e', send: '#cf876b', transit: '#bbc5a6', service: '#e8c36c', tax: '#c6a682'
};
const headings = { chance: '✦', post: '✉', start: '➜', park: '♣', jail: '▥', send: '▥', transit: '▰', service: 'ϟ', tax: '≋' };
const coordinate = index => {
    const [row, col] = cityPoint(index);
    return new THREE.Vector3((col - 4) * spacing, surface, (row - 4) * spacing);
};
const tilePoints = cityTiles.map((_, index) => coordinate(index));

function printSurface(size, paint) {
    const paper = document.createElement('canvas');
    paper.width = paper.height = size;
    paint(paper.getContext('2d'));
    const texture = new THREE.CanvasTexture(paper);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function writeTile(tile) {
    return printSurface(256, ctx => {
        const fill = tile.price ? '#fff8df' : tile.kind === 'post' ? '#ecf2e8' : '#f9edcb';
        const stripe = groupColors[tile.group] || specialColors[tile.kind];
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = stripe;
        ctx.fillRect(0, 0, 256, 32);
        ctx.fillStyle = '#fffbeb55';
        ctx.fillRect(0, 0, 256, 6);
        ctx.strokeStyle = '#a5a686';
        ctx.lineWidth = 2;
        ctx.strokeRect(5, 5, 246, 246);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#315348';
        ctx.font = 'bold 42px "Segoe UI Symbol", sans-serif';
        ctx.fillText(headings[tile.kind] || '▱', 128, 96);
        ctx.fillStyle = '#172d28';
        ctx.font = 'bold 31px "Segoe UI", sans-serif';
        const lines = ctx.measureText(tile.name).width <= 203 ? [tile.name] : [
            tile.name.split(' ').slice(0, -1).join(' '), tile.name.split(' ').at(-1)
        ];
        lines.forEach((line, index) => ctx.fillText(line, 128, 142 + index * 34, 216));
        ctx.fillStyle = '#53644e';
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.fillText(tile.price ? tile.price.toLocaleString('vi-VN') : cityLabels[tile.kind], 128, 211, 216);
    });
}

function drawParkTexture() {
    return printSurface(1024, ctx => {
        ctx.fillStyle = '#78975a';
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.fillStyle = '#91ab69';
        ctx.fillRect(28, 28, 968, 968);
        ctx.strokeStyle = '#d9ca91';
        ctx.lineWidth = 7;
        ctx.strokeRect(29, 29, 966, 966);
        ctx.beginPath();
        ctx.lineWidth = 74;
        ctx.moveTo(-8, 814);
        ctx.bezierCurveTo(315, 878, 415, 271, 705, 286);
        ctx.bezierCurveTo(895, 296, 933, 182, 1030, 167);
        ctx.stroke();
        ctx.fillStyle = '#85b9b4';
        ctx.beginPath();
        ctx.ellipse(278, 275, 132, 82, -.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d9e2b0';
        ctx.lineWidth = 15;
        ctx.stroke();
        ctx.fillStyle = '#f4d798';
        ctx.fillRect(216, 429, 600, 174);
        ctx.fillStyle = '#2d6856';
        ctx.fillRect(228, 439, 576, 154);
        ctx.strokeStyle = '#f6dfa5';
        ctx.lineWidth = 3;
        ctx.strokeRect(242, 451, 548, 131);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff4cd';
        ctx.font = 'bold 100px Georgia, serif';
        ctx.fillText('Phố Việt', 516, 519);
    });
}

function inward(point) {
    return new THREE.Vector3(
        Math.abs(point.x) > 5 ? -Math.sign(point.x) : 0,
        0, Math.abs(point.z) > 5 ? -Math.sign(point.z) : 0
    ).normalize();
}

function movementFrom(travel, seat, position, target) {
    const legs = travel?.filter(leg => leg.seat === seat);
    if (!legs?.length || legs[0].from !== position || legs.at(-1).to !== target) return [{ index: target, hop: .34 }];
    return legs.flatMap(({ from, to, distance }) => {
        if (distance === null) return [{ index: to, hop: .85 }];
        return Array.from({ length: Math.abs(distance) }, (_, i) => ({
            index: (from + (i + 1) * Math.sign(distance) + tileCount) % tileCount, hop: .17
        }));
    });
}

export function mountCityScene(viewport, { onTile, onFailure, onMovement }) {
    if (!viewport.querySelector('canvas')) throw new Error('Thiếu vùng hiển thị 3D.');
    const canvas = viewport.querySelector('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb5bfad);
    const camera = new THREE.OrthographicCamera(-13, 13, 11, -11, .1, 95);
    scene.add(new THREE.HemisphereLight(0xfff2d4, 0x819c9a, 2.15));
    const sun = new THREE.DirectionalLight(0xffe5b6, 2.1);
    sun.position.set(-11, 22, -7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: .3, far: 48 });
    sun.shadow.normalBias = .027;
    sun.shadow.bias = -.0002;
    scene.add(sun);

    const world = createCityModels();
    world.town(scene);
    const platform = new THREE.Group();
    scene.add(platform);
    sideTicks.forEach((color, layer) => world.box(platform, color, 12.9 - layer * .15, .19, 12.9 - layer * .15, 0, -.09 + layer * .18, 0));
    world.box(platform, 0xe7d7ac, 12.48, .13, 12.48, 0, .335, 0);
    for (let step = 0; step < 4; step++) {
        const rise = .18 + step * .11;
        world.box(platform, 0xc1bd9d, 1.54, rise, .4, -2.62, -.8 + rise / 2, 6.9 - step * .23);
    }

    const textures = [];
    const materials = [];
    const tileFaces = [];
    const flat = new THREE.PlaneGeometry(1, 1);
    function placeGraphic(texture, width, height, position, rotation = 0) {
        textures.push(texture);
        const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .95 });
        materials.push(material);
        const tile = new THREE.Mesh(flat, material);
        tile.rotation.set(-Math.PI / 2, 0, rotation);
        tile.position.copy(position);
        tile.scale.set(width, height, 1);
        tile.receiveShadow = true;
        scene.add(tile);
        return tile;
    }

    placeGraphic(drawParkTexture(), spacing * 6.98, spacing * 6.98, new THREE.Vector3(0, surface - .004, 0));
    for (const [x,z,scale,color] of [[-3.4,-3.54,.53,0xa5b86c],[-3.09,-3.7,.67,0xb9a557],[2.94,-2.94,.6,0x64a478],
        [3.1,-3.55,.57,0x8fab63],[-2.7,2.91,.54,0xd5a45a],[2.82,3.17,.61,0x9daf67]]) {
        world.tree(scene,x,surface,z,scale,color);
    }
    world.house(scene, -2.54, -.82, .8, 0x357f65, surface);
    world.house(scene, 2.86, 1.6, .73, 0xbb5a43, surface);

    cityTiles.forEach((tile, index) => {
        const angle = index < 8 ? 0 : index < 16 ? -Math.PI / 2 : index < 24 ? Math.PI : Math.PI / 2;
        const point = tilePoints[index];
        world.box(platform, 0xd4cbb0, spacing - .02, .066, spacing - .02, point.x, surface - .033, point.z);
        const surfaceMesh = placeGraphic(writeTile(tile), spacing - .038, spacing - .038, point.clone().add(new THREE.Vector3(0, .003, 0)), angle);
        surfaceMesh.userData.tile = index;
        tileFaces.push(surfaceMesh);
    });
    const outlineBox = new THREE.BoxGeometry(spacing - .045, .046, spacing - .045);
    const highlightGeometry = new THREE.EdgesGeometry(outlineBox);
    outlineBox.dispose();
    const highlightMaterial = new THREE.LineBasicMaterial({ color: 0xffdc62 });
    const highlight = new THREE.LineSegments(highlightGeometry, highlightMaterial);
    scene.add(highlight);

    const structures = cityTiles.map(() => ({ key: 'vacant', object: null }));
    const pawns = playerColors.map((_, seat) => {
        const object = world.pawn(seat);
        scene.add(object);
        return { object, position: null, animation: null };
    });
    const offsets = [[-.20, -.16], [.20, -.16], [-.20, .16], [.20, .16]];
    function destination(index, seat) {
        const [x, z] = offsets[seat];
        const point = tilePoints[index];
        return point.clone().addScaledVector(inward(point), .19).add(new THREE.Vector3(x, .025, z));
    }

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let gameIdentity = null;
    let previousTravel = null;
    let angle = baseAngle;
    let zoom = 1;
    let frame = 0;
    let disposed = false;
    let pointer = null;
    let wasMoving = false;
    const ray = new THREE.Raycaster();

    function queueFrame() {
        if (!disposed && !frame) frame = requestAnimationFrame(render);
    }

    function render(now) {
        frame = 0;
        let moving = false;
        pawns.forEach(({ object, animation }, seat) => {
            if (!animation) return;
            const time = now - animation.start;
            const step = Math.min(Math.floor(time / animation.stepTime), animation.route.length - 1);
            const t = THREE.MathUtils.clamp(time / animation.stepTime - step, 0, 1);
            const from = step === 0 ? animation.origin : destination(animation.route[step - 1].index, seat);
            const to = destination(animation.route[step].index, seat);
            object.position.lerpVectors(from, to, t);
            object.position.y += Math.sin(t * Math.PI) * animation.route[step].hop;
            if (t < 1 || step < animation.route.length - 1) moving = true;
            else pawns[seat].animation = null;
        });
        if (moving !== wasMoving) {
            wasMoving = moving;
            onMovement?.(moving);
        }
        try {
            renderer.render(scene, camera);
        } catch (error) {
            onFailure(error);
            return;
        }
        if (moving) queueFrame();
    }

    function updateCamera() {
        const reach = Math.cos(elevation) * 30;
        camera.position.set(Math.sin(angle) * reach, Math.sin(elevation) * 30, Math.cos(angle) * reach);
        camera.lookAt(0, -.14, 0);
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        queueFrame();
    }

    function resize() {
        const { width, height } = viewport.getBoundingClientRect();
        if (!width || !height) return;
        const ratio = width / height;
        const halfHeight = Math.max(9.9, 9.35 / ratio);
        camera.left = -halfHeight * ratio;
        camera.right = halfHeight * ratio;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        renderer.setSize(width, height, false);
        updateCamera();
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(viewport);
    resize();

    const controls = new AbortController();
    const eventOptions = { signal: controls.signal };
    canvas.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, angle, dragged: false };
        canvas.setPointerCapture(event.pointerId);
    }, eventOptions);
    canvas.addEventListener('pointermove', event => {
        if (pointer?.id !== event.pointerId) return;
        const dx = event.clientX - pointer.x;
        if (Math.hypot(dx, event.clientY - pointer.y) > 5) pointer.dragged = true;
        if (pointer.dragged) {
            angle = pointer.angle - dx * .009;
            updateCamera();
        }
    }, eventOptions);
    canvas.addEventListener('pointerup', event => {
        if (pointer?.id !== event.pointerId) return;
        const click = !pointer.dragged;
        pointer = null;
        if (!click) return;
        const bounds = canvas.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(
            (event.clientX - bounds.left) / bounds.width * 2 - 1,
            1 - (event.clientY - bounds.top) / bounds.height * 2
        ), camera);
        const hit = ray.intersectObjects(tileFaces, false)[0];
        if (hit) onTile(hit.object.userData.tile);
    }, eventOptions);
    canvas.addEventListener('pointercancel', () => { pointer = null; }, eventOptions);
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        onFailure(new Error('WebGL context lost'));
    }, eventOptions);

    return {
        update(game, selected) {
            if (disposed) return;
            const fresh = game !== gameIdentity;
            const freshTravel = game.travel !== previousTravel ? game.travel : null;
            gameIdentity = game;
            previousTravel = game.travel;
            highlight.position.copy(tilePoints[selected]).add(new THREE.Vector3(0, .023, 0));
            structures.forEach((current, index) => {
                const lot = game.lots[index];
                const key = lot?.owner == null ? 'vacant' : [lot.owner, lot.level, lot.mortgaged].join('/');
                if (key === current.key) return;
                current.object?.removeFromParent();
                current.object = null;
                current.key = key;
                if (lot?.owner == null) return;
                const object = new THREE.Group();
                const point = tilePoints[index];
                object.position.copy(point).addScaledVector(inward(point), -.43);
                if (lot.level === 5) {
                    world.hotel(object);
                    object.scale.setScalar(.57);
                } else if (lot.level > 0) {
                    for (let house = 0; house < lot.level; house++) {
                        world.house(object, (house % 2 - .5) * .44, (Math.floor(house / 2) - .5) * .36, .41, playerColors[lot.owner]);
                    }
                }
                world.box(object, lot.mortgaged ? 0x777d73 : playerColors[lot.owner], .29, .09, .21, .31, .052, .13);
                scene.add(object);
                current.object = object;
            });
            pawns.forEach((pawn, seat) => {
                const player = game.players[seat];
                pawn.object.visible = Boolean(player && !player.out);
                if (!pawn.object.visible) {
                    pawn.position = null;
                    pawn.animation = null;
                    return;
                }
                const target = player.position;
                if (fresh || pawn.position === null || reducedMotion.matches) {
                    pawn.object.position.copy(destination(target, seat));
                    pawn.animation = null;
                } else if (pawn.position !== target || freshTravel?.some(leg => leg.seat === seat)) {
                    const route = movementFrom(freshTravel, seat, pawn.position, target);
                    pawn.animation = {
                        route, start: performance.now(), stepTime: Math.min(220, 1600 / route.length), origin: pawn.object.position.clone()
                    };
                }
                pawn.position = target;
            });
            queueFrame();
        },
        camera(command) {
            if (command === 'left') angle -= Math.PI / 8;
            if (command === 'right') angle += Math.PI / 8;
            if (command === 'in') zoom = Math.min(1.8, zoom * 1.17);
            if (command === 'out') zoom = Math.max(.73, zoom / 1.17);
            if (command === 'reset') { angle = baseAngle; zoom = 1; }
            updateCamera();
        },
        dispose() {
            disposed = true;
            cancelAnimationFrame(frame);
            controls.abort();
            resizeObserver.disconnect();
            flat.dispose();
            highlightGeometry.dispose();
            highlightMaterial.dispose();
            sun.shadow.dispose();
            textures.forEach(texture => texture.dispose());
            materials.forEach(material => material.dispose());
            world.dispose();
            renderer.dispose();
        }
    };
}
