import { cityDecks } from './city-cards.js';

const land = (name, group, price, rent) => ({ name, group, price, rent, kind: 'land', build: Math.ceil(price / 100) * 30 });
const tile = (name, kind, amount = 0) => ({ name, kind, amount });
const transit = name => ({ name, kind: 'transit', price: 180, rent: 25 });
const service = name => ({ name, kind: 'service', price: 150 });

export const cityTiles = [
    tile('Khởi hành', 'start'), land('Phố Tre', 0, 80, 10), tile('Bưu thiếp', 'post'),
    land('Xóm Gốm', 0, 100, 14), tile('Thuế phố', 'tax', 100), transit('Ga Bình Minh'),
    land('Đường Lim', 1, 120, 18), land('Vườn Mây', 1, 140, 22),
    tile('Nhà tạm giữ', 'jail'), land('Phố Lụa', 2, 160, 26), service('Trạm Điện'),
    land('Chợ Hoa', 2, 180, 30), tile('Cơ hội', 'chance'), transit('Bến Sông'),
    land('Hồ Sen', 3, 200, 34), land('Bờ Kè', 3, 220, 38),
    tile('Công viên', 'park'), land('Đồi Sim', 4, 240, 42), tile('Bưu thiếp', 'post'),
    land('Dốc Thông', 4, 260, 46), service('Nhà máy Nước'), transit('Ga Chiều'),
    land('Bãi Ngọc', 5, 280, 50), land('Vịnh Lam', 5, 300, 54),
    tile('Vào trại', 'send'), land('Phố Đèn', 6, 320, 58), tile('Cơ hội', 'chance'),
    land('Quảng trường', 6, 340, 62), tile('Phí hạ tầng', 'tax', 75), transit('Bến Gió'),
    land('Đại lộ Sao', 7, 360, 68), land('Tháp Mây', 7, 400, 76)
];
export const cityLabels = { start: 'Nhận 200', tax: 'Nộp phí', jail: 'Thăm trại', park: 'Nghỉ chân', send: 'Vào trại', chance: 'Rút thẻ', post: 'Rút thẻ' };
export const groupColors = ['#a06b50', '#63a0ab', '#b96080', '#c98137', '#a3553e', '#bc9b35', '#559065', '#4b719e'];
const bailFee = 50;
const jailIndex = 8;
const startBonus = 200;
const fmt = value => value.toLocaleString('vi-VN');
const current = game => game.players[game.turn];

export function newCity(count) {
    return {
        players: Array.from({ length: count }, () => ({ cash: 1500, position: 0, jail: 0, passes: 0, out: false })),
        lots: cityTiles.map(item => item.price ? { owner: null, level: 0, mortgaged: false } : null),
        turn: 0, phase: 'roll', dice: [], doubles: 0, reroll: false, debt: null, auction: null,
        winner: null, message: '', event: null, drawnCard: null, travel: []
    };
}

function say(game, message) {
    game.message = message;
    game.event = { text: message };
}

function groupIndexes(index) {
    const lot = cityTiles[index];
    return lot.kind === 'land'
        ? cityTiles.flatMap((item, i) => item.group === lot.group ? [i] : [])
        : [index];
}

export function cityRent(game, index) {
    const lot = game.lots[index];
    if (!lot || lot.owner === null || lot.mortgaged) return 0;
    const item = cityTiles[index];
    if (item.kind === 'land') {
        if (lot.level) return item.rent * [0, 3, 5, 9, 13, 18][lot.level];
        const monopoly = groupIndexes(index).every(i => game.lots[i].owner === lot.owner);
        return item.rent * (monopoly ? 2 : 1);
    }
    const count = cityTiles.filter((tile, i) => tile.kind === item.kind && game.lots[i].owner === lot.owner).length;
    if (item.kind === 'transit') return item.rent * 2 ** (count - 1);
    return game.dice.reduce((sum, value) => sum + value, 0) * (count === 2 ? 10 : 4);
}

function transfer(game, amount, creditor) {
    current(game).cash -= amount;
    if (creditor !== null) game.players[creditor].cash += amount;
}

function charge(game, amount, creditor, reason, resume = 'end') {
    say(game, reason);
    if (current(game).cash >= amount) {
        transfer(game, amount, creditor);
        game.phase = resume;
    } else {
        game.debt = { amount, creditor, resume };
        game.phase = 'debt';
    }
}

function sendToJail(game, reason) {
    const player = current(game);
    game.travel.push({ seat: game.turn, from: player.position, to: jailIndex, distance: null });
    Object.assign(player, { position: jailIndex, jail: 1 });
    game.reroll = false;
    game.phase = 'end';
    say(game, reason + ' Bạn vào nhà tạm giữ.');
}

function move(game, distance, collect = true) {
    const player = current(game);
    const length = cityTiles.length;
    const target = player.position + distance;
    if (collect && distance > 0 && target >= length) player.cash += startBonus;
    const destination = ((target % length) + length) % length;
    if (distance !== 0) game.travel.push({ seat: game.turn, from: player.position, to: destination, distance });
    player.position = destination;
}

function recordCard(game, detail) {
    const { kind, title } = game.drawnCard;
    game.drawnCard.detail = detail;
    return (kind === 'chance' ? 'Cơ hội' : 'Bưu thiếp') + ' · ' + title + ' — ' + detail;
}

function moveByCard(game, distance, randomCard, detail) {
    move(game, distance);
    say(game, recordCard(game, detail));
    landOnTile(game, randomCard + 1);
}

function applyCard(game, kind, randomCard) {
    const deck = cityDecks[kind];
    const { title, story, effect, amount } = deck[randomCard % deck.length];
    const player = current(game);
    const totalTiles = cityTiles.length;
    game.drawnCard = { kind, title, story, detail: '' };

    switch (effect) {
        case 'start':
            move(game, totalTiles - player.position);
            say(game, recordCard(game, 'Về ô Khởi hành và nhận ' + startBonus + '.'));
            break;
        case 'jail':
            sendToJail(game, recordCard(game, 'Có giấy mời của phường.'));
            game.drawnCard.detail = 'Vào nhà tạm giữ.';
            break;
        case 'receive':
            player.cash += amount;
            say(game, recordCard(game, 'Nhận ' + amount + ' từ ngân hàng.'));
            break;
        case 'pay':
            charge(game, amount, null, recordCard(game, 'Nộp ' + amount + ' cho ngân hàng.'));
            break;
        case 'repair': {
            const cost = 25 + game.lots.reduce((sum, lot) => sum + (lot?.owner === game.turn ? lot.level * 15 : 0), 0);
            charge(game, cost, null, recordCard(game, 'Phí sửa chữa ' + cost + '.'));
            break;
        }
        case 'signs': {
            const cost = amount * game.lots.filter(lot => lot?.owner === game.turn).length;
            if (cost) charge(game, cost, null, recordCard(game, 'Nộp ' + cost + ' phí thay bảng hiệu.'));
            else say(game, recordCard(game, 'Bạn chưa sở hữu tài sản nào nên được miễn phí.'));
            break;
        }
        case 'neighbor': {
            let recipient = (game.turn + 1) % game.players.length;
            while (game.players[recipient].out) recipient = (recipient + 1) % game.players.length;
            charge(game, amount, recipient, recordCard(game, 'Trả ' + amount + ' cho người chơi ' + (recipient + 1) + '.'));
            break;
        }
        case 'offset':
            moveByCard(game, amount, randomCard, (amount < 0 ? 'Lùi ' : 'Tiến ') + Math.abs(amount) + ' ô.');
            break;
        case 'park': {
            const parkIndex = cityTiles.findIndex(tile => tile.kind === 'park');
            const distance = (parkIndex - player.position + totalTiles) % totalTiles;
            moveByCard(game, distance, randomCard, 'Di chuyển tới Công viên.');
            break;
        }
        case 'transit': {
            let distance = 1;
            while (cityTiles[(player.position + distance) % totalTiles].kind !== 'transit') distance++;
            moveByCard(game, distance, randomCard, 'Di chuyển tới ga hoặc bến kế tiếp.');
            break;
        }
        case 'pass':
            player.passes++;
            say(game, recordCard(game, 'Nhận một thẻ ra trại.'));
            break;
    }
}

function landOnTile(game, randomCard) {
    game.phase = 'end';
    const index = current(game).position;
    const item = cityTiles[index];
    const lot = game.lots[index];
    if (lot?.owner === null) {
        game.phase = 'buy';
        say(game, item.name + ' đang bán với giá ' + fmt(item.price) + '.');
    } else if (lot && lot.owner !== game.turn && !lot.mortgaged) {
        const amount = cityRent(game, index);
        charge(game, amount, lot.owner, 'Trả ' + fmt(amount) + ' tiền thuê tại ' + item.name + ' cho người chơi ' + (lot.owner + 1) + '.');
    } else if (item.kind === 'tax') {
        charge(game, item.amount, null, 'Nộp ' + item.amount + ' tại ô ' + item.name + '.');
    } else if (item.kind === 'chance' || item.kind === 'post') {
        applyCard(game, item.kind, randomCard);
    } else if (item.kind === 'send') {
        sendToJail(game, 'Dừng ở ô Vào trại.');
    } else {
        say(game, 'Dừng tại ' + item.name + '.');
    }
}

export function rollCity(game, dice, randomCard) {
    if (game.phase !== 'roll' || dice.length !== 2 ||
        dice.some(die => !Number.isInteger(die) || die < 1 || die > 6) ||
        !Number.isInteger(randomCard) || randomCard < 0) return false;
    game.drawnCard = null;
    game.travel = [];
    game.dice = dice;
    const player = current(game);
    const pair = dice[0] === dice[1];
    const distance = dice[0] + dice[1];
    if (player.jail) {
        game.reroll = false;
        if (!pair && player.jail < 3) {
            player.jail++;
            game.phase = 'end';
            say(game, 'Chưa ra đôi. Bạn chờ lượt sau để rời trại.');
            return true;
        }
        if (!pair) {
            charge(game, bailFee, null, 'Lần thử thứ ba. Nộp 50 để ra trại.', 'forced-exit');
            if (game.phase === 'debt') game.debt.randomCard = randomCard;
            else leaveAfterRoll(game, randomCard);
            return true;
        }
        player.jail = 0;
        say(game, 'Ra đôi và rời trại.');
    } else {
        game.doubles = pair ? game.doubles + 1 : 0;
        if (game.doubles === 3) {
            sendToJail(game, 'Tung đôi ba lần liên tiếp.');
            return true;
        }
        game.reroll = pair;
    }
    move(game, distance);
    landOnTile(game, randomCard);
    return true;
}

function leaveAfterRoll(game, randomCard) {
    current(game).jail = 0;
    move(game, game.dice[0] + game.dice[1]);
    landOnTile(game, randomCard);
}

export function leaveCityJail(game, usePass) {
    const player = current(game);
    if (game.phase !== 'roll' || !player.jail) return false;
    if (usePass) {
        if (!player.passes) return false;
        player.passes--;
        player.jail = 0;
        say(game, 'Đã dùng thẻ ra trại. Hãy tung xúc xắc.');
    } else if (player.cash >= bailFee) {
        player.cash -= bailFee;
        player.jail = 0;
        say(game, 'Đã nộp 50 để ra trại. Hãy tung xúc xắc.');
    } else {
        return false;
    }
    return true;
}

export function buyCity(game) {
    if (game.phase !== 'buy') return false;
    const index = current(game).position;
    const item = cityTiles[index];
    if (current(game).cash < item.price) return false;
    current(game).cash -= item.price;
    game.lots[index].owner = game.turn;
    game.phase = 'end';
    say(game, 'Đã mua ' + item.name + ' với giá ' + fmt(item.price) + '.');
    return true;
}

export function openAuction(game) {
    if (game.phase !== 'buy') return false;
    game.phase = 'auction';
    game.auction = {
        index: current(game).position, current: game.turn, leader: null, bid: 0,
        bidders: game.players.flatMap((player, seat) => player.out ? [] : [seat])
    };
    say(game, 'Đấu giá ' + cityTiles[game.auction.index].name + '.');
    return true;
}

export function bidCity(game, amount) {
    const auction = game.auction;
    if (game.phase !== 'auction' || !Number.isSafeInteger(amount) || amount < 0) return false;
    const bidder = auction.current;
    if (amount === 0) {
        auction.bidders = auction.bidders.filter(seat => seat !== bidder);
    } else {
        if (amount < auction.bid + 10 || amount > game.players[bidder].cash) return false;
        auction.bid = amount;
        auction.leader = bidder;
    }

    const remaining = auction.bidders.filter(seat => seat !== auction.leader);
    if (remaining.length) {
        auction.current = remaining.find(seat => seat > bidder) ?? remaining[0];
        return true;
    }
    const name = cityTiles[auction.index].name;
    if (auction.leader !== null) {
        game.players[auction.leader].cash -= auction.bid;
        game.lots[auction.index].owner = auction.leader;
        say(game, 'Người chơi ' + (auction.leader + 1) + ' thắng đấu giá ' + name + ' với giá ' + fmt(auction.bid) + '.');
    } else {
        say(game, 'Đấu giá kết thúc. ' + name + ' vẫn thuộc ngân hàng.');
    }
    game.auction = null;
    game.phase = 'end';
    return true;
}

export function cityManagement(game, index) {
    const lot = game.lots[index];
    if (!lot || lot.owner !== game.turn || !['roll', 'buy', 'end', 'debt'].includes(game.phase)) return {};
    const item = cityTiles[index];
    const group = groupIndexes(index).map(i => game.lots[i]);
    const canBuild = item.kind === 'land' && group.every(other => other.owner === game.turn && !other.mortgaged);
    const equity = Math.floor(item.price / 2);
    return {
        build: game.phase !== 'debt' && canBuild && lot.level < 5 && current(game).cash >= item.build &&
            lot.level === Math.min(...group.map(other => other.level)) ? item.build : 0,
        sell: lot.level && lot.level === Math.max(...group.map(other => other.level)) ? Math.floor(item.build / 2) : 0,
        mortgage: !lot.mortgaged && group.every(other => !other.level) ? equity : 0,
        redeem: game.phase !== 'debt' && lot.mortgaged && current(game).cash >= Math.ceil(equity * 1.1) ? Math.ceil(equity * 1.1) : 0
    };
}

export function manageCity(game, index, operation) {
    const price = cityManagement(game, index)[operation];
    if (!Number.isInteger(price) || price <= 0) return false;
    const lot = game.lots[index];
    const player = current(game);
    const labels = { build: 'Xây công trình', sell: 'Bán công trình', mortgage: 'Thế chấp', redeem: 'Chuộc lại' };
    switch (operation) {
        case 'build': lot.level++; player.cash -= price; break;
        case 'sell': lot.level--; player.cash += price; break;
        case 'mortgage': lot.mortgaged = true; player.cash += price; break;
        case 'redeem': lot.mortgaged = false; player.cash -= price; break;
    }
    say(game, labels[operation] + ' tại ' + cityTiles[index].name + '.');
    return true;
}

export function tradableCity(game, seat) {
    return game.lots.flatMap((lot, index) => lot?.owner === seat && !lot.mortgaged &&
        groupIndexes(index).every(i => !game.lots[i].level) ? [index] : []);
}

export function validTrade(game, offer) {
    if (!['roll', 'buy', 'end', 'debt'].includes(game.phase) || !offer || !Number.isInteger(offer.partner) || offer.partner === game.turn) return false;
    const other = game.players[offer.partner];
    if (!other || other.out || !Number.isSafeInteger(offer.cash) || !Number.isSafeInteger(offer.receiveCash) ||
        offer.cash < 0 || offer.receiveCash < 0 || current(game).cash < offer.cash || other.cash < offer.receiveCash) return false;
    if (offer.lot !== -1 && !tradableCity(game, game.turn).includes(offer.lot)) return false;
    if (offer.receiveLot !== -1 && !tradableCity(game, offer.partner).includes(offer.receiveLot)) return false;
    return offer.cash > 0 || offer.receiveCash > 0 || offer.lot !== -1 || offer.receiveLot !== -1;
}

export function tradeCity(game, offer) {
    if (!validTrade(game, offer)) return false;
    current(game).cash += offer.receiveCash - offer.cash;
    game.players[offer.partner].cash += offer.cash - offer.receiveCash;
    if (offer.lot !== -1) game.lots[offer.lot].owner = offer.partner;
    if (offer.receiveLot !== -1) game.lots[offer.receiveLot].owner = game.turn;
    say(game, 'Đã giao dịch với người chơi ' + (offer.partner + 1) + '.');
    return true;
}

export function settleCity(game) {
    if (game.phase !== 'debt' || current(game).cash < game.debt.amount) return false;
    const { amount, creditor, resume, randomCard } = game.debt;
    transfer(game, amount, creditor);
    game.debt = null;
    game.phase = resume;
    say(game, 'Đã thanh toán ' + fmt(amount) + '.');
    if (resume === 'forced-exit') {
        game.travel = [];
        leaveAfterRoll(game, randomCard);
    }
    return true;
}

export function advanceCityTurn(game) {
    if (game.phase !== 'end') return false;
    const keepTurn = game.reroll;
    if (!keepTurn) {
        do game.turn = (game.turn + 1) % game.players.length;
        while (current(game).out);
        game.doubles = 0;
    }
    game.phase = 'roll';
    game.drawnCard = null;
    game.dice = [];
    game.reroll = false;
    game.message = keepTurn ? 'Bạn ra đôi và được tung tiếp.' : '';
    return true;
}

export function bankruptCity(game) {
    if (game.phase !== 'debt' || current(game).cash >= game.debt.amount) return false;
    const creditor = game.debt.creditor;
    const player = current(game);
    for (const [index, lot] of game.lots.entries()) {
        if (lot?.owner !== game.turn) continue;
        player.cash += lot.level * Math.floor(cityTiles[index].build / 2 || 0);
        lot.owner = creditor;
        lot.level = 0;
        if (creditor === null) lot.mortgaged = false;
    }
    if (creditor !== null) game.players[creditor].passes += player.passes;
    transfer(game, player.cash, creditor);
    player.out = true;
    game.debt = null;
    game.reroll = false;
    const active = game.players.flatMap((entry, seat) => entry.out ? [] : [seat]);
    const description = 'Người chơi ' + (game.turn + 1) + ' đã phá sản.';
    if (active.length === 1) {
        game.winner = active[0];
        game.phase = 'over';
        say(game, description + ' Người chơi còn lại thắng.');
    } else {
        game.phase = 'end';
        say(game, description);
    }
    return true;
}

