import { cityDecks, rogueCards } from './city-cards.js';
import {
    cityArsonist, cityGhost, cityCharacters, cityItems, cityTraits, cityWorlds, cityMissions, cityUpgrades, cityDuration, cityDraftDuration, cityDraftMinutes,
    cityRandom, cityShuffle, cityStat, draftOptions, missionOptions, newCityRun, restockCityShop
} from './city-roguelite.js';
import {
    applyCityCoreAction, coreAfterStart, coreAuctionWinner, coreBailPaid, coreBeforeArrival,
    coreAcquired, coreCanShop, coreChoices, coreDraftEligible, coreEndTurn, coreEventAction,
    coreGuaranteeLoan, coreInfrastructureRentBonus, coreStopDistance, hasCityCore,
    coreForecast, coreMissionBonus, coreOnCardTile, coreProgress, corePromoteItem, corePurchased,
    coreRailArrival, coreRentOffer, coreRentPaid, coreRollOptions, coreTrade,
    coreTradeCondition, coreTurnBills, offerCoreChance, startCoreAuction
} from './city-core-rules.js';

const land = (name, group, price, rent) => ({ name, group, price, rent, kind: 'land', build: Math.ceil(price / 100) * 30 });
const tile = (name, kind, amount = 0) => ({ name, kind, amount });
const transit = name => ({ name, kind: 'transit', price: 180, rent: 25 });
const service = name => ({ name, kind: 'service', price: 150 });

export const cityTiles = [
    tile('Khởi hành', 'start'), land('Phố Tre', 0, 80, 10), tile('Khí vận', 'post'),
    land('Xóm Gốm', 0, 100, 14), tile('Thuế phố', 'tax', 100), transit('Ga Bình Minh'),
    land('Đường Lim', 1, 120, 18), tile('Cơ hội', 'chance'),
    land('Dốc Cau', 1, 130, 20), land('Vườn Mây', 1, 140, 22),
    tile('Nhà tạm giữ', 'jail'), land('Phố Lụa', 2, 160, 26), service('Trạm Điện'),
    land('Ngõ Trúc', 2, 170, 28), land('Chợ Hoa', 2, 180, 30), tile('Cơ hội', 'chance'),
    transit('Bến Sông'), land('Hồ Sen', 3, 200, 34), land('Đường Ven Hồ', 3, 210, 36), land('Bờ Kè', 3, 220, 38),
    tile('Công viên', 'park'), land('Đồi Sim', 4, 240, 42), tile('Khí vận', 'post'),
    land('Phố Mơ', 4, 250, 44), land('Dốc Thông', 4, 260, 46), service('Nhà máy Nước'), transit('Ga Chiều'),
    land('Bãi Ngọc', 5, 280, 50), land('Đường San Hô', 5, 290, 52), land('Vịnh Lam', 5, 300, 54),
    tile('Vào trại', 'send'), land('Phố Đèn', 6, 320, 58), tile('Cơ hội', 'chance'),
    land('Phố Gió', 6, 330, 60), land('Quảng trường', 6, 340, 62), tile('Phí hạ tầng', 'tax', 75), transit('Bến Gió'),
    land('Đại lộ Sao', 7, 360, 68), tile('Khí vận', 'post'), land('Tháp Mây', 7, 400, 76)
];
export const cityLabels = { start: 'Nhận 200', tax: 'Nộp phí', jail: 'Thăm trại', park: 'Nghỉ chân', send: 'Vào trại', chance: 'Rút thẻ', post: 'Rút thẻ' };
export const groupColors = ['#a06b50', '#63a0ab', '#b96080', '#c98137', '#a3553e', '#bc9b35', '#559065', '#4b719e'];
const bailFee = 50;
const jailIndex = cityTiles.findIndex(tile => tile.kind === 'jail');
const startBonus = 200;
const fmt = value => value.toLocaleString('vi-VN');
const current = game => game.players[game.turn];

export function newCity(count, roguelite = false, seed = 1, sharedScreen = false) {
    const game = {
        seed: (seed >>> 0) || 1,
        players: Array.from({ length: count }, () => ({ cash: 1500, position: 0, jail: 0, passes: 0, heldCards: [], out: false })),
        lots: cityTiles.map(item => item.price ? { owner: null, level: 0, mortgaged: false } : null),
        turn: 0, phase: 'roll', dice: [], doubles: 0, reroll: false, debt: null, auction: null, payments: null,
        winner: null, message: '', event: null, drawnCard: null, drawnCards: [], travel: [], tradeOffer: null
    };
    game.decks = {
        chance: cityShuffle(game, Array.from({ length: cityDecks.chance.length + (roguelite ? rogueCards.length : 0) }, (_, id) => id)),
        post: cityShuffle(game, cityDecks.post.map((_, id) => id))
    };
    if (roguelite) {
        newCityRun(game);
        game.run.sharedScreen = sharedScreen;
    }
    return game;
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

export function cityRent(game, index, rule, visitor = null) {
    const lot = game.lots[index];
    if (!lot || lot.owner === null || lot.mortgaged || lot.frozenUntil > game.run?.round) return 0;
    const item = cityTiles[index];
    const count = cityTiles.filter((tile, i) => tile.kind === item.kind && game.lots[i]?.owner === lot.owner).length;
    let rent;
    if (item.kind === 'land') {
        const monopoly = groupIndexes(index).every(i => game.lots[i].owner === lot.owner);
        rent = item.rent * (lot.level ? [0, 3, 5, 9, 13, 18][lot.level] : monopoly ? 2 : 1);
    } else if (item.kind === 'transit') {
        rent = item.rent * 2 ** (count - 1) * (rule === 'transit' ? 2 : 1);
    } else {
        const sum = rule === 'utility' || (visitor !== null && !game.dice.length)
            ? 2 + cityRandom(game, 6) + cityRandom(game, 6)
            : game.dice.reduce((total, value) => total + value, 0);
        rent = sum * (rule === 'utility' || count === 2 ? 10 : 4);
    }
    rent *= 1 + (cityStat(game, lot.owner, item.kind === 'land' ? 'rent' : item.kind) + (cityTraits[lot.trait]?.rent ?? 0)) / 100;
    if (visitor !== null) rent *= 1 - Math.min(65, cityStat(game, visitor, 'guard')) / 100;
    return Math.max(0, Math.round(rent * [1, 1.15, 1.35, 1.55][game.run?.stage ?? 0])) +
        coreInfrastructureRentBonus(game, lot.owner, item.kind, cityTiles);
}

function transfer(game, amount, creditor, rent = false, meta = null, bankCredit = 0) {
    current(game).cash -= amount;
    if (creditor !== null) {
        const recipient = game.players[creditor];
        const received = amount + bankCredit;
        recipient.cash += received;
        if (rent && recipient.run) {
            recipient.run.rents += received;
            if (meta && received > 0) coreRentPaid(game, game.turn, creditor, { ...meta, userAmount: amount, received }, coreApi);
            coreEventAction(game, 'rent-pay');
        }
    }
}

function charge(game, amount, creditor, reason, resume = 'end', rent = false, meta = null, bankCredit = 0, guaranteeDue = false) {
    const player = current(game);
    if (amount > player.cash && player.run?.policy) {
        const covered = Math.min(amount - player.cash, 200);
        player.run.policy = false;
        player.cash += covered;
        reason += ' Bảo hiểm chi ' + covered + '.';
    }
    const loan = guaranteeDue ? 0 : coreGuaranteeLoan(player, amount - player.cash);
    if (loan) reason += ' Bảo lãnh khoản thuê cho vay ' + fmt(loan) + '.';
    say(game, reason);
    if (player.cash >= amount) {
        transfer(game, amount, creditor, rent, meta, bankCredit);
        game.phase = resume;
    } else {
        game.debt = { amount, creditor, resume, rent, meta, bankCredit };
        game.phase = 'debt';
    }
}

function sendToJail(game, reason) {
    const player = current(game);
    game.travel.push({ seat: game.turn, from: player.position, to: jailIndex, distance: null });
    collectCitySpirit(game, player.position, 0, jailIndex);
    Object.assign(player, { position: jailIndex, jail: 1 });
    if (player.run) player.run.arrests++;
    game.reroll = false;
    game.phase = 'end';
    say(game, reason + ' Bạn vào nhà tạm giữ.');
}

function move(game, distance, collect = true) {
    const player = current(game);
    const length = cityTiles.length;
    const planned = distance;
    distance = coreStopDistance(game, player.position, distance, length);
    const target = player.position + distance;
    if (collect && distance > 0 && target >= length) {
        player.cash += startBonus + cityStat(game, game.turn, 'start');
        if (player.run) {
            player.run.laps++;
            if (cityUnderdog(game, game.turn)) player.cash += 50;
            coreAfterStart(game);
            coreEventAction(game, 'start');
        }
    }
    const destination = ((target % length) + length) % length;
    if (distance !== 0) {
        game.travel.push({ seat: game.turn, from: player.position, to: destination, distance });
        collectCitySpirit(game, player.position, distance, destination);
    }
    player.position = destination;
    return distance === planned;
}

function collectCitySpirit(game, from, distance, destination) {
    if (!game.run) return;
    const length = cityTiles.length;
    for (const [seat, player] of game.players.entries()) {
        const run = player.run;
        if (seat === game.turn || player.out || run.character !== cityGhost || run.spiritRound === game.run.round) continue;
        const steps = ((player.position - from) * Math.sign(distance) + length) % length;
        if (player.position !== destination && !(steps > 0 && steps <= Math.abs(distance))) continue;
        run.spirit = Math.min(3, (run.spirit ?? 0) + 1);
        run.spiritRound = game.run.round;
    }
}

function resolveCardPayments(game) {
    const payments = game.payments;
    while (payments.queue.length) {
        const { from, to, amount } = payments.queue.shift();
        if (game.players[from].out || game.players[to].out) continue;
        game.turn = from;
        charge(game, amount, to, payments.reason, 'card-payments');
        if (game.phase === 'debt') return;
    }
    game.turn = payments.owner;
    if (current(game).out) game.reroll = false;
    game.phase = 'end';
    game.payments = null;
}

function recordCard(game, detail) {
    const { kind, title } = game.drawnCard;
    game.drawnCard.detail = detail;
    return (kind === 'chance' ? 'Cơ hội' : 'Khí vận') + ' · ' + title + ' — ' + detail;
}

function moveByCard(game, distance, detail, rule) {
    say(game, recordCard(game, detail));
    const reachedDestination = move(game, distance);
    landOnTile(game, reachedDestination ? rule : undefined);
}

function forwardTo(game, index) {
    return (index - current(game).position + cityTiles.length) % cityTiles.length;
}

function nearest(game, kind) {
    let distance = 1;
    while (cityTiles[(current(game).position + distance) % cityTiles.length].kind !== kind) distance++;
    return distance;
}

function applyCard(game, kind, chosen) {
    const deck = game.decks[kind];
    if ((chosen === undefined && !deck.length) || game.drawnCards.length >= cityDecks.chance.length + rogueCards.length + cityDecks.post.length) return;
    const id = chosen ?? deck.shift();
    const entry = cityDecks[kind][id] ?? rogueCards[id - cityDecks.chance.length];
    if (chosen === undefined && offerCoreChance(game, kind, id, entry)) return;
    const { title, story, effect, amount, extra } = entry;
    const player = current(game);
    if (kind === 'chance') {
        player.cash += cityStat(game, game.turn, 'chance');
        coreEventAction(game, 'chance');
    }
    game.drawnCard = { kind, title, story, detail: '' };
    game.drawnCards.push(game.drawnCard);
    if (effect !== 'pass') deck.push(id);
    const announce = detail => say(game, recordCard(game, detail));

    switch (effect) {
        case 'start':
            moveByCard(game, cityTiles.length - player.position, 'Về ô Khởi hành và nhận tiền.');
            break;
        case 'jail':
            sendToJail(game, recordCard(game, 'Vào nhà tạm giữ.'));
            break;
        case 'receive':
            player.cash += amount;
            announce('Nhận ' + amount + ' từ ngân hàng.');
            break;
        case 'pay':
            charge(game, amount, null, recordCard(game, 'Nộp ' + amount + ' cho ngân hàng.'));
            break;
        case 'repair': {
            const cost = game.lots.reduce((sum, lot) =>
                sum + (lot?.owner === game.turn ? (lot.level === 5 ? extra : lot.level * amount) : 0), 0);
            charge(game, cost, null, recordCard(game, 'Phí sửa chữa ' + cost + '.'));
            break;
        }
        case 'pay-each':
        case 'collect-each': {
            const owner = game.turn;
            const collect = effect === 'collect-each';
            const reason = recordCard(game, (collect ? 'Nhận ' : 'Trả ') + amount + (collect ? ' từ' : ' cho') + ' mỗi đối thủ.');
            const queue = game.players.flatMap((entry, seat) => entry.out || seat === owner ? [] :
                [{ from: collect ? seat : owner, to: collect ? owner : seat, amount }]);
            game.payments = { owner, reason, queue };
            say(game, reason);
            resolveCardPayments(game);
            break;
        }
        case 'offset':
            moveByCard(game, amount, (amount < 0 ? 'Lùi ' : 'Tiến ') + Math.abs(amount) + ' ô.');
            break;
        case 'destination':
            moveByCard(game, forwardTo(game, amount), 'Di chuyển tới ' + cityTiles[amount].name + '.');
            break;
        case 'station':
        case 'transit':
            moveByCard(game, nearest(game, 'transit'), effect === 'transit'
                ? 'Đến ga kế tiếp. Tiền thuê của đối thủ được tính gấp đôi.' : 'Đến ga kế tiếp.', effect);
            break;
        case 'utility':
            moveByCard(game, nearest(game, 'service'), 'Đến trạm kế tiếp. Nếu có chủ, tung riêng để tính tiền thuê.', effect);
            break;
        case 'pass':
            player.heldCards.push({ kind, id });
            player.passes = player.heldCards.length;
            announce('Giữ thẻ miễn phí ra tù.');
            break;
        case 'holdings': {
            const cash = amount * game.lots.filter(lot => lot?.owner === game.turn).length;
            player.cash += cash;
            announce('Nhận ' + cash + ' từ các tài sản đang sở hữu.');
            break;
        }
        case 'item': {
            const id = cityItems.findIndex(item => item.id === amount);
            if (coreCanShop(player)) {
                player.run.items.push(id);
                announce('Nhận ' + cityItems[id].name + '.');
            } else announce('Túi vật phẩm đã đầy.');
            break;
        }
        case 'upgrade':
            player.run.refreshes = 1;
            announce('Bạn nhận một vé Roll lõi.');
            break;
        case 'refresh':
            player.cash += amount;
            player.run.refreshes = 1;
            announce('Nhận ' + amount + ' và một vé Roll lõi.');
            break;
        case 'quake':
        case 'freeze': {
            let target = -1;
            for (const [index, lot] of game.lots.entries()) {
                if (lot?.owner !== game.turn || (effect === 'quake' && !lot.level)) continue;
                const value = i => effect === 'quake' ? cityTiles[i].build * game.lots[i].level : cityTiles[i].price;
                if (target < 0 || value(index) > value(target)) target = index;
            }
            if (target < 0) announce('Bạn chưa có tài sản phù hợp.');
            else {
                if (effect === 'quake') game.lots[target].level--;
                else game.lots[target].frozenUntil = game.run.round + 2;
                announce(cityTiles[target].name + (effect === 'quake' ? ' giảm một cấp công trình.' : ' tạm ngừng thu tiền thuê.'));
            }
            break;
        }
    }
}

function payCoreRent(game, rent) {
    const amount = rent.amount - rent.cover;
    const reason = rent.message + 'Trả ' + fmt(amount) + ' tiền thuê tại ' + cityTiles[rent.index].name +
        ' cho người chơi ' + (rent.owner + 1) + '.' + (rent.cover ? ' Ngân hàng bù ' + rent.cover + '.' : '');
    charge(game, amount, rent.owner, reason, 'end', true, rent, rent.cover);
}

function landOnTile(game, rule) {
    if (coreBeforeArrival(game, rule)) return;
    game.phase = 'end';
    const index = current(game).position;
    const item = cityTiles[index];
    const lot = game.lots[index];
    if (lot?.owner === null) {
        game.phase = 'buy';
        say(game, item.name + ' đang bán với giá ' + fmt(cityPurchasePrice(game, index)) + '.');
    } else if (lot && lot.owner !== game.turn && !lot.mortgaged) {
        const player = current(game);
        let amount = cityRent(game, index, rule, game.turn);
        let bounty = '';
        if (amount && player.run && player.run.bountyRound !== game.run.round && cityUnderdog(game, game.turn) &&
            game.players.every((entry, seat) => entry.out || cityNetWorth(game, seat) <= cityNetWorth(game, lot.owner))) {
            player.cash += 150;
            player.run.bountyRound = game.run.round;
            bounty = 'Nhận thưởng truy nã 150. ';
        }
        if (amount && player.run?.insurance) {
            amount = Math.ceil(amount / 2);
            player.run.insurance = false;
        }
        coreRentOffer(game, index, lot.owner, amount, bounty, coreApi);
    } else if (item.kind === 'tax') {
        const amount = item.amount + (game.run?.stage ?? 0) * 25;
        charge(game, amount, null, 'Nộp ' + amount + ' tại ô ' + item.name + '.');
    } else if (item.kind === 'chance' || item.kind === 'post') {
        coreOnCardTile(game, item.kind);
        applyCard(game, item.kind);
    } else if (item.kind === 'send') {
        sendToJail(game, 'Dừng ở ô Vào trại.');
    } else if (item.kind === 'park' && game.run) {
        game.phase = 'shop';
        say(game, 'Cửa hàng Công viên đang mở.');
    } else if (item.kind === 'transit' && coreRailArrival(game, index, cityTiles)) {
        say(game, 'Đường tàu riêng đang mở.');
    } else {
        say(game, 'Dừng tại ' + item.name + '.');
    }
}
export function rollCity(game, dice) {
    if (game.phase !== 'roll' || dice.length !== 2 ||
        dice.some(die => !Number.isInteger(die) || die < 1 || die > 6)) return false;
    if (current(game).run?.character === 2 && !current(game).run.cooldown && !current(game).jail) {
        game.dice = dice;
        game.phase = 'reroll';
        say(game, 'Bạn có thể giữ kết quả hoặc dùng kỹ năng tung lại.');
        return true;
    }
    return offerCityCoreRoll(game, dice);
}

function offerCityCoreRoll(game, dice) {
    return coreRollOptions(game, dice, coreApi);
}

function resolveCityRoll(game, dice, adjustment = 0, giveUpExtra = false) {
    game.drawnCard = null;
    game.drawnCards = [];
    game.travel = [];
    game.dice = dice;
    const player = current(game);
    const pair = dice[0] === dice[1];
    const distance = dice[0] + dice[1] + adjustment;
    coreEventAction(game, 'roll');
    if (pair && player.run) {
        player.run.pairs++;
        player.cash += cityStat(game, game.turn, 'double');
        coreEventAction(game, 'pair');
    }
    if (player.jail) {
        game.reroll = false;
        if (!pair && player.jail < 3) {
            coreForecast(game, cityTiles, false);
            player.jail++;
            game.phase = 'end';
            say(game, 'Chưa ra đôi. Bạn chờ lượt sau để rời trại.');
            return true;
        }
        if (!pair) {
            charge(game, bailFee, null, 'Lần thử thứ ba. Nộp 50 để ra trại.', 'forced-exit');
            if (game.phase !== 'debt') leaveAfterRoll(game);
            return true;
        }
        player.jail = 0;
        say(game, 'Ra đôi và rời trại.');
    } else {
        game.doubles = pair ? game.doubles + 1 : 0;
        if (game.doubles === 3) {
            coreForecast(game, cityTiles, false);
            sendToJail(game, 'Tung đôi ba lần liên tiếp.');
            return true;
        }
        game.reroll = pair && !giveUpExtra;
    }
    move(game, distance);
    coreForecast(game, cityTiles, true);
    landOnTile(game);
    return true;
}

function leaveAfterRoll(game) {
    current(game).jail = 0;
    move(game, game.dice[0] + game.dice[1]);
    coreForecast(game, cityTiles, true);
    landOnTile(game);
}

export function leaveCityJail(game, usePass) {
    const player = current(game);
    if (game.phase !== 'roll' || !player.jail) return false;
    if (usePass) {
        if (!player.passes) return false;
        const { kind, id } = player.heldCards.shift();
        game.decks[kind].push(id);
        player.passes = player.heldCards.length;
        player.jail = 0;
        say(game, 'Đã dùng thẻ ra trại. Hãy tung xúc xắc.');
    } else if (player.cash >= bailFee) {
        player.cash -= bailFee;
        coreBailPaid(game);
        player.jail = 0;
        say(game, 'Đã nộp 50 để ra trại. Hãy tung xúc xắc.');
    } else {
        return false;
    }
    return true;
}

export function cityPurchasePrice(game, index) {
    const discount = cityStat(game, game.turn, 'purchase') + (current(game).run?.discounts.reduce((sum, value) => sum + value, 0) ?? 0);
    return Math.ceil(cityTiles[index].price * (1 - Math.min(75, discount) / 100));
}

function purchaseCityLot(game, index, price) {
    if (game.lots[index]?.owner !== null || current(game).cash < price) return false;
    current(game).cash -= price;
    game.lots[index].owner = game.turn;
    corePurchased(game, game.turn, index, true, coreApi);
    coreEventAction(game, 'buy');
    return true;
}

export function buyCity(game) {
    if (game.phase !== 'buy') return false;
    const index = current(game).position;
    const price = cityPurchasePrice(game, index);
    if (!purchaseCityLot(game, index, price)) return false;
    if (current(game).run) current(game).run.discounts = [];
    game.phase = 'end';
    say(game, 'Đã mua ' + cityTiles[index].name + ' với giá ' + fmt(price) + '.');
    return true;
}

export function openAuction(game) {
    if (game.phase !== 'buy') return false;
    game.phase = 'auction';
    game.auction = {
        index: current(game).position, current: game.turn, leader: null, bid: 0,
        bidders: game.players.flatMap((player, seat) => player.out ? [] : [seat])
    };
    startCoreAuction(game, cityTiles[game.auction.index].price);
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
    const winner = coreAuctionWinner(auction);
    if (winner.seat !== null) {
        game.players[winner.seat].cash -= winner.amount;
        game.lots[auction.index].owner = winner.seat;
        corePurchased(game, winner.seat, auction.index, false, coreApi);
        coreEventAction(game, 'buy', winner.seat);
        const result = auction.bid < winner.amount ? ' mua theo giá sàn ' : ' thắng đấu giá ';
        say(game, 'Người chơi ' + (winner.seat + 1) + result + name + ' với giá ' + fmt(winner.amount) + '.');
    } else {
        say(game, 'Đấu giá kết thúc. ' + name + ' vẫn thuộc ngân hàng.');
    }
    game.auction = null;
    game.phase = 'end';
    return true;
}

function cityEquity(index, lot) {
    return Math.floor(cityTiles[index].price * (50 + (cityTraits[lot.trait]?.equity ?? 0)) / 100);
}

function cityCanBuild(game, index) {
    const lot = game.lots[index];
    if (!lot || lot.owner !== game.turn || cityTiles[index].kind !== 'land' || cityHauntedTurns(game, index)) return false;
    const group = groupIndexes(index).map(i => game.lots[i]);
    return lot.level < 5 && group.every(other => other.owner === game.turn && !other.mortgaged && other.level >= lot.level);
}

export function cityHauntedTurns(game, index) {
    const curse = game.lots[index]?.haunt;
    if (!curse || game.players[curse.seat].out) return 0;
    return Math.max(0, Math.min(2, curse.until - game.players[curse.seat].run.turns + 1));
}

function cityRedemptionPrice(player, equity) {
    return hasCityCore(player, 'von-quay-vong') ? equity : Math.ceil(equity * 1.1);
}

export function cityManagement(game, index) {
    const lot = game.lots[index];
    if (!lot || lot.owner !== game.turn || !['roll', 'buy', 'end', 'debt'].includes(game.phase)) return {};
    const item = cityTiles[index];
    const group = groupIndexes(index).map(i => game.lots[i]);
    const build = cityBuildPrice(game, index);
    const equity = cityEquity(index, lot);
    const redeem = cityRedemptionPrice(current(game), equity);
    return {
        build: game.phase !== 'debt' && cityCanBuild(game, index) && current(game).cash >= build ? build : 0,
        sell: lot.level && lot.level === Math.max(...group.map(other => other.level)) ? Math.floor(item.build / 2) : 0,
        mortgage: !lot.mortgaged && group.every(other => !other.level) ? equity : 0,
        redeem: game.phase !== 'debt' && lot.mortgaged && current(game).cash >= redeem ? redeem : 0
    };
}

function cityBuildPrice(game, index) {
    const discount = cityStat(game, game.turn, 'build') + (cityTraits[game.lots[index]?.trait]?.build ?? 0);
    return Math.ceil(cityTiles[index].build * (1 - Math.min(75, discount) / 100));
}

function addCityBuilding(game, index) {
    game.lots[index].level++;
    coreEventAction(game, 'build');
}

export function manageCity(game, index, operation) {
    const price = cityManagement(game, index)[operation];
    if (!Number.isInteger(price) || price <= 0) return false;
    const lot = game.lots[index];
    const player = current(game);
    const labels = { build: 'Xây công trình', sell: 'Bán công trình', mortgage: 'Thế chấp', redeem: 'Chuộc lại' };
    switch (operation) {
        case 'build': addCityBuilding(game, index); player.cash -= price; break;
        case 'sell': lot.level--; player.cash += price; break;
        case 'mortgage':
            lot.mortgaged = true;
            player.cash += price;
            coreEventAction(game, 'mortgage');
            break;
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
    if (!coreTradeCondition(game, offer, coreApi)) return false;
    const pass = offer.pass ?? -1;
    const receivePass = offer.receivePass ?? -1;
    if (!Number.isInteger(pass) || pass < -1 || pass >= current(game).passes ||
        !Number.isInteger(receivePass) || receivePass < -1 || receivePass >= other.passes) return false;
    return offer.cash > 0 || offer.receiveCash > 0 || offer.lot !== -1 || offer.receiveLot !== -1 || pass >= 0 || receivePass >= 0;
}

export function tradeCity(game, offer) {
    if (!validTrade(game, offer)) return false;
    current(game).cash += offer.receiveCash - offer.cash;
    game.players[offer.partner].cash += offer.cash - offer.receiveCash;
    if (offer.lot !== -1) game.lots[offer.lot].owner = offer.partner;
    if (offer.receiveLot !== -1) game.lots[offer.receiveLot].owner = game.turn;
    const other = game.players[offer.partner];
    const sent = offer.pass >= 0 ? current(game).heldCards.splice(offer.pass, 1)[0] : null;
    const received = offer.receivePass >= 0 ? other.heldCards.splice(offer.receivePass, 1)[0] : null;
    if (sent) other.heldCards.push(sent);
    if (received) current(game).heldCards.push(received);
    other.passes = other.heldCards.length;
    current(game).passes = current(game).heldCards.length;
    let brokerage = '';
    if (game.run) {
        current(game).run.trades++;
        other.run.trades++;
        brokerage = coreTrade(game, offer, cityTiles);
    }
    say(game, 'Đã giao dịch với người chơi ' + (offer.partner + 1) + '.' + brokerage);
    return true;
}

export function settleCity(game) {
    if (game.phase !== 'debt' || current(game).cash < game.debt.amount) return false;
    const { amount, creditor, resume, rent, meta, bankCredit } = game.debt;
    transfer(game, amount, creditor, rent, meta, bankCredit);
    game.debt = null;
    game.phase = resume;
    say(game, 'Đã thanh toán ' + fmt(amount) + '.');
    if (resume === 'forced-exit') {
        game.travel = [];
        leaveAfterRoll(game);
    }
    if (resume === 'card-payments') resolveCardPayments(game);
    if (resume === 'turn-bills') resolveCityTurnBills(game);
    return true;
}

export function advanceCityTurn(game) {
    if (game.phase !== 'end') return false;
    const keepTurn = game.reroll;
    if (!keepTurn) {
        if (cityActivePossession(game)) delete current(game).run.possession;
        for (const lot of game.lots) {
            if (lot?.haunt?.seat === game.turn && lot.haunt.until <= current(game).run.turns) delete lot.haunt;
        }
        coreEndTurn(game);
        if (game.run) finishCityRound(game);
        do game.turn = (game.turn + 1) % game.players.length;
        while (current(game).out);
        game.doubles = 0;
    }
    game.phase = 'roll';
    game.drawnCard = null;
    game.dice = [];
    game.reroll = false;
    game.message = keepTurn ? 'Bạn ra đôi và được tung tiếp.' : '';
    if (game.run && !keepTurn) beginCityTurn(game);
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
    if (creditor !== null) {
        game.players[creditor].heldCards.push(...player.heldCards);
        game.players[creditor].passes = game.players[creditor].heldCards.length;
    } else {
        for (const { kind, id } of player.heldCards) game.decks[kind].push(id);
    }
    player.heldCards = [];
    player.passes = 0;
    transfer(game, player.cash, creditor, game.debt.rent, game.debt.meta, game.debt.bankCredit);
    player.out = true;
    if (player.run) {
        delete player.run.possession;
        for (const other of game.players) {
            if (other.run.possession?.caster === game.turn) delete other.run.possession;
        }
    }
    game.debt = null;
    if (!game.payments || game.payments.owner === game.turn) game.reroll = false;
    const active = game.players.flatMap((entry, seat) => entry.out ? [] : [seat]);
    const description = 'Người chơi ' + (game.turn + 1) + ' đã phá sản.';
    if (active.length === 1) {
        game.winner = active[0];
        game.phase = 'over';
        say(game, description + ' Người chơi còn lại thắng.');
    } else if (game.payments) {
        resolveCardPayments(game);
    } else {
        game.phase = 'end';
        say(game, description);
    }
    return true;
}

export function cityNetWorth(game, seat) {
    const state = game.players[seat].run?.cores;
    const queued = game.turn === seat ? game.turnBills?.reduce((sum, bill) => sum + bill.amount, 0) ?? 0 : 0;
    return game.lots.reduce((total, lot, index) => {
        if (lot?.owner !== seat) return total;
        const tile = cityTiles[index];
        const equity = cityEquity(index, lot);
        const redeem = cityRedemptionPrice(game.players[seat], equity);
        return total + tile.price - (lot.mortgaged ? redeem : 0) +
            lot.level * Math.floor((tile.build ?? 0) / 2);
    }, game.players[seat].cash + (state?.deposit ? 100 : 0) - (game.players[seat].run?.loan?.amount ?? 0) -
        (state?.installment?.amount ?? 0) - (state?.rentLoan?.amount ?? 0) -
        (state?.guaranteeLoans?.reduce((sum, loan) => sum + loan.amount, 0) ?? 0) - queued -
        (game.turn === seat ? game.debt?.amount ?? 0 : 0));
}

export function cityUnderdog(game, seat) {
    const others = game.players.flatMap((player, id) => id !== seat && !player.out ? [cityNetWorth(game, id)] : [])
        .sort((a, b) => a - b);
    if (!others.length) return false;
    const median = (others[Math.floor((others.length - 1) / 2)] + others[Math.floor(others.length / 2)]) / 2;
    const net = cityNetWorth(game, seat);
    return net < median / 2 && net < others[0];
}

export const cityIsPaused = game => game.run?.pausedAt != null;
export const cityCanPause = game => game.phase !== 'over' && Boolean(game.run?.draft || game.run?.deadline != null);
export const isCityPauseAction = type => type === 'city-pause' || type === 'city-resume';

function changeCityPause(game, type, now) {
    if (!cityCanPause(game) || cityIsPaused(game) !== (type === 'city-resume')) return false;
    const run = game.run;
    if (type === 'city-pause') {
        run.pausedAt = now;
    } else {
        const elapsed = Math.max(0, now - run.pausedAt);
        for (const key of ['deadline', 'nextDraftAt', 'possessionAt']) {
            if (run[key] != null) run[key] += elapsed;
        }
        if (run.draft) run.draft.deadline += elapsed;
        delete run.pausedAt;
    }
    return true;
}

export function updateCityClock(game, now) {
    const run = game.run;
    if (!run || game.phase === 'over' || cityIsPaused(game)) return false;
    let changed = false;
    while (run.draft ? now >= run.draft.deadline : run.nextDraftAt !== null && now >= run.nextDraftAt) {
        if (run.draft) {
            const seats = run.sharedScreen ? draftSeats(run.draft).slice(0, 1) : draftSeats(run.draft);
            const at = run.draft.deadline;
            for (const seat of seats) pickCityCore(game, seat, run.draft.offers[seat].choices[0], at);
        } else {
            beginCityDraft(game, run.nextDraftAt);
        }
        changed = true;
    }
    if (run.deadline === null) return changed;
    const remaining = run.deadline - now;
    if (remaining <= 0) {
        while (game.phase === 'core-choice' && applyCityCoreAction(game, 'skip', 0, coreApi)) {
            // Complete any chained landing before valuing assets.
        }
        game.winner = game.players.flatMap((player, seat) => player.out ? [] : [seat])
            .sort((a, b) => cityNetWorth(game, b) - cityNetWorth(game, a) || game.players[b].cash - game.players[a].cash || a - b)[0];
        game.phase = 'over';
        game.tradeOffer = null;
        delete run.possessionAt;
        say(game, 'Hết 45 phút. Tài sản ròng của người thắng là ' + fmt(cityNetWorth(game, game.winner)) + '.');
        return true;
    }
    const stage = remaining <= 300000 ? 3 : remaining <= 900000 ? 2 : remaining <= 1500000 ? 1 : 0;
    if (stage <= run.stage) return changed;
    run.stage = stage;
    return true;
}

function finishCityRound(game) {
    const run = game.run;
    run.acted.push(game.turn);
    if (game.players.some((player, seat) => !player.out && !run.acted.includes(seat))) return;
    run.acted = [];
    run.round++;
    run.world = run.warning;
    run.warning = null;
    const eventStage = run.round % 3;
    if (eventStage === 2 || eventStage === 0 && run.nextWorld == null) {
        const options = cityWorlds.map((_, index) => index).filter(index => index !== run.world);
        run.nextWorld = options[cityRandom(game, options.length)];
    }
    if (eventStage === 0) {
        run.warning = run.nextWorld;
        run.nextWorld = null;
    }
    restockCityShop(game);
}

function beginCityTurn(game) {
    const player = current(game);
    const run = player.run;
    run.turns++;
    if (run.cooldown > 0) run.cooldown--;
    player.cash += cityStat(game, game.turn, 'turn');
    game.turnBills = coreTurnBills(game);
    resolveCityTurnBills(game);
}

function resolveCityTurnBills(game) {
    while (game.turnBills.length) {
        const { amount, name, guarantee } = game.turnBills.shift();
        charge(game, amount, null, 'Đến hạn trả ' + name + ' · ' + fmt(amount) + '.',
            'turn-bills', false, null, 0, guarantee);
        if (game.phase === 'debt') return;
    }
    game.phase = 'roll';
}

function draftSeats(draft) {
    return draft.offers.flatMap((offer, seat) => offer ? [seat] : []);
}

function cityCoreOffer(game, seat, round, exclude) {
    const personal = game.players[seat].run;
    const stats = new Set([cityCharacters[personal.character]?.stat, ...personal.upgrades.flatMap(id => cityUpgrades[id].stat)]);
    for (const [index, lot] of game.lots.entries()) {
        if (lot?.owner !== seat) continue;
        const kind = cityTiles[index].kind;
        if (kind === 'land') {
            stats.add('build');
            stats.add('rent');
        } else stats.add(kind);
    }
    return draftOptions(game, seat, round, [...stats], exclude, id => coreDraftEligible(game, seat, id, coreApi));
}

function beginCityDraft(game, at) {
    const run = game.run;
    delete run.possessionAt;
    const round = run.nextDraft++;
    run.draft = {
        id: cityRandom(game, 2 ** 30), round, deadline: at + cityDraftDuration, resume: round === 0 ? 'roll' : game.phase,
        offers: game.players.map((player, seat) => player.out ? null : { choices: cityCoreOffer(game, seat, round), rolls: 0 })
    };
    run.nextDraftAt = run.deadline === null || run.nextDraft >= cityDraftMinutes.length ? null :
        run.deadline - cityDuration + cityDraftMinutes[run.nextDraft] * 60_000;
    game.phase = 'upgrade';
}

function pickCityCore(game, seat, choice, now) {
    const run = game.run;
    const draft = run.draft;
    if (choice !== undefined) {
        game.players[seat].run.upgrades.push(choice);
        coreAcquired(game, seat, choice);
        const player = game.players[seat];
        if (cityUpgrades[choice].id === 'dieu-tra-khu-pho' && player.run.mission == null && !player.run.missionChoices.length)
            missionOptions(game, player, true);
    }
    draft.offers[seat] = null;
    if (draft.offers.some(Boolean)) {
        if (run.sharedScreen) draft.deadline = now + cityDraftDuration;
        return;
    }
    run.draft = null;
    game.phase = draft.resume;
    if (draft.round === 0) {
        run.deadline = now + cityDuration;
        run.nextDraftAt = now + cityDraftMinutes[run.nextDraft] * 60_000;
        beginCityTurn(game);
    }
    scheduleCityPossession(game, now);
}

export function cityCanRollCore(game, seat) {
    const offer = game.run?.draft?.offers[seat];
    if (!offer) return false;
    const personal = game.players[seat].run;
    return offer.rolls === 0 || offer.rolls === 1 && !personal.bonusRollUsed &&
        (personal.refreshes > 0 || personal.items.some(id => cityItems[id].id === 'refresh'));
}

function checkCityMissions(game) {
    if (!game.run || game.phase === 'over') return;
    for (const [seat, player] of game.players.entries()) {
        const run = player.run;
        const mission = cityMissions[run.mission];
        if (player.out || !mission) continue;
        const owned = game.lots.flatMap((lot, index) => lot?.owner === seat ? [index] : []);
        const values = {
            stations: owned.filter(index => cityTiles[index].kind === 'transit').length,
            groups: new Set(owned.filter(index => cityTiles[index].kind === 'land' &&
                groupIndexes(index).every(i => game.lots[i].owner === seat)).map(index => cityTiles[index].group)).size,
            houses: owned.reduce((sum, index) => sum + Math.min(4, game.lots[index].level), 0),
            utilities: owned.filter(index => cityTiles[index].kind === 'service').length,
            cash: player.cash
        };
        if ((values[mission.check] ?? run[mission.check]) - (run.missionBaseline ?? 0) < mission.goal) continue;
        if (!run.completed.includes(run.mission)) run.completed.push(run.mission);
        run.mission = null;
        delete run.missionBaseline;
        missionOptions(game, player, hasCityCore(player, 'dieu-tra-khu-pho'));
        if (mission.cash) player.cash += mission.cash;
        else run.refreshes = 1;
        coreMissionBonus(player);
    }
}

export function cityActiveSeat(game) {
    if (game.run?.draft) return game.run.draft.offers.findIndex(Boolean);
    return game.tradeOffer?.partner ?? (game.phase === 'auction' ? game.auction.current : game.turn);
}

function cityActivePossession(game) {
    const player = current(game);
    const mark = player.run?.possession;
    if (!mark || player.out || game.players[mark.caster].out || player.run.turns < mark.turn ||
        game.payments && game.payments.owner !== game.turn) return null;
    return mark;
}

export function cityPossessedSeat(game) {
    if (game.run?.draft || ['over', 'character', 'mission'].includes(game.phase) ||
        cityActiveSeat(game) !== game.turn || !cityActivePossession(game)) return null;
    return game.turn;
}

function scheduleCityPossession(game, now, feedback) {
    if (!game.run) return;
    if (cityPossessedSeat(game) === null) delete game.run.possessionAt;
    else if (feedback || game.run.possessionAt == null) {
        const delay = feedback?.event?.card ? 4300 : feedback?.dice ? 2600 : feedback?.position != null ? 1600 : 850;
        game.run.possessionAt = now + delay;
    }
}

function cityPossessionAction(game, mark) {
    const player = current(game);
    const position = player.position;
    if (!mark.sabotaged && game.phase === 'roll') {
        const buildings = game.lots.flatMap((lot, index) => lot?.level > 0 && cityManagement(game, index).sell ? [index] : []);
        buildings.sort((a, b) => game.lots[b].level - game.lots[a].level || cityTiles[b].rent - cityTiles[a].rent);
        if (buildings.length) return { type: 'manage', data: { index: buildings[0], value: 'sell' }, sabotage: true };

        const landing = (position + 3) % cityTiles.length;
        const owner = game.lots[landing]?.owner;
        const slot = player.run.items.findIndex((id, index) => cityCanUseItem(game, index, position) &&
            (cityItems[id].id === 'walk' ? owner === mark.caster || cityTiles[landing].kind === 'send' :
                ['policy', 'insurance', 'coupon'].includes(cityItems[id].id)));
        if (slot >= 0) return { type: 'item', data: { value: slot, index: position }, sabotage: true };

        const offer = { partner: mark.caster, cash: Math.min(80, Math.floor(player.cash / 8)), receiveCash: 0,
            lot: -1, receiveLot: -1, pass: -1, receivePass: -1 };
        if (validTrade(game, offer)) return { type: 'trade-offer', data: offer, sabotage: true };
    }
    if (game.tradeOffer) return { type: 'trade-answer', data: { value: 0 } };
    if (game.phase === 'auction') return { type: 'bid', data: { value: 0 } };
    if (game.phase === 'buy') return { type: 'auction', data: {} };
    if (game.phase === 'core-choice') return { type: 'city-core', data: { core: 'skip', value: 0 } };
    if (game.phase === 'reroll') return { type: 'keep-roll', data: {} };
    if (game.phase === 'shop') return { type: 'shop-leave', data: {} };
    if (game.phase === 'debt') {
        if (player.cash >= game.debt.amount) return { type: 'settle', data: {} };
        const slot = player.run.items.findIndex(id => cityItems[id].id === 'bailout');
        if (slot >= 0) return { type: 'item', data: { value: slot, index: position } };
        for (let index = 0; index < game.lots.length; index++) {
            const { mortgage, sell } = cityManagement(game, index);
            if (mortgage || sell) return { type: 'manage', data: { index, value: mortgage ? 'mortgage' : 'sell' } };
        }
        return { type: 'bankrupt', data: {} };
    }
    return { type: 'roll', data: {} };
}

export function advanceCityPossession(game, now) {
    if (cityIsPaused(game)) return null;
    const seat = cityPossessedSeat(game);
    if (seat === null || game.run.possessionAt == null || now < game.run.possessionAt) return null;
    const mark = cityActivePossession(game);
    const { type, data, sabotage } = cityPossessionAction(game, mark);
    const dice = type === 'roll' ? [cityRandom(game, 6) + 1, cityRandom(game, 6) + 1] : [];
    const feedback = applyCityMove(game, type, data, { dice }, seat, now, true);
    if (feedback && sabotage) mark.sabotaged = true;
    return feedback;
}

export function cityShopPrice(game, index) {
    return Math.ceil(cityItems[index].price * (1 - cityStat(game, game.turn, 'shop') / 100));
}

export function citySkillTargets(game, selected) {
    const player = current(game);
    if (!player.run || player.run.cooldown) return [];
    if (game.phase === 'reroll' && player.run.character === 2) return [0];
    if (game.phase !== 'roll' || player.jail) return [];
    switch (player.run.character) {
        case 0: return player.run.discounts.includes(50) ? [] : [0];
        case 1: return cityCanBuild(game, selected) ? [selected] : [];
        case 3: return player.run.loan ? [] : [0];
        case 4: return game.players.flatMap((other, seat) => seat !== game.turn && !other.out && other.cash > 0 ? [seat] : []);
        case 5: return forwardTo(game, selected) >= 1 && forwardTo(game, selected) <= 6 ? [selected] : [];
        case cityArsonist: {
            const lot = game.lots[selected];
            return cityTiles[selected]?.kind === 'land' && lot?.owner != null &&
                lot.owner !== game.turn && lot.level > 0 ? [selected] : [];
        }
        case cityGhost:
            return (player.run.spirit ?? 0) < 2 ? [] : game.players.flatMap((other, seat) =>
                seat !== game.turn && !other.out && !other.run.possession ? [seat] : []);
        default: return [];
    }
}

export function cityCanUseItem(game, index, selected) {
    const player = current(game);
    if (!Number.isInteger(index) || !cityItems[player.run?.items[index]]) return false;
    const item = cityItems[player.run.items[index]].id;
    if (item === 'refresh') return false;
    if (item === 'bailout') return game.phase === 'debt';
    if (item === 'insurance') return ['roll', 'buy', 'shop'].includes(game.phase) && !player.run.insurance;
    if (item === 'coupon') return ['roll', 'buy', 'shop'].includes(game.phase) && !player.run.discounts.includes(35);
    if (game.phase !== 'roll') return false;
    if (item === 'policy') return !player.run.policy;
    if (item === 'key') return !!player.jail;
    if (item === 'walk') return !player.jail;
    return item === 'dividend' || cityCanBuild(game, selected);
}

function cityTravelAction(game, distance, collect) {
    game.drawnCard = null;
    game.drawnCards = [];
    game.travel = [];
    move(game, distance, collect);
    landOnTile(game);
}

function useCitySkill(game, target, dice) {
    if (!Number.isInteger(target) || target < 0 || target >= cityTiles.length || !citySkillTargets(game, target).includes(target)) return false;
    const player = current(game);
    const run = player.run;
    run.cooldown = cityCharacters[run.character].cooldown;
    say(game, cityCharacters[run.character].name + ' đã dùng kỹ năng.');
    switch (run.character) {
        case 0: run.discounts.push(50); break;
        case 1: addCityBuilding(game, target); break;
        case 2:
            if (!offerCityCoreRoll(game, dice)) return false;
            break;
        case 3: player.cash += 300; run.loan = { amount: 330, principal: 300, due: run.turns + 5 }; break;
        case 4: {
            const amount = Math.min(100, game.players[target].cash);
            game.players[target].cash -= amount;
            player.cash += amount;
            break;
        }
        case 5: cityTravelAction(game, forwardTo(game, target), false); break;
        case cityArsonist: {
            const lot = game.lots[target];
            const previous = lot.level;
            lot.level--;
            say(game, 'Kẻ Phóng Hỏa hạ công trình tại ' + cityTiles[target].name + ' từ cấp ' + previous + ' xuống cấp ' + lot.level + '.');
            break;
        }
        case cityGhost:
            run.spirit -= 2;
            game.players[target].run.possession = { caster: game.turn, turn: game.players[target].run.turns + 1, sabotaged: false };
            say(game, 'Hồn Ma Khu Phố sẽ điều khiển lượt kế tiếp của người chơi ' + (target + 1) + '.');
            break;
    }
    game.players.forEach((recipient, seat) => {
        if (!recipient.out) recipient.cash += cityStat(game, seat, 'scrap');
    });
    return true;
}

function useCityItem(game, slot, selected) {
    if (!Number.isInteger(selected) || selected < 0 || selected >= cityTiles.length || !cityCanUseItem(game, slot, selected)) return false;
    const player = current(game);
    const [item] = player.run.items.splice(slot, 1);
    say(game, 'Đã dùng ' + cityItems[item].name + '.');
    switch (cityItems[item].id) {
        case 'insurance': player.run.insurance = true; break;
        case 'key': player.jail = 0; break;
        case 'walk': cityTravelAction(game, 3, true); break;
        case 'permit': addCityBuilding(game, selected); break;
        case 'coupon': player.run.discounts.push(35); break;
        case 'dividend': player.cash += 130; break;
        case 'bailout': player.cash += 220; break;
        case 'policy': player.run.policy = true; break;
    }
    corePromoteItem(player);
    return true;
}

const coreApi = {
    tiles: cityTiles, groupIndices: groupIndexes, canBuild: cityCanBuild, buildPrice: cityBuildPrice,
    haunted: cityHauntedTurns,
    equity: cityEquity, management: cityManagement, build: addCityBuilding, say,
    forward: forwardTo, travel: cityTravelAction, land: landOnTile, jail: sendToJail,
    applyCard, resolveRoll: resolveCityRoll, payRent: payCoreRent, purchaseLot: purchaseCityLot
};

export function cityCoreActions(game, selected) { return coreChoices(game, selected, coreApi); }
export function cityCoreProgress(game, seat) { return coreProgress(game, seat, cityTiles); }
export { cityHasStopSign, coreCanBuyBag, coreCanShop, coreItemCapacity, hasCityCore } from './city-core-rules.js';

function rogueliteAction(game, type, data, dice, now, seat) {
    const run = game.run;
    if (!run) return false;
    const player = game.players[seat];
    const personal = player.run;
    const value = data.value;
    switch (type) {
        case 'character':
            if (game.phase !== 'character' || !Number.isInteger(value) || !cityCharacters[value]) return false;
            personal.character = value;
            missionOptions(game, player);
            game.phase = 'mission';
            return true;
        case 'mission':
            if (!['mission', 'roll'].includes(game.phase) || !personal.missionChoices.includes(value)) return false;
            personal.mission = value;
            if (personal.completed.includes(value)) personal.missionBaseline = personal[cityMissions[value].check];
            personal.missionChoices = [];
            if (game.phase === 'mission') {
                if (seat + 1 < game.players.length) {
                    game.turn++;
                    game.phase = 'character';
                } else {
                    game.turn = 0;
                    beginCityDraft(game, now);
                }
            }
            return true;
        case 'shop-buy': {
            if (game.phase !== 'shop' || !run.shop.includes(value) || !coreCanShop(player)) return false;
            const price = cityShopPrice(game, value);
            if (player.cash < price) return false;
            player.cash -= price;
            personal.items.push(value);
            coreEventAction(game, 'shop');
            run.shop = run.shop.filter(id => id !== value);
            say(game, 'Đã mua ' + cityItems[value].name + '.');
            return true;
        }
        case 'shop-leave':
            if (game.phase !== 'shop') return false;
            game.phase = 'end';
            return true;
        case 'keep-roll': return game.phase === 'reroll' && offerCityCoreRoll(game, game.dice);
        case 'city-core': return applyCityCoreAction(game, data.core, data.value, coreApi);
        case 'skill': return useCitySkill(game, value, dice);
        case 'item': return useCityItem(game, value, data.index);
        case 'trait': {
            const lot = game.lots[data.index];
            if (game.phase !== 'roll' || !Number.isInteger(data.index) || !Number.isInteger(value) || !cityTraits[value] || lot?.owner !== seat ||
                cityTiles[data.index].kind !== 'land' || lot.mortgaged || lot.trait != null || player.cash < 130) return false;
            player.cash -= 130;
            lot.trait = value;
            say(game, 'Đã gắn ' + cityTraits[value].name + ' cho ' + cityTiles[data.index].name + '.');
            return true;
        }
        case 'rescue':
            if (game.phase !== 'debt' || player.cash >= game.debt.amount || personal.rescued || !cityUnderdog(game, seat)) return false;
            player.cash += 300;
            personal.rescued = true;
            personal.loan = { amount: (personal.loan?.amount ?? 0) + 300,
                principal: (personal.loan?.principal ?? 0) + 300, due: Math.min(personal.loan?.due ?? Infinity, personal.turns + 5) };
            say(game, 'Đã nhận khoản vay cứu trợ 300, không lãi.');
            return true;
        default: return false;
    }
}

export function playCity(game, type, data, roll, seat, now, possessed = false) {
    if (isCityPauseAction(type)) return changeCityPause(game, type, now);
    if (cityIsPaused(game)) return false;
    if (game.run?.draft) {
        const draft = game.run.draft;
        const offer = draft.offers[seat];
        if (!offer || (game.run.sharedScreen && seat !== cityActiveSeat(game)) ||
            now >= draft.deadline || data.draft !== draft.id || data.rolls !== offer.rolls) return false;
        if (type === 'upgrade' && offer.choices.includes(data.value)) {
            pickCityCore(game, seat, data.value, now);
            return true;
        }
        if (type !== 'refresh' || !cityCanRollCore(game, seat)) return false;
        const personal = game.players[seat].run;
        if (offer.rolls > 0) {
            if (personal.refreshes) personal.refreshes--;
            else personal.items.splice(personal.items.findIndex(id => cityItems[id].id === 'refresh'), 1);
            corePromoteItem(game.players[seat]);
            personal.bonusRollUsed = true;
        }
        offer.choices = cityCoreOffer(game, seat, draft.round, offer.choices);
        offer.rolls++;
        return true;
    }
    if (game.phase === 'over' || seat !== cityActiveSeat(game) || (!possessed && cityPossessedSeat(game) === seat)) return false;
    let changed;
    if (game.tradeOffer) {
        if (type !== 'trade-answer' || ![0, 1].includes(data.value)) return false;
        changed = data.value ? tradeCity(game, game.tradeOffer) : true;
        if (changed && !data.value) say(game, 'Đề nghị giao dịch đã bị từ chối.');
        if (changed) game.tradeOffer = null;
    } else {
        switch (type) {
            case 'roll': changed = rollCity(game, roll.dice); break;
            case 'buy': changed = buyCity(game); break;
            case 'auction': changed = openAuction(game); break;
            case 'bid': changed = bidCity(game, data.value); break;
            case 'jail': changed = [0, 1].includes(data.value) && leaveCityJail(game, data.value === 1); break;
            case 'manage': changed = Number.isInteger(data.index) && manageCity(game, data.index, data.value); break;
            case 'trade-offer':
                changed = validTrade(game, data);
                if (changed) {
                    game.tradeOffer = data;
                    if (possessed) say(game, 'Hồn ma đã thay người chơi ' + (seat + 1) + ' gửi đề nghị giao dịch.');
                }
                break;
            case 'settle': changed = settleCity(game); break;
            case 'bankrupt': changed = bankruptCity(game); break;
            default: changed = rogueliteAction(game, type, data, roll.dice, now, seat);
        }
    }
    if (changed) checkCityMissions(game);
    return changed;
}

export function applyCityMove(game, type, data, roll, seat, now, possessed = false) {
    if (isCityPauseAction(type)) return playCity(game, type, data, roll, seat, now) ? {} : null;
    const event = game.event;
    const cards = game.drawnCards;
    const previousCardCount = cards.length;
    const travel = game.travel;
    const previousTravelCount = travel.length;
    const auction = game.auction;
    const trade = game.tradeOffer;
    const originalSeat = game.turn;
    const cash = game.players.map(player => player.cash);
    if (!playCity(game, type, data, roll, seat, now, possessed)) return null;
    if (possessed && type === 'manage' && data.value === 'sell') {
        game.lots[data.index].haunt = { seat, until: game.players[seat].run.turns + 2 };
        say(game, 'Hồn ma đã dỡ công trình tại ' + cityTiles[data.index].name + ' và khóa xây trong 2 lượt tiếp theo.');
    }

    const dice = type === 'roll' || type === 'skill' && game.players[originalSeat].run?.character === 2 ? game.dice : null;
    if (dice) game.lastRoll = { dice, seat };
    const actualTravel = travel === game.travel ? travel.slice(previousTravelCount) : game.travel;
    const position = game.players[originalSeat].position;
    const owner = game.lots[position]?.owner;
    const rent = actualTravel.length > 0 && owner != null && owner !== originalSeat && game.players[owner].cash > cash[owner];
    const wonAuction = type === 'bid' && auction && game.lots[auction.index].owner != null;
    const coins = wonAuction ? auction.index : type === 'buy' || rent ? position : null;
    const activeCards = cards === game.drawnCards ? cards.slice(previousCardCount) : game.drawnCards;
    const skillFocus = type === 'skill' && game.players[originalSeat].run?.character === cityArsonist ? data.value : null;
    const feedback = {
        dice, event: event !== game.event ? { text: game.event.text, card: activeCards.at(-1) ?? null, cards: activeCards } : null,
        cue: type === 'manage' ? data.value : type.startsWith('trade') ? 'trade' : type,
        arrivalCue: rent ? 'rent' : actualTravel.some(leg => leg.distance === null) ? 'jail' :
            activeCards.length ? 'card' : actualTravel.length ? 'move' : null,
        focus: type === 'manage' || type === 'trait' ? data.index :
            (type === 'trade-answer' && data.value ? [trade?.lot, trade?.receiveLot].find(index => index >= 0) : null) ?? skillFocus ?? coins,
        coins, position: actualTravel.length ? position : null
    };
    game.travel = actualTravel;
    advanceCityTurn(game);
    scheduleCityPossession(game, now, feedback);
    game.lastFeedback = feedback;
    return feedback;
}

export function cityRoomBridge(operation, argsJson) {
    const [game, payload] = JSON.parse(argsJson);
    if (operation === 'new') return JSON.stringify(newCity(payload.count, payload.roguelite, payload.seed));
    if (operation === 'view') {
        delete game.seed;
        delete game.decks;
        if (game.run) {
            if (!hasCityCore(game.players[payload.seat], 'phong-vien-khu-pho')) delete game.run.nextWorld;
            if (game.corePrompt?.type === 'chance' && game.turn !== payload.seat) game.corePrompt = { type: 'chance' };
            if (game.run.draft) game.run.draft.offers = game.run.draft.offers.map((offer, seat) =>
                offer && seat !== payload.seat ? { waiting: true } : offer);
            for (const [seat, player] of game.players.entries()) {
                if (seat === payload.seat) continue;
                delete player.run.mission;
                delete player.run.missionChoices;
                delete player.run.missionBaseline;
                delete player.run.completed;
                for (const key of ['pairs', 'rents', 'arrests', 'trades']) delete player.run[key];
            }
        }
        return JSON.stringify(game);
    }
    if (operation === 'clock') return updateCityClock(game, payload.now) ? JSON.stringify(game) : '';
    if (operation === 'possess') return advanceCityPossession(game, payload.now) ? JSON.stringify(game) : '';
    if (!applyCityMove(game, payload.type, payload.data, payload.roll, payload.seat, payload.now)) return '';
    return JSON.stringify(game);
}
