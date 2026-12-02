import assert from 'node:assert/strict';
import test from 'node:test';
import { height, makeTableArt, width } from '../CaroXO/wwwroot/js/pool-table.js';

test('the pool table renders on a Canvas 2D context without roundRect', t => {
    let corners = 0;
    let feltLines = 0;
    const noop = () => {};
    const context = {
        save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
        arcTo: () => { corners++; }, arc: noop, clip: noop, stroke: noop, fill: noop,
        translate: noop, rotate: noop, fillRect: () => { feltLines++; },
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop })
    };
    const canvas = { getContext: () => context };
    const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => canvas } });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'document', original);
        else delete globalThis.document;
    });
    assert.equal(makeTableArt(), canvas);
    assert.equal(canvas.width, width);
    assert.equal(canvas.height, height);
    assert.ok(corners >= 4);
    assert.ok(feltLines > 0);
});
