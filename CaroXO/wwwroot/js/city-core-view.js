import { cityDraftMinutes, cityRarities, cityUpgrades } from './city-roguelite.js';
import { cityIcon } from './city-icons.js?v=2';

function coreCard(id, index) {
    const entry = cityUpgrades[id];
    const artwork = entry.icon ? cityIcon(entry.icon) :
        '<img src="' + new URL('../assets/city-cores/' + entry.id + '.jpg', import.meta.url).href + '" alt="" draggable="false" decoding="async">';
    const x = (id * 7 % 13) - 6;
    const y = -2 - id % 7;
    const tilt = (id * 11 % 29) - 14;
    return '<button type="button" class="city-core-card" data-core="' + id + '" data-rarity="' + entry.rarity + '" style="' +
        '--core-x:' + x + 'px;--core-y:' + y + 'px;--core-tilt:' + tilt + 'deg;--card-delay:' + index * 45 + 'ms">' +
        '<span class="city-core-rarity">' + cityRarities[entry.rarity] + '</span>' +
        '<span class="city-core-emblem">' + artwork + '</span>' +
        '<strong>' + entry.name + '</strong><span class="city-core-detail">' + entry.detail + '</span>' +
        '<span class="city-core-select">Chọn lõi</span></button>';
}

function coreSlot(id, index) {
    return '<div class="city-core-slot">' + coreCard(id, index) +
        '<button class="city-core-roll" type="button" data-roll-core="' + index + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M20 10a8 8 0 0 0-14-4L3 9m0 0h5M3 9V4m1 10a8 8 0 0 0 14 4l3-3m0 0h-5m5 0v5"/></svg>' +
        '<span></span></button></div>';
}

export function setupCityCoreDialog(submit) {
    const dialog = document.querySelector('#city-core-dialog');
    const title = document.querySelector('#city-core-title');
    const context = document.querySelector('#city-core-context');
    const cards = document.querySelector('#city-core-cards');
    let previousFocus;
    let shownDraft = null;
    let available = false;

    dialog.addEventListener('cancel', event => event.preventDefault());
    cards.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!available || !button || button.disabled) return;
        if (button.hasAttribute('data-roll-core')) submit('refresh', Number(button.dataset.rollCore));
        else if (button.hasAttribute('data-core')) submit('upgrade', Number(button.dataset.core));
    });

    return {
        update(draft, offer, label, allowed, rollModes = []) {
            if (!draft || !offer?.choices) {
                if (dialog.open) {
                    dialog.close();
                    if (previousFocus?.isConnected && !previousFocus.disabled) previousFocus.focus({ preventScroll: true });
                }
                shownDraft = null;
                return;
            }
            available = allowed;
            if (shownDraft !== draft.id) {
                shownDraft = draft.id;
                cards.replaceChildren();
            }
            while (cards.children.length > offer.choices.length) cards.lastElementChild.remove();
            for (const [index, id] of offer.choices.entries()) {
                if (!cards.children[index]) cards.insertAdjacentHTML('beforeend', coreSlot(id, index));
                const slot = cards.children[index];
                const card = slot.firstElementChild;
                const focusedCard = document.activeElement === card;
                const replaced = card.dataset.core !== String(id);
                if (replaced) card.outerHTML = coreCard(id, index);
                const choice = slot.firstElementChild;
                const roll = slot.lastElementChild;
                const focusedRoll = document.activeElement === roll;
                const mode = rollModes[index];
                const status = mode === 'free' ? 'Roll · Miễn phí' : mode === 'ticket' ? 'Roll · Dùng vé' :
                    offer.rolledSlots?.includes(index) ? 'Đã Roll' : 'Roll';
                choice.disabled = !allowed;
                roll.disabled = !allowed || !mode;
                const text = roll.querySelector('span');
                if (text.textContent !== status) text.textContent = status;
                roll.setAttribute('aria-label', status + ' · ' + cityUpgrades[id].name);
                if (allowed && ((replaced && focusedCard) || (replaced && focusedRoll && !mode))) {
                    choice.focus({ preventScroll: true });
                }
            }
            const minute = cityDraftMinutes[draft.round];
            context.textContent = (minute === 0 ? 'Đầu ván' : 'Phút ' + minute) + (label ? ' · ' + label : '');
            if (!dialog.open) {
                previousFocus = document.activeElement;
                dialog.showModal();
                title.focus({ preventScroll: true });
            }
        }
    };
}
