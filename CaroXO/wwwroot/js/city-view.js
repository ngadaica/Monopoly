import { cityTiles } from './city.js?v=4';

export function setupCityView(board, selectTile) {
    const toolbar = document.querySelector('#city-view-tools');
    const stage = document.querySelector('#city-scene');
    const viewport = stage.querySelector('.city-viewport');
    const picker = toolbar.querySelector('select');
    const toggleButtons = [...toolbar.querySelectorAll('[data-city-view]')];
    const notice = document.querySelector('#city-view-notice');
    const preferenceKey = 'hoi-ban-co.city-view';
    let preferred = '3d';
    try { preferred = localStorage.getItem(preferenceKey) === '2d' ? '2d' : '3d'; } catch { /* Optional preference. */ }
    let gameState = null;
    let selected = 0;
    let scene = null;
    let unavailable = false;
    let loading = false;
    let generation = 0;

    for (const [index, tile] of cityTiles.entries()) picker.add(new Option(tile.name, index));
    picker.addEventListener('change', () => selectTile(Number(picker.value)));
    stage.querySelector('.city-camera-tools').addEventListener('click', event => {
        const button = event.target.closest('[data-camera]');
        if (button) scene?.camera(button.dataset.camera);
    });

    function updateControls() {
        const activeStyle = scene ? '3d' : '2d';
        for (const button of toggleButtons) {
            button.setAttribute('aria-pressed', String(button.dataset.cityView === activeStyle));
        }
        picker.closest('label').hidden = !scene;
        viewport.setAttribute('aria-busy', 'false');
        stage.hidden = !scene;
        board.hidden = Boolean(scene);
    }

    function stopScene() {
        generation++;
        loading = false;
        const previous = scene;
        scene = null;
        previous?.dispose();
        updateControls();
    }

    function failScene() {
        unavailable = true;
        stopScene();
        notice.textContent = 'Không mở được bàn 3D trên máy này. Bạn vẫn có thể chơi trên bàn 2D.';
    }

    async function loadScene() {
        if (!gameState || scene || loading || unavailable || preferred !== '3d') return;
        loading = true;
        const requested = generation;
        notice.textContent = 'Đang mở bàn 3D…';
        try {
            const { mountCityScene } = await import('./city-3d.js?v=2');
            if (requested !== generation) return;
            scene = mountCityScene(viewport, {
                onTile: selectTile,
                onFailure: failScene,
                onMovement: moving => viewport.setAttribute('aria-busy', String(moving))
            });
            updateControls();
            scene.update(gameState, selected);
            notice.textContent = '';
        } catch {
            if (requested === generation) failScene();
        } finally {
            if (requested === generation) loading = false;
        }
    }

    for (const button of toggleButtons) {
        button.addEventListener('click', () => {
            preferred = button.dataset.cityView;
            try { localStorage.setItem(preferenceKey, preferred); } catch { /* The switch still works for this visit. */ }
            notice.textContent = '';
            if (preferred === '2d') stopScene();
            else {
                unavailable = false;
                loadScene();
            }
        });
    }

    return {
        update(game, index) {
            toolbar.hidden = false;
            gameState = game;
            selected = index;
            picker.value = index;
            if (scene) scene.update(game, index);
            else loadScene();
        },
        reset() {
            gameState = null;
            toolbar.hidden = true;
            notice.textContent = '';
            stopScene();
        }
    };
}
