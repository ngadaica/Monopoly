import { cityCanUseItem, cityItemChoices, cityTiles, coreItemCapacity } from './city.js?v=6';
import { cityItems } from './city-roguelite.js';

const panelTitles = { inventory: 'Túi vật phẩm', info: 'Thông tin bàn chơi', tile: 'Ô đang chọn', stickers: 'Sticker' };

export function setupCityHud(play, sound) {
    const hud = play.querySelector('#city-hud');
    const panel = hud.querySelector('#city-board-panel');
    const heading = panel.querySelector('h2');
    const menu = play.querySelector('#city-menu');
    const menuButton = hud.querySelector('#city-menu-button');
    const tiles = new Map(Array.from(panel.querySelectorAll('[data-city-sheet]'), section => [section.dataset.citySheet, section]));
    const buttons = [...hud.querySelectorAll('[data-city-panel]')];
    const stickers = play.querySelector('#game-stickers');
    const inventory = hud.querySelector('#city-inventory-items');
    const inventoryCount = hud.querySelector('#city-inventory-count');
    const description = hud.querySelector('#city-inventory-description');
    const itemActions = hud.querySelector('#city-inventory-actions');
    const moved = [
        ['.turn-info', hud.querySelector('#city-turn-host')],
        ['#play-options', play.querySelector('#city-options-host')],
        ['#city-view-tools', play.querySelector('#city-options-host')],
        ['#game-info', tiles.get('info')],
        ['#city-world-notice', tiles.get('info')],
        ['#game-extra', tiles.get('tile')],
        ['#game-stickers', tiles.get('stickers')]
    ].map(([selector, destination]) => {
        const node = play.querySelector(selector);
        const anchor = document.createComment(node.id);
        node.before(anchor);
        return { node, anchor, destination };
    });
    let active = false;
    let activePanel = null;
    let panelTrigger = null;
    let inventoryKey = '';
    let actionMarkup = '';
    let items = [];
    let slot = 0;
    let canUse = () => false;
    let choices = () => [];
    let selectedTile = null;

    function showPanel(name, trigger = null) {
        activePanel = name;
        panelTrigger = trigger;
        panel.hidden = !name;
        heading.textContent = panelTitles[name] ?? '';
        for (const [key, section] of tiles) section.hidden = key !== name;
        for (const button of buttons) button.setAttribute('aria-expanded', String(button.dataset.cityPanel === name));
        stickers.open = name === 'stickers';
    }

    function closePanel() {
        const previous = panelTrigger;
        showPanel(null);
        if (previous?.isConnected) previous.focus({ preventScroll: true });
    }

    function showItem(index) {
        const item = cityItems[items[index]];
        slot = index;
        for (const button of inventory.querySelectorAll('[data-item-slot]')) {
            button.setAttribute('aria-pressed', String(Number(button.dataset.itemSlot) === index));
        }
        if (!item) {
            description.textContent = 'Túi đang trống.';
            itemActions.replaceChildren();
            actionMarkup = '';
            return;
        }
        const detail = item.name + ' · ' + item.detail;
        if (description.textContent !== detail) description.textContent = detail;
        const options = choices(index);
        const available = canUse(index);
        const useLabel = selectedTile && item.id === 'bomb' ? 'Đặt BOM tại ' + selectedTile.name :
            selectedTile && item.id === 'permit' ? 'Xây miễn phí tại ' + selectedTile.name : 'Dùng vật phẩm';
        const actions = options.length ? options : [{ label: useLabel }];
        const key = JSON.stringify([index, available, actions]);
        if (actionMarkup === key) return;
        itemActions.replaceChildren(...actions.map(option => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'button button-light';
            button.dataset.action = 'item';
            button.dataset.value = index;
            if (option.value !== undefined) button.dataset.itemChoice = option.value;
            button.disabled = !available;
            button.textContent = option.label;
            return button;
        }));
        actionMarkup = key;
    }

    inventory.addEventListener('pointerover', event => {
        const item = event.target.closest('[data-item-slot]');
        if (item) showItem(Number(item.dataset.itemSlot));
    });
    for (const type of ['focusin', 'click']) {
        inventory.addEventListener(type, event => {
            const item = event.target.closest('[data-item-slot]');
            if (item) showItem(Number(item.dataset.itemSlot));
        });
    }
    for (const button of buttons) button.addEventListener('click', () => {
        sound('panel');
        if (activePanel === button.dataset.cityPanel) closePanel();
        else showPanel(button.dataset.cityPanel, button);
    });
    panel.querySelector('#city-board-panel-close').addEventListener('click', closePanel);
    menuButton.addEventListener('click', () => {
        sound('panel');
        showPanel(null);
        menu.showModal();
    });

    return {
        setActive(next) {
            if (active === next) return;
            active = next;
            play.classList.toggle('city-play', active);
            document.documentElement.classList.toggle('city-playing', active);
            hud.hidden = !active;
            for (const { node, anchor, destination } of moved) {
                if (active) destination.append(node);
                else anchor.after(node);
            }
        },
        reset() {
            showPanel(null);
            if (menu.open) menu.close();
            inventoryKey = '';
            slot = 0;
        },
        focus() { menuButton.focus({ preventScroll: true }); },
        openMenu() { if (!menu.open) menu.showModal(); },
        closePanel() { showPanel(null); },
        dismissPanel() {
            if (!activePanel || menu.open) return false;
            closePanel();
            return true;
        },
        showTile() {
            if (activePanel !== 'inventory') showPanel('tile');
        },
        updateInventory(game, seat, allowed, selected) {
            const player = game.players[seat];
            items = player.run?.items ?? [];
            selectedTile = cityTiles[selected];
            canUse = index => allowed && game.turn === seat && !game.tradeOffer && !game.evolutionPrompt &&
                cityCanUseItem(game, index, selected);
            choices = index => game.turn === seat ? cityItemChoices(game, index) : [];
            const key = seat + '/' + items.join('/');
            if (inventoryKey !== key) {
                const oldSlot = inventory.contains(document.activeElement) ? Number(document.activeElement.dataset.itemSlot) : null;
                inventoryKey = key;
                inventory.innerHTML = items.map((id, index) => {
                    const item = cityItems[id];
                    return '<button type="button" class="city-inventory-item" data-item-slot="' + index + '" aria-describedby="city-inventory-description">' +
                        '<span class="city-item-art"' + (id >= 9 ? ' data-extra' : '') + ' style="--item-x:' +
                        (id >= 9 ? (id - 9) * 100 : (id % 3) * 50) + '%;--item-y:' +
                        (id >= 9 ? 0 : Math.floor(id / 3) * 50) + '%" aria-hidden="true"></span>' +
                        '<span>' + item.name + '</span></button>';
                }).join('');
                if (oldSlot !== null) inventory.children[Math.min(oldSlot, items.length - 1)]?.focus({ preventScroll: true });
            }
            inventoryCount.textContent = player.run ? items.length + '/' + coreItemCapacity(player) : items.length;
            showItem(Math.min(slot, Math.max(0, items.length - 1)));
        }
    };
}
