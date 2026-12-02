import test from 'node:test';
import assert from 'node:assert/strict';
import { isLegalTarget, newPool, placeCue, placement, poolRoomMove, shoot, stepPool } from '../CaroXO/wwwroot/js/pool-game.js';
import { planPoolShot } from '../CaroXO/wwwroot/js/pool-computer.js';

function settle(game) {
    for (let tick = 0; tick < 2400 && game.phase === 'rolling'; tick++) stepPool(game);
    assert.notEqual(game.phase, 'rolling');
}

function straightShot(target, first = { x: 550, y: 300 }, second = { x: 550, y: 165 }) {
    const game = newPool();
    game.breaking = false;
    game.balls.forEach(ball => { ball.pocket = ball.number === 0 || ball.number === target ? null : 0; });
    Object.assign(game.balls[0], first);
    if (target) Object.assign(game.balls.find(ball => ball.number === target), second);
    return game;
}

test('a full-power straight break scatters the rack and ends legally', () => {
    const game = newPool();
    assert.equal(new Set(game.balls.map(ball => ball.number)).size, 16);
    assert.equal(shoot(game, 0, 100, null), true);
    assert.equal(shoot(game, 0, 100, null), false);
    settle(game);
    assert.equal(game.breaking, false);
    assert.equal(game.phase, 'aim');
    assert.notEqual(game.balls[1].x, 730);
    assert.deepEqual(game.groups, [null, null]);
});

test('the first legal pot assigns groups and keeps the shooter at the table', () => {
    const game = straightShot(10);
    shoot(game, -Math.PI / 2, 50, null);
    settle(game);
    assert.equal(game.turn, 0);
    assert.deepEqual(game.groups, ['striped', 'solid']);
    assert.equal(game.balls.find(ball => ball.number === 10).pocket, 1);
});

test('a scratch gives the other player a valid ball-in-hand placement', () => {
    const game = straightShot(3, { x: 550, y: 300 }, { x: 750, y: 200 });
    shoot(game, -Math.PI / 2, 50, null);
    settle(game);
    assert.equal(game.phase, 'place');
    assert.equal(game.turn, 1);
    assert.equal(placeCue(game, placement(game, 750, 200)), false);
    assert.equal(placeCue(game, placement(game, 310, 325)), true);
    assert.equal(game.balls[0].pocket, null);
    assert.equal(game.phase, 'aim');
});

test('the eight ball wins only after clearing the group and calling the correct pocket', () => {
    for (const called of [1, 2]) {
        const game = straightShot(8);
        game.groups = ['solid', 'striped'];
        assert.equal(shoot(game, -Math.PI / 2, 50, null), false);
        assert.equal(shoot(game, -Math.PI / 2, 50, called), true);
        settle(game);
        assert.equal(game.phase, 'over');
        assert.equal(game.winner, called === 1 ? 0 : 1);
    }

    const game = straightShot(8);
    game.groups = ['solid', 'striped'];
    Object.assign(game.balls.find(ball => ball.number === 1), { x: 740, y: 240, pocket: null });
    shoot(game, -Math.PI / 2, 50, null);
    settle(game);
    assert.equal(game.phase, 'over');
    assert.equal(game.winner, 1);
});

test('the room rules authorize the active seat and return a settled snapshot', () => {
    const initial = poolRoomMove('', 'restart', '{}', 0);
    const shot = JSON.stringify({ angle: 0, power: 100, pocket: null });
    assert.equal(poolRoomMove(initial, 'restart', '{}', 1), '');
    assert.equal(poolRoomMove(initial, 'pool-shot', shot, 1), '');
    assert.equal(poolRoomMove(initial, 'pool-shot', '{"angle":0,"power":101,"pocket":null}', 0), '');
    assert.equal(poolRoomMove(initial, 'pool-place', '{"x":310,"y":325}', 0), '');

    const result = JSON.parse(poolRoomMove(initial, 'pool-shot', shot, 0));
    assert.equal(result.phase, 'aim');
    assert.equal(result.turn, 1);
    assert.equal(result.shot, null);
    assert.ok(result.balls.every(ball => ball.vx === 0 && ball.vy === 0));
    assert.equal(poolRoomMove(JSON.stringify(result), 'pool-shot', shot, 0), '');
});

test('the room rules allow ball in hand only after a foul and only on a clear spot', () => {
    const initial = JSON.stringify(newPool());
    const foul = poolRoomMove(initial, 'pool-shot', JSON.stringify({ angle: Math.PI, power: 35, pocket: null }), 0);
    assert.equal(JSON.parse(foul).phase, 'place');
    const placement = JSON.stringify({ x: 310, y: 325 });
    assert.equal(poolRoomMove(foul, 'pool-place', placement, 0), '');
    assert.equal(poolRoomMove(foul, 'pool-place', '{"x":730,"y":325}', 1), '');
    const result = JSON.parse(poolRoomMove(foul, 'pool-place', placement, 1));
    assert.equal(result.phase, 'aim');
    assert.equal(result.turn, 1);
    assert.deepEqual([result.balls[0].x, result.balls[0].y], [310, 325]);
});

test('9-ball allows a combination win after contacting the lowest ball first', () => {
    const game = newPool('nine');
    assert.equal(game.balls.length, 10);
    assert.equal(isLegalTarget(game, 1), true);
    assert.equal(isLegalTarget(game, 9), false);
    game.breaking = false;
    for (const ball of game.balls) {
        if (![0, 1, 9].includes(ball.number)) ball.pocket = 0;
    }
    Object.assign(game.balls[0], { x: 550, y: 310 });
    Object.assign(game.balls.find(ball => ball.number === 1), { x: 550, y: 225 });
    Object.assign(game.balls.find(ball => ball.number === 9), { x: 550, y: 165 });
    shoot(game, -Math.PI / 2, 55, null);
    settle(game);
    assert.equal(game.phase, 'over');
    assert.equal(game.winner, 0);
});

test('a 9-ball foul re-spots the nine and preserves the room variant on restart', () => {
    const initial = poolRoomMove('', 'restart', '{"variant":"nine"}', 0);
    const game = JSON.parse(initial);
    game.breaking = false;
    for (const ball of game.balls) {
        if (![0, 1, 9].includes(ball.number)) ball.pocket = 0;
    }
    Object.assign(game.balls[0], { x: 550, y: 300 });
    Object.assign(game.balls.find(ball => ball.number === 9), { x: 550, y: 165 });
    const result = JSON.parse(poolRoomMove(JSON.stringify(game), 'pool-shot',
        JSON.stringify({ angle: -Math.PI / 2, power: 50, pocket: null }), 0));
    assert.equal(result.phase, 'place');
    assert.equal(result.turn, 1);
    assert.equal(result.balls.find(ball => ball.number === 9).pocket, null);
    assert.equal(JSON.parse(poolRoomMove(JSON.stringify(result), 'restart', '{"variant":"eight"}', 0)).variant, 'nine');
});

test('practice allows any ball and gives the same player ball in hand after a scratch', () => {
    const game = straightShot(8, { x: 550, y: 300 }, { x: 750, y: 200 });
    game.practice = true;
    assert.equal(isLegalTarget(game, 8), true);
    shoot(game, -Math.PI / 2, 50, null);
    settle(game);
    assert.equal(game.phase, 'place');
    assert.equal(game.turn, 0);
    assert.equal(placeCue(game, { x: 550, y: 300 }), true);
    Object.assign(game.balls.find(ball => ball.number === 8), { x: 550, y: 165 });
    shoot(game, -Math.PI / 2, 50, null);
    settle(game);
    assert.equal(game.phase, 'over');
    assert.equal(game.winner, null);
});

test('each computer level plans a called 8-ball shot from ball in hand without changing the live game', () => {
    const game = straightShot(8);
    game.groups = ['solid', 'striped'];
    game.turn = 1;
    game.phase = 'place';
    game.balls[0].pocket = 0;
    const original = JSON.stringify(game);
    for (const difficulty of ['easy', 'medium', 'hard']) {
        const plan = planPoolShot(game, difficulty, () => .5);
        const trial = JSON.parse(original);
        assert.equal(JSON.stringify(game), original);
        assert.ok(Number.isInteger(plan.pocket));
        assert.equal(placeCue(trial, plan.position), true);
        assert.equal(shoot(trial, plan.angle, plan.power, plan.pocket), true);
        settle(trial);
        if (difficulty !== 'easy') assert.equal(trial.winner, 1);
    }
});
