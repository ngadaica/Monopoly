export const caroSize = 15;
export const caroDirections = [[0, 1], [1, 0], [1, 1], [1, -1]];
export const onCaroBoard = (row, col) => row >= 0 && row < caroSize && col >= 0 && col < caroSize;

export function newCaro() {
    return { cells: Array(caroSize ** 2).fill(''), player: 'X', history: [], line: [], result: '' };
}

export function winningLine(cells, cell, mark) {
    const row = Math.floor(cell / caroSize);
    const col = cell % caroSize;
    for (const [dr, dc] of caroDirections) {
        const line = [cell];
        let blockedEnds = 0;
        for (const sign of [-1, 1]) {
            let r = row + dr * sign;
            let c = col + dc * sign;
            while (onCaroBoard(r, c) && cells[r * caroSize + c] === mark) {
                line.push(r * caroSize + c);
                r += dr * sign;
                c += dc * sign;
            }
            if (!onCaroBoard(r, c) || cells[r * caroSize + c]) blockedEnds++;
        }
        if (line.length === 5 && blockedEnds < 2) return line;
    }
    return [];
}

export function playCaro(game, cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= game.cells.length || game.result || game.cells[cell]) return false;
    game.cells[cell] = game.player;
    game.history.push(cell);
    game.line = winningLine(game.cells, cell, game.player);
    if (game.line.length) game.result = game.player;
    else if (game.history.length === game.cells.length) game.result = 'draw';
    else game.player = game.player === 'X' ? 'O' : 'X';
    return true;
}

export function undoCaro(game) {
    if (!game.history.length) return false;
    const last = game.history.pop();
    game.player = game.cells[last];
    game.cells[last] = '';
    game.line = [];
    game.result = '';
    return true;
}
