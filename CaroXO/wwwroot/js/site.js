import { newCaro, playCaro, undoCaro, caroSize } from './caro.js?v=2';
import { newHorse, rollHorse, moveHorse, teamNames } from './horse.js?v=3';
import {
    newCityMatch, cityActiveSeat, cityPossessedSeat, advanceCityPossession, applyCityMove, updateCityClock, validTrade, cityTiles,
    cityCoreRollModes, cityCanPause, cityIsPaused, isCityPauseAction, cityForeclosureIndex, cityDiceCount
} from './city.js?v=6';
import { setupCityCoreDialog } from './city-core-view.js';
import { setupCityCharacterPicker } from './city-character-picker.js';
import { setupCityNamePicker } from './city-name-picker.js';
import { cityArt } from './city-icons.js?v=2';
import { cityCharacters, cityEvolutions, cityPlayerName, cityWorlds } from './city-roguelite.js';
import { setupStickers } from './stickers.js?v=5';
import { setupCityView } from './city-view.js?v=14';
import { setupCityHud } from './city-hud.js?v=4';
import { renderCaro, renderHorse, renderCity, setupTradeForm, setupCityAssetList, dieFaces } from './boards.js?v=18';
import { createRoom, joinRoom, saveMember, loadMember, forgetMember, copyRoomInvite, RoomConnection } from './rooms.js?v=20';
import { newChess, playChess, claimChessDraw } from './chess-game.js?v=2';
import { newXiangqi, playXiangqi } from './xiangqi-game.js?v=4';
import { duelLayout } from './duel-art.js';
import { setupDuelView } from './duel-view.js?v=6';
import { advancedXiangqiLevels, computerLevels, computerSeat, firstComputerMove, setupDuelComputer } from './duel-computer.js?v=3';
import { chooseCaroMove, chooseHorseMove, chooseCityAction } from './board-computer.js?v=5';
import { cardGames, cardRules, shuffledDeck, computerCardMove } from './card-games.js';
import { setupCardTableView } from './card-table-view.js';
import { applyChessPause, chessIsPaused, chessSecondsLeft, expireChessTurn, isChessPauseAction, startChessTurn } from './chess-clock.js?v=2';

const cityMortgageRule = 'Có thể chuộc tài sản thế chấp đến hết lượt qua Khởi hành lần thứ ba. Qua Khởi hành bằng kỹ năng không nhận thưởng cũng được tính. Tài sản chưa chuộc được đấu giá cho đối thủ từ giá gốc. Nếu không ai đặt giá hợp lệ, tài sản trở về ngân hàng.';

const games = {
    ...cardGames,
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
    'ty-phu-roguelite': {
        title: 'Cờ tỷ phú Roguelite',
        rules: [
            'Chọn nhân vật và nhiệm vụ bí mật. Hoàn thành nhiệm vụ để nhận thưởng và được chọn nhiệm vụ mới ở lượt sau.',
            'Chọn một lõi trước khi tung lần đầu và ở phút 4, 10, 17, 25, 34. Đồng hồ trận dừng tới khi cả bàn chọn xong. Mỗi ô có một lần Roll miễn phí trong đợt chọn. Vé Roll cho phép đổi thêm một ô đã Roll, tối đa một vé mỗi ván.',
            'Sau khi cả bàn hoàn tất lần chọn lõi thứ ba, kỹ năng của từng nhân vật tự động tiến hóa.',
            'Qua Khởi hành nhận 200. Pháp sư dịch chuyển bằng kỹ năng thì không nhận thưởng qua Khởi hành. Gặp ô trống, bạn có thể mua, đấu giá hoặc bỏ qua.',
            cityMortgageRule,
            'Cứ ba vòng có một sự kiện tác động toàn bàn. Sự kiện được báo trước một vòng và kéo dài hai vòng. Dừng ở Công viên để mua vật phẩm. Mỗi người mang tối đa ba món.',
            'Chọn lô đất của bạn để gắn một đặc tính với giá 130. Đặc tính đi theo lô đất khi đổi chủ.',
            'Người đứng cuối có tài sản ròng thấp hơn một nửa trung vị của đối thủ được thêm 50 khi qua Khởi hành và được vay cứu trợ một lần khi thiếu tiền. Dừng ở đất của người giàu nhất được thưởng 150 trước khi trả thuê, tối đa một lần mỗi vòng lượt.',
            'Áp lực tiền thuê và phí tăng dần từ phút 20. Sau 45 phút, người còn trụ có tài sản ròng cao nhất thắng. Nếu bằng điểm, ưu tiên tiền mặt rồi thứ tự chỗ ngồi.'
        ]
    },
    'co-vua': {
        title: 'Cờ vua', make: () => newChess(),
        rules: [
            'Trắng đi trước. Mỗi lượt có 65 giây, kể cả khi chọn quân phong cấp hoặc đang chờ trả lời đề nghị hòa. Hết giờ thì thua.',
            'Chọn quân để xem các nước hợp lệ. Không được để vua mình bị chiếu. Chiếu hết thì thắng.',
            'Có nhập thành, bắt tốt qua đường và phong cấp thành hậu, xe, tượng hoặc mã.',
            'Có thể yêu cầu hòa khi lặp thế ba lần hoặc qua 50 nước mỗi bên không đi tốt và không bắt quân. Lặp thế năm lần, 75 nước, bí nước hoặc không đủ quân chiếu hết sẽ tự xử hòa.'
        ]
    },
    'co-tuong': {
        title: 'Cờ tướng', make: () => newXiangqi(),
        rules: [
            'Đỏ đi trước. Tướng và sĩ ở trong cung, tượng không qua sông, mã bị cản nếu vướng chân, pháo cần đúng một quân làm ngòi để bắt.',
            'Tốt đi thẳng, qua sông được đi ngang. Hai tướng không được đối mặt trên cùng một cột trống. Bên bị chiếu bí hoặc hết nước hợp lệ sẽ thua.',
            'Khi lặp thế ba lần, bàn xử chiếu dai và các trường hợp đuổi một quân phổ biến. Nếu hai bên có mức vi phạm như nhau thì hòa. Không bắt quân trong 50 nước mỗi bên thì hòa.'
        ]
    }
};

const lobby = document.querySelector('#lobby');
const play = document.querySelector('#play');
const title = document.querySelector('#game-title');
const board = document.querySelector('#board');
const cityCharacterPicker = setupCityCharacterPicker(value => dispatch('character', { value }));
const cityNamePicker = setupCityNamePicker(submitCityNames);
const cityView = setupCityView(selectCityTile);
const cityHud = setupCityHud(play, cityView.sound);
const cityCoreDialog = setupCityCoreDialog(submitCityCore);
const duelView = setupDuelView(board, dispatch);
const cardTableView = setupCardTableView();
const computer = setupDuelComputer(playComputerMove);
const duelModes = document.querySelector('#duel-modes');
const humanModeLink = document.querySelector('#duel-human-mode');
const computerModeLink = document.querySelector('#duel-computer-mode');
const levelSetting = document.querySelector('#duel-level-setting');
const levelSelect = document.querySelector('#duel-ai-level');
const xiangqiLevelOptions = levelSelect.querySelectorAll('[data-xiangqi-level]');
const computerNoticeOutput = document.querySelector('#duel-ai-notice');
const chessClock = document.querySelector('#chess-turn-clock');
const chessClockValue = document.querySelector('#chess-clock-value');
const chessPauseControls = document.querySelector('#chess-pause-controls');
const chessPauseButton = document.querySelector('#chess-pause-button');
const chessPauseDecline = document.querySelector('#chess-pause-decline');
const chessPauseStatus = document.querySelector('#chess-pause-status');
const cityPauseButtons = document.querySelectorAll('[data-city-pause]');
const cityCorePauseStatus = document.querySelector('#city-core-pause-status');
const cityEvolutionDialog = document.querySelector('#city-evolution-dialog');
const cityEvolutionList = document.querySelector('#city-evolution-list');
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
const stickers = setupStickers(sendSticker, stickerIdentity);
const computerStickerReplies = ['comeback', 'bold', 'all-planned', 'bravo'];
const tradeDialog = document.createElement('dialog');
tradeDialog.className = 'guide city-game-dialog';
tradeDialog.setAttribute('aria-labelledby', 'trade-title');
play.append(tradeDialog);
let refreshAssetList;
tradeDialog.addEventListener('close', () => {
    if (!tradeDialog.open) refreshAssetList = null;
});

let gameKey = null;
let game = null;
let connection = null;
let route = '';
let selected = 0;
let roomMessage = '';
let roomBusy = false;
let roomEnded = false;
let roomTarget = '';
let againstComputer = false;
let computerLevel = 'medium';
let xiangqiComputerLevel;
let computerNotice = '';
let boardComputerTimer;
let boardComputerReadyAt = 0;
let chessClockTimer;
let cityClockTimer;
let cityForeclosureTimer;
let cityForeclosureLot = null;
let generation = 0;
let diceOverlayTimer;
let cityEventTimer;
const cityEventQueue = [];
const cityEventDelays = new Set();
let cityPresentation = null;
let stickerReadyAt = 0;
let stickerReplyTimer;
let stickerReplyIndex = 0;
let cardRevealSeat = null;
let citySecretsSeat = null;
let cityEvolutionShown = false;
let snapCity = false;
const offline = new Map();
const die = () => 1 + Math.floor(Math.random() * 6);
const citySeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const isCity = () => gameKey === 'ty-phu-roguelite';
const isChess = () => gameKey === 'co-vua';
const isDuel = () => isChess() || gameKey === 'co-tuong';
const isCards = () => Object.hasOwn(cardGames, gameKey);
const fixedSeats = () => gameKey === 'caro' || isDuel();
const gameCount = () => fixedSeats() || (againstComputer && !isCards()) ? 2 : Number(countInput.value);
const sharedCardScreen = () => isCards() && !againstComputer && !connection && !roomTarget;
const localMatchKey = () => againstComputer ? gameKey + '/may' : gameKey;
const roomCodePattern = /^[A-HJ-NP-Z2-9]{6}$/;
const activeComputerLevel = () => gameKey === 'co-tuong' ? xiangqiComputerLevel ?? computerLevel : computerLevel;

try {
    const saved = localStorage.getItem('hoi-ban-co.duel-ai-level');
    if (computerLevels.includes(saved)) computerLevel = saved;
    const savedXiangqi = localStorage.getItem('hoi-ban-co.xiangqi-ai-level');
    if (computerLevels.includes(savedXiangqi) || advancedXiangqiLevels.includes(savedXiangqi)) xiangqiComputerLevel = savedXiangqi;
} catch { /* The difficulty still applies for this visit. */ }
levelSelect.addEventListener('change', () => {
    const level = levelSelect.value;
    const xiangqi = gameKey === 'co-tuong';
    if (!againstComputer || !(computerLevels.includes(level) || (xiangqi && advancedXiangqiLevels.includes(level)))) return;
    if (xiangqi) xiangqiComputerLevel = level;
    else computerLevel = level;
    try { localStorage.setItem(xiangqi ? 'hoi-ban-co.xiangqi-ai-level' : 'hoi-ban-co.duel-ai-level', level); }
    catch { /* The difficulty still applies for this visit. */ }
    draw();
});

function hideDiceRoll() {
    window.clearTimeout(diceOverlayTimer);
    diceOverlay.hidden = true;
    diceAnnouncement.textContent = '';
}

function showDiceRoll(values, duration = 1900) {
    hideDiceRoll();
    const total = values.reduce((sum, value) => sum + value, 0);
    diceOverlayFaces.innerHTML = dieFaces(values);
    diceOverlayTotal.textContent = (values.length > 1 ? 'Tổng ' : '') + total + ' nút';
    diceAnnouncement.textContent = 'Xúc xắc ra ' + values.join(' và ') + (values.length > 1 ? ', tổng ' + total : '') + ' nút.';
    diceOverlay.hidden = false;
    diceOverlayTimer = window.setTimeout(hideDiceRoll, duration);
}

function hideCityEvent() {
    clearTimeout(cityEventTimer);
    for (const timer of cityEventDelays) clearTimeout(timer);
    cityEventDelays.clear();
    cityEventQueue.length = 0;
    cityEventOverlay.hidden = true;
    cityEventAnnouncement.textContent = '';
}

function dismissCityEvent() {
    clearTimeout(cityEventTimer);
    cityEventOverlay.hidden = true;
    cityEventAnnouncement.textContent = '';
    if (cityEventQueue.length) showCityEvent(cityEventQueue.shift());
}

function queueCityEvent(event, delay = 0) {
    if (delay > 0) {
        const timer = setTimeout(() => {
            cityEventDelays.delete(timer);
            queueCityEvent(event);
        }, delay);
        cityEventDelays.add(timer);
        return;
    }
    if (cityEventOverlay.hidden) showCityEvent(event);
    else if (event.kind || event.card) {
        const ordinary = cityEventQueue.findIndex(entry => !entry.kind && !entry.card);
        if (ordinary < 0) cityEventQueue.push(event);
        else cityEventQueue.splice(ordinary, 0, event);
    } else {
        const ordinary = cityEventQueue.findIndex(entry => !entry.kind && !entry.card);
        if (ordinary < 0) cityEventQueue.push(event);
        else cityEventQueue[ordinary] = event;
    }
}

function showCityEvent({ text, detail, kind = 'city', card, cards = [], cue }) {
    kind = card?.kind ?? kind;
    const labels = { chance: 'Cơ hội', post: 'Khí vận', evolution: 'Kỹ năng tiến hóa', world: 'Sự kiện thế giới', city: 'Phố Việt' };
    const label = labels[kind];
    cityEventOverlay.dataset.kind = kind;
    cityEventKind.innerHTML = cityArt(card ? kind : 'land') + label;
    cityEventTitle.textContent = card?.title ?? text;
    cityEventStory.textContent = card?.story ?? '';
    cityEventEffect.textContent = cards.length > 1
        ? cards.map(entry => entry.title + ' — ' + entry.detail).join('\n')
        : card?.detail ?? detail ?? '';
    cityEventStory.hidden = !card;
    cityEventEffect.hidden = !card && !detail;
    cityEventAnnouncement.textContent = card ? label + '. ' + card.title + '. ' + card.story + ' ' + card.detail :
        [text, detail].filter(Boolean).join('. ');
    cityEventOverlay.hidden = false;
    cityView.sound(cue);
    cityEventTimer = setTimeout(dismissCityEvent, card ? 5700 : kind === 'city' ? 2300 : 4200);
}

function syncCityPresentation(feedback, viewer, showSecrets, sharedScreen) {
    const notices = game.run?.evolutionNotices ?? [];
    const personal = showSecrets ? game.players[viewer].run : null;
    const next = {
        notice: notices.at(-1)?.id ?? 0,
        draft: game.run?.draft?.id ?? null,
        evolved: Boolean(game.run?.evolved),
        auction: game.auction?.index ?? null,
        world: game.run?.world,
        warning: game.run?.warning,
        paused: cityIsPaused(game),
        finished: game.phase === 'over',
        viewer,
        mission: personal?.mission,
        completed: personal?.completed?.length
    };
    const previous = cityPresentation;
    cityPresentation = next;
    if (!previous) return;
    const delay = feedback?.dice ? 950 : 0;
    for (const notice of notices) {
        if (notice.id <= previous.notice) continue;
        const [text, ...parts] = notice.text.split(' · ');
        const detail = parts.join(' · ');
        queueCityEvent({ kind: 'evolution', text, detail, cue: 'skill' }, delay);
    }
    if (next.world !== previous.world && cityWorlds[next.world]) {
        const event = cityWorlds[next.world];
        queueCityEvent({ kind: 'world', text: event.name, detail: event.detail, cue: 'world-start' }, delay);
    }
    if (next.warning !== previous.warning && cityWorlds[next.warning]) {
        const event = cityWorlds[next.warning];
        queueCityEvent({ kind: 'world', text: 'Vòng sau · ' + event.name, detail: event.detail, cue: 'world-warning' }, delay);
    }
    if (next.paused !== previous.paused) {
        cityView.sound(next.paused ? 'city-pause' : 'city-resume');
        queueCityEvent({ text: next.paused ? 'Trận đấu đang tạm dừng' : 'Trận đấu tiếp tục' });
    }
    if (next.auction !== null && next.auction !== previous.auction) {
        cityView.sound('auction-open', feedback?.cue?.startsWith('auction-') ? 540 : 0);
    }
    if (next.draft !== null && next.draft !== previous.draft) cityView.sound('core-draft', feedback?.cue ? 390 : 0);
    if (next.evolved && !previous.evolved) cityView.sound('evolution', feedback?.cue ? 420 : 0);
    if (next.viewer === previous.viewer && (next.completed > previous.completed || previous.mission != null && next.mission === null)) {
        cityView.sound('mission-complete', feedback?.dice ? 1750 : 375);
    }
    if (next.finished && !previous.finished) {
        cityView.sound(sharedScreen || game.winner === viewer ? 'victory' : 'defeat', feedback ? (feedback.dice ? 2000 : 480) : 0);
        if (!feedback?.event && game.message) queueCityEvent({ text: game.message });
    }
}

function displayMoveFeedback(feedback) {
    const { dice, event } = feedback;
    if (isCity()) {
        const arrivalDelay = cityView.feedback(feedback);
        if (dice) showDiceRoll(dice, 950);
        else hideDiceRoll();
        if (event) queueCityEvent(event, Math.max(dice ? 950 : 0, arrivalDelay));
    } else if (dice) {
        showDiceRoll(dice);
    } else {
        hideDiceRoll();
    }
}

function resetGame(count, carryWinner = false) {
    cityCharacterPicker.update();
    cityNamePicker.update();
    hideCityEvent();
    hideDiceRoll();
    stopComputer();
    clearTimeout(stickerReplyTimer);
    computerNotice = '';
    citySecretsSeat = null;
    resetCityEvolutionNotice();
    resetCityForeclosurePreview();
    cityHud.reset();
    cityPresentation = null;
    snapCity = isCity();
    if (isCards()) {
        const winner = carryWinner && game?.variant === gameKey ? game.result?.winner ?? null : null;
        game = connection || roomTarget ? null : cardRules.newGame(gameKey, count, shuffledDeck(), winner);
        cardRevealSeat = null;
        cardTableView.reset();
    } else if (isCity()) {
        game = newCityMatch(count, citySeed(), {
            sharedScreen: !againstComputer && !connection && !roomTarget,
            computer: againstComputer,
            names: carryWinner ? game?.players.map(player => player.name) : undefined
        });
    } else game = games[gameKey].make(count);
    if (isChess() && !connection && !roomTarget) startChessTurn(game, performance.now());
    selected = 0;
    if (tradeDialog.open) tradeDialog.close();
    if (!connection && !roomTarget) offline.set(localMatchKey(), { count, game });
}

function activeSeat() {
    if (isCards()) return connection?.cardView?.turn ?? game?.turn ?? 0;
    if (gameKey === 'caro') return game.player === 'X' ? 0 : 1;
    if (isCity()) return cityActiveSeat(game);
    if (gameKey === 'co-tuong' && game.drawOffer != null) return 1 - game.drawOffer;
    return game.turn;
}

const chessNow = () => connection ? connection.chessNow() : performance.now();

function roomCanSend() {
    return connection.connected && connection.players === connection.member.capacity && !connection.pending;
}

function canAnswerChessDraw() {
    if (!isChess() || game.result || chessIsPaused(game) || game.drawOffer == null || chessSecondsLeft(game, chessNow()) === 0) return false;
    return connection ? roomCanSend() && connection.member.seat !== game.drawOffer : !roomTarget && !againstComputer;
}

function controlsAllowed() {
    if (isCity() && (cityIsPaused(game) || game.run?.draft || cityForeclosureTimer !== undefined || cityPossessedSeat(game) !== null)) return false;
    if (isChess() && (game.result || chessIsPaused(game) || chessSecondsLeft(game, chessNow()) === 0)) return false;
    if (isCards()) {
        if (connection) return Boolean(connection.cardView && roomCanSend() && connection.member.seat === activeSeat());
        if (roomTarget) return false;
        return againstComputer ? activeSeat() === 0 : cardRevealSeat === activeSeat();
    }
    if (againstComputer) return activeSeat() !== computerSeat;
    return connection ? roomCanSend() && connection.member.seat === activeSeat() : !roomTarget;
}

function transition(type, data, roll, seat) {
    if (type === 'restart') {
        resetGame(connection ? connection.member.capacity : gameCount(), true);
        return true;
    }
    if (isChess() && type === 'duel-answer') return transitionDuel(type, data, seat);
    if (seat !== activeSeat()) return false;
    if (isCards()) {
        const changed = cardRules.play(game, type, data.cards, data.target ?? null, seat);
        if (changed && game.turn !== seat) cardRevealSeat = null;
        return changed;
    }
    if (gameKey === 'caro') {
        if (type === 'mark') return playCaro(game, data.value);
        if (type === 'undo' && !connection) {
            if (againstComputer && game.cells[game.history.at(-1)] === 'O') undoCaro(game);
            return undoCaro(game);
        }
        return false;
    }
    if (gameKey === 'ca-ngua') {
        if (type === 'roll') return rollHorse(game, roll.die);
        if (type === 'horse') return moveHorse(game, data.value);
        return false;
    }
    if (isDuel()) return transitionDuel(type, data, seat);
    return false;
}

function transitionDuel(type, data, seat) {
    if (game.result) return false;
    if (type === 'duel-answer') {
        if (game.drawOffer == null || game.drawOffer === seat || ![0, 1].includes(data.value)) return false;
        game.drawOffer = null;
        if (data.value === 1) game.result = { winner: null, reason: 'Hai bên đồng ý hòa' };
        return true;
    }
    if (!isChess() && game.drawOffer != null) return false;
    if (type === 'duel-move') {
        if (!isChess()) return playXiangqi(game, data);
        if (!playChess(game, data)) return false;
        if (game.drawOffer !== seat || game.result) game.drawOffer = null;
        return true;
    }
    if (type === 'duel-claim') return isChess() && claimChessDraw(game, data);
    if (type === 'duel-offer' && game.drawOffer == null) { game.drawOffer = seat; return true; }
    if (type === 'duel-resign') {
        game.result = { winner: 1 - seat, reason: 'Đối thủ chịu thua' };
        return true;
    }
    return false;
}

function applyMove(type, data, roll, seat, chessAt = isChess() ? performance.now() : null) {
    if (isCity() && type !== 'restart') {
        const now = Date.now();
        updateCityClock(game, now);
        const dice = roll ? [roll.die, roll.secondDie] : [];
        if (roll?.thirdDie != null) dice.push(roll.thirdDie);
        const feedback = applyCityMove(game, type, data, { dice }, seat, now);
        if (feedback?.position != null) selected = feedback.position;
        return feedback;
    }
    if (isChess() && type !== 'restart') {
        if (expireChessTurn(game, chessAt)) return null;
        if (isChessPauseAction(type)) {
            return applyChessPause(game, type, data.value, seat, chessAt, Boolean(connection)) ? {} : null;
        }
        if (chessIsPaused(game)) return null;
    }
    if (!transition(type, data, roll, seat)) return null;
    if (isChess() && (type === 'duel-move' || type === 'restart')) startChessTurn(game, chessAt);
    return { dice: type === 'roll' ? [game.die] : null, event: null, cue: type === 'restart' ? 'restart' : null };
}

function localMove(type, data, seat) {
    const roll = ['roll', 'skill', 'evolution'].includes(type) ? { die: die(), secondDie: die() } : null;
    if (roll && isCity() && cityDiceCount(game) === 3) roll.thirdDie = die();
    const feedback = applyMove(type, data, roll, seat);
    if (!feedback) return false;
    if (isCityPauseAction(type)) {
        draw();
        return true;
    }
    if (againstComputer && !isDuel()) {
        computerNotice = '';
        const delay = feedback.event?.card ? 4300 : feedback.dice ? 2000 : isCity() && feedback.event ? 1150 : 360;
        boardComputerReadyAt = performance.now() + delay;
    }
    draw(feedback);
    displayMoveFeedback(feedback);
    return true;
}

function coreViewer() {
    return connection?.member.seat ?? (againstComputer ? 0 : cityActiveSeat(game));
}

function submitCityNames(names) {
    if (!isCity() || game.phase !== 'names') return;
    if (connection) {
        if (roomCanSend() && !game.players[connection.member.seat].name) {
            connection.send('city-name', { name: names[0] });
        }
    } else if (!roomTarget) {
        if (againstComputer) localMove('city-name', { name: names[0] }, 0);
        else localMove('city-names', { names }, 0);
    }
}

function submitCityCore(type, value) {
    if (cityIsPaused(game)) return;
    const draft = game.run?.draft;
    const seat = coreViewer();
    const offer = draft?.offers[seat];
    if (!offer?.choices || roomTarget && !connection) return;
    const data = { value, draft: draft.id, rolls: offer.rolls };
    if (connection) {
        if (roomCanSend()) connection.send(type, data);
    } else if (!localMove(type, data, seat)) draw();
}

function dispatch(type, data = {}) {
    const chessPauseAction = isChess() && isChessPauseAction(type);
    const answerChessDraw = isChess() && type === 'duel-answer';
    if (type === 'bid' && cityForeclosureTimer !== undefined) return;
    if (answerChessDraw && !canAnswerChessDraw()) return;
    if (connection) {
        if (type === 'undo') return;
        if (type === 'restart' || chessPauseAction || answerChessDraw || controlsAllowed()) connection.send(type, data);
        return;
    }
    if (roomTarget) return;
    const undoAgainstComputer = againstComputer && gameKey === 'caro' && type === 'undo';
    if (againstComputer && type !== 'restart' && !chessPauseAction && !undoAgainstComputer &&
        (!controlsAllowed() || type === 'duel-offer' || type === 'duel-answer')) return;
    if (!localMove(type, data, answerChessDraw ? 1 - game.drawOffer : activeSeat()) && isChess() && game.result) draw();
}

function stopBoardComputer() {
    clearTimeout(boardComputerTimer);
    boardComputerTimer = undefined;
}

function stopComputer() {
    computer.stop();
    stopBoardComputer();
    boardComputerReadyAt = 0;
}

function boardComputerTurn() {
    if (isCity() && cityIsPaused(game)) return false;
    if (againstComputer && isCity() && game.run?.draft) return Boolean(game.run.draft.offers[computerSeat]);
    if (isCity() && cityForeclosureTimer !== undefined) return false;
    if (isCity() && cityPossessedSeat(game) !== null) return false;
    return againstComputer && !isDuel() && !game.result && game.phase !== 'over' &&
        (isCards() ? activeSeat() !== 0 : activeSeat() === computerSeat);
}

function boardComputerAction() {
    if (isCards()) {
        const move = computerCardMove(game, computerLevel);
        return move && { type: move.action, data: { cards: move.cards ?? [], target: move.target ?? null } };
    }
    if (isCity()) return chooseCityAction(game, computerLevel, game.tradeOffer, computerSeat);
    if (gameKey === 'caro') return { type: 'mark', data: { value: chooseCaroMove(game, computerLevel) } };
    return game.phase === 'roll' ? { type: 'roll', data: {} } :
        { type: 'horse', data: { value: chooseHorseMove(game, computerLevel) } };
}

function updateBoardComputer() {
    if (!boardComputerTurn()) {
        stopBoardComputer();
        return;
    }
    if (boardComputerTimer !== undefined) return;
    const expected = game;
    boardComputerTimer = setTimeout(() => {
        boardComputerTimer = undefined;
        if (game !== expected || location.hash.slice(1) !== route || !boardComputerTurn()) return;
        const action = boardComputerAction();
        const seat = isCity() && game.run?.draft ? computerSeat : activeSeat();
        if (!action || !localMove(action.type, action.data, seat)) {
            computerNotice = 'Máy chưa tìm được nước đi. Bạn có thể bắt đầu ván mới.';
            renderGameModes();
        }
    }, Math.max(300, boardComputerReadyAt - performance.now()));
}

function playComputerMove(expected, move) {
    if (!againstComputer || game !== expected || game.result || chessIsPaused(game) ||
        game.turn !== computerSeat || location.hash.slice(1) !== route) return;
    let feedback = move && applyMove('duel-move', move, null, computerSeat);
    if (!feedback && isChess() && (game.result || expireChessTurn(game, chessNow()))) {
        draw();
        return;
    }
    if (!feedback) {
        const fallback = firstComputerMove(game);
        feedback = fallback && applyMove('duel-move', fallback, null, computerSeat);
        computerNotice = feedback ? 'Bộ tính nước đi gặp lỗi. Máy dùng một nước hợp lệ cho lượt này.'
            : 'Máy chưa tìm được nước đi. Bạn có thể bắt đầu ván mới.';
    } else computerNotice = '';
    if (feedback) draw(feedback);
    else renderGameModes();
}

function renderGameModes() {
    duelModes.hidden = Boolean(roomTarget || connection);
    if (duelModes.hidden) return;
    humanModeLink.textContent = fixedSeats() ? 'Hai người' : 'Chơi cùng bạn';
    humanModeLink.href = '#' + gameKey;
    computerModeLink.href = '#' + gameKey + '/may';
    humanModeLink.setAttribute('aria-current', againstComputer ? 'false' : 'page');
    computerModeLink.setAttribute('aria-current', againstComputer ? 'page' : 'false');
    levelSetting.hidden = !againstComputer;
    for (const option of xiangqiLevelOptions) option.hidden = option.disabled = gameKey !== 'co-tuong';
    levelSelect.value = activeComputerLevel();
    computerNoticeOutput.textContent = computerNotice;
    computerNoticeOutput.hidden = !againstComputer || !computerNotice;
}

function seatName(seat) {
    if (isCity()) return cityPlayerName(game, seat);
    if (gameKey === 'caro') return seat === 0 ? 'Quân X' : 'Quân O';
    if (gameKey === 'ca-ngua') return 'Đội ' + teamNames[game.teams[seat]];
    if (isDuel()) return 'Quân ' + duelLayout(gameKey).sides[seat].toLowerCase();
    return 'Người chơi ' + (seat + 1);
}

function cardSeatName(seat, total) {
    if (!againstComputer) return connection?.member.seat === seat ? 'Bạn' : 'Người chơi ' + (seat + 1);
    if (seat === 0) return 'Bạn';
    return total === 2 ? 'Máy' : 'Máy ' + seat;
}

function stickerIdentity(seat) {
    return {
        label: isCity() ? seatName(seat) : isCards() ? cardSeatName(seat, connection?.member.capacity ?? game?.hands?.length ?? gameCount()) :
            againstComputer ? (seat === computerSeat ? 'Máy' : 'Bạn') : seatName(seat),
        team: gameKey === 'ca-ngua' ? game.teams[seat] : seat,
        mark: gameKey === 'caro' ? (seat === 0 ? 'X' : 'O') : seat + 1
    };
}

function drawOnline() {
    onlinePanel.hidden = againstComputer;
    if (againstComputer) return;
    const oldInput = onlinePanel.querySelector('#room-code');
    const previousCode = oldInput?.value;
    if (connection) {
        const { member, players } = connection;
        onlinePanel.innerHTML = '<div><p class="online-heading">Phòng <strong>' + member.code + '</strong> <span class="online-seat"></span>' +
            '</p><p class="online-message" role="status"></p></div><div class="online-tools">' +
            '<button class="button button-light" data-action="copy">Sao chép liên kết</button>' +
            '<button class="button button-light" data-action="leave">Rời bàn</button></div>';
        onlinePanel.querySelector('.online-seat').textContent = seatName(member.seat);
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
            (roomTarget ? 'Vào phòng ' + roomTarget + ' để nhận chỗ ngồi.' : 'Tạo phòng rồi gửi liên kết cho bạn chơi.');
        onlinePanel.querySelectorAll('button').forEach(button => { button.disabled = roomBusy; });
    }
}

function canSendSticker() {
    return connection ? connection.connected && connection.players >= 2 : !roomTarget;
}

async function sendSticker(stickerId) {
    if (!canSendSticker()) return;
    if (Date.now() < stickerReadyAt) {
        stickers.report('Chờ một chút rồi gửi sticker tiếp nhé.');
        return;
    }
    stickerReadyAt = Date.now() + 1200;
    stickers.report('');
    const room = connection;
    if (!room) {
        stickers.show({ seat: againstComputer ? 0 : activeSeat(), stickerId });
        if (isCity()) cityView.sound('sticker');
        if (againstComputer) {
            clearTimeout(stickerReplyTimer);
            const reply = computerStickerReplies[stickerReplyIndex++ % computerStickerReplies.length];
            const replySeat = isCards() ? Math.max(1, activeSeat()) : computerSeat;
            stickerReplyTimer = setTimeout(() => {
                if (location.hash.slice(1) === route) {
                    stickers.show({ seat: replySeat, stickerId: reply });
                    if (isCity()) cityView.sound('sticker');
                }
            }, 650);
        }
        return;
    }
    try {
        await room.sendSticker(stickerId);
    } catch (error) {
        if (connection === room) stickers.report(error.status ? error.message : 'Chưa gửi được sticker. Hãy thử lại.');
    }
}

function refreshChessClock(tick = false) {
    clearTimeout(chessClockTimer);
    const now = isChess() ? chessNow() : null;
    const left = chessSecondsLeft(game, now);
    chessClock.hidden = left === null || Boolean(game.result && !game.timedOut);
    if (chessClock.hidden) return;
    const value = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (value !== chessClockValue.textContent) chessClockValue.textContent = value;
    chessClock.classList.toggle('low', left <= 10);
    if (game.result || chessIsPaused(game)) return;
    if (left > 0) {
        const delay = game.turnEndsAt - now - (left - 1) * 1000;
        chessClockTimer = setTimeout(() => refreshChessClock(true), Math.max(10, delay));
    } else if (tick) draw();
}

function renderChessPauseControls() {
    chessPauseControls.hidden = chessClock.hidden || Boolean(game.result);
    if (chessPauseControls.hidden) return;
    const paused = chessIsPaused(game);
    const offer = game.pauseOffer;
    const sent = offer != null && offer === connection?.member.seat;
    const received = offer != null && !sent;
    const disabled = chessSecondsLeft(game, chessNow()) === 0 || Boolean(connection && !roomCanSend());
    chessPauseButton.disabled = chessPauseDecline.disabled = disabled;
    chessPauseButton.dataset.action = paused ? 'chess-resume' : offer != null ? 'chess-pause-answer' : 'chess-pause';
    if (offer == null) delete chessPauseButton.dataset.value;
    else chessPauseButton.dataset.value = sent ? '0' : '1';
    chessPauseButton.textContent = paused ? 'Tiếp tục' : sent ? 'Hủy yêu cầu' : received ? 'Đồng ý' : 'Tạm dừng';
    chessPauseDecline.hidden = !received;
    chessPauseStatus.hidden = offer == null;
    const status = sent ? 'Đang chờ đối thủ đồng ý.' : received ? 'Đối thủ đề nghị tạm dừng.' : '';
    if (chessPauseStatus.textContent !== status) chessPauseStatus.textContent = status;
}

function renderCityPauseControls() {
    const available = isCity() && cityCanPause(game);
    const paused = available && cityIsPaused(game);
    const canControl = available && (connection ? connection.member.seat === 0 : !roomTarget);
    cityCorePauseStatus.hidden = !paused;
    for (const button of cityPauseButtons) {
        button.hidden = !canControl;
        button.disabled = Boolean(connection && !roomCanSend());
        button.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    }
}

function resetCityEvolutionNotice() {
    cityEvolutionShown = false;
    if (cityEvolutionDialog.open) cityEvolutionDialog.close();
}

function showCityEvolutionNotice() {
    if (!game.run?.evolved || cityEvolutionShown || game.run.draft || game.phase === 'over') return;
    cityEvolutionShown = true;
    cityEvolutionList.replaceChildren(...game.players.flatMap((player, seat) => {
        const character = cityCharacters[player.run.character];
        const evolution = cityEvolutions[player.run.character];
        if (!character || player.out) return [];
        const item = document.createElement('li');
        const title = document.createElement('strong');
        const description = document.createElement('p');
        title.textContent = seatName(seat) + ' · ' + character.name + ' · ' + evolution.name;
        description.textContent = evolution.detail;
        item.append(title, description);
        return [item];
    }));
    cityEvolutionDialog.showModal();
    cityEvolutionDialog.querySelector('h2').focus({ preventScroll: true });
}

for (const button of cityPauseButtons) button.addEventListener('click', () => {
    if (!isCity() || !cityCanPause(game)) return;
    const type = cityIsPaused(game) ? 'city-resume' : 'city-pause';
    if (connection) {
        if (connection.member.seat === 0 && roomCanSend()) connection.send(type, {});
    } else if (!roomTarget) localMove(type, {}, activeSeat());
});

function resetCityForeclosurePreview() {
    clearTimeout(cityForeclosureTimer);
    cityForeclosureTimer = undefined;
    cityForeclosureLot = null;
}

function syncCityForeclosurePreview() {
    const index = cityForeclosureIndex(game);
    if (index === cityForeclosureLot) return false;
    resetCityForeclosurePreview();
    if (index === null) return false;
    cityForeclosureLot = selected = index;
    cityForeclosureTimer = setTimeout(() => {
        cityForeclosureTimer = undefined;
        draw();
    }, 800);
    return true;
}

function renderCityNamePicker() {
    if (!isCity() || game.phase !== 'names' || roomTarget && !connection) {
        cityNamePicker.update();
        return;
    }
    if (connection) {
        const seat = connection.member.seat;
        const waiting = !connection.city?.state || connection.players < connection.member.capacity;
        const named = game.players[seat].name;
        cityNamePicker.update({ open: true, seats: waiting || named ? [] : [{ seat, label: 'Tên của bạn' }],
            allowed: !waiting && !named && roomCanSend(), taken: game.players.flatMap(player => player.name ? [player.name] : []),
            message: roomMessage || (waiting ? 'Đang chờ đủ người vào phòng.' : named ?
                'Đã lưu tên ' + named + '. Đang chờ những người còn lại.' : 'Tên này sẽ hiển thị cho cả phòng.') });
        return;
    }
    cityNamePicker.update({ open: true, allowed: true,
        seats: againstComputer ? [{ seat: 0, label: 'Tên của bạn' }] :
            game.players.map((_, seat) => ({ seat, label: 'Người chơi ' + (seat + 1) })),
        taken: againstComputer ? [cityPlayerName(game, computerSeat)] : [],
        message: againstComputer ? 'Nhập tên trước khi chọn nhân vật.' : 'Nhập tên theo thứ tự chỗ ngồi.' });
}

function draw(feedback, snap = false) {
    if (isChess() && !connection && !roomTarget) expireChessTurn(game, chessNow());
    stickers.sync(gameKey, canSendSticker());
    const showForeclosure = isCity() && syncCityForeclosurePreview();
    const allowed = controlsAllowed();
    renderCityPauseControls();
    renderCityNamePicker();
    const focused = document.activeElement;
    const focusAction = focused.closest('#board, #game-panel, #online-panel') && focused.dataset.action;
    const focusValue = focused.dataset.value;
    const focusIndex = focused.dataset.index;
    const characterPhase = isCity() && game.phase === 'character';
    const missionPhase = isCity() && game.phase === 'mission';
    const enteringMission = missionPhase && !document.querySelector('#city-character-picker').hidden;
    if (characterPhase) {
        const seat = cityActiveSeat(game);
        const waitingForRoom = roomTarget && (!connection || !connection.city?.state ||
            connection.players < connection.member.capacity);
        const label = seatName(seat);
        const message = waitingForRoom ? 'Đang chờ đủ người vào phòng.' :
            allowed ? label + ' · Chọn một nhân vật để xác nhận.' : 'Đang chờ ' + label + ' chọn nhân vật.';
        cityCharacterPicker.update({ open: true, turn: seat, message, allowed: allowed && !waitingForRoom });
    } else cityCharacterPicker.update();
    settings.hidden = fixedSeats() || (againstComputer && !isCards()) || Boolean(connection || roomTarget);
    restart.disabled = connection ? roomEnded || connection.member.seat !== 0 || connection.pending ||
        !connection.connected || connection.players < connection.member.capacity : Boolean(roomTarget);
    if (isCards()) {
        const viewer = connection?.member.seat ?? (againstComputer ? 0 : activeSeat());
        const view = connection ? connection.cardView : cardRules.project(game, viewer);
        cardTableView.update(view, { title: games[gameKey].title, name: cardSeatName, viewer, canPlay: allowed,
            concealed: sharedCardScreen() && cardRevealSeat !== viewer,
            total: connection?.member.capacity ?? (roomTarget ? null : gameCount()) });
    }
    else if (gameKey === 'caro') renderCaro(game, allowed, againstComputer);
    else if (gameKey === 'ca-ngua') renderHorse(game, allowed, againstComputer);
    else if (isDuel()) {
        document.querySelector('#board-frame').setAttribute('aria-label', games[gameKey].title);
        duelView.update(game, allowed, againstComputer ? 0 : connection?.member.seat, snap, againstComputer, canAnswerChessDraw());
    }
    else {
        const viewer = againstComputer ? 0 : connection?.member.seat ?? activeSeat();
        const sharedScreen = !connection && !againstComputer;
        if (sharedScreen && citySecretsSeat !== viewer) citySecretsSeat = null;
        const showSecrets = !sharedScreen || citySecretsSeat === viewer;
        renderCity(game, selected, allowed, viewer, againstComputer, showSecrets, sharedScreen);
        cityHud.updateInventory(game, viewer, allowed, selected);
        if (enteringMission) document.querySelector('#game-actions button:enabled')?.focus({ preventScroll: true });
        cityView.update(game, selected, feedback, snap || snapCity);
        if (showForeclosure) cityView.revealBoard();
        snapCity = false;
        if (tradeDialog.open) refreshAssetList?.(game);
        const draft = game.run?.draft;
        const seat = coreViewer();
        cityCoreDialog.update(draft, draft?.offers[seat], sharedScreen ? seatName(seat) : '',
            !cityIsPaused(game) && (connection ? roomCanSend() : !roomTarget),
            cityCoreRollModes(game, seat));
        showCityEvolutionNotice();
        syncCityPresentation(feedback, viewer, showSecrets, sharedScreen);
        refreshCityClock();
    }
    if (connection) play.querySelector('[data-action="undo"]')?.remove();
    const inputWasFocused = focused.id === 'room-code';
    renderGameModes();
    refreshChessClock();
    renderChessPauseControls();
    computer.update(againstComputer && isDuel() && !chessIsPaused(game) ? game : null, activeComputerLevel());
    updateBoardComputer();
    drawOnline();
    if (inputWasFocused) onlinePanel.querySelector('#room-code')?.focus({ preventScroll: true });
    if (focusAction && !focused.isConnected) {
        const match = [...play.querySelectorAll('[data-action]')].find(button =>
            button.dataset.action === focusAction && button.dataset.value === focusValue && button.dataset.index === focusIndex && !button.disabled);
        match?.focus({ preventScroll: true });
    }
}

function refreshCityClock() {
    clearTimeout(cityClockTimer);
    const clock = document.querySelector('#city-match-clock');
    if ((!game.run?.draft && !game.run?.deadline) || game.phase === 'over') return;
    const remote = connection?.city;
    const now = game.run.pausedAt ?? (remote ? remote.serverTime + performance.now() - remote.observedAt : Date.now());
    if (!connection && updateCityClock(game, now)) {
        draw();
        return;
    }
    if (!connection && !roomTarget) {
        const feedback = advanceCityPossession(game, now);
        if (feedback) {
            if (feedback.position != null) selected = feedback.position;
            draw(feedback);
            displayMoveFeedback(feedback);
            return;
        }
    }
    if (!clock.hidden) {
        const clockAt = game.run.draft?.startedAt ?? now;
        const seconds = Math.max(0, Math.ceil((game.run.deadline - clockAt) / 1000));
        clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }
    if (cityIsPaused(game) || game.run.draft) return;
    const wait = 500;
    cityClockTimer = setTimeout(refreshCityClock, !connection && game.run.possessionAt != null
        ? Math.max(0, Math.min(wait, game.run.possessionAt - now)) : wait);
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
    let cityRevision = null;
    let cityMatchRevision = null;
    const room = new RoomConnection(member, moves => {
        if (connection !== room) return;
        if (isCity()) {
            const snapshot = room.city;
            let feedback = null;
            let snap = false;
            let restarted = false;
            if (snapshot?.state && cityRevision !== room.revision) {
                snap = cityRevision === null || cityMatchRevision !== snapshot.matchRevision || room.revision > cityRevision + 1;
                feedback = !snap && snapshot.hasMove ? snapshot.state.lastFeedback : null;
                if (cityMatchRevision !== snapshot.matchRevision) {
                    restarted = cityMatchRevision !== null;
                    resetCityEvolutionNotice();
                    resetCityForeclosurePreview();
                    cityPresentation = null;
                }
                game = snapshot.state;
                cityRevision = room.revision;
                cityMatchRevision = snapshot.matchRevision;
                if (feedback?.position != null) selected = feedback.position;
                if (snap) {
                    if (snapshot.matchRevision === room.revision) {
                        selected = 0;
                        cityCharacterPicker.update();
                    }
                    hideDiceRoll();
                    hideCityEvent();
                }
            }
            roomMessage = '';
            draw(feedback, snap);
            if (restarted) cityView.sound('restart');
            if (feedback) displayMoveFeedback(feedback);
            return;
        }
        if (isCards()) {
            roomMessage = '';
            draw();
            return;
        }
        if (moves.length) room.pending = false;
        const clock = room.chessClock;
        if (clock?.startedAt != null && game.turnEndsAt == null) startChessTurn(game, clock.startedAt);
        let feedback = null;
        for (const move of moves) {
            feedback = applyMove(move.type, move.data, move, move.seat, move.at) ?? feedback;
        }
        if (clock) {
            expireChessTurn(game, clock.serverTime);
            room.chessWakeAt = game.result || chessIsPaused(game) ? null : game.turnEndsAt ?? null;
        }
        const replay = isDuel() && (initialSync || moves.length > 1);
        const liveFeedback = replay ? null : feedback;
        if (replay) {
            hideDiceRoll();
            hideCityEvent();
        }
        roomMessage = '';
        draw(liveFeedback, replay);
        if (liveFeedback && !initialSync) displayMoveFeedback(liveFeedback);
        initialSync = false;
    }, (status, ended, forget) => {
        if (connection !== room) return;
        roomMessage = status;
        roomEnded = Boolean(ended);
        if (forget) forgetMember(member.code);
        if (forget && isCards()) {
            room.stop();
            connection = null;
        }
        draw();
    }, received => {
        if (connection === room) {
            received.forEach(stickers.show);
            if (isCity() && received.length) cityView.sound('sticker');
        }
    });
    connection = room;
    resetGame(member.capacity);
    draw();
    room.listen();
}

async function openRoom(task) {
    if (roomBusy || againstComputer) return;
    roomBusy = true;
    roomMessage = 'Đang vào phòng…';
    drawOnline();
    const currentGeneration = generation;
    try {
        const member = await task();
        saveMember(member);
        if (generation !== currentGeneration) return;
        followRoom(member);
    } catch (error) {
        if (generation === currentGeneration) {
            roomMessage = error.status === 409 ? 'Phòng này đã đủ người.' :
                error.status ? error.message : 'Không kết nối được với phòng. Hãy thử lại.';
        }
    } finally {
        if (generation === currentGeneration) {
            roomBusy = false;
            drawOnline();
        }
    }
}

function followRoom(member) {
    if (member.game === 'bi-a') {
        const url = new URL(onlinePanel.dataset.poolUrl, location.href);
        url.searchParams.set('room', member.code);
        location.assign(url);
        return;
    }
    const next = member.game + '/' + member.code;
    if (next === route) connect(member);
    else location.hash = next;
}

function readCardInvite() {
    const url = new URL(location.href);
    const key = url.searchParams.get('game');
    const code = url.searchParams.get('room')?.toUpperCase();
    if (!Object.hasOwn(cardGames, key) || !roomCodePattern.test(code)) return;
    url.searchParams.delete('game');
    url.searchParams.delete('room');
    url.hash = key + '/' + code;
    history.replaceState(history.state, '', url);
}

function showRoute() {
    let next = location.hash.slice(1);
    if (next === 'ty-phu' || next === 'ty-phu/may') {
        next = next === 'ty-phu' ? 'ty-phu-roguelite' : 'ty-phu-roguelite/may';
        history.replaceState(history.state, '', '#' + next);
    }
    if (next === route && gameKey !== null) return;
    route = next;
    generation++;
    clearTimeout(chessClockTimer);
    clearTimeout(cityClockTimer);
    cityCoreDialog.update();
    resetCityEvolutionNotice();
    resetCityForeclosurePreview();
    cityCharacterPicker.update();
    cityNamePicker.update();
    chessClock.hidden = true;
    stopComputer();
    againstComputer = false;
    computerNotice = '';
    cityView.reset();
    cityHud.reset();
    duelView.reset();
    cardTableView.reset();
    cardRevealSeat = null;
    clearTimeout(stickerReplyTimer);
    stickerReadyAt = 0;
    stickerReplyIndex = 0;
    stickers.reset();
    hideCityEvent();
    cityPresentation = null;
    hideDiceRoll();
    connection?.stop();
    connection = null;
    roomBusy = false;
    roomEnded = false;
    roomMessage = '';
    roomTarget = '';
    if (tradeDialog.open) tradeDialog.close();
    const [key, rawCode] = next.split('/');
    if (!Object.hasOwn(games, key)) {
        gameKey = null;
        cityHud.setActive(false);
        lobby.hidden = false;
        play.hidden = true;
        if (route === 'tro-choi' || route === 'ban-bai') document.getElementById(route)?.scrollIntoView();
        return;
    }
    gameKey = key;
    cityHud.setActive(isCity());
    againstComputer = rawCode === 'may';
    const code = rawCode?.toUpperCase() || '';
    roomTarget = roomCodePattern.test(code) ? code : '';
    board.replaceChildren();
    board.className = '';
    board.hidden = isCity();
    lobby.hidden = true;
    play.hidden = false;
    title.textContent = games[key].title;
    const local = offline.get(localMatchKey());
    const maximum = cardRules.variants[gameKey]?.max ?? 4;
    for (const option of countInput.options) option.hidden = option.disabled = Number(option.value) > maximum;
    countInput.value = local?.count || (isCards() ? 4 : 2);
    const member = roomTarget ? loadMember(roomTarget) : null;
    selected = 0;
    if (member?.game === gameKey) connect(member);
    else {
        if (local && !roomTarget) {
            game = local.game;
        }
        else resetGame(gameCount());
        draw();
        if (isCards() && roomTarget) {
            const invite = roomTarget;
            void openRoom(() => joinRoom(invite, key));
        }
    }
    window.scrollTo(0, 0);
    if (isCity() && roomTarget && !member) cityHud.openMenu();
    else if (document.querySelector('#city-character-picker').hidden && document.querySelector('#city-name-picker').hidden) {
        if (isCity()) cityHud.focus();
        else title.focus({ preventScroll: true });
    }
}

function selectCityTile(index) {
    if (!isCity() || !Number.isInteger(index) || !cityTiles[index]) return;
    selected = index;
    cityHud.showTile();
    draw();
}

play.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    const { action: type, value } = button.dataset;
    if (isDuel() && duelView.action(type, value)) return;
    if (isCards() && type === 'card-reveal') {
        if (!sharedCardScreen() || game.result) return;
        cardRevealSeat = activeSeat();
        draw();
        board.querySelector('[data-action="card-select"]:enabled')?.focus({ preventScroll: true });
    } else if (isCards() && (type === 'card-select' || type === 'card-target')) {
        if (controlsAllowed() && cardTableView.select(type, Number(value))) draw();
    } else if (isCards() && type === 'card-move') {
        const move = cardTableView.choice(Number(value));
        if (move && controlsAllowed()) dispatch(move.action, { cards: move.cards ?? [], target: move.target ?? null });
    } else if (type === 'create') {
        await openRoom(() => createRoom(gameKey, gameCount()));
    } else if (type === 'copy') {
        const room = connection;
        if (!room) return;
        const url = new URL(location.href);
        if (isCards()) {
            url.hash = '';
            url.searchParams.set('game', room.member.game);
            url.searchParams.set('room', room.member.code);
        }
        const copied = await copyRoomInvite(url);
        if (connection !== room) return;
        roomMessage = copied ? 'Đã sao chép liên kết mời.' : 'Liên kết mời ' + url.href;
        drawOnline();
    } else if (type === 'leave') {
        location.hash = gameKey;
    } else if (type === 'city-assets') {
        cityHud.closePanel();
        refreshAssetList = setupCityAssetList(game, tradeDialog, Number(value), index => {
            selectCityTile(index);
            document.querySelector('.tile-details h3')?.focus();
        });
    } else if (type === 'city-reveal') {
        if (!controlsAllowed() || !isCity() || connection || againstComputer) return;
        citySecretsSeat = citySecretsSeat === activeSeat() ? null : activeSeat();
        draw();
    } else if (type === 'city-core') {
        if (controlsAllowed()) dispatch(type, { core: button.dataset.coreAction, value: Number(value) });
    } else if (type === 'trade') {
        if (!controlsAllowed()) return;
        cityHud.closePanel();
        refreshAssetList = null;
        const draftGame = game;
        const sender = game.turn;
        setupTradeForm(game, tradeDialog, data => {
            if (game !== draftGame || game.turn !== sender || game.tradeOffer || !controlsAllowed() || !validTrade(game, data)) return false;
            dispatch('trade-offer', data);
            return true;
        });
    } else {
        dispatch(type, ['evolution-build', 'permit-build'].includes(type) ? { index: Number(button.dataset.index) } :
            type === 'manage' ? { value, index: Number(button.dataset.index ?? selected) } :
            type === 'item' ? { value: Number(value), index: selected, choice: button.dataset.itemChoice === undefined ? undefined : Number(button.dataset.itemChoice) } :
            type === 'trait' ? { value: Number(value), index: selected } : value === undefined ? {} : { value: Number(value) });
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
        followRoom(member);
        return;
    }
    openRoom(() => joinRoom(code, roomTarget === code ? gameKey : undefined));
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
    if (fixedSeats() || (againstComputer && !isCards()) || connection || roomTarget) return;
    const started = isCards() ? game.sequence > 0 : gameKey === 'ca-ngua' ?
        game.die || game.horses.some(row => row.some(step => step !== -1)) : game.event !== null;
    if (started && !window.confirm('Đổi số người sẽ bắt đầu ván mới. Tiếp tục?')) {
        countInput.value = offline.get(localMatchKey()).count;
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

cityEventOverlay.querySelector('button').addEventListener('click', dismissCityEvent);
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (!cityEventOverlay.hidden) dismissCityEvent();
    else if (isCity()) cityHud.dismissPanel();
});

window.addEventListener('hashchange', showRoute);
window.addEventListener('pagehide', () => {
    stopComputer();
    clearTimeout(chessClockTimer);
    clearTimeout(stickerReplyTimer);
    if (isCards()) connection?.stop();
});
window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (isCards() && connection && !roomEnded) connect(connection.member);
    else if (againstComputer || isChess()) draw();
});
readCardInvite();
showRoute();
