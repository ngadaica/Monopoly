import assert from 'node:assert/strict';
import test from 'node:test';
import { applyChessPause, chessIsPaused, chessSecondsLeft, expireChessTurn, startChessTurn } from '../CaroXO/wwwroot/js/chess-clock.js';

test('clock waits for the first turn and expires exactly at 65 seconds', () => {
    const game = { turn: 0 };
    assert.equal(chessSecondsLeft(game, 1000), null);
    assert.equal(expireChessTurn(game, 1000), false);
    startChessTurn(game, 1000);
    assert.equal(chessSecondsLeft(game, 1000), 65);
    assert.equal(chessSecondsLeft(game, 65001), 1);
    assert.equal(expireChessTurn(game, 65999), false);
    assert.equal(expireChessTurn(game, 66000), true);
    assert.equal(game.result.winner, 1);
    assert.equal(chessSecondsLeft(game, 66000), 0);
});

test('the new side gets a fresh deadline and an unanswered draw offer does not stop the clock', () => {
    const game = { turn: 0 };
    startChessTurn(game, 1000);
    game.turn = 1;
    startChessTurn(game, 24000);
    game.drawOffer = 1;
    assert.equal(chessSecondsLeft(game, 24000), 65);
    assert.equal(expireChessTurn(game, 66000), false);
    assert.equal(expireChessTurn(game, 89000), true);
    assert.equal(game.result.winner, 0);
    assert.equal(game.drawOffer, null);
});

test('an earlier result is preserved after the old deadline', () => {
    const result = { winner: null, reason: 'Hòa cờ' };
    const game = { turn: 1, result };
    startChessTurn(game, 1000);
    assert.equal(expireChessTurn(game, 66000), false);
    assert.equal(game.result, result);
});

test('local pause freezes the remaining milliseconds and resumes the same turn', () => {
    const game = { turn: 1 };
    startChessTurn(game, 1000);
    assert.equal(applyChessPause(game, 'chess-pause', undefined, 1, 12400, false), true);
    assert.equal(chessIsPaused(game), true);
    assert.equal(expireChessTurn(game, 100000), false);
    assert.equal(chessSecondsLeft(game, 100000), 54);
    assert.equal(applyChessPause(game, 'chess-resume', undefined, 1, 100000, false), true);
    assert.equal(game.turn, 1);
    assert.equal(chessIsPaused(game), false);
    assert.equal(expireChessTurn(game, 153599), false);
    assert.equal(expireChessTurn(game, 153600), true);
});

test('online offers wait for the other seat, who can refuse or agree', () => {
    const game = { turn: 0 };
    startChessTurn(game, 0);
    assert.equal(applyChessPause(game, 'chess-pause', undefined, 1, 5000, true), true);
    assert.equal(applyChessPause(game, 'chess-pause-answer', 1, 1, 6000, true), false);
    assert.equal(chessIsPaused(game), false);
    assert.equal(applyChessPause(game, 'chess-pause-answer', 0, 0, 7000, true), true);
    assert.equal(game.pauseOffer, null);
    assert.equal(applyChessPause(game, 'chess-pause', undefined, 1, 8000, true), true);
    assert.equal(applyChessPause(game, 'chess-pause-answer', 1, 0, 10000, true), true);
    assert.equal(chessSecondsLeft(game, 100000), 55);
    assert.equal(applyChessPause(game, 'chess-resume', undefined, 1, 110000, true), true);
    assert.equal(game.turnEndsAt, 165000);
});

test('a new turn clears pending requests and a late answer cannot prevent timeout', () => {
    const game = { turn: 0 };
    startChessTurn(game, 0);
    applyChessPause(game, 'chess-pause', undefined, 1, 10000, true);
    game.turn = 1;
    startChessTurn(game, 20000);
    assert.equal(applyChessPause(game, 'chess-pause-answer', 1, 0, 30000, true), false);
    applyChessPause(game, 'chess-pause', undefined, 1, 80000, true);
    assert.equal(applyChessPause(game, 'chess-pause-answer', 1, 0, 85000, true), false);
    assert.equal(game.result.winner, 0);
});
