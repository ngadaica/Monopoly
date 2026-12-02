// Entries follow the character IDs in city-roguelite.js.
export const cityCharacterArt = [
    { model: 'tycoon', x: '1%', y: '0%' },
    { model: 'architect', x: '34%',  y: '0%' },
    { model: 'gambler', x: '65%', y: '0%' },
    { model: 'banker', x: '98%', y: '0%' },
    { model: 'thief', x: '5%', y: '81%' },
    { model: 'mage', x: '48%', y: '81%' },
    { model: 'arsonist', x: '91%', y: '81%' },
    { model: 'ghost', portrait: 'ghost-portrait.jpg' }
];

export function cityPortraitStyle(id) {
    const art = cityCharacterArt[id];
    if (art?.portrait) return '--portrait-image:url("' + new URL('../assets/city-characters/' + art.portrait, import.meta.url).href +
        '");--portrait-size:cover;--portrait-x:50%;--portrait-y:50%';
    return art ? '--portrait-x:' + art.x + ';--portrait-y:' + art.y : '';
}
