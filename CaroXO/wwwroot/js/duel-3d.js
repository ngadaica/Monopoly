import * as THREE from '../lib/three/three.module.min.js';
import { RoundedBoxGeometry } from '../lib/three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../lib/three/addons/environments/RoomEnvironment.js';
import { duelBoardImage, duelLayout, duelPoint, xiangqiMotion } from './duel-art.js';
import { createDuelPieces } from './duel-models.js';

const surface = .41;
const defaultYaw = .23;
const defaultTilt = 1.03;

export function mountDuelScene(viewport, variant, onCell, onFailure) {
    const canvas = viewport.querySelector('canvas');
    const chess = variant === 'co-vua';
    const { width, depth, rows, columns } = duelLayout(variant);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .98;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene();
    const backdrop = chess ? 0x263b35 : 0x202d39;
    scene.background = new THREE.Color(backdrop);
    scene.fog = new THREE.Fog(backdrop, 27, 45);
    const camera = new THREE.OrthographicCamera(-6, 6, 6, -6, .08, 47);
    scene.add(new THREE.HemisphereLight(0xffefd8, 0x65776d, 1.86));
    const sun = new THREE.DirectionalLight(0xffe1bc, 2.05);
    sun.position.set(-4, 11, 6);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 27 });
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = .022;
    sun.shadow.bias = -.0002;
    sun.shadow.radius = 3;
    sun.castShadow = true;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xb9dafa, .74);
    rim.position.set(5, 6, -6);
    scene.add(rim);

    const resources = new Set();
    const remember = value => { resources.add(value); return value; };
    const pieces = createDuelPieces(variant);
    const texture = remember(new THREE.CanvasTexture(duelBoardImage(variant)));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floorMaterial = remember(new THREE.MeshStandardMaterial({ color: backdrop, roughness: .94 }));
    const floor = new THREE.Mesh(remember(new THREE.PlaneGeometry(180, 180)), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -.39;
    floor.receiveShadow = true;
    scene.add(floor);

    function layer(color, w, h, d, y, radius, metalness = 0) {
        const geometry = remember(new RoundedBoxGeometry(w, h, d, 4, radius));
        const material = remember(new THREE.MeshStandardMaterial({ color, roughness: metalness ? .34 : .56, metalness }));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = y;
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
    }
    layer(chess ? 0x231a19 : 0x182936, width + .5, .52, depth + .5, -.067, .19);
    layer(chess ? 0xac7a44 : 0x7c96a8, width + .30, .087, depth + .30, .198, .04, .61);
    layer(chess ? 0x4e382c : 0x455b6b, width + .23, .22, depth + .23, .288, .09);
    const face = new THREE.Mesh(remember(new THREE.PlaneGeometry(width, depth)),
        remember(new THREE.MeshStandardMaterial({ map: texture, roughness: .80 })));
    face.rotation.x = -Math.PI / 2;
    face.position.y = surface;
    face.receiveShadow = true;
    scene.add(face);
    const capMaterial = remember(new THREE.MeshStandardMaterial({ color: 0xcaa66e, metalness: .62, roughness: .33 }));
    const pinGeometry = remember(new THREE.CylinderGeometry(.049, .061, .026, 14));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const pin = new THREE.Mesh(pinGeometry, capMaterial);
        pin.position.set(x * (width / 2 - .18), surface + .008, z * (depth / 2 - .17));
        scene.add(pin);
    }

    const actors = new THREE.Group();
    const capturedActors = new THREE.Group();
    const marks = new THREE.Group();
    scene.add(actors, capturedActors, marks);
    const square = remember(new THREE.PlaneGeometry(.91, .91));
    const disc = remember(new THREE.CircleGeometry(.44, 32));
    const dot = remember(new THREE.CircleGeometry(.106, 20));
    const ring = remember(new THREE.RingGeometry(.368, .445, 36));
    const moveRing = remember(new THREE.RingGeometry(.405, .486, 36));
    const markerMaterials = Object.fromEntries(Object.entries({
        selected: [0xf6c263, .64], last: [0xf4dc84, .34], target: [0x244e40, .87], check: [0xf15d4a, .73],
        movedFrom: [0xf0b458, .90], movedTo: [0xffd451, .96], captured: [0xff7467, .96]
    }).map(([key, [color, opacity]]) => [key, remember(new THREE.MeshBasicMaterial({
        color, opacity, transparent: true, depthWrite: false, toneMapped: false
    }))]));

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const controls = new AbortController();
    const events = { signal: controls.signal };
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -surface);
    const ray = new THREE.Raycaster();
    const cursor = new THREE.Vector3();
    const center = new THREE.Vector3(0, .37, 0);
    let environment;
    let frame = 0;
    let disposed = false;
    let shadowDirty = true;
    let state;
    let ply = 0;
    let flipped = false;
    let yaw = defaultYaw;
    let tilt = defaultTilt;
    let zoom = 1;
    let pointer;
    let animations = [];
    let captureEffect;
    const travel = chess ? 290 : xiangqiMotion.travel;

    function queue() {
        if (!frame && !disposed) frame = requestAnimationFrame(render);
    }

    function placeCamera() {
        const angle = yaw + (flipped ? Math.PI : 0);
        const reach = 24 * Math.cos(tilt);
        camera.position.set(Math.sin(angle) * reach, center.y + 24 * Math.sin(tilt), Math.cos(angle) * reach);
        camera.lookAt(center);
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }

    function resize() {
        const { width: w, height: h } = viewport.getBoundingClientRect();
        if (!w || !h) return;
        const aspect = w / h;
        const half = Math.max(chess ? 5.65 : 6, 5.85 / aspect);
        Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
        renderer.setSize(w, h, false);
        placeCamera();
        queue();
    }

    function render(now) {
        frame = 0;
        const active = animations.length > 0 || Boolean(captureEffect);
        animations = animations.filter(({ object, oldX, oldZ, x, z, start }) => {
            const t = THREE.MathUtils.clamp((now - start) / travel, 0, 1);
            const fraction = t * t * (3 - 2 * t);
            object.position.set(THREE.MathUtils.lerp(oldX, x, fraction), surface + Math.sin(t * Math.PI) * .20,
                THREE.MathUtils.lerp(oldZ, z, fraction));
            return t < 1;
        });
        if (captureEffect && now >= captureEffect.start) {
            const { object, start } = captureEffect;
            const t = Math.min(1, (now - start) / xiangqiMotion.capture);
            object.position.y = surface + .64 * t;
            object.scale.setScalar(1 - t);
            if (t === 1) {
                capturedActors.remove(object);
                captureEffect = null;
            }
        }
        placeCamera();
        renderer.shadowMap.needsUpdate = shadowDirty || active;
        shadowDirty = false;
        try { renderer.render(scene, camera); }
        catch (error) { onFailure(error); return; }
        if (animations.length || captureEffect) queue();
    }

    function moveView(nextYaw, nextTilt, nextZoom) {
        yaw = nextYaw;
        tilt = THREE.MathUtils.clamp(nextTilt, .07, 1.535);
        zoom = THREE.MathUtils.clamp(nextZoom, .78, 2.35);
        queue();
    }

    function hit(event) {
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
            1 - (event.clientY - rect.top) / rect.height * 2), camera);
        const piece = ray.intersectObjects(actors.children, true)[0];
        if (piece) {
            let root = piece.object;
            while (root.parent !== actors) root = root.parent;
            onCell(root.userData.index);
            return;
        }
        if (!ray.ray.intersectPlane(ground, cursor)) return;
        const x = Math.round(cursor.x + (columns - 1) / 2);
        const y = Math.round(cursor.z + (rows - 1) / 2);
        if (x >= 0 && x < columns && y >= 0 && y < rows) onCell(y * columns + x);
    }

    canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, tilt, dragged: false };
        canvas.setPointerCapture(event.pointerId);
    }, events);
    canvas.addEventListener('pointermove', event => {
        if (pointer?.id !== event.pointerId) return;
        const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
        pointer.dragged ||= Math.hypot(dx, dy) > 5;
        if (pointer.dragged) moveView(pointer.yaw - dx * .008, pointer.tilt + dy * .007, zoom);
    }, events);
    canvas.addEventListener('pointerup', event => {
        if (pointer?.id !== event.pointerId) return;
        const clicked = !pointer.dragged;
        pointer = null;
        if (clicked) hit(event);
    }, events);
    for (const type of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(type, event => {
        if (pointer?.id === event.pointerId) pointer = null;
    }, events);
    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
        moveView(yaw, tilt, zoom * Math.exp(-THREE.MathUtils.clamp(event.deltaY * scale, -200, 200) * .002));
    }, { ...events, passive: false });
    canvas.addEventListener('keydown', event => {
        const moves = {
            ArrowLeft: [-.16, 0, 1], ArrowRight: [.16, 0, 1], ArrowUp: [0, -.11, 1], ArrowDown: [0, .11, 1],
            '+': [0, 0, 1.14], '=': [0, 0, 1.14], '-': [0, 0, 1 / 1.14]
        };
        if (!Object.hasOwn(moves, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const [angle, elevation, scale] = moves[event.key];
        moveView(yaw + angle, tilt + elevation, zoom * scale);
    }, events);
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        onFailure(new Error('WebGL context lost'));
    }, events);

    const observer = new ResizeObserver(resize);
    function dispose() {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(frame);
        controls.abort();
        observer.disconnect();
        pieces.dispose();
        sun.shadow.dispose();
        environment?.dispose();
        for (const resource of resources) resource.dispose();
        scene.clear();
        renderer.dispose();
    }
    try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        try { environment = pmrem.fromScene(room, .02); }
        finally { room.dispose(); pmrem.dispose(); }
        scene.environment = environment.texture;
        scene.environmentIntensity = .50;
        observer.observe(viewport);
        resize();
    } catch (error) {
        dispose();
        throw error;
    }

    function mark(index, kind, piece, order, geometry = kind === 'target' ? piece ? ring : dot : chess ? square : disc) {
        if (index < 0 || index == null) return;
        const marker = new THREE.Mesh(geometry, markerMaterials[kind]);
        const [x, z] = duelPoint(variant, index);
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(x, surface + .004 + order * .003, z);
        marker.renderOrder = order;
        marks.add(marker);
    }

    return {
        update(game, view) {
            flipped = view.flipped;
            const last = game.history.at(-1);
            if (state !== game || ply !== game.history.length) {
                const move = !view.snap && game === state && game.history.length === ply + 1 && !reduced.matches ? last : null;
                state = game;
                ply = game.history.length;
                actors.clear();
                capturedActors.clear();
                animations = [];
                captureEffect = null;
                const start = performance.now();
                const movingFrom = new Map();
                if (move) {
                    movingFrom.set(move.to, move.from);
                    if (chess && game.board[move.to]?.kind === 'k' && Math.abs(move.to - move.from) === 2) {
                        const kingSide = move.to > move.from;
                        movingFrom.set(move.to + (kingSide ? -1 : 1), move.to + (kingSide ? 1 : -2));
                    }
                }
                game.board.forEach((piece, index) => {
                    if (!piece) return;
                    const object = pieces.clone(piece);
                    object.userData.index = index;
                    const [x, z] = duelPoint(variant, index);
                    actors.add(object);
                    object.position.set(x, surface, z);
                    if (!movingFrom.has(index)) return;
                    const [oldX, oldZ] = duelPoint(variant, movingFrom.get(index));
                    object.position.set(oldX, surface, oldZ);
                    animations.push({ object, oldX, oldZ, x, z, start });
                });
                if (!chess && move?.captured) {
                    const object = pieces.clone(move.captured);
                    const [x, z] = duelPoint(variant, move.to);
                    object.position.set(x, surface, z);
                    capturedActors.add(object);
                    captureEffect = { object, start: start + travel - 45 };
                }
                shadowDirty = true;
            }
            if (!chess) {
                for (const object of actors.children) object.rotation.y = flipped ? Math.PI : 0;
                if (captureEffect) captureEffect.object.rotation.y = flipped ? Math.PI : 0;
            }
            marks.clear();
            mark(last?.from, chess ? 'last' : 'movedFrom', null, 1, chess ? square : moveRing);
            mark(last?.to, chess ? 'last' : last?.captured ? 'captured' : 'movedTo', null, 1, chess ? square : moveRing);
            mark(game.checked, 'check', null, 2);
            mark(view.source, 'selected', null, 3);
            for (const target of view.targets) mark(target, 'target', game.board[target], 4);
            queue();
        },
        dispose
    };
}
