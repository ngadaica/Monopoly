import { cardLabel, cardRules, cardTitle, sortedHand, suitLabels, suitSymbols } from './card-games.js';

const asset = id => new URL('../assets/playing-cards/' + id + '.svg', import.meta.url).href;
const titles = {
    play: 'Đánh bài', pass: 'Bỏ lượt', attack: 'Tấn', cover: 'Đỡ', pickup: 'Ôm bài',
    draw: 'Bốc nọc', eat: 'Ăn bài', discard: 'Đánh một lá', lay: 'Hạ phỏm', win: 'Báo ù',
    'final-discard': 'Đánh lá cuối'
};
const phases = {
    play: 'Đánh bài', attack: 'Lượt tấn', defend: 'Lượt đỡ', draw: 'Ăn hoặc bốc',
    discard: 'Đánh một lá', lay: 'Hạ phỏm', 'final-discard': 'Gửi bài hoặc đánh chốt'
};

function face(card) {
    return '<img src="' + asset(card) + '" alt="" draggable="false" decoding="async">';
}

function pile(cards) {
    return '<div class="card-pile">' + cards.map(card => '<span class="playing-face" role="img" aria-label="' + cardLabel(card) +
        '">' + face(card) + '</span>').join('') + '</div>';
}

const textAction = (action, label, disabled = false, value) => '<button type="button" class="button card-table-button" data-action="' +
    action + '"' + (value === undefined ? '' : ' data-value="' + value + '"') + (disabled ? ' disabled' : '') + '>' + label + '</button>';

function visibleSeat(view, seat, name, own = false) {
    const count = view.counts[seat];
    const active = !view.result && view.turn === seat;
    const finished = view.out?.includes(seat) || view.finished?.includes(seat);
    const status = finished ? 'Đã xong' : view.passed?.includes(seat) ? 'Đã bỏ lượt' : '';
    const backs = !own && count ? '<div class="card-back-stack" style="--back-count:' + Math.max(1, count - 1) +
        '" aria-hidden="true">' + '<i></i>'.repeat(count) + '</div>' : '';
    return '<div class="card-seat' + (active ? ' is-turn' : '') + (own ? ' is-own' : '') + '"' +
        (active ? ' aria-current="true"' : '') + '><div class="card-seat-badge">' +
        '<span class="card-seat-icon" aria-hidden="true">' + suitSymbols[seat % 4] + '</span>' +
        '<div class="card-seat-player"><b>' + name(seat) + '</b>' + (status ? '<small>' + status + '</small>' : '') + '</div>' +
        '<span class="card-seat-count"><strong>' + count + '</strong> lá</span></div>' + backs + '</div>';
}

function tableSeats(view, seat, total, name) {
    const opponents = Array.from({ length: total - 1 }, (_, index) => (seat + index + 1) % total);
    if (total === 2) return { north: visibleSeat(view, opponents[0], name), west: '', east: '' };
    const west = visibleSeat(view, opponents[0], name);
    const east = visibleSeat(view, opponents[opponents.length - 1], name);
    const north = opponents.slice(1, -1).map(opponent => visibleSeat(view, opponent, name)).join('');
    return { north, west, east };
}

function tableCenter(view, target, name, allowed) {
    const family = cardRules.variants[view.variant].family;
    if (family === 'tien-len') {
        return view.top.length ? '<p class="table-caption">' + name(view.leader) + ' vừa đánh</p>' + pile(view.top) :
            '<span class="table-suit" aria-hidden="true">♠</span><p class="table-caption">Chờ mở vòng</p>';
    }
    if (family === 'tan') {
        const tray = view.pairs.map(([attack, cover], index) => '<div class="card-tan-pair">' +
            '<button type="button" class="playing-face" data-action="card-target" data-value="' + index + '" aria-label="Đỡ ' +
            cardLabel(attack) + '" aria-pressed="' + (target === index) + '"' +
            (!allowed || cover !== null || view.phase !== 'defend' ? ' disabled' : '') + '>' + face(attack) + '</button>' +
            (cover !== null ? '<span class="playing-face covered-card" role="img" aria-label="' + cardLabel(cover) + '">' + face(cover) + '</span>' : '') +
            '</div>').join('');
        return '<p class="table-caption">' + name(view.attacker) + ' tấn · ' + name(view.defender) + ' đỡ</p>' +
            (tray ? '<div class="card-tan-tray">' + tray + '</div>' : '<span class="table-suit" aria-hidden="true">♦</span>');
    }
    const last = view.lastDiscard;
    const onTable = last !== null && view.discards[last.seat].at(-1) === last.card;
    return (onTable ? '<p class="table-caption">' + name(last.seat) + ' vừa đánh</p>' + pile([last.card]) :
        '<span class="table-suit" aria-hidden="true">♣</span>') +
        '<div class="phom-discards">' + view.discards.map((cards, seat) => cards.length ?
            '<div><b>' + name(seat) + '</b><span>' + cards.map(cardTitle).join(' · ') + '</span></div>' : '').join('') + '</div>';
}

function renderStock(view) {
    if (cardRules.variants[view.variant].family === 'tien-len') return '';
    const trump = view.trump;
    const label = trump === undefined ? 'Nọc' : 'Chủ ' + suitLabels[cardRules.suit(trump)];
    return '<div class="card-stock"><div>' + (trump === undefined ?
        (view.stockCount ? '<span class="playing-face">' + face('back') + '</span>' : '') :
        '<span class="playing-face" role="img" aria-label="' + cardLabel(trump) + '">' + face(trump) + '</span>') +
        '</div><b>' + label + '</b><small>' + view.stockCount + ' lá trong nọc</small></div>';
}

function renderResult(view, name) {
    const { result } = view;
    if (!result) return '';
    const winner = result.winner;
    const title = result.loser != null ? name(result.loser) + ' ôm bài cuối' :
        winner === null ? 'Ván hòa' : view.variant === 'tan' ? name(winner) + ' hết bài trước' : name(winner) + ' thắng';
    const ranking = result.ranking?.map(entry => '<li><span>' + name(entry.seat) + '</span><b>' +
        (entry.mom ? 'Móm · ' : '') + entry.points + ' điểm</b></li>').join('') ?? '';
    return '<div class="card-result" role="status"><span aria-hidden="true">✦</span><strong>' + title + '</strong>' +
        '<small>' + result.reason + '</small>' + (ranking ? '<ol>' + ranking + '</ol>' : '') + '</div>';
}

export function setupCardTableView() {
    const board = document.querySelector('#board');
    const frame = document.querySelector('#board-frame');
    const turn = document.querySelector('#turn-name');
    const message = document.querySelector('#turn-message');
    const tag = document.querySelector('#turn-tag');
    const info = document.querySelector('#game-info');
    const actions = document.querySelector('#game-actions');
    const extra = document.querySelector('#game-extra');
    const selected = new Set();
    let target = null;
    let choices = [];
    let roundKey = '';
    let view;
    let allowed;
    let priorSequence;

    function reset() {
        selected.clear();
        target = null;
        roundKey = '';
        priorSequence = undefined;
    }

    function buttonChoice(label, move) {
        if (!move) return textAction('card-move', label, true);
        const index = choices.push(move) - 1;
        return textAction('card-move', label, false, index);
    }

    function exact(move) {
        const cards = move.cards ?? [];
        return cards.length === selected.size && cards.every(card => selected.has(card));
    }

    function updateActions(name) {
        const can = type => view.moves.find(move => move.action === type);
        const match = type => view.moves.find(move => move.action === type && exact(move));
        const family = cardRules.variants[view.variant].family;
        if (family === 'tien-len') return buttonChoice(titles.play, match('play')) +
            (view.top.length ? buttonChoice(titles.pass, can('pass')) : '');
        if (family === 'tan') {
            if (view.phase === 'attack') {
                const cards = [...selected];
                const singles = view.moves.filter(move => move.action === 'attack' && move.cards.length === 1).map(move => move.cards[0]);
                const valid = cards.length > 0 && cards.length <= view.limit - view.pairs.length && cards.every(card => singles.includes(card)) &&
                    (view.pairs.length || cards.every(card => cardRules.rank(card) === cardRules.rank(cards[0])));
                const pass = can('pass');
                return buttonChoice(view.pairs.length ? 'Tấn thêm' : titles.attack, valid ? { action: 'attack', cards } : null) +
                    (pass ? buttonChoice('Thôi tấn', pass) : '');
            }
            const covers = view.moves.filter(move => move.action === 'cover' && exact(move));
            const cover = covers.find(move => move.target === target) ?? (target === null ? covers[0] : null);
            return buttonChoice(titles.cover, cover) + buttonChoice(titles.pickup, can('pickup'));
        }
        if (view.phase === 'draw') return buttonChoice(titles.eat, can('eat')) + buttonChoice(titles.draw, can('draw'));
        const win = can('win');
        const sends = view.moves.filter(move => move.action === 'send' && exact(move));
        return (win ? buttonChoice(titles.win, win) : '') + (view.phase === 'lay' ? buttonChoice(titles.lay, can('lay')) :
            buttonChoice(titles[view.phase], match('discard'))) +
            sends.map(move => buttonChoice('Gửi vào phỏm ' + (move.target % 4 + 1) + ' của ' + name(Math.floor(move.target / 4)), move)).join('');
    }

    function update(state, { title, name, viewer, canPlay, concealed, total }) {
        view = state;
        allowed = canPlay && !concealed && Boolean(view?.moves.length);
        choices = [];
        frame.setAttribute('aria-label', 'Bàn ' + title);
        board.className = 'board-cards';
        if (!view) {
            reset();
            board.innerHTML = '<div class="felt-table card-waiting"><span class="table-suit" aria-hidden="true">♠</span>' +
                '<p class="table-caption">' + (total ? 'Chờ đủ ' + total + ' người để chia bài' : 'Vào phòng để nhận chỗ ngồi') + '</p></div>';
            tag.textContent = 'PHÒNG BÀI';
            turn.textContent = 'Đang chờ người chơi';
            message.textContent = '';
            info.innerHTML = actions.innerHTML = extra.innerHTML = '';
            return;
        }
        board.className += ' table-' + view.variant;
        const key = [view.variant, view.sequence, viewer, view.phase, view.hand.join(',')].join(':');
        const handScroll = key === roundKey ? board.querySelector('.card-hand-wrap')?.scrollLeft ?? 0 : 0;
        if (key !== roundKey) {
            selected.clear();
            target = null;
            roundKey = key;
        }
        const seat = viewer ?? view.turn;
        const nameFor = index => name(index, total);
        const seats = tableSeats(view, seat, total, nameFor);
        const hand = sortedHand(view.variant, view.hand);
        const cards = hand.map((card, index) => {
            const fan = hand.length > 1 ? 2 * index / (hand.length - 1) - 1 : 0;
            return '<button type="button" class="playing-face" data-action="card-select" data-value="' + card +
                '" aria-label="' + cardLabel(card) + '" aria-pressed="' + selected.has(card) + '" style="--fan-angle:' +
                fan * 7 + 'deg;--fan-drop:' + Math.abs(fan) ** 2 * 8 + 'px"' + (!allowed ? ' disabled' : '') +
                '><span class="card-corner' + (cardRules.suit(card) >= 2 ? ' red' : '') + '" aria-hidden="true">' +
                cardTitle(card) + '</span>' + face(card) + '</button>';
        }).join('');
        const animate = priorSequence !== undefined && view.sequence !== priorSequence;
        priorSequence = view.sequence;
        const matchingActions = allowed ? updateActions(nameFor) : '';
        const bottom = coveredHand(concealed, view.result, nameFor(seat), hand.length, cards, matchingActions);
        board.innerHTML = '<div class="felt-table" data-seats="' + total + '"><div class="card-table-north">' + seats.north +
            '</div><div class="card-table-middle"><div class="card-table-west">' + seats.west + '</div>' +
            '<div class="table-common">' + renderStock(view) + '<div class="table-play-area' + (animate ? ' card-arrival' : '') + '">' +
            (view.result ? renderResult(view, nameFor) : tableCenter(view, target, nameFor, allowed)) +
            '</div></div><div class="card-table-east">' + seats.east + '</div></div>' +
            '<div class="card-player-zone">' + visibleSeat(view, seat, nameFor, true) +
            bottom + '</div></div>';
        const handWrap = board.querySelector('.card-hand-wrap');
        if (handWrap && handScroll) handWrap.scrollLeft = handScroll;
        tag.textContent = view.result ? 'KẾT QUẢ' : 'LƯỢT CHƠI';
        turn.textContent = view.result ? (view.result.winner === null ? 'Ván hòa' :
            nameFor(view.result.winner) + (view.variant === 'tan' ? ' hết bài trước' : ' thắng')) : nameFor(view.turn);
        message.textContent = view.result ? view.result.reason : view.opening != null && canPlay && !concealed ?
            'Bộ mở vòng cần có ' + cardTitle(view.opening) + '.' : view.message || phases[view.phase] || '';
        info.innerHTML = !view.result ? '<p class="card-side-phase">' + phases[view.phase] + '</p>' : '';
        actions.innerHTML = '';
        extra.innerHTML = view.melds?.map((melds, owner) => !melds.length ? '' :
            '<section class="phom-melds"><h3>' + nameFor(owner) + '</h3>' + melds.map((meld, index) =>
                '<p><b>Phỏm ' + (index + 1) + '</b><span>' + meld.map(cardTitle).join(' · ') + '</span></p>').join('') + '</section>').join('') ?? '';
    }

    function coveredHand(concealed, finished, label, count, cards, controls) {
        if (concealed) return finished ? '' : '<div class="card-curtain"><p>Chuyển thiết bị cho ' + label + '.</p>' +
            textAction('card-reveal', 'Hiện bài') + '</div>';
        return '<div class="card-hand-wrap"><div class="card-hand" style="--cards:' + Math.max(1, count - 1) + '">' + cards +
            '</div></div><div class="card-play-controls">' + controls + '</div>';
    }

    function select(type, value) {
        if (!allowed) return false;
        if (type === 'card-target') {
            target = value;
            return true;
        }
        if (!view.hand.includes(value)) return false;
        if (selected.has(value)) selected.delete(value);
        else {
            if (view.variant === 'phom' || view.phase === 'defend') selected.clear();
            selected.add(value);
            if (view.phase === 'defend' && !view.moves.some(move => move.target === target && move.cards?.[0] === value)) {
                target = view.moves.find(move => move.action === 'cover' && move.cards[0] === value)?.target ?? null;
            }
        }
        return true;
    }

    return { update, reset, select, choice: value => choices[value] };
}
