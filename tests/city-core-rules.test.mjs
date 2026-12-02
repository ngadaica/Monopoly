
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { applyCityMove, cityActiveSeat, cityCoreActions, cityNetWorth, cityRent, cityRoomBridge, newCity, updateCityClock } from '../CaroXO/wwwroot/js/city.js';
import { cityItems, cityUpgrades } from '../CaroXO/wwwroot/js/city-roguelite.js';

const coreId = slug => cityUpgrades.findIndex(core => core.id === slug);
function ready(...slugs) {
    const game = newCity(2, true, 98123);
    game.phase = 'roll';
    game.run.deadline = 45 * 60_000;
    game.players[0].run.character = 0;
    game.players[1].run.character = 1;
    game.players[0].run.turns = game.players[1].run.turns = 1;
    game.players[0].run.upgrades = slugs.map(coreId);
    return game;
}
function play(game, action, data = {}, dice = []) {
    const result = applyCityMove(game, action, data, { dice }, cityActiveSeat(game), 1000);
    assert.ok(result, action + ' ' + JSON.stringify(data));
    return result;
}
const use = (game, core, value = 0) => play(game, 'city-core', { core, value });
const roll = (game, a, b) => play(game, 'roll', {}, [a, b]);
const own = (game, seat, ...indices) => indices.forEach(index => { game.lots[index].owner = seat; });
function inviteVisit(game, seat, start, a, b) {
    game.turn = seat;
    game.players[seat].position = start;
    game.phase = 'roll';
    game.doubles = 0;
    roll(game, a, b);
}

test('the 40 cores use 36 distinct illustrations and four icons', () => {
    const root = new URL('../CaroXO/wwwroot/assets/city-cores/', import.meta.url);
    const files = readdirSync(root).filter(name => name.endsWith('.jpg'));
    const signatures = new Set();
    assert.deepEqual([0, 1, 2].map(pool => cityUpgrades.filter(core => core.pool === pool).length), [12, 20, 8]);
    assert.equal(files.length, 36);
    for (const { id } of cityUpgrades.filter(core => !core.icon)) {
        const image = readFileSync(new URL(id + '.jpg', root));
        assert.equal(image.readUInt16BE(0), 0xffd8);
        signatures.add(image.toString('base64'));
    }
    assert.equal(signatures.size, 36);
    assert.equal(new Set(cityUpgrades.flatMap(core => core.icon ? [core.icon] : [])).size, 4);
});

test('free exchange validates both properties and transfers a single lot without paying cash', () => {
    const game = ready('doi-lo-mien-phi');
    own(game, 0, 1, 9);
    own(game, 1, 8);
    assert.equal(applyCityMove(game, 'city-core', { core: 'doi-lo-mien-phi', value: 3 }, {}, 0, 1000), null);
    use(game, 'chon-lo-de-doi', 9);
    for (const index of [8, 11, 16]) {
        assert.equal(applyCityMove(game, 'city-core', { core: 'doi-lo-mien-phi', value: index }, {}, 0, 1000), null);
    }
    use(game, 'doi-lo-mien-phi', 3);
    assert.deepEqual(game.lots[9], { owner: null, level: 0, mortgaged: false });
    assert.equal(game.lots[3].owner, 0);
    assert.equal(game.players[0].cash, 1500);
    assert.ok(!cityCoreActions(game, 1).some(({ id }) => id === 'chon-lo-de-doi'));
});

test('the special permit builds one free house without a complete color group', () => {
    const game = ready('giay-phep-dac-cach');
    own(game, 0, 1);
    use(game, 'giay-phep-dac-cach', 1);
    assert.equal(game.lots[1].level, 1);
    assert.equal(game.players[0].cash, 1500);
    assert.equal(applyCityMove(game, 'manage', { index: 1, value: 'build' }, {}, 0, 1000), null);
    own(game, 0, 3);
    assert.ok(!cityCoreActions(game, 3).some(({ id }) => id === 'giay-phep-dac-cach'));
});

test('rent shield pays up to 150 to the owner without putting the visitor in jail', () => {
    for (const level of [0, 3]) {
        const game = ready('la-chan-tien-thue', 'loi-thoat-hiem');
        own(game, 1, 39);
        game.lots[39].level = level;
        game.players[0].position = 36;
        roll(game, 1, 2);
        assert.equal(game.corePrompt.type, 'rent');
        const rent = game.corePrompt.rent.amount;
        assert.ok(cityCoreActions(game, 39).some(({ id }) => id === 'loi-thoat-hiem'));
        use(game, 'la-chan-tien-thue');
        assert.equal(game.players[0].cash, 1500 - rent + Math.min(rent, 150));
        assert.equal(game.players[1].cash, 1500 + rent);
        assert.equal(game.players[0].jail, 0);
        assert.equal(game.players[0].run.cores['la-chan-tien-thue'], true);
    }
});

test('hunt the missing lot buys the last unowned property at list price without moving', () => {
    const game = ready('san-lo-con-thieu');
    own(game, 0, 1);
    game.players[0].run.discounts = [50];
    assert.equal(applyCityMove(game, 'city-core', { core: 'san-lo-con-thieu', value: 8 }, {}, 0, 1000), null);
    use(game, 'san-lo-con-thieu', 3);
    assert.equal(game.lots[3].owner, 0);
    assert.equal(game.players[0].cash, 1400);
    assert.equal(game.players[0].position, 0);
    assert.deepEqual(game.players[0].run.discounts, [50]);
    assert.equal(game.players[0].run.cores['san-lo-con-thieu'], true);
});

test('installment leaves cash in hand and repays the locked cost on the second subsequent turn', () => {
    const game = ready('cong-trinh-tra-gop');
    own(game, 0, 1, 3);
    const before = game.players[0].cash;
    use(game, 'cong-trinh-tra-gop', 1);
    assert.equal(game.lots[1].level, 1);
    assert.equal(game.players[0].cash, before);
    assert.equal(game.players[0].run.cores.installment.amount, 55);
    for (let turn = 0; turn < 2; turn++) {
        inviteVisit(game, 1, 7, 1, 2);
        if (turn === 0) assert.equal(game.players[0].cash, before);
    }
    assert.equal(game.players[0].cash, before - 55);
    assert.equal(game.players[0].run.cores.installment, undefined);
});

test('buying directly satisfies the adjacent-lot rebate, ownership prediction and GO wager', () => {
    const game = ready('san-dat-lien-ke', 'dat-cuoc-vao-khu-pho', 'canh-bac-cuoi-vong');
    own(game, 0, 1, 13);
    use(game, 'dat-cuoc-vao-khu-pho', 3 * game.players.length);
    game.players[0].position = 39;
    roll(game, 1, 3);
    assert.equal(game.corePrompt.type, 'start');
    use(game, 'canh-bac-cuoi-vong');
    assert.equal(game.phase, 'buy');
    play(game, 'buy');
    assert.equal(game.lots[3].owner, 0);
    const balance = 1500 - 90 + 200 + 400;
    assert.equal(game.players[0].cash, balance);
    inviteVisit(game, 0, 10, 1, 3);
    play(game, 'buy');
    assert.equal(game.players[0].cash, balance - 162 + 50);
});

test('ownership predictions can target another player, resolve once and reopen after each result', () => {
    const game = ready('dat-cuoc-vao-khu-pho');
    own(game, 1, 1);
    const prediction = 'dat-cuoc-vao-khu-pho';
    use(game, prediction, 3 * game.players.length + 1);
    assert.ok(!cityCoreActions(game, 8).some(choice => choice.id === prediction));
    inviteVisit(game, 1, 0, 1, 2);
    play(game, 'buy');
    assert.equal(game.players[0].cash, 1700);
    assert.deepEqual(cityCoreActions(game, 3).filter(choice => choice.id === prediction), []);
    game.lots[3].owner = null;
    assert.deepEqual(cityCoreActions(game, 3).filter(choice => choice.id === prediction), []);
    use(game, prediction, 6 * game.players.length);
    inviteVisit(game, 1, 3, 1, 2);
    play(game, 'buy');
    assert.equal(game.players[0].cash, 1700);
    assert.ok(cityCoreActions(game, 8).some(choice => choice.id === prediction));
});

test('station movement consumes the round without crediting a GO crossing', () => {
    const game = ready('duong-tau-rieng');
    own(game, 0, 5, 36);
    game.players[0].position = 33;
    roll(game, 1, 2);
    assert.equal(game.corePrompt.type, 'rail');
    use(game, 'duong-tau-rieng', 5);
    assert.equal(game.players[0].position, 5);
    assert.equal(game.players[0].cash, 1500);
    assert.equal(game.players[0].run.cores['duong-tau-rieng'], 1);
});

test('auction priority buys at list below the floor and allows public bids at or above it', () => {
    for (const [bid, winner, price] of [[0, 0, 80], [40, 0, 80], [80, 1, 80], [90, 1, 90]]) {
        const game = ready('quyen-dau-gia-kin');
        game.phase = 'buy';
        game.players[0].position = 1;
        play(game, 'auction');
        assert.equal(game.auction.floor, 80);
        play(game, 'bid', { value: 0 });
        play(game, 'bid', { value: bid });
        assert.equal(game.lots[1].owner, winner);
        assert.equal(game.players[winner].cash, 1500 - price);
        assert.equal(game.players[1 - winner].cash, 1500);
    }
});

test('auction floor picks an affordable core holder in turn order and prevents below-list sales', () => {
    for (const [balance, otherHasCore, winner] of [[1500, true, 0], [70, true, 1], [70, false, null]]) {
        const game = ready('quyen-dau-gia-kin');
        game.players[0].cash = balance;
        if (otherHasCore) game.players[1].run.upgrades.push(coreId('quyen-dau-gia-kin'));
        game.phase = 'buy';
        game.players[0].position = 1;
        play(game, 'auction');
        assert.equal(game.auction.priorityBuyer, winner);
        play(game, 'bid', { value: 0 });
        play(game, 'bid', { value: 40 });
        assert.equal(game.lots[1].owner, winner);
    }
});

test('dice cores allow one adjustment, preserve the dice sum and can forfeit the extra roll', () => {
    const game = ready('hai-mat-xuc-xac', 'duong-vong-cuoi-pho');
    game.players[0].position = 2;
    roll(game, 2, 2);
    assert.equal(game.corePrompt.type, 'dice');
    use(game, 'hai-mat-xuc-xac', -1);
    assert.deepEqual(game.dice, [2, 2]);
    assert.equal(game.players[0].position, 5);
    assert.equal(game.reroll, false);
    assert.equal(game.players[0].run.cores['duong-vong-cuoi-pho'], undefined);
});

test('face-down choice previews only one card and moves the rejected card to the end', () => {
    const game = ready('la-bai-up');
    game.decks.chance = [12, 7, 2];
    game.players[0].position = 4;
    roll(game, 1, 2);
    const view = JSON.parse(cityRoomBridge('view', JSON.stringify([game, { seat: 1 }])));
    assert.deepEqual(view.corePrompt, { type: 'chance' });
    use(game, 'la-bai-up');
    assert.equal(game.players[0].cash, 1550);
    assert.ok(game.decks.chance.indexOf(12) > game.decks.chance.indexOf(2));
});

test('the face-down choice records only the new card movement after the roll', () => {
    const game = ready('la-bai-up');
    game.decks.chance = [4, 7];
    game.players[0].position = 4;
    roll(game, 1, 2);
    assert.deepEqual(game.travel, [{ seat: 0, from: 4, to: 7, distance: 3 }]);
    const feedback = use(game, 'skip');
    assert.deepEqual(game.travel, [{ seat: 0, from: 7, to: 16, distance: 9 }]);
    assert.equal(feedback.position, 16);
    assert.equal(feedback.event.cards.length, 1);
});

test('the deposit remains capital and matures after three turns; self-paid bail is refunded at turn end', () => {
    const saved = ready('ket-tiet-kiem');
    own(saved, 0, 1);
    saved.players[0].position = 38;
    roll(saved, 1, 2);
    use(saved, 'ket-tiet-kiem');
    assert.equal(saved.players[0].cash, 1600);
    assert.equal(cityNetWorth(saved, 0), 1780);
    for (let turn = 0; turn < 3; turn++) inviteVisit(saved, 1, 7, 1, 2);
    assert.equal(saved.players[0].cash, 1750);

    const jail = ready('luat-su-khu-pho');
    jail.players[0].position = 10;
    jail.players[0].jail = 1;
    play(jail, 'jail', { value: 0 });
    assert.equal(jail.players[0].cash, 1450);
    roll(jail, 1, 2);
    play(jail, 'buy');
    assert.equal(jail.players[0].cash, 1347);
});

test('old-market sales and a paid reserve purchase work without widening the main inventory', () => {
    const game = ready('cho-do-cu', 'tu-do-du-phong');
    game.phase = 'shop';
    game.players[0].run.items = [0, 1, 2];
    const item = game.run.shop[0];
    play(game, 'shop-buy', { value: item });
    assert.equal(game.players[0].run.items.length, 3);
    assert.equal(game.players[0].run.cores.reserveItem, item);
    const balance = game.players[0].cash;
    use(game, 'market-sell', 0);
    assert.equal(game.players[0].cash, balance + 50);
    assert.deepEqual(game.players[0].run.items, [1, 2, item]);
    assert.equal(game.players[0].run.cores.reserveItem, undefined);
});

test('the infrastructure core adds 50 to every active rail or utility rent', () => {
    const game = ready('dau-tu-dien-nuoc', 'ha-tang-da-nganh', 'luoi-dien-qua-tai');
    own(game, 0, 5);
    assert.equal(cityRent(game, 5), 25);
    own(game, 0, 12);
    assert.equal(cityRent(game, 5), 75);
    use(game, 'luoi-dien-qua-tai', 12);
    inviteVisit(game, 1, 2, 1, 2);
    inviteVisit(game, 1, 2, 1, 2);
    assert.equal(game.players[0].cash, 1650);
    inviteVisit(game, 1, 8, 1, 3);
    assert.equal(game.players[0].cash, 1650 + 99 + 60);
    assert.ok(game.lots[12].frozenUntil > game.run.round);
    assert.equal(cityRent(game, 12), 0);
});

test('public rent marks and community construction apply only on actual payment', () => {
    const game = ready('khu-pho-tu-quan', 'chot-so-xanh', 'giu-chan-khach');
    own(game, 0, 1, 3);
    use(game, 'khu-pho-tu-quan', 1);
    use(game, 'chot-so-xanh', 1);
    use(game, 'giu-chan-khach', 1);
    inviteVisit(game, 1, 38, 1, 2);
    assert.equal(game.players[0].cash, 1670);
    assert.equal(game.players[1].cash, 1686);
    for (let i = 0; i < 2; i++) {
        game.players[1].run.turns++;
        inviteVisit(game, 1, 38, 1, 2);
    }
    assert.equal(game.players[0].run.cores.communityMarks, 3);
    game.turn = 0;
    game.phase = 'roll';
    use(game, 'khu-pho-tu-quan', 1);
    assert.equal(game.lots[1].level, 1);
});

test('a moved house satisfies even building and late liquidation gets 75%', () => {
    const game = ready('doi-cong-trinh', 'phien-thanh-ly-cuoi');
    own(game, 0, 1, 3);
    game.lots[1].level = 1;
    use(game, 'house-source', 1);
    use(game, 'doi-cong-trinh', 3);
    assert.deepEqual([game.lots[1].level, game.lots[3].level], [0, 1]);
    use(game, 'phien-thanh-ly-cuoi', 3);
    assert.equal(game.players[0].cash, 1522);
    assert.equal(game.lots[3].level, 0);
});

test('rent aid and discarding a held item preserve payment to the property owner', () => {
    const game = ready('bao-lanh-khoan-thue', 'mo-kho-khan-cap');
    own(game, 1, 39);
    game.lots[39].level = 3;
    game.players[0].cash = 0;
    game.players[0].run.items = [cityItems.findIndex(item => item.id === 'policy')];
    game.players[1].cash = 1;
    game.players[0].position = 36;
    roll(game, 1, 2);
    assert.equal(game.phase, 'debt');
    const full = game.debt.amount;
    use(game, 'bao-lanh-khoan-thue');
    use(game, 'mo-kho-khan-cap');
    game.players[0].cash = game.debt.amount;
    play(game, 'settle');
    assert.equal(game.players[1].cash, full + 1);
    assert.equal(game.players[0].run.cores.rentLoan.amount, 170);
});

test('an escape reduces the visitor bill and preserves owner rental income', () => {
    const game = ready('loi-thoat-hiem');
    own(game, 1, 39);
    game.lots[39].level = 3;
    game.players[0].position = 36;
    roll(game, 1, 2);
    const full = game.corePrompt.rent.amount;
    use(game, 'loi-thoat-hiem');
    assert.equal(game.players[0].position, 10);
    assert.equal(game.players[0].cash, 1500 - full + 200);
    assert.equal(game.players[1].cash, 1500 + full);
});

test('trade royalties are allocated only after rent and brokerage rewards are capped per pair', () => {
    const game = ready('doi-chu-giu-dong-tien', 'phi-moi-gioi');
    own(game, 0, 39);
    const terms = { partner: 1, cash: 0, receiveCash: 120, lot: 39, receiveLot: -1, coreShare: 1 };
    play(game, 'trade-offer', terms);
    play(game, 'trade-answer', { value: 1 });
    assert.equal(game.players[0].cash, 1660);
    assert.equal(game.players[1].cash, 1420);
    inviteVisit(game, 0, 36, 1, 2);
    assert.equal(game.players[0].cash, 1622);
    assert.equal(game.players[1].cash, 1458);
    assert.equal(game.lots[39].coreShare.count, 1);
});

test('late offers hide unavailable debt, liquidation and inventory cores', () => {
    const game = ready();
    game.run.nextDraft = 5;
    game.run.nextDraftAt = 34 * 60_000;
    assert.ok(updateCityClock(game, game.run.nextDraftAt));
    for (const offer of game.run.draft.offers)
        assert.ok(offer.choices.every(id => !['tat-toan-som', 'phien-thanh-ly-cuoi', 'mo-kho-khan-cap'].includes(cityUpgrades[id].id)));
    assert.ok(cityCoreActions(game, 0).length === 0);
});

test('travel vouchers and the city pass offer separate and single-use movement', () => {
    const game = ready('ve-di-qua-pho', 'giay-thong-hanh-do-thi');
    game.decks.post = [1, 7];
    own(game, 1, 39);
    game.lots[39].level = 1;
    inviteVisit(game, 0, 36, 1, 2);
    assert.equal(game.players[0].run.cores.walkPass, true);
    game.turn = 0;
    game.phase = 'roll';
    use(game, 've-di-qua-pho');
    assert.equal(game.players[0].position, 2);
    assert.equal(game.players[0].run.cores.visitedPost, true);
    game.decks.chance = [7, 2];
    inviteVisit(game, 0, 4, 1, 2);
    assert.equal(game.players[0].run.cores.visitedChance, true);
    inviteVisit(game, 0, 0, 1, 2);
    assert.equal(game.corePrompt.type, 'dice');
    use(game, 'giay-thong-hanh-do-thi', -1);
    assert.equal(game.players[0].position, 2);
    assert.equal(game.players[0].run.cores['giay-thong-hanh-do-thi'], true);
});

test('traffic and final forecasts reward the exact destination, and stopping sacrifices the extra roll', () => {
    const game = ready('ban-do-giao-thong', 'van-bai-cuoi', 'dung-dung-luc');
    game.players[0].position = 2;
    use(game, 'ban-do-giao-thong', 5);
    roll(game, 1, 2);
    assert.equal(game.players[0].cash, 1660);
    game.phase = 'roll';
    use(game, 'van-bai-cuoi', 1);
    roll(game, 3, 4);
    assert.equal(game.players[0].position, 12);
    assert.equal(game.players[0].cash, 1840);
    game.phase = 'roll';
    roll(game, 1, 1);
    use(game, 'dung-dung-luc', 0);
    assert.equal(game.players[0].cash, 1940);
    assert.equal(game.reroll, false);
});

test('news and a building contract resolve against the announced round', () => {
    const game = ready('phong-vien-khu-pho', 'hop-dong-theo-su-kien');
    game.run.warning = 0;
    own(game, 0, 1, 3);
    use(game, 'phong-vien-khu-pho', 0);
    use(game, 'hop-dong-theo-su-kien');
    game.run.warning = null;
    game.run.world = 0;
    game.run.round++;
    play(game, 'manage', { index: 1, value: 'build' });
    assert.equal(game.players[0].cash, 1500 + 200 - 21);
    play(game, 'manage', { index: 3, value: 'build' });
    assert.equal(game.players[0].cash, 1500 + 200 - 42);
});

test('early payoff forgives only interest and a redeemed asset earns its holding bonus', () => {
    const game = ready('tat-toan-som', 'von-quay-vong');
    own(game, 0, 1);
    game.lots[1].mortgaged = true;
    game.players[0].run.loan = { amount: 330, principal: 300, due: 8 };
    use(game, 'tat-toan-som', 0);
    use(game, 'von-quay-vong', 1);
    assert.equal(game.players[0].cash, 1160);
    assert.equal(game.players[0].run.loan, null);
    assert.equal(game.lots[1].mortgaged, false);
    for (let i = 0; i < 2; i++) inviteVisit(game, 1, 7, 1, 2);
    assert.equal(game.players[0].cash, 1210);
});

test('an exchanged mission is distinct and adds its completion bonus', () => {
    const game = ready('dieu-tra-khu-pho');
    game.players[0].run.missionChoices = [0, 1, 4];
    use(game, 'dieu-tra-khu-pho');
    const options = game.players[0].run.missionChoices;
    assert.ok(options.every(id => ![0, 1, 4].includes(id)));
    // Give the replacement mission a ready objective and check its common completion hook.
    game.players[0].run.missionChoices = [6];
    game.players[0].run.rents = 2000;
    play(game, 'mission', { value: 6 });
    assert.equal(game.players[0].cash, 1560);
    assert.ok(game.players[0].run.completed.includes(6));
});
