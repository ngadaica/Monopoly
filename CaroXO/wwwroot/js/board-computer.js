import { caroDirections, caroSize, onCaroBoard, winningLine } from './caro.js?v=2';
import { horseFinish, legalHorses, moveHorse, rollHorse } from './horse.js?v=3';
import {
    cityManagement, cityTiles, validTrade, cityPurchasePrice, cityCanUseItem,
    citySkillTargets, cityShopPrice, cityUnderdog, cityActiveSeat, cityCoreActions, cityHauntedTurns, coreCanShop, hasCityCore,
    cityAuctionMinimum, cityDueMortgages, cityEvolutionDecision, cityCanUseEvolutionBuild, cityCanUsePermitBuild, cityItemChoices
} from './city.js?v=6';
import { cityArsonist, cityBottomlessBagPrice, cityCharacters, cityItems, cityUpgrades } from './city-roguelite.js';

const randomItem = items => items[Math.floor(Math.random() * items.length)];

function caroCandidates(cells) {
    const nearby = new Set();
    cells.forEach((mark, index) => {
        if (!mark) return;
        const row = Math.floor(index / caroSize);
        const col = index % caroSize;
        for (let r = row - 2; r <= row + 2; r++) {
            for (let c = col - 2; c <= col + 2; c++) {
                const cell = r * caroSize + c;
                if (onCaroBoard(r, c) && !cells[cell]) nearby.add(cell);
            }
        }
    });
    return [...nearby];
}

const caroWin = 100000;
const openLine = [0, 4, 22, 140, 1600];
const halfOpenLine = [0, 1, 5, 25, 220];

function caroStrength(cells, cell, mark) {
    if (winningLine(cells, cell, mark).length) return caroWin;
    const row = Math.floor(cell / caroSize);
    const col = cell % caroSize;
    let score = 0;
    for (const [dr, dc] of caroDirections) {
        let length = 1;
        let open = 0;
        for (const sign of [-1, 1]) {
            let r = row + dr * sign;
            let c = col + dc * sign;
            while (onCaroBoard(r, c) && cells[r * caroSize + c] === mark) {
                length++;
                r += dr * sign;
                c += dc * sign;
            }
            if (onCaroBoard(r, c) && !cells[r * caroSize + c]) open++;
        }
        if (length < 5 && open) score += (open === 2 ? openLine : halfOpenLine)[length];
    }
    return score;
}

export function chooseCaroMove(game, level) {
    const { cells, player } = game;
    const candidates = caroCandidates(cells);
    if (!candidates.length) return cells.indexOf('') === -1 ? null : Math.floor(cells.length / 2);
    if (level === 'easy') return randomItem(candidates);
    const opponent = player === 'X' ? 'O' : 'X';
    const ranked = candidates.map(cell => {
        const attack = caroStrength(cells, cell, player);
        const defense = caroStrength(cells, cell, opponent);
        return { cell, attack, defense, score: attack + defense * 0.9 };
    }).sort((a, b) => b.score - a.score);
    const win = ranked.find(move => move.attack === caroWin);
    if (win) return win.cell;
    if (level === 'medium') return ranked[0].cell;

    let bestCell = ranked[0].cell;
    let bestScore = -Infinity;
    const position = cells.slice();
    for (const move of ranked.slice(0, 8)) {
        position[move.cell] = player;
        let threat = 0;
        let winningReplies = 0;
        for (const reply of caroCandidates(position)) {
            threat = Math.max(threat, caroStrength(position, reply, opponent));
            if (winningLine(position, reply, player).length) winningReplies++;
        }
        position[move.cell] = '';
        const fork = threat < caroWin && winningReplies > 1 ? caroWin / 2 : 0;
        const score = move.score - threat * 1.1 + fork;
        if (score > bestScore) {
            bestScore = score;
            bestCell = move.cell;
        }
    }
    return bestCell;
}

const horseCopy = game => ({ ...game, horses: game.horses.map(pieces => pieces.slice()) });

function horseRisk(game, seat, piece) {
    if (game.turn === seat || game.phase !== 'roll') return 0;
    let capturingRolls = 0;
    for (let die = 1; die <= 6; die++) {
        const reply = horseCopy(game);
        rollHorse(reply, die);
        const canCapture = legalHorses(reply).some(move => {
            const after = horseCopy(reply);
            moveHorse(after, move);
            return after.horses[seat][piece] === -1;
        });
        if (canCapture) capturingRolls++;
    }
    return capturingRolls / 6;
}

export function chooseHorseMove(game, level) {
    const moves = legalHorses(game);
    if (!moves.length) return null;
    if (level === 'easy') return randomItem(moves);
    const seat = game.turn;
    let best = moves[0];
    let bestScore = -Infinity;
    for (const piece of moves) {
        const after = horseCopy(game);
        moveHorse(after, piece);
        const step = after.horses[seat][piece];
        if (after.winner === seat) return piece;
        const captured = game.horses.flatMap((pieces, player) => pieces.filter((before, i) =>
            before >= 0 && after.horses[player][i] === -1));
        const score = step * 0.35 + (step === 0 ? 12 : 0) + (step === horseFinish ? 44 : 0) +
            captured.reduce((sum, progress) => sum + 24 + progress * 0.7, 0) -
            (level === 'hard' ? horseRisk(after, seat, piece) * (32 + step) : 0);
        if (score > bestScore) {
            bestScore = score;
            best = piece;
        }
    }
    return best;
}

const cityAction = (type, value) => ({ type, data: { value } });
const cityManage = (index, value) => ({ type: 'manage', data: { index, value } });

function cityValue(game, index, seat) {
    const tile = cityTiles[index];
    const partners = cityTiles.filter((other, i) => i !== index && game.lots[i]?.owner === seat &&
        (tile.kind === 'land' ? other.group === tile.group : other.kind === tile.kind)).length;
    return tile.price * (1 + partners * (tile.kind === 'land' ? 0.55 : 0.18));
}

function cityReserve(game, seat) {
    const position = game.players[seat].position;
    const upcomingRent = Array.from({ length: 11 }, (_, i) => {
        const index = (position + 2 + i) % cityTiles.length;
        const lot = game.lots[index];
        if (lot?.owner == null || lot.owner === seat || lot.mortgaged) return 0;
        const tile = cityTiles[index];
        return (tile.rent ?? 40) * (lot.level ? [0, 3, 5, 9, 13, 18][lot.level] : 1);
    });
    return Math.max(160, Math.ceil(Math.max(...upcomingRent) * 0.75));
}

export function chooseCityAction(game, level, offer, seat = cityActiveSeat(game)) {
    const { turn, phase, players, lots } = game;
    const { cash, position, jail, passes } = players[turn];
    const hard = level === 'hard';
    const easy = level === 'easy';
    if (game.run?.draft) {
        const draft = game.run.draft;
        const { choices, rolls } = draft.offers[seat];
        const value = easy ? choices[0] : [...choices].sort((a, b) => cityUpgrades[b].rarity - cityUpgrades[a].rarity)[0];
        return { type: 'upgrade', data: { value, draft: draft.id, rolls } };
    }
    if (game.evolutionPrompt) {
        const { kind, price } = game.evolutionPrompt;
        const options = cityEvolutionDecision(game).options;
        const value = kind === 'gamble' ? Number(game.dice.reduce((sum, die) => sum + die, 0) <= game.dice.length * 3.5) :
            kind === 'parity' ? Number(Math.random() < .5) :
            kind === 'bricks' && (price > 150 || players[seat].cash - price < 200) ? -1 : options[0].value;
        return cityAction('evolution', value);
    }
    if (offer) {
        if (!validTrade(game, offer)) return cityAction('trade-answer', 0);
        const seat = offer.partner;
        const value = index => index < 0 ? 0 : hard ? cityValue(game, index, seat) : cityTiles[index].price;
        const incoming = offer.cash + value(offer.lot) + (offer.pass >= 0 ? 40 : 0);
        const outgoing = offer.receiveCash + value(offer.receiveLot) + (offer.receivePass >= 0 ? 40 : 0);
        const keepsCash = !offer.receiveCash || players[seat].cash + offer.cash - offer.receiveCash >= cityReserve(game, seat);
        return cityAction('trade-answer', Number(incoming >= outgoing * (hard ? 1.12 : 1) && (!hard || keepsCash)));
    }
    if (game.run) {
        const choice = chooseCityRunAction(game, level);
        if (choice) return choice;
    }
    if (phase === 'auction') {
        const { index, bid, current, floor, priorityBuyer, foreclosure } = game.auction;
        if (bid < floor && priorityBuyer === current) return cityAction('bid', 0);
        const price = Math.max(cityAuctionMinimum(game.auction), floor ?? 0);
        const value = hard ? cityValue(game, index, current) : cityTiles[index].price * (easy ? 0.45 : 0.8);
        const limit = Math.max(value, foreclosure ? cityTiles[index].price : 0);
        const reserve = hard ? cityReserve(game, current) : easy ? 0 : 100;
        return cityAction('bid', price <= Math.min(limit, players[current].cash - reserve) ? price : 0);
    }
    if (phase === 'buy') {
        const price = cityPurchasePrice(game, position);
        const reserve = hard ? cityReserve(game, turn) * price / cityValue(game, position, turn) : easy ? 0 : 100;
        const buy = cash - price >= reserve && (!easy || Math.random() < 0.65);
        return cityAction(buy ? 'buy' : 'auction');
    }
    if (phase === 'mortgage-due') {
        const index = cityDueMortgages(game).find(index => cityManagement(game, index).redeem);
        return index === undefined ? cityAction('finish-mortgage') : cityManage(index, 'redeem');
    }
    if (phase === 'debt') {
        if (cash >= game.debt.amount) return cityAction('settle');
        const assets = lots.flatMap((_, index) => {
            const { sell, mortgage } = cityManagement(game, index);
            const amount = sell || mortgage;
            if (!amount) return [];
            const value = sell ? cityTiles[index].build : cityValue(game, index, turn);
            return [{ index, operation: sell ? 'sell' : 'mortgage', score: hard ? value : -amount }];
        }).sort((a, b) => a.score - b.score);
        return assets.length ? cityManage(assets[0].index, assets[0].operation) : cityAction('bankrupt');
    }
    if (phase !== 'roll') return null;
    const freeBuild = lots.findIndex((_, index) => cityCanUseEvolutionBuild(game, index));
    if (freeBuild >= 0) return { type: 'evolution-build', data: { index: freeBuild } };
    if (jail && passes) return cityAction('jail', 1);
    const reserve = hard ? cityReserve(game, turn) : 250;
    if (jail && !easy && cash >= reserve + 50) return cityAction('jail', 0);
    if (!easy && (!jail || !hard)) {
        const improvements = lots.flatMap((_, index) => {
            const { build, redeem } = cityManagement(game, index);
            const amount = build || (hard ? redeem : 0);
            if (!amount || cash - amount < reserve) return [];
            const income = build ? cityTiles[index].rent * [1, 2, 4, 4, 5][lots[index].level] : cityValue(game, index, turn) * 0.15;
            return [{ index, operation: build ? 'build' : 'redeem', score: income / amount }];
        }).sort((a, b) => b.score - a.score);
        if (improvements.length) return cityManage(improvements[0].index, improvements[0].operation);
    }
    return cityAction('roll');
}

function chooseCityRunAction(game, level) {
    const { turn, phase, players, lots, run } = game;
    const player = players[turn];
    const { position } = player;
    const personal = player.run;
    const useCore = ({ id, value }) => ({ type: 'city-core', data: { core: id, value } });
    if (phase === 'core-choice') {
        const options = cityCoreActions(game, player.position);
        const useful = options.find(({ id }) => id === 'la-chan-tien-thue' ||
            id === 'loi-thoat-hiem' && game.corePrompt.rent.amount >= Math.max(170, player.cash) ||
            id === 'ket-tiet-kiem' && player.cash > 650);
        return useCore(useful ?? options.find(({ id }) => id === 'skip'));
    }
    if (phase === 'character') return cityAction('character', randomItem([...cityCharacters.keys()]));
    if (phase === 'mission' || phase === 'roll' && personal.missionChoices.length)
        return cityAction('mission', personal.missionChoices[0]);
    if (phase === 'reroll') return game.dice.reduce((sum, die) => sum + die, 0) <= 5 + (game.dice.length - 2) * 3 && game.dice[0] !== game.dice[1]
        ? cityAction('skill', 0) : cityAction('keep-roll');
    if (phase === 'shop') {
        const bag = cityCoreActions(game, player.position).find(({ id }) => id === 'tui-khong-day');
        if (bag && player.cash - cityBottomlessBagPrice >= 450) return useCore(bag);
        const useful = run.shop.find(id => cityItems[id].id !== 'refresh' && player.cash - cityShopPrice(game, id) >= 450);
        return useful !== undefined && personal.items.length < 2 && coreCanShop(player) ? cityAction('shop-buy', useful) : cityAction('shop-leave');
    }
    if (phase === 'buy') {
        const coupon = personal.items.findIndex(id => cityItems[id].id === 'coupon');
        if (cityCanUseItem(game, coupon, player.position)) return { type: 'item', data: { value: coupon, index: player.position } };
    }
    if (phase === 'debt' && player.cash < game.debt.amount) {
        const aid = cityCoreActions(game, player.position).find(({ id }) => id === 'mo-kho-khan-cap');
        if (aid) return useCore(aid);
        const bailout = personal.items.findIndex(id => cityItems[id].id === 'bailout');
        if (cityCanUseItem(game, bailout, player.position)) return { type: 'item', data: { value: bailout, index: player.position } };
        if (!personal.rescued && cityUnderdog(game, turn)) return cityAction('rescue');
    }
    if (phase !== 'roll') return null;
    const permitBuild = lots.findIndex((_, index) => cityCanUsePermitBuild(game, index));
    if (permitBuild >= 0) return { type: 'permit-build', data: { index: permitBuild } };
    if (player.jail) {
        const slot = personal.items.findIndex(id => cityItems[id].id === 'key');
        if (cityCanUseItem(game, slot, position))
            return { type: 'item', data: { value: slot, index: position, choice: cityItemChoices(game, slot)[0].value } };
    }
    const candidates = [player.position, ...lots.flatMap((lot, index) => lot?.owner === turn ? [index] : []),
        ...[1, 2, 3, 4, 5, 6].map(distance => (player.position + distance) % cityTiles.length)];
    if (!player.jail && hasCityCore(player, 'dat-cuoc-vao-khu-pho')) {
        for (const distance of [7, 6, 8, 5, 9, 4, 10, 3, 11, 2, 12]) {
            const index = (player.position + distance) % cityTiles.length;
            if (lots[index]?.owner !== null || player.cash < cityPurchasePrice(game, index)) continue;
            const prediction = cityCoreActions(game, index).find(({ id, value }) =>
                id === 'dat-cuoc-vao-khu-pho' && value % players.length === turn);
            if (prediction) return useCore(prediction);
        }
    }
    const exchange = 'doi-lo-mien-phi';
    const buyMissing = 'san-lo-con-thieu';
    const canExchange = hasCityCore(player, exchange) && !personal.cores[exchange];
    if (canExchange || hasCityCore(player, buyMissing) && !personal.cores[buyMissing]) {
        const vacancies = lots.flatMap((lot, index) => {
            const { kind, group } = cityTiles[index];
            return lot?.owner === null && kind === 'land' &&
                lots.every((other, tile) => tile === index || cityTiles[tile].group !== group || other?.owner === turn) ? [index] : [];
        });
        for (const index of vacancies) {
            const { group, price } = cityTiles[index];
            const sourceGroup = cityTiles[personal.cores.exchangeLot]?.group;
            const action = cityCoreActions(game, index).find(({ id }) => id === buyMissing ||
                id === exchange && sourceGroup !== group);
            if (action) return useCore(action);
            if (!canExchange) continue;
            const source = candidates.find(tile => lots[tile]?.owner === turn && cityTiles[tile].group !== group &&
                cityTiles[tile].price >= price && cityCoreActions(game, tile).some(({ id }) => id === 'chon-lo-de-doi'));
            if (source !== undefined) return useCore({ id: 'chon-lo-de-doi', value: source });
        }
    }
    const actions = candidates.flatMap(index => cityCoreActions(game, index));
    const moveBuilding = actions.find(({ id, value }) => id === 'doi-cong-trinh' &&
        cityTiles[value].rent > cityTiles[personal.cores.houseSource].rent);
    if (moveBuilding) return useCore(moveBuilding);
    const buildingSource = actions.find(({ id, value }) => id === 'house-source' && lots.some((lot, index) =>
        lot?.owner === turn && cityTiles[index].kind === 'land' && !lot.mortgaged && !cityHauntedTurns(game, index) &&
        lot.level < 5 && cityTiles[index].rent > cityTiles[value].rent));
    if (buildingSource) return useCore(buildingSource);
    if (!player.jail && personal.cores.stopSigns > 0) {
        for (const [index, lot] of lots.entries()) {
            if (lot?.owner !== turn || lot.mortgaged || !lot.level) continue;
            if (!players.some((other, seat) => seat !== turn && !other.out && (index - other.position + cityTiles.length) % cityTiles.length === 7)) continue;
            const sign = cityCoreActions(game, index).find(({ id }) => id === 'dung-dung-luc');
            if (sign) return useCore(sign);
        }
    }
    const voucherTarget = (player.position + 3) % cityTiles.length;
    if (lots[voucherTarget]?.owner === null && player.cash - cityPurchasePrice(game, voucherTarget) >= 200) {
        const voucher = actions.find(({ id }) => id === 've-di-qua-pho');
        if (voucher) return useCore(voucher);
    }
    const trafficTarget = (player.position + 7) % cityTiles.length;
    const traffic = cityCoreActions(game, trafficTarget).find(({ id }) => id === 'ban-do-giao-thong');
    if (traffic) return useCore(traffic);
    const core = actions.find(({ id }) =>
        ['tat-toan-som', 'chot-so-xanh', 'hop-dong-theo-su-kien',
            'luoi-dien-qua-tai', 'khu-pho-tu-quan', 'van-bai-cuoi', 'giay-phep-dac-cach'].includes(id));
    if (core) return useCore(core);
    for (const [slot, id] of personal.items.entries()) {
        const kind = cityItems[id].id;
        if (['coupon', 'key'].includes(kind)) continue;
        if (kind === 'walk') {
            if (!cityCanUseItem(game, slot, position)) continue;
            const path = cityItemChoices(game, slot).find(({ value }) => {
                const index = (position + value + cityTiles.length) % cityTiles.length;
                return lots[index]?.owner === null && player.cash - cityPurchasePrice(game, index) >= 200;
            });
            if (path) return { type: 'item', data: { value: slot, index: position, choice: path.value } };
            continue;
        }
        const targets = kind === 'bomb'
            ? players.flatMap((opponent, seat) => seat !== turn && !opponent.out && !opponent.jail
                ? [((opponent.position + 7) % cityTiles.length)] : [])
            : candidates;
        const target = targets.find(index => cityCanUseItem(game, slot, index));
        if (target !== undefined) return { type: 'item', data: { value: slot, index: target } };
    }
    if (personal.character === 3 && player.cash > 700) return null;
    if (personal.character === cityArsonist) {
        const targets = lots.flatMap((_, index) => citySkillTargets(game, index));
        targets.sort((a, b) => lots[b].level - lots[a].level || cityTiles[b].rent - cityTiles[a].rent);
        return targets.length ? cityAction('skill', targets[0]) : null;
    }
    const targets = candidates.flatMap(index => citySkillTargets(game, index));
    if (personal.character === 5) {
        const target = targets.find(index => lots[index]?.owner === null && cityTiles[index].price + 250 < player.cash);
        if (target !== undefined) return cityAction('skill', target);
    } else if (targets.length) return cityAction('skill', targets[0]);
    return null;
}
