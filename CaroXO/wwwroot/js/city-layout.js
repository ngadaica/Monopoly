import { cityTiles } from './city.js?v=6';

export const citySideLength = cityTiles.length / 4;

export function cityPoint(index) {
    const offset = index % citySideLength;
    const side = Math.floor(index / citySideLength);
    if (side === 0) return [citySideLength, citySideLength - offset];
    if (side === 1) return [citySideLength - offset, 0];
    if (side === 2) return [0, offset];
    return [offset, citySideLength];
}

export function cityMovement(travel, seat, position, target) {
    const legs = travel?.filter(leg => leg.seat === seat);
    const length = cityTiles.length;
    if (!legs?.length || legs[0].from !== position || legs.at(-1).to !== target) {
        return position === target ? [] : [{ index: target, hop: .34 }];
    }
    return legs.flatMap(({ from, to, distance }) => {
        if (distance === null) return [{ index: to, hop: .84 }];
        return Array.from({ length: Math.abs(distance) }, (_, step) => ({
            index: ((from + (step + 1) * Math.sign(distance)) % length + length) % length,
            hop: .19
        }));
    });
}
