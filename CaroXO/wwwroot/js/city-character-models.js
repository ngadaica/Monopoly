import * as THREE from '../lib/three/three.module.min.js';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';
import { cityCharacterArt } from './city-character-art.js';

const base = new URL('../assets/city-characters/', import.meta.url);
const scale = .35;

export function createCityCharacterModels(onChange) {
    const loader = new GLTFLoader();
    const controller = new AbortController();
    const assets = new Map();
    const resources = new Set();

    function load(id) {
        if (assets.has(id)) return assets.get(id);
        const url = new URL(cityCharacterArt[id].model + '.glb', base);
        const request = fetch(url, { signal: controller.signal })
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.arrayBuffer();
            })
            .then(data => loader.parseAsync(data, base.href))
            .then(asset => {
                asset.scene.traverse(node => {
                    if (!node.isMesh) return;
                    node.castShadow = true;
                    node.receiveShadow = true;
                    for (const resource of [node.geometry, ...[node.material].flat()]) {
                        if (controller.signal.aborted) resource.dispose();
                        else resources.add(resource);
                    }
                });
                return controller.signal.aborted ? null : asset;
            })
            .catch(error => {
                if (!controller.signal.aborted) console.warn('Phố Việt · ' + cityCharacterArt[id].model, error);
                return null;
            });
        assets.set(id, request);
        return request;
    }

    return {
        update(pawn, id, seatColor) {
            const character = cityCharacterArt[id] ? id : null;
            if (pawn.character === character) return;
            pawn.character = character;
            pawn.actor?.dispose();
            pawn.actor = null;
            pawn.fallback.visible = true;
            if (character === null) return;
            const request = Symbol();
            pawn.modelRequest = request;
            load(character).then(asset => {
                if (!asset || pawn.character !== character || pawn.modelRequest !== request || controller.signal.aborted) return;
                // The animated joints are ordinary nodes, so each pawn gets independent transforms and mixer state.
                const model = asset.scene.clone(true);
                model.scale.setScalar(scale);
                model.position.y = .024;
                const stand = new THREE.Mesh(
                    new THREE.CylinderGeometry(.15, .174, .035, 10),
                    new THREE.MeshStandardMaterial({ color: seatColor, roughness: .7 })
                );
                stand.castShadow = stand.receiveShadow = true;
                stand.position.y = .006;
                const group = new THREE.Group();
                group.add(stand, model);
                group.rotation.y = pawn.heading;
                pawn.object.add(group);
                const mixer = new THREE.AnimationMixer(model);
                const actions = new Map(asset.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
                let current;
                pawn.actor = {
                    group,
                    update(name, delta, still) {
                        const action = actions.get(name);
                        if (!action) return false;
                        const changed = action !== current;
                        if (changed) {
                            current?.stop();
                            current = action;
                            action.reset().play();
                            mixer.update(0);
                        }
                        if (!still) mixer.update(delta);
                        return changed || !still;
                    },
                    dispose() {
                        mixer.stopAllAction();
                        mixer.uncacheRoot(model);
                        group.removeFromParent();
                        stand.geometry.dispose();
                        stand.material.dispose();
                    }
                };
                pawn.fallback.visible = false;
                onChange();
            });
        },
        dispose(pawns) {
            controller.abort();
            for (const pawn of pawns) pawn.actor?.dispose();
            for (const resource of resources) resource.dispose();
            resources.clear();
            assets.clear();
        }
    };
}
