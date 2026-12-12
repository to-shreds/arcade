import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Run the browser's move code against positions with known legal choices.
const source = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
function section(start, end) {
    const i = source.indexOf(start), j = source.indexOf(end, i);
    assert.ok(i >= 0 && j > i);
    return source.slice(i, j);
}
const {chooseCpuMove, listMovesFor, jumpsFrom, applyMoveOn} = new Function(
    section('function inside(r,c)', 'function computeLegalFor(') +
    section('function cloneBoard(', 'function cpuTurn()') +
    'return {chooseCpuMove, listMovesFor, jumpsFrom, applyMoveOn};'
)();

function position(...pieces) {
    const b = Array.from({length:8}, () => Array(8).fill(0));
    for (const [r, c, piece] of pieces) b[r][c] = piece;
    return b;
}

function rng(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32;
}

test('all five levels increase the chance of taking a winning jump', () => {
    const b = position([2, 1, -1], [1, 4, -1], [3, 2, 1]);
    const original = structuredClone(b);
    const legal = listMovesFor(b, -1);
    assert.equal(legal.length, 4);
    assert.equal(legal.filter(m => m.cap).length, 1);
    let previous = 0;
    for (let level = 1; level <= 5; level++) {
        const random = rng(421);
        let captures = 0;
        for (let i = 0; i < 500; i++) {
            const move = chooseCpuMove(b, level, null, random);
            assert.ok(legal.some(m => m.to.r === move.to.r && m.to.c === move.to.c));
            if (move.cap) captures++;
        }
        assert.deepEqual(b, original);
        assert.ok(captures > previous + 25 && captures < previous + 170, level + ' jumps ' + captures);
        previous = captures;
    }
    assert.equal(previous, 500);
});

test('jump chains respect promotion, the locked piece, and the option to stop', () => {
    const b = position([5, 2, -1], [1, 4, -1], [6, 3, 1], [6, 5, 1]);
    const first = chooseCpuMove(b, 5);
    assert.deepEqual(first.to, {r:7, c:4});
    applyMoveOn(b, first);
    assert.equal(b[7][4], -2);
    const jumps = jumpsFrom(7, 4, b);
    assert.equal(jumps.length, 1);
    assert.equal(chooseCpuMove(b, 1, first.to, () => 0.99), null);
    for (let level = 1; level <= 5; level++) {
        const random = rng(8);
        for (let i = 0; i < 10; i++) {
            const move = chooseCpuMove(b, level, first.to, random);
            if (level === 5 || move) assert.deepEqual(move, jumps[0]);
        }
    }
    applyMoveOn(b, jumps[0]);
    assert.equal(listMovesFor(b, 1).length, 0);
    assert.equal(chooseCpuMove(position([7, 0, 1]), 5), null);
});

test('seeded matches improve piece advantage against the same opponent', () => {
    const rounds = 60;
    let previous = -Infinity;
    for (let level = 1; level <= 5; level++) {
        let advantage = 0;
        for (let i = 0; i < rounds; i++) {
            const player = rng(5789 + i * 1578), cpu = rng(1264 + i * 7821);
            const b = position();
            for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
                if ((r + c) % 2) b[r][c] = r < 3 ? -1 : r > 4 ? 1 : 0;
            }
            let turn = 1, chain = null;
            // Compare at a fixed move budget so cycling kings cannot hang the test.
            for (let n = 0; n < 80; n++) {
                const legal = chain ? jumpsFrom(chain.r, chain.c, b) : listMovesFor(b, turn);
                if (!legal.length) break;
                let move;
                if (turn === 1) {
                    const captures = legal.filter(m => m.cap);
                    const pool = captures.length && player() < 0.6 ? captures : legal;
                    move = pool[Math.floor(player() * pool.length)];
                } else {
                    move = chooseCpuMove(b, level, chain, cpu);
                    if (move) {
                        assert.ok(legal.some(m => m.from.r === move.from.r && m.from.c === move.from.c &&
                            m.to.r === move.to.r && m.to.c === move.to.c));
                    } else assert.ok(chain);
                }
                if (move) applyMoveOn(b, move);
                chain = move?.cap && jumpsFrom(move.to.r, move.to.c, b).length ? move.to : null;
                if (!chain) turn = -turn;
            }
            for (const piece of b.flat()) advantage -= Math.sign(piece);
        }
        const mean = advantage / rounds;
        assert.ok(mean > previous && (level === 1 || mean - previous < 6), level + ' mean lead ' + mean);
        previous = mean;
    }
});
