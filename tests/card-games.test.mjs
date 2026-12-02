import assert from 'node:assert/strict';
import test from 'node:test';
import { cardRules, computerCardMove } from '../CaroXO/wwwroot/js/card-games.js';

const card = (number, suit) => (number - 1) * 4 + suit;
const orderedDeck = () => Array.from({ length: 52 }, (_, id) => id);
const action = (game, type, cards = [], target = null) => cardRules.play(game, type, cards, target, game.turn);

test('Tiến Lên Bắc requires matching suit and color while Nam allows mixed runs and pair bombs', () => {
    const { classifyTien: classify, beatsTien: beats } = cardRules;
    const mixedRun = [card(3, 0), card(4, 1), card(5, 2)];
    const top = classify([card(7, 0)], true);
    assert.equal(classify(mixedRun, true), null);
    assert.equal(classify(mixedRun, false).kind, 'run');
    assert.equal(classify([card(5, 1), card(5, 2)], true), null);
    assert.equal(beats(classify([card(8, 1)], true), top, true), false);
    assert.equal(beats(classify([card(8, 0)], true), top, true), true);
    assert.equal(beats(classify([card(2, 3)], true), top, true), true);
    const pairs = [3, 4, 5].flatMap(value => [card(value, 0), card(value, 1)]);
    assert.equal(beats(classify(pairs, false), classify([card(2, 3)], false), false), true);
});

test('Tiến Lên forces the opener and clears pass flags only on a new round', () => {
    const game = cardRules.newGame('tien-len-bac', 3, orderedDeck());
    const opener = game.turn;
    const opening = game.opening;
    assert.equal(action(game, 'pass'), false);
    assert.equal(action(game, 'play', [game.hands[opener].find(id => id !== opening)]), false);
    assert.equal(action(game, 'play', [opening]), true);
    assert.equal(action(game, 'pass'), true);
    assert.equal(game.passed.length, 1);
    assert.equal(action(game, 'pass'), true);
    assert.equal(game.turn, opener);
    assert.deepEqual(game.top, []);
    assert.deepEqual(game.passed, []);
});

test('Tấn covers only legally and gives the next attack to a successful defender', () => {
    const game = cardRules.newGame('tan', 2, orderedDeck());
    const attacker = game.turn;
    const defender = game.defender;
    game.hands[attacker] = [card(3, 0), card(4, 2)];
    game.hands[defender] = [card(2, 0), card(6, 0), card(8, 1)];
    assert.equal(action(game, 'attack', [card(3, 0)]), true);
    assert.equal(action(game, 'cover', [card(2, 0)], 0), false);
    assert.equal(action(game, 'cover', [card(6, 0)], 0), true);
    assert.equal(action(game, 'pass'), true);
    assert.equal(game.attacker, defender);
    assert.deepEqual(game.pairs, []);
    assert.equal(game.hands[defender].length, 8);
});

test('Phỏm requires an eaten card in a playable meld and prohibits Q–K–A', () => {
    const game = cardRules.newGame('phom', 2, orderedDeck());
    const taken = card(4, 2);
    game.hands[0] = [taken, card(8, 3)];
    game.hands[1] = [card(3, 2), card(5, 2), card(9, 0)];
    assert.equal(action(game, 'discard', [taken]), true);
    assert.equal(action(game, 'eat'), true);
    assert.equal(action(game, 'discard', [taken]), false);
    assert.equal(action(game, 'win'), true);
    assert.equal(game.result.winner, 1);
    const aroundAce = [card(12, 0), card(13, 0), card(1, 0)];
    assert.deepEqual(cardRules.bestPhom(aroundAce).melds, []);
});

test('only a viewer’s own hidden cards survive projection', () => {
    for (const [variant, { max }] of Object.entries(cardRules.variants)) {
        const game = cardRules.newGame(variant, max, orderedDeck());
        const viewer = (game.turn + 1) % max;
        const state = JSON.parse(JSON.stringify(cardRules.project(game, viewer)));
        assert.deepEqual(state.hand, game.hands[viewer]);
        assert.deepEqual(state.counts, game.hands.map(hand => hand.length));
        assert.deepEqual(state.moves, []);
        assert.equal(Object.hasOwn(state, 'hands'), false);
        assert.equal(Object.hasOwn(state, 'stock'), false);
        assert.ok(state.opening == null);
    }
});

test('medium and hard bots can finish every variant with legal moves', () => {
    function deck(seed) {
        const list = orderedDeck();
        for (let end = 51; end > 0; end--) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const at = seed % (end + 1);
            [list[at], list[end]] = [list[end], list[at]];
        }
        return list;
    }
    for (const [variant, { max }] of Object.entries(cardRules.variants)) {
        for (const level of ['medium', 'hard']) {
            for (const seats of [2, max]) {
                const game = cardRules.newGame(variant, seats, deck(105 + seats));
                while (!game.result && game.sequence < 900) {
                    const move = computerCardMove(game, level);
                    assert.ok(move, variant + ' has no legal bot move');
                    assert.equal(action(game, move.action, move.cards, move.target), true);
                }
                assert.ok(game.result, variant + ' did not finish');
            }
        }
    }
});
