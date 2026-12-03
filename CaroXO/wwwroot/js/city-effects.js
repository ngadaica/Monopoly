import * as THREE from '../lib/three/three.module.min.js';
import { RoundedBoxGeometry } from '../lib/three/addons/geometries/RoundedBoxGeometry.js';

const up = new THREE.Vector3(0, 1, 0);
const normals = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, -1, 0]]
    .map(axis => new THREE.Vector3(...axis));
const pipLayouts = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export function createCityEffects(scene, surface) {
    const edge = .54;
    const body = new RoundedBoxGeometry(edge, edge, edge, 3, .076);
    const ivory = new THREE.MeshPhysicalMaterial({ color: 0xffedcd, roughness: .29, clearcoat: .38 });
    const pip = new THREE.CircleGeometry(.032, 12);
    const ink = new THREE.MeshBasicMaterial({ color: 0x182f2b, toneMapped: false });
    const coinBody = new THREE.CylinderGeometry(.088, .088, .035, 16);
    const gold = new THREE.MeshStandardMaterial({ color: 0xf3b64e, metalness: .68, roughness: .28 });
    const coins = new THREE.InstancedMesh(coinBody, gold, 16);
    coins.frustumCulled = false;
    coins.visible = false;
    scene.add(coins);
    const actor = new THREE.Object3D();
    const front = new THREE.Vector3(0, 0, 1);
    const pipCount = pipLayouts.flat().length;
    const dice = [0, 1, 2].map(() => {
        const die = new THREE.Mesh(body, ivory);
        die.castShadow = true;
        const dots = new THREE.InstancedMesh(pip, ink, pipCount);
        let i = 0;
        normals.forEach((normal, face) => {
            actor.quaternion.setFromUnitVectors(front, normal);
            for (const dot of pipLayouts[face]) {
                actor.position.set((dot % 3 - 1) * .116, (Math.floor(dot / 3) - 1) * .116, edge / 2 + .001);
                actor.position.applyQuaternion(actor.quaternion);
                actor.updateMatrix();
                dots.setMatrixAt(i++, actor.matrix);
            }
        });
        die.add(dots);
        die.visible = false;
        scene.add(die);
        return die;
    });
    const spin = new THREE.Quaternion();
    const yaw = new THREE.Quaternion();
    const axis = new THREE.Vector3(1, .4, .75).normalize();
    let roll = null;
    let shower = null;

    return {
        roll(values, now, reduced) {
            roll = { values, now, duration: reduced ? 0 : 870 };
            return roll.duration;
        },
        coins(point, now) {
            shower = { point, now };
        },
        render(now) {
            const diceMoved = Boolean(roll);
            if (roll) {
                const age = now - roll.now;
                dice.forEach((die, index) => {
                    die.visible = index < roll.values.length && age < 1540;
                    if (!die.visible) return;
                    const t = roll.duration ? THREE.MathUtils.clamp((age - index * 65) / (roll.duration - index * 65), 0, 1) : 1;
                    const stride = 1 - (1 - t) ** 3;
                    const lane = index - (roll.values.length - 1) / 2;
                    const sign = Math.sign(lane) || 1;
                    die.position.set(lane * (.82 + 2.72 * (1 - stride)),
                        surface + edge / 2 + (1 - t) ** 1.55 * (.86 * Math.abs(Math.cos(t * Math.PI * 3.5))), 2.63 + (1 - stride) * .65);
                    yaw.setFromAxisAngle(up, sign * .33);
                    spin.setFromAxisAngle(axis, sign * (1 - t) ** 1.4 * Math.PI * 6);
                    die.quaternion.setFromUnitVectors(normals[roll.values[index] - 1], up).premultiply(yaw).multiply(spin);
                });
                if (age >= 1540) roll = null;
            }
            if (shower) {
                const t = THREE.MathUtils.clamp((now - shower.now) / 730, 0, 1);
                coins.visible = t < 1;
                for (let i = 0; i < coins.count; i++) {
                    const angle = i * 2.39996;
                    const radius = (.30 + (i % 4) * .12) * t;
                    actor.position.copy(shower.point);
                    actor.position.x += Math.cos(angle) * radius;
                    actor.position.z += Math.sin(angle) * radius;
                    actor.position.y += .09 + Math.sin(Math.PI * t) * (.55 + (i % 5) * .13);
                    actor.rotation.set(i + t * 8, i / 2 + t * 6, t * 5);
                    actor.scale.setScalar(1 - t * .65);
                    actor.updateMatrix();
                    coins.setMatrixAt(i, actor.matrix);
                }
                coins.instanceMatrix.needsUpdate = true;
                if (t === 1) shower = null;
            }
            return { animated: Boolean(shower || roll), diceMoved };
        },
        reset() {
            roll = shower = null;
            coins.visible = false;
            dice.forEach(die => { die.visible = false; });
        },
        dispose() {
            for (const die of dice) die.children[0].dispose();
            for (const resource of [body, ivory, pip, ink, coinBody, gold, coins]) resource.dispose();
        }
    };
}
