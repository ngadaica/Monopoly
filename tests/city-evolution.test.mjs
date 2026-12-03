import assert from 'node:assert/strict';
import test from 'node:test';
import {
    advanceCityPossession, advanceCityTurn, applyCityMove, cityActiveSeat, cityManagement,
    cityRent, cityRoomBridge, citySkillTargets, newCity, updateCityClock
} from '../CaroXO/wwwroot/js/city.js';

const play = (game, type, value, seat = cityActiveSeat(game), dice = [], now = 0) =>
    applyCityMove(game, type, { value }, { dice }, seat, now);

function startRun(characters) {
    const game = newCity(characters.length, true, 19581);
    for (const [seat, value] of characters.entries()) {
        assert.ok(play(game, 'character', value, seat));
        assert.ok(play(game, 'mission', game.players[seat].run.missionChoices[0], seat));
    }
    return game;
}

function pick(game, seat, now) {
    const draft = game.run.draft;
    assert.ok(applyCityMove(game, 'upgrade', { draft: draft.id, rolls: 0, value: draft.offers[seat].choices[0] }, {}, seat, now));
}

function evolvedRun(characters) {
    const game = startRun(characters);
    for (let round = 0; round < 3; round++) {
        const at = round ? game.run.nextDraftAt : 0;
        if (round) assert.ok(updateCityClock(game, at));
        characters.forEach((_, seat) => pick(game, seat, at));
    }
    for (const player of game.players) {
        player.run.mission = null;
        player.run.missionChoices = [];
        player.run.upgrades = [];
    }
    return game;
}

function endTurn(game) {
    game.phase = 'end';
    assert.ok(advanceCityTurn(game));
}

test('everyone evolves only when the last player completes the third draft', () => {
    const game = startRun([0, 3]);
    pick(game, 0, 0);
    pick(game, 1, 0);
    assert.equal(game.run.evolved, undefined);
    let at = game.run.nextDraftAt;
    updateCityClock(game, at);
    pick(game, 0, at);
    pick(game, 1, at);
    assert.equal(game.run.evolved, undefined);
    at = game.run.nextDraftAt;
    updateCityClock(game, at);
    pick(game, 0, at);
    assert.equal(game.run.evolved, undefined);
    const later = at + 60_000;
    assert.equal(updateCityClock(game, later), false);
    assert.equal(game.run.evolved, undefined);
    pick(game, 1, later);
    assert.equal(game.run.evolved, true);
    assert.equal(game.run.draft, null);
    const snapshot = JSON.parse(cityRoomBridge('view', JSON.stringify([game, { seat: 1 }])));
    assert.equal(snapshot.run.evolved, true);
});

test('a discounted purchase pays both sides when the chosen guest pays rent first', () => {
    const game = evolvedRun([0, 3]);
    assert.ok(play(game, 'skill', 0));
    assert.ok(play(game, 'roll', undefined, 0, [1, 2]));
    assert.ok(play(game, 'buy'));
    assert.equal(game.evolutionPrompt.kind, 'showcase');
    assert.equal(play(game, 'evolution', 1, 1), null);
    assert.ok(play(game, 'evolution', 1, 0));
    const [owner, guest] = game.players;
    const [ownerCash, guestCash] = [owner.cash, guest.cash];
    const rent = cityRent(game, 3);
    assert.ok(play(game, 'roll', undefined, 1, [1, 2]));
    assert.equal(owner.cash, ownerCash + rent + 70);
    assert.equal(guest.cash, guestCash - rent + 35);
    assert.equal(game.lots[3].showcase, undefined);
});

test('a signature pays 70 up front, adds 70 to the agreed rent, and grants a free build', () => {
    const game = evolvedRun([1, 3]);
    game.lots[1].owner = game.lots[3].owner = 0;
    const [owner, guest] = game.players;
    const [ownerCash, guestCash] = [owner.cash, guest.cash];
    assert.ok(play(game, 'skill', 3));
    assert.ok(play(game, 'evolution', 1));
    assert.equal(cityActiveSeat(game), 1);
    assert.equal(play(game, 'roll', undefined, 1, [1, 2]), null);
    assert.ok(play(game, 'evolution', 1, 1));
    assert.equal(guest.cash, guestCash + 70);
    endTurn(game);
    const rent = cityRent(game, 3);
    assert.ok(play(game, 'roll', undefined, 1, [1, 2]));
    assert.equal(owner.cash, ownerCash + rent + 70);
    assert.equal(guest.cash, guestCash - rent);
    assert.equal(owner.run.freeEvolutionBuilds, 1);
    assert.ok(applyCityMove(game, 'evolution-build', { index: 1 }, {}, 0, 0));
    assert.equal(game.lots[1].level, 1);
    assert.equal(owner.cash, ownerCash + rent + 70);
    assert.equal(owner.run.freeEvolutionBuilds, 0);
});

test('the evolved gambler can predict on each reroll after the skill recovers', () => {
    const game = evolvedRun([2, 3]);
    const [gambler] = game.players;
    const gamblerCash = gambler.cash;
    assert.ok(play(game, 'roll', undefined, 0, [1, 2]));
    assert.ok(play(game, 'skill', 0, 0, [1, 6]));
    assert.equal(game.evolutionPrompt.kind, 'gamble');
    assert.deepEqual(game.dice, [1, 2]);
    assert.ok(play(game, 'evolution', 1, 0, [2, 3]));
    assert.equal(gambler.cash, gamblerCash + 70);
    assert.ok(play(game, 'skip-buy'));
    assert.equal(gambler.run.cooldown, 4);
    while (game.turn !== 0 || gambler.run.cooldown > 0) endTurn(game);

    assert.ok(play(game, 'roll', undefined, 0, [1, 2]));
    assert.ok(play(game, 'skill', 0, 0, [1, 6]));
    assert.equal(game.evolutionPrompt.kind, 'gamble');
    const cashBeforeSecondGuess = gambler.cash;
    assert.ok(play(game, 'evolution', 0, 0, [1, 4]));
    assert.equal(gambler.cash, cashBeforeSecondGuess - 20);
});

test('the banker borrows 500 at a fixed repayment of 550 after evolution', () => {
    const game = evolvedRun([3, 2]);
    const [banker] = game.players;
    const bankerCash = banker.cash;
    assert.ok(play(game, 'skill', 0));
    assert.equal(banker.cash, bankerCash + 500);
    assert.deepEqual(banker.run.loan, { principal: 500, amount: 550, due: banker.run.turns + 5 });
});

test('the evolved thief takes up to 100 on a correct guess and reduces cooldown by 1 on a miss', () => {
    for (const [guess, victimFunds, expectedCash, initialCooldown, expectedCooldown] of [
        [1, 1500, 100, 7, 7],
        [1, 35, 35, 7, 7],
        [0, 1500, 0, 7, 6],
        [0, 1500, 0, 0, 0]
    ]) {
        const game = evolvedRun([4, 3]);
        const [thief, victim] = game.players;
        victim.cash = victimFunds;
        const [thiefCash, victimCash] = [thief.cash, victim.cash];
        assert.ok(play(game, 'skill', 1));
        assert.ok(play(game, 'evolution', 1, 1));
        assert.ok(play(game, 'evolution', guess, 0));
        assert.equal(thief.cash, thiefCash);
        assert.equal(victim.cash, victimCash);
        assert.equal(thief.run.cooldown, 7);
        thief.run.cooldown = initialCooldown;
        endTurn(game);
        assert.ok(play(game, 'roll', undefined, 1, [1, 2]));
        assert.equal(thief.cash, thiefCash + expectedCash);
        assert.equal(victim.cash, victimCash - expectedCash);
        assert.equal(thief.run.cooldown, expectedCooldown);
        const notice = game.run.evolutionNotices.at(-1);
        assert.equal(notice.id, 1);
        assert.equal(notice.text, game.run.evolutionMessage);
        const view = JSON.parse(cityRoomBridge('view', JSON.stringify([game, { seat: 1 }])));
        assert.deepEqual(view.run.evolutionNotices, [notice]);
    }
});

test('declining the thief challenge resolves the basic theft of 70 immediately', () => {
    const game = evolvedRun([4, 3]);
    const [thief, victim] = game.players;
    const [thiefCash, victimCash] = [thief.cash, victim.cash];
    assert.ok(play(game, 'skill', 1));
    assert.ok(play(game, 'evolution', -1, 1));
    assert.equal(thief.cash, thiefCash + 70);
    assert.equal(victim.cash, victimCash - 70);
    assert.equal(thief.run.cooldown, 7);
});

test('the mage offers a prediction before teleporting and resolves it from actual card movement', () => {
    for (const [card, correct] of [[0, true], [7, false]]) {
        const game = evolvedRun([5, 3]);
        game.players[0].position = 2;
        game.decks.chance = [card, ...game.decks.chance.filter(id => id !== card)];
        const [mage, observer] = game.players;
        const [mageCash, observerCash] = [mage.cash, observer.cash];
        assert.ok(play(game, 'skill', 7));
        assert.equal(mage.position, 2);
        assert.ok(play(game, 'evolution', 1, 1));
        assert.equal(mage.position, correct ? 39 : 7);
        assert.equal(observer.cash, observerCash + (correct ? 50 : 0));
        assert.equal(mage.cash, mageCash + (correct ? 25 : 125));
    }
});

test('purchased bricks protect the lot and halve the next paid construction only', () => {
    const game = evolvedRun([6, 3]);
    game.lots[1].owner = game.lots[3].owner = 1;
    game.lots[3].level = 1;
    const [arsonist, owner] = game.players;
    const [arsonistCash, ownerCash] = [arsonist.cash, owner.cash];
    assert.ok(play(game, 'skill', 3));
    const { price } = game.evolutionPrompt;
    assert.ok(price >= 1 && price <= 1000);
    assert.ok(play(game, 'evolution', 1, 1));
    assert.equal(arsonist.cash, arsonistCash + 50 + price);
    assert.equal(owner.cash, ownerCash - price);
    endTurn(game);
    assert.equal(cityManagement(game, 3).build, 15);
    assert.ok(applyCityMove(game, 'manage', { index: 3, value: 'build' }, {}, 1, 0));
    assert.equal(game.lots[3].brickDiscount, undefined);
    assert.equal(game.lots[3].brickProtected, true);
    endTurn(game);
    arsonist.run.cooldown = 0;
    assert.deepEqual(citySkillTargets(game, 3), []);
});

test('ghost predictions settle against the actual first automatic action, awarding spirit on a wrong guess', () => {
    for (const [guess, ghostWins] of [[0, true], [1, false]]) {
        const game = evolvedRun([7, 3]);
        const [ghost, victim] = game.players;
        ghost.run.spirit = 2;
        victim.cash = 0;
        assert.ok(play(game, 'skill', 1));
        assert.ok(play(game, 'evolution', guess, 1));
        ghost.position = 1;
        assert.ok(play(game, 'roll', undefined, 0, [1, 2]));
        const cash = ghost.cash;
        const spirit = ghost.run.spirit;
        assert.ok(advanceCityPossession(game, game.run.possessionAt));
        assert.match(game.run.evolutionMessage, ghostWins ? /Hồn Ma nhận 50/ : /Nạn nhân đoán đúng/);
        assert.equal(ghost.cash, cash + (ghostWins ? 50 : 0));
        if (ghostWins) assert.ok(ghost.run.spirit > spirit);
        assert.equal(victim.run.possession?.prediction, undefined);
    }
});
