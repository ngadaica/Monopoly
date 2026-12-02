import { cityIcon, cityPlayerPieces } from './city-icons.js';

const commonStickers = {
    almost: { emoji: '🤏', text: 'Suýt thôi nha!', color: 'sand' },
    bold: { emoji: '😏', text: 'Tự tin dữ ha!', color: 'rose' },
    comeback: { emoji: '🍿', text: 'Coi chừng lật kèo!', color: 'gold' },
    'all-planned': { emoji: '😎', text: 'Nằm trong kế hoạch… chắc vậy!', color: 'blue' },
    bravo: { emoji: '👏', text: 'Hay quá ta!', color: 'gold' },
    thinking: { emoji: '🧐', text: 'Tính kỹ chưa?', color: 'blue' },
    luck: { emoji: '🍀', text: 'Hên dữ vậy!', color: 'mint' },
    wait: { emoji: '🐌', text: 'Từ từ, đang tính!', color: 'mint' }
};

const tienStickers = {
    'card-block': { emoji: '✋', text: 'Xin phép chặn nhẹ!', color: 'rose' },
    'card-last': { emoji: '🃏', text: 'Còn một lá thôi nha!', color: 'gold' }
};

const gameStickers = {
    caro: {
        'caro-block': { emoji: '🧱', text: 'Chặn nhẹ một ô!', color: 'rose' },
        'caro-four': { emoji: '👀', text: 'Đếm lại coi, mấy quân rồi?', color: 'blue' }
    },
    'ca-ngua': {
        'horse-kick': { emoji: '🐴', text: 'Mời ngựa về chuồng!', color: 'rose' },
        'horse-six': { emoji: '🎲', text: 'Sáu ơi, về đội tui!', color: 'blue' }
    },
    'ty-phu': {
        rich: { emoji: '🤑', text: 'Giàu chưa kìa!', color: 'mint' },
        rent: { emoji: '🧾', text: 'Tiền thuê đâu?', color: 'sand' },
        ouch: { emoji: '😹', text: 'Đau ví quá!', color: 'rose' },
        jail: { emoji: '👋', text: 'Chào hàng xóm trong trại!', color: 'blue' }
    },
    'co-vua': {
        'chess-check': { emoji: '👑', text: 'Nhà vua có khách!', color: 'gold' },
        'chess-queen': { emoji: '💅', text: 'Hậu ra sân rồi nha!', color: 'rose' }
    },
    'co-tuong': {
        'xiangqi-cannon': { emoji: '💥', text: 'Pháo tìm được ngòi rồi!', color: 'rose' },
        'xiangqi-check': { emoji: '🫣', text: 'Tướng ơi, núp đâu đó?', color: 'blue' }
    },
    'tien-len-nam': tienStickers,
    'tien-len-bac': tienStickers,
    tan: {
        'tan-trump': { emoji: '👑', text: 'Chủ tới rồi đây!', color: 'gold' },
        'tan-pickup': { emoji: '📦', text: 'Gói mang về nhé!', color: 'rose' }
    },
    phom: {
        'phom-mom': { emoji: '😬', text: 'Móm tới nơi rồi!', color: 'blue' },
        'phom-eat': { emoji: '🍽️', text: 'Cảm ơn đã mời ăn!', color: 'gold' }
    }
};

export function setupStickers(onSend, identifySeat) {
    const picker = document.querySelector('#game-stickers');
    const choices = picker.querySelector('.sticker-choices');
    const message = picker.querySelector('.sticker-message');
    const stack = document.querySelector('#sticker-stack');

    let gameKey;
    let stickers = {};
    let buttons = [];
    let canSend;
    choices.addEventListener('click', event => {
        const button = event.target.closest('[data-sticker]');
        if (button && !button.disabled) onSend(button.dataset.sticker);
    });

    return {
        sync(key, enabled) {
            if (key !== gameKey) {
                gameKey = key;
                stickers = { ...gameStickers[key === 'ty-phu-roguelite' ? 'ty-phu' : key], ...commonStickers };
                choices.innerHTML = Object.entries(stickers).map(([id, { emoji, text, color }]) =>
                    '<button type="button" class="sticker-choice sticker-' + color + '" data-sticker="' + id + '">' +
                    '<span class="sticker-emoji" aria-hidden="true">' + emoji + '</span><span>' + text + '</span></button>'
                ).join('');
                buttons = [...choices.querySelectorAll('button')];
                canSend = undefined;
            }
            if (enabled !== canSend) {
                canSend = enabled;
                buttons.forEach(button => { button.disabled = !enabled; });
                message.textContent = enabled ? '' : 'Hãy kết nối với ít nhất một người chơi khác để gửi sticker.';
            }
        },
        report(text) {
            message.textContent = text;
        },
        reset() {
            picker.open = false;
            message.textContent = '';
            canSend = undefined;
            stack.replaceChildren();
        },
        show({ seat, stickerId }) {
            if (!Object.hasOwn(stickers, stickerId) || !Number.isInteger(seat) || seat < 0 || seat > 5) return;
            const { emoji, text, color } = stickers[stickerId];
            const { label, team, mark } = identifySeat(seat);
            const badge = gameKey === 'ty-phu' ? cityIcon(cityPlayerPieces[seat]) : mark;
            const toast = document.createElement('div');
            toast.className = 'sticker-toast sticker-' + color;
            toast.innerHTML = '<span class="sticker-emoji" aria-hidden="true">' + emoji + '</span>' +
                '<div><p class="sticker-sender"><span class="sticker-seat team-' + team + '" aria-hidden="true">' + badge +
                '</span>' + label + '</p><p class="sticker-caption">' + text + '</p></div>';
            if (stack.children.length >= 4) stack.firstElementChild.remove();
            stack.append(toast);
            window.setTimeout(() => toast.remove(), 3200);
        }
    };
}
