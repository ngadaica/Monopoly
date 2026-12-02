import './card-rules.js';

export const cardRules = globalThis.caroCardRules;
const { rank, suit, tienStrength, tanRank, bestPhom } = cardRules;
const rankLabels = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suitLabels = ['bích', 'tép', 'rô', 'cơ'];
export const suitSymbols = ['♠', '♣', '♦', '♥'];
export const cardLabel = card => rankLabels[rank(card)] + ' ' + suitLabels[suit(card)];
export const cardTitle = card => rankLabels[rank(card)] + suitSymbols[suit(card)];

const handRules = [
    'Mỗi ghế có 13 lá. Ván đầu mở bằng bộ có lá nhỏ nhất đã chia. Người thắng mở ván sau.',
    'Đánh lớn hơn bộ đang nằm trên bàn. Bỏ lượt thì đợi vòng mới; người đánh cuối được mở vòng tiếp.',
    'Người hết bài trước thắng ván.'
];

export const cardGames = {
    'tien-len-nam': {
        title: 'Tiến Lên Miền Nam',
        rules: [handRules[0],
            'Có bài lẻ, đôi, bộ ba, sảnh từ ba lá, tứ quý, ba đôi thông và bốn đôi thông. Sảnh và đôi thông không chứa heo.',
            'Heo lẻ bị chặt bởi ba đôi thông, tứ quý hoặc bốn đôi thông. Tứ quý và bốn đôi thông chặt được đôi heo. Bốn đôi thông chặt được tứ quý.',
            handRules[1], handRules[2], 'Các bộ tới trắng được xét ngay khi chia bài.']
    },
    'tien-len-bac': {
        title: 'Tiến Lên Miền Bắc',
        rules: [handRules[0],
            'Bài lẻ phải cùng chất, đôi phải cùng màu và sảnh phải đồng chất. Bộ ba và tứ quý so theo số. Heo có thể chặn khác chất hoặc màu khi đúng số lượng lá.',
            'Tứ quý chặt được một heo hoặc tứ quý nhỏ hơn.', handRules[1], handRules[2]]
    },
    tan: {
        title: 'Bài Tấn',
        rules: [
            'Mỗi người nhận 8 lá. Lá ngửa dưới nọc xác định chất chủ. Người giữ lá chủ nhỏ nhất đánh trước ở ván đầu.',
            'Tấn một lá hoặc nhiều lá cùng số. Đỡ từng lá bằng quân cùng chất lớn hơn, hoặc dùng quân chủ để đỡ quân thường.',
            'Sau khi đỡ đủ, những người còn lại có thể tấn thêm theo số của lá đã có trên bàn. Mỗi lượt tấn tối đa 6 lá và không quá số lá người đỡ cầm lúc bắt đầu.',
            'Nếu ôm thì lấy cả bài tấn lẫn bài đã đỡ. Nếu đỡ hết thì bỏ các lá đó. Bốc bù đến 8 lá, người đỡ bốc sau cùng. Đỡ thành công được tấn tiếp.',
            'Khi cạn nọc, người hết bài được rời ván. Người còn bài cuối cùng thua.'
        ]
    },
    phom: {
        title: 'Phỏm',
        rules: [
            'Người mở ván nhận 10 lá và đánh trước. Những người còn lại nhận 9 lá. Mỗi lượt ăn lá người trước vừa đánh nếu lập được phỏm, hoặc bốc một lá rồi đánh một lá.',
            'Phỏm gồm 3–4 lá cùng số hoặc từ 3 lá liên tiếp cùng chất. Át đứng trước 2. Mỗi phỏm dùng tối đa một lá ăn.',
            'Ở lượt đánh thứ tư, hạ phỏm rồi có thể gửi lá lẻ vào phỏm người khác đã hạ trước khi đánh lá cuối.',
            'Có thể báo ù khi gom được toàn bộ bài thành phỏm, chừa tối đa một lá để đánh. Nếu không ai ù, xếp hạng theo tổng điểm bài lẻ; người móm xếp sau.'
        ]
    }
};

export function shuffledDeck() {
    const deck = Array.from({ length: 52 }, (_, card) => card);
    for (let end = deck.length - 1; end > 0; end--) {
        const from = Math.floor(Math.random() * (end + 1));
        [deck[end], deck[from]] = [deck[from], deck[end]];
    }
    return deck;
}

export function sortedHand(variant, hand) {
    const comparison = cardRules.variants[variant].family === 'tien-len' ? tienStrength : card => card;
    return hand.slice().sort((a, b) => comparison(a) - comparison(b));
}

function pickBest(moves, score) {
    let best = moves[0];
    let bestScore = -Infinity;
    for (const move of moves) {
        const value = score(move);
        if (value > bestScore) { best = move; bestScore = value; }
    }
    return best;
}

function chooseTien(view, level) {
    const plays = view.moves.filter(move => move.action === 'play');
    const pass = view.moves.find(move => move.action === 'pass');
    if (!plays.length) return pass;
    const winning = plays.find(move => move.cards.length === view.hand.length);
    if (winning) return winning;
    if (level === 'easy') return view.moves[Math.floor(Math.random() * view.moves.length)];
    const urgent = view.counts.some((size, seat) => seat !== view.turn && size <= 3);
    const replyRank = Math.floor(tienStrength(view.top.at(-1) ?? 8) / 4);
    if (level === 'hard' && pass && !urgent && plays.every(move => tienStrength(move.combo.high) >= 44 && move.cards.length === 1) &&
        replyRank < 9 && view.hand.length > 4) return pass;
    return pickBest(plays, ({ cards, combo }) => {
        const base = cards.length * 33 - tienStrength(combo.high);
        if (level !== 'hard') return base;
        const remaining = view.hand.filter(card => !cards.includes(card));
        const repeated = remaining.filter(card => remaining.some(other => other !== card && rank(other) === rank(card))).length;
        const protectedHeos = remaining.filter(card => tienStrength(card) >= 48).length;
        const suitRuns = remaining.filter(card => remaining.includes(card + 4) ||
            (view.variant === 'tien-len-nam' && remaining.some(other => Math.abs(tienStrength(other) / 4 - tienStrength(card) / 4) < 1.75 &&
                Math.abs(rank(other) - rank(card)) === 1))).length;
        return base + repeated * 3 + suitRuns * 2 + protectedHeos * (urgent ? 1 : 7) +
            (urgent && pass ? tienStrength(combo.high) * 0.65 : 0);
    });
}

function chooseTan(view, level) {
    const { moves, trump } = view;
    const hard = level === 'hard';
    const cost = card => tanRank(card) + (suit(card) === suit(trump) ? 22 : 0);
    if (view.phase === 'attack') {
        const attacks = moves.filter(move => move.action === 'attack');
        const pass = moves.find(move => move.action === 'pass');
        if (!attacks.length) return pass;
        if (hard && pass && view.stockCount && attacks.every(move => move.cards.every(card => cost(card) > 20))) return pass;
        return pickBest(attacks, ({ cards }) => cards.length * (hard && view.counts[view.defender] <= 3 ? 19 : 11) -
            cards.reduce((total, card) => total + cost(card), 0));
    }
    const covers = moves.filter(move => move.action === 'cover');
    if (!covers.length) return moves.find(move => move.action === 'pickup');
    const firstTarget = view.pairs.findIndex(pair => pair[1] === null);
    const targets = hard ? covers : covers.filter(move => move.target === firstTarget);
    return targets.length ? pickBest(targets, ({ cards, target }) => {
        const scarce = covers.filter(move => move.target === target).length;
        const flexibility = covers.filter(move => move.cards[0] === cards[0]).length;
        return -cost(cards[0]) - (hard ? scarce + flexibility * 3 : 0);
    }) : covers[0];
}

function choosePhom(view, level) {
    const { moves, hand, turn } = view;
    const immediate = moves.find(move => ['win', 'eat', 'lay', 'draw'].includes(move.action));
    if (immediate) return immediate;
    const sends = moves.filter(move => move.action === 'send');
    if (sends.length) return pickBest(sends, move => rank(move.cards[0]));
    const eaten = view.eaten || [];
    const hard = level === 'hard';
    const nextSeat = (turn + 1) % view.counts.length;
    return pickBest(moves, ({ cards: [card] }) => {
        const left = hand.filter(other => other !== card);
        const split = bestPhom(left, eaten);
        const loose = split?.loose ?? left;
        const potential = loose.filter(candidate => loose.some(other => candidate !== other &&
            (rank(candidate) === rank(other) || (suit(candidate) === suit(other) && Math.abs(rank(candidate) - rank(other)) <= 2)))).length;
        const seenNearNext = view.discards[nextSeat].some(other => rank(other) === rank(card) ||
            (suit(other) === suit(card) && Math.abs(rank(other) - rank(card)) === 1));
        return -(split?.points ?? 0) + rank(card) * 0.2 + (hard ? potential * 4 + (seenNearNext ? 2 : 0) : 0);
    });
}

export function computerCardMove(game, level) {
    const view = cardRules.project(game, game.turn);
    if (!view.moves.length) return null;
    if (level === 'easy' && view.variant !== 'tien-len-nam' && view.variant !== 'tien-len-bac') {
        const win = view.moves.find(move => move.action === 'win');
        return win ?? view.moves[Math.floor(Math.random() * view.moves.length)];
    }
    const { family } = cardRules.variants[view.variant];
    if (family === 'tien-len') return chooseTien(view, level);
    if (family === 'tan') return chooseTan(view, level);
    return choosePhom(view, level);
}
