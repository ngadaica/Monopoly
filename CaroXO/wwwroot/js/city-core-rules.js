
import { cityItems, cityRandom, cityUpgrades, missionOptions } from './city-roguelite.js';

const ids = new Map(cityUpgrades.map(({ id }, index) => [id, index]));
const person = game => game.players[game.turn];
const owned = (game, seat, kind, tiles) => game.lots.flatMap((lot, i) =>
    lot?.owner === seat && !lot.mortgaged && (!kind || tiles[i].kind === kind) ? [i] : []);
const opportunity = (id, label, value = 0) => ({ id, label, value });
const skip = opportunity('skip', 'Bỏ qua');
const forecasts = [ ['transit', 'Nhà ga'], ['service', 'Điện nước'], ['post', 'Khí vận'] ];
const rentShield = 'la-chan-tien-thue';
const lotExchange = 'doi-lo-mien-phi';
const buildingPermit = 'giay-phep-dac-cach';
const missingLot = 'san-lo-con-thieu';
const lotPrediction = 'dat-cuoc-vao-khu-pho';

export function hasCityCore(player, id) {
    return player?.run?.upgrades.includes(ids.get(id)) ?? false;
}

export function coreEligible(player, id) {
    return hasCityCore(player, id) && !player.run.cores[id];
}

function take(player, id) { player.run.cores[id] = true; }
function oncePerRound(game, player, id) { return hasCityCore(player, id) && player.run.cores[id] !== game.run.round; }
function withinPhase(game, ...phases) { return phases.includes(game.phase); }

function prompt(game, type, detail) {
    game.corePrompt = { type, ...detail };
    game.phase = 'core-choice';
}

export function coreAfterStart(game) {
    const player = person(game);
    if (!player.run) return;
    const state = player.run.cores;
    if (state.gambleOpen) state.gambleOpen = false;
    const save = hasCityCore(player, 'ket-tiet-kiem') && !state.deposit && player.cash >= 100;
    const gamble = coreEligible(player, 'canh-bac-cuoi-vong') && player.cash >= 200;
    if (save || gamble) game.coreStart = { save, gamble };
}

export function coreBeforeArrival(game, rule) {
    if (!game.coreStart) return false;
    const { save, gamble } = game.coreStart;
    game.coreStart = null;
    prompt(game, 'start', { rule: rule ?? null, save, gamble });
    return true;
}

export function coreRailArrival(game, index, tiles) {
    const player = person(game);
    if (!oncePerRound(game, player, 'duong-tau-rieng') || game.lots[index]?.owner !== game.turn || game.lots[index].mortgaged) return false;
    const stops = owned(game, game.turn, 'transit', tiles).filter(stop => stop !== index);
    if (!stops.length) return false;
    prompt(game, 'rail', { stops });
    return true;
}

export function coreOnCardTile(game, kind) {
    const player = person(game);
    if (!hasCityCore(player, 'giay-thong-hanh-do-thi')) return;
    const state = player.run.cores;
    if (kind === 'chance') state.visitedChance = true;
    if (kind === 'post') state.visitedPost = true;
}

export function offerCoreChance(game, kind, card, entry) {
    if (kind !== 'chance' || !game.decks.chance.length || !oncePerRound(game, person(game), 'la-bai-up')) return false;
    prompt(game, 'chance', { card, title: entry.title, detail: entry.story });
    return true;
}

export function coreRollOptions(game, dice, api) {
    const player = person(game);
    game.dice = dice;
    const distance = dice[0] + dice[1];
    const pair = dice[0] === dice[1];
    if (!player.run || player.jail || pair && game.doubles >= 2) return api.resolveRoll(game, dice);
    const options = [];
    const adjustments = (id, values) => {
        for (const value of values) {
            if (distance + value < 1) continue;
            const tile = api.tiles[(player.position + distance + value) % api.tiles.length];
            options.push(opportunity(id, (value > 0 ? 'Tiến thêm ' : 'Giảm ') + Math.abs(value) + ' ô · ' + tile.name, value));
        }
    };
    if (pair && oncePerRound(game, player, 'hai-mat-xuc-xac')) adjustments('hai-mat-xuc-xac', [-1, 1]);
    if (pair && coreEligible(player, 'dung-dung-luc')) {
        options.push(opportunity('dung-dung-luc', 'Bỏ lượt tung thêm · Nhận 100'));
        if (player.run.items.length < 3) options.push(opportunity('dung-dung-luc', 'Bỏ lượt tung thêm · Nhận vật phẩm', 1));
    }
    const state = player.run.cores;
    if (state.visitedChance && state.visitedPost && coreEligible(player, 'giay-thong-hanh-do-thi'))
        adjustments('giay-thong-hanh-do-thi', [-1, 1]);
    if (coreEligible(player, 'duong-vong-cuoi-pho')) adjustments('duong-vong-cuoi-pho', [-1, -2]);
    if (!options.length) return api.resolveRoll(game, dice);
    prompt(game, 'dice', { options });
    return true;
}

export function coreForecast(game, tiles, landed) {
    const player = person(game);
    const state = player.run?.cores;
    if (!state?.forecast) return;
    const { index, kind } = state.forecast;
    delete state.forecast;
    if (!landed) return;
    if (index === player.position) player.cash += 160;
    if (kind === tiles[player.position].kind) player.cash += 180;
}

export function corePurchased(game, seat, index, direct, api) {
    coreResolveLotPrediction(game, index, seat, api);
    const player = game.players[seat];
    const state = player.run?.cores;
    if (!state) return;
    if (state.gambleOpen) {
        state.gambleOpen = false;
        player.cash += 400;
    }
    const size = api.tiles.length;
    if (direct && api.tiles[index].kind === 'land' && hasCityCore(player, 'san-dat-lien-ke') && (state.adjacent ?? 0) < 2 &&
        [game.lots[(index + size - 1) % size], game.lots[(index + 1) % size]].some(lot => lot?.owner === seat)) {
        state.adjacent = (state.adjacent ?? 0) + 1;
        player.cash += 50;
    }
}

function coreResolveLotPrediction(game, index, owner, api) {
    const { group } = api.tiles[index];
    if (!game.run || group == null) return;
    for (const player of game.players) {
        const state = player.run?.cores;
        const prediction = state?.lotPrediction;
        if (prediction?.index !== index) continue;
        if (!player.out) {
            const won = prediction.seat === owner;
            if (won) player.cash += 200;
            state.lotPredictionResult = { index, won };
        }
        delete state.lotPrediction;
    }
    if (api.groupIndices(index).every(tile => game.lots[tile].owner !== null)) {
        const closed = game.run.closedPredictionGroups ??= [];
        if (!closed.includes(group)) closed.push(group);
    }
}

export function startCoreAuction(game, price) {
    const auction = game.auction;
    const ordered = [...auction.bidders.filter(seat => seat >= game.turn), ...auction.bidders.filter(seat => seat < game.turn)];
    const priority = ordered.filter(seat => hasCityCore(game.players[seat], 'quyen-dau-gia-kin'));
    if (!priority.length) return;
    auction.floor = price;
    auction.priorityBuyer = priority.find(seat => game.players[seat].cash >= price) ?? null;
}

export function coreAuctionWinner(auction) {
    if (auction.bid < (auction.floor ?? 0)) return { seat: auction.priorityBuyer, amount: auction.floor };
    return { seat: auction.leader, amount: auction.bid };
}

export function coreInfrastructureRentBonus(game, owner, kind, tiles) {
    if (kind !== 'transit' && kind !== 'service') return 0;
    if (!hasCityCore(game.players[owner], 'ha-tang-da-nganh')) return 0;
    const otherKind = kind === 'transit' ? 'service' : 'transit';
    return game.lots.some((lot, index) => lot?.owner === owner && tiles[index].kind === otherKind) ? 50 : 0;
}

export function coreRentOffer(game, index, owner, amount, message, api) {
    const player = person(game);
    const state = game.players[owner].run?.cores;
    const over = state?.overload === index && amount > 0;
    if (over) amount += Math.min(100, Math.floor(amount / 2));
    const welcome = state?.welcome?.index === index && state.welcome.round === game.run.round;
    const cover = welcome ? Math.min(120, Math.floor(amount * .3)) : 0;
    const rent = { index, owner, amount, cover, over, welcome, message };
    if (amount > cover && (coreEligible(player, 'loi-thoat-hiem') || coreEligible(player, rentShield))) {
        prompt(game, 'rent', { rent });
        return;
    }
    api.payRent(game, rent);
}

export function coreRentPaid(game, visitor, owner, payment, api) {
    const lot = game.lots[payment.index];
    const kind = api.tiles[payment.index].kind;
    const player = game.players[owner];
    const state = player.run.cores;
    const tenant = game.players[visitor];
    if (payment.over) {
        delete state.overload;
        lot.frozenUntil = game.run.round + 2;
    }
    if (payment.welcome) delete state.welcome;
    if (payment.userAmount >= 100 && coreEligible(tenant, 've-di-qua-pho')) {
        take(tenant, 've-di-qua-pho');
        tenant.run.cores.walkPass = true;
    }
    if (kind === 'service' && hasCityCore(player, 'dau-tu-dien-nuoc')) {
        const seen = state.paidUtilities ??= [];
        if (!seen.includes(payment.index)) { seen.push(payment.index); player.cash += 60; }
    }
    const turn = visitor + '/' + tenant.run.turns;
    if (api.tiles[payment.index].group != null && api.tiles[payment.index].group === state.communityGroup &&
        state.communityTurn !== turn && (state.communityMarks ?? 0) < 3) {
        state.communityTurn = turn;
        state.communityMarks = (state.communityMarks ?? 0) + 1;
    }
    if (state.greenBook === payment.index) {
        delete state.greenBook;
        player.cash += 150;
    }
    const share = lot.coreShare;
    const seller = share && game.players[share.seller];
    if (seller && !seller.out && share.seller !== owner) {
        const amount = Math.min(share.left, Math.floor(payment.received / 2));
        player.cash -= amount;
        seller.cash += amount;
        share.left -= amount;
        if (--share.count === 0 || share.left === 0) delete lot.coreShare;
    }
    coreEventAction(game, 'rent-' + kind, owner);
}

export function coreEndTurn(game) {
    const player = person(game);
    const state = player.run?.cores;
    if (state?.bailRefund && !player.out) player.cash += state.bailRefund;
    if (state) delete state.bailRefund;
}

export function coreBailPaid(game) {
    const player = person(game);
    if (!hasCityCore(player, 'luat-su-khu-pho')) return;
    const state = player.run.cores;
    if ((state.bailRefunds ?? 0) >= 2) return;
    state.bailRefunds = (state.bailRefunds ?? 0) + 1;
    state.bailRefund = (state.bailRefund ?? 0) + 50;
}

export function coreTurnBills(game) {
    const player = person(game);
    const { turns, cores: state } = player.run;
    if (state.deposit?.due <= turns) {
        player.cash += 150;
        delete state.deposit;
    }
    if (state.redeemed?.due <= turns) {
        const lot = game.lots[state.redeemed.index];
        if (lot.owner === game.turn && !lot.mortgaged) player.cash += 50;
        delete state.redeemed;
    }
    const due = [];
    for (const name of ['installment', 'rentLoan']) {
        if (!(state[name]?.due <= turns)) continue;
        due.push({ amount: state[name].amount, name: state[name].label });
        delete state[name];
    }
    if (player.run.loan?.due <= turns) {
        due.push({ amount: player.run.loan.amount, name: 'khoản vay ngân hàng' });
        player.run.loan = null;
    }
    return due;
}

const contractEvents = ['build', 'buy', 'buy', 'rent-transit', 'rent-transit', 'rent-service', 'rent-service',
    'rent-land', 'rent-pay', 'start', 'mortgage', 'pair', 'chance', 'roll', 'shop'];
const contractLabels = {
    build: 'xây công trình', buy: 'mua tài sản', 'rent-transit': 'thu thuê nhà ga', 'rent-service': 'thu thuê điện nước',
    'rent-land': 'thu thuê đất', 'rent-pay': 'trả tiền thuê', start: 'qua Khởi hành', mortgage: 'thế chấp',
    pair: 'tung đôi', chance: 'rút Cơ hội', roll: 'tung xúc xắc', shop: 'mua ở Công viên'
};

export function coreEventAction(game, action, seat = game.turn) {
    if (game.run?.world == null) return;
    const round = game.run.round;
    if (['build', 'mortgage'].includes(action) && game.run.coreFirstActionRound !== round) {
        game.run.coreFirstActionRound = round;
        for (const player of game.players) {
            const state = player.run.cores;
            if (player.out || state.news?.round !== round || state.news.action !== action) continue;
            state.newsWins = (state.newsWins ?? 0) + 1;
            player.cash += 100;
        }
    }
    const player = game.players[seat];
    const state = player.run.cores;
    if (state.contract?.round === round && state.contract.action === action) {
        delete state.contract;
        player.cash += 100;
    }
}

export function coreTradeCondition(game, offer, api) {
    return (offer.coreShare == null || [0, 1].includes(offer.coreShare)) &&
        (!offer.coreShare || coreEligible(person(game), 'doi-chu-giu-dong-tien') &&
            offer.lot >= 0 && api.tiles[offer.lot].kind === 'land' && offer.receiveCash > offer.cash && !game.lots[offer.lot].coreShare);
}

export function coreTrade(game, offer) {
    if (!game.run) return;
    const seller = person(game);
    if (offer.coreShare) {
        take(seller, 'doi-chu-giu-dong-tien');
        game.lots[offer.lot].coreShare = { seller: game.turn, left: 120, count: 2 };
    }
    if (offer.lot >= 0 || offer.receiveLot >= 0) {
        const seats = [game.turn, offer.partner];
        const pair = [...seats].sort().join('/');
        const pairs = game.run.coreBrokerPairs ??= [];
        if (!pairs.includes(pair)) {
            const eligible = seats.filter(seat => {
                const player = game.players[seat];
                return hasCityCore(player, 'phi-moi-gioi') && (player.run.cores.brokerFees ?? 0) < 2;
            });
            if (eligible.length) {
                pairs.push(pair);
                for (const seat of eligible) {
                    const state = game.players[seat].run.cores;
                    state.brokerFees = (state.brokerFees ?? 0) + 1;
                }
                for (const seat of seats) game.players[seat].cash += 40;
            }
        }
    }
    for (const seat of [game.turn, offer.partner]) {
        const state = game.players[seat].run.cores;
        if ([offer.lot, offer.receiveLot].includes(state.redeemed?.index)) delete state.redeemed;
    }
}

export function corePromoteItem(player) {
    if (player.run.cores.reserveItem != null && player.run.items.length < 3) {
        player.run.items.push(player.run.cores.reserveItem);
        delete player.run.cores.reserveItem;
    }
}

export function coreCanShop(player) {
    return player.run.items.length < 3 ||
        hasCityCore(player, 'tu-do-du-phong') && player.run.cores.reserveItem == null;
}

export function coreStoreItem(player, id) {
    if (player.run.items.length < 3) player.run.items.push(id);
    else player.run.cores.reserveItem = id;
}

export function coreMissionBonus(player) {
    if (!player.run.cores.researched) return;
    player.cash += 60;
    delete player.run.cores.researched;
}

function canMoveHouse(game, from, to, api) {
    const source = game.lots[from], dest = game.lots[to], group = api.tiles[from]?.group;
    if (from === to || group == null || api.tiles[to]?.group !== group || source?.owner !== game.turn || dest?.owner !== game.turn || api.haunted(game, to) ||
        source.level < 1 || source.level > 4 || dest.level >= 4) return false;
    const indices = api.groupIndices(from);
    if (!indices.every(index => game.lots[index].owner === game.turn && !game.lots[index].mortgaged)) return false;
    const levels = indices.map(index => game.lots[index].level + Number(index === to) - Number(index === from));
    return Math.max(...levels) - Math.min(...levels) <= 1;
}

function loans(player) {
    const entries = [player.run.loan, player.run.cores.installment, player.run.cores.rentLoan];
    return entries.map((entry, index) => {
        if (!entry) return null;
        const principal = entry.principal ?? (index === 0 ? entry.amount - (entry.interest ?? 0) : entry.amount);
        return { index, amount: entry.amount, fee: Math.min(60, entry.amount - principal) };
    });
}

export function coreDraftEligible(game, seat, id, api) {
    const player = game.players[seat];
    if (id === 'tat-toan-som') return loans(player).some(loan => loan?.fee > 0);
    if (id === 'phien-thanh-ly-cuoi') return game.lots.some((lot, index) => lot?.owner === seat &&
        lot.level > 0 && lot.level < 5 && lot.level === Math.max(...api.groupIndices(index).map(i => game.lots[i].level)));
    if (id === 'mo-kho-khan-cap') return Boolean(player.run.items.length);
    return true;
}

function canSupplyExchangeLot(game, index, api) {
    const lot = game.lots[index];
    return api.tiles[index]?.kind === 'land' && lot.owner === game.turn && lot.level === 0 && !lot.mortgaged;
}

export function coreChoices(game, selected, api) {
    const player = person(game);
    if (!player.run || game.tradeOffer && game.phase !== 'core-choice') return [];
    const state = player.run.cores;
    const pending = game.corePrompt;
    if (game.phase === 'core-choice') {
        switch (pending.type) {
            case 'dice': return [...pending.options, skip];
            case 'rail': return [...pending.stops.map(index => opportunity('duong-tau-rieng', 'Đi tới ' + api.tiles[index].name, index)), skip];
            case 'start': return [
                ...(pending.save ? [opportunity('ket-tiet-kiem', 'Gửi 100, nhận 150 sau ba lượt')] : []),
                ...(pending.gamble ? [opportunity('canh-bac-cuoi-vong', 'Bỏ 200 để đặt cược nhận 400')] : []), skip
            ];
            case 'chance': return [opportunity('la-bai-up', 'Bỏ lá và rút lá kế tiếp'), opportunity('skip', 'Dùng lá vừa rút')];
            case 'rent': {
                const amount = pending.rent.amount - pending.rent.cover;
                return [
                    ...(coreEligible(player, rentShield) ? [opportunity(rentShield, 'Ngân hàng trả giúp ' + Math.min(150, amount))] : []),
                    ...(coreEligible(player, 'loi-thoat-hiem') ? [opportunity('loi-thoat-hiem', 'Vào tù để được bù tối đa 200')] : []),
                    opportunity('skip', 'Trả tiền thuê bình thường')
                ];
            }
        }
    }
    const choices = [];
    const at = api.tiles[selected];
    const lot = game.lots[selected];
    const mine = lot?.owner === game.turn;
    const has = id => hasCityCore(player, id);
    const ready = id => coreEligible(player, id);
    const offer = (id, label, value) => choices.push(opportunity(id, label, value));
    if (withinPhase(game, 'roll', 'buy')) {
        if (has('cong-trinh-tra-gop') && !state.installment && state.installmentRound !== game.run.round && api.canBuild(game, selected))
            offer('cong-trinh-tra-gop', 'Xây trả góp · ' + (api.buildPrice(game, selected) + 25) + ' sau hai lượt', selected);
        if (ready('von-quay-vong') && mine && lot.mortgaged && player.cash >= api.equity(selected, lot))
            offer('von-quay-vong', 'Chuộc chỉ trả gốc · ' + api.equity(selected, lot), selected);
        if (ready('khu-pho-tu-quan') && mine && at.group != null) {
            if (state.communityGroup == null && api.groupIndices(selected).every(index => game.lots[index].owner === game.turn))
                offer('khu-pho-tu-quan', 'Chọn nhóm tự quản', selected);
            else if (at.group === state.communityGroup && state.communityMarks >= 3 && lot.level < 4 && api.canBuild(game, selected))
                offer('khu-pho-tu-quan', 'Dùng 3 dấu để xây một nhà', selected);
        }
        if (ready('doi-cong-trinh') && mine && at.group != null) {
            if (state.houseSource != null && canMoveHouse(game, state.houseSource, selected, api))
                offer('doi-cong-trinh', 'Chuyển nhà tới ' + at.name, selected);
            if (lot.level > 0 && lot.level < 5 && state.houseSource !== selected)
                offer('house-source', 'Chọn ' + at.name + ' làm nhà nguồn', selected);
        }
        if (ready('chot-so-xanh') && mine && !lot.mortgaged) offer('chot-so-xanh', 'Đánh dấu nguồn thuê · Thưởng 150', selected);
    }
    if (game.phase === 'roll') {
        if (has(lotPrediction) && at?.kind === 'land' && lot.owner === null &&
            !game.run.closedPredictionGroups?.includes(at.group) &&
            (!state.lotPrediction || game.players[state.lotPrediction.seat].out)) {
            game.players.forEach((candidate, seat) => {
                if (candidate.out) return;
                const name = seat === game.turn ? 'Bạn' : 'Người chơi ' + (seat + 1);
                offer(lotPrediction, 'Dự đoán ' + at.name + ' · ' + name, selected * game.players.length + seat);
            });
        }
        if (at?.kind === 'land') {
            if (ready(lotExchange)) {
                if (lot.owner === null && canSupplyExchangeLot(game, state.exchangeLot, api) && at.price <= api.tiles[state.exchangeLot].price)
                    offer(lotExchange, 'Đổi lấy ' + at.name + ' miễn phí', selected);
                if (state.exchangeLot !== selected && canSupplyExchangeLot(game, selected, api))
                    offer('chon-lo-de-doi', 'Chọn ' + at.name + ' để đem đổi', selected);
            }
            if (ready(buildingPermit) && canSupplyExchangeLot(game, selected, api) && !api.haunted(game, selected))
                offer(buildingPermit, 'Xây miễn phí một nhà tại ' + at.name, selected);
            if (ready(missingLot) && lot.owner === null && player.cash >= at.price &&
                api.groupIndices(selected).every(index => index === selected || game.lots[index].owner === game.turn))
                offer(missingLot, 'Mua ngay ' + at.name + ' · ' + at.price, selected);
        }
        if (ready('luoi-dien-qua-tai') && mine && at.kind === 'service' && !lot.mortgaged)
            offer('luoi-dien-qua-tai', 'Bật quá tải ở ' + at.name, selected);
        if (ready('giu-chan-khach') && mine && at.kind === 'land' && !lot.mortgaged)
            offer('giu-chan-khach', 'Giảm giá thuê ở ' + at.name + ' trong vòng này', selected);
        if (!player.jail) {
            if (state.walkPass) offer('ve-di-qua-pho', 'Dùng vé đi ba ô');
            const distance = at ? (selected - player.position + api.tiles.length) % api.tiles.length : 0;
            if (ready('ban-do-giao-thong') && !state.forecast && distance >= 2 && distance <= 12)
                offer('ban-do-giao-thong', 'Dự đoán dừng ở ' + at.name, selected);
            if (ready('van-bai-cuoi') && !state.forecast)
                forecasts.forEach(([, name], index) => offer('van-bai-cuoi', 'Dự đoán · ' + name, index));
        }
        if (game.run.warning != null) {
            const next = game.run.round + 1;
            if (has('phong-vien-khu-pho') && state.news?.round !== next && (state.newsWins ?? 0) < 2) {
                offer('phong-vien-khu-pho', 'Dự đoán sự kiện · Có người xây trước', 0);
                offer('phong-vien-khu-pho', 'Dự đoán sự kiện · Có người thế chấp trước', 1);
            }
            if (ready('hop-dong-theo-su-kien')) {
                const target = contractEvents[game.run.warning];
                offer('hop-dong-theo-su-kien', 'Nhận hợp đồng · ' + contractLabels[target]);
            }
        }
        if (has('dieu-tra-khu-pho') && player.run.mission == null && player.run.missionChoices.length && !state.researched)
            offer('dieu-tra-khu-pho', 'Đổi danh sách nhiệm vụ');
        if (ready('tat-toan-som')) {
            for (const entry of loans(player)) {
                if (entry?.fee > 0 && player.cash >= entry.amount - entry.fee)
                    offer('tat-toan-som', 'Tất toán · Trả ' + (entry.amount - entry.fee) + ', giảm ' + entry.fee, entry.index);
            }
        }
    }
    if (withinPhase(game, 'roll', 'buy', 'debt') && ready('phien-thanh-ly-cuoi') && mine && lot.level < 5 && api.management(game, selected).sell)
        offer('phien-thanh-ly-cuoi', 'Thanh lý một nhà · Nhận ' + Math.floor(at.build * .75), selected);
    if (game.phase === 'debt') {
        if (ready('bao-lanh-khoan-thue') && game.debt.rent && player.cash < game.debt.amount)
            offer('bao-lanh-khoan-thue', 'Ứng ' + Math.min(150, game.debt.amount - player.cash) + ' tiền thuê');
        if (ready('mo-kho-khan-cap')) player.run.items.forEach((id, slot) =>
            offer('mo-kho-khan-cap', 'Bỏ ' + cityItems[id].name + ' để giảm nợ', slot));
    }
    if (game.phase === 'shop' && oncePerRound(game, player, 'cho-do-cu')) player.run.items.forEach((id, slot) => {
        offer('market-sell', 'Bán ' + cityItems[id].name + ' · Nhận ' + Math.floor(cityItems[id].price / 2), slot);
        if (cityItems.some((entry, i) => i !== id && entry.price <= cityItems[id].price))
            offer('market-exchange', 'Đổi ' + cityItems[id].name, slot);
    });
    return choices;
}

function resolvePrompt(game, id, value, api) {
    const player = person(game);
    const state = player.run.cores;
    const pending = game.corePrompt;
    game.corePrompt = null;
    switch (pending.type) {
        case 'dice':
            if (id === 'hai-mat-xuc-xac') state[id] = game.run.round;
            else if (id !== 'skip') take(player, id);
            if (id === 'dung-dung-luc') {
                if (value === 0) player.cash += 100;
                else {
                    const items = cityItems.flatMap((item, index) => item.price <= 95 ? [index] : []);
                    player.run.items.push(items[cityRandom(game, items.length)]);
                }
            }
            return api.resolveRoll(game, game.dice, id === 'dung-dung-luc' || id === 'skip' ? 0 : value,
                ['hai-mat-xuc-xac', 'dung-dung-luc', 'duong-vong-cuoi-pho'].includes(id));
        case 'rail':
            game.phase = 'end';
            if (id === 'skip') return true;
            state[id] = game.run.round;
            api.travel(game, api.forward(game, value), false);
            return true;
        case 'chance': {
            game.phase = 'end';
            state['la-bai-up'] = game.run.round;
            let next = pending.card;
            if (id === 'la-bai-up') {
                next = game.decks.chance.shift();
                game.decks.chance.push(pending.card);
            }
            api.applyCard(game, 'chance', next);
            return true;
        }
        case 'start':
            if (id === 'ket-tiet-kiem') {
                player.cash -= 100;
                state.deposit = { due: player.run.turns + 3 };
            } else if (id === 'canh-bac-cuoi-vong') {
                player.cash -= 200;
                take(player, id);
                state.gambleOpen = true;
            }
            api.land(game, pending.rule);
            return true;
        case 'rent':
            if (id === 'loi-thoat-hiem') {
                take(player, id);
                game.travel = [];
                api.jail(game, 'Đã dùng Lối thoát hiểm.');
                pending.rent.cover += Math.min(200, pending.rent.amount - pending.rent.cover);
            }
            if (id === rentShield) {
                take(player, id);
                pending.rent.cover += Math.min(150, pending.rent.amount - pending.rent.cover);
            }
            api.payRent(game, pending.rent);
            return true;
        default: return false;
    }
}

export function applyCityCoreAction(game, id, value, api) {
    if (!Number.isSafeInteger(value)) return false;
    const selected = id === lotPrediction ? Math.floor(value / game.players.length) : value;
    if (!coreChoices(game, selected, api).some(choice => choice.id === id && choice.value === value)) return false;
    const player = person(game);
    const { cores: state, turns, items } = player.run;
    if (game.phase === 'core-choice') return resolvePrompt(game, id, value, api);
    const lot = game.lots[value];
    switch (id) {
        case 'chon-lo-de-doi': state.exchangeLot = value; break;
        case lotExchange:
            Object.assign(game.lots[state.exchangeLot], { owner: null, level: 0, mortgaged: false });
            delete game.lots[state.exchangeLot].trait;
            lot.owner = game.turn;
            delete state.exchangeLot;
            take(player, id);
            coreResolveLotPrediction(game, value, game.turn, api);
            break;
        case buildingPermit:
            api.build(game, value);
            take(player, id);
            break;
        case missingLot:
            if (!api.purchaseLot(game, value, api.tiles[value].price)) return false;
            take(player, id);
            break;
        case 'cong-trinh-tra-gop': {
            const price = api.buildPrice(game, value);
            state.installment = { amount: price + 25, principal: price, due: turns + 2, label: 'công trình trả góp' };
            state.installmentRound = game.run.round;
            api.build(game, value);
            break;
        }
        case lotPrediction:
            state.lotPrediction = { index: selected, seat: value % game.players.length };
            delete state.lotPredictionResult;
            break;
        case 'khu-pho-tu-quan':
            if (state.communityGroup == null) state.communityGroup = api.tiles[value].group;
            else { take(player, id); api.build(game, value); }
            break;
        case 'house-source': state.houseSource = value; break;
        case 'doi-cong-trinh': game.lots[state.houseSource].level--; lot.level++; take(player, id); break;
        case 'luoi-dien-qua-tai': state.overload = value; take(player, id); break;
        case 've-di-qua-pho': state.walkPass = false; api.travel(game, 3, true); break;
        case 'ban-do-giao-thong': state.forecast = { index: value }; take(player, id); break;
        case 'van-bai-cuoi': state.forecast = { kind: forecasts[value][0] }; take(player, id); break;
        case 'phong-vien-khu-pho':
            state.news = { round: game.run.round + 1, action: value === 0 ? 'build' : 'mortgage' };
            break;
        case 'bao-lanh-khoan-thue': {
            const amount = Math.min(150, game.debt.amount - player.cash);
            player.cash += amount;
            state.rentLoan = { amount: amount + 20, principal: amount, due: turns + 2, label: 'bảo lãnh tiền thuê' };
            take(player, id);
            break;
        }
        case 'von-quay-vong':
            player.cash -= api.equity(value, lot);
            lot.mortgaged = false;
            state.redeemed = { index: value, due: turns + 2 };
            take(player, id);
            break;
        case 'dieu-tra-khu-pho': {
            const previous = [...player.run.missionChoices];
            missionOptions(game, player, previous);
            state.researched = true;
            break;
        }
        case 'hop-dong-theo-su-kien':
            state.contract = { round: game.run.round + 1, action: contractEvents[game.run.warning] };
            take(player, id);
            break;
        case 'mo-kho-khan-cap': {
            const [item] = items.splice(value, 1);
            const amount = Math.min(150, game.debt.amount, cityItems[item].price);
            game.debt.amount -= amount;
            game.debt.bankCredit = (game.debt.bankCredit ?? 0) + amount;
            corePromoteItem(player);
            take(player, id);
            break;
        }
        case 'chot-so-xanh': state.greenBook = value; take(player, id); break;
        case 'phien-thanh-ly-cuoi': lot.level--; player.cash += Math.floor(api.tiles[value].build * .75); take(player, id); break;
        case 'giu-chan-khach': state.welcome = { index: value, round: game.run.round }; take(player, id); break;
        case 'tat-toan-som': {
            const entry = loans(player)[value];
            player.cash -= entry.amount - entry.fee;
            if (!value) player.run.loan = null;
            else delete state[value === 1 ? 'installment' : 'rentLoan'];
            take(player, id);
            break;
        }
        case 'market-sell':
        case 'market-exchange': {
            const item = items[value];
            const price = cityItems[item].price;
            if (id === 'market-sell') {
                items.splice(value, 1);
                player.cash += Math.floor(price / 2);
                corePromoteItem(player);
            } else {
                const candidates = cityItems.flatMap((entry, index) => index !== item && entry.price <= price ? [index] : []);
                if (!candidates.length) return false;
                items[value] = candidates[cityRandom(game, candidates.length)];
            }
            state['cho-do-cu'] = game.run.round;
            break;
        }
        default: return false;
    }
    if (game.phase === 'roll' || game.phase === 'buy' || game.phase === 'shop' || game.phase === 'debt') {
        const entry = cityUpgrades[ids.get(id)];
        if (entry) api.say(game, 'Đã dùng ' + entry.name + '.');
    }
    return true;
}

export function coreProgress(game, seat, tiles) {
    const player = game.players[seat];
    const state = player.run?.cores;
    if (!state) return [];
    const predictionResult = state.lotPredictionResult;
    return [
        ...(state.deposit ? ['Két tiết kiệm · còn ' + (state.deposit.due - player.run.turns) + ' lượt'] : []),
        ...['installment', 'rentLoan'].flatMap(key => state[key] ?
            [state[key].label + ' · ' + state[key].amount + ' đến hạn sau ' + (state[key].due - player.run.turns) + ' lượt'] : []),
        ...(state.communityGroup != null && !state['khu-pho-tu-quan'] ? ['Khu phố tự quản · ' + (state.communityMarks ?? 0) + '/3 dấu'] : []),
        ...(state.reserveItem != null ? ['Ô dự phòng · ' + cityItems[state.reserveItem].name] : []),
        ...(state.forecast ? ['Dự đoán lần tung kế tiếp · ' + (tiles[state.forecast.index]?.name || forecasts.find(([kind]) => kind === state.forecast.kind)?.[1])] : []),
        ...(state.contract ? ['Hợp đồng vòng ' + state.contract.round + ' · ' + contractLabels[state.contract.action]] : []),
        ...(hasCityCore(player, 'giay-thong-hanh-do-thi') && !state['giay-thong-hanh-do-thi'] ?
            ['Giấy thông hành · ' + (Number(Boolean(state.visitedChance)) + Number(Boolean(state.visitedPost))) + '/2 dấu'] : []),
        ...(state.gambleOpen ? ['Canh bạc · Mua tài sản trước lần qua Khởi hành tiếp theo'] : []),
        ...(state.lotPrediction && !game.players[state.lotPrediction.seat].out ?
            ['Dự đoán ' + tiles[state.lotPrediction.index].name + ' · ' +
                (state.lotPrediction.seat === seat ? 'Bạn' : 'Người chơi ' + (state.lotPrediction.seat + 1))] : []),
        ...(predictionResult ? [(predictionResult.won ? 'Đoán đúng ' : 'Đoán sai ') +
            tiles[predictionResult.index].name + (predictionResult.won ? ' · Nhận 200' : '')] : []),
        ...(state.exchangeLot != null && game.lots[state.exchangeLot]?.owner === seat ?
            ['Đổi lô miễn phí · Đã chọn ' + tiles[state.exchangeLot].name] : [])
    ];
}
