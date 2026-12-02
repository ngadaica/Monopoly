import { Chess } from '../lib/chess/chess-1.4.0.js';

export const promotions = ['q', 'r', 'b', 'n'];

export function chessSquare(index) {
    return 'abcdefgh'[index % 8] + (8 - Math.floor(index / 8));
}

function indexOfSquare(square) {
    return (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;
}

function positionKey(fen) {
    return fen.split(' ').slice(0, 4).join(' ');
}

export function newChess(fen) {
    const engine = new Chess(fen);
    const game = {
        variant: 'co-vua', engine, turn: engine.turn() === 'w' ? 0 : 1,
        board: [], checked: -1, result: null, history: [], captured: [],
        positions: new Map([[positionKey(engine.fen()), 1]])
    };
    syncBoard(game);
    evaluate(game);
    return game;
}

function syncBoard(game) {
    game.board = game.engine.board().flat().map(piece =>
        piece ? { kind: piece.type, side: piece.color === 'w' ? 0 : 1 } : null);
    game.checked = game.engine.inCheck()
        ? game.board.findIndex(piece => piece?.kind === 'k' && piece.side === game.turn) : -1;
}

function evaluate(game) {
    const { engine } = game;
    if (engine.isCheckmate()) game.result = { winner: 1 - game.turn, reason: 'Chiếu hết' };
    else if (engine.isStalemate()) game.result = { winner: null, reason: 'Hết nước đi khi vua không bị chiếu' };
    else if (engine.isInsufficientMaterial()) game.result = { winner: null, reason: 'Không đủ quân chiếu hết' };
    else if (game.positions.get(positionKey(engine.fen())) >= 5) game.result = { winner: null, reason: 'Thế cờ lặp lại năm lần' };
    else if (Number(engine.fen().split(' ')[4]) >= 150) game.result = { winner: null, reason: 'Luật 75 nước' };
}

export function chessMoves(game, from) {
    if (game.result || !Number.isInteger(from) || game.board[from]?.side !== game.turn) return [];
    return game.engine.moves({ square: chessSquare(from), verbose: true }).map(move => ({
        from, to: indexOfSquare(move.to), promotion: move.promotion,
        after: move.after
    }));
}

export function playChess(game, data) {
    const choice = chessMoves(game, data.from).find(move => move.to === data.to && move.promotion === data.promotion);
    if (!choice) return false;
    const move = game.engine.move({ from: chessSquare(data.from), to: chessSquare(data.to), promotion: choice.promotion });
    const side = game.turn;
    if (move.captured) game.captured.push({ kind: move.captured, side: 1 - side });
    game.history.push({ from: data.from, to: data.to, side, label: move.san });
    game.turn = 1 - side;
    const key = positionKey(move.after);
    game.positions.set(key, (game.positions.get(key) ?? 0) + 1);
    syncBoard(game);
    evaluate(game);
    return true;
}

function claimReason(game, fen, intended) {
    if ((game.positions.get(positionKey(fen)) ?? 0) + Number(intended) >= 3) return 'Thế cờ lặp lại ba lần';
    if (Number(fen.split(' ')[4]) >= 100) return 'Luật 50 nước';
    return null;
}

export function chessClaim(game, data) {
    if (game.result) return null;
    if (!data) return claimReason(game, game.engine.fen(), false);
    const choice = chessMoves(game, data.from).find(move => move.to === data.to && move.promotion === data.promotion);
    return choice ? claimReason(game, choice.after, true) : null;
}

export function claimChessDraw(game, data) {
    const reason = chessClaim(game, data.from === undefined ? undefined : data);
    if (!reason) return false;
    game.result = { winner: null, reason };
    return true;
}

const engineSquares = Array.from({ length: 64 }, (_, index) => index + 8 * Math.floor(index / 8));
const boardIndex = square => (square & 7) + (square >> 4) * 8;

export function chessComputerPosition(game) {
    return { fen: game.engine.fen({ forceEnpassantSquare: true }), repetitions: game.engine._positionCount };
}

export function createChessSearch({ fen, repetitions }) {
    const engine = new Chess(fen);
    engine._positionCount = new Map(repetitions);
    const side = () => engine.turn() === 'w' ? 0 : 1;
    const checked = () => engine.inCheck();
    return {
        side,
        checked,
        // chess.js is pinned to 1.4.0. Its compact moves avoid building SAN and FEN
        // strings at each node while keeping legal generation in the same engine.
        pieces: () => engineSquares.map(square => engine._board[square]),
        moves: () => engine._moves(),
        push(move) {
            engine._makeMove(move);
            engine._incPositionCount();
        },
        pop() {
            const hash = engine._hash;
            engine._undoMove();
            engine._decPositionCount(hash);
        },
        result(_last, moves) {
            if (!moves.length) return { winner: checked() ? 1 - side() : null };
            return engine.isInsufficientMaterial() || engine._halfMoves >= 150 || engine._getPositionCount(engine._hash) >= 5
                ? { winner: null } : null;
        },
        choice(move) {
            const choice = { from: boardIndex(move.from), to: boardIndex(move.to) };
            if (move.promotion) choice.promotion = move.promotion;
            return choice;
        }
    };
}
