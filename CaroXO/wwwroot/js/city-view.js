import { cityTiles, groupColors, cityHauntedTurns, cityHasStopSign, cityForeclosureIndex } from './city.js?v=6';
import { cityMovement, cityPoint } from './city-layout.js?v=4';
import { createCityAudio } from './city-audio.js?v=1';
import { cityCharacters, cityWorlds } from './city-roguelite.js';
import { cityPortraitStyle } from './city-character-art.js';

export function setupCityView(selectTile) {
    const toolbar = document.querySelector('#city-view-tools');
    const stage = document.querySelector('#city-scene');
    const flatView = document.querySelector('#city-flat-view');
    const flatBoard = flatView.querySelector('.city-flat-board');
    const viewButtons = [...toolbar.querySelectorAll('[data-city-view]')];
    const viewport = stage.querySelector('.city-viewport');
    const cameraMenu = viewport.querySelector('.city-camera-menu');
    const picker = toolbar.querySelector('select');
    const notice = document.querySelector('#city-view-notice');
    const worldNotice = document.querySelector('#city-world-notice');
    const worldEntries = [...worldNotice.querySelectorAll('[data-city-world]')].map(element => ({
        element, key: element.dataset.cityWorld, name: element.querySelector('strong'), detail: element.querySelector('p')
    }));
    const diceResult = stage.querySelector('.city-roll-result');
    const displaySettings = toolbar.querySelector('.city-display-settings');
    const settingInputs = [...displaySettings.querySelectorAll('[data-city-setting]')];
    const displayKey = 'hoi-ban-co.city-display';
    const audio = createCityAudio();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const flatDiceDuration = 600;
    let settings = { quality: 'medium', follow: true, night: false, sound: true };
    try {
        const saved = JSON.parse(localStorage.getItem(displayKey));
        if (['low', 'medium', 'high'].includes(saved?.quality)) settings.quality = saved.quality;
        for (const key of ['follow', 'night', 'sound']) if (typeof saved?.[key] === 'boolean') settings[key] = saved[key];
    } catch { /* Optional preference. */ }
    let gameState = null;
    let selected = 0;
    let scene = null;
    let unavailable = false;
    let loading = false;
    let generation = 0;
    let preferredView = '3d';
    let flatPawns = [];
    let flatTimer;
    let arrivalAt;
    let resultTimer;
    let soundTimer;

    for (const input of settingInputs) {
        const key = input.dataset.citySetting;
        if (input.type === 'checkbox') input.checked = settings[key];
        else input.value = settings[key];
        input.addEventListener('change', () => {
            settings = { ...settings, [key]: input.type === 'checkbox' ? input.checked : input.value };
            try { localStorage.setItem(displayKey, JSON.stringify(settings)); } catch { /* Optional preference. */ }
            if (settings.sound && key === 'sound') audio.unlock();
            try { scene?.settings(settings); }
            catch { failScene(); }
        });
    }
    for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, event => {
        if (gameState && settings.sound && event.isTrusted) audio.unlock();
    }, { capture: true });

    const cells = cityTiles.map((tile, index) => {
        picker.add(new Option(String(index + 1).padStart(2, '0') + ' · ' + tile.name, index));
        const button = document.createElement('button');
        const name = document.createElement('span');
        const tokens = document.createElement('span');
        const [row, column] = cityPoint(index);
        button.type = 'button';
        button.dataset.kind = tile.kind;
        button.style.gridArea = (row + 1) + ' / ' + (column + 1);
        if (tile.kind === 'land') button.style.setProperty('--tile-color', groupColors[tile.group]);
        name.textContent = tile.name;
        tokens.className = 'city-flat-tokens';
        tokens.setAttribute('aria-hidden', 'true');
        button.append(name, tokens);
        button.addEventListener('click', () => selectTile(index));
        flatBoard.append(button);
        return { button, name, tokens };
    });
    picker.addEventListener('change', () => selectTile(Number(picker.value)));
    for (const button of viewButtons) button.addEventListener('click', () => {
        preferredView = button.dataset.cityView;
        if (preferredView === '2d') {
            setExpanded(false);
            stopScene();
        }
        notice.textContent = '';
        refreshView();
    });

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

    function renderFlatPawns() {
        cells.forEach(({ button, tokens }, index) => {
            const lot = gameState.lots[index];
            const pawns = flatPawns.flatMap((pawn, seat) => pawn.position === index ? [seat] : []);
            const names = pawns.map(seat => {
                const character = cityCharacters[gameState.players[seat].run?.character];
                return (seat + 1) + (character ? ' (' + character.name + ')' : '');
            });
            const label = cityTiles[index].name + (lot?.owner == null ? '' : ', chủ nhà ' + (lot.owner + 1)) +
                (button.hasAttribute('data-foreclosure') ? ', đang đấu giá do hết hạn chuộc' : '') +
                (cityHauntedTurns(gameState, index) ? ', bị ám, cấm xây' : '') +
                (cityHasStopSign(gameState, index) ? ', có biển bắt buộc dừng' : '') +
                (names.length ? ', quân ' + names.join(', ') : '');
            if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
            const pieces = pawns.map(seat => {
                const style = cityPortraitStyle(gameState.players[seat].run?.character);
                return style ? '<span class="team-' + seat + ' city-flat-character city-character-portrait" style="' + style + '"></span>' :
                    '<span class="team-' + seat + '">' + (seat + 1) + '</span>';
            }).join('');
            if (tokens.innerHTML !== pieces) tokens.innerHTML = pieces;
        });
    }

    function renderFlatBoard() {
        const foreclosure = cityForeclosureIndex(gameState);
        cells.forEach(({ button, name }, index) => {
            const label = cityTiles[index].name + (cityHasStopSign(gameState, index) ? ' · DỪNG' : '');
            if (name.textContent !== label) name.textContent = label;
            const lot = gameState.lots[index];
            button.setAttribute('aria-pressed', String(index === selected));
            button.toggleAttribute('data-foreclosure', index === foreclosure);
            button.toggleAttribute('data-haunted', cityHauntedTurns(gameState, index) > 0);
            if (lot?.owner == null) button.removeAttribute('data-owner');
            else button.dataset.owner = String(lot.owner);
        });
        renderFlatPawns();
    }

    function scheduleFlatPawns() {
        clearTimeout(flatTimer);
        const next = Math.min(...flatPawns.map(pawn => pawn.steps[0]?.at ?? Infinity));
        flatTimer = Number.isFinite(next) ? setTimeout(() => {
            const now = performance.now();
            for (const pawn of flatPawns) {
                while (pawn.steps[0]?.at <= now) pawn.position = pawn.steps.shift().index;
            }
            scheduleFlatPawns();
            if (!flatTimer && scene) refreshView();
            else renderFlatPawns();
        }, Math.max(0, next - performance.now())) : undefined;
    }

    function updateFlatPawns(feedback, snap) {
        const now = performance.now();
        const moveAt = now + (feedback?.dice ? flatDiceDuration : 0);
        let end = moveAt;
        flatPawns = gameState.players.map((player, seat) => {
            const target = player.out ? null : player.position;
            const pawn = flatPawns[seat];
            if (snap || pawn?.target == null || target === null || reducedMotion.matches) {
                return { position: target, target, steps: [] };
            }
            const route = cityMovement(feedback && gameState.travel, seat, pawn.target, target);
            const start = Math.max(moveAt, pawn.steps.at(-1)?.at ?? now);
            const stepTime = Math.min(135, 1400 / route.length);
            pawn.steps.push(...route.map(({ index }, step) => ({ index, at: start + (step + 1) * stepTime })));
            end = Math.max(end, pawn.steps.at(-1)?.at ?? now);
            pawn.target = target;
            return pawn;
        });
        scheduleFlatPawns();
        return end;
    }

    // Expanded mode fills the window with the board and the control panel; real fullscreen is a bonus when allowed.
    const expandButton = viewport.querySelector('[data-camera="fullscreen"]');
    let expanded = false;
    function setExpanded(next) {
        if (expanded === next) return;
        expanded = next;
        document.documentElement.classList.toggle('city-expanded', next);
        expandButton.setAttribute('aria-pressed', String(next));
        expandButton.setAttribute('aria-label', next ? 'Thoát toàn màn hình' : 'Toàn màn hình');
        expandButton.title = (next ? 'Thoát toàn màn hình' : 'Toàn màn hình') + ' (F)';
        if (next) {
            window.scrollTo(0, 0);
            if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
        } else if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
        }
    }
    expandButton.addEventListener('click', () => setExpanded(!expanded));
    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement) setExpanded(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && expanded && !document.fullscreenElement && !document.querySelector('dialog[open]')) setExpanded(false);
    });
    viewport.addEventListener('keydown', event => {
        if (event.key.toLowerCase() !== 'f' || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        setExpanded(!expanded);
    });

    function stopScene() {
        cameraMenu.open = false;
        generation++;
        loading = false;
        const previous = scene;
        scene = null;
        previous?.dispose();
        clearTimeout(resultTimer);
        diceResult.hidden = true;
        viewport.setAttribute('aria-busy', 'false');
        stage.hidden = true;
    }

    function failScene() {
        unavailable = true;
        setExpanded(false);
        stopScene();
        notice.textContent = 'Bàn 3D không mở được. Ván chơi đang hiển thị ở chế độ 2D.';
        refreshView();
    }

    async function loadScene() {
        if (!gameState || scene || loading || unavailable) return;
        loading = true;
        const requested = generation;
        notice.textContent = 'Đang mở bàn 3D…';
        try {
            const { mountCityScene } = await import('./city-3d.js?v=9');
            if (requested !== generation) return;
            scene = mountCityScene(viewport, {
                onTile: selectTile,
                onFailure: failScene,
                onMovement: moving => viewport.setAttribute('aria-busy', String(moving)),
                settings
            });
            refreshView();
            notice.textContent = '';
        } catch {
            if (requested === generation) failScene();
        } finally {
            if (requested === generation) loading = false;
        }
    }

    function refreshView(feedback, snap) {
        if (!gameState) return;
        const useFlat = preferredView === '2d' || unavailable;
        const showFlat = useFlat || !scene || Boolean(flatTimer && !snap);
        for (const button of viewButtons) {
            button.disabled = button.dataset.cityView === '3d' && unavailable;
            button.setAttribute('aria-pressed', String(button.dataset.cityView === (useFlat ? '2d' : '3d')));
        }
        flatView.hidden = !showFlat;
        stage.hidden = showFlat;
        scene?.setVisible(!showFlat);
        let end;
        if (showFlat) {
            end = updateFlatPawns(feedback, snap);
            renderFlatBoard();
        } else {
            clearTimeout(flatTimer);
            flatTimer = undefined;
            flatPawns = [];
            end = scene.update(gameState, selected, feedback, snap);
        }
        if (feedback) arrivalAt = end;
        if (!useFlat && !scene) loadScene();
    }

    return {
        update(game, index, feedback, snap) {
            toolbar.hidden = false;
            gameState = game;
            selected = index;
            picker.value = index;
            updateWorldNotice(game.phase === 'over' ? null : game.run);
            refreshView(feedback, snap);
            if (snap) {
                clearTimeout(resultTimer);
                clearTimeout(soundTimer);
                diceResult.hidden = true;
            }
        },
        revealBoard() {
            const board = stage.hidden ? flatView : viewport;
            const { top, bottom } = board.getBoundingClientRect();
            if (bottom <= 0 || top >= window.innerHeight) board.scrollIntoView({ block: 'center', behavior: 'instant' });
        },
        feedback({ dice, cue, arrivalCue }) {
            clearTimeout(soundTimer);
            const arrivalDelay = Math.max(0, (arrivalAt ?? 0) - performance.now());
            if (settings.sound) audio.play(cue);
            if (settings.sound && arrivalCue) soundTimer = setTimeout(() => {
                if (settings.sound) audio.play(arrivalCue);
            }, arrivalDelay);
            const sceneDice = !stage.hidden && Boolean(dice);
            if (sceneDice) {
                clearTimeout(resultTimer);
                diceResult.textContent = dice.join(' + ') + ' = ' + (dice[0] + dice[1]);
                diceResult.hidden = false;
                resultTimer = setTimeout(() => { diceResult.hidden = true; }, 1800);
            }
            return { sceneDice, flatDiceDuration, arrivalDelay };
        },
        reset() {
            gameState = null;
            updateWorldNotice(null);
            clearTimeout(flatTimer);
            flatTimer = undefined;
            flatPawns = [];
            arrivalAt = undefined;
            unavailable = false;
            setExpanded(false);
            toolbar.hidden = true;
            flatView.hidden = true;
            notice.textContent = '';
            displaySettings.open = false;
            clearTimeout(soundTimer);
            audio.dispose();
            stopScene();
        }
    };
}
