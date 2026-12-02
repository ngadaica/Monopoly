const chess = {
    columns: 8, rows: 8, width: 9.12, depth: 9.12, sides: ['Trắng', 'Đen'],
    names: { k: 'Vua', q: 'Hậu', r: 'Xe', b: 'Tượng', n: 'Mã', p: 'Tốt' },
    symbols: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};
const xiangqi = {
    columns: 9, rows: 10, width: 9.2, depth: 10.2, sides: ['Đỏ', 'Đen'],
    names: { k: 'Tướng', a: 'Sĩ', e: 'Tượng', h: 'Mã', r: 'Xe', c: 'Pháo', p: 'Tốt' },
    symbols: [
        { k: '帥', a: '仕', e: '相', h: '傌', r: '俥', c: '炮', p: '兵' },
        { k: '將', a: '士', e: '象', h: '馬', r: '車', c: '砲', p: '卒' }
    ]
};
export const duelLayout = variant => variant === 'co-vua' ? chess : xiangqi;
export const duelSymbol = (variant, { kind, side }) => variant === 'co-vua' ? chess.symbols[kind] : xiangqi.symbols[side][kind];
export const xiangqiMotion = { travel: 460, capture: 260 };

export function duelPoint(variant, index) {
    const { columns, rows } = duelLayout(variant);
    return [index % columns - (columns - 1) / 2, Math.floor(index / columns) - (rows - 1) / 2];
}

const boardImages = new Map();

export function duelBoardImage(variant) {
    if (boardImages.has(variant)) return boardImages.get(variant);
    const { width, depth } = duelLayout(variant);
    const canvas = document.createElement('canvas');
    const scale = 150;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(depth * scale);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    if (variant === 'co-vua') paintChess(ctx);
    else paintXiangqi(ctx, width, depth);
    boardImages.set(variant, canvas);
    return canvas;
}

function grain(ctx, width, height, tint, count) {
    const top = -height / 2, left = -width / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, width, height);
    ctx.clip();
    ctx.strokeStyle = tint;
    for (let line = 0; line < count; line++) {
        const y = top + line / count * height;
        const amp = .018 + .017 * Math.sin(line * 1.2);
        ctx.lineWidth = .002 + (line % 4) * .0013;
        ctx.beginPath();
        ctx.moveTo(left, y);
        for (let x = 0; x <= width + .3; x += .3) {
            ctx.lineTo(left + x, y + Math.sin(x * .95 + line * .23) * amp + Math.sin(x * 2.5) * .012);
        }
        ctx.stroke();
    }
    ctx.restore();
}

function paintChess(ctx) {
    ctx.fillStyle = '#342a25';
    ctx.fillRect(-5, -5, 10, 10);
    const colors = ['#e8d6af', '#537368'];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        ctx.fillStyle = colors[(x + y) % 2];
        ctx.fillRect(x - 4, y - 4, 1, 1);
        ctx.save();
        ctx.translate(x - 3.5, y - 3.5);
        grain(ctx, 1, 1, (x + y) % 2 ? '#11392d26' : '#9d644922', 22);
        ctx.restore();
    }
    ctx.strokeStyle = '#b58b56';
    ctx.lineWidth = .027;
    ctx.strokeRect(-4.035, -4.035, 8.07, 8.07);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 .20px "Segoe UI", sans-serif';
    ctx.fillStyle = '#e1c19a';
    for (let i = 0; i < 8; i++) {
        ctx.fillText('a b c d e f g h'.split(' ')[i], i - 3.5, 4.27);
        ctx.fillText(8 - i, -4.28, i - 3.5);
        ctx.save();
        ctx.rotate(Math.PI);
        ctx.fillText('h g f e d c b a'.split(' ')[i], i - 3.5, 4.27);
        ctx.fillText(i + 1, -4.28, i - 3.5);
        ctx.restore();
    }
}

function paintXiangqi(ctx, width, depth) {
    const lacquer = ctx.createLinearGradient(-width / 2, -depth / 2, width / 2, depth / 2);
    lacquer.addColorStop(0, '#122b2a');
    lacquer.addColorStop(.48, '#2b5249');
    lacquer.addColorStop(1, '#132e2b');
    ctx.fillStyle = lacquer;
    ctx.fillRect(-width / 2, -depth / 2, width, depth);
    grain(ctx, width, depth, '#071c1a30', 180);

    ctx.fillStyle = '#102e2b';
    ctx.fillRect(-4, -.5, 8, 1);
    ctx.strokeStyle = '#6c93836b';
    ctx.lineWidth = .015;
    for (const offset of [-.34, -.24, .24, .34]) {
        ctx.beginPath();
        ctx.moveTo(-3.83, offset);
        for (let x = -3.83; x < 3.84; x += .06) ctx.lineTo(x, offset + Math.sin(x * 3.5) * .043);
        ctx.stroke();
    }
    ctx.fillStyle = '#a9cbb6';
    ctx.save();
    ctx.translate(0, .02);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-.075, -.075, .15, .15);
    ctx.restore();

    ctx.strokeStyle = '#86a897';
    ctx.lineWidth = .018;
    ctx.strokeRect(-4.45, -4.96, 8.9, 9.92);
    ctx.strokeRect(-4.23, -4.77, 8.46, 9.54);
    for (const x of [-4.36, 4.36]) for (const y of [-4.86, 4.86]) {
        ctx.fillStyle = '#a7c9b5';
        ctx.fillRect(x - .045, y - .045, .09, .09);
    }
    ctx.strokeStyle = '#9ab8a7';
    ctx.lineWidth = .021;
    ctx.beginPath();
    for (let y = -4.5; y <= 4.5; y++) { ctx.moveTo(-4, y); ctx.lineTo(4, y); }
    for (let x = -4; x <= 4; x++) {
        ctx.moveTo(x, -4.5);
        if (Math.abs(x) === 4) { ctx.lineTo(x, 4.5); continue; }
        ctx.lineTo(x, -.5);
        ctx.moveTo(x, .5); ctx.lineTo(x, 4.5);
    }
    for (const end of [-4.5, 2.5]) {
        ctx.moveTo(-1, end); ctx.lineTo(1, end + 2);
        ctx.moveTo(1, end); ctx.lineTo(-1, end + 2);
    }
    ctx.stroke();

    for (const y of [-2.5, -1.5, 1.5, 2.5]) {
        const columns = Math.abs(y) === 2.5 ? [-3, 3] : [-4, -2, 0, 2, 4];
        for (const x of columns) for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
            if (Math.abs(x + dx * .17) >= 4.13) continue;
            ctx.beginPath();
            ctx.moveTo(x + dx * .16, y + dz * .082);
            ctx.lineTo(x + dx * .082, y + dz * .082);
            ctx.lineTo(x + dx * .082, y + dz * .16);
            ctx.stroke();
        }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d4e2d2';
    ctx.font = '600 .27px Georgia, serif';
    ctx.fillText('SỞ  HÀ', -2.05, .02);
    ctx.fillText('HÁN  GIỚI', 2.05, .02);
    ctx.font = '600 .145px "Segoe UI", sans-serif';
    for (let x = -4; x <= 4; x++) {
        ctx.fillText(5 - x, x, 4.92);
        ctx.save();
        ctx.rotate(Math.PI);
        ctx.fillText(5 - x, x, 4.92);
        ctx.restore();
    }
}
