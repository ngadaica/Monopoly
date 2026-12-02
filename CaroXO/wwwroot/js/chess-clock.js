const turnLength = 65_000;

export function startChessTurn(game, timestamp) {
    game.turnEndsAt = timestamp + turnLength;
    game.pauseOffer = null;
}

export const chessIsPaused = game => game?.pauseRemaining != null;

export function chessSecondsLeft(game, timestamp) {
    if (chessIsPaused(game)) return Math.ceil(game.pauseRemaining / 1000);
    if (game?.turnEndsAt == null || timestamp == null) return null;
    return Math.max(0, Math.ceil((game.turnEndsAt - timestamp) / 1000));
}

export function expireChessTurn(game, timestamp) {
    if (game.result || chessSecondsLeft(game, timestamp) !== 0) return false;
    game.drawOffer = null;
    game.pauseOffer = null;
    game.timedOut = true;
    game.result = { winner: 1 - game.turn, reason: (game.turn === 0 ? 'Trắng' : 'Đen') + ' hết 65 giây trong lượt.' };
    return true;
}

export function isChessPauseAction(type) {
    return type === 'chess-pause' || type === 'chess-pause-answer' || type === 'chess-resume';
}

export function applyChessPause(game, type, value, seat, timestamp, online) {
    if (game.result || game.turnEndsAt == null || timestamp == null || expireChessTurn(game, timestamp)) return false;
    if (type === 'chess-resume') {
        if (!chessIsPaused(game)) return false;
        game.turnEndsAt = timestamp + game.pauseRemaining;
        game.pauseRemaining = null;
        return true;
    }
    if (chessIsPaused(game)) return false;
    if (type === 'chess-pause') {
        if (game.pauseOffer != null) return false;
        if (online) { game.pauseOffer = seat; return true; }
    } else if (type === 'chess-pause-answer') {
        if (!online || game.pauseOffer == null || ![0, 1].includes(value) ||
            (value === 1 && game.pauseOffer === seat)) return false;
        game.pauseOffer = null;
        if (value === 0) return true;
    } else return false;
    game.pauseRemaining = game.turnEndsAt - timestamp;
    return true;
}
