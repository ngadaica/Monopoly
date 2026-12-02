import { groupOf, isLegalTarget, onEight, placeCue, placement, pockets, radius, remaining, shoot, stepPool, table } from './pool-game.js';

const diameter = radius * 2;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const speedForDistance = length => Math.sqrt(188 * length) + .29 * length;
const powerFor = speed => Math.max(5, Math.min(100, Math.round((speed - 125) / 14.75)));

function clearPath(from, to, balls, target) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return true;
    return balls.every(ball => {
        if (ball === target) return true;
        const projection = ((ball.x - from.x) * dx + (ball.y - from.y) * dy) / lengthSquared;
        const along = Math.max(0, Math.min(1, projection));
        return Math.hypot(ball.x - from.x - along * dx, ball.y - from.y - along * dy) >= diameter;
    });
}

function potCandidates(game, balls, targets, cue, inHand) {
    const candidates = [];
    const callPocket = onEight(game);
    for (const target of targets) {
        for (const [pocket, hole] of pockets.entries()) {
            const objectTravel = distance(target, hole);
            if (objectTravel <= diameter || !clearPath(target, hole, balls, target)) continue;
            const dx = (hole.x - target.x) / objectTravel;
            const dy = (hole.y - target.y) / objectTravel;
            const contact = { x: target.x - dx * diameter, y: target.y - dy * diameter };
            if (contact.x < table.left + radius || contact.x > table.right - radius ||
                contact.y < table.top + radius || contact.y > table.bottom - radius) continue;
            const start = inHand ? placement(game, contact.x - dx * 105, contact.y - dy * 105) : cue;
            if (inHand && !start.valid) continue;
            const travel = distance(start, contact);
            if (travel < 1 || !clearPath(start, contact, balls, target)) continue;
            const alignment = ((contact.x - start.x) * dx + (contact.y - start.y) * dy) / travel;
            if (alignment < .25) continue;
            const impactSpeed = (speedForDistance(objectTravel + 12) + 16) / (.98 * alignment);
            const speed = Math.sqrt(impactSpeed ** 2 + 188 * travel) + .38 * travel;
            if (speed > 1550) continue;
            candidates.push({ angle: direction(start, contact), power: powerFor(speed), pocket: callPocket ? pocket : null,
                position: inHand ? start : null, rank: objectTravel + .65 * travel + (1 - alignment) * 500 });
        }
    }
    return candidates.sort((a, b) => a.rank - b.rank);
}

function bankPoints(from, target) {
    const points = [];
    for (const [axis, cross, edges] of [
        ['x', 'y', [table.left + radius, table.right - radius]],
        ['y', 'x', [table.top + radius, table.bottom - radius]]
    ]) {
        for (const edge of edges) {
            // Cushions retain 82% of the speed perpendicular to the rail.
            const ratio = (edge - from[axis]) / (edge - from[axis] + .82 * (edge - target[axis]));
            const crossing = from[cross] + ratio * (target[cross] - from[cross]);
            const onRail = axis === 'x' ? crossing > 141 && crossing < 509
                : (crossing > 141 && crossing < 510) || (crossing > 590 && crossing < 959);
            if (ratio > 0 && ratio < 1 && onRail) points.push({ [axis]: edge, [cross]: crossing });
        }
    }
    return points;
}

function contactCandidates(game, balls, targets, cue, allowBanks) {
    const candidates = [];
    for (const target of targets) {
        const pocket = onEight(game) ? pockets.reduce((best, hole, index) =>
            distance(target, hole) < distance(target, pockets[best]) ? index : best, 0) : null;
        const direct = clearPath(cue, target, balls, target);
        candidates.push({ angle: direction(cue, target), power: powerFor(speedForDistance(distance(cue, target)) + 330),
            pocket, position: null, rank: distance(cue, target) + (direct ? 0 : 1500) });
        if (!allowBanks || direct) continue;
        for (const bank of bankPoints(cue, target)) {
            if (!clearPath(cue, bank, balls, null) || !clearPath(bank, target, balls, target)) continue;
            const travel = distance(cue, bank) + distance(bank, target);
            candidates.push({ angle: direction(cue, bank), power: powerFor(speedForDistance(travel) + 370),
                pocket, position: null, rank: travel + 350 });
        }
    }
    return candidates.sort((a, b) => a.rank - b.rank);
}

function openPosition(game) {
    for (const y of [325, 210, 440, 155, 495]) {
        for (const x of [310, 220, 410, 500, 600, 700, 810, 900, 150, 950]) {
            const point = placement(game, x, y);
            if (point.valid) return point;
        }
    }
    return null;
}

function scoreShot(game, candidate, hard) {
    const trial = { ...game, groups: [...game.groups], balls: game.balls.map(ball => ({ ...ball })) };
    if (trial.phase === 'place' && !placeCue(trial, candidate.position)) return -Infinity;
    if (!shoot(trial, candidate.angle, candidate.power, candidate.pocket)) return -Infinity;
    for (let tick = 0; tick < 2400 && trial.phase === 'rolling'; tick++) stepPool(trial);
    if (trial.phase === 'rolling') return -Infinity;
    if (trial.phase === 'over') return trial.winner === game.turn ? 1000 : -1000;
    if (trial.phase === 'place') return -100;
    const keptTurn = trial.turn === game.turn;
    const group = trial.groups[game.turn];
    const potted = game.balls.filter((ball, index) => ball.number && ball.pocket === null && trial.balls[index].pocket !== null &&
        (!group || groupOf(ball.number) === group)).length;
    let score = keptTurn ? 75 + 12 * potted : -4 * potted;
    if (hard) {
        const balls = trial.balls.filter(ball => ball.number && ball.pocket === null);
        const targets = balls.filter(ball => isLegalTarget(trial, ball.number));
        const next = potCandidates(trial, balls, targets, trial.balls[0], false)[0];
        if (next) score += (keptTurn ? 1 : -1) * Math.max(0, 20 - next.rank / 60);
    }
    return score;
}

export function planPoolShot(game, difficulty, random = Math.random) {
    if (game.phase !== 'aim' && game.phase !== 'place') return null;
    const balls = game.balls.filter(ball => ball.number && ball.pocket === null);
    const targets = balls.filter(ball => isLegalTarget(game, ball.number));
    if (!targets.length) return null;
    const inHand = game.phase === 'place';
    const fallbackPosition = inHand ? openPosition(game) : null;
    if (inHand && !fallbackPosition) return null;
    const cue = fallbackPosition ?? game.balls[0];
    const easy = difficulty === 'easy';
    const hard = difficulty === 'hard';

    if (game.breaking) {
        const apex = targets.reduce((front, ball) => ball.x < front.x ? ball : front);
        return { angle: direction(cue, apex) + (easy ? (random() - .5) * .055 : 0),
            power: easy ? 94 : 100, pocket: null, position: fallbackPosition };
    }

    const pots = potCandidates(game, balls, targets, cue, inHand && !easy);
    const contacts = contactCandidates(game, balls, targets, cue, hard);
    const fallback = { ...contacts[0], position: fallbackPosition };
    if (easy) {
        const options = pots.slice(0, 3);
        const choice = options[Math.floor(random() * options.length)] ?? fallback;
        return { ...choice, position: fallbackPosition, angle: choice.angle + (random() - .5) * .045,
            power: Math.max(5, Math.min(100, choice.power + Math.round((random() - .5) * 14))) };
    }

    let best = fallback;
    let bestScore = -Infinity;
    const potAttempts = pots.slice(0, hard ? 22 : 7);
    const contactAttempts = contacts.slice(0, hard ? 12 : 4).map(candidate => ({ ...candidate, position: fallbackPosition }));
    for (const [offset, extraPower, candidates] of [
        [0, 0, potAttempts], [0, 8, potAttempts.slice(0, hard ? 12 : 3)],
        [0, 0, contactAttempts], [0, 17, contactAttempts.slice(0, hard ? 8 : 2)],
        ...(hard ? [[.003, 4, potAttempts.slice(0, 8)], [-.003, 4, potAttempts.slice(0, 8)],
            [.017, 5, contactAttempts.slice(0, 8)], [-.017, 5, contactAttempts.slice(0, 8)]] : [])
    ]) {
        for (const candidate of candidates) {
            const attempt = { ...candidate, angle: candidate.angle + offset, power: Math.min(100, candidate.power + extraPower) };
            const score = scoreShot(game, attempt, hard);
            if (score > bestScore) {
                best = attempt;
                bestScore = score;
            }
            if (score === 1000 || (!hard && score >= 75)) return attempt;
        }
    }
    return best;
}
