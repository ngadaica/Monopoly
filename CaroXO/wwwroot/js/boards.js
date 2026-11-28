import { caroSize } from './caro.js';
import { teamNames, horseTrack, homeTracks, bases, safeHorse, horseIndex, horseFinish, legalHorses } from './horse.js?v=3';
import { cityTiles, cityLabels, groupColors, cityRent, cityManagement, tradableCity } from './city.js?v=4';
import { cityPoint } from './city-layout.js';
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
const tag = document.querySelector('#turn-tag');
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
    (options.value === undefined ? '' : ' data-value="' + options.value + '"') + (options.disabled ? ' disabled' : '') + '>' + (options.icon ? cityIcon(options.icon) : '') + label + '</button>';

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

export function renderCaro(game, allowed) {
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
    const title = game.result === 'draw' ? 'Hòa cờ' : game.result ? game.result + ' thắng' : 'Quân ' + game.player;
    const text = game.result === 'draw' ? 'Bàn cờ đã kín.' : game.result ? 'Đã nối đúng năm quân.' :
        allowed ? 'Chọn một ô trống để đánh.' : 'Đang chờ người chơi còn lại.';
    renderStatus(title, text, Boolean(game.result));
    info.innerHTML = '<div class="player-list">' + ['X', 'O'].map((mark, i) => (
        '<div class="player-row team-' + i + (game.player === mark ? ' active' : '') +
        '"><span class="chip">' + mark + '</span><b>Quân ' + mark + '</b></div>'
    )).join('') + '</div>';
    actions.innerHTML = action('undo', 'Hoàn tác', { light: true, disabled: !allowed || !game.history.length });
    extra.innerHTML = '';
}

function pawn(piece, team, enabled) {
    return '<button type="button" class="pawn team-' + team + (enabled ? ' legal' : '') + '" data-action="horse" data-value="' + piece +
        '" aria-label="Ngựa ' + teamNames[team] + ' số ' + (piece + 1) + '"' + (enabled ? '' : ' disabled') + '>' + horsePawn + '<span class="horse-pawn-number" aria-hidden="true">' + (piece + 1) + '</span></button>';
}
const boardPosition = ([row, col]) => 'grid-area:' + (row + 1) + '/' + (col + 1);

export function renderHorse(game, allowed) {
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
    const name = 'Đội ' + teamNames[game.teams[finished ? game.winner : game.turn]];
    const status = game.phase === 'choose' && !allowed ? name + ' đang chọn quân để di chuyển.' :
        game.message || (allowed ? 'Tung xúc xắc để bắt đầu lượt.' : 'Đang chờ người chơi còn lại.');
    renderStatus(finished ? name + ' thắng' : name, status, finished);
    info.innerHTML = dice(game.die ? [game.die] : []) + '<div class="player-list">' + game.teams.map((team, player) =>
        '<div class="player-row team-' + team + (game.turn === player ? ' active' : '') +
        '"><span class="horse-team-piece">' + horsePawn + '</span><b>Đội ' + teamNames[team] + '</b><span>' +
        game.horses[player].filter(step => step === horseFinish).length + '/4 về chuồng</span></div>').join('') + '</div>';
    actions.innerHTML = game.phase === 'roll' ? action('roll', 'Tung xúc xắc', { disabled: !allowed }) : '';
    extra.innerHTML = '';
}

function cityPropertyArt(tile, lot) {
    if (lot?.level) return cityArt(lot.level === 5 ? 'hotel' : 'house');
    return cityArt(tile.kind === 'send' ? 'jail' : tile.kind);
}

function cityPlayerIcon(seat, className, title = 'Người chơi ' + (seat + 1)) {
    return '<span class="' + className + ' team-' + seat + '" title="' + title + '" aria-hidden="true">' +
        cityArt(cityPlayerPieces[seat]) + '</span>';
}

function cityBuildingLabel(level) {
    return level === 5 ? 'Khách sạn' : level + ' nhà';
}

function cityBoard(game, selected) {
    return cityTiles.map((tile, index) => {
        const lot = game.lots[index];
        const seats = game.players.flatMap((player, seat) => !player.out && player.position === index ? [seat] : []);
        const tokens = seats.map(seat => cityPlayerIcon(seat, 'city-token')).join('');
        const owner = lot?.owner != null ? cityPlayerIcon(lot.owner, 'city-owner', 'Chủ sở hữu: Người chơi ' + (lot.owner + 1)) : '';
        const detail = lot?.mortgaged ? 'Thế chấp' : lot?.level ? cityBuildingLabel(lot.level) :
            lot?.owner != null ? 'Đã mua' : tile.price ? number(tile.price) : cityLabels[tile.kind];
        const icon = cityPropertyArt(tile, lot);
        const count = lot?.level > 1 && lot.level < 5 ? '<span class="city-house-count">×' + lot.level + '</span>' : '';
        const description = [tile.name, detail, lot?.owner != null ? 'Chủ đất người chơi ' + (lot.owner + 1) : '',
            ...seats.map(seat => 'Có người chơi ' + (seat + 1))].filter(Boolean).join(', ');
        return '<button type="button" class="city-cell tile-' + tile.kind + (tile.group === undefined ? '' : ' has-group') +
            (lot?.level === 5 ? ' has-hotel' : lot?.level ? ' has-houses' : '') + (lot?.mortgaged ? ' is-mortgaged' : '') + '" data-action="tile" data-value="' + index +
            '" aria-pressed="' + (selected === index) + '" aria-label="' + description + '" style="' + boardPosition(cityPoint(index)) +
            ';--group:' + (groupColors[tile.group] || 'transparent') + '"><span class="city-tile-header"><span class="city-tile-symbol">' +
            icon + count + '</span>' + owner + '</span><span class="city-name">' + tile.name + '</span><small>' + detail + '</small>' +
            (tokens ? '<span class="city-pawns" style="--token-count:' + seats.length + '">' + tokens + '</span>' : '') + '</button>';
    }).join('') + '<div class="city-center">' + cityArt('district') + '<strong>Phố Việt</strong><small>Bàn cờ tỷ phú</small></div>';
}

function cityActions(game, allowed, tradeOffer) {
    if (tradeOffer) return action('trade-answer', 'Đồng ý', { value: 1, disabled: !allowed }) +
        action('trade-answer', 'Từ chối', { value: 0, disabled: !allowed, light: true });
    const player = game.players[game.turn];
    const make = (name, label, options = {}) => action(name, label, { ...options, disabled: !allowed || options.disabled });
    const trade = ['roll', 'buy', 'end', 'debt'].includes(game.phase) ? make('trade', 'Giao dịch', { light: true }) : '';
    switch (game.phase) {
        case 'roll': return make('roll', 'Tung xúc xắc') + (player.jail ?
            make('jail', 'Nộp 50 để ra trại', { value: 0, light: true, disabled: player.cash < 50 }) +
            (player.passes ? make('jail', 'Dùng thẻ ra trại', { value: 1, light: true }) : '') : '') + trade;
        case 'buy': return make('buy', 'Mua · ' + number(cityTiles[player.position].price), { icon: cityTiles[player.position].kind, disabled: player.cash < cityTiles[player.position].price }) +
            make('auction', 'Đưa ra đấu giá', { light: true }) + trade;
        case 'auction': {
            const auction = game.auction;
            const bid = auction.bid + 10;
            const cash = game.players[auction.current].cash;
            return '<div class="auction-details"><h3>Đấu giá · ' + cityTiles[auction.index].name + '</h3><p>Giá hiện tại ' +
                number(auction.bid) + (auction.leader === null ? '' : ' · Người chơi ' + (auction.leader + 1)) + '</p></div>' +
                make('bid', 'Đặt giá ' + number(bid), { value: bid, disabled: cash < bid }) +
                make('bid', 'Bỏ đấu giá', { value: 0, light: true });
        }
        case 'debt': return make('settle', 'Thanh toán · ' + number(game.debt.amount), { disabled: player.cash < game.debt.amount }) +
            make('bankrupt', 'Tuyên bố phá sản', { light: true, disabled: player.cash >= game.debt.amount }) + trade;
        default: return '';
    }
}

function cityDetails(game, index, allowed) {
    const item = cityTiles[index];
    const lot = game.lots[index];
    let detail = item.price ? 'Giá mua ' + number(item.price) : cityLabels[item.kind];
    if (lot?.owner != null) detail = lot.mortgaged ? 'Đang thế chấp' :
        'Tiền thuê ' + number(cityRent(game, index)) + (lot.level ? ' · ' + cityBuildingLabel(lot.level) : '');
    const options = cityManagement(game, index);
    const labels = { build: lot?.level === 4 ? 'Xây khách sạn' : 'Xây nhà', sell: 'Bán công trình', mortgage: 'Thế chấp', redeem: 'Chuộc' };
    const icons = { build: lot?.level === 4 ? 'hotel' : 'build', sell: lot?.level === 5 ? 'hotel' : 'house' };
    const tileIcon = cityPropertyArt(item, lot);
    const owner = lot?.owner == null ? '' : '<p class="city-detail-owner">' +
        cityPlayerIcon(lot.owner, 'city-owner') + '<span>Chủ sở hữu · Người chơi ' + (lot.owner + 1) + '</span></p>';
    return '<section class="tile-details"><h3>' + tileIcon + item.name + '</h3>' + owner + '<p>' + detail + '</p>' +
        Object.entries(options).filter(([, price]) => price > 0).map(([key, price]) =>
            action('manage', labels[key] + ' · ' + number(price), { value: key, icon: icons[key], light: true, disabled: !allowed })).join('') + '</section>';
}

export function describeTrade(offer) {
    const describe = (cash, lot) => [cash ? number(cash) + ' tiền' : '', lot >= 0 ? cityTiles[lot].name : ''].filter(Boolean).join(' và ') || 'không kèm tài sản';
    return 'Người đề nghị gửi ' + describe(offer.cash, offer.lot) + ' và nhận ' + describe(offer.receiveCash, offer.receiveLot) + '.';
}

export function renderCity(game, selected, allowed, tradeOffer) {
    frame.setAttribute('aria-label', 'Bàn cờ tỷ phú Phố Việt');
    board.className = 'board-city';
    board.innerHTML = cityBoard(game, selected);
    const finished = game.phase === 'over';
    const seat = tradeOffer?.partner ?? (game.phase === 'auction' ? game.auction.current : game.turn);
    renderStatus('Người chơi ' + ((finished ? game.winner : seat) + 1) + (finished ? ' thắng' : ''),
        tradeOffer ? describeTrade(tradeOffer) : game.message || (allowed ? 'Tung hai xúc xắc để đi.' : 'Đang chờ người chơi còn lại.'), finished);
    info.innerHTML = dice(game.dice) + '<div class="player-list">' + game.players.map((player, i) =>
        '<div class="player-row team-' + i + (seat === i ? ' active' : '') + '">' + cityPlayerIcon(i, 'city-player-chip') +
        '<b>Người chơi ' + (i + 1) + '</b><span>' + (player.out ? 'Phá sản' : number(player.cash)) + '</span></div>').join('') + '</div>';
    actions.innerHTML = cityActions(game, allowed, tradeOffer);
    extra.innerHTML = cityDetails(game, selected, allowed && !tradeOffer);
}

export function setupTradeForm(game, dialog, onOffer) {
    const partners = game.players.flatMap((player, seat) => !player.out && seat !== game.turn ? [seat] : []);
    const options = seat => '<option value="-1">Không chọn</option>' + tradableCity(game, seat).map(index =>
        '<option value="' + index + '">' + cityTiles[index].name + '</option>').join('');
    dialog.innerHTML = '<div class="dialog-head"><h2 id="trade-title">Đề nghị giao dịch</h2>' +
        '<form method="dialog"><button class="icon-button" aria-label="Đóng">×</button></form></div>' +
        '<form class="trade-form"><label>Gửi cho<select name="partner">' + partners.map(i => '<option value="' + i +
        '">Người chơi ' + (i + 1) + '</option>').join('') +
        '</select></label><div class="trade-grid"><label>Tiền gửi<input name="cash" type="number" min="0" max="' + game.players[game.turn].cash +
        '" value="0" required></label><label>Tiền nhận<input name="receiveCash" type="number" min="0" value="0" required></label>' +
        '<label>Tài sản gửi<select name="lot">' + options(game.turn) + '</select></label>' +
        '<label>Tài sản nhận<select name="receiveLot"></select></label></div>' +
        '<p class="trade-error" role="alert"></p><button class="button">Gửi đề nghị</button></form>';
    const form = dialog.querySelector('.trade-form');
    const updatePartner = () => {
        const seat = Number(form.elements.partner.value);
        form.elements.receiveLot.innerHTML = options(seat);
        form.elements.receiveCash.max = game.players[seat].cash;
    };
    updatePartner();
    form.elements.partner.addEventListener('change', updatePartner);
    form.addEventListener('submit', event => {
        event.preventDefault();
        const offer = Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, Number(value)]));
        if (onOffer(offer)) dialog.close();
        else form.querySelector('.trade-error').textContent = 'Kiểm tra số tiền và chọn tài sản hoặc tiền để giao dịch.';
    });
    dialog.showModal();
}
