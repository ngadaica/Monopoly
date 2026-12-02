import { writeFile } from 'node:fs/promises';
import * as T from '../CaroXO/wwwroot/lib/three/three.module.min.js';

const output = new URL('../CaroXO/wwwroot/assets/city-characters/', import.meta.url);
const palette = {
    ink: 0x292331, cream: 0xffe5bd, gold: 0xde9b42, leather: 0x88462e,
    petrol: 0x1e544b, ivory: 0xdad2cc, cobalt: 0x316194, mustard: 0xffb83c,
    orange: 0xba472e, plum: 0x60334e, indigo: 0x555781, lavender: 0x8964a2,
    teal: 0x29786f, scarlet: 0xc4432c, charcoal: 0x464047
};

function group(parent, name, x = 0, y = 0, z = 0) {
    const node = new T.Group();
    node.name = name;
    node.position.set(x, y, z);
    parent?.add(node);
    return node;
}

const shapes = {
    box: new T.BoxGeometry(1, 1, 1),
    gem: new T.IcosahedronGeometry(.5, 0),
    crystal: new T.OctahedronGeometry(.5),
    head: new T.SphereGeometry(.5, 9, 6),
    tube: new T.CylinderGeometry(.5, .5, 1, 8),
    taper: new T.CylinderGeometry(.40, .53, 1, 7),
    skirt: new T.CylinderGeometry(.33, .59, 1, 7),
    flare: new T.CylinderGeometry(.47, .33, 1, 7),
    rim: new T.TorusGeometry(.37, .095, 4, 10)
};
for (const [key, geometry] of Object.entries(shapes)) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.computeVertexNormals();
    shapes[key] = flat;
}

const materials = new Map();
function piece(parent, shape, color, position, size, rotation = [0, 0, 0]) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .92 }));
    const mesh = new T.Mesh(shapes[shape], materials.get(color));
    mesh.position.set(...position);
    mesh.scale.set(...size);
    mesh.rotation.set(...rotation);
    parent.add(mesh);
    return mesh;
}

const cast = [
    { id: 'tycoon', coat: palette.petrol, light: 0x3a7061, legs: 0x34453a, hair: palette.ivory, skin: 0xe8aa81, width: 1.1 },
    { id: 'architect', coat: 0xe9cb9a, light: 0xf2dcb4, legs: 0x3b4d6a, hair: 0x302530, skin: 0xe9a780, width: .93 },
    { id: 'gambler', coat: palette.orange, light: 0xd96032, legs: 0x514036, hair: 0x362621, skin: 0xdd996e, width: .93 },
    { id: 'banker', coat: palette.plum, light: 0x75455e, legs: 0x552e43, hair: 0x443735, skin: 0xcf996f, width: 1.14 },
    { id: 'thief', coat: palette.indigo, light: 0x7776ad, legs: 0x4a3b58, hair: 0x302632, skin: 0xd59b7b, width: .86 },
    { id: 'mage', coat: palette.lavender, light: 0xb28cc2, legs: 0x574261, hair: 0x382924, skin: 0xb97b4c, width: 1.06 },
    { id: 'arsonist', coat: palette.charcoal, light: 0x65606a, legs: 0x50464a, hair: 0x402b2b, skin: 0xd59672, width: .95 },
    { id: 'ghost', coat: 0x382847, light: 0x685077, legs: 0x342d40, hair: 0x263e45, skin: 0xb8d9cb, width: 1 }
];

function face(head, role) {
    if (role.id === 'ghost') {
        piece(head, 'head', role.skin, [0, .055, .035], [.76, .73, .66]);
        for (const side of [-1, 1]) {
            piece(head, 'gem', role.hair, [side * .131, .11, .324], [.195, .132, .106], [0, 0, -side * .17]);
            piece(head, 'head', 0xa8ffdc, [side * .130, .112, .371], [.059, .067, .025]);
            piece(head, 'gem', 0x7fa79e, [side * .238, -.022, .298], [.115, .055, .024], [0, 0, side * .42]);
        }
        piece(head, 'gem', 0x93bbaf, [0, .020, .344], [.116, .09, .103]);
        piece(head, 'box', role.hair, [0, -.087, .326], [.112, .03, .027]);
        return;
    }
    const wide = ['tycoon', 'banker', 'mage'].includes(role.id);
    const cheek = wide ? .99 : .9;
    const { skin, hair } = role;
    piece(head, 'head', skin, [0, .06, 0], [cheek, .85, .72]);
    for (const side of [-1, 1]) {
        piece(head, 'gem', skin, [side * (cheek / 2 - .015), .015, .015], [.2, .23, .19]);
        const wink = role.id === 'gambler' && side === -1;
        const squint = role.id === 'tycoon' || role.id === 'thief';
        piece(head, 'head', 0x51302a, [side * .163, .105, .322], wink ? [.116, .025, .062] :
            squint ? [.088, .056, .062] : [.077, .084, .062], [0, 0, wink ? -.12 : 0]);
        if (!wink) piece(head, 'gem', palette.cream, [side * .163 + .012, .121, .351], [.024, .024, .015]);
        piece(head, 'box', hair, [side * .164, .205, .314], [.14, .034, .04],
            [0, 0, side * (role.id === 'thief' ? .22 : -.12)]);
    }
    piece(head, 'gem', skin, [0, .023, .369], [.13, .1, .14]);
    piece(head, 'box', 0x7d4439, [0, -.10, .31], [.16, .024, .025], [0, 0, .09]);
    if (role.id === 'gambler' || role.id === 'arsonist') {
        piece(head, 'box', palette.cream, [.027, -.083, .322], [.12, .027, .02], [0, 0, .11]);
    }
}

function headwear(head, role) {
    const { id, hair } = role;
    if (id === 'ghost') {
        piece(head, 'head', role.coat, [0, .225, -.192], [1.05, .98, .86], [.19, 0, .12]);
        piece(head, 'gem', role.light, [-.105, .525, -.045], [.85, .59, .72], [.3, 0, -.32]);
        piece(head, 'crystal', role.coat, [-.155, .626, -.19], [.59, .50, .62], [.27, 0, -.51]);
        for (const side of [-1, 1]) {
            piece(head, 'gem', role.light, [side * .359, .144, .084], [.28, .68, .44], [0, 0, side * .28]);
            piece(head, 'box', 0x9a799d, [side * .272, .205, .298], [.036, .43, .036], [0, 0, -side * .39]);
        }
        return;
    }
    piece(head, 'head', hair, [0, .27, -.065], [.94, .63, .79], [-.12, 0, -.07]);
    if (id !== 'architect' && id !== 'thief' && id !== 'mage') {
        const sweeps = id === 'tycoon' ? 5 : id === 'banker' ? 3 : 4;
        for (let index = 0; index < sweeps; index++) {
            const x = (index - (sweeps - 1) / 2) * .175;
            piece(head, 'gem', id === 'banker' && index === 0 ? 0xaaa29a : hair,
                [x, .41 + x * .29, .114], [.43, .49, .42], [0, -.3, -.45 + x]);
        }
    }
    if (id === 'tycoon') {
        for (const side of [-1, 1]) {
            piece(head, 'gem', hair, [side * .37, .19, -.13], [.41, .43, .55]);
            piece(head, 'crystal', 0x479989, [side * .452, -.13, .079], [.14, .19, .09]);
        }
    }
    if (id === 'architect' || id === 'thief') {
        piece(head, 'gem', hair, [-.15, .278, .221], [.48, .31, .35], [0, 0, -.6]);
    }
    if (id === 'tycoon' || id === 'banker') {
        for (const side of [-1, 1]) {
            piece(head, 'rim', palette.gold, [side * .163, .092, .37], [.263, .185, .135]);
        }
        piece(head, 'box', palette.gold, [0, .104, .392], [.094, .021, .022]);
    }
    if (id === 'architect') {
        piece(head, 'tube', 0xdd9230, [0, .358, .035], [1.14, .075, .92], [0, 0, -.09]);
        piece(head, 'head', palette.mustard, [0, .432, -.03], [1.01, .46, .86], [0, 0, -.09]);
        piece(head, 'box', 0xf8c261, [0, .57, -.029], [.077, .12, .65], [0, 0, -.09]);
    }
    if (id === 'thief') {
        piece(head, 'head', role.light, [0, .30, -.253], [1.10, 1.02, .90], [.15, 0, .12]);
        piece(head, 'gem', palette.indigo, [0, .57, -.08], [.78, .52, .70], [0, .12, -.20]);
        for (const side of [-1, 1]) {
            piece(head, 'gem', role.light, [side * .406, .235, .046], [.29, .59, .42],
                [0, 0, side * .27]);
            piece(head, 'rim', palette.gold, [side * .41, -.09, .15], [.15, .18, .12]);
        }
    }
    if (id === 'mage') {
        piece(head, 'taper', palette.teal, [0, .385, -.04], [.97, .28, .82], [0, 0, .12]);
        piece(head, 'box', 0x3c8e82, [0, .315, .304], [.81, .115, .1], [0, 0, .12]);
        piece(head, 'box', palette.teal, [-.45, .26, -.22], [.14, .42, .10], [0, 0, -.24]);
        piece(head, 'gem', hair, [0, -.24, .24], [.29, .27, .29]);
    }
    if (id === 'mage' || id === 'banker') {
        for (const side of [-1, 1]) {
            piece(head, 'gem', hair, [side * .093, -.067, .348], [.23, .104, .115], [0, 0, side * .24]);
        }
    }
    if (id === 'arsonist') {
        piece(head, 'box', palette.leather, [0, .377, .233], [.69, .08, .14], [-.29, 0, -.1]);
        for (const side of [-1, 1]) {
            const at = [side * .177, .389, .337];
            piece(head, 'rim', palette.gold, at, [.39, .39, .25], [-.28, 0, -.12]);
            piece(head, 'gem', 0x645050, [at[0], at[1], at[2] + .01], [.24, .25, .075]);
        }
        piece(head, 'gem', 0x855e52, [-.257, -.025, .302], [.17, .12, .05]);
    }
}

function costume(body, role) {
    const { id, coat, light, width } = role;
    const robe = ['tycoon', 'thief', 'mage', 'ghost'].includes(id);
    piece(body, robe ? 'skirt' : 'flare', coat, [0, .23, 0], [.69 * width, .64, .53]);
    piece(body, 'taper', light, [0, .395, .02], [.67 * width, .40, .54]);
    piece(body, 'head', role.skin, [0, .56, -.004], [.32, .27, .31]);
    const accent = { tycoon: palette.gold, architect: palette.cobalt, gambler: palette.cream,
        banker: 0xdcaa9c, thief: 0x9d97c4, mage: 0xd7b7db, arsonist: palette.scarlet, ghost: 0x9a799d }[id];
    for (const side of [-1, 1]) {
        piece(body, 'box', accent, [side * .108, .364, .263], [.055, .33, .03], [0, 0, side * .48]);
    }
    piece(body, 'tube', id === 'mage' ? 0xc1a1cd : palette.leather, [0, .131, 0], [.69 * width, .070, .54]);
    piece(body, 'box', palette.gold, [.013, .125, .279], [.113, .08, .043]);
    if (id === 'tycoon') {
        piece(body, 'skirt', coat, [0, .01, -.027], [.72, .47, .53]);
        for (const side of [-1, 0, 1]) {
            piece(body, 'gem', 0xeab252, [.185 + side * .028, .423, .278], [.035, .112, .050], [0, 0, -side * .47]);
        }
    }
    if (id === 'banker') {
        piece(body, 'gem', 0x8c3e4e, [0, .397, .297], [.097, .266, .057]);
        for (const side of [-1, 1]) {
            for (const y of [.22, .305]) piece(body, 'crystal', palette.gold, [side * .174, y, .272], [.049, .064, .035]);
        }
    }
    if (id === 'mage') {
        piece(body, 'skirt', coat, [0, -.015, -.007], [.79, .48, .56]);
        piece(body, 'box', 0xd7b7db, [.08, -.115, .264], [.16, .056, .033], [0, 0, .45]);
        for (const x of [-.14, -.07, 0, .07, .14]) {
            piece(body, 'gem', 0x94613e, [x, .429 + Math.abs(x) * .42, .281], [.073, .079, .071]);
        }
    }
    if (id === 'thief' || id === 'mage') {
        piece(body, 'skirt', light, [0, .38, -.10], [.72, .30, .57]);
        piece(body, 'skirt', light, [-.09, .143, -.252], [.70, .65, .23], [.18, 0, -.20]);
    }
    if (id === 'architect' || id === 'thief') {
        piece(body, 'box', palette.leather, [.34, .06, .16], [.24, .22, .16], [0, 0, .14]);
        piece(body, 'box', palette.gold, [.34, .067, .25], [.078, .07, .023]);
    }
    if (id === 'arsonist') {
        piece(body, 'tube', palette.scarlet, [0, .513, .025], [.48, .095, .37]);
        piece(body, 'box', palette.scarlet, [-.31, .39, -.26], [.17, .60, .06], [.28, 0, -1.1]);
        piece(body, 'crystal', 0xca6749, [-.535, .232, -.31], [.15, .24, .10], [0, 0, -.94]);
        for (const side of [-1, 1]) {
            piece(body, 'box', palette.leather, [side * .209, .283, .236], [.05, .33, .05], [0, 0, side * .12]);
        }
    }
    if (id === 'ghost') {
        piece(body, 'skirt', coat, [0, -.066, -.083], [.79, .60, .60]);
        piece(body, 'skirt', light, [0, .455, -.045], [.80, .21, .63]);
        piece(body, 'crystal', 0x9ef4ca, [0, .423, .322], [.101, .136, .074]);
        piece(body, 'gem', light, [-.284, -.184, -.202], [.27, .37, .24], [0, 0, -.33]);
        piece(body, 'gem', coat, [.283, -.221, -.231], [.30, .39, .29], [0, 0, .38]);
    }
}

function props(arm, role) {
    const grip = group(arm, 'Prop', 0, -.352, .065);
    const { gold, leather, cream, ink } = palette;
    switch (role.id) {
        case 'tycoon':
            piece(grip, 'rim', gold, [0, -.06, 0], [.24, .20, .09]);
            piece(grip, 'box', leather, [0, -.213, 0], [.34, .245, .16]);
            piece(grip, 'box', gold, [0, -.17, .087], [.06, .062, .025]);
            break;
        case 'architect':
            piece(grip, 'box', palette.cobalt, [0, -.10, .032], [.30, .45, .042], [.08, -.14, -.29]);
            piece(grip, 'tube', 0x407ab1, [-.095, -.07, .066], [.095, .43, .095], [0, 0, -.23]);
            for (const y of [-.04, -.16, -.24]) {
                piece(grip, 'box', 0x9fc1d4, [.028, y, .064], [.14, .014, .01], [0, 0, -.29]);
            }
            break;
        case 'gambler': {
            const die = group(grip, 'Die', 0, -.105, .105);
            die.rotation.set(.24, .37, -.21);
            piece(die, 'box', cream, [0, 0, 0], [.237, .237, .237]);
            for (const point of [[-.055, .056], [0, 0], [.055, -.056]]) {
                piece(die, 'tube', ink, [...point, .120], [.036, .009, .036], [Math.PI / 2, 0, 0]);
            }
            piece(die, 'tube', ink, [.12, .022, 0], [.043, .009, .043], [0, 0, Math.PI / 2]);
            break;
        }
        case 'banker':
            piece(grip, 'box', 0x843942, [0, .021, .057], [.32, .38, .105], [0, 0, -.18]);
            piece(grip, 'box', cream, [.021, .027, .018], [.28, .33, .08], [0, 0, -.18]);
            piece(grip, 'box', gold, [0, .108, .116], [.18, .021, .012], [0, 0, -.18]);
            break;
        case 'thief':
            piece(grip, 'rim', gold, [0, -.064, 0], [.175, .175, .10]);
            piece(grip, 'box', gold, [0, -.186, 0], [.048, .15, .052]);
            piece(grip, 'box', gold, [.039, -.236, 0], [.085, .032, .055]);
            break;
        case 'mage':
            piece(grip, 'rim', leather, [0, -.055, 0], [.17, .22, .11]);
            piece(grip, 'gem', 0xffbd57, [0, -.216, 0], [.33, .35, .33]);
            piece(grip, 'tube', gold, [0, -.178, 0], [.25, .039, .25]);
            piece(grip, 'tube', leather, [0, -.30, 0], [.14, .039, .14]);
            piece(grip, 'box', palette.scarlet, [0, -.369, 0], [.043, .11, .043]);
            break;
        case 'arsonist':
            piece(grip, 'rim', gold, [0, -.055, 0], [.209, .24, .11]);
            piece(grip, 'tube', 0x7e7067, [0, -.22, 0], [.25, .25, .25]);
            for (const y of [-.117, -.319]) piece(grip, 'tube', 0x52454a, [0, y, 0], [.266, .041, .266]);
            piece(grip, 'crystal', gold, [0, -.229, .134], [.118, .15, .043]);
            break;
        case 'ghost': {
            const lantern = group(grip, 'SpiritLantern', 0, -.214, .074);
            piece(lantern, 'rim', 0x66615d, [0, .165, 0], [.21, .19, .096]);
            piece(lantern, 'tube', 0x2d4846, [0, -.115, 0], [.28, .053, .28]);
            piece(lantern, 'taper', 0x415953, [0, .101, 0], [.29, .065, .29]);
            piece(lantern, 'crystal', 0x73eaad, [0, .006, 0], [.223, .184, .223]);
            piece(lantern, 'crystal', 0xb5ffd8, [0, .032, .048], [.109, .145, .125], [0, 0, -.37]);
            for (const x of [-.102, .102]) {
                for (const z of [-.088, .088]) piece(lantern, 'box', 0x405b51, [x, -.009, z], [.023, .204, .023]);
            }
            piece(lantern, 'crystal', 0x8feebb, [.212, .125, .034], [.077, .135, .076], [.32, 0, -.31]);
            break;
        }
    }
}

function makeCharacter(role) {
    const root = group(null, role.id);
    const bodyHeight = role.id === 'thief' ? .49 : .55;
    const body = group(root, 'Body', 0, bodyHeight, 0);
    const bodyLean = { tycoon: .04, gambler: -.10, thief: -.17, arsonist: .089 }[role.id] ?? 0;
    body.rotation.z = bodyLean;
    const head = group(body, 'Head', 0, .757, .014);
    face(head, role);
    headwear(head, role);
    costume(body, role);
    const arms = [-1, 1].map((side, index) => {
        const arm = group(body, index ? 'LeftArm' : 'RightArm',
            side * (.29 * role.width), .425, .035);
        piece(arm, 'taper', role.coat, [0, -.127, 0], [.238, .31, .249]);
        piece(arm, 'tube', role.light, [0, -.253, .009], [.192, .075, .20]);
        piece(arm, 'gem', role.skin, [0, -.323, .025], [.18, .173, .172]);
        return arm;
    });
    const propArm = ['gambler', 'mage', 'tycoon'].includes(role.id) ? 1 : 0;
    props(arms[propArm], role);
    const restingArm = [0, 1].map(index => [-.11, 0, index ? .19 : -.19]);
    restingArm[propArm][0] = { architect: -.81, gambler: -1.60, banker: -.96, mage: -.72, ghost: -.68 }[role.id] ?? -.08;
    if (role.id === 'ghost') restingArm[propArm][2] = -.41;
    if (role.id === 'tycoon') restingArm[0] = [-.49, -.2, -.36];
    if (role.id === 'gambler') restingArm[1][2] = .47;
    if (role.id === 'banker') restingArm[0][2] = .62;
    if (role.id === 'thief') restingArm[0] = [-.49, .18, -.48];
    if (role.id === 'arsonist') restingArm[1] = [-.82, .1, .644];
    const legs = [-1, 1].map((side, index) => {
        const wideStance = role.id === 'thief' || role.id === 'gambler';
        const leg = group(root, index ? 'LeftLeg' : 'RightLeg', side * (wideStance ? .21 : .159), .56,
            wideStance ? side * .07 : 0);
        if (wideStance) leg.rotation.y = side * .16;
        piece(leg, 'taper', role.legs, [0, -.214, 0], [.29, .43, .285]);
        piece(leg, 'box', role.light, [0, -.384, .02], [.252, .081, .255]);
        piece(leg, 'gem', palette.ink, [side * .014, -.488, .05], [.31, .175, .47]);
        piece(leg, 'box', 0x3d302e, [side * .014, -.542, .07], [.25, .037, .35]);
        return leg;
    });

    arms.forEach((arm, index) => arm.rotation.set(...restingArm[index]));
    head.rotation.z = { tycoon: .07, architect: -.082, gambler: -.12, thief: .07, mage: -.06, arsonist: -.10 }[role.id] ?? .025;
    const baseHead = head.rotation.z;
    const duration = { Idle: 1.8, Walk: .64, Celebrate: 1.18 };
    const clips = Object.entries(duration).map(([name, seconds]) => {
        const times = [0, .25, .5, .75, 1].map(phase => phase * seconds);
        const bounce = name === 'Walk' ? [0, .036, 0, .036, 0] :
            name === 'Celebrate' ? [0, .15, .035, .09, 0] : [0, .016, .027, .014, 0];
        const tracks = [new T.VectorKeyframeTrack('Body.position', times, bounce.flatMap(y => [0, bodyHeight + y, 0]))];
        const angles = (node, offsets, base, axis) => {
            const values = offsets.flatMap(offset => {
                const euler = new T.Euler(...base);
                euler[axis] += offset;
                return new T.Quaternion().setFromEuler(euler).toArray();
            });
            tracks.push(new T.QuaternionKeyframeTrack(node.name + '.quaternion', times, values));
        };
        angles(head, name === 'Walk' ? [0, .075, 0, -.075, 0] :
            name === 'Celebrate' ? [0, -.21, .13, -.12, 0] : [0, .04, .075, .032, 0],
        [0, 0, baseHead], 'z');
        for (let index = 0; index < 2; index++) {
            const direction = index ? -1 : 1;
            if (name === 'Walk') {
                angles(legs[index], [0, .57, 0, -.57, 0].map(angle => angle * direction), [0, legs[index].rotation.y, 0], 'x');
            }
            if (name === 'Celebrate') {
                angles(arms[index], [0, 1.2, 1.0, 1.32, 0].map(angle => -angle * direction), restingArm[index], 'z');
            } else {
                const swing = name === 'Walk' ? .36 : .042;
                angles(arms[index], [0, -swing, 0, swing, 0].map(angle => angle * direction), restingArm[index], 'x');
            }
        }
        return new T.AnimationClip(name, seconds, tracks);
    });
    return { root, clips };
}

// Pack the untextured triangle meshes and rigid joint tracks into a self-contained glTF 2.0 binary.
function encodeGlb(root, clips) {
    const nodes = [], meshes = [], accessors = [], bufferViews = [], surfaceMaterials = [], binary = [];
    const geometries = new Map(), surfaces = new Map(), meshIds = new Map(), joints = new Map();
    let byteLength = 0;
    function accessor(values, type, size, target) {
        const data = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
        const bufferView = bufferViews.length;
        bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.length, ...(target && { target }) });
        binary.push(data);
        byteLength += data.length;
        const entry = { bufferView, componentType: 5126, count: values.length / size, type };
        if ((target && type === 'VEC3') || type === 'SCALAR') {
            const min = Array(size).fill(Infinity), max = Array(size).fill(-Infinity);
            values.forEach((value, index) => {
                const axis = index % size;
                min[axis] = Math.min(min[axis], value);
                max[axis] = Math.max(max[axis], value);
            });
            Object.assign(entry, { min, max });
        }
        return accessors.push(entry) - 1;
    }
    function meshId({ geometry, material }) {
        if (!surfaces.has(material)) {
            surfaces.set(material, surfaceMaterials.length);
            surfaceMaterials.push({ pbrMetallicRoughness: {
                baseColorFactor: [...material.color.toArray(), 1], metallicFactor: 0, roughnessFactor: material.roughness
            } });
        }
        if (!geometries.has(geometry)) {
            geometries.set(geometry, {
                POSITION: accessor(geometry.attributes.position.array, 'VEC3', 3, 34962),
                NORMAL: accessor(geometry.attributes.normal.array, 'VEC3', 3, 34962)
            });
        }
        const materialId = surfaces.get(material);
        const key = geometry.uuid + '/' + materialId;
        if (!meshIds.has(key)) {
            meshIds.set(key, meshes.length);
            meshes.push({ primitives: [{ attributes: geometries.get(geometry), material: materialId }] });
        }
        return meshIds.get(key);
    }
    function encodeNode(object) {
        const index = nodes.length;
        const node = { translation: object.position.toArray(), rotation: object.quaternion.toArray(), scale: object.scale.toArray() };
        nodes.push(node);
        if (object.name) {
            node.name = object.name;
            joints.set(object.name, index);
        }
        if (object.isMesh) node.mesh = meshId(object);
        if (object.children.length) node.children = object.children.map(encodeNode);
        return index;
    }
    const sceneRoot = encodeNode(root);
    const animations = clips.map(clip => {
        const time = accessor(clip.tracks[0].times, 'SCALAR', 1);
        const channels = [], samplers = [];
        for (const track of clip.tracks) {
            const [name, property] = track.name.split('.');
            const rotation = property === 'quaternion';
            channels.push({ sampler: samplers.length, target: {
                node: joints.get(name), path: rotation ? 'rotation' : 'translation'
            } });
            samplers.push({ input: time, output: accessor(track.values, rotation ? 'VEC4' : 'VEC3', rotation ? 4 : 3) });
        }
        return { name: clip.name, channels, samplers };
    });

    const manifest = { asset: { version: '2.0', generator: 'Phố Việt character models' }, scene: 0,
        scenes: [{ nodes: [sceneRoot] }], nodes, meshes, materials: surfaceMaterials, animations, accessors, bufferViews,
        buffers: [{ byteLength }] };
    const json = Buffer.from(JSON.stringify(manifest));
    const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
    json.copy(padded);
    const header = Buffer.alloc(12);
    header.write('glTF');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + padded.length + byteLength, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(padded.length);
    jsonHeader.write('JSON', 4);
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(byteLength);
    binHeader.write('BIN\0', 4);
    return Buffer.concat([header, jsonHeader, padded, binHeader, ...binary]);
}

for (const role of cast) {
    const { root, clips } = makeCharacter(role);
    await writeFile(new URL(role.id + '.glb', output), encodeGlb(root, clips));
}
