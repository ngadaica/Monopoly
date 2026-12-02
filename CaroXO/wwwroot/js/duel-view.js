import { chessClaim, chessMoves, chessSquare, promotions } from './chess-game.js?v=2';
import { xiangqiMoves, xiangqiSquare } from './xiangqi-game.js?v=3';
import { chessIsPaused } from './chess-clock.js?v=2';
import { duelBoardImage, duelLayout, duelPoint, duelSymbol, loadDuelLetters, xiangqiMotion } from './duel-art.js';

const images = new Map();
const button = (type, label, value = '', light = false) =>
    '<button type="button" class="button' + (light ? ' button-light' : '') + '" data-action="' + type +
    '" data-value="' + value + '">' + label + '</button>';

export function setupDuelView(board, dispatch) {
    const tools = document.querySelector('#duel-tools');
    const stage = document.querySelector('#duel-scene');
    const viewport = stage.querySelector('.duel-viewport');
    const notice = document.querySelector('#duel-notice');
    const computerNotice = document.querySelector('#duel-computer-move');
    const toggleButtons = [...tools.querySelectorAll('[data-duel-view]')];
    const flipButton = tools.querySelector('[data-duel-flip]');
    const gamePanel = document.querySelector('#game-panel');
    const status = document.querySelector('#turn-name');
    const tag = document.querySelector('#turn-tag');
    const message = document.querySelector('#turn-message');
    const info = document.querySelector('#game-info');
    const actions = document.querySelector('#game-actions');
    const extra = document.querySelector('#game-extra');
    let game;
    let allowed = false;
    let currentSeat;
    let playingComputer = false;
    let canAnswerDraw = false;
    let flipped = false;
    let ply = 0;
    let result;
    let source = -1;
    let cursor = -1;
    let choices = [];
    let promotionOptions = [];
    let claimMode = false;
    let preferred = '3d';
    let scene;
    let skin;
    let loading = false;
    let unavailable = false;
    let generation = 0;
    try { if (localStorage.getItem('hoi-ban-co.duel-view') === '2d') preferred = '2d'; }
    catch { /* The preference is optional. */ }

    const chess = () => game.variant === 'co-vua';
    const showName = side => duelLayout(game.variant).sides[side];
    const coordinate = index => (chess() ? chessSquare(index) : xiangqiSquare(index));
    const legalFrom = index => (chess() ? chessMoves(game, index) : xiangqiMoves(game, index));

    function clearSelection() {
        source = -1;
        choices = [];
        claimMode = false;
        promotionOptions = [];
    }

    function visibleChoices() {
        return claimMode ? choices.filter(move => chessClaim(game, move)) : choices;
    }

    function pieceToken(piece) {
        const stamp = chess() ? '' : '<small>' + duelLayout(game.variant).names[piece.kind] + '</small>';
        return '<span aria-hidden="true" class="duel-token duel-piece-' + piece.side + '">' +
            '<span>' + duelSymbol(game.variant, piece) + '</span>' + stamp + '</span>';
    }

    function describeMove(move, names) {
        const capture = move.captured;
        return names[move.kind] + ' ' + move.label +
            (capture ? ', ăn ' + names[capture.kind] + ' ' + showName(capture.side) : '');
    }

    function animateXiangqiMove(move) {
        const origin = board.querySelector('[data-value="' + move.from + '"]');
        const destination = board.querySelector('[data-value="' + move.to + '"]');
        const incoming = destination.firstElementChild;
        const x = origin.offsetLeft - destination.offsetLeft;
        const y = origin.offsetTop - destination.offsetTop;
        destination.classList.add('duel-moving');
        const slide = incoming.animate([
            { transform: `translate(${x}px, ${y}px)` },
            { transform: 'translate(0, 0)' }
        ], { duration: xiangqiMotion.travel, easing: 'cubic-bezier(.4, 0, .25, 1)' });

        if (!move.captured) {
            slide.onfinish = () => destination.classList.remove('duel-moving');
            return;
        }

        destination.insertAdjacentHTML('beforeend', pieceToken(move.captured));
        const captured = destination.lastElementChild;
        captured.classList.add('duel-captured');
        const take = captured.animate([
            { transform: 'scale(1)', opacity: 1 },
            { transform: 'translateY(-45%) scale(.45)', opacity: 0 }
        ], { delay: xiangqiMotion.travel - 45, duration: xiangqiMotion.capture, fill: 'forwards', easing: 'ease-out' });
        take.onfinish = () => {
            captured.remove();
            destination.classList.remove('duel-moving');
        };
    }

    function refresh(snap = false, moveToAnimate = null) {
        if (!game) return;
        const variant = game.variant;
        const { width, depth, columns, rows, names } = duelLayout(variant);
        const focused = document.activeElement;
        const focusedCell = board.contains(focused) ? focused.dataset.value : null;
        const last = game.history.at(-1);
        const targets = new Set(visibleChoices().map(move => move.to));
        const boardClass = chess() ? 'duel-board duel-chess' : 'duel-board duel-xiangqi';
        board.className = boardClass;
        board.dataset.flipped = String(flipped);
        if (variant !== skin) {
            skin = variant;
            if (!images.has(variant)) images.set(variant, duelBoardImage(variant).toDataURL('image/jpeg', .91));
            board.style.setProperty('--duel-ratio', width + ' / ' + depth);
            board.style.setProperty('--duel-surface', 'url("' + images.get(variant) + '")');
            board.style.setProperty('--duel-cell-width', 92 / width + '%');
            board.style.setProperty('--duel-cell-height', 92 / depth + '%');
        }
        board.innerHTML = Array.from({ length: columns * rows }, (_, slot) => {
            const index = flipped ? columns * rows - 1 - slot : slot;
            const piece = game.board[index];
            const [x, z] = duelPoint(variant, slot);
            const label = coordinate(index) + (piece ? ' · ' + names[piece.kind] + ' ' + showName(piece.side) : '') +
                (targets.has(index) ? ' · Có thể đi' : '');
            const classes = ['duel-cell', source === index && 'selected', targets.has(index) && 'target',
                last && (last.from === index || last.to === index) && 'last',
                !chess() && last?.from === index && 'last-origin',
                !chess() && last?.to === index && (last.captured ? 'last-capture' : 'last-destination'), game.checked === index && 'checked',
                piece && 'occupied'].filter(Boolean).join(' ');
            return '<button type="button" class="' + classes + '" data-action="duel-cell" data-value="' + index +
                '" aria-label="' + label + '" aria-pressed="' + (source === index) + '" tabindex="' +
                (cursor === index ? 0 : -1) + '" style="left:' + (50 + x / width * 100) + '%;top:' + (50 + z / depth * 100) + '%">' +
                (piece ? pieceToken(piece) : '') + '</button>';
        }).join('');
        if (focusedCell != null) board.querySelector('[data-value="' + focusedCell + '"]')?.focus({ preventScroll: true });
        if (moveToAnimate && !scene && !matchMedia('(prefers-reduced-motion: reduce)').matches) animateXiangqiMove(moveToAnimate);

        const showComputerMove = !chess() && playingComputer;
        const computerMove = showComputerMove ? game.history.findLast(move => move.side !== currentSeat) : null;
        const computerText = computerMove ? 'Máy vừa đi: ' + describeMove(computerMove, names) + '.'
            : showComputerMove ? 'Bạn cầm ' + showName(currentSeat) + ' · Máy cầm ' + showName(1 - currentSeat) : '';
        computerNotice.hidden = !showComputerMove;
        computerNotice.classList.toggle('is-capture', Boolean(computerMove?.captured));
        if (computerNotice.textContent !== computerText) computerNotice.textContent = computerText;

        tag.textContent = game.result ? 'KẾT QUẢ' : 'LƯỢT CHƠI';
        const computerTurn = playingComputer && game.turn !== currentSeat;
        if (game.result) {
            status.textContent = game.result.winner == null ? 'Hòa cờ' : playingComputer
                ? game.result.winner === currentSeat ? 'Bạn thắng' : 'Máy thắng'
                : showName(game.result.winner) + ' thắng';
        } else status.textContent = chessIsPaused(game) ? 'Đang tạm dừng'
            : computerTurn ? 'Máy · ' + showName(game.turn) : showName(game.turn) + ' đi';
        message.textContent = game.result?.reason ?? (chessIsPaused(game) ? 'Chọn Tiếp tục để chơi tiếp.' : game.drawOffer != null
            ? showName(game.drawOffer) + ' đề nghị hòa.'
            : computerTurn ? 'Máy đang tính nước đi…'
            : promotionOptions.length ? 'Chọn quân để phong cấp.'
            : claimMode ? 'Chọn nước đi được đánh dấu để yêu cầu hòa.'
            : game.checked >= 0 ? (chess() ? 'Vua' : 'Tướng') + ' ' + showName(game.turn) + ' đang bị chiếu.'
            : !allowed ? 'Đang chờ đối thủ hoặc chờ phòng sẵn sàng.'
            : source < 0 ? 'Chọn một quân để xem các nước hợp lệ.'
            : 'Chọn điểm đến cho ' + names[game.board[source].kind].toLowerCase() + '.');

        info.innerHTML = '<div class="duel-sides">' + [0, 1].map(side => {
            const captured = game.captured.filter(piece => piece.side !== side);
            const role = side === currentSeat ? ' <small>(Bạn)</small>' : playingComputer ? ' <small>(Máy)</small>' : '';
            return '<section class="duel-side duel-side-' + side + (game.turn === side && !game.result ? ' active' : '') +
                '"><h3>' + showName(side) + role +
                '</h3><p>' + (captured.length ? 'Đã bắt ' + captured.length + ' quân' : 'Chưa bắt quân') + '</p>' +
                (captured.length ? '<div class="duel-captures" aria-label="' + captured.map(piece => names[piece.kind]).join(', ') +
                    '">' + captured.map(pieceToken).join('') + '</div>' : '') + '</section>';
        }).join('') + '</div>';
        actions.innerHTML = controlsMarkup();
        extra.innerHTML = last ? '<section class="duel-history"><h3>Nước đi gần đây</h3><ol reversed start="' + game.history.length +
            '">' + game.history.slice(-8).reverse().map(move => '<li><span>' + showName(move.side) + '</span><b>' +
                (chess() ? move.label : describeMove(move, names)) + '</b></li>').join('') + '</ol></section>' : '';
        scene?.update(game, { flipped, source, targets, snap });
    }

    function controlsMarkup() {
        if (game.result) return '';
        const answer = game.drawOffer != null && (chess() ? canAnswerDraw : allowed)
            ? button('duel-answer', 'Đồng ý hòa', 1) + button('duel-answer', 'Tiếp tục ván', 0, true) : '';
        if (!allowed || (!chess() && game.drawOffer != null)) return answer;
        if (promotionOptions.length) {
            const { names } = duelLayout(game.variant);
            return '<section class="duel-promotion" aria-label="Chọn quân phong cấp">' + promotionOptions.map(move =>
                button('duel-promote', duelSymbol(game.variant, { kind: move.promotion, side: game.turn }) + ' ' + names[move.promotion],
                    move.promotion, true)).join('') + '</section>' + button('duel-cancel', 'Chọn lại nước đi', '', true);
        }
        if (claimMode) return button('duel-cancel', 'Hủy yêu cầu hòa', '', true);
        const canClaim = chess() && (chessClaim(game) || choices.some(move => chessClaim(game, move)));
        return answer + (canClaim ? button('duel-claim', 'Yêu cầu hòa') : '') +
            (playingComputer || game.drawOffer != null ? '' : button('duel-offer', 'Đề nghị hòa', '', true)) +
            button('duel-resign', 'Chịu thua', '', true);
    }

    function setBoardVisible() {
        stage.hidden = !scene;
        board.hidden = Boolean(scene);
        toggleButtons.forEach(toggle => toggle.setAttribute('aria-pressed', String(toggle.dataset.duelView === (scene ? '3d' : '2d'))));
    }

    function stop() {
        generation++;
        loading = false;
        const previous = scene;
        scene = null;
        previous?.dispose();
        setBoardVisible();
    }

    function failure() {
        unavailable = true;
        stop();
        notice.textContent = 'Bàn 3D không khả dụng trên thiết bị này. Bạn có thể tiếp tục ở chế độ 2D.';
    }

    async function load() {
        if (preferred !== '3d' || !game || scene || loading || unavailable) return;
        loading = true;
        const requested = generation;
        notice.textContent = 'Đang mở bàn 3D…';
        try {
            const [{ mountDuelScene }] = await Promise.all([import('./duel-3d.js?v=2'), loadDuelLetters(game.variant)]);
            if (requested !== generation) return;
            scene = mountDuelScene(viewport, game.variant, pick, failure);
            setBoardVisible();
            notice.textContent = '';
            refresh(true);
        } catch {
            if (requested === generation) failure();
        } finally {
            if (requested === generation) loading = false;
        }
    }

    function sendMove(move) {
        const type = claimMode ? 'duel-claim' : 'duel-move';
        const data = { from: move.from, to: move.to };
        if (move.promotion) data.promotion = move.promotion;
        clearSelection();
        dispatch(type, data);
    }

    function pick(index) {
        if (!game || !allowed || game.result || (!chess() && game.drawOffer != null) || promotionOptions.length) return;
        cursor = index;
        const matching = visibleChoices().filter(move => move.to === index);
        if (matching.length) {
            if (matching[0].promotion) {
                promotionOptions = promotions.flatMap(kind => matching.filter(move => move.promotion === kind));
                refresh();
                actions.querySelector('[data-action=duel-promote]')?.focus();
            } else sendMove(matching[0]);
            return;
        }
        clearSelection();
        if (game.board[index]?.side === game.turn) {
            source = index;
            choices = legalFrom(index);
        }
        refresh();
    }

    for (const toggle of toggleButtons) toggle.addEventListener('click', () => {
        preferred = toggle.dataset.duelView;
        try { localStorage.setItem('hoi-ban-co.duel-view', preferred); } catch { /* Applies to this visit. */ }
        notice.textContent = '';
        if (preferred === '2d') stop();
        else { unavailable = false; load(); }
    });
    flipButton.addEventListener('click', () => {
        flipped = !flipped;
        flipButton.setAttribute('aria-pressed', String(flipped));
        refresh();
    });

    board.addEventListener('keydown', event => {
        if (!game || !event.target.matches('.duel-cell')) return;
        const shifts = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (!Object.hasOwn(shifts, event.key)) return;
        event.preventDefault();
        const { columns, rows } = duelLayout(game.variant);
        const index = Number(event.target.dataset.value);
        const [dx, dy] = shifts[event.key].map(delta => flipped ? -delta : delta);
        const x = index % columns + dx, y = Math.floor(index / columns) + dy;
        if (x < 0 || x >= columns || y < 0 || y >= rows) return;
        cursor = y * columns + x;
        event.target.tabIndex = -1;
        const next = board.querySelector('[data-value="' + cursor + '"]');
        next.tabIndex = 0;
        next.focus();
    });

    return {
        update(next, canPlay, seat, snap, vsComputer = false, chessDrawAnswer = false) {
            const moveToAnimate = !snap && next.variant === 'co-tuong' && game === next && next.history.length === ply + 1
                ? next.history.at(-1) : null;
            if (game !== next || ply !== next.history.length || result !== next.result || !canPlay ||
                (next.variant !== 'co-vua' && next.drawOffer != null)) clearSelection();
            if (!game || seat !== currentSeat) {
                flipped = seat === 1;
                flipButton.setAttribute('aria-pressed', String(flipped));
            }
            if (game !== next) cursor = Math.floor(duelLayout(next.variant).columns / 2);
            game = next;
            currentSeat = seat;
            playingComputer = vsComputer;
            canAnswerDraw = chessDrawAnswer;
            ply = next.history.length;
            result = next.result;
            allowed = canPlay;
            tools.hidden = false;
            refresh(snap, moveToAnimate);
            setBoardVisible();
            load();
        },
        action(type, value) {
            switch (type) {
                case 'duel-cell': pick(Number(value)); break;
                case 'duel-promote': {
                    const move = promotionOptions.find(option => option.promotion === value);
                    if (move && allowed) sendMove(move);
                    break;
                }
                case 'duel-cancel':
                    promotionOptions = [];
                    claimMode = false;
                    refresh();
                    break;
                case 'duel-claim':
                    if (!allowed || !chess()) break;
                    if (chessClaim(game)) dispatch(type);
                    else { claimMode = true; refresh(); }
                    break;
                case 'duel-offer': dispatch(type); break;
                case 'duel-answer': dispatch(type, { value: Number(value) }); break;
                case 'duel-resign':
                    if (window.confirm(showName(game.turn) + ' chịu thua ván này?')) dispatch(type);
                    break;
                default: return false;
            }
            return true;
        },
        reset() {
            game = null;
            skin = null;
            currentSeat = undefined;
            playingComputer = false;
            canAnswerDraw = false;
            unavailable = false;
            clearSelection();
            tools.hidden = true;
            notice.textContent = '';
            computerNotice.hidden = true;
            computerNotice.textContent = '';
            for (const key of ['--duel-ratio', '--duel-surface', '--duel-cell-width', '--duel-cell-height']) board.style.removeProperty(key);
            delete board.dataset.flipped;
            stop();
        }
    };
}
