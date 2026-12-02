import { colors, groupName, lowestBall, newPool, onEight, placeCue, placement, pockets, radius, remaining, shoot, stepPool, stepTime } from './pool-game.js';
import { planPoolShot } from './pool-computer.js';
import { drawAim, drawAimTarget, drawBall, drawCue, height, makeTableArt, rollBall, width } from './pool-table.js';
import { setupPoolOnline } from './pool-online.js';

const canvas = document.querySelector('#pool-table');
const ctx = canvas.getContext('2d');
const power = document.querySelector('#pool-power');
const powerValue = document.querySelector('#pool-power-value');
const pocketSelect = document.querySelector('#pool-pocket');
const pocketLabel = document.querySelector('#pool-pocket-label');
const shootButton = document.querySelector('#pool-shoot');
const restartButton = document.querySelector('#pool-restart');
const variantSelect = document.querySelector('#pool-variant');
const modeSelect = document.querySelector('#pool-mode');
const difficultySelect = document.querySelector('#pool-difficulty');
const difficultyLabel = document.querySelector('#pool-difficulty-label');
const onlinePanel = document.querySelector('#online-panel');
const turn = document.querySelector('#pool-turn');
const status = document.querySelector('#pool-status');
const scoreboard = document.querySelector('.pool-scoreboard');
const players = [...document.querySelectorAll('[data-pool-seat]')];
const guide = document.querySelector('#guide');
const art = makeTableArt();

let game;
let angle;
let aimLocked;
let point;
let frame;
let lastTime;
let accumulator;
let offlineGame;
let settledState;
let localMode = new URLSearchParams(location.search).get('mode') === 'computer' ? 'computer' : 'local';
let onlineSelected = false;
let computerTimer = null;
let computerWorker = null;
let computerShot = null;
const ballRotations = new WeakMap();

const online = setupPoolOnline(switchRoom, receiveRoomUpdate, refresh, () => game.variant);

function inOnlineMode() {
    return onlineSelected || Boolean(online.room) || online.invited;
}

function isComputerTurn() {
    return !inOnlineMode() && localMode === 'computer' && game.turn === 1 && (game.phase === 'aim' || game.phase === 'place');
}

function canPlay() {
    const room = online.room;
    return room ? online.ready() && !room.pending && room.member.seat === game.turn : !inOnlineMode() && !isComputerTurn();
}

function canRestart() {
    const room = online.room;
    return room ? online.ready() && !room.pending && room.member.seat === 0 && game.phase !== 'rolling' : !inOnlineMode();
}

function calledPocket() {
    return pocketSelect.value === '' ? null : Number(pocketSelect.value);
}

function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(art, 0, 0);
    const interactive = canPlay();
    const target = game.phase === 'aim' && interactive ? drawAim(ctx, game, angle) : null;
    const called = pockets[game.shot?.calledPocket ?? computerShot?.pocket ?? (interactive ? calledPocket() : null)];
    if (called && game.phase !== 'over') {
        ctx.beginPath();
        ctx.arc(called.x, called.y, called.size + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff1b2';
        ctx.lineWidth = 3;
        ctx.stroke();
    }
    for (const ball of game.balls) {
        if (ball.pocket === null && (ball.number || game.phase !== 'place')) {
            drawBall(ctx, ball, 1, ballRotations.get(ball));
        }
    }
    if (game.phase === 'aim' && interactive) drawCue(ctx, game.balls[0], angle, Number(power.value));
    if (computerShot) drawCue(ctx, game.balls[0], computerShot.angle, computerShot.power);
    if (target) drawAimTarget(ctx, target);
    if (game.phase === 'place' && interactive) {
        drawBall(ctx, { ...point, number: 0 }, .66);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + 3, 0, Math.PI * 2);
        ctx.strokeStyle = point.valid ? '#d8ffdf' : '#ffb39d';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

function ballBadge(ball) {
    const badge = document.createElement('span');
    badge.className = `pool-ball${ball.number > 8 ? ' is-striped' : ''}`;
    badge.style.setProperty('--ball', colors[ball.number]);
    badge.title = `Bi số ${ball.number}`;
    const number = document.createElement('span');
    number.textContent = ball.number;
    badge.append(number);
    return badge;
}

function updateControls() {
    const allowed = canPlay();
    const aiming = game.phase === 'aim' && allowed;
    const needsPocket = aiming && onEight(game);
    pocketLabel.hidden = pocketSelect.hidden = !needsPocket;
    pocketSelect.disabled = !aiming;
    shootButton.disabled = !aiming || (needsPocket && calledPocket() === null);
    power.disabled = !aiming;
    powerValue.value = `${power.value}%`;
    restartButton.disabled = !canRestart();
    canvas.toggleAttribute('data-interactive', allowed && (game.phase === 'aim' || game.phase === 'place'));
    const onlineMode = inOnlineMode();
    modeSelect.value = onlineMode ? 'online' : localMode;
    variantSelect.value = game.variant ?? 'eight';
    variantSelect.disabled = Boolean(online.room) || online.invited;
    difficultyLabel.hidden = onlineMode || localMode !== 'computer';
    onlinePanel.hidden = !onlineMode;
}

function updateTurn() {
    const active = game.winner ?? game.turn;
    const seat = online.room?.member.seat;
    const offline = !inOnlineMode();
    const computer = offline && localMode === 'computer';
    const practice = offline && game.practice;
    const names = computer ? ['Bạn', 'Máy'] : ['Người chơi 1', 'Người chơi 2'];
    const yourTurn = seat === active || (computer && active === 0);
    if (!offline && !online.ready()) turn.textContent = 'Chơi trực tuyến';
    else if (practice) turn.textContent = game.phase === 'over' ? 'Hoàn thành luyện tập' : 'Luyện tập';
    else if (game.phase === 'over') turn.textContent = yourTurn ? 'Bạn thắng' : `${names[active]} thắng`;
    else turn.textContent = yourTurn ? 'Đến lượt bạn' : `Lượt ${names[active].toLowerCase()}`;

    const hint = canPlay() && game.phase === 'aim' && onEight(game) ? ' Chọn lỗ cho bi số 8.' : '';
    status.textContent = game.phase === 'rolling' ? 'Bi đang lăn…' : game.message + hint;
    if (isComputerTurn()) status.textContent = `${game.message} ${computerShot ? 'Máy đang ngắm…' : 'Máy đang tính cú đánh…'}`;
    if (online.room?.pending) status.textContent = 'Đang gửi thao tác…';
    if (online.room && online.room.players < 2) status.textContent = 'Bàn sẽ mở khi đủ hai người.';
    if (!offline && !online.room) status.textContent = 'Tạo phòng hoặc vào phòng để bắt đầu ván.';

    scoreboard.toggleAttribute('data-practice', practice);
    for (const [seat, player] of players.entries()) {
        player.hidden = practice && seat === 1;
        player.toggleAttribute('data-active', seat === active);
        player.querySelector('strong').textContent = practice ? 'Bạn' : names[seat];
        const groupLabel = player.querySelector('.pool-group');
        const group = game.groups[seat];
        let balls = remaining(game, seat);
        if (practice) {
            balls = seat === 0 ? game.balls.filter(ball => ball.number && ball.pocket === null) : [];
            groupLabel.textContent = `Còn ${balls.length}/${game.balls.length - 1} bi`;
        } else if (game.variant === 'nine') {
            const target = game.shot?.lowest ?? lowestBall(game);
            groupLabel.textContent = seat === active && game.phase !== 'over' && Number.isFinite(target) ? `Chạm bi ${target} trước` : '';
        } else {
            groupLabel.textContent = group ? `${groupName[group]} · Còn ${balls.length}` : 'Chưa chia nhóm';
        }
        balls.sort((a, b) => a.number - b.number);
        player.querySelector('.pool-balls').replaceChildren(...balls.map(ballBadge));
    }
    updateControls();
}

function resetAim() {
    const cue = game.balls[0];
    angle = Math.atan2(325 - cue.y, 730 - cue.x);
    aimLocked = false;
    pocketSelect.value = '';
}

function showState(state) {
    cancelAnimationFrame(frame);
    cancelComputer();
    if (state === settledState) {
        for (const ball of state.balls) {
            const previous = game.balls.find(candidate => candidate.number === ball.number);
            if (previous && Math.hypot(previous.x - ball.x, previous.y - ball.y) < .01) {
                const rotation = ballRotations.get(previous);
                if (rotation) ballRotations.set(ball, rotation);
            }
        }
    }
    settledState = null;
    game = state;
    if (game.phase === 'place') point = placement(game, 310, 325);
    if (game.phase === 'rolling') animateShot();
    resetAim();
    refresh();
}

function restart() {
    if (!canRestart()) return;
    power.value = power.defaultValue;
    if (online.room) online.room.send('restart', {});
    else startLocal(game.variant);
}

function startLocal(variant) {
    power.value = power.defaultValue;
    showState(newPool(variant, localMode === 'practice'));
}

function switchRoom(connected) {
    if (connected && !offlineGame) offlineGame = game;
    if (connected) {
        showState(newPool(online.room.member.poolVariant));
    } else {
        onlineSelected = false;
        showState(offlineGame);
        offlineGame = null;
    }
}

function receiveRoomUpdate(moves, state) {
    if (!state) return;
    const move = moves.length === 1 ? moves[0] : null;
    if (!document.hidden && move?.type === 'pool-shot' && move.seat === game.turn && game.phase === 'aim' &&
        shoot(game, move.data.angle, move.data.power, move.data.pocket)) {
        settledState = state;
        animateShot();
    } else {
        if (move?.type === 'restart') power.value = power.defaultValue;
        showState(state);
    }
}

function animate(now) {
    accumulator += Math.min(.05, (now - lastTime) / 1000);
    lastTime = now;
    while (accumulator >= stepTime && game.phase === 'rolling') {
        for (const ball of game.balls) {
            // Use travel before collision correction so overlapping balls do not appear to spin.
            if (ball.pocket === null && (ball.vx || ball.vy)) {
                ballRotations.set(ball, rollBall(ballRotations.get(ball), ball.vx * stepTime, ball.vy * stepTime));
            }
        }
        stepPool(game);
        accumulator -= stepTime;
    }
    if (game.phase === 'rolling') {
        frame = requestAnimationFrame(animate);
    } else if (settledState) {
        showState(settledState);
        return;
    } else {
        if (game.phase === 'place') point = placement(game, 310, 325);
        resetAim();
        refresh();
        return;
    }
    draw();
}

function animateShot() {
    lastTime = performance.now();
    accumulator = 0;
    frame = requestAnimationFrame(animate);
}

function strike() {
    if (!canPlay() || shootButton.disabled) return;
    const direction = Math.atan2(Math.sin(angle), Math.cos(angle));
    const strength = Number(power.value);
    const pocket = calledPocket();
    if (online.room) {
        online.room.send('pool-shot', { angle: direction, power: strength, pocket });
        return;
    }
    playOfflineShot(direction, strength, pocket);
}

function playOfflineShot(direction, strength, pocket) {
    if (!shoot(game, direction, strength, pocket)) return;
    animateShot();
    updateTurn();
    draw();
}

function cancelComputer() {
    clearTimeout(computerTimer);
    computerTimer = null;
    computerWorker?.terminate();
    computerWorker = null;
    computerShot = null;
}

function prepareComputerShot(plan) {
    if (!plan || !isComputerTurn()) return;
    if (game.phase === 'place') {
        if (!plan.position || !placeCue(game, plan.position)) return;
        game.message = 'Máy đã đặt bi trắng.';
    }
    computerShot = plan;
    updateTurn();
    draw();
    computerTimer = setTimeout(() => {
        computerTimer = null;
        computerShot = null;
        if (isComputerTurn() && !document.hidden) playOfflineShot(plan.angle, plan.power, plan.pocket);
    }, 450);
}

function scheduleComputer() {
    if (!isComputerTurn() || document.hidden || computerTimer !== null || computerWorker) return;
    computerTimer = setTimeout(() => {
        computerTimer = null;
        if (!isComputerTurn() || document.hidden) return;
        const difficulty = difficultySelect.value;
        const useMainThread = () => prepareComputerShot(planPoolShot(game, difficulty));
        try {
            const worker = new Worker(new URL('./pool-computer-worker.js', import.meta.url), { type: 'module' });
            computerWorker = worker;
            worker.addEventListener('message', event => {
                if (computerWorker !== worker) return;
                worker.terminate();
                computerWorker = null;
                prepareComputerShot(event.data);
            });
            worker.addEventListener('error', event => {
                if (computerWorker !== worker) return;
                event.preventDefault();
                worker.terminate();
                computerWorker = null;
                useMainThread();
            });
            worker.postMessage({ game, difficulty });
        } catch {
            cancelComputer();
            useMainThread();
        }
    }, 350);
}

function refresh() {
    if (!isComputerTurn()) cancelComputer();
    updateTurn();
    draw();
    scheduleComputer();
}

function pointerPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * width / bounds.width, y: (event.clientY - bounds.top) * height / bounds.height };
}

function aimAt({ x, y }) {
    const cue = game.balls[0];
    if (Math.hypot(x - cue.x, y - cue.y) > radius) angle = Math.atan2(y - cue.y, x - cue.x);
}

function confirmPlacement() {
    if (!point.valid) {
        status.textContent = 'Chọn vị trí còn trống cho bi trắng.';
        return;
    }
    if (online.room) {
        online.room.send('pool-place', { x: point.x, y: point.y });
        return;
    }
    if (!placeCue(game, point)) return;
    game.message = 'Đã đặt bi trắng. Chọn hướng và lực đánh.';
    resetAim();
    updateTurn();
}

canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !canPlay()) return;
    const target = pointerPoint(event);
    if (game.phase === 'place') point = placement(game, target.x, target.y);
    else if (game.phase === 'aim' && !aimLocked) aimAt(target);
    else return;
    draw();
});

canvas.addEventListener('click', event => {
    if (!canPlay()) return;
    const target = pointerPoint(event);
    if (game.phase === 'place') {
        point = placement(game, target.x, target.y);
        confirmPlacement();
    } else if (game.phase === 'aim') {
        aimAt(target);
        aimLocked = true;
        if (onEight(game)) {
            const pocket = pockets.findIndex(hole => Math.hypot(target.x - hole.x, target.y - hole.y) <= hole.size + 7);
            if (pocket >= 0) pocketSelect.value = pocket;
            updateControls();
        }
    }
    draw();
});

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
canvas.addEventListener('keydown', event => {
    if (!canPlay()) return;
    const movement = arrows[event.key];
    if (game.phase === 'place' && movement) {
        const step = event.shiftKey ? 2 : 12;
        point = placement(game, point.x + movement[0] * step, point.y + movement[1] * step);
    } else if (game.phase === 'place' && event.key === 'Enter') {
        confirmPlacement();
    } else if (game.phase === 'aim' && movement?.[0]) {
        angle += movement[0] * (event.shiftKey ? .004 : .025);
        aimLocked = true;
    } else if (game.phase === 'aim' && event.key === ' ') {
        strike();
    } else return;
    event.preventDefault();
    draw();
});

power.addEventListener('input', () => { updateControls(); draw(); });
pocketSelect.addEventListener('change', () => { updateControls(); draw(); });
shootButton.addEventListener('click', strike);
restartButton.addEventListener('click', restart);
variantSelect.addEventListener('change', () => startLocal(variantSelect.value));
modeSelect.addEventListener('change', () => {
    const next = modeSelect.value;
    onlineSelected = next === 'online';
    if (onlineSelected) {
        cancelComputer();
        refresh();
        return;
    }
    online.leave();
    if (localMode === next) return;
    localMode = next;
    startLocal(game.variant);
});
difficultySelect.addEventListener('change', () => startLocal(game.variant));
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        cancelComputer();
        if (settledState) showState(settledState);
    } else refresh();
});

const eightBallRules = [
    'Khi khai cuộc, cần đưa bi vào lỗ hoặc có ít nhất 4 bi mục tiêu chạm băng. Bi số 8 rơi khi khai cuộc sẽ được đặt lại.',
    'Sau khai cuộc, bi trơn hoặc bi sọc đầu tiên vào lỗ trong một cú hợp lệ sẽ quyết định nhóm của mỗi người. Đưa bi thuộc nhóm mình vào lỗ để đánh tiếp.',
    'Bi trắng phải chạm đúng nhóm trước. Sau va chạm phải có bi vào lỗ hoặc chạm băng. Nếu phạm lỗi, đối thủ được đặt bi trắng trên bàn.',
    'Sau khi dọn hết nhóm của mình, chọn lỗ cho bi số 8 và đánh vào đúng lỗ để thắng. Đưa bi số 8 xuống lỗ quá sớm, sai lỗ hoặc cùng một cú phạm lỗi sẽ thua.'
];
const nineBallRules = [
    'Bi trắng phải chạm bi có số nhỏ nhất còn trên bàn trước. Bi rơi vào lỗ có thể mang số bất kỳ.',
    'Khi khai cuộc, cần đưa bi vào lỗ hoặc có ít nhất 4 bi mục tiêu chạm băng. Sau va chạm trong các cú tiếp theo, cần có bi vào lỗ hoặc chạm băng.',
    'Đưa bi số 9 vào lỗ trong một cú hợp lệ để thắng. Khi phạm lỗi, đối thủ được đặt bi trắng. Nếu bi số 9 rơi trong cú phạm lỗi, bi số 9 được đặt lại.'
];
const practiceRules = [
    'Đưa tất cả bi mục tiêu vào lỗ theo thứ tự tùy ý. Bạn có thể tập với bàn 8 bóng hoặc 9 bóng.',
    'Nếu bi trắng rơi vào lỗ, đặt lại bi trắng trên bàn để tiếp tục.'
];
const ruleList = document.createElement('ol');
document.querySelector('#guide-body').append(ruleList);
function openGuide() {
    const rules = !inOnlineMode() && game.practice ? practiceRules : game.variant === 'nine' ? nineBallRules : eightBallRules;
    ruleList.replaceChildren(...rules.map(rule => {
        const item = document.createElement('li');
        item.textContent = rule;
        return item;
    }));
    guide.showModal();
}
document.querySelectorAll('[data-open-guide]').forEach(button => button.addEventListener('click', openGuide));
startLocal('eight');
online.start();
