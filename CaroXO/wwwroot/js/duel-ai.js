import { createChessSearch } from './chess-game.js?v=2';
import { createXiangqiSearch } from './xiangqi-game.js?v=4';

const levels = {
    easy: { depth: 1, quiet: 0, ms: 150, nodes: 600 },
    medium: { depth: 3, quiet: 1, ms: 320, nodes: 7500 },
    hard: { depth: 5, quiet: 3, ms: 1050, nodes: 40000 }
};
const advancedXiangqiProfiles = {
    expert: { depth: 7, quiet: 3, ms: 2250, nodes: 120000 },
    master: { depth: 9, quiet: 3, ms: 4800, nodes: 500000 }
};
const chessValues = { p: 100, n: 320, b: 337, r: 510, q: 952, k: 0 };
const xiangqiValues = { p: 115, a: 205, e: 211, h: 420, c: 450, r: 910, k: 0 };
const mate = 100000;

function chessPosition(kind, file, rank, endgame) {
    const center = 7 - Math.abs(3.5 - file) - Math.abs(3.5 - rank);
    switch (kind) {
        case 'p': return rank * 8 + center * 5 + (rank === 5 ? 15 : rank === 6 ? 34 : 0);
        case 'n': return center * 13 + (rank > 0 ? 9 : -12);
        case 'b': return center * 7 + (rank > 0 ? 13 : -7);
        case 'r': return center * 2 + (rank === 6 ? 30 : 0);
        case 'q': return center * 4 + (!endgame && rank > 2 ? -12 : 0);
        case 'k': return endgame ? center * 9 : rank === 0 && (file === 6 || file === 2) ? 37 : -rank * 10;
        default: return 0;
    }
}

function xiangqiPosition(kind, file, rank) {
    const center = 4 - Math.abs(4 - file);
    switch (kind) {
        case 'p': return rank * 7 + (rank >= 5 ? 43 + center * 9 : 0) - (rank === 9 ? 18 : 0);
        case 'h': return center * 11 + (4.5 - Math.abs(4.5 - rank)) * 8 + (rank === 0 ? -20 : 0);
        case 'c': return center * 5 + (rank > 0 && rank < 7 ? 17 : 0);
        case 'r': return center * 3 + (rank > 0 ? 19 : -15) + rank * 2;
        case 'a': return rank === 1 ? 10 : 0;
        case 'k': return rank === 0 ? 8 : -rank * 14;
        default: return 0;
    }
}

function evaluate(position, chess, values) {
    const board = position.pieces();
    const columns = chess ? 8 : 9;
    const rows = chess ? 8 : 10;
    let score = 0;
    let material = 0;
    const kings = [];
    for (let index = 0; index < board.length; index++) {
        const piece = board[index];
        if (!piece) continue;
        const side = chess ? Number(piece.color === 'b') : piece.side;
        const kind = chess ? piece.type : piece.kind;
        const direction = side === 0 ? 1 : -1;
        const row = Math.floor(index / columns);
        const rank = side === 0 ? rows - 1 - row : row;
        const file = index % columns;
        if (chess && kind === 'k') {
            kings.push({ file, rank, direction });
            continue;
        }
        material += values[kind];
        score += direction * (values[kind] + (chess
            ? chessPosition(kind, file, rank, false)
            : xiangqiPosition(kind, file, rank)));
    }
    for (const { file, rank, direction } of kings) score += direction * chessPosition('k', file, rank, material < 2600);
    return score * (position.side() === 0 ? 1 : -1);
}

export function chooseComputerMove({ variant, state, level }, random = Math.random) {
    const chess = variant === 'co-vua';
    const position = chess ? createChessSearch(state) : createXiangqiSearch(state);
    const advanced = !chess && Object.hasOwn(advancedXiangqiProfiles, level);
    const profile = advanced ? advancedXiangqiProfiles[level] : Object.hasOwn(levels, level) ? levels[level] : levels.medium;
    const values = chess ? chessValues : xiangqiValues;
    const roots = position.moves();
    if (position.result(null, roots)) return null;
    const deadline = performance.now() + profile.ms;
    const timeout = Symbol('search budget');
    let nodes = 0;
    const cutoffMoves = advanced ? [] : null;

    function checkBudget() {
        if (nodes >= profile.nodes || performance.now() >= deadline) throw timeout;
    }

    const priority = (move, cutoff) => (move.captured ? 200 + 10 * values[move.captured] - values[move.piece ?? move.kind]
        : cutoff && move.from === cutoff.from && move.to === cutoff.to ? 150 : 0) +
        (move.promotion ? 9000 + values[move.promotion] : 0);
    const ordered = (moves, cutoff) => moves.sort((a, b) => priority(b, cutoff) - priority(a, cutoff));

    function follow(move, depth, alpha, beta, ply, quiet) {
        const previous = position.push(move);
        try { return -search(depth, -beta, -alpha, ply, quiet, previous); }
        finally { position.pop(previous); }
    }

    function search(depth, alpha, beta, ply, quiet, last) {
        if ((++nodes & 31) === 0) checkBudget();
        const capturesOnly = advanced && depth === 0 && !position.checked();
        const legal = capturesOnly ? null : position.moves();
        const result = position.result(last, legal);
        if (result) return result.winner == null ? 0 :
            (result.winner === position.side() ? 1 : -1) * (mate - ply);

        let moves = legal;
        let best = -Infinity;
        if (depth === 0) {
            const checked = position.checked();
            if (quiet === 0) return evaluate(position, chess, values) - (checked ? 26 : 0);
            if (!checked) {
                best = evaluate(position, chess, values);
                if (best >= beta) return best;
                alpha = Math.max(alpha, best);
                moves = capturesOnly ? position.moves(true) : legal.filter(move => move.captured || move.promotion);
            }
            quiet--;
        }
        for (const move of ordered(moves, cutoffMoves?.[ply])) {
            const score = follow(move, Math.max(0, depth - 1), alpha, beta, ply + 1, quiet);
            best = Math.max(best, score);
            alpha = Math.max(alpha, best);
            if (alpha >= beta) {
                if (cutoffMoves && depth > 0 && !move.captured) cutoffMoves[ply] = move;
                break;
            }
        }
        return best;
    }

    let ranked = ordered(roots).map(move => ({ move, score: 0 }));
    for (let depth = 1; depth <= profile.depth; depth++) {
        const scores = [];
        let alpha = -Infinity;
        try {
            for (const { move } of ranked) {
                checkBudget();
                const score = follow(move, depth - 1, alpha, Infinity, 1, profile.quiet);
                scores.push({ move, score });
                alpha = Math.max(alpha, score);
            }
        } catch (error) {
            if (error !== timeout) throw error;
            break;
        }
        scores.sort((a, b) => b.score - a.score);
        ranked = scores;
        if (ranked[0].score >= mate - depth) break;
    }

    const best = ranked[0];
    if (profile !== levels.easy || best.score >= mate / 2) return position.choice(best.move);
    const playable = ranked.slice(0, 5).filter(entry => best.score - entry.score < 105);
    return position.choice(playable[Math.floor(random() * playable.length)].move);
}
