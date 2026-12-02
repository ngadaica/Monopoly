import * as THREE from '../lib/three/three.module.min.js';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';

const base = new URL('../assets/models/', import.meta.url);

export function createCityAssets(manifest, onChange) {
    const controller = new AbortController();
    const textureLoader = new THREE.TextureLoader();
    const atlases = new Map();
    const requests = new Map();
    const models = new Map();
    const materials = new Map();
    const textures = new Set();
    const bitmaps = new Set();
    const geometries = new Set();
    let disposed = false;

    function loadAtlas(url, onLoad, _onProgress, onError) {
        if (!atlases.has(url)) {
            const request = textureLoader.loadAsync(url).then(texture => {
                if (disposed) texture.dispose();
                else textures.add(texture);
                return texture;
            });
            atlases.set(url, request);
        }
        atlases.get(url).then(texture => onLoad(texture.clone()), onError);
    }

    function release() {
        for (const resource of [...materials.values(), ...textures, ...geometries]) resource.dispose();
        for (const bitmap of bitmaps) bitmap.close?.();
        materials.clear();
        textures.clear();
        bitmaps.clear();
        geometries.clear();
    }

    function normalize(root) {
        const bounds = new THREE.Box3().setFromObject(root);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const height = Math.max(size.x, size.y, size.z);
        if (!Number.isFinite(height) || height <= 0) throw new Error('Invalid model bounds');
        const model = new THREE.Group();
        root.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
        model.add(root);
        model.scale.setScalar(1 / height);
        return model;
    }

    function load(key) {
        if (requests.has(key)) return requests.get(key);
        const path = manifest[key];
        if (!path || disposed) return Promise.resolve(null);
        const url = new URL(path, base);
        let failedResource;
        const manager = new THREE.LoadingManager();
        manager.onError = resource => { failedResource = resource; };
        manager.addHandler(/\.png$/i, {
            load(resource, onLoad, onProgress, onError) {
                loadAtlas(resource, onLoad, onProgress, error => {
                    failedResource = resource;
                    onError(error);
                });
            }
        });
        const loader = new GLTFLoader(manager);
        const request = fetch(url, { signal: controller.signal })
            .then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.arrayBuffer();
            })
            .then(data => loader.parseAsync(data, new URL('.', url).href))
            .then(({ scene }) => {
                // Static props only need their rest pose; plain meshes clone safely without a shared skeleton.
                const skinned = [];
                scene.traverse(mesh => { if (mesh.isSkinnedMesh) skinned.push(mesh); });
                for (const mesh of skinned) {
                    const rest = new THREE.Mesh(mesh.geometry, mesh.material);
                    rest.name = mesh.name;
                    rest.position.copy(mesh.position);
                    rest.quaternion.copy(mesh.quaternion);
                    rest.scale.copy(mesh.scale);
                    mesh.parent.add(rest);
                    mesh.removeFromParent();
                }
                scene.traverse(mesh => {
                    if (!mesh.isMesh) return;
                    geometries.add(mesh.geometry);
                    mesh.castShadow = mesh.receiveShadow = true;
                    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                        materials.set(material.uuid, material);
                        for (const texture of Object.values(material)) {
                            if (!texture?.isTexture) continue;
                            texture.anisotropy = 4;
                            textures.add(texture);
                            if (texture.image?.close) bitmaps.add(texture.image);
                        }
                    }
                });
                if (disposed) { release(); return null; }
                if (failedResource) throw new Error('Missing model dependency: ' + failedResource);
                const model = normalize(scene);
                models.set(key, model);
                return model;
            })
            .catch(error => {
                if (!disposed) console.warn('Phố Việt · ' + key, error);
                return null;
            });
        requests.set(key, request);
        return request;
    }

    return {
        preload(keys = Object.keys(manifest)) {
            return Promise.all(keys.map(load));
        },
        // finish: { tint, match } recolours matching materials over their texture; { gold: true } gilds the model.
        place(parent, key, size, fallback, finish) {
            const slot = new THREE.Group();
            parent.add(slot);
            if (fallback) slot.add(fallback);
            function restyle(source) {
                if (finish.match && !finish.match.test(source.name)) return source;
                const id = source.uuid + '/' + (finish.gold ? 'gold' : finish.tint);
                if (!materials.has(id)) {
                    const material = source.clone();
                    material.vertexColors = false;
                    if (finish.gold) {
                        material.map = null;
                        material.color.set(0xf2bd4c);
                        material.emissive?.set(0x3a2402);
                        material.metalness = .62;
                        material.roughness = .3;
                        material.metalnessMap = material.roughnessMap = null;
                    } else {
                        material.color.set(finish.tint);
                        material.roughness = Math.max(material.roughness, .55);
                    }
                    materials.set(id, material);
                }
                return materials.get(id);
            }
            function install(model) {
                if (!model || disposed) return;
                const copy = model.clone(true);
                copy.scale.multiplyScalar(size);
                if (finish) copy.traverse(mesh => {
                    if (!mesh.isMesh) return;
                    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(restyle) : restyle(mesh.material);
                });
                slot.clear();
                slot.add(copy);
                onChange();
            }
            const ready = models.get(key);
            if (ready) install(ready);
            else load(key).then(install);
            return slot;
        },
        dispose() {
            disposed = true;
            controller.abort();
            models.clear();
            requests.clear();
            atlases.clear();
            release();
        }
    };
}
