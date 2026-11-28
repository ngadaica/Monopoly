export class RoomError extends Error {
    constructor(status) {
        super({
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
    const headers = { 'X-CaroXO-City-Rules': '3', 'X-CaroXO-Horse-Rules': '3' };
    if (id) headers['X-CaroXO-Seat'] = id;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(endpoint + path, {
        method, headers, signal, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) throw new RoomError(response.status);
    return response.status === 204 ? null : response.json();
}

export const createRoom = (game, count) => request('', { method: 'POST', body: { game, count } });
export const joinRoom = code => request('/' + code + '/join', { method: 'POST' });
const key = code => 'hoi-ban-co.room.' + code;

export function saveMember(member) {
    try { sessionStorage.setItem(key(member.code), JSON.stringify(member)); } catch { /* Private browsing can disable storage. */ }
}

export function loadMember(code) {
    try { return JSON.parse(sessionStorage.getItem(key(code))); } catch { return null; }
}

export function forgetMember(code) {
    try { sessionStorage.removeItem(key(code)); } catch { /* Storage may be disabled. */ }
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
    }

    async listen() {
        const { signal } = this.controller;
        const { code, id } = this.member;
        while (!signal.aborted) {
            try {
                const stickersQuery = this.stickerRevision === null ? '' : '&stickerRevision=' + this.stickerRevision;
                const update = await request('/' + code + '/moves?revision=' + this.revision + '&players=' + this.players + stickersQuery, { id, signal });
                if (signal.aborted) return;
                const changed = !this.connected || this.players !== update.players || this.revision !== update.revision;
                this.players = update.players;
                this.revision = update.revision;
                this.connected = true;
                if (changed) this.onUpdate(update.moves);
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
            // Keep controls locked until listen receives this revision.
            if (revision !== this.revision) this.pending = false;
        } catch (error) {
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
