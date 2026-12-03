export class RoomError extends Error {
    constructor(status) {
        super({
            400: 'Nước đi này không hợp lệ.',
            401: 'Không xác thực được tài khoản Windows hiện tại. Hãy mở trò chơi bằng trình duyệt công ty hoặc liên hệ IT kiểm tra quyền truy cập.',
            403: 'Thông tin chỗ ngồi đã hết hiệu lực.',
            404: 'Không tìm thấy phòng hoặc phòng đã hết hạn.',
            409: 'Phòng đã đủ người hoặc vừa có thay đổi.',
            412: 'Trò chơi đã cập nhật luật. Hãy tải lại trang.',
            429: 'Chờ một chút rồi gửi sticker tiếp nhé.',
            422: 'Phòng đã đạt giới hạn lượt chơi.',
            503: 'Máy chủ đang có quá nhiều phòng.'
        }[status] || 'Không kết nối được với máy chủ.');
        this.status = status;
    }
}

const endpoint = document.querySelector('#online-panel').dataset.endpoint;

async function request(path, { method = 'GET', body, id, signal } = {}) {
    const headers = {
        'X-CaroXO-City-Rules': '12', 'X-CaroXO-Horse-Rules': '3', 'X-CaroXO-Duel-Rules': '1', 'X-CaroXO-Chess-Clock': '2',
        'X-CaroXO-Card-Rules': '1', 'X-CaroXO-Pool-Rules': '2'
    };
    if (id) headers['X-CaroXO-Seat'] = id;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(endpoint + path, {
        method, headers, signal, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) throw new RoomError(response.status);
    return response.status === 204 ? null : response.json();
}

export const createRoom = (game, count, poolVariant) => request('', { method: 'POST', body: { game, count, poolVariant } });
export const joinRoom = (code, game) => request('/' + code + '/join' + (game ? '?game=' + encodeURIComponent(game) : ''), { method: 'POST' });
const key = code => 'hoi-ban-co.room.' + code;
const roomMembers = new Map();

export function saveMember(member) {
    roomMembers.set(member.code, member);
    try { sessionStorage.setItem(key(member.code), JSON.stringify(member)); } catch { /* Private browsing can disable storage. */ }
}

export function loadMember(code) {
    if (roomMembers.has(code)) return roomMembers.get(code);
    try { return JSON.parse(sessionStorage.getItem(key(code))); } catch { return null; }
}

export function forgetMember(code) {
    roomMembers.delete(code);
    try { sessionStorage.removeItem(key(code)); } catch { /* Storage may be disabled. */ }
}

export async function copyRoomInvite(url) {
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(url.href);
            return true;
        } catch { /* Try the selection-based clipboard on this browser. */ }
    }
    const previous = document.activeElement;
    const field = document.createElement('textarea');
    field.value = url.href;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;';
    document.body.append(field);
    try {
        field.select();
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        field.remove();
        if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    }
}

export class RoomConnection {
    constructor(member, onUpdate, onStatus, onStickers) {
        this.member = member;
        this.onUpdate = onUpdate;
        this.onStatus = onStatus;
        this.onStickers = onStickers;
        this.stickerRevision = null;
        this.controller = new AbortController();
        this.revision = 0;
        this.players = 0;
        this.pending = false;
        this.connected = false;
        this.chessWakeAt = null;
        this.chessClock = null;
        this.cardView = null;
        this.city = null;
    }

    async listen() {
        const { signal } = this.controller;
        const { code, id } = this.member;
        while (!signal.aborted) {
            try {
                const stickersQuery = this.stickerRevision === null ? '' : '&stickerRevision=' + this.stickerRevision;
                const chessQuery = this.chessWakeAt === null ? '' : '&chessWakeAt=' + this.chessWakeAt;
                const update = await request('/' + code + '/moves?revision=' + this.revision + '&players=' + this.players +
                    stickersQuery + chessQuery, { id, signal });
                if (signal.aborted) return;
                const changed = !this.connected || this.players !== update.players || this.revision !== update.revision;
                if (this.revision !== update.revision) this.pending = false;
                this.players = update.players;
                this.revision = update.revision;
                this.connected = true;
                this.cardView = update.cardView ?? null;
                if (update.city) {
                    this.city = { ...this.city, ...update.city, observedAt: performance.now() };
                }
                if (update.chessClock) this.chessClock = { ...update.chessClock, observedAt: performance.now() };
                if (changed || update.chessClock) this.onUpdate(update.moves, update.poolState);
                this.stickerRevision = update.stickerRevision ?? null;
                if (update.stickers?.length) this.onStickers?.(update.stickers);
            } catch (error) {
                if (signal.aborted) return;
                this.connected = false;
                this.stickerRevision = null;
                if ([401, 403, 404, 412].includes(error.status)) {
                    this.onStatus(error.message, true, [403, 404].includes(error.status));
                    return;
                }
                this.onStatus('Đang kết nối lại với phòng…');
                await new Promise(resolve => setTimeout(resolve, 1250));
            }
        }
    }

    chessNow() {
        if (!this.chessClock) return null;
        return this.chessClock.serverTime + (performance.now() - this.chessClock.observedAt);
    }

    async send(type, data) {
        if (this.pending || !this.connected || this.players < this.member.capacity) return;
        const { code, id } = this.member;
        const revision = this.revision;
        this.pending = true;
        this.onStatus('');
        try {
            await request('/' + code + '/moves', {
                method: 'POST', body: { type, data, revision }, id, signal: this.controller.signal
            });
            // The poll clears pending when this move's revision arrives.
        } catch (error) {
            if (revision !== this.revision) return;
            this.pending = false;
            if (!this.controller.signal.aborted) this.onStatus(error.status ? error.message : 'Không gửi được nước đi. Hãy thử lại.');
        }
    }

    sendSticker(stickerId) {
        const { code, id } = this.member;
        return request('/' + code + '/stickers', {
            method: 'POST', body: { stickerId }, id, signal: this.controller.signal
        });
    }

    stop() { this.controller.abort(); }
}
