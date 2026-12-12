import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const source = html.slice(html.indexOf('const dotsSkills ='), html.indexOf('function cpuStep()'));
const choose = Function(source + '\nreturn chooseCpuMove;')();
const matrix = (rows,cols) => Array.from({length:rows}, () => Array(cols).fill(0));
function seeded(seed){
    return () => ((seed = (Math.imul(1664525,seed)+1013904223) >>> 0) / 2**32);
}

// Independent scoring and a fixed opponent. It spots most three-sided boxes
// and otherwise draws a random line. The CPU always moves second.
function play(rows,cols,level,seed,attention=0.9,defense=0){
    const random = seeded(seed), H = matrix(rows+1,cols), V = matrix(rows,cols+1);
    const sides = Array(rows*cols).fill(0), moves = [], scores = [0,0,0];
    function add(type,r,c,adjacent){ moves.push({type,r,c,adjacent:adjacent.filter(i=>i>=0)}); }
    for(let r=0;r<=rows;r++) for(let c=0;c<cols;c++)
        add('H',r,c,[(r-1)*cols+c,r<rows?r*cols+c:-1]);
    for(let r=0;r<rows;r++) for(let c=0;c<=cols;c++)
        add('V',r,c,[c?r*cols+c-1:-1,c<cols?r*cols+c:-1]);
    const pick = a => a[Math.floor(random()*a.length)];
    let player = 1;
    while(moves.length){
        let move;
        if(player===2){
            const edge = choose(level,H,V,random);
            move = moves.find(m=>m.type===edge.type && m.r===edge.r && m.c===edge.c);
            assert.ok(move,'CPU chose an available edge');
        }else{
            const captures = moves.filter(m=>m.adjacent.some(i=>sides[i]===3));
            if(captures.length && random() < attention) move=pick(captures);
            if(!captures.length && defense && random() < defense){
                const safe = moves.filter(m=>m.adjacent.every(i=>sides[i]<2));
                if(safe.length) move=pick(safe);
            }
            if(!move) move=pick(moves);
        }
        const {type,r,c,adjacent} = move, grid = type==='H'?H:V;
        assert.equal(grid[r][c],0);
        grid[r][c]=player;
        moves.splice(moves.indexOf(move),1);
        const points = adjacent.filter(i=>++sides[i]===4).length;
        scores[player]+=points;
        if(!points) player=3-player;
    }
    assert.equal(choose(level,H,V,random),null);
    assert.equal(scores[1]+scores[2],rows*cols);
    return scores[2];
}

test('Dots uses gradual steps on the 49-box board, including levels 1 and 2', () => {
    const means = [];
    for(let level=1;level<=10;level++){
        let total=0;
        for(let i=1;i<=120;i++) total+=play(7,7,level,i*9319);
        means.push(total/120);
    }
    console.log('CPU boxes out of 49:',means.map(n=>n.toFixed(1)).join(', '));
    for(let i=1;i<means.length;i++){
        assert.ok(means[i]>means[i-1], 'level '+(i+1)+' is stronger');
        assert.ok(means[i]-means[i-1]<8, 'no large step at level '+(i+1));
    }
    assert.ok(means[1]-means[0]<5);
    assert.ok(means[9]>32);
});

test('all sizes play to completion, including forced lines and doubles', () => {
    for(const [rows,cols] of [[1,1],[4,4],[9,9],[12,7]]){
        for(let level=1;level<=10;level++) play(rows,cols,level,level*17);
    }
    const H=[[1,1],[1,1]], V=[[2,0,2]];
    const before=JSON.stringify([H,V]);
    assert.deepEqual(choose(10,H,V),{type:'V',r:0,c:1});
    assert.equal(JSON.stringify([H,V]),before);
});
