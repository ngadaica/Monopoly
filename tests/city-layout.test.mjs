import test from 'node:test';
import assert from 'node:assert/strict';
import { cityRoomBridge, cityTiles, newCity, rollCity, buyCity, manageCity } from '../CaroXO/wwwroot/js/city.js';
import { cityMovement, cityPoint, citySideLength } from '../CaroXO/wwwroot/js/city-layout.js';

test('the 40 city tiles occupy the full perimeter in order', () => {
    assert.equal(cityTiles.length, 40);
    assert.equal(citySideLength, 10);
    assert.deepEqual([0, 10, 20, 30].map(index => cityTiles[index].kind), ['start', 'jail', 'park', 'send']);
    assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(cityTiles, tile => tile.kind))
        .map(([kind, tiles]) => [kind, tiles.length])), {
        start: 1, land: 22, post: 3, tax: 2, transit: 4, chance: 3, jail: 1, service: 2, park: 1, send: 1
    });
    const lands = cityTiles.filter(tile => tile.kind === 'land');
    assert.deepEqual(Object.values(Object.groupBy(lands, tile => tile.group)).map(group => group.length), [2, 3, 3, 3, 3, 3, 3, 2]);

    const points = cityTiles.map((_, index) => cityPoint(index));
    assert.equal(new Set(points.map(String)).size, 40);
    assert.deepEqual([points[0], points[10], points[20], points[30]], [[10, 10], [10, 0], [0, 0], [0, 10]]);
    for (const [index, [row, col]] of points.entries()) {
        const [nextRow, nextCol] = points[(index + 1) % points.length];
        assert.equal(Math.abs(row - nextRow) + Math.abs(col - nextCol), 1);
    }
});

test('a player can buy and mortgage the last lot, then pass Go on the expanded board', () => {
    const game = newCity(2);
    const player = game.players[0];
    player.position = 34;
    assert.equal(rollCity(game, [2, 3], 0), true);
    assert.equal(player.position, 39);
    assert.equal(buyCity(game), true);
    assert.equal(manageCity(game, 39, 'mortgage'), true);

    game.phase = 'roll';
    const cash = player.cash;
    assert.equal(rollCity(game, [1, 1], 0), true);
    assert.equal(player.position, 1);
    assert.equal(player.cash, cash + 200);
});

test('landing on Vào trại moves the player to the new jail corner', () => {
    const game = newCity(2);
    game.players[0].position = 25;
    assert.equal(rollCity(game, [2, 3], 0), true);
    assert.equal(game.players[0].position, 10);
    assert.equal(game.players[0].jail, 1);
    assert.deepEqual(game.travel.map(leg => leg.to), [30, 10]);
    assert.deepEqual(cityMovement(game.travel, 0, 25, 10).map(step => step.index), [26, 27, 28, 29, 30, 10]);
});

test('a room snapshot preserves every dice step across the starting tile', () => {
    const game = newCity(2);
    game.players[0].position = 38;
    const payload = { type: 'roll', data: {}, roll: { dice: [1, 2] }, seat: 0, now: 1000 };
    const next = JSON.parse(cityRoomBridge('play', JSON.stringify([game, payload])));
    const view = JSON.parse(cityRoomBridge('view', JSON.stringify([next, { seat: 1 }])));
    assert.deepEqual(view.lastFeedback.dice, [1, 2]);
    assert.deepEqual(cityMovement(view.travel, 0, game.players[0].position, view.players[0].position).map(step => step.index), [39, 0, 1]);
    assert.deepEqual(cityMovement(view.travel, 1, 0, 0), []);
});
