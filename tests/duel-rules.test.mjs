import assert from 'node:assert/strict';
import test from 'node:test';
import { chessClaim, chessMoves, claimChessDraw, newChess, playChess } from '../CaroXO/wwwroot/js/chess-game.js';
import { newXiangqi, playXiangqi, xiangqiMoves } from '../CaroXO/wwwroot/js/xiangqi-game.js';

const square = name => (8 - Number(name[1])) * 8 + name.charCodeAt(0) - 97;
const chessMove = (from, to, promotion) => ({ from: square(from), to: square(to), promotion });
function playChessLine(game, line) {
    for (const [from, to] of line) assert.equal(playChess(game, chessMove(from, to)), true, from + to);
}
function playXiangqiLine(game, line) {
    for (const [from, to] of line) assert.equal(playXiangqi(game, { from, to }), true, from + ' → ' + to);
}

test('chess recognizes mate, stalemate and insufficient material', () => {
    const game = newChess();
    assert.equal(game.board.filter(Boolean).length, 32);
    assert.equal(playChess(game, chessMove('e2', 'e5')), false);
    playChessLine(game, [['f2','f3'], ['e7','e5'], ['g2','g4'], ['d8','h4']]);
    assert.deepEqual(game.result, { winner: 1, reason: 'Chiếu hết' });
    assert.equal(game.checked, square('e1'));
    assert.match(newChess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result.reason, /Hết nước/);
    assert.match(newChess('7k/8/8/8/8/8/8/K7 w - - 0 1').result.reason, /Không đủ quân/);
});

test('chess special moves enforce the right conditions', () => {
    const castle = newChess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    assert.equal(playChess(castle, chessMove('e1', 'g1')), true);
    assert.equal(castle.board[square('f1')].kind, 'r');
    assert.equal(castle.board[square('h1')], null);
    const throughCheck = newChess('r3kr1r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    assert.equal(playChess(throughCheck, chessMove('e1', 'g1')), false);
    const pass = newChess();
    playChessLine(pass, [['e2','e4'], ['a7','a6'], ['e4','e5'], ['d7','d5'], ['e5','d6']]);
    assert.equal(pass.board[square('d5')], null);
    assert.deepEqual(pass.captured, [{ kind: 'p', side: 1 }]);
    const promotion = newChess('7k/P7/8/8/8/8/8/4K3 w - - 0 1');
    assert.deepEqual(new Set(chessMoves(promotion, square('a7')).map(move => move.promotion)), new Set(['n','b','r','q']));
    assert.equal(playChess(promotion, chessMove('a7', 'a8')), false);
    assert.equal(playChess(promotion, chessMove('a7', 'a8', 'n')), true);
    assert.equal(promotion.board[square('a8')].kind, 'n');
});

test('chess distinguishes draw claims from automatic draws', () => {
    const cycle = [['g1','f3'], ['g8','f6'], ['f3','g1'], ['f6','g8']];
    const claim = newChess();
    playChessLine(claim, [...cycle, ...cycle.slice(0, 3)]);
    assert.equal(chessClaim(claim), null);
    assert.equal(chessClaim(claim, chessMove('f6', 'g8')), 'Thế cờ lặp lại ba lần');
    assert.equal(claimChessDraw(claim, chessMove('f6', 'g8')), true);
    assert.equal(claim.history.length, 7);
    const repeat = newChess();
    for (let i = 0; i < 4; i++) playChessLine(repeat, cycle);
    assert.match(repeat.result.reason, /năm lần/);
    const quiet = newChess('4k3/8/8/8/8/8/8/R3K3 w - - 99 1');
    assert.equal(chessClaim(quiet, chessMove('a1', 'a2')), 'Luật 50 nước');
    const limit = newChess('4k3/8/8/8/8/8/8/R3K3 w - - 149 1');
    playChessLine(limit, [['a1','a2']]);
    assert.equal(limit.result.reason, 'Luật 75 nước');
});

const allXiangqiMoves = game => game.board.flatMap((piece, index) => piece?.side === game.turn ? xiangqiMoves(game, index) : []);

test('xiangqi starting position has 44 moves and 1920 replies in total', () => {
    const moves = allXiangqiMoves(newXiangqi());
    assert.equal(moves.length, 44);
    const replies = moves.reduce((sum, move) => {
        const game = newXiangqi();
        assert.equal(playXiangqi(game, move), true);
        return sum + allXiangqiMoves(game).length;
    }, 0);
    assert.equal(replies, 1920);
});

test('xiangqi prevents blocked horse and elephant moves and facing generals', () => {
    const blocked = newXiangqi('4k4/9/9/9/4p4/9/9/9/1P7/1HEAKAE2');
    assert.equal(playXiangqi(blocked, { from: 82, to: 65 }), false);
    assert.equal(playXiangqi(blocked, { from: 83, to: 63 }), false);
    const generals = newXiangqi('4k4/9/9/9/4R4/9/9/9/9/4K4');
    assert.equal(playXiangqi(generals, { from: 40, to: 39 }), false);
    const elephant = newXiangqi('3k5/9/9/9/9/2E6/9/9/9/4K4');
    assert.equal(playXiangqi(elephant, { from: 47, to: 27 }), false);
    assert.equal(playXiangqi(elephant, { from: 47, to: 63 }), true);
});

test('xiangqi cannon needs a screen to capture and a crossed soldier can go sideways', () => {
    const cannon = newXiangqi('3k5/9/1r7/9/1p7/9/9/1C7/9/4K4');
    assert.equal(playXiangqi(cannon, { from: 64, to: 37 }), false);
    assert.equal(playXiangqi(cannon, { from: 64, to: 19 }), true);
    assert.equal(cannon.captured[0].kind, 'r');
    assert.equal(cannon.history[0].kind, 'c');
    assert.deepEqual(cannon.history[0].captured, { kind: 'r', side: 1, id: 19 });
    const soldier = newXiangqi('3k5/9/9/9/4P4/9/9/9/9/4K4');
    assert.equal(playXiangqi(soldier, { from: 40, to: 41 }), true);
    assert.equal(soldier.history[0].kind, 'p');
    assert.equal(soldier.history[0].captured, null);
});

test('xiangqi loses on stalemate and distinguishes quiet repetition from perpetual check', () => {
    const stalemate = newXiangqi('4k4/3R5/5R3/9/9/9/4P4/9/9/4K4');
    assert.equal(playXiangqi(stalemate, { from: 23, to: 14 }), true);
    assert.deepEqual(stalemate.result, { winner: 0, reason: 'Đối thủ hết nước đi' });
    const mate = newXiangqi('4k4/3R5/4R1H2/9/9/9/9/9/9/4K4');
    assert.equal(playXiangqi(mate, { from: 22, to: 13 }), true);
    assert.deepEqual(mate.result, { winner: 0, reason: 'Chiếu bí' });
    const quiet = newXiangqi();
    const cycle = [[82,65],[1,20],[65,82],[20,1]];
    playXiangqiLine(quiet, [...cycle, ...cycle]);
    assert.equal(quiet.result.winner, null);
    const check = newXiangqi('4k4/3R5/9/9/9/9/4P4/9/9/4K4');
    const checks = [[12,13],[4,3],[13,12],[3,4]];
    playXiangqiLine(check, [...checks, ...checks]);
    assert.deepEqual(check.result, { winner: 1, reason: 'Đối thủ chiếu dai' });
});

test('xiangqi penalizes pursuing the same unprotected horse through a cycle', () => {
    const game = newXiangqi('4k4/9/2h6/9/9/9/3RP4/9/9/4K4');
    const cycle = [[57,56],[20,39],[56,57],[39,20]];
    playXiangqiLine(game, [...cycle, ...cycle]);
    assert.deepEqual(game.result, { winner: 1, reason: 'Đối thủ đuổi quân dai' });
});
