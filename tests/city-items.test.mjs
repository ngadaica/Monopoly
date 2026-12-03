import assert from 'node:assert/strict';
import test from 'node:test';
import {
    advanceCityTurn, applyCityMove, cityCanUsePermitBuild, cityDiceCount, cityHasBomb, cityItemChoices, cityRoomBridge, newCity
} from '../CaroXO/wwwroot/js/city.js';
import { cityItems } from '../CaroXO/wwwroot/js/city-roguelite.js';

const itemId = id => cityItems.findIndex(item => item.id === id);
function ready() {
    const game = newCity(3, true, 50);
    game.phase = 'roll';
    for (const player of game.players) player.run.turns = 1;
    return game;
}
const play = (game, type, data = {}, dice = []) => applyCityMove(game, type, data, { dice }, game.turn, 1000);
function use(game, id, index = game.players[game.turn].position, choice) {
    return play(game, 'item', { value: game.players[game.turn].run.items.indexOf(itemId(id)), index, choice });
}
function give(game, id) {
    game.players[game.turn].run.items.push(itemId(id));
}
function finish(game) {
    game.phase = 'end';
    game.reroll = false;
    assert.ok(advanceCityTurn(game));
}

test('item prices match the Roguelite catalog', () => {
    for (const [id, price] of Object.entries({ key: 45, walk: 90, permit: 100, refresh: 30, dividend: 90, bomb: 50, 'third-die': 60 })) {
        assert.equal(cityItems[itemId(id)].price, price, id);
    }
});

test('the key sends a selected opponent to jail and leaves its owner free to roll', () => {
    const game = ready();
    const [actor, jailed, target] = game.players;
    Object.assign(actor, { position: 10, jail: 2 });
    Object.assign(jailed, { position: 10, jail: 1 });
    target.position = 5;
    give(game, 'key');
    assert.deepEqual(cityItemChoices(game, 0).map(({ value }) => value), [2]);
    assert.equal(use(game, 'key', 10, 0), null);
    assert.equal(use(game, 'key', 10, 1), null);
    assert.equal(use(game, 'key', 10, 2)?.cue, 'item-key');
    assert.equal(actor.jail, 0);
    assert.equal(target.jail, 1);
    assert.equal(target.position, 10);
    assert.equal(game.travel.at(-1).seat, 2);
    assert.equal(game.phase, 'roll');
    assert.equal(actor.run.items.length, 0);
});

test('the walking pass validates both choices and resolves the destination without rolling', () => {
    for (const [start, choice, destination] of [[3, 3, 6], [5, -4, 1]]) {
        const game = ready();
        game.players[0].position = start;
        give(game, 'walk');
        assert.equal(use(game, 'walk', start, 4), null);
        assert.ok(use(game, 'walk', start, choice));
        assert.equal(game.players[0].position, destination);
        assert.equal(game.travel.at(-1).distance, choice);
        assert.equal(game.phase, 'buy');
        assert.deepEqual(game.dice, []);
    }
});

test('the building permit carries two free upgrades forward and never repeats a plot', () => {
    const game = ready();
    for (const index of [1, 3, 6, 8, 9]) game.lots[index].owner = 0;
    const player = game.players[0];
    const balance = player.cash;
    give(game, 'permit');
    assert.ok(use(game, 'permit', 1));
    assert.equal(cityCanUsePermitBuild(game, 1), false);
    assert.ok(play(game, 'permit-build', { index: 3 }));
    assert.equal(play(game, 'permit-build', { index: 1 }), null);
    finish(game);
    finish(game);
    finish(game);
    assert.ok(play(game, 'permit-build', { index: 6 }));
    assert.equal(play(game, 'permit-build', { index: 8 }), null);
    assert.deepEqual([1, 3, 6, 8].map(index => game.lots[index].level), [1, 1, 1, 0]);
    assert.equal(player.cash, balance);
});

test('dividends pay for existing houses and count a hotel as a hotel', () => {
    const game = ready();
    for (const [index, owner, level] of [[1, 0, 2], [3, 0, 5], [6, 1, 4]]) {
        Object.assign(game.lots[index], { owner, level });
    }
    const balance = game.players[0].cash;
    give(game, 'dividend');
    assert.ok(use(game, 'dividend'));
    assert.equal(game.players[0].cash, balance + 110);
});

test('a bomb ignores passers-by, triggers once on landing, and skips two of the victim’s turns', () => {
    const game = ready();
    give(game, 'bomb');
    assert.equal(use(game, 'bomb', 6)?.cue, 'item-bomb');
    assert.ok(cityHasBomb(game, 6));
    finish(game);
    game.players[1].position = 4;
    assert.notEqual(play(game, 'roll', {}, [1, 3]).arrivalCue, 'bomb-hit');
    assert.ok(cityHasBomb(game, 6));
    assert.equal(game.players[1].position, 8);
    finish(game);
    const victim = game.players[2];
    victim.position = 2;
    const result = play(game, 'roll', {}, [2, 2]);
    assert.match(result.event.text, /BOM!/);
    assert.equal(result.arrivalCue, 'bomb-hit');
    assert.equal(victim.position, 6);
    assert.equal(game.lots[6].owner, null);
    assert.equal(cityHasBomb(game, 6), false);
    assert.equal(game.turn, 0);
    for (const remaining of [1, 0]) {
        finish(game);
        assert.equal(game.turn, 1);
        finish(game);
        assert.equal(game.turn, 0);
        assert.equal(victim.run.bombSkips, remaining);
        assert.equal(victim.position, 6);
    }
    finish(game);
    finish(game);
    assert.equal(game.turn, 2);
});

test('the third die works in the current and the next personal turn, including server rolls', () => {
    const game = ready();
    give(game, 'third-die');
    assert.ok(use(game, 'third-die'));
    assert.equal(cityDiceCount(game), 3);
    assert.equal(play(game, 'roll', {}, [1, 2]), null);
    const next = JSON.parse(cityRoomBridge('play', JSON.stringify([game,
        { type: 'roll', data: {}, roll: { dice: [1, 3, 4] }, seat: 0, now: 1000 }])));
    assert.deepEqual(next.dice, [1, 3, 4]);
    assert.equal(next.players[0].position, 8);
    finish(next);
    assert.equal(cityDiceCount(next), 2);
    finish(next);
    finish(next);
    assert.equal(cityDiceCount(next), 3);
    assert.ok(play(next, 'roll', {}, [1, 2, 1]));
    assert.equal(next.players[0].position, 12);
    finish(next);
    finish(next);
    finish(next);
    assert.equal(cityDiceCount(next), 2);
    assert.equal(play(next, 'roll', {}, [1, 2, 1]), null);
});
