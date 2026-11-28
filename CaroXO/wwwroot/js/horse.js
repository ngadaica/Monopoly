export const teamNames = ['Đỏ', 'Lam', 'Vàng', 'Lục'];
const quarter = [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8]];
const rotate = ([row, col], turns) => {
    for (let i = 0; i < turns; i++) [row, col] = [col, 14 - row];
    return [row, col];
};

export const horseTrack = teamNames.flatMap((_, team) => quarter.map(point => rotate(point, team)));
export const homeTracks = teamNames.map((_, team) => Array.from({ length: 6 }, (_, i) => rotate([7, i + 1], team)));
export const bases = [[0, 0], [0, 9], [9, 9], [9, 0]];
export const safeHorse = index => index % quarter.length === 0 || index % quarter.length === 8;
export const horseIndex = (team, step) => (team * quarter.length + step) % horseTrack.length;
export const horseFinish = 56;

export function newHorse(count) {
    const teams = count === 2 ? [0, 2] : Array.from({ length: count }, (_, i) => i);
    return { teams, horses: teams.map(() => [-1, -1, -1, -1]), turn: 0, die: 0, phase: 'roll', winner: null, message: '' };
}

function occupants(game, team, step) {
    const target = horseIndex(team, step);
    return game.horses.flatMap((pieces, player) => pieces.flatMap((position, piece) =>
        position >= 0 && position <= 50 && horseIndex(game.teams[player], position) === target ? [{ player, piece }] : []));
}

function destination(game, piece) {
    const start = game.horses[game.turn][piece];
    if (start === -1) return game.die === 1 || game.die === 6 ? 0 : null;
    const end = start + game.die;
    return end <= horseFinish ? end : null;
}

function inspectMove(game, piece) {
    const end = destination(game, piece);
    if (end === null || end === undefined) return null;
    const team = game.teams[game.turn];
    const start = game.horses[game.turn][piece];
    if (start === -1) {
        const ownHorseAtStart = occupants(game, team, 0).some(occupant => occupant.player === game.turn);
        return ownHorseAtStart ? null : { end, capture: null };
    }
    for (let step = start + 1; step <= end; step++) {
        if (step >= 51) {
            if (step !== horseFinish && game.horses[game.turn].includes(step)) return null;
            continue;
        }
        const [occupant] = occupants(game, team, step);
        if (!occupant) continue;
        if (step !== end || occupant.player === game.turn || safeHorse(horseIndex(team, step))) return null;
        return { end, capture: occupant };
    }
    return { end, capture: null };
}

export function legalHorses(game) {
    if (game.phase !== 'choose') return [];
    return game.horses[game.turn].map((_, piece) => piece).filter(piece => inspectMove(game, piece));
}

export function rollHorse(game, die) {
    if (game.phase !== 'roll' || !Number.isInteger(die) || die < 1 || die > 6) return false;
    game.die = die;
    game.phase = 'choose';
    if (legalHorses(game).length) {
        game.message = 'Chọn một quân đang sáng viền để di chuyển.';
    } else {
        finishHorseTurn(game, 'Không có nước đi.');
    }
    return true;
}

export function moveHorse(game, piece) {
    if (!legalHorses(game).includes(piece)) return false;
    const { end, capture } = inspectMove(game, piece);
    const player = game.turn;
    game.horses[player][piece] = end;
    if (capture) game.horses[capture.player][capture.piece] = -1;
    if (game.horses[player].every(step => step === horseFinish)) {
        game.winner = player;
        game.phase = 'over';
        game.message = 'Cả bốn quân đã về chuồng.';
        return true;
    }
    const outcome = capture ? 'Đã đá một quân đối thủ.' :
        end === horseFinish ? 'Thêm một quân về chuồng.' : end === 0 ? 'Đã xuất chuồng.' : 'Đã di chuyển.';
    finishHorseTurn(game, outcome);
    return true;
}

function finishHorseTurn(game, outcome) {
    game.phase = 'roll';
    if (game.die === 6) {
        game.message = outcome + ' Đội ' + teamNames[game.teams[game.turn]] + ' ra 6 và được tung lại.';
        return;
    }
    game.turn = (game.turn + 1) % game.teams.length;
    game.message = outcome + ' Đến lượt đội ' + teamNames[game.teams[game.turn]] + '.';
}