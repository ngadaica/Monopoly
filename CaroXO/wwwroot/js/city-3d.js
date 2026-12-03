import * as THREE from '../lib/three/three.module.min.js';
import { RoomEnvironment } from '../lib/three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';
import { cityTiles, cityLabels, groupColors, cityHauntedTurns, cityHasStopSign, cityHasBomb, cityForeclosureIndex } from './city.js?v=6';
import { cityMovement, cityPoint, citySideLength } from './city-layout.js?v=4';
import { createCityModels, playerColors } from './city-3d-models.js?v=4';
import { createCityEffects } from './city-effects.js?v=1';
import { createCityCharacterModels } from './city-character-models.js';
import { cityPlayerName } from './city-roguelite.js';

const spacing = 1.34;
const surface = .48;
const lotDepth = .98;
const lotHeight = .041;
const baseAngle = .38;
const baseElevation = .79;
const minElevation = .42;
const maxElevation = 1.535;
const quarterTurn = Math.PI / 2;
const cameraViews = {
    overview: { elevation: baseElevation, zoom: 1 },
    top: { elevation: 1.5, zoom: 1.06 },
    street: { elevation: .5, zoom: 1.72 },
    player: { elevation: .74, zoom: 1.1 }
};
const tileSize = 256;
const tileCount = cityTiles.length;
const boardWidth = (citySideLength + 1) * spacing;
const atlasColumns = 8;
const atlasRows = Math.ceil(tileCount / atlasColumns);
const qualityLevels = {
    low: { ratio: 1, shadows: 0, detail: false, environment: false },
    medium: { ratio: 1.35, shadows: 1024, detail: true, environment: true },
    high: { ratio: 1.8, shadows: 2048, detail: true, environment: true }
};
const specialColors = {
    chance: '#c49044', post: '#498195', start: '#417859', park: '#728942',
    jail: '#876750', send: '#a55f52', transit: '#586e67', service: '#aa7944', tax: '#8c635b'
};
const points = cityTiles.map((_, index) => {
    const [row, col] = cityPoint(index);
    const center = citySideLength / 2;
    return new THREE.Vector3((col - center) * spacing, surface, (row - center) * spacing);
});
const sideRotations = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const rotations = points.map((_, index) => sideRotations[Math.floor(index / citySideLength)]);
const money = new Intl.NumberFormat('vi-VN');

function onTile(index, x = 0, z = 0, y = 0) {
    const angle = rotations[index];
    return points[index].clone().add(new THREE.Vector3(x * Math.cos(angle) - z * Math.sin(angle), y,
        x * Math.sin(angle) + z * Math.cos(angle)));
}

function tileAtlas() {
    const paper = document.createElement('canvas');
    paper.width = tileSize * atlasColumns;
    paper.height = tileSize * atlasRows;
    const ctx = paper.getContext('2d');
    const texture = new THREE.CanvasTexture(paper);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    function paint(index, lot, haunted, stopSign, bomb, ownerName) {
        const tile = cityTiles[index];
        const owner = lot?.owner;
        const mortgaged = lot?.mortgaged;
        const stripe = groupColors[tile.group] || specialColors[tile.kind];
        ctx.save();
        ctx.translate(index % atlasColumns * tileSize, Math.floor(index / atlasColumns) * tileSize);
        ctx.fillStyle = haunted ? '#e4d7ed' : mortgaged ? '#e6dfd1' : '#f8eed6';
        ctx.fillRect(0, 0, 256, 256);
        if (!mortgaged && (tile.kind === 'chance' || tile.kind === 'post')) {
            ctx.fillStyle = stripe + '28';
            ctx.fillRect(0, 0, 256, 256);
        }
        ctx.fillStyle = stripe;
        ctx.fillRect(0, 0, 256, 40);
        ctx.fillStyle = '#ffffff35';
        ctx.fillRect(0, 0, 256, 5);
        ctx.strokeStyle = '#bca981';
        ctx.lineWidth = 2;
        ctx.strokeRect(6, 43, 244, 206);
        ctx.fillStyle = '#f9eed6';
        ctx.textAlign = 'right';
        ctx.font = 'bold 19px "Segoe UI", sans-serif';
        ctx.fillText(String(index + 1).padStart(2, '0'), 240, 27);
        if (stopSign) {
            ctx.fillStyle = '#9d272c';
            ctx.fillRect(8, 8, 80, 26);
            ctx.fillStyle = '#fff9e7';
            ctx.fillText('DỪNG', 76, 28);
        }
        if (bomb) {
            const x = stopSign ? 94 : 8;
            ctx.fillStyle = '#852514';
            ctx.fillRect(x, 8, 70, 26);
            ctx.fillStyle = '#fff9e7';
            ctx.fillText('BOM!', x + 62, 28);
        }
        ctx.fillStyle = '#21352d';
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px "Segoe UI", sans-serif';
        const words = tile.name.split(' ');
        if (ctx.measureText(tile.name).width > 229 && words.length > 1) {
            const split = Math.ceil(words.length / 2);
            ctx.fillText(words.slice(0, split).join(' '), 128, 120, 232);
            ctx.fillText(words.slice(split).join(' '), 128, 156, 232);
        } else {
            ctx.fillText(tile.name, 128, 141, 228);
        }
        ctx.font = 'bold 25px "Segoe UI", sans-serif';
        ctx.fillStyle = '#405747';
        ctx.fillText(tile.price ? money.format(tile.price) : cityLabels[tile.kind], 128, 190, 232);
        if (haunted || owner != null) {
            ctx.fillStyle = haunted ? '#533967' : '#' + playerColors[owner].toString(16).padStart(6, '0');
            ctx.fillRect(9, 204, 238, 42);
            ctx.fillStyle = '#fff9e7';
            ctx.font = 'bold 21px "Segoe UI", sans-serif';
            const status = mortgaged ? ' · THẾ CHẤP' : lot.level === 5 ? ' · KHÁCH SẠN' : lot.level ? ' · ' + lot.level + ' NHÀ' : '';
            ctx.fillText(haunted ? 'BỊ ÁM · CẤM XÂY' : ownerName + status, 128, 232, 228);
        }
        ctx.restore();
        texture.needsUpdate = true;
    }

    const faces = points.map((point, index) => {
        paint(index);
        const geometry = new THREE.PlaneGeometry(spacing - .026, spacing - .026);
        const uv = geometry.attributes.uv;
        const col = index % atlasColumns;
        const row = atlasRows - 1 - Math.floor(index / atlasColumns);
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, (col * tileSize + 1 + (tileSize - 2) * uv.getX(i)) / paper.width,
                (row * tileSize + 1 + (tileSize - 2) * uv.getY(i)) / paper.height);
        }
        geometry.rotateX(-Math.PI / 2).rotateY(-rotations[index]).translate(point.x, point.y + .006, point.z);
        return geometry;
    });
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    const board = new THREE.Mesh(mergeGeometries(faces), material);
    // These planes only participate in raycasting, so props never intercept clicks.
    const targets = faces.map((face, index) => {
        const target = new THREE.Mesh(face, material);
        target.userData.tile = index;
        return target;
    });
    return { board, targets, paint, dispose() {
        board.geometry.dispose();
        faces.forEach(geometry => geometry.dispose());
        material.dispose();
        texture.dispose();
    } };
}

function createFloor(scene) {
    const paper = document.createElement('canvas');
    paper.width = paper.height = 256;
    const ctx = paper.getContext('2d');
    const texture = new THREE.CanvasTexture(paper);
    texture.colorSpace = THREE.SRGBColorSpace;
    const geometry = new THREE.PlaneGeometry(240, 240);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (uv.getX(i) - .5) * 5 + .5, (uv.getY(i) - .5) * 5 + .5);
    }
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 1 });
    const floor = new THREE.Mesh(geometry, material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -.48;
    floor.receiveShadow = true;
    scene.add(floor);
    return {
        light(night) {
            const gradient = ctx.createRadialGradient(114, 115, 21, 128, 128, 111);
            gradient.addColorStop(0, night ? '#253e4b' : '#86ad6a');
            gradient.addColorStop(.48, night ? '#162e3a' : '#5a8a5c');
            gradient.addColorStop(1, night ? '#0d1e2b' : '#2f5444');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 256, 256);
            texture.needsUpdate = true;
        },
        dispose() { geometry.dispose(); material.dispose(); texture.dispose(); }
    };
}

export function mountCityScene(viewport, { onTile: select, onFailure, onMovement, onStep, settings }) {
    const canvas = viewport.querySelector('canvas');
    const tileHint = viewport.querySelector('.city-hover-tile');
    const boardLabel = canvas.getAttribute('aria-label');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x254137, 42, 60);
    const camera = new THREE.OrthographicCamera(-13, 13, 11, -11, .1, 62);
    const sky = new THREE.HemisphereLight();
    const sun = new THREE.DirectionalLight();
    const fill = new THREE.DirectionalLight(0x95c8ed, .83);
    sun.position.set(-5, 13, 6);
    fill.position.set(8, 6, -7);
    sun.shadow.radius = 3;
    sun.shadow.normalBias = .018;
    sun.shadow.bias = -.00014;
    const shadowEdge = boardWidth * .76;
    Object.assign(sun.shadow.camera, { left: -shadowEdge, right: shadowEdge, top: shadowEdge, bottom: -shadowEdge, near: .4, far: 30 });
    scene.add(sky, sun, fill);

    let frame = 0;
    let idleTimer;
    let disposed = false;
    let shadowsDirty = true;
    let environment;
    function queueFrame() {
        clearTimeout(idleTimer);
        if (!disposed && !frame) frame = requestAnimationFrame(render);
    }
    function refreshShadows() {
        shadowsDirty = true;
        queueFrame();
    }
    const world = createCityModels(refreshShadows);
    const characterModels = createCityCharacterModels(refreshShadows);
    const platform = new THREE.Group();
    scene.add(platform);
    world.slab(platform, 0x1e3831, boardWidth + .78, .50, boardWidth + .78, -.23, .19);
    world.slab(platform, 0x987146, boardWidth + .59, .092, boardWidth + .59, .021, .044, .63);
    world.slab(platform, 0x305045, boardWidth + .50, .32, boardWidth + .50, .201, .145);
    world.slab(platform, 0xab8a56, boardWidth + .33, .086, boardWidth + .33, .368, .042, .58);
    world.slab(platform, 0xc2a981, boardWidth + .21, .12, boardWidth + .21, .416, .057);
    const floor = createFloor(scene);

    const town = world.town(scene, surface, (citySideLength - 1) * spacing / 9.38);
    const effects = createCityEffects(scene, town.plazaHeight);
    const atlas = tileAtlas();
    scene.add(atlas.board);
    const landmarks = new THREE.Group();
    scene.add(landmarks);
    cityTiles.forEach((tile, index) => {
        const kind = tile.kind === 'service' ? (tile.name === 'Trạm Điện' ? 'power' : 'water') : tile.kind;
        if (kind === 'land') return;
        // Corners keep their scenery in the inner diagonal; other tiles use the lot behind them.
        const corner = index % citySideLength === 0;
        const point = corner ? onTile(index, -.93, -.93, lotHeight) : onTile(index, 0, -lotDepth, lotHeight);
        world.landmark(landmarks, kind, point.x, point.y, point.z, -rotations[index]);
    });

    const outlineBox = new THREE.BoxGeometry(spacing - .03, .027, spacing - .03);
    const highlightGeometry = new THREE.EdgesGeometry(outlineBox);
    outlineBox.dispose();
    const highlightMaterial = new THREE.LineBasicMaterial({ color: 0xf2b541, toneMapped: false });
    const highlight = new THREE.LineSegments(highlightGeometry, highlightMaterial);
    const foreclosureGeometry = new THREE.RingGeometry((spacing - .2) / Math.SQRT2, (spacing + .035) / Math.SQRT2, 4, 1, Math.PI / 4);
    foreclosureGeometry.rotateX(-Math.PI / 2);
    const foreclosureMaterial = new THREE.MeshBasicMaterial({ color: 0xffbd35, toneMapped: false });
    const foreclosureHighlight = new THREE.Mesh(foreclosureGeometry, foreclosureMaterial);
    foreclosureHighlight.visible = false;
    scene.add(highlight, foreclosureHighlight);
    const structures = points.map(() => ({ key: '', object: null, entrance: null, bomb: null }));
    const pawns = playerColors.map((_, seat) => {
        const object = new THREE.Group();
        const fallback = world.pawn(seat);
        object.add(fallback);
        object.visible = false;
        scene.add(object);
        return { object, fallback, character: null, actor: null, heading: .35, position: null, animations: [] };
    });
    const offsets = [[-.45, -.33], [-.15, -.33], [.15, -.33], [.45, -.33]];
    function destination(index, seat) {
        return onTile(index, ...offsets[seat], .016);
    }
    const turnRingGeometry = new THREE.RingGeometry(.152, .192, 48).rotateX(-Math.PI / 2);
    const turnRingMaterial = new THREE.MeshBasicMaterial({ color: playerColors[0], transparent: true, opacity: .92, depthWrite: false, toneMapped: false });
    const turnRing = new THREE.Mesh(turnRingGeometry, turnRingMaterial);
    turnRing.visible = false;
    scene.add(turnRing);
    let activeSeat = null;
    let winner = null;
    let celebrateAt = Infinity;

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const focus = new THREE.Vector3();
    const desiredFocus = new THREE.Vector3();
    const overview = new THREE.Vector3(0, .05, 0);
    const ray = new THREE.Raycaster();
    let initialized = false;
    let moveFocus = null;
    let eventFocus = null;
    let foreclosureIndex = null;
    let foreclosureFocus = null;
    let pendingCoins = null;
    let angle = baseAngle;
    let cameraView = 'player';
    let elevation = cameraViews[cameraView].elevation;
    let zoom = cameraViews[cameraView].zoom;
    let shownAngle = angle;
    let shownElevation = elevation;
    let displayedZoom = zoom;
    let spin = 0;
    let pinch = null;
    const pan = new THREE.Vector3();
    const touches = new Map();
    let manualCamera = false;
    let settingsState = settings;
    let wasMoving = false;
    let pointer = null;
    let lastRender = 0;

    function updateCamera() {
        const reach = Math.cos(shownElevation) * 28;
        camera.position.set(focus.x + Math.sin(shownAngle) * reach, focus.y + Math.sin(shownElevation) * 28,
            focus.z + Math.cos(shownAngle) * reach);
        camera.lookAt(focus);
        camera.zoom = displayedZoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }

    function render(now) {
        frame = 0;
        const dt = lastRender ? Math.min(70, now - lastRender) : 16;
        lastRender = now;
        let moving = false;
        let animated = false;
        let idling = false;
        pawns.forEach((pawn, seat) => {
            const { object, animations, actor } = pawn;
            if (!object.visible) return;
            while (animations.length && now >= animations[0].end) {
                const finished = animations.shift();
                object.position.copy(destination(finished.route.at(-1).index, seat));
                shadowsDirty = true;
            }
            const [animation] = animations;
            if (!animation || now < animation.start) {
                const celebrating = !reducedMotion.matches && winner === seat && now >= celebrateAt && now < celebrateAt + 1180;
                const playing = !reducedMotion.matches && (seat === activeSeat || celebrating);
                if (actor?.update(celebrating ? 'Celebrate' : 'Idle', dt / 1000, !playing)) shadowsDirty = true;
                animated ||= Boolean(animation || actor && celebrating);
                idling ||= Boolean(actor && playing && !celebrating);
                if (!animation && moveFocus === seat) {
                    moveFocus = null;
                    eventFocus ??= { point: object.position.clone(), until: now + 620, zoom: 1.24 };
                }
                return;
            }
            const time = now - animation.start;
            const step = Math.min(Math.floor(time / animation.stepTime), animation.route.length - 1);
            const t = THREE.MathUtils.clamp(time / animation.stepTime - step, 0, 1);
            if (t >= .7 && step !== animation.soundedStep && animation.route[step].hop === .19) {
                animation.soundedStep = step;
                onStep?.();
            }
            const from = step === 0 ? animation.origin : destination(animation.route[step - 1].index, seat);
            const to = destination(animation.route[step].index, seat);
            object.position.lerpVectors(from, to, t);
            const hop = actor ? .57 : 1;
            object.position.y += Math.sin(t * Math.PI) * animation.route[step].hop * hop;
            if (actor) {
                pawn.heading = Math.atan2(to.x - from.x, to.z - from.z);
                actor.group.rotation.y = pawn.heading;
                actor.update('Walk', dt / 1000, false);
            }
            shadowsDirty = true;
            moving = true;
            moveFocus = seat;
        });
        structures.forEach(entry => {
            if (entry.entrance === null) return;
            const t = Math.min(1, (now - entry.entrance) / 440);
            const scale = .14 + .86 * (1 - (1 - t) ** 3) + Math.sin(Math.PI * t) * .10;
            entry.object.scale.setScalar(scale);
            shadowsDirty = true;
            if (t < 1) animated = true;
            else entry.entrance = null;
        });
        if (pendingCoins && now >= pendingCoins.start) {
            effects.coins(pendingCoins.point, now);
            pendingCoins = null;
        }
        const effectState = effects.render(now);
        shadowsDirty ||= effectState.diceMoved;
        animated ||= effectState.animated;
        if (moving !== wasMoving) {
            wasMoving = moving;
            onMovement?.(moving);
        }

        if (eventFocus && now >= eventFocus.until) eventFocus = null;
        if (spin) {
            angle += spin * dt;
            spin *= Math.exp(-dt / 260);
            if (Math.abs(spin) < .00002) spin = 0;
        }
        const automatic = settingsState.follow && !manualCamera && !pointer?.dragged && !reducedMotion.matches;
        const followed = cameraView === 'player' ? pawns[moveFocus ?? activeSeat] : null;
        const following = Boolean(followed?.object.visible);
        const tracking = !following && automatic && moveFocus !== null;
        const event = !following && automatic && eventFocus && now >= (eventFocus.start ?? 0) ? eventFocus : null;
        if (foreclosureFocus) {
            desiredFocus.copy(points[foreclosureIndex]);
        } else if (following) {
            const followDistance = camera.right < camera.top ? .18 : .3;
            desiredFocus.lerpVectors(overview, followed.object.position, followDistance);
            desiredFocus.y = .17;
        } else if (tracking || event) {
            desiredFocus.copy(tracking ? pawns[moveFocus].object.position : event.point).multiplyScalar(tracking ? .54 : .68);
            desiredFocus.y = .17;
        } else {
            desiredFocus.copy(overview).add(pan);
        }
        const targetZoom = foreclosureFocus?.zoom ?? (tracking ? Math.max(zoom, 1.28) : event ? Math.max(zoom, event.zoom) : zoom);
        const easing = reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 112);
        const turning = reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 150);
        focus.lerp(desiredFocus, easing);
        displayedZoom += (targetZoom - displayedZoom) * easing;
        shownAngle += (angle - shownAngle) * turning;
        shownElevation += (elevation - shownElevation) * turning;
        const easingCamera = Boolean(spin) || focus.distanceToSquared(desiredFocus) > .000006 ||
            Math.abs(displayedZoom - targetZoom) > .001 || Math.abs(angle - shownAngle) > .0005 ||
            Math.abs(elevation - shownElevation) > .0005;
        if (!easingCamera) {
            focus.copy(desiredFocus);
            displayedZoom = targetZoom;
            shownAngle = angle;
            shownElevation = elevation;
        }
        const turnPawn = pawns[activeSeat]?.object;
        turnRing.visible = Boolean(turnPawn?.visible);
        if (turnRing.visible) turnRing.position.set(turnPawn.position.x, surface + .009, turnPawn.position.z);
        updateCamera();
        renderer.shadowMap.needsUpdate = shadowsDirty;
        shadowsDirty = false;
        try {
            renderer.render(scene, camera);
        } catch (error) {
            onFailure(error);
            return;
        }
        if (moving || animated || (automatic && eventFocus) || easingCamera || pendingCoins) queueFrame();
        else if (idling) idleTimer = setTimeout(queueFrame, Math.max(0, 42 - (performance.now() - now)));
    }

    function resize() {
        const { width, height } = viewport.getBoundingClientRect();
        if (!width || !height) return;
        const ratio = width / height;
        const halfHeight = Math.max(boardWidth * .63, boardWidth * .7 / ratio);
        camera.left = -halfHeight * ratio;
        camera.right = halfHeight * ratio;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        renderer.setSize(width, height, false);
        updateCamera();
        queueFrame();
    }

    function setSettings(next) {
        settingsState = next;
        const quality = qualityLevels[next.quality] ?? qualityLevels.medium;
        const night = next.night;
        world.lighting(night);
        scene.background = new THREE.Color(night ? 0x0d1e2b : 0x2f5444);
        scene.fog.color.copy(scene.background);
        floor.light(night);
        sky.color.set(night ? 0x9db6ff : 0xffefd2);
        sky.groundColor.set(night ? 0x3e6068 : 0x84a08d);
        sky.intensity = night ? 1.40 : 1.82;
        sun.color.set(night ? 0xffcca1 : 0xffe1b5);
        sun.intensity = night ? 1.06 : 2.46;
        fill.intensity = night ? 1.08 : .69;
        renderer.toneMappingExposure = night ? .78 : .93;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.ratio));
        renderer.shadowMap.enabled = sun.castShadow = Boolean(quality.shadows);
        if (quality.shadows && sun.shadow.mapSize.x !== quality.shadows) {
            sun.shadow.map?.dispose();
            sun.shadow.map = null;
            sun.shadow.mapSize.setScalar(quality.shadows);
        }
        town.detail.visible = quality.detail;
        if (quality.environment && !environment) {
            const generator = new THREE.PMREMGenerator(renderer);
            const room = new RoomEnvironment();
            try { environment = generator.fromScene(room, .022); }
            finally { room.dispose(); generator.dispose(); }
        }
        scene.environment = quality.environment ? environment.texture : null;
        scene.environmentIntensity = night ? .21 : .41;
        resize();
        refreshShadows();
    }

    const controls = new AbortController();
    const eventOptions = { signal: controls.signal };
    const resizeObserver = new ResizeObserver(resize);
    function dispose() {
        if (disposed) return;
        disposed = true;
        tileHint.hidden = true;
        canvas.setAttribute('aria-label', boardLabel);
        cancelAnimationFrame(frame);
        clearTimeout(idleTimer);
        controls.abort();
        resizeObserver.disconnect();
        highlightGeometry.dispose();
        highlightMaterial.dispose();
        foreclosureGeometry.dispose();
        foreclosureMaterial.dispose();
        turnRingGeometry.dispose();
        turnRingMaterial.dispose();
        sun.shadow.dispose();
        environment?.dispose();
        floor.dispose();
        atlas.dispose();
        effects.dispose();
        characterModels.dispose(pawns);
        world.dispose();
        scene.clear();
        renderer.dispose();
    }

    function pickedTile(event) {
        const bounds = canvas.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(
            (event.clientX - bounds.left) / bounds.width * 2 - 1,
            1 - (event.clientY - bounds.top) / bounds.height * 2
        ), camera);
        return ray.intersectObjects(atlas.targets, false)[0]?.object.userData.tile;
    }

    const cameraBar = viewport.querySelector('.city-camera-bar');
    function markView() {
        for (const button of cameraBar?.querySelectorAll('[data-camera-view]') ?? []) {
            button.setAttribute('aria-pressed', String(button.dataset.cameraView === cameraView));
        }
    }

    function nearestSide(offset = 0) {
        return baseAngle + (Math.round((angle - baseAngle) / quarterTurn) + offset) * quarterTurn;
    }

    function setView(name) {
        const preset = cameraViews[name];
        if (!preset) return;
        foreclosureFocus = null;
        cameraView = name;
        angle = nearestSide();
        elevation = preset.elevation;
        zoom = preset.zoom;
        spin = 0;
        pan.set(0, 0, 0);
        manualCamera = false;
        eventFocus = null;
        markView();
        queueFrame();
    }

    function rotateSide(direction) {
        spin = 0;
        angle = nearestSide(direction);
        queueFrame();
    }

    function adjustView(yaw, tilt, scale) {
        angle = yaw;
        elevation = THREE.MathUtils.clamp(tilt, minElevation, maxElevation);
        const nextZoom = THREE.MathUtils.clamp(scale, .68, 3.4);
        if (foreclosureFocus) foreclosureFocus.zoom = nextZoom;
        else zoom = nextZoom;
        manualCamera = true;
        eventFocus = null;
        tileHint.hidden = true;
        queueFrame();
    }

    // Turning keeps the follow view locked on the pawn; any other manual move frees the camera.
    function leaveView(turning = false) {
        if (cameraView === 'custom' || (turning && cameraView === 'player')) return;
        cameraView = 'custom';
        markView();
    }

    const panRight = new THREE.Vector3();
    const panForward = new THREE.Vector3();
    const cameraZoom = () => foreclosureFocus?.zoom ?? zoom;

    function panBy(dx, dy) {
        const height = canvas.clientHeight || 1;
        const unit = (camera.top - camera.bottom) / displayedZoom / height;
        panRight.set(Math.cos(shownAngle), 0, -Math.sin(shownAngle));
        panForward.set(-Math.sin(shownAngle), 0, -Math.cos(shownAngle));
        // The settled pan target starts from the current focus so a following view hands over smoothly.
        if (cameraView === 'player' || foreclosureFocus) pan.copy(focus).sub(overview).setY(0);
        if (foreclosureFocus) {
            zoom = foreclosureFocus.zoom;
            foreclosureFocus = null;
        }
        pan.addScaledVector(panRight, -dx * unit).addScaledVector(panForward, dy * unit / Math.max(.35, Math.sin(shownElevation)));
        const limit = boardWidth * .55;
        pan.x = THREE.MathUtils.clamp(pan.x, -limit, limit);
        pan.z = THREE.MathUtils.clamp(pan.z, -limit, limit);
        leaveView();
        manualCamera = true;
        eventFocus = null;
        tileHint.hidden = true;
        queueFrame();
    }

    function touchSpread() {
        const [a, b] = [...touches.values()];
        return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }

    cameraBar?.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.cameraView) setView(button.dataset.cameraView);
        else if (button.dataset.camera === 'left') rotateSide(-1);
        else if (button.dataset.camera === 'right') rotateSide(1);
        else if (button.dataset.camera === 'in') adjustView(angle, elevation, cameraZoom() * 1.22);
        else if (button.dataset.camera === 'out') adjustView(angle, elevation, cameraZoom() / 1.22);
    }, eventOptions);
    markView();

    canvas.addEventListener('contextmenu', event => event.preventDefault(), eventOptions);
    canvas.addEventListener('dblclick', () => setView(cameraView === 'custom' ? 'player' : cameraView), eventOptions);
    canvas.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') {
            touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (touches.size === 2) {
                pointer = null;
                pinch = { ...touchSpread(), zoom: cameraZoom() };
                canvas.setPointerCapture(event.pointerId);
                return;
            }
        }
        if (touches.size > 2 || (event.button !== 0 && event.button !== 2)) return;
        spin = 0;
        pointer = {
            id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY,
            lastTime: event.timeStamp, velocity: 0, angle, elevation, dragged: false, panning: event.button === 2 || event.shiftKey
        };
        canvas.setPointerCapture(event.pointerId);
    }, eventOptions);
    canvas.addEventListener('pointermove', event => {
        if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch && touches.size === 2) {
            const spread = touchSpread();
            adjustView(angle, elevation, pinch.zoom * spread.distance / pinch.distance);
            panBy(spread.x - pinch.x, spread.y - pinch.y);
            pinch.x = spread.x;
            pinch.y = spread.y;
            return;
        }
        if (!pointer) {
            if (event.pointerType === 'touch') return;
            const index = pickedTile(event);
            const tile = cityTiles[index];
            const ownerName = structures[index]?.ownerName;
            tileHint.hidden = !tile;
            if (tile) tileHint.textContent = tile.name + ' · ' +
                (ownerName ?? (tile.price ? 'Giá ' + money.format(tile.price) : cityLabels[tile.kind]));
            return;
        }
        if (pointer.id !== event.pointerId) return;
        const dx = event.clientX - pointer.x;
        const dy = event.clientY - pointer.y;
        if (Math.hypot(dx, dy) > 5) pointer.dragged = true;
        if (pointer.dragged) {
            if (pointer.panning) {
                panBy(event.clientX - pointer.lastX, event.clientY - pointer.lastY);
            } else {
                const elapsed = Math.max(1, event.timeStamp - pointer.lastTime);
                pointer.velocity = -(event.clientX - pointer.lastX) * .008 / elapsed;
                adjustView(pointer.angle - dx * .008, pointer.elevation + dy * .007, cameraZoom());
                leaveView(true);
            }
        }
        pointer.lastX = event.clientX;
        pointer.lastY = event.clientY;
        pointer.lastTime = event.timeStamp;
    }, eventOptions);
    canvas.addEventListener('pointerup', event => {
        touches.delete(event.pointerId);
        if (touches.size < 2) pinch = null;
        if (pointer?.id !== event.pointerId) return;
        const { dragged, panning, velocity, lastTime } = pointer;
        pointer = null;
        if (dragged) {
            // A quick flick keeps the board turning briefly, like a physical turntable.
            if (!panning && !reducedMotion.matches && event.timeStamp - lastTime < 80) spin = THREE.MathUtils.clamp(velocity, -.006, .006);
            queueFrame();
            return;
        }
        const index = pickedTile(event);
        if (index !== undefined) select(index);
    }, eventOptions);
    canvas.addEventListener('pointerleave', () => { tileHint.hidden = true; }, eventOptions);
    function cancelPointer(event) {
        touches.delete(event.pointerId);
        if (touches.size < 2) pinch = null;
        if (pointer?.id !== event.pointerId) return;
        pointer = null;
        queueFrame();
    }
    canvas.addEventListener('pointercancel', cancelPointer, eventOptions);
    canvas.addEventListener('lostpointercapture', cancelPointer, eventOptions);
    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
        const delta = THREE.MathUtils.clamp(event.deltaY * unit, -220, 220);
        adjustView(angle, elevation, cameraZoom() * Math.exp(-delta * .002));
    }, { ...eventOptions, passive: false });
    canvas.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const views = { 1: 'overview', 2: 'top', 3: 'street', 4: 'player', 0: 'overview', Home: 'overview' };
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        if (Object.hasOwn(views, key)) {
            event.preventDefault();
            setView(views[key]);
            return;
        }
        if (key === 'q' || key === 'e') {
            event.preventDefault();
            rotateSide(key === 'q' ? -1 : 1);
            return;
        }
        if (event.shiftKey && key.startsWith('Arrow')) {
            event.preventDefault();
            const step = 46;
            panBy(key === 'ArrowLeft' ? step : key === 'ArrowRight' ? -step : 0, key === 'ArrowUp' ? step : key === 'ArrowDown' ? -step : 0);
            return;
        }
        const adjustments = {
            ArrowLeft: [-.15, 0, 1], ArrowRight: [.15, 0, 1],
            ArrowUp: [0, -.12, 1], ArrowDown: [0, .12, 1],
            '+': [0, 0, 1.16], '=': [0, 0, 1.16], '-': [0, 0, 1 / 1.16]
        };
        if (!Object.hasOwn(adjustments, key)) return;
        event.preventDefault();
        const [yaw, tilt, scale] = adjustments[key];
        adjustView(angle + yaw, elevation + tilt, cameraZoom() * scale);
        if (yaw || tilt) leaveView(true);
    }, eventOptions);
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        onFailure(new Error('WebGL context lost'));
    }, eventOptions);

    try {
        setSettings(settings);
        resizeObserver.observe(viewport);
        world.preload().then(() => {
            if (disposed) return;
            for (const group of [town.core, town.detail, landmarks]) world.batch(group);
            refreshShadows();
        });
    } catch (error) {
        dispose();
        throw error;
    }

    return {
        update(game, selected, feedback, snap = false) {
            if (disposed) return;
            const fresh = !initialized || snap;
            const freshTravel = !fresh && feedback ? game.travel : null;
            initialized = true;
            if (fresh) {
                effects.reset();
                moveFocus = eventFocus = pendingCoins = null;
                celebrateAt = Infinity;
            }
            if (freshTravel?.length || feedback?.dice || feedback?.focus != null) manualCamera = false;
            const nextForeclosure = cityForeclosureIndex(game);
            if (nextForeclosure !== foreclosureIndex) {
                foreclosureIndex = nextForeclosure;
                foreclosureHighlight.visible = foreclosureIndex !== null;
                canvas.setAttribute('aria-label', foreclosureIndex === null ? boardLabel :
                    boardLabel + ' · Đấu giá tài sản hết hạn chuộc: ' + cityTiles[foreclosureIndex].name);
                foreclosureFocus = null;
                if (foreclosureIndex !== null) {
                    foreclosureFocus = { zoom: 2.15 };
                    spin = 0;
                    foreclosureHighlight.position.copy(points[foreclosureIndex]);
                    foreclosureHighlight.position.y += .034;
                }
            }
            const now = performance.now();
            const diceDelay = feedback?.dice?.length >= 2 ? effects.roll(feedback.dice, now, reducedMotion.matches) : 0;
            const changedLots = [];
            highlight.visible = selected !== foreclosureIndex;
            highlight.position.copy(points[selected]).add(new THREE.Vector3(0, .017, 0));
            structures.forEach((current, index) => {
                const lot = game.lots[index];
                const haunted = cityHauntedTurns(game, index) > 0;
                const key = [lot?.owner, lot?.level, lot?.mortgaged, haunted].join('/');
                const ownerName = lot?.owner == null ? null : cityPlayerName(game, lot.owner);
                const stopSign = cityHasStopSign(game, index);
                const bomb = cityHasBomb(game, index);
                const bombChanged = bomb !== Boolean(current.bomb);
                if (key !== current.key || ownerName !== current.ownerName || stopSign !== current.stopSign || bombChanged) {
                    atlas.paint(index, lot, haunted, stopSign, bomb, ownerName);
                }
                current.ownerName = ownerName;
                current.stopSign = stopSign;
                if (bombChanged) {
                    current.bomb?.removeFromParent();
                    current.bomb = bomb ? world.bomb(scene) : null;
                    if (current.bomb) {
                        current.bomb.position.copy(onTile(index, .28, .29, .008));
                        current.bomb.rotation.y = -rotations[index];
                    }
                    shadowsDirty = true;
                }
                if (key === current.key) return;
                const appeared = !fresh && lot?.owner != null &&
                    (!current.object || lot.level > current.level || lot.owner !== current.owner);
                current.object?.removeFromParent();
                current.object = null;
                current.entrance = null;
                current.key = key;
                current.level = lot?.level;
                current.owner = lot?.owner;
                shadowsDirty = true;
                if (lot?.owner == null) return;
                const offset = index % citySideLength;
                // Lots beside a corner lean away from it so neighbouring lots never collide.
                const shift = offset === 1 ? -.3 : offset === citySideLength - 1 ? .3 : 0;
                const object = world.lot(scene, { ...lot, group: cityTiles[index].group, land: cityTiles[index].kind === 'land' });
                object.position.copy(onTile(index, shift, -lotDepth, lotHeight));
                object.rotation.y = -rotations[index];
                current.object = object;
                if (appeared && !reducedMotion.matches) {
                    current.entrance = now;
                    object.scale.setScalar(.14);
                }
                if (appeared) changedLots.push(index);
            });

            let movementEnd = now + diceDelay;
            pawns.forEach((pawn, seat) => {
                const player = game.players[seat];
                characterModels.update(pawn, player?.run?.character, playerColors[seat]);
                const visible = Boolean(player && !player.out);
                if (pawn.object.visible !== visible) shadowsDirty = true;
                pawn.object.visible = visible;
                if (!visible) {
                    pawn.position = null;
                    pawn.animations.length = 0;
                    if (moveFocus === seat) moveFocus = null;
                    return;
                }
                const target = player.position;
                if (fresh || pawn.position === null || reducedMotion.matches) {
                    pawn.object.position.copy(destination(target, seat));
                    if (fresh) {
                        pawn.heading = .35;
                        if (pawn.actor) pawn.actor.group.rotation.y = pawn.heading;
                    }
                    pawn.animations.length = 0;
                    shadowsDirty = true;
                } else {
                    const route = cityMovement(freshTravel, seat, pawn.position, target);
                    if (route.length) {
                        const previous = pawn.animations.at(-1);
                        const start = Math.max(now + diceDelay, previous?.end ?? now);
                        const stepTime = Math.min(170, 1400 / route.length);
                        pawn.animations.push({ route, start, stepTime, end: start + route.length * stepTime,
                            origin: previous ? destination(pawn.position, seat) : pawn.object.position.clone() });
                    }
                }
                movementEnd = Math.max(movementEnd, pawn.animations.at(-1)?.end ?? now);
                pawn.position = target;
            });
            if (!fresh && game.winner != null && game.winner !== winner && !reducedMotion.matches) celebrateAt = movementEnd;
            winner = game.winner;
            activeSeat = winner == null ? game.turn : null;
            if (activeSeat != null) turnRingMaterial.color.setHex(playerColors[activeSeat]);
            const center = feedback?.focus ?? changedLots[0];
            if (center != null && settingsState.follow && !reducedMotion.matches) {
                eventFocus = { point: points[center], start: movementEnd, until: movementEnd + 1450, zoom: 1.49 };
            }
            if (feedback?.coins != null && !reducedMotion.matches) {
                pendingCoins = { point: points[feedback.coins], start: movementEnd };
            }
            queueFrame();
            return movementEnd;
        },
        settings(next) { setSettings(next); },
        dispose
    };
}
