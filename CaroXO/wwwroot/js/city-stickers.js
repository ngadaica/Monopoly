import { cityIcon, cityPlayerPieces } from './city-icons.js';

const stickers = {
    rich: { emoji: '🤑', text: 'Giàu chưa kìa!', color: 'mint' },
    rent: { emoji: '🧾', text: 'Tiền thuê đâu?', color: 'sand' },
    ouch: { emoji: '😹', text: 'Đau ví quá!', color: 'rose' },
    bravo: { emoji: '👏', text: 'Hay quá ta!', color: 'gold' },
    thinking: { emoji: '🧐', text: 'Tính kỹ chưa?', color: 'blue' },
    luck: { emoji: '🍀', text: 'Hên dữ vậy!', color: 'mint' },
    jail: { emoji: '👋', text: 'Chào hàng xóm trong trại!', color: 'blue' },
    wait: { emoji: '🐌', text: 'Từ từ, đang tính!', color: 'rose' }
};

export function setupCityStickers(onSend) {
    const picker = document.querySelector('#city-stickers');
    const choices = picker.querySelector('.sticker-choices');
    const message = picker.querySelector('.sticker-message');
    const stack = document.querySelector('#sticker-stack');

    choices.innerHTML = Object.entries(stickers).map(([id, { emoji, text, color }]) =>
        '<button type="button" class="sticker-choice sticker-' + color + '" data-sticker="' + id + '">' +
        '<span class="sticker-emoji" aria-hidden="true">' + emoji + '</span><span>' + text + '</span></button>'
    ).join('');
    const buttons = [...choices.querySelectorAll('button')];
    choices.addEventListener('click', event => {
        const button = event.target.closest('[data-sticker]');
        if (button && !button.disabled) onSend(button.dataset.sticker);
    });

    return {
        sync(visible, enabled) {
            picker.hidden = !visible;
            buttons.forEach(button => { button.disabled = !enabled; });
        },
        report(text) {
            message.textContent = text;
        },
        reset() {
            picker.open = false;
            message.textContent = '';
            stack.replaceChildren();
        },
        show({ seat, stickerId }) {
            if (!Object.hasOwn(stickers, stickerId) || !Number.isInteger(seat) || !cityPlayerPieces[seat]) return;
            const { emoji, text, color } = stickers[stickerId];
            const toast = document.createElement('div');
            toast.className = 'sticker-toast sticker-' + color;
            toast.innerHTML = '<span class="sticker-emoji" aria-hidden="true">' + emoji + '</span>' +
                '<div><p class="sticker-sender"><span class="sticker-seat team-' + seat + '">' + cityIcon(cityPlayerPieces[seat]) +
                '</span>Người chơi ' + (seat + 1) + '</p><p class="sticker-caption">' + text + '</p></div>';
            if (stack.children.length >= 4) stack.firstElementChild.remove();
            stack.append(toast);
            window.setTimeout(() => toast.remove(), 3200);
        }
    };
}
