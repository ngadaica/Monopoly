import * as THREE from '../lib/three/three.module.min.js';
import { RoundedBoxGeometry } from '../lib/three/addons/geometries/RoundedBoxGeometry.js';
import { createCityAssets } from './city-assets.js?v=2';

export const playerColors = [0xb73e42, 0x187fae, 0xbb741a, 0x258158];

const nature = name => 'quaternius-nature/' + name + '.gltf';
const props = name => 'quaternius-props/' + name + '.gltf';
const paths = {
    townA: 'kaykit-city/building_A_withoutBase.gltf', townB: 'kaykit-city/building_B_withoutBase.gltf',
    townD: 'kaykit-city/building_D_withoutBase.gltf', townF: 'kaykit-city/building_F_withoutBase.gltf',
    hotel0: 'kaykit-city/building_C_withoutBase.gltf', hotel1: 'kaykit-city/building_E_withoutBase.gltf',
    hotel2: 'kaykit-city/building_G_withoutBase.gltf', hotel3: 'kaykit-city/building_H_withoutBase.gltf',
    bush: 'kaykit-city/bush.gltf', lamp: 'kaykit-city/streetlight.gltf',
    road: 'kaykit-city/road_straight.gltf', junction: 'kaykit-city/road_junction.gltf',
    taxi: 'kaykit-city/car_taxi.gltf', sedan: 'kaykit-city/car_sedan.gltf', patrol: 'kaykit-city/car_police.gltf',
    hatchback: 'kaykit-city/car_hatchback.gltf', hydrant: 'kaykit-city/firehydrant.gltf',
    signal: 'kaykit-city/trafficlight_A.gltf', reservoir: 'kaykit-city/watertower.gltf',
    shop: 'kenney-commercial/building-a.glb', office: 'kenney-commercial/building-c.glb',
    villa: 'kenney-suburban/building-type-a.glb', cottage: 'kenney-suburban/building-type-j.glb',
    tree2: nature('CommonTree_3'), tree3: nature('CommonTree_4'), tree4: nature('CommonTree_5'), pine0: nature('Pine_1'), pine1: nature('Pine_3'),
    pine2: nature('Pine_5'), flame: nature('TwistedTree_1'), shrub: nature('Bush_Common'),
    bloom: nature('Bush_Common_Flowers'), flowers0: nature('Flower_3_Group'), flowers1: nature('Flower_4_Group'),
    fern: nature('Fern_1'), leafy: nature('Plant_1_Big'), sprout: nature('Plant_7_Big'), grass: nature('Grass_Common_Short'),
    wisp: nature('Grass_Wispy_Short'), reeds: nature('Grass_Common_Tall'), clover: nature('Clover_1'),
    mushroom: nature('Mushroom_Common'), rock0: nature('Rock_Medium_1'), rock1: nature('Rock_Medium_2'),
    rock2: nature('Rock_Medium_3'), pebble0: nature('Pebble_Round_1'), pebble1: nature('Pebble_Round_3'),
    pebble2: nature('Pebble_Square_2'),
    stall: props('Stall_Empty'), cart: props('Stall_Cart_Empty'), barrel: props('Barrel'), apples: props('Barrel_Apples'),
    crate: props('Crate_Wooden'), appleCrate: props('FarmCrate_Apple'), carrotCrate: props('FarmCrate_Carrot'),
    seat: props('Bench'), banner: props('Banner_1_Cloth'), pennant: props('Banner_2_Cloth'), coins0: props('Coin_Pile'),
    coins1: props('Coin_Pile_2'), chest: props('Chest_Wood'), scroll: props('Scroll_2'), books: props('Book_Stack_2'),
    cage: props('Cage_Small'), chain: props('Chain_Coil'), satchel: props('Pouch_Large'), chalice: props('Chalice'),
    key: props('Key_Gold'), table: props('Table_Large'), stool: props('Stool'), torch: props('Torch_Metal'),
    vase: props('Vase_2'), urn: props('Vase_4'), bucket: props('Bucket_Wooden_1'), candles: props('CandleStick_Triple')
};
const gold = { gold: true };
const emblems = [['chalice', .22, gold], ['key', .22, gold], ['chest', .16], ['coins1', .16, gold]];
const treeKeys = ['tree2', 'tree3', 'tree4', 'pine0', 'pine1', 'pine2', 'flame'];

function random(seed) {
    return () => {
        seed = seed + 0x6d2b79f5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

export function createCityModels(onChange) {
    const assets = createCityAssets(paths, onChange);
    const materials = new Map();
    const geometries = new Set();
    const batches = [];
    const lamps = [];
    function geometry(value) { geometries.add(value); return value; }
    const cube = geometry(new THREE.BoxGeometry());
    const sphere = geometry(new THREE.IcosahedronGeometry(.5, 1));
    const bombBody = geometry(new THREE.SphereGeometry(.25, 24, 16));
    const bombFuse = geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, .53, 0), new THREE.Vector3(.014, .62, 0),
        new THREE.Vector3(.072, .66, 0), new THREE.Vector3(.14, .64, 0)
    ]), 12, .019, 8));
    const cylinder = geometry(new THREE.CylinderGeometry(.5, .5, 1, 16));
    const eave = geometry(new THREE.CylinderGeometry(.48, .71, 1, 4));
    const trim = geometry(new THREE.TorusGeometry(1, .085, 8, 40));
    const plinth = geometry(new RoundedBoxGeometry(.96, .06, .48, 2, .022));
    const turf = geometry(new RoundedBoxGeometry(.87, .02, .39, 2, .008));
    const pawnBody = geometry(new THREE.LatheGeometry([
        [0, 0], [.128, 0], [.137, .013], [.131, .031], [.104, .043], [.081, .061], [.065, .098], [.058, .146],
        [.07, .159], [.083, .17], [.081, .182], [.064, .19], [0, .19]
    ].map(([radius, y]) => new THREE.Vector2(radius, y)), 40));

    function material(color, metalness = 0) {
        const id = color + '/' + metalness;
        if (!materials.has(id)) materials.set(id, new THREE.MeshStandardMaterial({
            color, metalness, roughness: metalness ? .39 : .77
        }));
        return materials.get(id);
    }

    function lacquer(color) {
        const id = 'lacquer/' + color;
        if (!materials.has(id)) materials.set(id, new THREE.MeshPhysicalMaterial({
            color, roughness: .3, metalness: .04, clearcoat: 1, clearcoatRoughness: .12
        }));
        return materials.get(id);
    }

    function part(parent, shape, color, size, position, metalness = 0) {
        const mesh = new THREE.Mesh(shape, typeof color === 'object' ? color : material(color, metalness));
        mesh.position.set(...position);
        mesh.scale.set(...size);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    const box = (parent, color, w, h, d, x, y, z) => part(parent, cube, color, [w, h, d], [x, y, z]);
    const round = (parent, color, w, h, d, x, y, z) => part(parent, cylinder, color, [w, h, d], [x, y, z]);

    function slab(parent, color, w, h, d, y, radius, metalness) {
        return part(parent, geometry(new RoundedBoxGeometry(w, h, d, 4, radius)), color, [1, 1, 1], [0, y, 0], metalness);
    }

    function group(parent, x, y, z) {
        const object = new THREE.Group();
        object.position.set(x, y, z);
        parent.add(object);
        return object;
    }

    function fallbackFor(key, size) {
        const fallback = new THREE.Group();
        if (treeKeys.includes(key)) {
            round(fallback, 0x785946, .12, .56, .12, 0, .28, 0);
            part(fallback, sphere, key === 'flame' ? 0xc4583a : 0x5d8657, [.59, .68, .56], [0, .65, 0]);
            fallback.scale.setScalar(size);
        } else if (['shop', 'office', 'villa', 'cottage', 'townA', 'townB', 'townD', 'townF'].includes(key) || key.startsWith('hotel')) {
            shophouse(fallback, key.startsWith('hotel') ? 0xe8b36e : 0xcaab7d, size * .64, size * .69, size * .68);
        } else if (['taxi', 'sedan', 'patrol', 'hatchback'].includes(key)) {
            box(fallback, key === 'taxi' ? 0xe1b951 : 0x8da4a0, .54 * size, .105 * size, .23 * size, 0, .074 * size, 0);
        } else {
            return null;
        }
        return fallback;
    }

    function prop(parent, key, size, x, z, angle = 0, y = 0, finish) {
        const model = assets.place(parent, key, size, fallbackFor(key, size), finish);
        model.position.set(x, y, z);
        model.rotation.y = angle;
        return model;
    }

    function shophouse(parent, color, width, height, depth, roofColor = 0x984d38) {
        box(parent, 0xd0af82, width + .1, .05, depth + .1, 0, .025, 0);
        box(parent, color, width, height, depth, 0, height / 2 + .04, 0);
        for (const side of [-1, 1]) {
            box(parent, 0xefd9ad, .042, height, .025, side * (width / 2 - .038), height / 2 + .04, depth / 2);
            box(parent, 0x43706a, .088, height * .24, .028, side * width * .25, height * .73, depth / 2);
        }
        box(parent, 0x31554e, width * .48, height * .38, .027, 0, height * .25, depth / 2);
        box(parent, 0xd8ae67, width + .07, .055, depth + .08, 0, height * .48, .031);
        if (width >= .50) {
            for (const x of [-.18, .18]) {
                round(parent, 0x9b5944, .012, .059, .012, x, height * .41, depth / 2 + .04);
                part(parent, sphere, 0xb34e36, [.054, .067, .054], [x, height * .35, depth / 2 + .04]);
            }
            const awning = box(parent, roofColor, width * .74, .021, .112, 0, height * .50, depth / 2 + .042);
            awning.rotation.x = .20;
        }
        box(parent, roofColor, width + .095, .045, depth + .09, 0, height + .051, 0);
        part(parent, eave, roofColor, [width, .105, depth], [0, height + .095, 0]).rotation.y = Math.PI / 4;
    }

    function pawn(seat) {
        const token = new THREE.Group();
        const color = playerColors[seat];
        part(token, pawnBody, lacquer(color), [1, 1, 1], [0, 0, 0]);
        for (const [radius, y] of [[.121, .031], [.078, .169]]) {
            part(token, trim, 0xe0b04f, [radius, radius, radius], [0, y, 0], .85).rotation.x = -Math.PI / 2;
        }
        const [key, size, finish] = emblems[seat];
        const fallback = new THREE.Group();
        part(fallback, sphere, 0xe0b04f, [.12, .14, .12], [0, .07, 0], .85);
        const emblem = assets.place(token, key, size, fallback, finish);
        emblem.position.y = .186;
        emblem.rotation.y = seat * .6 - .4;
        token.scale.setScalar(1.12);
        return token;
    }

    function bomb(parent) {
        const model = group(parent, 0, 0, 0);
        part(model, bombBody, lacquer(0x293347), [1, 1, 1], [0, .25, 0]);
        round(model, 0xc18744, .155, .075, .155, 0, .505, 0);
        part(model, bombFuse, 0xc59755, [1, 1, 1], [0, 0, 0]);
        const spark = part(model, sphere, 0xff9b36, [.095, .095, .095], [.14, .64, 0]);
        spark.material.emissive.setHex(0xff6f14);
        spark.material.emissiveIntensity = .85;
        part(model, sphere, 0xffd76a, [.043, .043, .043], [.204, .702, 0]);
        part(model, sphere, 0xffd76a, [.034, .034, .034], [.134, .73, -.018]);
        return model;
    }

    function flag(parent, color, x, z, y) {
        round(parent, 0x5b4331, .017, .4, .017, x, y + .2, z);
        part(parent, sphere, 0xe6b450, [.034, .034, .034], [x, y + .41, z], .7);
        const fallback = new THREE.Group();
        box(fallback, color, .075, .16, .008, 0, .08, 0);
        assets.place(parent, 'banner', .19, fallback, { tint: color, match: /Banner/ }).position.set(x - .047, y + .2, z);
    }

    function lot(parent, { owner, level, mortgaged, group: street, land }) {
        const model = new THREE.Group();
        parent.add(model);
        const color = mortgaged ? 0x8d918a : playerColors[owner];
        if (!land) {
            flag(model, color, .47, .14, 0);
            return model;
        }
        part(model, plinth, color, [1, 1, 1], [0, .03, 0]);
        part(model, turf, mortgaged ? 0xa9ab9f : 0x8fae6c, [1, 1, 1], [0, .062, 0]);
        const y = .071;
        if (level === 5) {
            prop(model, 'hotel' + street % 4, .58, -.08, -.02, 0, y);
            prop(model, 'shrub', .12, .19, .11, 0, y);
            prop(model, 'lamp', .24, .24, -.12, -Math.PI / 2, y);
        } else if (level) {
            for (let house = 0; house < level; house++) {
                const x = (house - (level - 1) / 2) * .2 - .05;
                prop(model, house % 2 ? 'cottage' : 'villa', .27, x, house % 2 ? .05 : -.05, 0, y);
            }
        } else {
            prop(model, 'flowers1', .13, -.24, .04, 0, y);
            prop(model, 'grass', .1, .02, .1, 1, y);
            prop(model, 'clover', .1, -.04, -.08, 2, y);
        }
        flag(model, color, .4, .14, y);
        return model;
    }

    function pavilion(parent) {
        const jade = 0x277365;
        box(parent, 0xcfb386, 1.22, .10, .99, 0, .05, 0);
        box(parent, 0xe8cca1, 1.03, .08, .82, 0, .12, 0);
        for (const x of [-.365, .365]) for (const z of [-.26, .26]) {
            round(parent, 0x853d2d, .071, .37, .071, x, .34, z);
            round(parent, 0xd4a85b, .077, .047, .077, x, .19, z);
        }
        for (const [width, depth, y] of [[.99, .79, .56], [.68, .54, .74], [.40, .32, .89]]) {
            const cap = part(parent, eave, jade, [width, .18, depth], [0, y, 0]);
            cap.rotation.y = Math.PI / 4;
            box(parent, 0xb88f45, width, .033, depth, 0, y - .077, 0);
            for (const x of [-1, 1]) for (const z of [-1, 1]) {
                const finial = box(parent, jade, .14, .03, .065, x * width * .46, y - .037, z * depth * .46);
                finial.rotation.z = x * .44;
            }
        }
        part(parent, sphere, 0xe7b452, [.096, .15, .096], [0, 1.02, 0], .45);
    }

    function pennant(parent, color, x, z) {
        round(parent, 0x5b4331, .016, .36, .016, x, .18, z);
        part(parent, sphere, 0xe6b450, [.03, .03, .03], [x, .37, z], .7);
        prop(parent, 'pennant', .15, x - .038, z, 0, .2, { tint: color, match: /Banner/ });
    }

    function landmark(parent, kind, x, y, z, angle) {
        const model = group(parent, x, y, z);
        model.rotation.y = angle;
        if (kind === 'start') {
            round(model, 0xd8b26a, .44, .03, .44, 0, .015, 0);
            prop(model, 'coins1', .2, -.05, .05, .4, .03, gold);
            prop(model, 'coins0', .15, .12, -.1, 1.3, .03, gold);
            pennant(model, 0x417859, -.17, -.15);
            pennant(model, 0xd2a243, .17, .17);
        } else if (kind === 'jail') {
            box(model, 0x8f8d7c, .46, .05, .46, 0, .025, 0);
            prop(model, 'cage', .3, -.02, -.02, .3, .05);
            prop(model, 'chain', .13, .15, .15, 0, .05);
            prop(model, 'torch', .24, -.17, .16, 0, .05);
        } else if (kind === 'send') {
            box(model, 0x777c70, .46, .04, .46, 0, .02, 0);
            prop(model, 'patrol', .34, 0, .02, Math.PI / 4, .04);
            prop(model, 'torch', .22, .17, -.16, 0, .04);
            prop(model, 'torch', .22, -.17, .17, 0, .04);
        } else if (kind === 'park') {
            round(model, 0x8faa68, .48, .04, .48, 0, .02, 0);
            round(model, 0xd7cca4, .22, .045, .22, .08, .045, .08);
            round(model, 0x488e9c, .17, .05, .17, .08, .055, .08);
            prop(model, 'tree3', .42, -.13, -.13, .5, .04);
            prop(model, 'bloom', .14, .15, -.14, 0, .04);
            prop(model, 'flowers0', .11, -.15, .16, 0, .04);
        } else if (kind === 'transit') {
            box(model, 0xc39867, .79, .044, .35, 0, .024, 0);
            box(model, 0xe7c698, .60, .17, .26, 0, .110, 0);
            box(model, 0x32706b, .72, .062, .31, 0, .213, 0);
            for (const dx of [-.19, 0, .19]) box(model, 0x547f7d, .104, .069, .015, dx, .136, .136);
            box(model, 0xf0d0a0, .105, .105, .105, 0, .27, 0);
            round(model, 0x964f3a, .13, .035, .13, 0, .334, 0);
            prop(model, 'seat', .2, -.26, .19, 0, .044);
            prop(model, 'satchel', .09, .27, .2, -.4, .044);
        } else if (kind === 'water') {
            box(model, 0xa4b6a9, .56, .061, .32, 0, .032, 0);
            round(model, 0x45878c, .25, .136, .25, .13, .1, 0);
            round(model, 0x6ab2bc, .15, .16, .15, -.14, .14, 0);
            box(model, 0xd4b985, .24, .032, .040, -.04, .077, .11);
            prop(model, 'bucket', .1, -.3, .1, 0, 0);
            prop(model, 'reeds', .14, .33, .06, 0, 0);
        } else if (kind === 'power') {
            box(model, 0xbd9163, .59, .15, .29, 0, .076, 0);
            box(model, 0x96563d, .64, .05, .34, 0, .177, 0);
            for (const dx of [-.18, .18]) {
                round(model, 0x546c67, .039, .29, .039, dx, .15, 0);
                round(model, 0xe2cb82, .078, .036, .078, dx, .26, 0);
            }
            box(model, 0x546c67, .42, .024, .03, 0, .235, 0);
            prop(model, 'barrel', .13, .37, .08, 0, 0);
        } else if (kind === 'chance') {
            round(model, 0xcfb386, .5, .03, .3, -.02, .015, 0);
            prop(model, 'books', .17, -.17, -.02, .4, .03);
            prop(model, 'scroll', .2, .07, .05, -.5, .03);
            prop(model, 'candles', .17, .2, -.08, 0, .03);
            prop(model, 'urn', .12, -.33, .1, 0, 0);
        } else if (kind === 'post') {
            round(model, 0xcfb386, .5, .03, .3, 0, .015, 0);
            prop(model, 'chest', .25, -.06, -.01, .15, .03);
            prop(model, 'satchel', .12, .21, .06, -.5, .03);
            prop(model, 'scroll', .13, .22, -.1, .7, .03);
            prop(model, 'coins0', .09, -.31, .1, 0, 0, gold);
        } else if (kind === 'tax') {
            round(model, 0xcfb386, .5, .03, .3, 0, .015, 0);
            prop(model, 'coins1', .17, -.1, 0, .2, .03, gold);
            prop(model, 'coins0', .13, .1, .07, 1.1, .03, gold);
            prop(model, 'chalice', .12, .13, -.1, 0, .03, gold);
            prop(model, 'barrel', .14, -.34, .04, 0, 0);
            prop(model, 'crate', .12, .34, .02, .3, 0);
        }
    }

    function scatter(area, scale, rand, keys, count, size, zones, avoid) {
        for (let tries = 0, placed = 0; placed < count && tries < count * 40; tries++) {
            const [x0, x1, z0, z1] = zones[Math.floor(rand() * zones.length)];
            const x = x0 + (x1 - x0) * rand();
            const z = z0 + (z1 - z0) * rand();
            if (avoid.some(([ax0, ax1, az0, az1]) => x > ax0 && x < ax1 && z > az0 && z < az1)) continue;
            if (((x + 2.68) / 1.5) ** 2 + ((z + 2.23) / 1.35) ** 2 < 1) continue;
            const key = keys[Math.floor(rand() * keys.length)];
            prop(area, key, size[0] + (size[1] - size[0]) * rand(), x * scale, z * scale, rand() * Math.PI * 2, .058);
            placed++;
        }
    }

    function countryside(area) {
        const rand = random(11);
        const view = new THREE.Vector2(Math.sin(.38), Math.cos(.38));
        const tall = ['tree2', 'tree3', 'tree4', 'tree2', 'tree4', 'pine0', 'pine1', 'pine2', 'pine0'];
        const low = ['shrub', 'bloom', 'rock0', 'rock1', 'rock2', 'flowers0', 'flowers1', 'fern', 'reeds', 'leafy'];
        // Groves frame the board; the side facing the default camera stays open.
        for (let grove = 0, tries = 0; grove < 15 && tries < 400; tries++) {
            const cx = (rand() * 2 - 1) * 15.5;
            const cz = (rand() * 2 - 1) * 13;
            if (Math.max(Math.abs(cx), Math.abs(cz)) < 10 || cx * view.x + cz * view.y > 1) continue;
            grove++;
            for (let tree = 0, count = 3 + Math.floor(rand() * 4); tree < count; tree++) {
                const x = cx + (rand() * 2 - 1) * 1.5;
                const z = cz + (rand() * 2 - 1) * 1.5;
                const edge = Math.max(Math.abs(x), Math.abs(z));
                // Trees stay low enough that the default camera still sees the outer row of tiles.
                const height = Math.min(2.7, edge - 6.5) * (.72 + rand() * .28);
                if (edge < 9 || height < 1.3) continue;
                prop(area, tall[Math.floor(rand() * tall.length)], height, x, z, rand() * 6.3);
                prop(area, low[Math.floor(rand() * 2)], .4 + rand() * .3, x + .5, z + .3, rand() * 6.3);
            }
        }
        for (let tries = 0, placed = 0; placed < 60 && tries < 900; tries++) {
            const x = (rand() * 2 - 1) * 15;
            const z = (rand() * 2 - 1) * 13;
            if (Math.max(Math.abs(x), Math.abs(z)) < 8.45) continue;
            const key = low[Math.floor(rand() * low.length)];
            prop(area, key, (key.startsWith('rock') ? .45 : .3) + rand() * .35, x, z, rand() * 6.3);
            placed++;
        }
    }

    function town(parent, surface, scale) {
        const core = group(parent, 0, surface, 0);
        const detail = group(parent, 0, surface, 0);
        const ground = group(core, 0, 0, 0);
        const groundDetail = group(detail, 0, 0, 0);
        ground.scale.set(scale, 1, scale);
        groundDetail.scale.copy(ground.scale);
        const put = (area, key, size, x, z, angle = 0, finish) => prop(area, key, size, x * scale, z * scale, angle, .058, finish);

        box(ground, 0x405e50, 9.35, .14, 9.35, 0, -.078, 0);
        // A paved promenade frames the lots that rise behind every street tile.
        for (const side of [-1, 1]) {
            box(ground, 0xcbbb92, 9.35, .046, .29, 0, .017, side * 4.53).castShadow = false;
            box(ground, 0xcbbb92, .29, .046, 8.77, side * 4.53, .017, 0).castShadow = false;
        }
        for (const [x, z, width, depth] of [[-2.61, -2.19, 3.45, 3.51], [2.63, -2.19, 3.40, 3.51],
            [-2.61, 2.15, 3.45, 3.34], [2.63, 2.15, 3.40, 3.34]]) {
            box(ground, 0xcaba91, width + .13, .048, depth + .14, x, .018, z);
            box(ground, 0x8fa66d, width, .054, depth, x, .032, z);
        }
        for (const [w, d, x, z] of [[8.88, .68, 0, 0], [.86, 7.65, 0, 0]]) {
            box(ground, 0x384d49, w, .022, d, x, .012, z).castShadow = false;
        }
        for (const v of [-3.85, -3.1, -2.35, -1.6, -.85, .85, 1.6, 2.35, 3.1, 3.85]) {
            box(ground, 0xd4b278, .26, .012, .027, v, .033, 0).castShadow = false;
            if (Math.abs(v) < 3.1) box(ground, 0xd4b278, .027, .012, .25, 0, .033, v).castShadow = false;
        }
        box(ground, 0xd9bd89, 3.33, .061, 2.95, 0, .068, 2.25);
        for (const x of [-1.35, -1.09, -.83, -.57, -.31, -.05, .21, .47, .73, .99, 1.25]) {
            box(groundDetail, 0xb99c71, .012, .008, 2.79, x, .10, 2.25).castShadow = false;
        }
        for (const z of [1.0, 1.27, 1.54, 1.81, 2.08, 2.35, 2.62, 2.89, 3.16, 3.43]) {
            box(groundDetail, 0xb99c71, 3.16, .009, .012, 0, .10, z).castShadow = false;
        }
        // The dice land on this inlaid medallion, so it stays flush with the plaza.
        for (const [width, color, y] of [[1.66, 0xb98f58, .1012], [1.46, 0xead3a4, .1022], [.86, 0xc79c5f, .1032], [.66, 0xf0dcb2, .1042]]) {
            round(ground, color, width, .006, width, 0, y, 2.25).castShadow = false;
        }

        const pond = group(ground, -2.68, .061, -2.23);
        round(pond, 0xd0ba91, 2.73, .09, 2.44, 0, .032, 0);
        round(pond, 0x529d9c, 2.56, .035, 2.25, 0, .068, 0);
        round(pond, 0x78b6aa, 2.22, .025, 1.98, 0, .084, 0);
        box(ground, 0xd7b171, .48, .089, 1.43, -2.68, .103, -1.10);
        pavilion(group(ground, -2.68, .136, -2.28));
        for (const [x, z] of [[-.83, -.30], [.79, .57], [-.63, .57], [.88, -.59], [.2, .78], [-.98, .3]]) {
            round(pond, 0x497854, .18, .021, .113, x, .106, z);
            part(pond, sphere, 0xeab6ab, [.064, .05, .052], [x, .129, z]);
        }

        for (const [x, z, color, height] of [[-3.83, 1.15, 0xe6ae63, .59], [-3.22, 1.15, 0xd18f70, .77],
            [-2.59, 1.15, 0xe4bc76, .65], [-1.97, 1.15, 0xc3bc7a, .53], [2.12, 1.28, 0xd58965, .64],
            [2.74, 1.28, 0xd8bb82, .75], [3.36, 1.28, 0xaeb783, .59]]) {
            shophouse(group(ground, x, .06, z), color, .52, height, .73);
        }

        const sites = [
            [ground, 'shop', 1.11, 1.52, -2.9], [ground, 'office', 1.16, 2.68, -2.95],
            [ground, 'townA', .98, 3.72, -2.87], [groundDetail, 'townB', .94, 1.63, -1.63],
            [ground, 'townD', 1.0, 2.70, -1.61], [groundDetail, 'townF', 1.02, 3.73, -1.61],
            [ground, 'villa', 1.13, -3.36, 2.85], [ground, 'cottage', 1.01, 3.54, 2.85],
            [groundDetail, 'reservoir', .62, 3.95, -3.72], [ground, 'taxi', .58, -2.01, .09],
            [ground, 'sedan', .57, 2.22, -.12], [groundDetail, 'patrol', .53, .22, -2.57],
            [groundDetail, 'hatchback', .55, -.21, -1.25], [groundDetail, 'bush', .31, 3.91, 2.09],
            [groundDetail, 'road', .62, -.02, -3.48], [groundDetail, 'junction', .68, 0, 0]
        ];
        for (const [area, key, size, x, z] of sites) {
            const model = prop(area, key, size, x, z, 0, ['junction', 'road'].includes(key) ? .022 : .06);
            if (key === 'patrol' || key === 'hatchback') model.rotation.y = Math.PI / 2;
        }

        // Pond garden: a flame tree, reeds and stones around the water pavilion.
        put(core, 'flame', 1.28, -1.2, -3.62, .4);
        put(core, 'tree3', 1.12, -4.12, -3.62, 1.1);
        put(core, 'pine1', 1.05, -4.15, -.95, .3);
        put(core, 'tree2', .92, -1.18, -.82, 2);
        put(core, 'rock0', .36, -3.95, -3.18, .5);
        put(core, 'rock2', .28, -1.42, -3.02, 1.2);
        put(detail, 'rock1', .2, -1.52, -1.3, 2.1);
        put(detail, 'shrub', .34, -4.05, -1.75, .2);
        put(detail, 'bloom', .36, -1.3, -1.62, 1);
        for (const [x, z, angle] of [[-3.96, -2.4, 0], [-1.38, -2.42, 1], [-2.1, -3.47, 2], [-3.35, -3.42, 3]]) {
            put(detail, 'reeds', .25, x, z, angle);
        }
        put(detail, 'seat', .4, -3.48, -.66);
        put(detail, 'flowers0', .2, -3.9, -.62);
        put(detail, 'flowers1', .2, -2.05, -.72);
        put(detail, 'mushroom', .1, -4.02, -3.05, .6);

        // City block greenery and street furniture.
        put(core, 'pine0', 1.05, 4.15, -.92, .8);
        put(core, 'tree4', .86, 1.15, -3.78, 2.4);
        put(detail, 'hydrant', .1, 1.05, -.56);
        put(detail, 'signal', .5, .56, -.52, Math.PI);
        put(detail, 'signal', .5, -.56, .52, 0);
        for (const [x, z, angle] of [[1.24, -.46, 0], [-2.18, -.46, 0], [-1.52, .9, 0], [1.52, .9, Math.PI],
            [-1.52, 3.6, 0], [1.52, 3.6, Math.PI]]) {
            put(detail, 'lamp', .5, x, z, angle);
        }
        // Warm pools of light for the night scene; intensity changes keep the shader light count stable.
        for (const [x, z] of [[1.24, -.46], [-2.18, -.46], [-1.52, .9], [1.52, .9], [-1.52, 3.6], [1.52, 3.6],
            [-3.62, 1.93], [-2.1, 2.5], [2.1, 2.3], [-2.68, -2.28]]) {
            const glow = new THREE.PointLight(0xffb45e, 0, 2.6, 1.6);
            glow.position.set(x * scale, .52, z * scale);
            detail.add(glow);
            lamps.push(glow);
        }

        // Morning market and a pavement café line the plaza without crowding the dice.
        put(core, 'stall', .54, -2.1, 2.05, Math.PI / 2);
        put(core, 'cart', .5, -2.13, 3.12, Math.PI / 2);
        put(core, 'stall', .54, 2.1, 2.28, -Math.PI / 2);
        put(detail, 'apples', .14, -2.43, 1.62, .4);
        put(detail, 'appleCrate', .16, -1.86, 2.62, .2);
        put(detail, 'barrel', .15, -2.47, 2.62);
        put(detail, 'carrotCrate', .16, -2.45, 3.55, .5);
        put(detail, 'crate', .15, 2.43, 1.85, .3);
        put(detail, 'apples', .14, 1.86, 2.88);
        put(detail, 'carrotCrate', .16, 2.42, 2.82, -.4);
        put(detail, 'barrel', .14, 2.45, 3.25);
        put(core, 'table', .36, -3.62, 1.93);
        for (const [x, z] of [[-3.62, 1.7], [-3.62, 2.16], [-3.92, 1.93], [-3.32, 1.93]]) put(detail, 'stool', .1, x, z);
        put(core, 'table', .36, 3.15, 1.98);
        for (const [x, z] of [[3.15, 1.75], [3.15, 2.21], [2.85, 1.98]]) put(detail, 'stool', .1, x, z);
        put(detail, 'vase', .14, -1.86, 1.55);
        put(detail, 'urn', .13, 1.86, 1.68);

        put(core, 'tree4', 1.0, -4.15, 2.05, .7);
        put(core, 'tree3', .9, -2.55, 3.78, 1.9);
        put(core, 'tree2', .95, 2.2, 3.62, 2.8);
        put(core, 'pine2', .98, 4.15, .98, 1.4);
        put(detail, 'bloom', .34, 4.02, 2.0, .5);
        put(detail, 'shrub', .3, -1.3, .62, 1.5);
        put(detail, 'shrub', .3, 1.3, .62, 2.5);
        put(detail, 'bloom', .3, -1.25, 3.85, 2.2);
        put(detail, 'bloom', .3, 1.25, 3.85, 3.5);

        const rand = random(5);
        const zones = [[-4.3, -1.0, -3.9, -.5], [-4.3, -1.0, .5, 3.95], [1.0, 4.3, .5, 3.95], [1.0, 4.3, -1.0, -.5],
            [1.0, 1.4, -3.9, -1.0], [-4.3, 4.3, 4.0, 4.3]];
        const avoid = [[-4.18, -1.68, .7, 1.6], [-4.02, -2.68, 2.25, 3.48], [-2.62, -1.66, 1.45, 3.75],
            [1.78, 3.68, .82, 1.72], [2.92, 4.18, 2.3, 3.42], [1.66, 2.62, 1.6, 3.4], [-1.66, 1.66, .75, 3.75],
            [-3.98, -3.26, 1.62, 2.25], [2.78, 3.42, 1.68, 2.3], [-3.02, -2.34, -1.95, -.38], [-.5, .5, 3.7, 4.4]];
        scatter(detail, scale, rand, ['grass', 'wisp', 'clover', 'grass'], 80, [.08, .14], zones, avoid);
        scatter(detail, scale, rand, ['flowers0', 'flowers1', 'fern', 'leafy', 'sprout'], 26, [.11, .17], zones, avoid);
        scatter(detail, scale, rand, ['mushroom', 'pebble0', 'pebble1', 'pebble2'], 12, [.05, .09], zones, avoid);

        countryside(group(detail, 0, -.48 - surface, 0));
        return { core, detail, plazaHeight: surface + .102 };
    }

    function batch(root) {
        root.updateWorldMatrix(true, true);
        const fromWorld = root.matrixWorld.clone().invert();
        const groups = new Map();
        root.traverse(mesh => {
            if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(mesh.material)) return;
            const id = [mesh.geometry.uuid, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow].join('/');
            if (!groups.has(id)) groups.set(id, []);
            groups.get(id).push(mesh);
        });
        for (const meshes of groups.values()) {
            if (meshes.length < 2) continue;
            const first = meshes[0];
            const batch = new THREE.InstancedMesh(first.geometry, first.material, meshes.length);
            batch.castShadow = first.castShadow;
            batch.receiveShadow = first.receiveShadow;
            meshes.forEach((mesh, index) => {
                batch.setMatrixAt(index, fromWorld.clone().multiply(mesh.matrixWorld));
                mesh.removeFromParent();
            });
            batch.computeBoundingSphere();
            root.add(batch);
            batches.push(batch);
        }
    }

    function dispose() {
        for (const resource of [...batches, ...geometries, ...materials.values()]) resource.dispose();
        assets.dispose();
    }

    function lighting(night) {
        for (const [surface, glow, intensity] of [[0x43706a, 0xffb959, .34], [0xb34e36, 0xff702f, .82]]) {
            const lit = material(surface);
            lit.emissive.setHex(glow);
            lit.emissiveIntensity = night ? intensity : 0;
        }
        for (const lamp of lamps) lamp.intensity = night ? 2.4 : 0;
    }

    return { box, round, slab, pawn, bomb, lot, town, landmark, batch, lighting, preload: () => assets.preload(), dispose };
}
