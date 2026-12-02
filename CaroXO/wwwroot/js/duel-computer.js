import { chessComputerPosition, chessMoves } from './chess-game.js?v=2';
import { xiangqiMoves } from './xiangqi-game.js?v=4';

export const computerSeat = 1;
export const computerLevels = ['easy', 'medium', 'hard'];
export const advancedXiangqiLevels = ['expert', 'master'];

export function firstComputerMove(game) {
    const movesFrom = game.variant === 'co-vua' ? chessMoves : xiangqiMoves;
    for (let from = 0; from < game.board.length; from++) {
        if (game.board[from]?.side !== game.turn) continue;
        const moves = movesFrom(game, from);
        const move = moves.find(candidate => candidate.promotion === 'q') ?? moves[0];
        if (move) return { from: move.from, to: move.to, promotion: move.promotion };
    }
    return null;
}

export function setupDuelComputer(onMove) {
    let pending;

    function stop() {
        if (!pending) return;
        const job = pending;
        pending = null;
        clearTimeout(job.delay);
        clearTimeout(job.watchdog);
        job.worker?.terminate();
    }

    function finish(job, move) {
        if (pending !== job) return;
        stop();
        onMove(job.game, move);
    }

    function start(job) {
        if (pending !== job) return;
        try {
            const { game, level } = job;
            const state = game.variant === 'co-vua' ? chessComputerPosition(game) : game;
            const worker = new Worker(new URL('./duel-ai-worker.js?v=2', import.meta.url), { type: 'module' });
            job.worker = worker;
            worker.onmessage = event => finish(job, event.data);
            worker.onerror = event => { event.preventDefault(); finish(job, null); };
            worker.onmessageerror = () => finish(job, null);
            const advanced = game.variant === 'co-tuong' && advancedXiangqiLevels.includes(level);
            job.watchdog = setTimeout(() => finish(job, null), advanced ? 6500 : 5000);
            worker.postMessage({ variant: game.variant, state, level });
        } catch {
            finish(job, null);
        }
    }

    return {
        update(game, level) {
            if (!game || game.result || game.turn !== computerSeat) { stop(); return; }
            const ply = game.history.length;
            if (pending?.game === game && pending.ply === ply && pending.level === level) return;
            stop();
            const job = { game, level, ply };
            pending = job;
            job.delay = setTimeout(() => start(job), game.variant === 'co-tuong' ? 850 : 310);
        },
        stop
    };
}
