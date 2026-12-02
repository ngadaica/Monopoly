import { cityDraftDuration, cityDraftMinutes, cityRarities, cityUpgrades } from './city-roguelite.js';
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

export function setupCityCoreDialog(submit) {
    const dialog = document.querySelector('#city-core-dialog');
    const title = document.querySelector('#city-core-title');
    const context = document.querySelector('#city-core-context');
    const cards = document.querySelector('#city-core-cards');
    const roll = document.querySelector('#city-core-roll');
    const time = document.querySelector('#city-core-seconds');
    const bar = document.querySelector('#city-core-track');
    let previousFocus;
    let shown = '';
    let deadline = 0;
    let available = false;

    dialog.addEventListener('cancel', event => event.preventDefault());
    cards.addEventListener('click', event => {
        const button = event.target.closest('[data-core]');
        if (available && button && !button.disabled) submit('upgrade', Number(button.dataset.core));
    });
    roll.addEventListener('click', () => {
        if (available && !roll.disabled) submit('refresh');
    });

    return {
        update(draft, offer, label, allowed, canRoll) {
            if (!draft || !offer?.choices) {
                if (dialog.open) {
                    dialog.close();
                    if (previousFocus?.isConnected && !previousFocus.disabled) previousFocus.focus({ preventScroll: true });
                }
                shown = '';
                return;
            }
            deadline = draft.deadline;
            available = allowed;
            const key = [draft.id, offer.rolls, ...offer.choices].join('/');
            if (shown !== key) {
                const focus = document.activeElement;
                const focusIndex = [...cards.children].indexOf(focus);
                shown = key;
                cards.innerHTML = offer.choices.map(coreCard).join('');
                if (dialog.open && focusIndex >= 0 && allowed) cards.children[focusIndex]?.focus({ preventScroll: true });
            }
            const minute = cityDraftMinutes[draft.round];
            context.textContent = (minute === 0 ? 'Đầu ván' : 'Phút ' + minute) + (label ? ' · ' + label : '');
            for (const button of cards.children) button.disabled = !allowed;
            roll.disabled = !allowed || !canRoll;
            roll.querySelector('span').textContent = offer.rolls === 0 ? 'Roll lõi · Miễn phí' :
                canRoll ? 'Roll lõi · Dùng vé' : 'Đã dùng Roll lõi';
            if (!dialog.open) {
                previousFocus = document.activeElement;
                dialog.showModal();
                title.focus({ preventScroll: true });
            }
        },
        tick(now) {
            if (!dialog.open) return;
            const remaining = Math.max(0, Math.min(cityDraftDuration, deadline - now));
            const seconds = Math.ceil(remaining / 1000);
            const value = seconds + ' giây';
            if (time.textContent !== value) time.textContent = value;
            bar.style.setProperty('--time-left', String(remaining / cityDraftDuration));
            bar.dataset.urgent = String(seconds <= 8);
        }
    };
}
