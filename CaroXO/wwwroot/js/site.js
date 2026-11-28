import { newCaro, playCaro, undoCaro, caroSize } from './caro.js';
import { newHorse, rollHorse, moveHorse, teamNames } from './horse.js?v=3';
import {
    newCity, rollCity, leaveCityJail, buyCity, openAuction, bidCity, manageCity,
    validTrade, tradeCity, settleCity, bankruptCity, advanceCityTurn, cityTiles
} from './city.js?v=4';
import { cityCardSeedLimit } from './city-cards.js';
import { cityArt } from './city-icons.js?v=2';
import { setupCityStickers } from './city-stickers.js';
import { setupCityView } from './city-view.js?v=1';
import { renderCaro, renderHorse, renderCity, setupTradeForm, dieFaces } from './boards.js?v=9';
import { createRoom, joinRoom, saveMember, loadMember, forgetMember, RoomConnection } from './rooms.js?v=8';

const games = {
    caro: {
        title: 'Cờ caro XO', make: newCaro,
        rules: [
            'Hai người lần lượt đánh X và O vào ô trống trên bàn 15 × 15. X đi trước.',
            'Thắng khi có đúng năm quân liên tiếp theo hàng ngang, dọc hoặc chéo. Dãy bị chặn ở cả hai đầu hoặc dài hơn năm quân không tính thắng. Mép bàn tính là một đầu bị chặn.',
            'Bàn đầy mà chưa có người thắng thì hòa. Có thể hoàn tác khi chơi tại chỗ.'
        ]
    },
    'ca-ngua': {
        title: 'Cờ cá ngựa', make: newHorse,
        rules: [
            'Mỗi đội có bốn quân. Tung 1 hoặc 6 để xuất chuồng. Ván tự chuyển lượt sau khi đi quân hoặc khi không có nước đi. Tung 6 được tung lại.',
            'Quân đi đúng số nút, không được nhảy qua quân khác. Nếu dừng đúng ô có quân đối thủ, quân đó về chuồng. Ô sao và ô xuất phát là ô an toàn. Đội chủ ô xuất phát vẫn được đưa một quân ra chuồng nếu chỉ có quân đối thủ đứng ở đó. Hai quân có thể cùng đứng trên ô này.',
            'Đi hết một vòng rồi vào đường về đích của đội. Phải tung đúng số nút để tới đích. Đội đưa đủ bốn quân về đích trước sẽ thắng.'
        ]
    },
    'ty-phu': {
        title: 'Cờ tỷ phú', make: newCity,
        rules: [
            'Mỗi người có 1.500 và nhận thêm 200 khi qua ô Khởi hành. Tung hai xúc xắc, mua tài sản hoặc đưa ra đấu giá. Dừng trên tài sản của đối thủ thì trả tiền thuê.',
            'Sở hữu trọn một nhóm màu để xây nhà đều giữa các lô. Bốn nhà có thể nâng lên khách sạn. Chạm một ô để xem thông tin, xây, bán công trình, thế chấp hoặc chuộc lại.',
            'Có thể đề nghị đổi tiền và tài sản. Người nhận phải đồng ý. Nếu thiếu tiền trả nợ, hãy bán công trình, thế chấp hoặc giao dịch trước khi tuyên bố phá sản.',
            'Khi xử lý xong nước đi, lượt tự chuyển. Tung đôi được tung tiếp. Tung đôi ba lần liên tiếp hoặc gặp ô Vào trại sẽ vào nhà tạm giữ. Để ra, dùng thẻ, nộp 50 hoặc tung đôi. Sau ba lượt không ra đôi, phải nộp 50.',
            'Người còn lại cuối cùng thắng. Hai bộ Cơ hội và Bưu thiếp có 28 thẻ, gồm thưởng tiền, phí bất ngờ, di chuyển và tình huống giữa người chơi.'
        ]
    }
};

const lobby = document.querySelector('#lobby');
const play = document.querySelector('#play');
const title = document.querySelector('#game-title');
const board = document.querySelector('#board');
const cityView = setupCityView(board, selectCityTile);
const countInput = document.querySelector('#player-count');
const settings = document.querySelector('#player-setting');
const restart = document.querySelector('#restart');
const onlinePanel = document.querySelector('#online-panel');
const guide = document.querySelector('#guide');
const diceOverlay = document.querySelector('#dice-overlay');
const diceOverlayFaces = document.querySelector('#dice-overlay-faces');
const diceOverlayTotal = document.querySelector('#dice-overlay-total');
const diceAnnouncement = document.querySelector('#dice-announcement');
const cityEventOverlay = document.querySelector('#city-event-overlay');
const cityEventKind = document.querySelector('#city-event-kind');
const cityEventTitle = document.querySelector('#city-event-title');
const cityEventStory = document.querySelector('#city-event-story');
const cityEventEffect = document.querySelector('#city-event-effect');
const cityEventAnnouncement = document.querySelector('#city-event-announcement');
const cityStickers = setupCityStickers(sendCitySticker);
const tradeDialog = document.createElement('dialog');
tradeDialog.className = 'guide';
tradeDialog.setAttribute('aria-labelledby', 'trade-title');
document.body.append(tradeDialog);

let gameKey = null;
let game = null;
let connection = null;
let route = '';
let selected = 0;
let tradeOffer = null;
let roomMessage = '';
let roomBusy = false;
let roomEnded = false;
let roomTarget = '';
let generation = 0;
let diceOverlayTimer;
let cityEventTimer;
let stickerReadyAt = 0;
const offline = new Map();
const gameCount = () => gameKey === 'caro' ? 2 : Number(countInput.value);
const die = () => 1 + Math.floor(Math.random() * 6);
const isCity = () => gameKey === 'ty-phu';
const roomCodePattern = /^[A-HJ-NP-Z2-9]{6}$/;

function hideDiceRoll() {
    window.clearTimeout(diceOverlayTimer);
    diceOverlay.hidden = true;
    diceAnnouncement.textContent = '';
}

function showDiceRoll(values, afterRoll) {
    hideDiceRoll();
    const total = values.reduce((sum, value) => sum + value, 0);
    diceOverlayFaces.innerHTML = dieFaces(values);
    diceOverlayTotal.textContent = (values.length > 1 ? 'Tổng ' : '') + total + ' nút';
    diceAnnouncement.textContent = 'Xúc xắc ra ' + values.join(' và ') + (values.length > 1 ? ', tổng ' + total : '') + ' nút.';
    diceOverlay.hidden = false;
    diceOverlayTimer = window.setTimeout(() => {
        hideDiceRoll();
        afterRoll?.();
    }, 1900);
}

function hideCityEvent() {
    window.clearTimeout(cityEventTimer);
    cityEventOverlay.hidden = true;
    cityEventAnnouncement.textContent = '';
}

function showCityEvent({ text, card }) {
    const kind = card?.kind ?? 'city';
    const label = kind === 'chance' ? 'Cơ hội' : kind === 'post' ? 'Bưu thiếp' : 'Phố Việt';
    cityEventOverlay.dataset.kind = kind;
    cityEventKind.innerHTML = cityArt(card ? kind : 'land') + label;
    cityEventTitle.textContent = card?.title ?? text;
    cityEventStory.textContent = card?.story ?? '';
    cityEventEffect.textContent = card?.detail ?? '';
    cityEventStory.hidden = cityEventEffect.hidden = !card;
    cityEventAnnouncement.textContent = card ? label + '. ' + card.title + '. ' + card.story + ' ' + card.detail : text;
    cityEventOverlay.hidden = false;
    if (!card) cityEventTimer = window.setTimeout(hideCityEvent, 3600);
}

function displayMoveFeedback({ dice, event }) {
    hideCityEvent();
    if (dice) showDiceRoll(dice, event ? () => showCityEvent(event) : undefined);
    else {
        hideDiceRoll();
        if (event) showCityEvent(event);
    }
}

function resetGame(count) {
    hideCityEvent();
    hideDiceRoll();
    game = games[gameKey].make(count);
    selected = 0;
    tradeOffer = null;
    if (tradeDialog.open) tradeDialog.close();
    if (!connection && !roomTarget) offline.set(gameKey, { count, game });
}

function activeSeat() {
    if (gameKey === 'caro') return game.player === 'X' ? 0 : 1;
    if (isCity()) return tradeOffer?.partner ?? (game.phase === 'auction' ? game.auction.current : game.turn);
    return game.turn;
}

function controlsAllowed() {
    return connection ? connection.connected && connection.players === connection.member.capacity &&
        !connection.pending && connection.member.seat === activeSeat() : !roomTarget;
}

function transition(type, data, roll, seat) {
    if (type === 'restart') {
        resetGame(connection ? connection.member.capacity : gameCount());
        return true;
    }
    if (seat !== activeSeat()) return false;
    if (gameKey === 'caro') {
        if (type === 'mark') return playCaro(game, data.value);
        if (type === 'undo' && !connection) return undoCaro(game);
        return false;
    }
    if (gameKey === 'ca-ngua') {
        if (type === 'roll') return rollHorse(game, roll.die);
        if (type === 'horse') return moveHorse(game, data.value);
        return false;
    }
    if (tradeOffer) {
        if (type !== 'trade-answer' || ![0, 1].includes(data.value)) return false;
        if (data.value) tradeCity(game, tradeOffer);
        else {
            game.message = 'Đề nghị giao dịch đã bị từ chối.';
            game.event = { text: game.message };
        }
        tradeOffer = null;
        return true;
    }
    switch (type) {
        case 'roll': {
            const moved = rollCity(game, [roll.die, roll.secondDie], roll.card);
            if (moved) selected = game.players[game.turn].position;
            return moved;
        }
        case 'buy': return buyCity(game);
        case 'auction': return openAuction(game);
        case 'bid': return bidCity(game, data.value);
        case 'jail': return leaveCityJail(game, data.value === 1);
        case 'manage': return manageCity(game, data.index, data.value);
        case 'trade-offer':
            if (!validTrade(game, data)) return false;
            tradeOffer = data;
            return true;
        case 'settle': {
            const result = settleCity(game);
            if (result) selected = game.players[game.turn].position;
            return result;
        }
        case 'bankrupt': return bankruptCity(game);
        default: return false;
    }
}

function applyMove(type, data, roll, seat) {
    const previousEvent = game.event;
    const previousCard = game.drawnCard;
    if (!transition(type, data, roll, seat)) return null;
    const event = isCity() && game.event && game.event !== previousEvent
        ? { text: game.event.text, card: game.drawnCard !== previousCard ? game.drawnCard : null }
        : null;
    const dice = type === 'roll' ? (isCity() ? game.dice : [game.die]) : null;
    if (isCity()) advanceCityTurn(game);
    return { dice, event };
}

function dispatch(type, data = {}) {
    if (connection) {
        if (type === 'undo') return;
        if (type === 'restart' || controlsAllowed()) connection.send(type, data);
        return;
    }
    if (roomTarget) return;
    const roll = type === 'roll' ? { die: die(), secondDie: die(), card: Math.floor(Math.random() * cityCardSeedLimit) } : null;
    const feedback = applyMove(type, data, roll, activeSeat());
    if (!feedback) return;
    draw();
    displayMoveFeedback(feedback);
}

function roomIdentity(member) {
    if (gameKey === 'caro') return member.seat === 0 ? 'Quân X' : 'Quân O';
    if (gameKey === 'ca-ngua') return 'Đội ' + teamNames[game.teams[member.seat]];
    return 'Người chơi ' + (member.seat + 1);
}

function drawOnline() {
    const oldInput = onlinePanel.querySelector('#room-code');
    const previousCode = oldInput?.value;
    if (connection) {
        const { member, players } = connection;
        onlinePanel.innerHTML = '<div><p class="online-heading">Phòng <strong>' + member.code + '</strong> <span class="online-seat">' +
            roomIdentity(member) + '</span></p><p class="online-message" role="status"></p></div><div class="online-tools">' +
            '<button class="button button-light" data-action="copy">Sao chép liên kết</button>' +
            '<button class="button button-light" data-action="leave">Rời bàn</button></div>';
        onlinePanel.querySelector('.online-message').textContent = roomMessage ||
            (players < member.capacity ? 'Đang chờ người chơi · ' + players + '/' + member.capacity : 'Đã đủ người · ' + players + '/' + member.capacity);
    } else {
        onlinePanel.innerHTML = '<div><p class="online-heading">Chơi trực tuyến</p><p class="online-message" role="status"></p></div>' +
            '<div class="online-tools"><button class="button" data-action="create">Tạo phòng</button>' +
            '<form id="join-room"><label for="room-code" class="sr-only">Mã phòng</label><input id="room-code" name="code" maxlength="6" ' +
            'autocomplete="off" autocapitalize="characters" placeholder="Mã phòng" required>' +
            '<button class="button button-light">Vào phòng</button></form></div>';
        onlinePanel.querySelector('#room-code').value = previousCode || roomTarget;
        onlinePanel.querySelector('.online-message').textContent = roomMessage ||
            (roomTarget ? 'Mở chỗ ngồi trong phòng ' + roomTarget + ' để bắt đầu.' : 'Tạo phòng rồi gửi liên kết cho bạn chơi.');
        onlinePanel.querySelectorAll('button').forEach(button => { button.disabled = roomBusy; });
    }
}

function canSendCitySticker() {
    return isCity() && (connection ? connection.connected && connection.players >= 2 : !roomTarget);
}

async function sendCitySticker(stickerId) {
    if (!canSendCitySticker()) return;
    if (Date.now() < stickerReadyAt) {
        cityStickers.report('Chờ một chút rồi gửi sticker tiếp nhé.');
        return;
    }
    stickerReadyAt = Date.now() + 1200;
    cityStickers.report('');
    const room = connection;
    if (!room) {
        cityStickers.show({ seat: activeSeat(), stickerId });
        return;
    }
    try {
        await room.sendSticker(stickerId);
    } catch (error) {
        if (connection === room) cityStickers.report(error.status ? error.message : 'Chưa gửi được sticker. Hãy thử lại.');
    }
}

function draw() {
    cityStickers.sync(isCity(), canSendCitySticker());
    const allowed = controlsAllowed();
    const focused = document.activeElement;
    const focusAction = focused.closest('#board, #game-panel, #online-panel') && focused.dataset.action;
    const focusValue = focused.dataset.value;
    settings.hidden = gameKey === 'caro' || Boolean(connection || roomTarget);
    restart.disabled = connection ? roomEnded || connection.member.seat !== 0 || connection.pending ||
        !connection.connected || connection.players < connection.member.capacity : Boolean(roomTarget);
    if (gameKey === 'caro') renderCaro(game, allowed);
    else if (gameKey === 'ca-ngua') renderHorse(game, allowed);
    else {
        renderCity(game, selected, allowed, tradeOffer);
        cityView.update(game, selected);
    }
    if (connection) play.querySelector('[data-action="undo"]')?.remove();
    const inputWasFocused = focused.id === 'room-code';
    drawOnline();
    if (inputWasFocused) onlinePanel.querySelector('#room-code')?.focus({ preventScroll: true });
    if (focusAction && !focused.isConnected) {
        const match = [...play.querySelectorAll('[data-action]')].find(button =>
            button.dataset.action === focusAction && button.dataset.value === focusValue && !button.disabled);
        match?.focus({ preventScroll: true });
    }
}

function connect(member) {
    if (member.game !== gameKey) {
        location.hash = member.game + '/' + member.code;
        return;
    }
    connection?.stop();
    roomMessage = '';
    roomEnded = false;
    let initialSync = true;
    const room = new RoomConnection(member, moves => {
        if (connection !== room) return;
        if (moves.length) room.pending = false;
        let feedback = null;
        for (const move of moves) {
            feedback = applyMove(move.type, move.data, move, move.seat) ?? feedback;
        }
        if (feedback && !initialSync) displayMoveFeedback(feedback);
        initialSync = false;
        roomMessage = '';
        draw();
    }, (status, ended, forget) => {
        if (connection !== room) return;
        roomMessage = status;
        roomEnded = Boolean(ended);
        if (forget) forgetMember(member.code);
        draw();
    }, stickers => {
        if (connection === room && isCity()) stickers.forEach(cityStickers.show);
    });
    connection = room;
    resetGame(member.capacity);
    draw();
    room.listen();
}

async function openRoom(task) {
    if (roomBusy) return;
    roomBusy = true;
    roomMessage = '';
    drawOnline();
    const currentGeneration = generation;
    try {
        const member = await task();
        saveMember(member);
        if (generation !== currentGeneration) return;
        const next = member.game + '/' + member.code;
        if (next === route) connect(member);
        else location.hash = next;
    } catch (error) {
        if (generation === currentGeneration) {
            roomMessage = error.status === 409 ? 'Phòng này đã đủ người.' : error.message;
        }
    } finally {
        if (generation === currentGeneration) {
            roomBusy = false;
            drawOnline();
        }
    }
}

function showRoute() {
    const next = location.hash.slice(1);
    if (next === route && gameKey !== null) return;
    route = next;
    generation++;
    cityView.reset();
    stickerReadyAt = 0;
    cityStickers.reset();
    hideCityEvent();
    hideDiceRoll();
    connection?.stop();
    connection = null;
    roomBusy = false;
    roomEnded = false;
    roomMessage = '';
    roomTarget = '';
    tradeOffer = null;
    if (tradeDialog.open) tradeDialog.close();
    const [key, rawCode] = next.split('/');
    if (!Object.hasOwn(games, key)) {
        gameKey = null;
        lobby.hidden = false;
        play.hidden = true;
        document.title = 'Sảnh trò chơi | Hội Bàn Cờ';
        if (route === 'tro-choi') document.querySelector('#tro-choi').scrollIntoView();
        return;
    }
    gameKey = key;
    const code = rawCode?.toUpperCase() || '';
    roomTarget = roomCodePattern.test(code) ? code : '';
    board.replaceChildren();
    lobby.hidden = true;
    play.hidden = false;
    title.textContent = games[key].title;
    document.title = title.textContent + ' | Hội Bàn Cờ';
    const local = offline.get(key);
    countInput.value = local?.count || 2;
    const member = roomTarget ? loadMember(roomTarget) : null;
    selected = 0;
    if (member?.game === gameKey) connect(member);
    else {
        if (local && !roomTarget) game = local.game;
        else resetGame(gameCount());
        draw();
    }
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
}

function selectCityTile(index) {
    if (!isCity() || !Number.isInteger(index) || !cityTiles[index]) return;
    selected = index;
    draw();
}

play.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    const { action: type, value } = button.dataset;
    if (type === 'create') {
        await openRoom(() => createRoom(gameKey, gameCount()));
    } else if (type === 'copy') {
        try {
            await navigator.clipboard.writeText(location.href);
            roomMessage = 'Đã sao chép liên kết mời.';
        } catch {
            roomMessage = 'Hãy sao chép đường dẫn trên thanh địa chỉ để mời bạn.';
        }
        drawOnline();
    } else if (type === 'leave') {
        location.hash = gameKey;
    } else if (type === 'tile') {
        selectCityTile(Number(value));
    } else if (type === 'trade') {
        if (!controlsAllowed()) return;
        setupTradeForm(game, tradeDialog, data => {
            if (!controlsAllowed() || !validTrade(game, data)) return false;
            dispatch('trade-offer', data);
            return true;
        });
    } else {
        dispatch(type, type === 'manage' ? { value, index: selected } : value === undefined ? {} : { value: Number(value) });
    }
});

onlinePanel.addEventListener('submit', event => {
    event.preventDefault();
    const code = String(new FormData(event.target).get('code')).trim().toUpperCase();
    if (!roomCodePattern.test(code)) {
        roomMessage = 'Nhập mã phòng gồm 6 ký tự.';
        drawOnline();
        return;
    }
    const member = loadMember(code);
    if (member) {
        location.hash = member.game + '/' + code;
        return;
    }
    openRoom(() => joinRoom(code));
});

board.addEventListener('keydown', event => {
    const cell = event.target.closest('.caro-cell');
    const offset = { ArrowUp: -caroSize, ArrowDown: caroSize, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!cell || offset === undefined) return;
    event.preventDefault();
    const index = Number(cell.dataset.value);
    const next = index + offset;
    if (Math.abs(offset) === 1 && Math.floor(index / caroSize) !== Math.floor(next / caroSize)) return;
    board.children[next]?.focus();
});

board.addEventListener('focusin', event => {
    if (!event.target.classList.contains('caro-cell')) return;
    const previous = board.querySelector('[tabindex="0"]');
    if (previous) previous.tabIndex = -1;
    event.target.tabIndex = 0;
});

countInput.addEventListener('change', () => {
    const started = gameKey === 'ca-ngua' ? game.die || game.horses.some(row => row.some(step => step !== -1)) : game.event !== null;
    if (started && !window.confirm('Đổi số người sẽ bắt đầu ván mới. Tiếp tục?')) {
        countInput.value = offline.get(gameKey).count;
        return;
    }
    resetGame(gameCount());
    draw();
});

restart.addEventListener('click', () => {
    if (window.confirm(connection ? 'Bắt đầu ván mới cho cả phòng?' : 'Bắt đầu ván mới?')) dispatch('restart');
});

document.querySelectorAll('[data-open-guide]').forEach(button => button.addEventListener('click', () => {
    const entries = gameKey ? [games[gameKey]] : Object.values(games);
    document.querySelector('#guide-body').innerHTML = '<p class="guide-online">Để chơi qua hai thiết bị, tạo phòng và gửi liên kết hoặc mã phòng cho bạn.</p>' +
        entries.map(entry => '<section><h3>' + entry.title + '</h3><ul><li>' + entry.rules.join('</li><li>') + '</li></ul></section>').join('');
    guide.showModal();
}));

cityEventOverlay.querySelector('button').addEventListener('click', hideCityEvent);
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !cityEventOverlay.hidden && !guide.open && !tradeDialog.open) hideCityEvent();
});

window.addEventListener('hashchange', showRoute);
showRoute();
