import { colors, isLegalTarget, onEight, pockets, radius, table } from './pool-game.js';

export const width = 1100;
export const height = 650;

function roundedPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function rounded(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
    roundedPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
}

function circle(ctx, x, y, size, color) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
}

function gradient(ctx, x1, y1, x2, y2, stops) {
    const fill = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [offset, color] of stops) fill.addColorStop(offset, color);
    return fill;
}

function segment(ctx, x1, y1, x2, y2, color, lineWidth = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
}

function woodGrain(ctx) {
    ctx.save();
    roundedPath(ctx, 53, 52, 994, 546, 34);
    ctx.clip();
    for (let y = 54; y < 598; y += 3.5) {
        ctx.beginPath();
        ctx.moveTo(52, y);
        for (let x = 56; x <= 1050; x += 18) {
            ctx.lineTo(x, y + 1.5 * Math.sin(x * .027 + y) + .6 * Math.sin(x * .085 + y * .4));
        }
        ctx.strokeStyle = y % 3 ? '#ebad7f20' : '#22120d66';
        ctx.lineWidth = .65;
        ctx.stroke();
    }
    ctx.restore();
}

function feltGrain(ctx) {
    let seed = 137;
    const sample = () => {
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        return (seed >>> 0) / 4294967296;
    };
    for (let i = 0; i < 31000; i++) {
        const x = 84 + sample() * 932;
        const y = 84 + sample() * 482;
        ctx.fillStyle = sample() > .5 ? '#d4f6d11b' : '#092d321c';
        ctx.fillRect(x, y, 1.3, .75);
    }
}

function cushion(ctx, x, y, angle, length) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(length + 12, -16);
    ctx.lineTo(length, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = gradient(ctx, 0, -16, 0, 0, [[0, '#12473e'], [.54, '#297461'], [.85, '#3c9b7e'], [1, '#1b5a4a']]);
    ctx.fill();
    segment(ctx, 1, 1, length - 1, 1, '#0a392e8a', 2);
    ctx.restore();
}

function diamond(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    rounded(ctx, -3.7, -3.7, 7.4, 7.4, 1.3, '#dfc498', '#321d17');
    ctx.restore();
}

function pocketArt(ctx, pocket, index) {
    const isSide = index === 1 || index === 4;
    const collar = gradient(ctx, pocket.x, pocket.y - 31, pocket.x, pocket.y + 31,
        [[0, '#dbc095'], [.23, '#8f704c'], [.48, '#c5a679'], [1, '#4c382a']]);
    circle(ctx, pocket.x, pocket.y, isSide ? 29 : 31, '#251911');
    circle(ctx, pocket.x, pocket.y, isSide ? 27 : 29, collar);
    const mouth = ctx.createRadialGradient(pocket.x - 5, pocket.y - 6, 2, pocket.x, pocket.y, 25);
    mouth.addColorStop(0, '#03090b');
    mouth.addColorStop(.7, '#081416');
    mouth.addColorStop(1, '#2a3632');
    circle(ctx, pocket.x, pocket.y, pocket.size - 1, mouth);
}

export function makeTableArt() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.save();
    ctx.shadowBlur = 25;
    ctx.shadowColor = '#02090bea';
    ctx.shadowOffsetY = 16;
    rounded(ctx, 46, 45, 1008, 560, 39, '#211812');
    ctx.restore();

    rounded(ctx, 47, 46, 1006, 558, 39,
        gradient(ctx, 40, 46, 50, 600, [[0, '#a98660'], [.19, '#503529'], [.54, '#a27853'], [1, '#39271f']]), '#231a15', 2);
    rounded(ctx, 53, 52, 994, 546, 34,
        gradient(ctx, 50, 58, 60, 596, [[0, '#805236'], [.13, '#4d2d20'], [.49, '#68422f'], [.87, '#42271e'], [1, '#79523a']]), '#d9ad734c', 2);
    woodGrain(ctx);
    rounded(ctx, 80, 79, 940, 492, 24, '#142f29', '#1d1e15', 2);
    const felt = ctx.createRadialGradient(480, 225, 45, 550, 325, 520);
    felt.addColorStop(0, '#338b76');
    felt.addColorStop(.62, '#267663');
    felt.addColorStop(1, '#1a584e');
    rounded(ctx, 84, 84, 932, 482, 18, felt);
    feltGrain(ctx);

    for (const start of [131, 580]) {
        cushion(ctx, start, 100, 0, 389);
        cushion(ctx, start + 389, 550, Math.PI, 389);
    }
    cushion(ctx, 100, 519, -Math.PI / 2, 388);
    cushion(ctx, 1000, 131, Math.PI / 2, 388);
    [212.5, 325, 437.5, 662.5, 775, 887.5].forEach(x => { diamond(ctx, x, 68); diamond(ctx, x, 582); });
    [212.5, 325, 437.5].forEach(y => { diamond(ctx, 68, y); diamond(ctx, 1032, y); });
    pockets.forEach((pocket, index) => pocketArt(ctx, pocket, index));
    circle(ctx, 310, 325, 2.3, '#def2d35e');
    circle(ctx, 730, 325, 2.3, '#def2d35e');
    return canvas;
}

const neutralRotation = { x: 0, y: 0, z: 0, w: 1 };
const stripeSize = radius * 4;
let stripeCanvas;
let stripeContext;
let stripeImage;
let stripeSurface;

export function rollBall(rotation, dx, dy) {
    const distance = Math.hypot(dx, dy);
    const halfAngle = distance / (2 * radius);
    const sin = Math.sin(halfAngle) / distance;
    const ax = -dy * sin;
    const ay = dx * sin;
    const aw = Math.cos(halfAngle);
    const { x, y, z, w } = rotation ?? neutralRotation;
    return {
        x: aw * x + ax * w + ay * z,
        y: aw * y + ay * w - ax * z,
        z: aw * z + ax * y - ay * x,
        w: aw * w - ax * x - ay * y
    };
}

function drawStripeCaps(ctx, x, y, normalX, normalY, normalZ) {
    if (!stripeCanvas) {
        stripeCanvas = document.createElement('canvas');
        stripeCanvas.width = stripeCanvas.height = stripeSize;
        stripeContext = stripeCanvas.getContext('2d');
        stripeImage = stripeContext.createImageData(stripeSize, stripeSize);
        stripeSurface = [];
        for (let row = 0; row < stripeSize; row++) {
            const sy = (row + .5) * 2 / stripeSize - 1;
            for (let column = 0; column < stripeSize; column++) {
                const sx = (column + .5) * 2 / stripeSize - 1;
                const depth = 1 - sx * sx - sy * sy;
                if (depth <= 0) continue;
                const pixel = (row * stripeSize + column) * 4;
                stripeImage.data.set([240, 233, 213], pixel);
                stripeSurface.push({ sx, sy, sz: Math.sqrt(depth), alpha: pixel + 3 });
            }
        }
    }
    for (const { sx, sy, sz, alpha } of stripeSurface) {
        const latitude = Math.abs(sx * normalX + sy * normalY + sz * normalZ);
        stripeImage.data[alpha] = (latitude - .5) * stripeSize * 255 + 128;
    }
    stripeContext.putImageData(stripeImage, 0, 0);
    ctx.drawImage(stripeCanvas, x - radius, y - radius, radius * 2, radius * 2);
}

export function drawBall(ctx, ball, opacity = 1, rotation = neutralRotation) {
    const { x, y, number } = ball;
    const { x: qx, y: qy, z: qz, w: qw } = rotation;
    // Project the ball's rotated axes onto the overhead view.
    const rightX = 1 - 2 * (qy * qy + qz * qz);
    const rightY = 2 * (qx * qy + qz * qw);
    const downX = 2 * (qx * qy - qz * qw);
    const downY = 1 - 2 * (qx * qx + qz * qz);
    const downZ = 2 * (qy * qz + qx * qw);
    const faceX = 2 * (qx * qz + qy * qw);
    const faceY = 2 * (qy * qz - qx * qw);
    const faceZ = 1 - 2 * (qx * qx + qy * qy);
    const visibleFace = Math.sign(faceZ);
    ctx.save();
    ctx.globalAlpha = opacity;
    const shadow = ctx.createRadialGradient(x + 2, y + 3, 3, x + 2, y + 3, radius + 5);
    shadow.addColorStop(0, '#021310da');
    shadow.addColorStop(1, '#02131000');
    circle(ctx, x + 2, y + 3, radius + 5, shadow);
    circle(ctx, x, y, radius, colors[number]);
    ctx.save();
    ctx.clip();
    if (number > 8) drawStripeCaps(ctx, x, y, downX, downY, downZ);
    if (Math.abs(faceZ) > .05) {
        const surface = number ? Math.sqrt(radius ** 2 - 5.1 ** 2) : radius - .2;
        ctx.save();
        ctx.globalAlpha *= Math.min(1, (Math.abs(faceZ) - .05) / .3);
        ctx.transform(rightX * visibleFace, rightY * visibleFace, downX, downY,
            x + faceX * surface * visibleFace, y + faceY * surface * visibleFace);
        if (number) {
            circle(ctx, 0, 0, 5.1, '#f8f0dc');
            ctx.fillStyle = '#15201e';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '800 6.9px system-ui';
            ctx.fillText(number, 0, 0);
        } else {
            circle(ctx, 0, 0, 1.55, '#9a4f47');
        }
        ctx.restore();
    }
    const shade = ctx.createRadialGradient(x - 3, y - 4, 2, x - .8, y - 1, radius + 1);
    shade.addColorStop(0, '#ffffff00');
    shade.addColorStop(.6, '#00000000');
    shade.addColorStop(1, '#00141383');
    circle(ctx, x, y, radius, shade);
    const highlight = ctx.createRadialGradient(x - 3.6, y - 4.4, .3, x - 3.6, y - 4.4, 5.9);
    highlight.addColorStop(0, '#ffffffd9');
    highlight.addColorStop(1, '#ffffff00');
    circle(ctx, x - 3.6, y - 4.4, 5.9, highlight);
    ctx.restore();
    ctx.restore();
}

function aimContact(balls, cue, dx, dy) {
    const tx = dx > 0 ? table.right - radius : table.left + radius;
    const ty = dy > 0 ? table.bottom - radius : table.top + radius;
    let length = Math.min(dx === 0 ? Infinity : (tx - cue.x) / dx, dy === 0 ? Infinity : (ty - cue.y) / dy);
    let target;
    for (const ball of balls) {
        if (!ball.number || ball.pocket !== null) continue;
        const x = ball.x - cue.x;
        const y = ball.y - cue.y;
        const forward = x * dx + y * dy;
        const perpendicular = x * dy - y * dx;
        if (forward <= 0 || Math.abs(perpendicular) >= 2 * radius) continue;
        const hit = Math.max(0, forward - Math.sqrt(4 * radius ** 2 - perpendicular ** 2));
        if (hit < length) {
            length = hit;
            target = ball;
        }
    }
    return { x: cue.x + length * dx, y: cue.y + length * dy, target };
}

export function drawAim(ctx, game, angle) {
    const cue = game.balls[0];
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const hit = aimContact(game.balls, cue, dx, dy);
    const aimingAtEight = onEight(game);
    const legal = hit.target && isLegalTarget(game, hit.target.number, aimingAtEight);
    const line = hit.target ? (legal ? '#ffe394' : '#ffab9c') : '#f5fae5bf';

    if ((!game.practice && game.variant === 'nine') || aimingAtEight || game.groups[game.turn]) {
        for (const ball of game.balls) {
            if (ball.pocket !== null || ball === hit.target || !isLegalTarget(game, ball.number, aimingAtEight)) continue;
            circle(ctx, ball.x, ball.y, radius + 2.5, '#17302d');
            ctx.strokeStyle = '#ffdf8d';
            ctx.lineWidth = aimingAtEight ? 3 : 1.5;
            ctx.stroke();
        }
    }

    ctx.save();
    ctx.setLineDash([7, 6]);
    segment(ctx, cue.x, cue.y, hit.x, hit.y, line, 1.8);
    ctx.setLineDash([]);
    circle(ctx, hit.x, hit.y, radius, '#fefff31c');
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.35;
    ctx.stroke();
    if (hit.target) {
        const lead = 56 / (radius * 2);
        const { x, y } = hit.target;
        segment(ctx, x, y, x + (x - hit.x) * lead, y + (y - hit.y) * lead, line, 2);
    }
    ctx.restore();
    return hit.target && { ball: hit.target, legal };
}

export function drawAimTarget(ctx, { ball: { x, y, number }, legal }) {
    const color = legal ? '#ffe394' : '#ffab9c';
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#182321';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.setLineDash(legal ? [] : [4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelY = y - radius - 16;
    const label = legal ? String(number) : '× ' + number;
    const labelWidth = legal ? 25 : 35;
    rounded(ctx, x - labelWidth / 2, labelY - 10, labelWidth, 20, 7, color, '#182321', 2);
    ctx.fillStyle = '#182321';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 14px system-ui';
    ctx.fillText(label, x, labelY);
    ctx.restore();
}

export function drawCue(ctx, cue, angle, power) {
    ctx.save();
    ctx.translate(cue.x, cue.y);
    ctx.rotate(angle);
    ctx.translate(-radius - 5 - power * .16, 0);
    ctx.beginPath();
    ctx.moveTo(0, -2.4);
    ctx.lineTo(-256, -7);
    ctx.quadraticCurveTo(-262, -7, -262, -2);
    ctx.lineTo(-262, 2);
    ctx.quadraticCurveTo(-262, 7, -256, 7);
    ctx.lineTo(0, 2.4);
    ctx.closePath();
    ctx.save();
    ctx.shadowColor = '#030b0acc';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#36271b';
    ctx.fill();
    ctx.restore();
    ctx.clip();
    ctx.fillStyle = gradient(ctx, -262, 0, 0, 0, [[0, '#242b2c'], [.025, '#754729'], [.29, '#7d472b'], [.3, '#252725'],
        [.38, '#3a302d'], [.53, '#241f21'], [.54, '#8d5234'], [.61, '#bd834f'], [.615, '#e0aa67'], [.88, '#f4d69d'],
        [.94, '#fbdfae'], [.945, '#ede7cd'], [.98, '#d1d7c5'], [.984, '#649090'], [1, '#80b9b8']]);
    ctx.fillRect(-262, -7, 262, 14);
    ctx.fillStyle = gradient(ctx, 0, -7, 0, 7, [[0, '#000b'], [.3, '#ffffff38'], [.48, '#ffffff0c'], [1, '#0009']]);
    ctx.fillRect(-262, -7, 262, 14);
    for (const x of [-248, -181, -121, -102]) segment(ctx, x, -7, x, 7, '#d7aa73cc', 1.5);
    ctx.restore();
}
