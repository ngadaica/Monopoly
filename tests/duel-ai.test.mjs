import assert from 'node:assert/strict';
import test from 'node:test';
import { chessComputerPosition, newChess, playChess } from '../CaroXO/wwwroot/js/chess-game.js';
import { chooseComputerMove } from '../CaroXO/wwwroot/js/duel-ai.js';
import { advancedXiangqiLevels, computerLevels } from '../CaroXO/wwwroot/js/duel-computer.js';
import { createXiangqiSearch, newXiangqi, playXiangqi } from '../CaroXO/wwwroot/js/xiangqi-game.js';

const square = name => (8 - Number(name[1])) * 8 + name.charCodeAt(0) - 97;
const chessMove = (from, to) => ({ from: square(from), to: square(to) });
const select = (game, level, random = () => .2) => chooseComputerMove({
    variant: game.variant,
    state: game.variant === 'co-vua' ? chessComputerPosition(game) : game,
    level
}, random);

test('all computer levels return legal chess moves and preserve the live position during search', () => {
    for (const level of computerLevels) {
        const game = newChess();
        assert.equal(playChess(game, chessMove('e2', 'e4')), true);
        const fen = game.engine.fen();
        const board = structuredClone(game.board);
        const repetitions = new Map(chessComputerPosition(game).repetitions);
        const reply = select(game, level);
        assert.equal(game.engine.fen(), fen);
        assert.deepEqual(game.board, board);
        assert.deepEqual(chessComputerPosition(game).repetitions, repetitions);
        assert.equal(playChess(game, reply), true, level);
        assert.equal(game.turn, 0);
    }
});

test('all computer levels return legal Xiangqi moves and undo speculative history and captures', () => {
    for (const level of [...computerLevels, ...advancedXiangqiLevels]) {
        const game = newXiangqi();
        assert.equal(playXiangqi(game, { from: 64, to: 67 }), true);
        const before = structuredClone(game);
        const reply = select(game, level);
        assert.deepEqual(game, before);
        assert.equal(playXiangqi(game, reply), true, level);
        assert.equal(game.turn, 0);
    }
});

test('hard search sees the rook reply to a superficially attractive chess capture', () => {
    const fen = '4r2k/8/8/4p3/4Q3/8/8/7K w - - 0 1';
    const poisoned = chessMove('e4', 'e5');
    assert.deepEqual(select(newChess(fen), 'easy', () => 0), poisoned);
    assert.notDeepEqual(select(newChess(fen), 'hard'), poisoned);
});

test('Xiangqi capture search keeps legal cannon captures and excludes quiet moves', () => {
    const game = newXiangqi('3k5/9/1r7/9/1p7/9/9/1C7/9/4K4');
    const position = createXiangqiSearch(game);
    assert.deepEqual(position.moves(true), [{ from: 64, to: 19, kind: 'c', captured: 'r' }]);
    assert.deepEqual(position.moves(true), position.moves().filter(move => move.captured));
    assert.equal(position.result(null, null), null);
});

test('both engines win in one move and return no move after the game ends', () => {
    const chess = newChess('7k/8/5KQ1/8/8/8/8/8 w - - 0 1');
    assert.equal(playChess(chess, select(chess, 'hard')), true);
    assert.deepEqual(chess.result, { winner: 0, reason: 'Chiếu hết' });
    assert.equal(select(chess, 'hard'), null);
    const xiangqi = newXiangqi('4k4/3R1R3/6H2/9/9/9/4P4/9/9/4K4');
    assert.equal(playXiangqi(xiangqi, select(xiangqi, 'hard')), true);
    assert.equal(xiangqi.result.winner, 0);
    assert.equal(select(xiangqi, 'hard'), null);
});
