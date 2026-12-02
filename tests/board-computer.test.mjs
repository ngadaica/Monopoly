import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseCaroMove, chooseHorseMove, chooseCityAction } from '../CaroXO/wwwroot/js/board-computer.js';
import { newCaro, playCaro } from '../CaroXO/wwwroot/js/caro.js';
import { newHorse, legalHorses, horseFinish } from '../CaroXO/wwwroot/js/horse.js';
import { newCity, manageCity, settleCity, tradeCity, bidCity } from '../CaroXO/wwwroot/js/city.js';

test('Caro computer wins or blocks using the exact-five rule without changing the board during search', () => {
    const game = newCaro();
    game.player = 'O';
    for (const cell of [107, 108, 109, 110]) game.cells[cell] = 'X';
    game.cells[106] = 'O';
    const before = structuredClone(game);
    for (const level of ['medium', 'hard']) assert.equal(chooseCaroMove(game, level), 111);
    assert.equal(game.cells[chooseCaroMove(game, 'easy')], '');
    assert.deepEqual(game, before);
    game.cells[111] = 'O';
    for (const cell of [123, 124, 125, 126]) game.cells[cell] = 'O';
    assert.equal(playCaro(game, chooseCaroMove(game, 'hard')), true);
    assert.equal(game.result, 'O');
});

test('hard Horse computer avoids an opponent capture when a safer move is available', () => {
    const game = newHorse(2);
    game.turn = 1;
    game.die = 1;
    game.phase = 'choose';
    game.horses = [[33, -1, -1, -1], [8, 2, horseFinish, horseFinish]];
    const before = structuredClone(game);
    assert.ok(legalHorses(game).includes(chooseHorseMove(game, 'easy')));
    assert.equal(chooseHorseMove(game, 'medium'), 0);
    assert.equal(chooseHorseMove(game, 'hard'), 1);
    assert.deepEqual(game, before);
});

test('City computer bids as the current bidder and liquidates assets before paying debt', () => {
    for (const level of ['easy', 'medium', 'hard']) {
        const game = newCity(2);
        game.phase = 'auction';
        game.auction = { index: 1, current: 1, leader: null, bid: 0, bidders: [0, 1] };
        const bid = chooseCityAction(game, level);
        assert.deepEqual(bid, { type: 'bid', data: { value: 10 } });
        assert.equal(bidCity(game, bid.data.value), true);
        assert.equal(game.auction.leader, 1);

        game.turn = 1;
        game.phase = 'debt';
        game.debt = { amount: 50, creditor: 0, resume: 'end' };
        game.players[1].cash = 20;
        game.lots[1].owner = 1;
        const mortgage = chooseCityAction(game, level);
        assert.equal(mortgage.type, 'manage');
        assert.equal(manageCity(game, mortgage.data.index, mortgage.data.value), true);
        assert.equal(chooseCityAction(game, level).type, 'settle');
        assert.equal(settleCity(game), true);
    }
});

test('City computer reviews trade offers from the recipient seat', () => {
    const game = newCity(2);
    const offer = { partner: 1, cash: 100, lot: -1, receiveCash: 10, receiveLot: -1 };
    assert.equal(chooseCityAction(game, 'hard', offer).data.value, 1);
    assert.equal(chooseCityAction(game, 'hard', { ...offer, receiveCash: 200 }).data.value, 0);
    assert.equal(tradeCity(game, offer), true);
    assert.equal(game.players[1].cash, 1590);
});
