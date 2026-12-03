import { caroSize } from './caro.js?v=2';
import { teamNames, horseTrack, homeTracks, bases, safeHorse, horseIndex, horseFinish, legalHorses } from './horse.js?v=3';
import {
    cityTiles, cityLabels, cityRent, cityManagement, tradableCity, cityPurchasePrice,
    cityActiveSeat, cityPossessedSeat, cityHauntedTurns, citySkillTargets, cityShopPrice, cityUnderdog,
    cityCoreActions, cityCoreProgress, cityHasStopSign, coreCanShop, hasCityCore, cityIsPaused,
    cityAuctionMinimum, cityDueMortgages, cityMortgagePassesLeft, cityEvolutionDecision, cityCanUseEvolutionBuild,
    cityCanUsePermitBuild, cityHasBomb, cityDiceCount, cityMissionProgress
} from './city.js?v=6';
import {
    cityCharacters, cityGhost, cityItems, cityMissions, cityUpgrades,
    cityTraits, cityWorlds, cityEvolutions
} from './city-roguelite.js';
import { cityIcon, cityArt, cityPlayerPieces } from './city-icons.js?v=2';

const horsePawnSrc = new URL('../assets/horse-pawn.svg', import.meta.url).href;
const horsePawn = '<img class="horse-pawn-art" src="' + horsePawnSrc + '" alt="" draggable="false">';
const board = document.querySelector('#board');
const frame = document.querySelector('#board-frame');
const info = document.querySelector('#game-info');
const actions = document.querySelector('#game-actions');
const extra = document.querySelector('#game-extra');
const turn = document.querySelector('#turn-name');
const message = document.querySelector('#turn-message');
const cityPlayerStatus = document.querySelector('#city-player-status');
let cityStatusMarkup = '';
let cityStatusSeat;
const tag = document.querySelector('#turn-tag');
const citySeats = document.querySelector('#city-seats-button');
const cityRoll = document.querySelector('#city-roll-button');
const cityTrade = document.querySelector('#city-trade-button');
const cityAssets = document.querySelector('#city-assets-button');
const cityClock = document.querySelector('#city-match-clock');
const pipPositions = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const number = value => value.toLocaleString('vi-VN');

function renderStatus(title, text, finished = false) {
    const label = finished ? 'KẾT QUẢ' : 'LƯỢT CHƠI';
    if (tag.textContent !== label) tag.textContent = label;
    if (turn.textContent !== title) turn.textContent = title;
    if (message.textContent !== text) message.textContent = text;
}

const action = (type, label, options = {}) =>
    '<button type="button" class="button' + (options.light ? ' button-light' : '') + '" data-action="' + type + '"' +
    (options.value === undefined ? '' : ' data-value="' + options.value + '"') +
    (options.index === undefined ? '' : ' data-index="' + options.index + '"') +
    (options.disabled ? ' disabled' : '') + '>' + (options.icon ? cityIcon(options.icon) : '') + label + '</button>';

export function dieFaces(values) {
    return values.map(value => {
        const pips = pipPositions[value - 1].map(position => {
            const row = Math.floor(position / 3) + 1;
            const col = position % 3 + 1;
            return '<i aria-hidden="true" style="grid-area:' + row + '/' + col + '"></i>';
        }).join('');
        return '<span class="die" role="img" aria-label="' + value + ' nút">' + pips + '</span>';
    }).join('');
}

function dice(values) {
    if (values.length === 0) return '';
    return '<div class="dice-line"><span>Xúc xắc</span>' + dieFaces(values) + '</div>';
}

export function renderCaro(game, allowed, againstComputer) {
    frame.setAttribute('aria-label', 'Bàn cờ caro 15 × 15');
    board.className = 'board-caro';
    if (board.children.length !== game.cells.length) {
        board.innerHTML = game.cells.map((_, i) =>
            '<button type="button" class="caro-cell" data-action="mark" data-value="' + i + '" tabindex="' + (i === 112 ? 0 : -1) + '"></button>').join('');
    }
    game.cells.forEach((mark, i) => {
        const element = board.children[i];
        const label = 'Hàng ' + (Math.floor(i / caroSize) + 1) + ', cột ' + (i % caroSize + 1) + (mark ? ' · ' + mark : '');
        element.textContent = mark === 'X' ? '×' : mark === 'O' ? '○' : '';
        element.setAttribute('aria-label', label);
        element.setAttribute('aria-disabled', String(!allowed || Boolean(mark || game.result)));
        element.classList.toggle('mark-o', mark === 'O');
        element.classList.toggle('last-move', game.history.at(-1) === i);
        element.classList.toggle('winning', game.line.includes(i));
    });
    const playerName = mark => againstComputer ? (mark === 'O' ? 'Máy (O)' : 'Bạn (X)') : 'Quân ' + mark;
    const title = game.result === 'draw' ? 'Hòa cờ' : game.result ?
        (againstComputer ? playerName(game.result) : game.result) + ' thắng' : playerName(game.player);
    const text = game.result === 'draw' ? 'Bàn cờ đã kín.' : game.result ? 'Đã nối đúng năm quân.' :
        allowed ? 'Chọn một ô trống để đánh.' : againstComputer ? 'Máy đang chọn ô.' : 'Đang chờ người chơi còn lại.';
    renderStatus(title, text, Boolean(game.result));
    info.innerHTML = '<div class="player-list">' + ['X', 'O'].map((mark, i) => (
        '<div class="player-row team-' + i + (game.player === mark ? ' active' : '') +
        '"><span class="chip">' + mark + '</span><b>' + playerName(mark) + '</b></div>'
    )).join('') + '</div>';
    actions.innerHTML = action('undo', 'Hoàn tác', { light: true, disabled: (!allowed && !againstComputer) || !game.history.length });
    extra.innerHTML = '';
}

function pawn(piece, team, enabled) {
    return '<button type="button" class="pawn team-' + team + (enabled ? ' legal' : '') + '" data-action="horse" data-value="' + piece +
        '" aria-label="Ngựa ' + teamNames[team] + ' số ' + (piece + 1) + '"' + (enabled ? '' : ' disabled') + '>' + horsePawn + '<span class="horse-pawn-number" aria-hidden="true">' + (piece + 1) + '</span></button>';
}
const boardPosition = ([row, col]) => 'grid-area:' + (row + 1) + '/' + (col + 1);

export function renderHorse(game, allowed, againstComputer) {
    frame.setAttribute('aria-label', 'Bàn cờ cá ngựa');
    board.className = 'board-horse';
    const legal = allowed ? legalHorses(game) : [];
    const occupied = new Map();
    game.horses.forEach((horses, player) => horses.forEach((step, piece) => {
        if (step < 0 || step === horseFinish) return;
        const team = game.teams[player];
        const key = (step < 51 ? horseTrack[horseIndex(team, step)] : homeTracks[team][step - 51]).join(',');
        const pieces = occupied.get(key) ?? [];
        pieces.push(pawn(piece, team, player === game.turn && legal.includes(piece)));
        occupied.set(key, pieces);
    }));
    const track = horseTrack.map((point, index) => {
        const start = index % 13 === 0;
        const group = start ? ' start team-' + Math.floor(index / 13) : '';
        const mark = start ? '➜' : safeHorse(index) ? '★' : '';
        const pieces = occupied.get(point.join(',')) ?? [];
        const stack = pieces.length > 1 ? ' has-stack' : '';
        const label = start ? ' title="Ô xuất phát đội ' + teamNames[Math.floor(index / 13)] + '"' : '';
        return '<div class="horse-cell' + group + stack + (safeHorse(index) ? ' safe' : '') + '"' + label + ' style="' + boardPosition(point) +
            '"><small aria-hidden="true">' + mark + '</small>' + pieces.join('') + '</div>';
    }).join('');
    const homes = homeTracks.map((lane, team) => lane.map((point, index) =>
        '<div class="horse-cell team-' + team + '" style="' + boardPosition(point) + '"><small>' +
        (index + 1) + '</small>' + (occupied.get(point.join(',')) ?? []).join('') + '</div>').join('')).join('');
    const yards = bases.map(([row, col], team) => {
        const player = game.teams.indexOf(team);
        const horses = game.horses[player] || [];
        return '<div class="horse-base team-' + team + '" style="grid-area:' + (row + 1) + '/' + (col + 1) +
            '/span 6/span 6"><div class="horse-base-inner">' +
            Array.from({ length: 4 }, (_, piece) => '<div class="stall">' +
                (horses[piece] === -1 ? pawn(piece, team, player === game.turn && legal.includes(piece)) : '') + '</div>').join('') + '</div></div>';
    }).join('');
    board.innerHTML = track + homes + yards + '<div class="horse-center" style="grid-area:8/8" title="Đích">✦</div>';
    const finished = game.winner !== null;
    const teamName = player => {
        const label = 'Đội ' + teamNames[game.teams[player]];
        return againstComputer ? (player === 0 ? 'Bạn' : 'Máy') + ' (' + label + ')' : label;
    };
    const name = teamName(finished ? game.winner : game.turn);
    const status = againstComputer && !allowed && !finished && game.phase === 'roll' ? 'Máy sắp tung xúc xắc.' :
        game.phase === 'choose' && !allowed ? name + ' đang chọn quân để di chuyển.' :
        game.message || (allowed ? 'Tung xúc xắc để bắt đầu lượt.' : 'Đang chờ người chơi còn lại.');
    renderStatus(finished ? name + ' thắng' : name, status, finished);
    info.innerHTML = dice(game.die ? [game.die] : []) + '<div class="player-list">' + game.teams.map((team, player) =>
        '<div class="player-row team-' + team + (game.turn === player ? ' active' : '') +
        '"><span class="horse-team-piece">' + horsePawn + '</span><b>' + teamName(player) + '</b><span>' +
        game.horses[player].filter(step => step === horseFinish).length + '/4 về chuồng</span></div>').join('') + '</div>';
    actions.innerHTML = game.phase === 'roll' ? action('roll', 'Tung xúc xắc', { disabled: !allowed }) : '';
    extra.innerHTML = '';
}

function cityPropertyArt(tile, lot) {
    if (lot?.level) return cityArt(lot.level === 5 ? 'hotel' : 'house');
    return cityArt(tile.kind === 'send' ? 'jail' : tile.kind);
}

function cityOwnerIcon(seat) {
    return '<span class="city-owner team-' + seat + '" aria-hidden="true">' +
        cityArt(cityPlayerPieces[seat]) + '</span>';
}

function cityBuildingLabel(level) {
    return level === 5 ? 'Khách sạn' : level + ' nhà';
}

function cityMortgageLabel(lot) {
    const remaining = cityMortgagePassesLeft(lot);
    return remaining ? 'Thế chấp · Còn ' + remaining + ' lần qua Khởi hành' : 'Đến hạn chuộc';
}

const cityPlayerName = (seat, againstComputer) => againstComputer ? (seat === 0 ? 'Bạn' : 'Máy') : 'Người chơi ' + (seat + 1);

const choiceLabel = (title, detail) => '<span><b>' + title + '</b><small>' + detail + '</small></span>';

function cityActions(game, allowed, tradeOffer, againstComputer, viewer, showSecrets, selected) {
    if (tradeOffer) return cityTradeReview(game, tradeOffer, allowed, againstComputer);
    const player = game.players[game.turn];
    const make = (name, label, options = {}) => action(name, label, { ...options, disabled: !allowed || options.disabled });
    const options = (title, content) => '<section class="city-run-choices"><h3>' + title + '</h3><div>' + content + '</div></section>';
    const evolution = cityEvolutionDecision(game);
    if (evolution) return options(evolution.title, '<p>' + evolution.detail + '</p>' +
        evolution.options.map(({ value, label }) => make('evolution', label, { value, light: value === -1 })).join(''));
    switch (game.phase) {
        case 'character': return '';
        case 'mission':
            if (!allowed) return '<p>Đang chờ người chơi chọn nhiệm vụ.</p>';
            if (!showSecrets) return make('city-reveal', 'Xem nhiệm vụ của bạn');
            return options('Chọn nhiệm vụ bí mật', missionButtons(player.run.missionChoices, make));
        case 'upgrade': return '<p>Đang chọn lõi.</p>';
        case 'core-choice': {
            if (!allowed) return '<p>Đang chờ người chơi quyết định.</p>';
            const pending = game.corePrompt;
            if (pending.type === 'chance') return '<p><b>' + pending.title + '</b> · ' + pending.detail + '</p>';
            if (pending.type === 'rent') return '<p>Tiền thuê tại ' + cityTiles[pending.rent.index].name +
                ' · ' + number(pending.rent.amount - pending.rent.cover) + '</p>';
            return '';
        }
        case 'shop': return options('Cửa hàng Công viên', game.run.shop.map(value => {
            const entry = cityItems[value];
            const price = cityShopPrice(game, value);
            return make('shop-buy', choiceLabel(entry.name + ' · ' + price, entry.detail),
                { value, light: true, disabled: player.cash < price || !coreCanShop(player) });
        }).join('') + make('shop-leave', 'Rời cửa hàng'));
        case 'reroll': return make('keep-roll', 'Giữ kết quả') + make('skill', 'Dùng kỹ năng tung lại', { value: 0, light: true });
        case 'roll': return (player.jail ?
            make('jail', 'Nộp 50 để ra trại', { value: 0, light: true, disabled: player.cash < 50 }) +
            (player.passes ? make('jail', 'Dùng thẻ ra trại', { value: 1, light: true }) : '') : '') +
            (cityCanUseEvolutionBuild(game, selected) ? make('evolution-build', 'Xây miễn phí · Hàng xóm ký tên', { index: selected, light: true }) : '') +
            (cityCanUsePermitBuild(game, selected) ? make('permit-build', 'Xây miễn phí · Phiếu xây dựng', { index: selected, light: true }) : '') +
            citySkillTargets(game, selected).map(value => make('skill',
                player.run.character === 4 ? (game.run.evolved ? cityEvolutions[4].name : 'Trộm tối đa ' + cityCharacters[4].steal) + ' · ' + cityPlayerName(value, againstComputer) :
                    player.run.character === cityGhost ? 'Nhập hồn · ' + cityPlayerName(value, againstComputer) + ' · 2 linh khí' :
                        game.run.evolved && player.run.character === 3 ? 'Vay 500, trả 550 sau 5 lượt' : cityCharacters[player.run.character].skill,
                { value, light: true })).join('');
        case 'buy': return make('buy', 'Mua · ' + number(cityPurchasePrice(game, player.position)), { icon: cityTiles[player.position].kind, disabled: player.cash < cityPurchasePrice(game, player.position) }) +
            make('auction', 'Đưa ra đấu giá', { light: true }) + make('skip-buy', 'Bỏ qua ô này', { light: true });
        case 'mortgage-due': return options('Tài sản đến hạn chuộc', cityDueMortgages(game).map(index => {
            const { redeem } = cityManagement(game, index);
            const label = 'Chuộc ' + cityTiles[index].name + (redeem ? ' · ' + number(redeem) : ' · Không đủ tiền');
            return make('manage', label, { value: 'redeem', light: true, disabled: !redeem, index });
        }).join('') + make('finish-mortgage', 'Kết thúc lượt'));
        case 'auction': {
            const auction = game.auction;
            const bid = cityAuctionMinimum(auction);
            const cash = game.players[auction.current].cash;
            const floor = auction.foreclosure ? '<p>Hết hạn chuộc · Giá gốc ' + number(cityTiles[auction.index].price) + '</p>' :
                auction.floor ? '<p>Giá sàn ' + number(auction.floor) + (auction.priorityBuyer == null ? '' :
                ' · ' + cityPlayerName(auction.priorityBuyer, againstComputer) + ' được mua nếu giá chốt thấp hơn') + '</p>' : '';
            return '<div class="auction-details"><h3>Đấu giá · ' + cityTiles[auction.index].name + '</h3><p>Giá hiện tại ' +
                number(auction.bid) + (auction.leader === null ? '' : ' · ' + cityPlayerName(auction.leader, againstComputer)) + '</p>' + floor + '</div>' +
                make('bid', 'Đặt giá ' + number(bid), { value: bid, disabled: cash < bid }) +
                (auction.floor > bid ? make('bid', 'Đặt giá sàn ' + number(auction.floor), { value: auction.floor, disabled: cash < auction.floor, light: true }) : '') +
                make('bid', 'Bỏ đấu giá', { value: 0, light: true });
        }
        case 'debt': return make('settle', 'Thanh toán · ' + number(game.debt.amount), { disabled: player.cash < game.debt.amount }) +
            make('bankrupt', 'Tuyên bố phá sản', { light: true, disabled: player.cash >= game.debt.amount }) +
            (player.run && !player.run.rescued && game.debt.amount > player.cash && cityUnderdog(game, game.turn) ? make('rescue', 'Vay cứu trợ 300', { light: true }) : '');
        default: return '';
    }
}

function cityDetails(game, index, allowed, viewer) {
    const item = cityTiles[index];
    const lot = game.lots[index];
    let detail = item.price ? 'Giá mua ' + number(cityPurchasePrice(game, index)) :
        game.run && item.kind === 'park' ? 'Cửa hàng vật phẩm' : cityLabels[item.kind];
    if (lot?.owner != null) detail = lot.mortgaged ? cityMortgageLabel(lot) :
        lot.frozenUntil > game.run?.round ? 'Tiền thuê đang đóng băng' :
            'Tiền thuê ' + number(cityRent(game, index)) + (lot.level ? ' · ' + cityBuildingLabel(lot.level) : '');
    const options = cityManagement(game, index);
    const labels = { build: lot?.level === 4 ? 'Xây khách sạn' : 'Xây nhà', sell: 'Bán công trình', mortgage: 'Thế chấp', redeem: 'Chuộc' };
    const icons = { build: lot?.level === 4 ? 'hotel' : 'build', sell: lot?.level === 5 ? 'hotel' : 'house' };
    const tileIcon = cityPropertyArt(item, lot);
    const owner = lot?.owner == null ? '' : '<p class="city-detail-owner">' +
        cityOwnerIcon(lot.owner) + '<span>Chủ sở hữu · Người chơi ' + (lot.owner + 1) + '</span></p>';
    const trait = cityTraits[lot?.trait];
    const haunted = cityHauntedTurns(game, index);
    const canAddTrait = game.run && game.phase === 'roll' && lot?.owner === game.turn && item.kind === 'land' && !lot.mortgaged && !trait;
    return '<section class="tile-details"><h3 tabindex="-1">' + tileIcon + item.name + '</h3>' + owner + '<p>' + detail + '</p>' +
        (trait ? '<p>' + trait.name + ' · ' + trait.detail + '</p>' : '') +
        (lot?.brickProtected ? '<p><b>Công trình được bảo vệ.</b>' + (lot.brickDiscount ? ' Lần xây trả tiền tiếp theo giảm 50%.' : '') + '</p>' : '') +
        (game.players[viewer].run?.cores.forecast?.index === index ? '<p><b>Bản đồ giao thông</b> · Dừng đúng ô này ở lần tung tiếp theo để nhận 160.</p>' : '') +
        (cityHasStopSign(game, index) ? '<p><b>Biển bắt buộc dừng</b> · Người đi qua ô này phải dừng lại.</p>' : '') +
        (cityHasBomb(game, index) ? '<p><b>BOM!</b> · Người đầu tiên dừng ở đây mất hai lượt kế tiếp.</p>' : '') +
        (haunted ? '<p class="city-haunt-notice">Đất bị ám · Cấm xây, còn ' + haunted + ' lượt.</p>' : '') +
        Object.entries(options).filter(([, price]) => price > 0).map(([key, price]) =>
            action('manage', labels[key] + ' · ' + number(price), { value: key, icon: icons[key], light: true, disabled: !allowed })).join('') +
        (canAddTrait ? '<div class="city-trait-actions">' + cityTraits.map((entry, value) => action('trait',
            choiceLabel(entry.name + ' · 130', entry.detail), { value, light: true, disabled: !allowed || game.players[game.turn].cash < 130 })).join('') + '</div>' : '') + '</section>';
}

function tradeTransfer(from, to, cash, lot, pass, againstComputer) {
    return '<div class="city-trade-transfer"><span>' + cityPlayerName(from, againstComputer) + ' gửi cho ' +
        cityPlayerName(to, againstComputer).toLowerCase() + '</span>' +
        '<b>' + (cash ? number(cash) + ' tiền' : '0 tiền') + '</b><small>' +
        (lot >= 0 ? cityTiles[lot].name : 'Không kèm lô đất') + (pass >= 0 ? ' · Thẻ ra tù' : '') + '</small></div>';
}

function cityTradeReview(game, offer, allowed, againstComputer) {
    return '<section class="city-trade-review" aria-label="Đề nghị đang chờ"><h3>Duyệt đề nghị</h3>' +
        '<div class="city-trade-sides">' + tradeTransfer(game.turn, offer.partner, offer.cash, offer.lot, offer.pass, againstComputer) +
        tradeTransfer(offer.partner, game.turn, offer.receiveCash, offer.receiveLot, offer.receivePass, againstComputer) + '</div>' +
        (offer.coreShare ? '<p>Đổi chủ, giữ dòng tiền · Người bán nhận 50% của hai khoản thuê kế tiếp, tối đa 120.</p>' : '') +
        '<div class="city-trade-review-actions">' +
        action('trade-answer', 'Chấp nhận', { value: 1, disabled: !allowed }) +
        action('trade-answer', 'Từ chối', { value: 0, disabled: !allowed, light: true }) + '</div></section>';
}

function cityLastRoll(roll, againstComputer) {
    if (!roll) return '';
    const { dice: values, seat } = roll;
    return '<section class="city-last-roll" aria-label="Kết quả xúc xắc gần nhất"><div><b>Xúc xắc gần nhất</b>' +
        '<small>' + cityPlayerName(seat, againstComputer) + '</small></div><div class="city-last-roll-faces" aria-hidden="true">' +
        dieFaces(values) + '</div><strong>' + values.join(' + ') + ' = ' + (values[0] + values[1]) + '</strong></section>';
}

function missionButtons(choices, make = action) {
    return (choices ?? []).map(value => {
        const entry = cityMissions[value];
        return make('mission', choiceLabel(entry.name, entry.cash ? 'Thưởng ' + number(entry.cash) : 'Vé Roll lõi'), { value, light: true });
    }).join('');
}

function renderCityPlayerStatus(game, viewer, allowed, showSecrets, sharedScreen) {
    const run = game.run;
    const seat = game.players[viewer];
    const player = seat.run;
    const character = cityCharacters[player?.character];
    cityPlayerStatus.hidden = !character;
    if (!character) return;

    const evolution = run.evolved ? cityEvolutions[player.character] : null;
    const replacesSkill = evolution && [3, 4].includes(player.character);
    const skill = '<section><div class="city-status-heading"><h3>Kỹ năng · ' + character.name + '</h3>' +
        '<span class="city-skill-cooldown">' + (player.cooldown ? 'Hồi chiêu · ' + player.cooldown + ' lượt' : 'Đã hồi chiêu') + '</span></div>' +
        '<p>' + (replacesSkill ? '<b>' + evolution.name + '</b> · ' + evolution.detail : character.skill) + '</p>' +
        (player.character === cityGhost ? '<p>Linh khí · ' + (player.spirit ?? 0) + '/3</p>' : '') +
        (evolution && !replacesSkill ? '<details data-city-status-detail="evolution"><summary>Tiến hóa · ' + evolution.name +
            '</summary><p>' + evolution.detail + '</p></details>' : '') + '</section>';

    const mission = cityMissions[player.mission];
    const canChoose = allowed && game.turn === viewer && !game.tradeOffer && game.phase === 'roll';
    const earlyNews = game.phase !== 'over' && hasCityCore(seat, 'phong-vien-khu-pho') && cityWorlds[run.nextWorld];
    const missionInfo = showSecrets && mission
        ? '<p><b>' + mission.name + '</b> · ' + number(cityMissionProgress(game, viewer)) + '/' + number(mission.goal) + '</p>'
        : showSecrets && canChoose && player.missionChoices?.length
            ? '<div class="city-run-list">' + missionButtons(player.missionChoices) + '</div>'
            : '<p>' + (sharedScreen && !showSecrets && (mission || player.missionChoices?.length)
                ? 'Nhiệm vụ bí mật' : 'Chưa có nhiệm vụ đang theo dõi') + '</p>';
    const reveal = sharedScreen && canChoose && (mission || player.missionChoices?.length || earlyNews)
        ? action('city-reveal', earlyNews ? (showSecrets ? 'Ẩn thông tin riêng' : 'Xem thông tin riêng') :
            (showSecrets ? 'Ẩn nhiệm vụ' : 'Xem nhiệm vụ'), { light: true }) : '';
    const missions = '<section><h3>Nhiệm vụ</h3>' + missionInfo + reveal + '</section>';

    const progress = cityCoreProgress(game, viewer);
    const cores = '<section><h3>Lõi (' + player.upgrades.length + ')</h3>' +
        (player.upgrades.length ? player.upgrades.map(id => '<details data-city-status-detail="core-' + id + '"><summary>' + cityUpgrades[id].name +
            '</summary><p>' + cityUpgrades[id].detail + '</p></details>').join('') : '<p>Chưa có lõi</p>') +
        (progress.length ? '<details data-city-status-detail="progress"><summary>Tiến độ lõi</summary>' +
            progress.map(line => '<p>' + line + '</p>').join('') + '</details>' : '') +
        (earlyNews && showSecrets ? '<p><b>Phóng viên khu phố · Vòng ' + (run.round + 2) + '</b><br>' +
            earlyNews.name + ' · ' + earlyNews.detail + '</p>' : '') + '</section>';

    const markup = skill + missions + cores;
    if (markup === cityStatusMarkup && viewer === cityStatusSeat) return;
    const open = viewer === cityStatusSeat ? new Set([...cityPlayerStatus.querySelectorAll('details[open]')]
        .map(detail => detail.dataset.cityStatusDetail)) : new Set();
    cityPlayerStatus.innerHTML = markup;
    for (const detail of cityPlayerStatus.querySelectorAll('details')) detail.open = open.has(detail.dataset.cityStatusDetail);
    if (viewer !== cityStatusSeat) cityPlayerStatus.scrollTop = 0;
    cityStatusMarkup = markup;
    cityStatusSeat = viewer;
}

function cityRunInfo(game, viewer) {
    if (!game.run) return '';
    const run = game.run;
    const player = game.players[viewer].run;
    const character = cityCharacters[player.character];
    return '<section class="city-run-info"><div class="city-run-head"><h3>Vòng lượt ' + run.round + '</h3></div>' +
        (run.stage ? '<p>Áp lực cấp ' + run.stage + ' · tiền thuê ×' + [1, 1.15, 1.35, 1.55][run.stage] + ' · thuế +' + run.stage * 25 + '</p>' : '') +
        (character ? '<p><b>' + character.name + '</b> · ' + character.passive + '</p>' : '') +
        (player.freeEvolutionBuilds ? '<p>Lượt xây miễn phí còn lại · ' + player.freeEvolutionBuilds + '</p>' : '') +
        (player.permitLots ? '<p>Phiếu xây dựng · Còn ' + (3 - player.permitLots.length) + ' lượt xây miễn phí ở ô khác.</p>' : '') +
        (player.thirdDieUntil >= player.turns ? '<p>Xúc xắc thứ ba · Còn ' + (player.thirdDieUntil - player.turns + 1) + ' lượt.</p>' : '') +
        (run.evolutionMessage ? '<p>' + run.evolutionMessage + '</p>' : '') +
        (player.loan ? '<p>Khoản vay ' + number(player.loan.amount) + ' · đến hạn sau ' + (player.loan.due - player.turns) + ' lượt.</p>' : '') +
        (player.insurance ? '<p>Bảo hiểm tiền thuê đang bật.</p>' : '') +
        (player.policy ? '<p>Bảo hiểm phá sản đang bật.</p>' : '') + '</section>';
}

export function renderCity(game, selected, allowed, assetSeat, againstComputer, showSecrets, sharedScreen) {
    const tradeOffer = game.tradeOffer;
    frame.setAttribute('aria-label', 'Bàn cờ tỷ phú Phố Việt');
    const finished = game.phase === 'over';
    const paused = cityIsPaused(game);
    const seat = cityActiveSeat(game);
    const possessed = cityPossessedSeat(game);
    const canAct = allowed && !tradeOffer && !game.evolutionPrompt;
    cityRoll.disabled = !canAct || game.phase !== 'roll';
    cityRoll.querySelector('.city-roll-label').textContent = cityDiceCount(game) === 3 ? 'Tung 3 xúc xắc' : 'Tung xúc xắc';
    cityTrade.disabled = !canAct || !['roll', 'buy', 'end', 'debt'].includes(game.phase);
    cityAssets.dataset.value = assetSeat;
    cityClock.hidden = !game.run?.deadline || finished;
    const seats = game.players.map((player, index) =>
        '<span class="city-hud-seat team-' + index + (seat === index ? ' active' : '') + '">' +
        '<span>' + cityPlayerName(index, againstComputer) + '</span><strong>' + (player.out ? 'Phá sản' : number(player.cash)) + '</strong></span>'
    ).join('');
    if (citySeats.innerHTML !== seats) citySeats.innerHTML = seats;
    const phasePrompt = { character: 'Chọn nhân vật để bắt đầu.', mission: 'Chọn một nhiệm vụ bí mật.',
        upgrade: 'Chọn một lõi để tiếp tục.', 'core-choice': 'Chọn cách dùng lõi.', roll: 'Tung xúc xắc để đi.' };
    renderStatus(paused ? 'Đang tạm dừng' : cityPlayerName(finished ? game.winner : seat, againstComputer) + (finished ? ' thắng' : ''),
        paused ? 'Thời gian trận đấu đã dừng.' :
        possessed !== null ? 'Máy đang điều khiển lượt này thay Hồn Ma Khu Phố.' :
        tradeOffer ? (allowed ? 'Xem hai bên chuyển gì trước khi trả lời.' : 'Đang chờ người nhận trả lời đề nghị.') :
            game.message || (allowed ? phasePrompt[game.phase] ?? '' : againstComputer ? 'Máy đang chơi.' : 'Đang chờ người chơi còn lại.'), finished);
    const holdings = game.players.map(() => ({ count: 0, mortgaged: 0 }));
    for (const lot of game.lots) {
        if (lot?.owner == null) continue;
        holdings[lot.owner].count++;
        if (lot.mortgaged) holdings[lot.owner].mortgaged++;
    }
    info.innerHTML = cityLastRoll(game.lastRoll, againstComputer) + '<div class="player-list" aria-label="Tiền và tài sản người chơi">' + game.players.map((player, i) => {
        const { count, mortgaged } = holdings[i];
        const properties = count + ' tài sản' + (mortgaged ? ' · ' + mortgaged + ' thế chấp' : '');
        return '<div class="player-row city-player-row team-' + i + (seat === i ? ' active' : '') + '">' +
            '<span class="city-seat-marker" aria-hidden="true">' + (i + 1) + '</span>' +
            '<div><b>' + cityPlayerName(i, againstComputer) + '</b><small>' + properties +
            (cityCharacters[player.run?.character] ? ' · ' + cityCharacters[player.run.character].name : '') +
            (player.run?.possession && !finished ? ' · <span class="city-haunt-notice">' +
                (game.turn === i && player.run.turns >= player.run.possession.turn ? 'Đang bị nhập' : 'Sắp bị nhập') + '</span>' : '') +
            '</small></div>' +
            '<strong>' + (player.out ? 'Phá sản' : number(player.cash)) + '</strong></div>';
    }).join('') + '</div>' + cityRunInfo(game, assetSeat);
    renderCityPlayerStatus(game, assetSeat, canAct, showSecrets, sharedScreen);
    const coreActions = allowed && !game.evolutionPrompt ? cityCoreActions(game, selected) : [];
    actions.toggleAttribute('data-city-decision', Boolean(tradeOffer || game.evolutionPrompt ||
        ['mission', 'shop', 'core-choice', 'reroll', 'debt', 'mortgage-due'].includes(game.phase)));
    actions.innerHTML = cityActions(game, allowed, tradeOffer, againstComputer, assetSeat, showSecrets, selected) +
        (coreActions.length ? '<div class="city-core-actions" aria-label="Thao tác lõi">' + coreActions.map(({ id, label, value }) =>
            '<button class="button button-light" type="button" data-action="city-core" data-core-action="' + id +
            '" data-value="' + value + '">' + label + '</button>').join('') + '</div>' : '');
    extra.innerHTML = cityDetails(game, selected, allowed && !tradeOffer && !game.evolutionPrompt, assetSeat);
}

function cityDialogHeader(title) {
    return '<div class="dialog-head"><h2 id="trade-title">' + title + '</h2>' +
        '<form method="dialog"><button class="icon-button" aria-label="Đóng">×</button></form></div>';
}

export function setupTradeForm(game, dialog, onOffer, againstComputer) {
    const partners = game.players.flatMap((player, seat) => !player.out && seat !== game.turn ? [seat] : []);
    const options = seat => '<option value="-1">Không chọn</option>' + tradableCity(game, seat).map(index =>
        '<option value="' + index + '">' + cityTiles[index].name + ' · Giá gốc ' + number(cityTiles[index].price) + '</option>').join('');
    const passOptions = seat => '<option value="-1">Không chọn</option>' + game.players[seat].heldCards.map(({ kind }, index) =>
        '<option value="' + index + '">' + (kind === 'chance' ? 'Cơ hội' : 'Khí vận') + '</option>').join('');
    dialog.innerHTML = cityDialogHeader('Đề nghị giao dịch') +
        '<form class="trade-form"><label class="trade-partner">Giao dịch với<select name="partner" autofocus>' +
        partners.map(i => '<option value="' + i + '">' + cityPlayerName(i, againstComputer) + '</option>').join('') + '</select></label>' +
        '<div class="city-trade-sides">' +
        '<fieldset><legend>Bạn gửi</legend><small data-trade-funds="sender"></small>' +
        '<label>Tiền<input name="cash" type="number" min="0" step="1" value="0" required></label>' +
        '<label>Tài sản<select name="lot">' + options(game.turn) + '</select></label>' +
        '<label>Thẻ ra tù<select name="pass">' + passOptions(game.turn) + '</select></label></fieldset>' +
        '<fieldset><legend>Bạn nhận</legend><small data-trade-funds="partner"></small>' +
        '<label>Tiền<input name="receiveCash" type="number" min="0" step="1" value="0" required></label>' +
        '<label>Tài sản<select name="receiveLot"></select></label>' +
        '<label>Thẻ ra tù<select name="receivePass"></select></label></fieldset></div>' +
        (hasCityCore(game.players[game.turn], 'doi-chu-giu-dong-tien') && !game.players[game.turn].run.cores['doi-chu-giu-dong-tien']
            ? '<label class="city-share-condition"><input type="checkbox" name="coreShare" value="1"> Giữ 50% của hai khoản thuê kế tiếp, tối đa 120</label>' : '') +
        '<p class="city-trade-balance"></p><p class="trade-error" role="alert"></p>' +
        '<div class="city-trade-footer"><button type="button" class="button button-light" data-close-trade>Hủy</button>' +
        '<button type="submit" class="button">Gửi đề nghị</button></div></form>';
    const form = dialog.querySelector('.trade-form');
    const { partner, cash, receiveCash, receiveLot, receivePass, lot, coreShare } = form.elements;
    const sender = game.players[game.turn];
    const error = form.querySelector('.trade-error');
    const submit = form.querySelector('[type=submit]');
    const balance = form.querySelector('.city-trade-balance');
    const readOffer = () => Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, Number(value)]));
    function preview() {
        error.textContent = '';
        if (coreShare) {
            const index = Number(lot.value);
            coreShare.disabled = cityTiles[index]?.kind !== 'land' || Number(receiveCash.value) <= Number(cash.value) ||
                Boolean(game.lots[index]?.coreShare);
            if (coreShare.disabled) coreShare.checked = false;
        }
        const offer = readOffer();
        const valid = form.checkValidity();
        submit.disabled = !valid || !(offer.cash || offer.receiveCash || offer.lot >= 0 || offer.receiveLot >= 0 || offer.pass >= 0 || offer.receivePass >= 0);
        balance.textContent = valid ? 'Số dư của bạn nếu được chấp nhận · ' + number(sender.cash - offer.cash + offer.receiveCash) :
            'Nhập số tiền nguyên trong phạm vi số dư của mỗi bên.';
    }
    const updatePartner = () => {
        const seat = Number(partner.value);
        receiveLot.innerHTML = options(seat);
        receivePass.innerHTML = passOptions(seat);
        receiveCash.max = game.players[seat].cash;
        form.querySelector('[data-trade-funds=partner]').textContent = 'Số dư đối tác · ' + number(game.players[seat].cash);
        preview();
    };
    cash.max = sender.cash;
    form.querySelector('[data-trade-funds=sender]').textContent = 'Số dư của bạn · ' + number(sender.cash);
    updatePartner();
    partner.addEventListener('change', () => {
        receiveCash.value = '0';
        updatePartner();
    });
    form.addEventListener('input', preview);
    form.querySelector('[data-close-trade]').addEventListener('click', () => dialog.close());
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (onOffer(readOffer())) dialog.close();
        else error.textContent = 'Đề nghị hiện không hợp lệ. Kiểm tra lượt, số dư và tài sản đang chọn.';
    });
    dialog.showModal();
}

export function setupCityAssetList(game, dialog, initialSeat, onSelect, againstComputer) {
    dialog.innerHTML = cityDialogHeader('Quản lý tài sản') +
        '<label class="trade-partner">Danh mục của<select autofocus>' + game.players.map((_, seat) =>
            '<option value="' + seat + '">' + cityPlayerName(seat, againstComputer) + '</option>').join('') + '</select></label>' +
        '<p class="city-asset-summary"></p><ul class="city-asset-list"></ul>';
    const picker = dialog.querySelector('select');
    const summary = dialog.querySelector('.city-asset-summary');
    const list = dialog.querySelector('.city-asset-list');
    picker.value = initialSeat;
    function showAssets() {
        const seat = Number(picker.value);
        const owned = game.lots.flatMap((lot, index) => lot?.owner === seat ? [index] : []);
        const focusedLot = list.contains(document.activeElement) ? document.activeElement.dataset.lot : undefined;
        summary.textContent = number(game.players[seat].cash) + ' tiền · ' + owned.length + ' tài sản';
        list.innerHTML = owned.length ? owned.map(index => {
            const tile = cityTiles[index];
            const lot = game.lots[index];
            const state = lot.mortgaged ? cityMortgageLabel(lot) : lot.level ? cityBuildingLabel(lot.level) : 'Đang sở hữu';
            return '<li><button type="button" data-lot="' + index + '"><span><b>' + tile.name + '</b><small>' + state +
                '</small></span><span class="city-asset-rent">Thuê ' + number(cityRent(game, index)) + '</span></button></li>';
        }).join('') : '<li class="city-asset-empty">Người chơi chưa có tài sản.</li>';
        if (focusedLot !== undefined) (list.querySelector('[data-lot="' + focusedLot + '"]') ?? picker).focus();
    }
    showAssets();
    picker.addEventListener('change', showAssets);
    list.addEventListener('click', event => {
        const lot = event.target.closest('[data-lot]');
        if (!lot) return;
        dialog.close();
        onSelect(Number(lot.dataset.lot));
    });
    dialog.showModal();
    return currentGame => {
        if (currentGame) game = currentGame;
        showAssets();
    };
}
