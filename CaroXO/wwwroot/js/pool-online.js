import { copyRoomInvite, createRoom, forgetMember, joinRoom, loadMember, RoomConnection, saveMember } from './rooms.js';

const game = 'bi-a';
const codePattern = /^[A-HJ-NP-Z2-9]{6}$/;
const heading = document.querySelector('#pool-online-heading');
const status = document.querySelector('#pool-online-status');
const lobby = document.querySelector('#pool-online-lobby');
const actions = document.querySelector('#pool-online-actions');
const create = document.querySelector('#pool-create-room');
const form = document.querySelector('#join-room');
const input = document.querySelector('#room-code');
const join = document.querySelector('#pool-join-room');
const copy = document.querySelector('#pool-copy-link');
const close = document.querySelector('#pool-close-room');
const normalizeCode = value => value?.trim().toUpperCase() ?? '';

export function setupPoolOnline(onMode, onUpdate, onRefresh, getVariant) {
    let room = null;
    let ended = false;
    let busy = false;
    let message = '';
    let invite = '';
    let generation = 0;
    let hasState = false;

    const ready = () => room && hasState && !ended && room.connected && room.players === room.member.capacity;

    function render() {
        lobby.hidden = Boolean(room);
        actions.hidden = !room;
        create.disabled = join.disabled = input.disabled = busy;
        copy.disabled = ended;
        if (room) {
            const { code, seat } = room.member;
            const roomCode = document.createElement('strong');
            roomCode.textContent = code;
            const seatName = document.createElement('span');
            seatName.className = 'online-seat';
            seatName.textContent = `Bạn là người chơi ${seat + 1}`;
            heading.replaceChildren('Phòng ', roomCode, ' ', seatName);
            status.textContent = message || (ready() ? 'Đã đủ 2 người.' :
                room.connected && room.players < room.member.capacity ? 'Đang chờ người thứ hai vào phòng…' : 'Đang kết nối với phòng…');
        } else {
            heading.textContent = invite ? `Lời mời vào phòng ${invite}` : 'Phòng bi-a trực tuyến';
            status.textContent = message || (invite ? 'Bấm Vào phòng để thử lại.' : 'Tạo phòng hoặc nhập mã để chơi với bạn bè.');
        }
        onRefresh();
    }

    function connect(member) {
        const next = new RoomConnection(member, (moves, state) => {
            if (room !== next) return;
            message = '';
            if (state) {
                const pastMoves = hasState ? moves : [];
                hasState = true;
                onUpdate(pastMoves, state);
            }
            render();
        }, (notice, fatal, forget) => {
            if (room !== next) return;
            message = notice;
            ended = Boolean(fatal);
            if (forget) {
                forgetMember(member.code);
                next.stop();
                room = null;
                hasState = false;
                onMode(false);
            }
            render();
        });
        room = next;
        onMode(true);
        next.listen();
    }

    function route(code, push = false, member = loadMember(code)) {
        generation++;
        busy = ended = false;
        message = '';
        const previous = room;
        previous?.stop();
        room = null;
        hasState = false;
        invite = codePattern.test(code) ? code : '';
        input.value = invite;
        if (push) {
            const url = new URL(location.href);
            if (invite) url.searchParams.set('room', invite);
            else url.searchParams.delete('room');
            if (url.href !== location.href) history.pushState(null, '', url);
        }
        if (invite && member?.game === game && member.code === invite) connect(member);
        else if (previous) onMode(false);
        render();
    }

    async function open(task) {
        if (busy || room) return;
        const current = generation;
        busy = true;
        message = 'Đang kết nối…';
        render();
        try {
            const member = await task();
            saveMember(member);
            if (current === generation) route(member.code, true, member);
        } catch (error) {
            if (current === generation) {
                message = error.status === 409 ? 'Phòng này đã đủ người.' :
                    error.status ? error.message : 'Không kết nối được với phòng. Hãy thử lại.';
            }
        } finally {
            if (current === generation) {
                busy = false;
                render();
            }
        }
    }

    function readInvite() {
        const code = normalizeCode(new URL(location.href).searchParams.get('room'));
        route(code);
        if (invite && !room) void open(() => joinRoom(code, game));
    }

    create.addEventListener('click', () => open(() => createRoom(game, 2, getVariant())));
    form.addEventListener('submit', event => {
        event.preventDefault();
        const code = normalizeCode(input.value);
        if (!codePattern.test(code)) {
            message = 'Nhập mã phòng gồm 6 ký tự.';
            render();
            return;
        }
        const member = loadMember(code);
        if (member?.game === game) route(code, true, member);
        else open(() => joinRoom(code, game));
    });
    copy.addEventListener('click', async () => {
        const current = generation;
        const url = new URL(location.href);
        const copied = await copyRoomInvite(url);
        if (current !== generation) return;
        message = copied ? 'Đã sao chép liên kết mời.' : 'Liên kết mời ' + url.href;
        render();
    });
    close.addEventListener('click', () => route('', true));
    window.addEventListener('popstate', readInvite);
    window.addEventListener('pagehide', () => room?.stop());
    window.addEventListener('pageshow', event => { if (event.persisted) readInvite(); });

    return { start: readInvite, leave: () => route('', true), get room() { return room; }, get invited() { return Boolean(invite); }, ready };
}
