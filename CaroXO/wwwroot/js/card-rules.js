// This file runs in the browser for local games and on the server for private online tables.
globalThis.caroCardRules = (() => {
    'use strict';

    const variants = {
        'tien-len-nam': { family: 'tien-len', max: 4, dealt: 13 },
        'tien-len-bac': { family: 'tien-len', max: 4, dealt: 13, north: true },
        'tan': { family: 'tan', max: 6, dealt: 8 },
        'phom': { family: 'phom', max: 4, dealt: 9 }
    };
    const rank = card => Math.floor(card / 4);
    const suit = card => card % 4;
    const color = card => Math.floor(suit(card) / 2);
    const tienRank = card => (rank(card) + 11) % 13;
    const tanRank = card => rank(card) || 13;
    const tienStrength = card => tienRank(card) * 4 + suit(card);
    const next = (seat, count) => (seat + 1) % count;
    const circle = (first, count) => Array.from({ length: count }, (_, offset) => (first + offset) % count);
    const sum = values => values.reduce((total, value) => total + value, 0);
    const remove = (hand, cards) => hand.filter(card => !cards.includes(card));

    function choose(items, count) {
        if (!count) return [[]];
        return items.flatMap((item, index) => index <= items.length - count
            ? choose(items.slice(index + 1), count - 1).map(rest => [item, ...rest]) : []);
    }

    function consecutive(values) {
        return values.every((value, i) => i === 0 || value === values[i - 1] + 1);
    }

    function classifyTien(cards, north) {
        const ordered = cards.slice().sort((a, b) => tienStrength(a) - tienStrength(b));
        const ranks = ordered.map(tienRank);
        const size = ordered.length;
        if (!size) return null;
        const high = ordered[size - 1];
        const sameRank = ranks.every(value => value === ranks[0]);
        const sameSuit = ordered.every(card => suit(card) === suit(high));
        let kind;
        let pattern = '';
        if (sameRank && size <= 4) {
            if (north && size === 2 && !ordered.every(card => color(card) === color(high))) return null;
            kind = ['single', 'pair', 'triple', 'quad'][size - 1];
            if (north && tienRank(high) !== 12) {
                if (size === 1) pattern = String(suit(high));
                if (size === 2) pattern = String(color(high));
            }
        } else if (size >= 3 && tienRank(high) < 12 && consecutive(ranks) && (!north || sameSuit)) {
            kind = 'run';
            if (north) pattern = String(suit(high));
        } else if (!north && (size === 6 || size === 8) && tienRank(high) < 12 &&
            ranks.every((value, i) => value === ranks[0] + Math.floor(i / 2))) {
            kind = size === 6 ? 'three-pairs' : 'four-pairs';
        }
        return kind ? { kind, size, high, pattern } : null;
    }

    function beatsTien(from, to, north) {
        if (!to) return true;
        const fromTwo = tienRank(from.high) === 12;
        const toTwo = tienRank(to.high) === 12;
        if (from.kind === to.kind && from.size === to.size) {
            const samePattern = !north || fromTwo || from.pattern === to.pattern;
            return samePattern && tienStrength(from.high) > tienStrength(to.high);
        }
        const bomb = { 'three-pairs': 1, quad: 2, 'four-pairs': 3 };
        if (!bomb[from.kind]) return false;
        if (toTwo && to.kind === 'single') return true;
        if (north) return false;
        if (toTwo && to.kind === 'pair') return bomb[from.kind] >= 2;
        return Boolean(bomb[to.kind] && bomb[from.kind] > bomb[to.kind]);
    }

    function tienOptions(game) {
        const hand = game.hands[game.turn];
        const north = variants[game.variant].north;
        const groups = Array.from({ length: 13 }, (_, i) => hand.filter(card => tienRank(card) === i));
        const old = game.top.length ? classifyTien(game.top, north) : null;
        const results = [];
        function add(cards) {
            if (game.opening != null && !cards.includes(game.opening)) return;
            const combo = classifyTien(cards, north);
            if (combo && beatsTien(combo, old, north)) results.push({ action: 'play', cards, combo });
        }
        for (const group of groups) {
            for (let size = 1; size <= group.length; size++) choose(group, size).forEach(add);
        }
        function addRuns(start, groupSize, minLength, maxLength) {
            function extend(index, cards) {
                const length = index - start;
                if (length >= minLength) add(cards);
                if (index >= 12 || length >= maxLength) return;
                for (const part of choose(groups[index], groupSize)) {
                    if (!north || !cards.length || suit(part[0]) === suit(cards[0])) extend(index + 1, [...cards, ...part]);
                }
            }
            extend(start, []);
        }
        for (let start = 0; start <= 9; start++) {
            if (!old || old.kind === 'run') addRuns(start, 1, old?.size ?? 3, old?.size ?? 12);
            if (!north) addRuns(start, 2, 3, 4);
        }
        return results;
    }

    function instantTien(hand) {
        const counts = Array.from({ length: 13 }, (_, i) => hand.filter(card => tienRank(card) === i).length);
        const pairs = counts.filter(n => n >= 2).length;
        const doubleRun = counts.slice(0, 12).map(n => n >= 2 ? '1' : '0').join('');
        const highs = [counts.slice(0, 12).every(Boolean), doubleRun.includes('111111'),
            counts.filter(n => n >= 3).length >= 4, counts.filter(n => n === 4).length >= 2,
            [0, 1, 2, 3].some(value => hand.filter(card => suit(card) === value).length >= 12),
            doubleRun.includes('11111'), counts[12] === 4, pairs >= 6];
        const names = ['Sảnh rồng', 'Sáu đôi thông', 'Bốn bộ ba', 'Hai tứ quý', 'Mười hai lá đồng chất',
            'Năm đôi thông', 'Tứ quý heo', 'Sáu đôi'];
        const index = highs.indexOf(true);
        return index < 0 ? null : { priority: index, reason: names[index] };
    }

    function finish(game, winner, reason, extra = {}) {
        game.result = { winner, reason, ...extra };
        if (winner !== null) game.turn = winner;
        game.phase = 'over';
        game.message = reason;
    }

    function newGame(variant, count, deck, first = null) {
        const rule = variants[variant];
        const stock = deck.slice();
        const hands = Array.from({ length: count }, () => []);
        for (let round = 0; round < rule.dealt; round++) hands.forEach(hand => hand.push(stock.shift()));
        const game = { variant, turn: 0, phase: '', message: '', result: null, sequence: 0, hands, stock };
        if (rule.family === 'tien-len') {
            const lowest = Math.min(...hands.flat().map(tienStrength));
            game.turn = first ?? hands.findIndex(hand => hand.some(card => tienStrength(card) === lowest));
            game.opening = first === null ? hands[game.turn].find(card => tienStrength(card) === lowest) : null;
            game.phase = 'play';
            game.top = [];
            game.leader = game.turn;
            game.passed = [];
            game.stock = [];
            game.message = game.opening == null ? 'Người thắng ván trước mở vòng.' : 'Mở ván bằng bộ có lá nhỏ nhất đã chia.';
            if (!rule.north) {
                const candidates = hands.map((hand, seat) => ({ ...instantTien(hand), seat, high: Math.max(...hand.map(tienStrength)) }))
                    .filter(entry => entry.priority != null).sort((a, b) => a.priority - b.priority || b.high - a.high);
                if (candidates.length) finish(game, candidates[0].seat, 'Tới trắng · ' + candidates[0].reason);
            }
        } else if (rule.family === 'tan') {
            game.trump = stock[stock.length - 1];
            const lowest = hands.flat().filter(card => suit(card) === suit(game.trump)).sort((a, b) => tanRank(a) - tanRank(b))[0];
            game.out = [];
            startBout(game, first ?? Math.max(0, hands.findIndex(hand => hand.includes(lowest))));
            game.message = 'Mở lượt tấn.';
        } else {
            game.turn = first ?? 0;
            hands[game.turn].push(stock.shift());
            game.phase = 'discard';
            game.discards = hands.map(() => []);
            game.eaten = hands.map(() => []);
            game.melds = hands.map(() => []);
            game.discardCount = hands.map(() => 0);
            game.finished = [];
            game.lastDiscard = null;
            game.message = 'Người mở ván cầm 10 lá và đánh trước.';
        }
        return game;
    }

    function playTien(game, action, cards) {
        const seat = game.turn;
        if (action === 'pass') {
            if (!game.top.length) return false;
            game.passed.push(seat);
            game.message = 'Bỏ lượt.';
        } else if (action === 'play') {
            const north = variants[game.variant].north;
            const combo = classifyTien(cards, north);
            if (!combo || !beatsTien(combo, classifyTien(game.top, north), north) ||
                (game.opening != null && !cards.includes(game.opening))) return false;
            game.opening = null;
            game.top = cards.slice().sort((a, b) => tienStrength(a) - tienStrength(b));
            game.leader = seat;
            game.hands[seat] = remove(game.hands[seat], cards);
            game.message = 'Đã đánh ' + cards.length + ' lá.';
            if (!game.hands[seat].length) {
                finish(game, seat, 'Đã đánh hết bài.');
                return true;
            }
        } else return false;
        let turn = next(seat, game.hands.length);
        while (game.passed.includes(turn)) turn = next(turn, game.hands.length);
        game.turn = turn;
        if (turn === game.leader) {
            game.top = [];
            game.passed = [];
            game.message = 'Vòng mới. Người đánh cuối mở bài.';
        }
        return true;
    }

    function startBout(game, attacker) {
        game.attacker = attacker;
        game.defender = circle(next(attacker, game.hands.length), game.hands.length)
            .find(seat => seat !== attacker && !game.out.includes(seat));
        game.turn = attacker;
        game.pairs = [];
        game.limit = Math.min(6, game.hands[game.defender].length);
        game.phase = 'attack';
        game.attackPassed = [];
    }

    function finishBout(game, pickup) {
        const { attacker, defender, hands, stock, pairs, out } = game;
        if (pickup) hands[defender].push(...pairs.flat().filter(card => card !== null));
        const refill = circle(attacker, hands.length).filter(seat => seat !== defender && !out.includes(seat));
        refill.push(defender);
        for (const seat of refill) {
            while (hands[seat].length < 8 && stock.length) hands[seat].push(stock.shift());
        }
        if (!stock.length) {
            for (const seat of refill) if (!hands[seat].length && !out.includes(seat)) out.push(seat);
        }
        const remaining = hands.map((_, seat) => seat).filter(seat => !out.includes(seat));
        game.message = pickup ? 'Người đỡ đã ôm bài trên bàn.' : 'Đỡ thành công, bài trên bàn được bỏ.';
        if (remaining.length <= 1) {
            const loser = remaining[0] ?? null;
            finish(game, loser === null && !out.length ? null : out[0] ?? null,
                loser === null ? 'Không còn ai cầm bài.' : 'Đã xác định người ôm bài cuối.', { loser, order: [...out, ...remaining] });
            return;
        }
        const first = pickup ? next(defender, hands.length) : defender;
        startBout(game, circle(first, hands.length).find(seat => !out.includes(seat)));
    }

    function coversTan(attack, cover, trump) {
        return suit(cover) === suit(attack) && tanRank(cover) > tanRank(attack) ||
            suit(cover) === suit(trump) && suit(attack) !== suit(trump);
    }

    function validAttack(game, cards) {
        if (!cards.length || cards.length > game.limit - game.pairs.length) return false;
        if (!game.pairs.length) return cards.every(card => rank(card) === rank(cards[0]));
        const ranks = game.pairs.flat().filter(card => card !== null).map(rank);
        return cards.every(card => ranks.includes(rank(card)));
    }

    function attackers(game) {
        return circle(game.attacker, game.hands.length)
            .filter(seat => seat !== game.defender && !game.out.includes(seat) && game.hands[seat].length);
    }

    function playTan(game, action, cards, target) {
        const seat = game.turn;
        if (game.phase === 'defend') {
            if (action === 'pickup') {
                finishBout(game, true);
                return true;
            }
            const pair = game.pairs[target];
            if (action !== 'cover' || cards.length !== 1 || !pair || pair[1] !== null ||
                !coversTan(pair[0], cards[0], game.trump)) return false;
            pair[1] = cards[0];
            game.hands[seat] = remove(game.hands[seat], cards);
            game.message = 'Đã đỡ một lá.';
            if (game.pairs.some(entry => entry[1] === null)) return true;
            const adds = attackers(game);
            if (game.pairs.length === game.limit || !adds.length) finishBout(game, false);
            else {
                game.phase = 'attack';
                game.turn = adds[0];
            }
            return true;
        }
        if (action === 'attack' && validAttack(game, cards)) {
            game.pairs.push(...cards.map(card => [card, null]));
            game.hands[seat] = remove(game.hands[seat], cards);
            game.attackPassed = [];
            game.phase = 'defend';
            game.turn = game.defender;
            game.message = 'Có ' + cards.length + ' lá cần đỡ.';
            return true;
        }
        if (action === 'pass' && game.pairs.length) {
            game.attackPassed.push(seat);
            const upcoming = attackers(game).find(other => !game.attackPassed.includes(other));
            if (upcoming === undefined) finishBout(game, false);
            else {
                game.turn = upcoming;
                game.message = 'Bỏ qua cơ hội tấn thêm.';
            }
            return true;
        }
        return false;
    }

    function phomGroups(hand, eaten) {
        const groups = [];
        const sorted = hand.slice().sort((a, b) => a - b);
        for (let value = 0; value < 13; value++) {
            const set = sorted.filter(card => rank(card) === value);
            if (set.length >= 3) groups.push(...choose(set, 3));
            if (set.length === 4) groups.push(set);
        }
        for (let value = 0; value < 4; value++) {
            const suited = sorted.filter(card => suit(card) === value);
            for (let start = 0; start < suited.length - 2; start++) {
                for (let end = start + 1; end < suited.length && suited[end] - suited[end - 1] === 4; end++) {
                    if (end - start >= 2) groups.push(suited.slice(start, end + 1));
                }
            }
        }
        return groups.filter(group => group.filter(card => eaten.includes(card)).length <= 1);
    }

    function bestPhom(hand, eaten = [], maxLoose = Infinity) {
        if (eaten.some(card => !hand.includes(card))) return null;
        const groups = phomGroups(hand, eaten);
        let best = null;
        function inspect(from, loose, melds) {
            if (loose.length <= maxLoose && !eaten.some(card => loose.includes(card))) {
                const points = sum(loose.map(card => rank(card) + 1));
                if (!best || points < best.points || (points === best.points && loose.length < best.loose.length)) {
                    best = { points, loose, melds };
                }
            }
            for (let index = from; index < groups.length; index++) {
                const group = groups[index];
                if (group.every(card => loose.includes(card))) inspect(index + 1, remove(loose, group), [...melds, group]);
            }
        }
        inspect(0, hand, []);
        return best;
    }

    function canEat(game) {
        const last = game.lastDiscard;
        return last !== null && last.seat !== game.turn &&
            bestPhom([...game.hands[game.turn], last.card], [...game.eaten[game.turn], last.card]) !== null;
    }

    function canSendPhom(card, group) {
        if (!group) return false;
        if (group.every(other => rank(other) === rank(group[0]))) return group.length < 4 && rank(card) === rank(group[0]);
        const ordered = group.slice().sort((a, b) => a - b);
        return card === ordered[0] - 4 || card === ordered[ordered.length - 1] + 4;
    }

    function phomSends(game) {
        const seat = game.turn;
        if (game.hands[seat].length <= 1) return [];
        return game.melds.flatMap((melds, owner) => owner === seat ? [] : melds.flatMap((meld, index) =>
            game.hands[seat].filter(card => canSendPhom(card, meld)).map(card => ({ action: 'send', cards: [card], target: owner * 4 + index }))));
    }

    function scorePhom(game) {
        const ranking = game.finished.map(seat => ({
            seat, points: sum(game.hands[seat].map(card => rank(card) + 1)), mom: game.melds[seat].length === 0
        })).sort((a, b) => Number(a.mom) - Number(b.mom) || a.points - b.points);
        finish(game, ranking[0].seat, 'Đã tính điểm bài lẻ.', { ranking });
    }

    function advancePhom(game) {
        const first = next(game.turn, game.hands.length);
        game.turn = circle(first, game.hands.length).find(seat => !game.finished.includes(seat));
        if (game.turn === undefined) scorePhom(game);
        else game.phase = 'draw';
    }

    function playPhom(game, action, cards, target) {
        const seat = game.turn;
        const hand = game.hands[seat];
        if (game.phase === 'draw') {
            if (action === 'eat' && canEat(game)) {
                const { seat: source, card } = game.lastDiscard;
                game.discards[source].pop();
                hand.push(card);
                game.eaten[seat].push(card);
                game.message = 'Đã ăn lá vừa đánh.';
            } else if (action === 'draw' && game.stock.length) {
                hand.push(game.stock.shift());
                game.message = 'Đã bốc một lá.';
            } else return false;
            game.phase = game.discardCount[seat] === 3 ? 'lay' : 'discard';
            return true;
        }
        if (action === 'win' && ['discard', 'lay'].includes(game.phase)) {
            const best = bestPhom(hand, game.eaten[seat], 1);
            if (!best) return false;
            game.melds[seat] = best.melds;
            game.discards[seat].push(...best.loose);
            game.hands[seat] = [];
            finish(game, seat, 'Ù!');
            return true;
        }
        if (game.phase === 'lay' && action === 'lay') {
            const best = bestPhom(hand, game.eaten[seat]);
            if (!best || !best.loose.length) return false;
            game.melds[seat] = best.melds;
            game.hands[seat] = best.loose;
            game.phase = 'final-discard';
            game.message = best.melds.length ? 'Đã hạ phỏm. Có thể gửi bài hoặc đánh lá cuối.' : 'Móm. Hãy đánh lá cuối.';
            return true;
        }
        if (game.phase === 'final-discard' && action === 'send' && target !== null && cards.length === 1 && hand.length > 1) {
            const owner = Math.floor(target / 4);
            const group = game.melds[owner]?.[target % 4];
            if (owner === seat || !canSendPhom(cards[0], group)) return false;
            group.push(cards[0]);
            game.hands[seat] = remove(hand, cards);
            game.message = 'Đã gửi một lá vào phỏm.';
            return true;
        }
        if (['discard', 'final-discard'].includes(game.phase) && action === 'discard' && cards.length === 1) {
            const remaining = remove(hand, cards);
            if (game.phase === 'discard' && !bestPhom(remaining, game.eaten[seat])) return false;
            game.hands[seat] = remaining;
            game.lastDiscard = { seat, card: cards[0] };
            game.discards[seat].push(cards[0]);
            game.discardCount[seat]++;
            game.message = 'Đã đánh một lá.';
            if (game.phase === 'final-discard') game.finished.push(seat);
            else {
                const best = bestPhom(remaining, game.eaten[seat], 0);
                if (best) {
                    game.hands[seat] = [];
                    game.melds[seat] = best.melds;
                    finish(game, seat, 'Ù!');
                    return true;
                }
            }
            advancePhom(game);
            return true;
        }
        return false;
    }

    function play(game, action, cards, target, seat) {
        if (!game || seat !== game.turn || game.result || !Array.isArray(cards) || cards.length > 13 ||
            new Set(cards).size !== cards.length ||
            !cards.every(card => Number.isInteger(card) && game.hands[seat].includes(card)) ||
            (target !== null && !Number.isInteger(target))) return false;
        if (action !== 'play' && action !== 'attack' && action !== 'cover' && action !== 'discard' && action !== 'send' && cards.length) return false;
        const { family } = variants[game.variant];
        const changed = family === 'tien-len' ? playTien(game, action, cards) :
            family === 'tan' ? playTan(game, action, cards, target) : playPhom(game, action, cards, target);
        if (changed) game.sequence++;
        return changed;
    }

    function options(game, seat) {
        if (!game || game.result || game.turn !== seat) return [];
        const { family } = variants[game.variant];
        const hand = game.hands[seat];
        if (family === 'tien-len') return [...tienOptions(game), ...(game.top.length ? [{ action: 'pass' }] : [])];
        if (family === 'tan') {
            if (game.phase === 'attack') {
                const groups = game.pairs.length ? [hand.filter(card => validAttack(game, [card]))] :
                    Array.from({ length: 13 }, (_, value) => hand.filter(card => rank(card) === value));
                const limit = game.limit - game.pairs.length;
                const attacks = groups.flatMap(group => group.map(card => ({ action: 'attack', cards: [card] })));
                for (const group of groups) {
                    if (group.length > 1 && limit > 1) attacks.push({ action: 'attack', cards: group.slice(0, limit) });
                }
                return game.pairs.length ? [...attacks, { action: 'pass' }] : attacks;
            }
            return [...game.pairs.flatMap(([attack, cover], target) => cover !== null ? [] :
                hand.filter(card => coversTan(attack, card, game.trump)).map(card => ({ action: 'cover', cards: [card], target }))),
            { action: 'pickup' }];
        }
        if (game.phase === 'draw') return [...(canEat(game) ? [{ action: 'eat' }] : []), ...(game.stock.length ? [{ action: 'draw' }] : [])];
        const win = bestPhom(hand, game.eaten[seat], 1) ? [{ action: 'win' }] : [];
        if (game.phase === 'lay') return bestPhom(hand, game.eaten[seat])?.loose.length ? [...win, { action: 'lay' }] : win;
        const discard = hand.filter(card => game.phase === 'final-discard' || bestPhom(remove(hand, [card]), game.eaten[seat]))
            .map(card => ({ action: 'discard', cards: [card] }));
        return game.phase === 'final-discard' ? [...phomSends(game), ...discard] : [...win, ...discard];
    }

    function project(game, seat) {
        if (!game) return null;
        const { variant, turn, phase, message, result, sequence, hands, stock } = game;
        const family = variants[variant].family;
        const privateOptions = options(game, seat);
        const view = { variant, turn, phase, message, result, sequence, hand: hands[seat].slice(),
            counts: hands.map(hand => hand.length), stockCount: stock.length, moves: privateOptions };
        if (family === 'tien-len') {
            const { opening, top, leader, passed } = game;
            Object.assign(view, { opening: turn === seat ? opening : null, top, leader, passed });
        } else if (family === 'tan') {
            const { trump, attacker, defender, pairs, out, limit } = game;
            Object.assign(view, { trump, attacker, defender, pairs, out, limit });
        } else {
            const { lastDiscard, discards, melds, discardCount, finished } = game;
            Object.assign(view, { lastDiscard, discards, melds, discardCount, finished, eaten: game.eaten[seat].slice() });
        }
        return view;
    }

    function bridge(operation, raw) {
        const args = JSON.parse(raw);
        if (operation === 'new') return JSON.stringify(newGame(...args));
        if (operation === 'view') return JSON.stringify(project(...args));
        if (operation === 'play') {
            const [game, ...move] = args;
            return play(game, ...move) ? JSON.stringify(game) : '';
        }
        return '';
    }

    return { variants, newGame, play, project, options, bridge, rank, suit, tienStrength, tanRank, bestPhom, classifyTien, beatsTien };
})();
