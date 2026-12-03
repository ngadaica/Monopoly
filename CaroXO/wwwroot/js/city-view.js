import { cityTiles } from './city.js?v=6';
import { createCityAudio } from './city-audio.js?v=2';
import { cityWorlds } from './city-roguelite.js';

export function setupCityView(selectTile) {
    const toolbar = document.querySelector('#city-view-tools');
    const stage = document.querySelector('#city-scene');
    const viewport = stage.querySelector('.city-viewport');
    const cameraMenu = viewport.querySelector('.city-camera-menu');
    const picker = toolbar.querySelector('select');
    const notice = document.querySelector('#city-view-notice');
    const worldNotice = document.querySelector('#city-world-notice');
    const worldEntries = [...worldNotice.querySelectorAll('[data-city-world]')].map(element => ({
        element, key: element.dataset.cityWorld, name: element.querySelector('strong'), detail: element.querySelector('p')
    }));
    const displaySettings = toolbar.querySelector('.city-display-settings');
    const settingInputs = [...displaySettings.querySelectorAll('[data-city-setting]')];
    const displayKey = 'hoi-ban-co.city-display';
    const audio = createCityAudio();
    let settings = { quality: 'medium', follow: true, night: false, music: true, sound: true };
    try {
        const saved = JSON.parse(localStorage.getItem(displayKey));
        if (['low', 'medium', 'high'].includes(saved?.quality)) settings.quality = saved.quality;
        for (const key of ['follow', 'night', 'sound']) if (typeof saved?.[key] === 'boolean') settings[key] = saved[key];
        settings.music = typeof saved?.music === 'boolean' ? saved.music : settings.sound;
    } catch { /* Optional preference. */ }
    let gameState = null;
    let selected = 0;
    let scene = null;
    let unavailable = false;
    let loading = false;
    let generation = 0;
    let arrivalAt;
    const soundTimers = new Set();

    function syncAudio() {
        const audible = Boolean(gameState) && !document.hidden;
        audio.settings({ music: audible && settings.music, sound: audible && settings.sound });
    }

    function clearSounds() {
        for (const timer of soundTimers) clearTimeout(timer);
        soundTimers.clear();
    }

    function playSound(cue, delay = 0) {
        if (!cue || !gameState || !settings.sound || document.hidden) return;
        if (delay <= 0) audio.play(cue);
        else {
            const timer = setTimeout(() => {
                soundTimers.delete(timer);
                audio.play(cue);
            }, delay);
            soundTimers.add(timer);
        }
    }

    for (const input of settingInputs) {
        const key = input.dataset.citySetting;
        if (input.type === 'checkbox') input.checked = settings[key];
        else input.value = settings[key];
        input.addEventListener('change', () => {
            settings = { ...settings, [key]: input.type === 'checkbox' ? input.checked : input.value };
            try { localStorage.setItem(displayKey, JSON.stringify(settings)); } catch { /* Optional preference. */ }
            if (key === 'music' || key === 'sound') {
                if (!settings.sound) clearSounds();
                syncAudio();
                audio.unlock();
                return;
            }
            try { scene?.settings(settings); }
            catch { failScene(); }
        });
    }
    for (const type of ['pointerdown', 'click', 'keydown']) document.addEventListener(type, event => {
        if (gameState && !document.hidden && event.isTrusted) audio.unlock();
    }, { capture: true });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) clearSounds();
        syncAudio();
    });

    cityTiles.forEach((tile, index) => {
        picker.add(new Option(String(index + 1).padStart(2, '0') + ' · ' + tile.name, index));
    });
    picker.addEventListener('change', () => selectTile(Number(picker.value)));

    function updateWorldNotice(run) {
        let visible = false;
        for (const { element, key, name, detail } of worldEntries) {
            const event = cityWorlds[run?.[key]];
            if (name.textContent !== (event?.name ?? '')) {
                name.textContent = event?.name ?? '';
                detail.textContent = event?.detail ?? '';
                element.hidden = !event;
            }
            visible ||= Boolean(event);
        }
        worldNotice.hidden = !visible;
    }

    const expandButton = document.querySelector('#city-fullscreen');
    let requestedFullscreen = false;
    function syncFullscreen() {
        const active = Boolean(requestedFullscreen && document.fullscreenElement);
        if (!active) requestedFullscreen = false;
        const label = active ? 'Thoát toàn màn hình' : 'Toàn màn hình';
        expandButton.setAttribute('aria-pressed', String(active));
        expandButton.setAttribute('aria-label', label);
        expandButton.title = label + ' (F)';
    }
    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else if (document.fullscreenEnabled) {
                requestedFullscreen = true;
                await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
            }
        } catch { syncFullscreen(); }
    }
    expandButton.hidden = !document.fullscreenEnabled;
    expandButton.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreen);
    viewport.addEventListener('keydown', event => {
        if (event.key.toLowerCase() !== 'f' || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        void toggleFullscreen();
    });

    function stopScene() {
        cameraMenu.open = false;
        generation++;
        loading = false;
        const previous = scene;
        scene = null;
        previous?.dispose();
        viewport.setAttribute('aria-busy', 'false');
        stage.hidden = true;
    }

    function failScene() {
        unavailable = true;
        stopScene();
        arrivalAt = undefined;
        notice.textContent = 'Không mở được bàn 3D. Hãy bật WebGL hoặc thử bằng trình duyệt khác.';
    }

    async function loadScene() {
        if (!gameState || scene || loading || unavailable) return;
        loading = true;
        const requested = generation;
        notice.textContent = 'Đang mở bàn 3D…';
        try {
            const { mountCityScene } = await import('./city-3d.js?v=13');
            if (requested !== generation) return;
            stage.hidden = false;
            scene = mountCityScene(viewport, {
                onTile: selectTile,
                onFailure: failScene,
                onMovement: moving => viewport.setAttribute('aria-busy', String(moving)),
                onStep: () => playSound('step'),
                settings
            });
            scene.update(gameState, selected);
            notice.textContent = '';
        } catch {
            if (requested === generation) failScene();
        } finally {
            if (requested === generation) loading = false;
        }
    }

    return {
        update(game, index, feedback, snap) {
            toolbar.hidden = false;
            const entering = !gameState;
            gameState = game;
            if (entering) {
                syncAudio();
                if (navigator.userActivation?.isActive) audio.unlock();
            }
            if (snap) clearSounds();
            selected = index;
            picker.value = index;
            updateWorldNotice(game.phase === 'over' ? null : game.run);
            if (scene) {
                try {
                    const movementEnd = scene.update(game, index, feedback, snap);
                    if (feedback) arrivalAt = movementEnd;
                } catch {
                    failScene();
                }
            } else {
                arrivalAt = undefined;
                void loadScene();
            }
        },
        revealBoard() {
            if (stage.hidden) return;
            const { top, bottom } = viewport.getBoundingClientRect();
            if (bottom <= 0 || top >= window.innerHeight) viewport.scrollIntoView({ block: 'center', behavior: 'instant' });
        },
        feedback({ cue, arrivalCue, dice, passedStart }) {
            const arrivalDelay = Math.max(dice ? 470 : 0, (arrivalAt ?? 0) - performance.now());
            playSound(cue);
            if (dice && cue !== 'roll') playSound('roll', cue ? 100 : 0);
            if (dice?.length >= 2 && dice[0] === dice[1]) playSound('dice-pair', 365);
            if (passedStart) playSound('pass-start', Math.max(230, arrivalDelay - 220));
            playSound(arrivalCue, arrivalDelay);
            return arrivalDelay;
        },
        sound: playSound,
        reset() {
            gameState = null;
            updateWorldNotice(null);
            arrivalAt = undefined;
            unavailable = false;
            if (requestedFullscreen && document.fullscreenElement) void toggleFullscreen();
            toolbar.hidden = true;
            notice.textContent = '';
            displaySettings.open = false;
            clearSounds();
            audio.dispose();
            stopScene();
        }
    };
}
