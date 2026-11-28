export function cityPoint(index) {
    if (index < 8) return [8, 8 - index];
    if (index < 16) return [16 - index, 0];
    if (index < 24) return [0, index - 16];
    return [index - 24, 8];
}
