export const radius = 10.5;
export const table = { left: 100, right: 1000, top: 100, bottom: 550 };
export const pockets = [
    { x: 96, y: 96, size: 25 }, { x: 550, y: 93, size: 24 }, { x: 1004, y: 96, size: 25 },
    { x: 96, y: 554, size: 25 }, { x: 550, y: 557, size: 24 }, { x: 1004, y: 554, size: 25 }
];
export const colors = ['#eee7d4', '#edb522', '#2d74cc', '#d3443b', '#844fb7', '#e67f26', '#269267', '#964737', '#25272b',
    '#edb522', '#2d74cc', '#d3443b', '#844fb7', '#e67f26', '#269267', '#964737'];
export const groupOf = number => number > 8 ? 'striped' : number >= 1 && number < 8 ? 'solid' : null;
export const groupName = { solid: 'Bi trơn', striped: 'Bi sọc' };
export const stepTime = 1 / 240;

const rails = [
    ...[table.top, table.bottom].flatMap(y => [[131, 520], [580, 969]].map(([start, end]) => ({ axis: 'y', y, start, end }))),
    ...[table.left, table.right].map(x => ({ axis: 'x', x, start: 131, end: 519 }))
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tableCenter = { x: 550, y: 325 };
const cueStart = { x: 310, y: 325 };

export function newPool(variant = 'eight', practice = false) {
    const nineBall = variant === 'nine';
    const rack = nineBall ? [1, 2, 3, 4, 9, 5, 6, 7, 8] : [1, 10, 2, 3, 8, 11, 12, 4, 13, 5, 6, 14, 7, 15, 9];
    const rows = nineBall ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 5];
    const balls = [{ number: 0, ...cueStart, vx: 0, vy: 0, pocket: null }];
    const spacing = radius * 2 + 0.35;
    for (const [row, count] of rows.entries()) {
        for (let column = 0; column < count; column++) {
            balls.push({ number: rack.shift(), x: 730 + row * spacing * Math.sqrt(3) / 2,
                y: 325 + (column - (count - 1) / 2) * spacing, vx: 0, vy: 0, pocket: null });
        }
    }
    return { balls, variant, practice, turn: 0, groups: [null, null], phase: 'aim', breaking: !practice, winner: null, shot: null,
        message: practice ? 'Đưa tất cả bi mục tiêu vào lỗ theo thứ tự tùy ý.' : 'Ngắm vào cụm bi để đánh khai cuộc.' };
}

export function remaining(game, seat) {
    const group = game.groups[seat];
    return group ? game.balls.filter(ball => groupOf(ball.number) === group && ball.pocket === null) : [];
}

export function onEight(game) {
    return game.variant !== 'nine' && !game.practice && Boolean(game.groups[game.turn] && remaining(game, game.turn).length === 0);
}

export function lowestBall(game) {
    let lowest = Infinity;
    for (const ball of game.balls) {
        if (ball.number && ball.pocket === null) lowest = Math.min(lowest, ball.number);
    }
    return lowest;
}

export function isLegalTarget(game, number, aimingAtEight = onEight(game)) {
    if (!number) return false;
    if (game.practice) return true;
    if (game.variant === 'nine') return number === lowestBall(game);
    if (game.breaking) return true;
    if (aimingAtEight) return number === 8;
    const group = groupOf(number);
    return Boolean(group && (!game.groups[game.turn] || group === game.groups[game.turn]));
}

export function placement(game, x, y) {
    const point = { x: clamp(x, table.left + radius, table.right - radius), y: clamp(y, table.top + radius, table.bottom - radius) };
    return { ...point, valid: !game.balls.some(ball => ball.number && ball.pocket === null && distance(ball, point) < 2 * radius + 0.5)
        && !pockets.some(pocket => distance(pocket, point) < pocket.size + radius) };
}

export function placeCue(game, point) {
    if (game.phase !== 'place') return false;
    const { x, y, valid } = placement(game, point.x, point.y);
    if (!valid) return false;
    Object.assign(game.balls[0], { x, y, pocket: null });
    game.phase = 'aim';
    return true;
}

export function shoot(game, angle, power, calledPocket) {
    const aimingAtEight = onEight(game);
    if (game.phase !== 'aim' || !Number.isFinite(angle) || !Number.isFinite(power) ||
        (aimingAtEight && !pockets[calledPocket])) return false;
    const speed = 125 + 14.75 * clamp(power, 5, 100);
    const cue = game.balls[0];
    cue.vx = Math.cos(angle) * speed;
    cue.vy = Math.sin(angle) * speed;
    game.shot = { first: null, potted: [], cushions: new Set(), aimingAtEight, calledPocket,
        lowest: game.variant === 'nine' ? lowestBall(game) : null };
    game.phase = 'rolling';
    return true;
}

function bounceAtRail(ball, rail) {
    const { axis, start, end } = rail;
    const horizontal = axis === 'y';
    const tangent = horizontal ? ball.x : ball.y;
    const closest = clamp(tangent, start, end);
    const dx = ball.x - (horizontal ? closest : rail.x);
    const dy = ball.y - (horizontal ? rail.y : closest);
    const squared = dx * dx + dy * dy;
    if (squared >= radius * radius) return false;
    const length = Math.sqrt(squared);

    const inward = Math.sign(tableCenter[axis] - rail[axis]);
    const onFace = tangent === closest || length === 0;
    const nx = onFace ? (horizontal ? 0 : inward) : dx / length;
    const ny = onFace ? (horizontal ? inward : 0) : dy / length;
    const overlap = onFace ? radius - inward * (ball[axis] - rail[axis]) : radius - length;
    ball.x += nx * overlap;
    ball.y += ny * overlap;
    const approach = ball.vx * nx + ball.vy * ny;
    if (approach >= 0) return false;
    ball.vx -= 1.82 * approach * nx;
    ball.vy -= 1.82 * approach * ny;
    return true;
}

function collide(first, second) {
    const dx = second.x - first.x;
    const dy = second.y - first.y;
    const squared = dx * dx + dy * dy;
    if (squared >= 4 * radius * radius || squared === 0) return false;
    const length = Math.sqrt(squared);
    const nx = dx / length;
    const ny = dy / length;
    const overlap = (radius * 2 - length) / 2;
    first.x -= nx * overlap;
    first.y -= ny * overlap;
    second.x += nx * overlap;
    second.y += ny * overlap;
    const approach = (first.vx - second.vx) * nx + (first.vy - second.vy) * ny;
    if (approach <= 0) return false;
    const impulse = approach * 0.98;
    first.vx -= impulse * nx;
    first.vy -= impulse * ny;
    second.vx += impulse * nx;
    second.vy += impulse * ny;
    return true;
}

function moveBall(ball, shot) {
    ball.x += ball.vx * stepTime;
    ball.y += ball.vy * stepTime;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 0) {
        const ratio = Math.max(0, 1 - (94 / speed + 0.46) * stepTime);
        ball.vx *= ratio;
        ball.vy *= ratio;
    }

    // All six mouths are close to the top or bottom of the table.
    if (ball.y >= 121 && ball.y <= 529 && ball.x >= 70 && ball.x <= 1030) return;
    let pocket = pockets.findIndex(hole => distance(hole, ball) < hole.size);
    if (pocket < 0 && (ball.x < 70 || ball.x > 1030 || ball.y < 70 || ball.y > 580)) {
        pocket = pockets.reduce((closest, hole, index) => distance(hole, ball) < distance(pockets[closest], ball) ? index : closest, 0);
    }
    if (pocket >= 0) {
        ball.pocket = pocket;
        ball.vx = ball.vy = 0;
        shot.potted.push(ball);
    }
}

export function stepPool(game) {
    if (game.phase !== 'rolling') return;
    const { balls, shot } = game;
    for (const ball of balls) {
        if (ball.pocket === null) moveBall(ball, shot);
    }
    for (let i = 0; i < balls.length; i++) {
        const first = balls[i];
        if (first.pocket !== null) continue;
        for (let j = i + 1; j < balls.length; j++) {
            const second = balls[j];
            if (second.pocket === null && collide(first, second) && i === 0 && shot.first === null) shot.first = second.number;
        }
        for (const rail of rails) {
            if (bounceAtRail(first, rail) && shot.first !== null) shot.cushions.add(first.number);
        }
    }
    if (balls.every(ball => ball.vx === 0 && ball.vy === 0)) finishShot(game);
}

function spotBall(game, ballToSpot) {
    for (let offset = 0; offset <= 730 - table.left; offset += 5) {
        for (const x of [730 + offset, 730 - offset]) {
            if (x < table.left + radius || x > table.right - radius) continue;
            const point = { x, y: 325 };
            if (!game.balls.some(ball => ball.pocket === null && distance(ball, point) < radius * 2 + 0.5)) {
                Object.assign(ballToSpot, point, { pocket: null });
                return;
            }
        }
    }
}

function finishShot(game) {
    const { shot, turn, breaking } = game;
    const ownGroup = game.groups[turn];
    const objects = shot.potted.filter(ball => ball.number !== 0);
    const scratch = shot.potted.some(ball => ball.number === 0);
    game.shot = null;
    if (game.practice) {
        const cleared = game.balls.every(ball => !ball.number || ball.pocket !== null);
        game.phase = cleared ? 'over' : scratch ? 'place' : 'aim';
        game.message = cleared ? 'Bạn đã dọn hết bi trên bàn.' : scratch ? 'Bi trắng rơi vào lỗ. Đặt lại bi trắng để đánh tiếp.'
            : objects.length ? `Đã đưa ${objects.length} bi vào lỗ. Đánh tiếp!` : 'Tiếp tục ngắm và đánh bi.';
        return;
    }

    const nineBall = game.variant === 'nine';
    const legalFirst = nineBall ? shot.first === shot.lowest : isLegalTarget(game, shot.first, shot.aimingAtEight);
    let foul = '';
    if (scratch) foul = 'Bi trắng rơi vào lỗ.';
    else if (shot.first === null) foul = 'Bi trắng không chạm bi mục tiêu.';
    else if (nineBall && !legalFirst) foul = 'Bi trắng phải chạm bi có số nhỏ nhất trước.';
    else if (breaking && !objects.length && [...shot.cushions].filter(Boolean).length < 4) foul = 'Khai cuộc cần đưa bi vào lỗ hoặc có ít nhất 4 bi mục tiêu chạm băng.';
    else if (!legalFirst) foul = 'Chạm sai bi mục tiêu trước tiên.';
    else if (!objects.length && !shot.cushions.size) foul = 'Sau va chạm, cần có bi vào lỗ hoặc chạm băng.';

    game.breaking = false;
    if (nineBall) {
        const nine = objects.find(ball => ball.number === 9);
        if (nine && !foul) {
            game.winner = turn;
            game.phase = 'over';
            game.message = 'Bi số 9 vào lỗ hợp lệ.';
            return;
        }
        if (nine) spotBall(game, nine);
        if (foul || !objects.length) game.turn = 1 - turn;
        game.phase = foul ? 'place' : 'aim';
        game.message = foul ? `${foul}${nine ? ' Đã đặt lại bi số 9.' : ''} Đối thủ được đặt bi trắng.`
            : objects.length ? 'Có bi vào lỗ. Đánh tiếp.' : 'Chuyển lượt.';
        return;
    }

    const eight = objects.find(ball => ball.number === 8);
    if (eight && !breaking) {
        const win = !foul && shot.aimingAtEight && eight.pocket === shot.calledPocket;
        game.winner = win ? turn : 1 - turn;
        game.phase = 'over';
        game.message = win ? 'Bi số 8 vào đúng lỗ đã chọn.' : `${foul ? `${foul} ` : ''}Bi số 8 vào lỗ không hợp lệ.`;
        return;
    }

    if (eight) spotBall(game, eight);
    const sunkGroup = objects.map(ball => groupOf(ball.number)).find(Boolean);
    if (!foul && !breaking && !ownGroup && sunkGroup) {
        game.groups[turn] = sunkGroup;
        game.groups[1 - turn] = sunkGroup === 'solid' ? 'striped' : 'solid';
    }
    const keepTurn = !foul && (breaking ? objects.length > 0 : Boolean(sunkGroup && (!ownGroup || objects.some(ball => groupOf(ball.number) === ownGroup))));
    if (!keepTurn) game.turn = 1 - turn;
    game.phase = foul ? 'place' : 'aim';
    game.message = foul ? `${foul} Đối thủ được đặt bi trắng.`
        : `${eight ? 'Đã đặt lại bi số 8. ' : ''}${keepTurn ? 'Có bi vào lỗ. Đánh tiếp.' : 'Chuyển lượt.'}`;
}

export function poolRoomMove(state, type, data, seat) {
    if (type === 'restart') {
        if (seat !== 0) return '';
        const variant = state ? JSON.parse(state).variant ?? 'eight' : JSON.parse(data).variant ?? 'eight';
        return variant === 'eight' || variant === 'nine' ? JSON.stringify(newPool(variant)) : '';
    }
    const game = JSON.parse(state);
    if (game.turn !== seat) return '';

    if (type === 'pool-place') {
        const { x, y } = JSON.parse(data);
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < table.left || x > table.right ||
            y < table.top || y > table.bottom || !placeCue(game, { x, y })) return '';
        game.message = 'Đã đặt bi trắng. Chọn hướng và lực đánh.';
    } else if (type === 'pool-shot') {
        const { angle, power, pocket } = JSON.parse(data);
        if (!Number.isFinite(angle) || Math.abs(angle) > Math.PI || !Number.isInteger(power) || power < 5 || power > 100 ||
            (pocket !== null && (!Number.isInteger(pocket) || !pockets[pocket])) || !shoot(game, angle, power, pocket)) return '';
        for (let tick = 0; tick < 2400 && game.phase === 'rolling'; tick++) stepPool(game);
        if (game.phase === 'rolling') return '';
    } else return '';
    return JSON.stringify(game);
}
