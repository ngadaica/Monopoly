import assert from 'node:assert/strict';
import test from 'node:test';
import {
    advanceCityPossession, advanceCityTurn, applyCityMove, cityActiveSeat, cityCoreActions, cityHauntedTurns, cityManagement,
    cityPossessedSeat, cityRoomBridge, citySkillTargets, cityTiles, cityDiceCount, newCity, newCityMatch, rollCity,
    leaveCityJail, settleCity, tradeCity, updateCityClock, cityNetWorth, cityMortgagePassesLeft, manageCity, cityCoreRollModes
} from '../CaroXO/wwwroot/js/city.js';
import { cityDecks, rogueCards } from '../CaroXO/wwwroot/js/city-cards.js';
import { cityArsonist, cityGhost, cityCharacters, cityDraftMinutes, cityDuration, cityItems, cityStat, cityUpgrades, cityWorlds, draftOptions } from '../CaroXO/wwwroot/js/city-roguelite.js';
import { chooseCityAction } from '../CaroXO/wwwroot/js/board-computer.js';

function putFirst(game, kind, id) {
    game.decks[kind] = [id, ...game.decks[kind].filter(value => value !== id)];
}

function startRun(characters = [0, 1], keepDraft = false) {
    const game = newCity(characters.length, true, 872034);
    for (const [seat, value] of characters.entries()) {
        assert.ok(applyCityMove(game, 'character', { value }, {}, seat, 0));
        assert.ok(applyCityMove(game, 'mission', { value: game.players[seat].run.missionChoices[0] }, {}, seat, 0));
    }
    if (!keepDraft) completeDraft(game, 0);
    return game;
}

function completeDraft(game, now) {
    const draft = game.run.draft;
    for (const [seat, offer] of draft.offers.entries()) {
        if (offer) assert.ok(applyCityMove(game, 'upgrade', { draft: draft.id, rolls: offer.rolls, value: offer.choices[0] }, {}, seat, now));
    }
}

function passStart(game) {
    game.players[game.turn].position = 37;
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, game.turn, 0));
}

function returnToTurn(game, seat) {
    while (game.turn !== seat) {
        game.phase = 'end';
        assert.ok(advanceCityTurn(game));
    }
}

test('a shared match requires distinct player names before selecting characters', () => {
    const game = newCityMatch(3, 50, { sharedScreen: true });
    const submit = (type, data, seat = 0) => applyCityMove(game, type, data, {}, seat, 0);
    assert.equal(game.phase, 'names');
    assert.equal(submit('character', { value: 0 }), null);
    assert.equal(submit('city-names', { names: ['Minh', 'minh ', 'Lan'] }), null);
    assert.equal(submit('city-names', { names: ['Minh', 'An', 'Lan'] }, 1), null);
    assert.ok(game.players.every(player => !player.name));
    assert.ok(submit('city-names', { names: ['  Minh  Anh ', 'Đức', 'Lan'] }));
    assert.deepEqual(game.players.map(player => player.name), ['Minh Anh', 'Đức', 'Lan']);
    assert.equal(game.phase, 'character');

    const computer = newCityMatch(2, 50, { computer: true });
    assert.equal(applyCityMove(computer, 'city-name', { name: 'máy' }, {}, 0, 0), null);
    assert.ok(applyCityMove(computer, 'city-name', { name: 'Lan' }, {}, 0, 0));
    assert.deepEqual(computer.players.map(player => player.name), ['Lan', 'Máy']);
});

test('online players can name their own seat in any order and keep names on restart', () => {
    const bridge = (operation, game, payload) => cityRoomBridge(operation, JSON.stringify([game, payload]));
    let game = JSON.parse(bridge('new', null, { count: 2, seed: 50 }));
    const name = (seat, value) => bridge('play', game, { type: 'city-name', data: { name: value }, roll: {}, seat, now: 0 });
    game = JSON.parse(name(1, 'Hà'));
    assert.equal(game.phase, 'names');
    assert.equal(name(1, 'An'), '');
    assert.equal(name(0, 'HA\u0300'), '');
    game = JSON.parse(name(0, 'Linh & An'));
    assert.equal(game.phase, 'character');
    const view = JSON.parse(bridge('view', game, { seat: 1 }));
    assert.deepEqual(view.players.map(player => player.name), ['Linh & An', 'Hà']);
    const restarted = JSON.parse(bridge('new', game, { count: 2, seed: 51 }));
    assert.equal(restarted.phase, 'character');
    assert.deepEqual(restarted.players.map(player => player.name), ['Linh & An', 'Hà']);
});

test('mortgages count only the owner’s GO crossings and can be redeemed with the third payout', () => {
    const game = newCity(2);
    const lot = game.lots[1];
    lot.owner = 0;
    assert.ok(manageCity(game, 1, 'mortgage'));
    game.phase = 'end';
    advanceCityTurn(game);
    passStart(game);
    assert.equal(cityMortgagePassesLeft(lot), 3);
    for (const remaining of [2, 1]) {
        passStart(game);
        assert.equal(cityMortgagePassesLeft(lot), remaining);
        assert.equal(game.auction, null);
        returnToTurn(game, 0);
    }
    game.players[0].cash = 0;
    passStart(game);
    assert.equal(game.phase, 'mortgage-due');
    assert.equal(game.players[0].cash, 200);
    const { redeem } = cityManagement(game, 1);
    assert.ok(applyCityMove(game, 'manage', { index: 1, value: 'redeem' }, {}, 0, 0));
    assert.equal(game.players[0].cash, 200 - redeem);
    assert.equal(lot.owner, 0);
    assert.equal(lot.mortgaged, false);
    assert.equal(lot.mortgagePassesLeft, undefined);
    assert.equal(game.phase, 'roll');
    assert.equal(game.turn, 1);
});

test('expired mortgages auction in order at original prices and unsold lots can be bought or skipped', () => {
    let game = newCity(4);
    game.players[3].out = true;
    for (const index of [1, 3]) {
        game.lots[index].owner = 0;
        assert.ok(manageCity(game, index, 'mortgage'));
    }
    for (let pass = 0; pass < 3; pass++) {
        returnToTurn(game, 0);
        passStart(game);
    }
    assert.equal(game.phase, 'mortgage-due');
    const submit = (type, data, seat) => cityRoomBridge('play', JSON.stringify([game, { type, data, roll: {}, seat, now: 0 }]));
    game = JSON.parse(submit('finish-mortgage', {}, 0));
    assert.equal(game.auction.index, 1);
    assert.deepEqual(game.auction.bidders, [1, 2]);
    const price = cityTiles[1].price;
    assert.equal(submit('bid', { value: price }, 0), '');
    assert.equal(submit('bid', { value: price - 1 }, 1), '');
    const cash = game.players[1].cash;
    game = JSON.parse(submit('bid', { value: price }, 1));
    assert.equal(game.lastFeedback.cue, 'bid');
    game = JSON.parse(submit('bid', { value: 0 }, 2));
    assert.equal(game.lastFeedback.cue, 'auction-win');
    assert.equal(game.lots[1].owner, 1);
    assert.equal(game.players[1].cash, cash - price);
    assert.equal(game.auction.index, 3);
    game = JSON.parse(submit('bid', { value: 0 }, 1));
    assert.equal(game.lastFeedback.cue, 'auction-pass');
    game = JSON.parse(submit('bid', { value: 0 }, 2));
    assert.equal(game.lastFeedback.cue, 'auction-close');
    assert.equal(game.lots[3].owner, null);
    assert.equal(game.lots[3].mortgaged, false);
    assert.equal(game.phase, 'roll');
    assert.equal(game.turn, 1);
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 1, 0));
    assert.equal(game.phase, 'buy');
    game = JSON.parse(submit('skip-buy', {}, 1));
    assert.equal(game.lots[3].owner, null);
    assert.equal(game.auction, null);
    assert.equal(game.turn, 2);
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 2, 0));
    assert.equal(JSON.parse(submit('buy', {}, 2)).lots[3].owner, 2);
});

test('a mage crossing GO without pay can trigger the final redemption choice', () => {
    const game = startRun([5, 1]);
    const lot = game.lots[39];
    lot.owner = 0;
    assert.ok(manageCity(game, 39, 'mortgage'));
    for (const remaining of [2, 1]) {
        passStart(game);
        assert.equal(cityMortgagePassesLeft(lot), remaining);
        returnToTurn(game, 0);
    }
    game.players[0].position = 38;
    const cash = game.players[0].cash;
    assert.ok(applyCityMove(game, 'skill', { value: 0 }, {}, 0, 0));
    assert.equal(cityMortgagePassesLeft(lot), 0);
    assert.equal(game.players[0].cash, cash);
    assert.equal(game.phase, 'mortgage-due');
    assert.ok(cityManagement(game, 39).redeem);
    assert.ok(applyCityMove(game, 'finish-mortgage', {}, {}, 0, 0));
    assert.equal(game.phase, 'auction');
    assert.equal(chooseCityAction(game, 'easy', null, 1).data.value, cityTiles[39].price);
    assert.ok(applyCityMove(game, 'bid', { value: cityTiles[39].price }, {}, 1, 0));
    assert.equal(game.phase, 'roll');
    assert.equal(game.turn, 1);
    assert.equal(lot.owner, 1);
});

test('an owner who cannot redeem goes straight to auction', () => {
    const broke = newCity(2);
    broke.lots[39].owner = 0;
    assert.ok(manageCity(broke, 39, 'mortgage'));
    broke.lots[39].mortgagePassesLeft = 0;
    broke.players[0].cash = 0;
    broke.phase = 'end';
    assert.ok(advanceCityTurn(broke));
    assert.equal(broke.phase, 'auction');
});

test('the thief takes up to 70 and recovers the skill after seven personal turns', () => {
    const game = startRun([4, 1]);
    const cash = game.players.map(player => player.cash);
    assert.ok(applyCityMove(game, 'skill', { value: 1 }, {}, 0, 0));
    assert.deepEqual(game.players.map(player => player.cash), [cash[0] + 70, cash[1] - 70]);
    for (let turn = 0; turn < 7; turn++) {
        assert.equal(game.players[0].run.cooldown, 7 - turn);
        assert.equal(applyCityMove(game, 'skill', { value: 1 }, {}, 0, 0), null);
        game.phase = 'end';
        advanceCityTurn(game);
        returnToTurn(game, 0);
    }
    game.players[1].cash = 35;
    const before = game.players[0].cash;
    assert.ok(applyCityMove(game, 'skill', { value: 1 }, {}, 0, 0));
    assert.equal(game.players[0].cash, before + 35);
    assert.equal(game.players[1].cash, 0);
});

test('a manual pause blocks draft actions and the match clock waits until everyone picks', () => {
    let game = startRun();
    const draftAt = game.run.nextDraftAt;
    assert.ok(updateCityClock(game, draftAt));
    const pausedAt = draftAt + 5000;
    const elapsed = cityDuration + 60_000;
    const resumedAt = pausedAt + elapsed;
    const deadlines = [game.run.deadline, game.run.nextDraftAt];
    const play = (type, data, now) => cityRoomBridge('play', JSON.stringify([game, { type, data, roll: {}, seat: 0, now }]));
    game = JSON.parse(play('city-pause', {}, pausedAt));
    assert.equal(game.run.pausedAt, pausedAt);
    assert.equal(cityRoomBridge('clock', JSON.stringify([game, { now: resumedAt }])), '');
    const draft = game.run.draft;
    const pick = { draft: draft.id, rolls: 0, value: draft.offers[0].choices[0] };
    assert.equal(play('upgrade', pick, resumedAt), '');
    assert.equal(play('city-pause', {}, resumedAt), '');

    game = JSON.parse(play('city-resume', {}, resumedAt));
    assert.equal(game.run.pausedAt, undefined);
    assert.deepEqual([game.run.deadline, game.run.nextDraftAt], deadlines);
    game = JSON.parse(play('upgrade', pick, resumedAt));
    assert.equal(updateCityClock(game, resumedAt), false);
    assert.equal(game.run.draft.startedAt, draftAt);
    completeDraft(game, resumedAt);
    assert.deepEqual([game.run.deadline, game.run.nextDraftAt], deadlines.map(at => at + resumedAt - draftAt));
    assert.equal(play('city-resume', {}, resumedAt), '');
});

test('the initial draft waits for explicit choices before starting the match clock', () => {
    const game = startRun([0, 1], true);
    assert.ok(applyCityMove(game, 'city-pause', {}, {}, 0, 1000));
    assert.ok(applyCityMove(game, 'city-resume', {}, {}, 0, 41000));
    assert.equal(game.run.deadline, null);
    assert.equal(game.run.nextDraftAt, null);
    assert.equal(game.run.draft.deadline, undefined);
    const chosenAt = cityDuration * 2;
    assert.equal(updateCityClock(game, chosenAt), false);
    assert.ok(game.run.draft.offers.every(Boolean));
    completeDraft(game, chosenAt);
    assert.equal(game.run.deadline, chosenAt + cityDuration);
    for (const other of [newCity(2), newCity(2, true)]) {
        assert.equal(applyCityMove(other, 'city-pause', {}, {}, 0, 1000), null);
    }
});

test('both Classic decks contain 16 independently shuffled cards and resolve each effect', () => {
    for (const [kind, cards] of Object.entries(cityDecks)) {
        assert.equal(cards.length, 16);
        for (const [id, entry] of cards.entries()) {
            const game = newCity(4, false, id + 45);
            const landing = cityTiles.findIndex(tile => tile.kind === kind);
            const player = game.players[0];
            player.position = (landing - 2 + 40) % 40;
            putFirst(game, kind, id);
            assert.equal(rollCity(game, [1, 1]), true);
            assert.equal(game.drawnCards[0].title, entry.title);
            assert.equal(game.decks[kind].length, entry.effect === 'pass' ? 15 : 16);
            assert.equal(new Set(game.decks[kind]).size, game.decks[kind].length);
        }
    }
});

test('a held pass is transferable and returns to its original deck on use', () => {
    const game = newCity(2);
    game.players[0].position = 4;
    putFirst(game, 'chance', 8);
    rollCity(game, [1, 2]);
    assert.equal(game.players[0].passes, 1);
    assert.equal(game.decks.chance.includes(8), false);
    assert.ok(tradeCity(game, { partner: 1, cash: 0, receiveCash: 0, lot: -1, receiveLot: -1, pass: 0 }));
    game.turn = 1;
    game.phase = 'roll';
    game.players[1].jail = 1;
    assert.ok(leaveCityJail(game, true));
    assert.equal(game.players[1].passes, 0);
    assert.equal(game.decks.chance.at(-1), 8);
});

test('nearest station doubles rent and utility uses a separate roll without replacing the turn dice', () => {
    const train = newCity(2);
    train.players[0].position = 4;
    train.lots[16].owner = 1;
    putFirst(train, 'chance', 4);
    rollCity(train, [1, 2]);
    assert.equal(train.players[0].position, 16);
    assert.equal(train.players[0].cash, 1450);
    assert.equal(train.players[1].cash, 1550);

    const utility = newCity(2);
    utility.players[0].position = 4;
    utility.lots[12].owner = 1;
    putFirst(utility, 'chance', 6);
    rollCity(utility, [1, 2]);
    const rent = utility.players[1].cash - 1500;
    assert.ok(rent >= 20 && rent <= 120 && rent % 10 === 0);
    assert.deepEqual(utility.dice, [1, 2]);
});

test('birthday collection resumes after an opponent raises cash and settles', () => {
    const game = newCity(3);
    game.players[0].position = 19;
    game.players[1].cash = 0;
    putFirst(game, 'post', 8);
    rollCity(game, [1, 2]);
    assert.equal(game.turn, 1);
    assert.equal(game.phase, 'debt');
    assert.equal(game.debt.creditor, 0);
    game.players[1].cash = 10;
    assert.ok(settleCity(game));
    assert.equal(game.turn, 0);
    assert.equal(game.phase, 'end');
    assert.deepEqual(game.players.map(player => player.cash), [1520, 0, 1490]);
});

test('private core offers wait for a choice and reroll only the selected slot', () => {
    const game = startRun([0, 1], true);
    assert.equal(game.decks.chance.length, 40);
    assert.equal(rogueCards.length, 24);
    assert.equal(cityUpgrades.length, 40);
    assert.equal(cityWorlds.length, 15);
    assert.equal(cityCharacters.length, 8);
    assert.equal(game.phase, 'upgrade');
    assert.equal(game.run.deadline, null);
    const draft = game.run.draft;
    assert.equal(draft.deadline, undefined);
    assert.equal(draft.offers[0].choices.length, 3);
    const oldChoices = [...draft.offers[0].choices];
    const view = seat => JSON.parse(cityRoomBridge('view', JSON.stringify([game, { seat }])));
    assert.deepEqual(view(0).run.draft.offers[0].choices, oldChoices);
    assert.deepEqual(view(1).run.draft.offers[0], { waiting: true });
    assert.equal(view(1).players[0].run.mission, undefined);
    assert.equal(view(0).decks, undefined);
    assert.equal(view(0).seed, undefined);
    assert.equal(applyCityMove(game, 'roll', {}, { dice: [1, 1] }, 0, 100), null);
    const now = 5 * 60_000;
    assert.equal(updateCityClock(game, now), false);
    const offer = draft.offers[0];
    const reroll = (value, rolls = offer.rolls) => applyCityMove(game, 'refresh', { draft: draft.id, rolls, value }, {}, 0, now);
    assert.deepEqual(cityCoreRollModes(game, 0), ['free', 'free', 'free']);
    for (const invalid of [undefined, -1, 3, 1.5]) assert.equal(reroll(invalid), null);
    for (const slot of [1, 0, 2]) {
        const before = [...offer.choices];
        assert.ok(reroll(slot));
        assert.ok(!before.includes(offer.choices[slot]));
        assert.deepEqual(offer.choices.filter((_, index) => index !== slot), before.filter((_, index) => index !== slot));
        assert.equal(reroll(slot), null);
        assert.equal(reroll(slot, offer.rolls - 1), null);
    }
    assert.deepEqual(cityCoreRollModes(game, 1), ['free', 'free', 'free']);
    const second = draft.offers[1].choices[0];
    assert.ok(applyCityMove(game, 'upgrade', { draft: draft.id, rolls: 0, value: second }, {}, 1, now));
    assert.ok(game.players[1].run.upgrades.includes(second));
    const choice = offer.choices[0];
    completeDraft(game, now);
    assert.ok(game.players[0].run.upgrades.includes(choice));
    assert.equal(game.phase, 'roll');
    assert.equal(game.run.deadline, now + cityDuration);
});

test('a Roll ticket changes an already rolled slot and preserves the other free rolls', () => {
    const game = startRun([0, 1], true);
    const draft = game.run.draft;
    const offer = draft.offers[0];
    const run = game.players[0].run;
    run.refreshes = 2;
    const reroll = value => applyCityMove(game, 'refresh', { draft: draft.id, rolls: offer.rolls, value }, {}, 0, 100);
    assert.ok(reroll(2));
    assert.equal(run.refreshes, 2);
    assert.deepEqual(cityCoreRollModes(game, 0), ['free', 'free', 'ticket']);
    const before = [...offer.choices];
    assert.ok(reroll(2));
    assert.equal(run.refreshes, 1);
    assert.equal(run.bonusRollUsed, true);
    assert.deepEqual(offer.choices.slice(0, 2), before.slice(0, 2));
    assert.ok(!before.includes(offer.choices[2]));
    assert.deepEqual(cityCoreRollModes(game, 0), ['free', 'free', null]);
    assert.equal(reroll(2), null);
    assert.ok(reroll(0));
});

test('all six core windows run on schedule, and the match resumes interrupted decisions', () => {
    assert.deepEqual(cityDraftMinutes, [0, 4, 10, 17, 25, 34]);
    const game = startRun();
    game.phase = 'debt';
    game.debt = { amount: 85, creditor: 1, resume: 'end' };
    const draftTime = 75_000;
    for (const [index, minute] of cityDraftMinutes.entries()) {
        if (!index) continue;
        const at = minute * 60_000 + (index - 1) * draftTime;
        assert.equal(game.run.nextDraftAt, at);
        assert.ok(updateCityClock(game, at));
        assert.equal(game.run.draft.round, index);
        assert.equal(game.phase, 'upgrade');
        assert.equal(updateCityClock(game, at + draftTime), false);
        completeDraft(game, at + draftTime);
        assert.equal(game.phase, 'debt');
        assert.equal(game.debt.amount, 85);
    }
    assert.ok(game.players.every(player => new Set(player.run.upgrades).size === 6));
    assert.equal(game.run.nextDraftAt, null);
    assert.equal(game.run.deadline, cityDuration + 5 * draftTime);
});

test('Epic and Legendary cores appear more often in later drafts', () => {
    const game = newCity(2, true);
    const seenNew = new Set();
    const counts = cityDraftMinutes.map((_, round) => {
        const rarities = [0, 0, 0, 0];
        for (let sample = 1; sample <= 1000; sample++) {
            game.seed = Math.imul(sample, 2654435761) >>> 0;
            const choices = draftOptions(game, 0, round, ['rent']);
            assert.equal(new Set(choices).size, 3);
            for (const id of choices) {
                const core = cityUpgrades[id];
                rarities[core.rarity]++;
                if (core.availableFromDraft > 0) {
                    assert.ok(round >= 2);
                    if (round === 2) seenNew.add(core.id);
                }
            }
        }
        return rarities;
    });
    assert.deepEqual(counts[0].slice(2), [0, 0]);
    for (let round = 1; round < counts.length; round++) {
        assert.ok(counts[round][2] > counts[round - 1][2]);
        assert.ok(counts[round][3] > counts[round - 1][3]);
    }
    assert.equal(seenNew.size, 4);
    assert.deepEqual(counts.at(-1).slice(0, 2), [0, 0]);
});

test('the Arsonist can remove one level from an opponent building and spends cooldown only on valid targets', () => {
    const game = startRun([cityArsonist, 0]);
    const personal = game.players[0].run;
    personal.upgrades = [];
    Object.assign(game.lots[1], { owner: 0, level: 1 });
    Object.assign(game.lots[3], { owner: 1, level: 2 });
    Object.assign(game.lots[5], { owner: 1 });
    Object.assign(game.lots[39], { owner: 1, level: 5 });
    const use = value => applyCityMove(game, 'skill', { value }, {}, 0, 0);
    for (const index of [0, 1, 5, 6]) {
        assert.deepEqual(citySkillTargets(game, index), []);
        assert.equal(use(index), null);
    }
    assert.equal(personal.cooldown, 0);
    assert.equal(game.players[0].cash, 1500);
    assert.deepEqual(chooseCityAction(game, 'hard'), { type: 'skill', data: { value: 39 } });
    assert.equal(use(3).focus, 3);
    assert.equal(game.lots[3].level, 1);
    assert.equal(game.lots[3].owner, 1);
    assert.equal(personal.cooldown, 8);
    assert.equal(use(3), null);
    assert.equal(game.players[0].cash, 1550);
    personal.cooldown = 0;
    assert.ok(use(3));
    assert.equal(game.lots[3].level, 0);
    personal.cooldown = 0;
    assert.equal(use(3), null);
    assert.ok(use(39));
    assert.equal(game.lots[39].level, 4);
});

test('an opponent using their reroll skill pays each active Arsonist once', () => {
    const game = startRun([2, cityArsonist, cityArsonist, cityArsonist]);
    game.players[3].out = true;
    const play = (type, dice, data = {}) => applyCityMove(game, type, data, { dice }, 0, 0);
    assert.ok(play('roll', [1, 2]));
    assert.equal(game.phase, 'reroll');
    assert.deepEqual(game.players.map(player => player.cash), [1500, 1500, 1500, 1500]);
    assert.ok(play('skill', [1, 2], { value: 0 }));
    assert.deepEqual(game.players.map(player => player.cash), [1500, 1550, 1550, 1500]);
});

test('the shop, escalating rent and 45-minute net-worth finish work independently of turns', () => {
    const game = startRun();
    game.players[0].position = 17;
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 0, 200));
    assert.equal(game.phase, 'shop');
    const item = game.run.shop[0];
    assert.ok(applyCityMove(game, 'shop-buy', { value: item }, {}, 0, 200));
    assert.deepEqual(game.players[0].run.items, [item]);
    assert.equal(game.run.shop.includes(item), false);
    assert.ok(applyCityMove(game, 'shop-leave', {}, {}, 0, 200));
    assert.equal(game.turn, 1);
    for (const minute of [4, 10, 17]) {
        assert.ok(updateCityClock(game, minute * 60_000));
        completeDraft(game, minute * 60_000);
    }
    assert.ok(updateCityClock(game, 20 * 60000));
    assert.equal(game.run.stage, 1);
    for (const minute of [25, 34]) {
        assert.ok(updateCityClock(game, minute * 60_000));
        completeDraft(game, minute * 60_000);
    }
    assert.ok(updateCityClock(game, 40 * 60000));
    assert.equal(game.run.stage, 3);
    assert.ok(cityNetWorth(game, 1) > cityNetWorth(game, 0));
    assert.ok(updateCityClock(game, cityDuration));
    assert.equal(game.phase, 'over');
    assert.equal(game.winner, 1);
});

test('world events are announced one round ahead and stay active for two rounds', () => {
    const game = startRun();
    let announced = null;
    for (let round = 1; round <= 8; round++) {
        assert.equal(game.run.round, round);
        if (round === 3 || round === 6) {
            assert.notEqual(game.run.warning, null);
            announced = game.run.warning;
            assert.equal(game.run.world, null);
        } else {
            assert.equal(game.run.warning, null);
            assert.equal(game.run.world, round >= 4 ? announced : null);
        }
        for (let seat = 0; seat < 2; seat++) {
            game.players[seat].position = 8;
            assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, seat, round * 1000));
            if (game.phase === 'buy') assert.ok(applyCityMove(game, 'buy', {}, {}, seat, round * 1000));
        }
    }
    assert.equal(game.run.world, null);
});

test('chained card movement records both cards and resolves the second deck', () => {
    const game = startRun();
    game.players[0].position = 29;
    putFirst(game, 'chance', 22);
    putFirst(game, 'post', 1);
    const expectedCash = game.players[0].cash + 200 + cityStat(game, 0, 'chance');
    const feedback = applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 0, 100);
    assert.deepEqual(feedback.event.cards.map(card => card.kind), ['chance', 'post']);
    assert.equal(game.players[0].position, 38);
    assert.equal(game.players[0].cash, expectedCash);
    assert.deepEqual(game.travel.map(leg => leg.to), [32, 38]);
});

test('computer actions progress through complete Classic and Roguelite games', () => {
    for (const mode of [false, true]) {
        for (let seed = 1; seed <= 10; seed++) {
            const game = newCity(4, mode, seed);
            for (let action = 0; game.phase !== 'over' && action < 3000; action++) {
                const now = action * 2500;
                updateCityClock(game, now);
                if (game.phase === 'over') break;
                if (cityPossessedSeat(game) !== null) {
                    if (now >= game.run.possessionAt) assert.ok(advanceCityPossession(game, now), 'Possession stalled at ' + game.phase);
                    continue;
                }
                const seat = cityActiveSeat(game);
                const choice = chooseCityAction(game, 'hard', game.tradeOffer);
                assert.ok(choice, 'No action at ' + game.phase);
                const dice = [1 + (action * 7 + Math.floor(action / 11) + seed) % 6, 1 + (action * 17 + Math.floor(action / 7)) % 6];
                if (cityDiceCount(game) === 3) dice.push(1 + (action * 13 + Math.floor(action / 5) + seed) % 6);
                const feedback = applyCityMove(game, choice.type, choice.data, { dice }, seat, now);
                assert.ok(feedback, 'Rejected computer action ' + JSON.stringify(choice) + ' at ' + game.phase);
                assert.ok(game.players.every(player => Number.isFinite(player.cash)));
            }
            if (mode) assert.equal(game.phase, 'over');
        }
    }
});

test('the ghost gathers spirit once per round and marks an opponent’s next turn', () => {
    const game = startRun([0, cityGhost]);
    const ghost = game.players[1];
    ghost.position = 1;
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 0, 100));
    assert.equal(ghost.run.spirit, 1);
    game.players[0].position = 39;
    game.phase = 'roll';
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 3] }, 0, 200));
    assert.equal(ghost.run.spirit, 1);
    game.run.round++;
    game.players[0].position = 39;
    game.phase = 'roll';
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 3] }, 0, 300));
    assert.equal(ghost.run.spirit, 2);
    game.phase = 'end';
    advanceCityTurn(game);
    assert.deepEqual(citySkillTargets(game, 0), [0]);
    assert.ok(applyCityMove(game, 'skill', { value: 0 }, {}, 1, 400));
    assert.equal(ghost.run.spirit, 0);
    assert.equal(cityPossessedSeat(game), null);
    assert.equal(game.players[0].run.possession.turn, game.players[0].run.turns + 1);
});

function startPossession(setup) {
    const game = startRun([cityGhost, 1]);
    game.players[0].run.spirit = 2;
    setup(game);
    assert.ok(applyCityMove(game, 'skill', { value: 1 }, {}, 0, 100));
    assert.ok(applyCityMove(game, 'roll', {}, { dice: [1, 3] }, 0, 200));
    assert.equal(game.phase, 'roll');
    assert.equal(game.turn, 1);
    assert.equal(cityPossessedSeat(game), 1);
    assert.equal(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 1, 201), null);
    assert.equal(advanceCityPossession(game, game.run.possessionAt - 1), null);
    return game;
}

test('pausing stops the possessed turn and gives it the remaining delay after resume', () => {
    const game = startPossession(() => {});
    const scheduledAt = game.run.possessionAt;
    const feedback = game.lastFeedback;
    assert.ok(applyCityMove(game, 'city-pause', {}, {}, 0, scheduledAt - 500));
    assert.equal(advanceCityPossession(game, scheduledAt + 1000), null);
    assert.equal(applyCityMove(game, 'roll', {}, { dice: [1, 2] }, 1, scheduledAt + 1000, true), null);
    assert.strictEqual(game.lastFeedback, feedback);
    assert.ok(applyCityMove(game, 'city-resume', {}, {}, 0, scheduledAt + 1000));
    assert.equal(game.run.possessionAt, scheduledAt + 1500);
    assert.equal(advanceCityPossession(game, scheduledAt + 1499), null);
    assert.ok(advanceCityPossession(game, scheduledAt + 1500));
});

test('possession demolishes once, blocks construction for the next two owner turns and releases control', () => {
    const game = startPossession(game => {
        game.lots[1].owner = game.lots[3].owner = 1;
        game.lots[3].level = 1;
        game.players[1].run.upgrades = [cityUpgrades.findIndex(core => core.id === 'giay-phep-dac-cach')];
    });
    const now = game.run.possessionAt;
    const state = cityRoomBridge('possess', JSON.stringify([game, { now }]));
    const moved = JSON.parse(state);
    assert.equal(moved.lastFeedback.focus, 3);
    assert.equal(moved.lots[3].level, 0);
    assert.equal(moved.players[1].run.possession.sabotaged, true);
    assert.equal(cityHauntedTurns(moved, 3), 2);
    assert.ok(!cityCoreActions(moved, 3).some(({ id }) => id === 'giay-phep-dac-cach'));
    assert.equal(cityManagement(moved, 3).build, 0);
    for (const remaining of [2, 1, 0]) {
        moved.phase = 'end';
        advanceCityTurn(moved);
        assert.equal(moved.players[1].run.possession, undefined);
        moved.phase = 'end';
        advanceCityTurn(moved);
        assert.equal(cityHauntedTurns(moved, 3), remaining);
    }
    assert.ok(cityManagement(moved, 3).build > 0);
});

test('the possessed bot can spend an item or send a trade that the ghost must accept', () => {
    const itemGame = startPossession(game => {
        game.players[1].run.items = [cityItems.findIndex(({ id }) => id === 'policy')];
    });
    assert.ok(advanceCityPossession(itemGame, itemGame.run.possessionAt));
    assert.equal(itemGame.players[1].run.items.length, 0);
    assert.equal(itemGame.players[1].run.policy, true);
    assert.equal(itemGame.tradeOffer, null);

    const tradeGame = startPossession(() => {});
    assert.ok(advanceCityPossession(tradeGame, tradeGame.run.possessionAt));
    assert.equal(tradeGame.tradeOffer.partner, 0);
    assert.equal(cityPossessedSeat(tradeGame), null);
    assert.equal(tradeGame.run.possessionAt, undefined);
    const cash = tradeGame.players[0].cash;
    assert.ok(applyCityMove(tradeGame, 'trade-answer', { value: 1 }, {}, 0, 10000));
    assert.equal(tradeGame.players[0].cash, cash + 80);
    assert.equal(cityPossessedSeat(tradeGame), 1);
});
