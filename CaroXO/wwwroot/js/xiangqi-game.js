const files = 9;
const size = 90;
const column = index => index % files;
const row = index => Math.floor(index / files);
const palace = (side, x, y) => x >= 3 && x <= 5 && (side === 0 ? y >= 7 : y <= 2);
const crossed = (side, y) => side === 0 ? y <= 4 : y >= 5;
const initial = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR';
const material = { r: 5, c: 3, h: 3, a: 2, e: 2, p: 1 };
const destinations = Array.from({ length: size }, (_, from) => {
    const lists = { k: [], a: [], e: [], h: [], r: [], p: [] };
    for (let to = 0; to < size; to++) {
        if (from === to) continue;
        const x = Math.abs(column(from) - column(to)), y = Math.abs(row(from) - row(to));
        if (x === 0 || y === 0) lists.r.push(to);
        if (x + y === 1) { lists.k.push(to); lists.p.push(to); }
        if (x === 1 && y === 1) lists.a.push(to);
        if (x === 2 && y === 2) lists.e.push(to);
        if (x * y === 2) lists.h.push(to);
    }
    lists.c = lists.r;
    return lists;
});

function screens(board, from, to) {
    const step = row(from) === row(to) ? Math.sign(to - from) : Math.sign(to - from) * files;
    let count = 0;
    for (let at = from + step; at !== to; at += step) if (board[at]) count++;
    return count;
}

function reaches(board, from, to) {
    const piece = board[from];
    const target = board[to];
    if (!piece || from === to || target?.side === piece.side) return false;
    const x = column(to), y = row(to);
    const dx = x - column(from), dy = y - row(from);
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const straight = dx === 0 || dy === 0;
    switch (piece.kind) {
        case 'k':
            if (target?.kind === 'k' && !dx) return screens(board, from, to) === 0;
            return ax + ay === 1 && palace(piece.side, x, y);
        case 'a': return ax === 1 && ay === 1 && palace(piece.side, x, y);
        case 'e': return ax === 2 && ay === 2 && !crossed(piece.side, y) && !board[(from + to) / 2];
        case 'h':
            if (ax === 2 && ay === 1) return !board[from + Math.sign(dx)];
            return ax === 1 && ay === 2 && !board[from + Math.sign(dy) * files];
        case 'r': return straight && screens(board, from, to) === 0;
        case 'c': return straight && screens(board, from, to) === (target ? 1 : 0);
        case 'p': return dx === 0 && dy === (piece.side === 0 ? -1 : 1) ||
            dy === 0 && ax === 1 && crossed(piece.side, row(from));
        default: return false;
    }
}

export function xiangqiKing(board, side) {
    return board.findIndex(piece => piece?.kind === 'k' && piece.side === side);
}

function attacked(board, to, side) {
    return board.some((piece, from) => piece && piece.side !== side && reaches(board, from, to));
}

function safeMove(board, from, to, king) {
    if (!reaches(board, from, to)) return false;
    const piece = board[from], target = board[to];
    board[to] = piece;
    board[from] = null;
    const safe = !attacked(board, piece.kind === 'k' ? to : king ?? xiangqiKing(board, piece.side), piece.side);
    board[from] = piece;
    board[to] = target;
    return safe;
}

function legal(board, from, to, king) {
    return board[to]?.kind !== 'k' && safeMove(board, from, to, king);
}

function position(game) {
    return game.turn + ':' + game.board.map(piece => piece
        ? piece.side === 0 ? piece.kind.toUpperCase() : piece.kind : '.').join('');
}

export function newXiangqi(layout = initial, side = 0) {
    const board = [];
    for (const letter of layout.replaceAll('/', '')) {
        if (/^[1-9]$/.test(letter)) board.push(...Array(Number(letter)).fill(null));
        else board.push({ kind: letter.toLowerCase(), side: letter === letter.toUpperCase() ? 0 : 1, id: board.length });
    }
    const game = {
        variant: 'co-tuong', board, turn: side, checked: -1, result: null,
        history: [], captured: [], quiet: 0, positions: new Map()
    };
    game.positions.set(position(game), [0]);
    updateCheck(game);
    return game;
}

function updateCheck(game) {
    const king = xiangqiKing(game.board, game.turn);
    game.checked = attacked(game.board, king, game.turn) ? king : -1;
}

export function xiangqiMoves(game, from) {
    if (game.result || !Number.isInteger(from) || game.board[from]?.side !== game.turn) return [];
    const moves = [];
    for (const to of destinations[from][game.board[from].kind]) {
        if (legal(game.board, from, to)) moves.push({ from, to });
    }
    return moves;
}

function hasMove(game) {
    const { board, turn } = game;
    const king = xiangqiKing(board, turn);
    return board.some((piece, from) => piece?.side === turn &&
        destinations[from][piece.kind].some(to => legal(board, from, to, king)));
}

function canRecapture(board, from, to, defender) {
    const piece = board[from], target = board[to];
    board[to] = piece;
    board[from] = null;
    const protectedTarget = board.some((other, index) => other?.side === defender && safeMove(board, index, to));
    board[from] = piece;
    board[to] = target;
    return protectedTarget;
}

function chaseTargets(board, side) {
    const targets = new Set();
    board.forEach((target, to) => {
        if (!target || target.side === side || target.kind === 'k' || target.kind === 'p' && !crossed(target.side, row(to))) return;
        const chasing = board.some((piece, from) => piece?.side === side && !['k', 'p'].includes(piece.kind) &&
            safeMove(board, from, to) && !safeMove(board, to, from) &&
            (material[target.kind] > material[piece.kind] || !canRecapture(board, from, to, target.side)));
        if (chasing) targets.add(target.id);
    });
    return targets;
}

function cycleLiability(game, start) {
    const cycle = game.history.slice(start);
    let board = game.board.slice();
    // No captures can occur between identical positions. Replay the first reply at the end
    // of the loop so the last move is judged by the same rule as the others.
    const first = cycle[0];
    let afterReply = board.slice();
    afterReply[first.to] = board[first.from];
    afterReply[first.from] = null;
    const checks = [true, true];
    const chased = [null, null];
    for (let i = cycle.length - 1; i >= 0; i--) {
        const { from, to, side, gaveCheck } = cycle[i];
        checks[side] &&= gaveCheck;
        if (chased[side]?.size !== 0) {
            if (gaveCheck || cycle[(i + 1) % cycle.length].gaveCheck) chased[side] = new Set();
            else {
                const remaining = chaseTargets(afterReply, side);
                const evaded = [...chaseTargets(board, side)].filter(id => !remaining.has(id) &&
                    (!chased[side] || chased[side].has(id)));
                chased[side] = new Set(evaded);
            }
        }
        afterReply = board;
        board = board.slice();
        board[from] = board[to];
        board[to] = null;
    }
    return checks.map((check, side) => check ? 2 : chased[side]?.size === 1 ? 1 : 0);
}

export const xiangqiSquare = index => (files - column(index)) + '/' + (10 - row(index));

function pushMove(game, { from, to }) {
    const side = game.turn, target = game.board[to];
    const previous = { from, to, target, quiet: game.quiet, checked: game.checked };
    game.board[to] = game.board[from];
    game.board[from] = null;
    game.turn = 1 - side;
    game.quiet = target ? 0 : game.quiet + 1;
    updateCheck(game);
    const gaveCheck = game.checked >= 0;
    game.history.push({ from, to, side, gaveCheck });
    const key = position(game);
    const occurrences = game.positions.get(key) ?? [];
    occurrences.push(game.history.length);
    game.positions.set(key, occurrences);
    return { ...previous, key, occurrences };
}

function repeatedResult(game, occurrences) {
    if (occurrences.length >= 3) {
        const [red, black] = cycleLiability(game, occurrences.at(-3));
        return red === black ? { winner: null, reason: 'Thế cờ lặp lại ba lần' } :
            { winner: red > black ? 1 : 0, reason: Math.max(red, black) === 2 ? 'Đối thủ chiếu dai' : 'Đối thủ đuổi quân dai' };
    }
    return game.quiet >= 100 ? { winner: null, reason: '50 nước mỗi bên không bắt quân' } : null;
}

export function playXiangqi(game, { from, to }) {
    if (game.result || !Number.isInteger(from) || !Number.isInteger(to) || to < 0 || to >= size ||
        game.board[from]?.side !== game.turn || !legal(game.board, from, to)) return false;
    const { target, occurrences } = pushMove(game, { from, to });
    const move = game.history.at(-1);
    move.kind = game.board[to].kind;
    move.captured = target;
    move.label = xiangqiSquare(from) + ' → ' + xiangqiSquare(to) + (move.gaveCheck ? ' +' : '');
    if (target) game.captured.push(target);
    game.result = hasMove(game) ? repeatedResult(game, occurrences) :
        { winner: move.side, reason: move.gaveCheck ? 'Chiếu bí' : 'Đối thủ hết nước đi' };
    return true;
}

export function createXiangqiSearch(game) {
    return {
        side: () => game.turn,
        checked: () => game.checked >= 0,
        pieces: () => game.board,
        moves(capturesOnly = false) {
            if (game.result) return [];
            const { board, turn } = game;
            const king = xiangqiKing(board, turn);
            const moves = [];
            for (let from = 0; from < board.length; from++) {
                const piece = board[from];
                if (piece?.side !== turn) continue;
                for (const to of destinations[from][piece.kind]) {
                    const target = board[to];
                    if ((!capturesOnly || target) && legal(board, from, to, king)) {
                        moves.push({ from, to, kind: piece.kind, captured: target?.kind });
                    }
                }
            }
            return moves;
        },
        push: move => pushMove(game, move),
        pop({ from, to, target, quiet, checked, key, occurrences }) {
            game.board[from] = game.board[to];
            game.board[to] = target;
            game.turn = 1 - game.turn;
            game.quiet = quiet;
            game.checked = checked;
            game.history.pop();
            occurrences.pop();
            if (!occurrences.length) game.positions.delete(key);
        },
        result: (last, moves) => !(moves ? moves.length : hasMove(game)) ? { winner: 1 - game.turn } :
            last ? repeatedResult(game, last.occurrences) : game.result,
        choice: ({ from, to }) => ({ from, to })
    };
}
