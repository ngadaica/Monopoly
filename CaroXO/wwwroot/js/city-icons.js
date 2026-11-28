const shapes = {
    land: '<path d="m3 16 9-5 9 5-9 5-9-5Zm0-4 9-5 9 5m-9-5V3m0 0h6l-2 2 2 2h-6"/>',
    house: '<path d="m3 11 9-7 9 7M5.5 10v10h13V10M10 20v-6h4v6"/>',
    hotel: '<path d="M5 21V4h14v17M3 21h18M10 21v-4h4v4M9 8h1m4 0h1m-6 4h1m4 0h1"/>',
    build: '<path d="m5 20 8-8m-4-5 3-3 5 5-3 3m-5-5 5 5m2-4 3-3 2 2-3 3"/>',
    hat: '<path d="m3 15 9-10 9 10c-5 4-13 4-18 0Zm4 3 2 2m8-2-2 2"/>',
    scooter: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17h6l3-7h3l1 7M13 6h4l1 4M4 11h6l2 6"/>',
    boat: '<path d="M12 4v12M12 5l6 8h-6m0-6-5 6h5M3 17h18l-3 4H6l-3-4Z"/>',
    kite: '<path d="m12 2 8 7-8 8-8-8 8-7Zm0 0v15m0 0c0 3 5 2 5 5"/>',
    chance: '<path d="m12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3Zm6 15h4m-2-2v4"/>',
    post: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    transit: '<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 10h14M8 21l2-3m6 3-2-3m-5-4h.01m6 0h.01"/>',
    service: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
    start: '<path d="M4 12h15m-5-5 5 5-5 5M4 6v12"/>',
    tax: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6m-6 4h3"/>',
    jail: '<path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M12 14v3"/>',
    park: '<path d="M12 21v-4M5 17h14l-4-5h3l-6-9-6 9h3l-4 5Z"/>'
};

export const cityPlayerPieces = ['hat', 'scooter', 'boat', 'kite'];

export function cityIcon(kind) {
    return '<svg class="city-icon" data-icon="' + kind + '" aria-hidden="true" viewBox="0 0 24 24" fill="none" ' +
        'stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + shapes[kind] + '</svg>';
}

const cityArtSource = new URL('../assets/pho-viet-assets.svg', import.meta.url).href;

export function cityArt(kind) {
    const size = kind === 'district' ? '240 143' : '40 36';
    return '<svg class="city-asset city-asset-' + kind + '" viewBox="0 0 ' + size + '" aria-hidden="true">' +
        '<use href="' + cityArtSource + '#' + kind + '"></use></svg>';
}
