import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Exercise the actual page functions without exposing an extra browser API.
const source = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
function section(start, end) {
    const i = source.indexOf(start), j = source.indexOf(end, i);
    assert.ok(i >= 0 && j > i);
    return source.slice(i, j);
}
const {bestMove, winnerInfo, findWinningSpot, validCpuDifficulty} = new Function(
    section('const wins = [', 'cpuDifficulty = validCpuDifficulty(cpuDifficulty);') +
    section('function winnerInfo(', 'function tap(i)') +
    section('function bestMove(', 'function gameSnapshot()') +
    'return {bestMove, winnerInfo, findWinningSpot, validCpuDifficulty};'
)();
const levels = ['kid', 'easy', 'normal', 'hard', 'mean'];

function rng(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32;
}

test('five selectable CPU levels keep older difficulty keys valid', () => {
    const keys = [...source.matchAll(/data-difficulty="(\w+)"/g)].map(match => match[1]);
    assert.deepEqual(keys, levels);
    for (const key of keys) assert.equal(validCpuDifficulty(key), key);
    for (const key of [undefined, 'invalid', 'toString']) assert.equal(validCpuDifficulty(key), 'normal');
});

test('each step notices more wins and blocks without changing the board', () => {
    for (const [position, target] of [['XX..O....', 2], ['OO.XX...X', 2]]) {
        const board = [...position].map(mark => mark === '.' ? '' : mark);
        const original = board.slice();
        let previous = 0;
        for (const key of levels) {
            const random = rng(472);
            let count = 0;
            for (let i = 0; i < 1000; i++) {
                const move = bestMove(board, key, random);
                assert.equal(board[move], '');
                if (move === target) count++;
            }
            assert.deepEqual(board, original);
            assert.ok(count > previous + 70 && count < previous + 330, key + ' hits ' + count);
            previous = count;
        }
        assert.equal(previous, 1000);
    }
});

test('seeded matches get harder in steps, ending with an unbeaten CPU', () => {
    // X spots most wins and some blocks, but does not plan ahead.
    const games = 240;
    let previous = 0;
    for (const key of levels) {
        let score = 0;
        for (let i = 0; i < games; i++) {
            const player = rng(5789 + i * 1578), cpu = rng(1264 + i * 7821);
            const b = Array(9).fill('');
            while (!winnerInfo(b)) {
                let j = player() < 0.7 ? findWinningSpot(b, 'X') : -1;
                if (j === -1 && player() < 0.4) j = findWinningSpot(b, 'O');
                if (j === -1) {
                    const empty = b.map((mark, k) => mark ? -1 : k).filter(k => k >= 0);
                    j = empty[Math.floor(player() * empty.length)];
                }
                b[j] = 'X';
                if (winnerInfo(b)) break;
                const move = bestMove(b, key, cpu);
                assert.equal(b[move], '');
                b[move] = 'O';
            }
            const result = winnerInfo(b).w;
            if (key === 'mean') assert.notEqual(result, 'X');
            score += result === 'O' ? 1 : result === 'D' ? 0.5 : 0;
        }
        const rate = score / games;
        assert.ok(rate > previous + 0.04 && rate < previous + 0.28, key + ' score ' + rate);
        previous = rate;
    }
});
