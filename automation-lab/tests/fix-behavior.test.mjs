import test from 'node:test';
import assert from 'node:assert/strict';
import { fixes } from '../content/fix.mjs';
import { b, flow, op, prop, verify } from '../content/kit.mjs';
import { makeVariable, validateProject, walk } from '../core/model.mjs';

function check(number, edit, expected) {
  const fix = fixes.find(f => f.number === number);
  const p = fix.solution();
  edit(p);
  validateProject(p); // Every negative fixture must be an executable program.
  const before = JSON.stringify(p);
  const result = verify(fix, p);
  assert.equal(result.pass, expected, fix.title + ' · ' + result.message);
  assert.equal(JSON.stringify(p), before);
  return result;
}
const alternate = (n, edit) => check(n, edit, true);
const incorrect = (n, edit) => check(n, edit, false);
const text = value => b('label', { target: 'out', value });
const wait = seconds => b('wait', { seconds });
const visible = value => b('visible', { target: 'out', value });

for (const number of [6,7]) {
  test('Fix ' + number + ' rejects a correct startup gate whose switches are inert', () => {
    incorrect(number, p => { p.workflows = p.workflows.filter(w => w.trigger.type !== 'switch'); });
  });
  test('Fix ' + number + ' checks the lamp before the first switch change', () => {
    incorrect(number, p => { p.workflows = p.workflows.filter(w => w.trigger.type !== 'start'); });
  });
}

test('Either switch tests both sources and rejects overwriting the switch instead of responding to it', () => {
  for (const source of ['a','z']) {
    incorrect(6, p => { p.workflows = p.workflows.filter(w => w.trigger.source !== source); });
  }
  incorrect(6, p => {
    p.workflows.find(w => w.trigger.source === 'a').blocks.unshift(b('setSwitch', { target: 'a', value: false }));
  });
});

test('The inverted gate lets B do nothing and detects an unwanted response to B', () => {
  alternate(7, p => { p.workflows = p.workflows.filter(w => w.trigger.source !== 'z'); });
  incorrect(7, p => {
    p.workflows.find(w => w.trigger.source === 'z').blocks = [b('light', { target: 'lamp', value: true })];
  });
});

test('An equivalent De Morgan expression can control whether a lit lamp is visible', () => {
  alternate(6, p => {
    p.objects.find(o => o.id === 'lamp').props.on = true;
    p.workflows.find(w => w.trigger.type === 'manual').blocks = [b('visible', {
      target: 'lamp', value: op('NAND', op('NOT', prop('a','on')), op('NOT', prop('z','on')))
    })];
  });
});

for (const fix of fixes) {
  test('Fix ' + fix.number + ' rejects output produced only on a hidden playground object', () => {
    incorrect(fix.number, p => {
      const id = [6,7].includes(fix.number) ? 'lamp' : [12,13].includes(fix.number) ? 'clock' : 'out';
      p.objects.find(o => o.id === id).props.visible = false;
    });
  });
}

for (const number of [1,2,3,4,5,8,9,10,11,14,15]) {
  test('Fix ' + number + ' accepts visible text written with Change displayed text', () => {
    alternate(number, p => {
      for (const w of p.workflows) walk(w.blocks, block => {
        if (block.type === 'display') {
          block.type = 'label';
          block.args.value = op('join', '', block.args.value);
        }
      });
    });
  });
}

test('The repeat repair counts consecutive identical presentations individually', () => {
  for (const count of [1,2,4,5]) incorrect(3, p => { p.workflows[0].blocks[0].args.count = count; });
  alternate(3, p => {
    p.workflows[0].blocks = [text('Ready'), b('clear',{target:'out'}), wait(2), text('Ready'), text('Ready')];
  });
  alternate(3, p => {
    p.objects[0].props.text = 'Ready';
    p.workflows[0].blocks = [wait(1), text('Ready'), wait(1), text('Ready')];
  });
  incorrect(3, p => {
    p.objects[0].props.text = 'Ready';
    p.workflows[0].blocks = [wait(1), text('Ready'), wait(1), text('Ready'), wait(1), text('Ready')];
  });
});

test('A hidden intermediate label does not appear in the visible number sequence', () => {
  alternate(4, p => {
    p.workflows[0].blocks = ['1','2','3','4','5'].flatMap(value => [
      visible(false), text('Working'), text(value), wait(0.25), visible(true)
    ]);
  });
  incorrect(4, p => {
    p.workflows[0].blocks = ['1','2','3','4','5'].flatMap(value =>
      value === '2' ? [visible(false), text(value)] : [text(value), visible(true)]);
  });
});

test('An untimed count may begin with its initially visible first number', () => {
  alternate(4, p => {
    p.objects[0].props.text = '1';
    p.workflows[0].blocks = ['2','3','4','5'].flatMap(value => [wait(0.7), text(value)]);
  });
});

test('A counter must keep responding to presses after the first four', () => {
  for (const number of [1,2,11]) {
    incorrect(number, p => {
      const add = p.workflows.find(w => w.trigger.type === 'button');
      add.blocks = [b('if', { condition: op('lt', { var: 'n' }, 4) }, add.blocks)];
    });
  }
});

test('Two counters checks that the named Score changes independently of its display', () => {
  incorrect(10, p => {
    p.workflows[0].blocks = [b('display', { target: 'out',
      value: op('add', op('number', op('join', '0', prop('out','text'))), 1) })];
  });
  incorrect(10, p => {
    p.workflows[0].blocks.unshift(b('change', { variable: 'lives', amount: -1 }), b('change', { variable: 'lives', amount: 1 }));
  });
  alternate(10, p => {
    p.variables.find(v => v.role === 'n').name = 'Points';
    p.workflows[0].blocks = [b('set', { variable: 'n', value: op('add', { var: 'n' }, 1) }),
      text(op('text', { var: 'n' }))];
  });
});

test('Numeric questions accept decimal inputs on both sides of the boundary', () => {
  incorrect(5, p => { p.workflows[0].blocks[1].args.condition = op('ge', op('round',{var:'n'}), 5); });
  incorrect(8, p => { p.workflows[0].blocks[1].args.condition = op('gt', op('round',{var:'n'}), 0); });
  incorrect(9, p => { p.workflows[0].blocks[1].args.value = op('mul', op('add', op('round',{var:'n'}), 2), 3); });
});

for (const number of [12,13]) {
  test('Fix ' + number + ' distinguishes a working Start and Stop from a clock running on its own', () => {
    incorrect(number, p => { p.workflows[0].trigger = {type:'start'}; });
    incorrect(number, p => {
      p.objects.find(o => o.id === 'clock').props.duration = 1.5;
      p.workflows = p.workflows.filter(w => w.trigger.source !== 'halt');
    });
    alternate(number, p => { p.workflows.find(w => w.trigger.source === 'halt').blocks[0].args.action = 'pause'; });
  });
}

test('Ticks continue until Stop and keep an exact one-second cadence', () => {
  incorrect(14, p => {
    const loop = p.workflows[0].blocks[0];
    loop.type = 'repeat';
    loop.args = {count:4};
  });
  incorrect(14, p => { p.workflows[0].blocks[0].body[1].args.seconds = 1.025; });
  alternate(14, p => {
    p.objects[0].props.text = 'Tick';
    p.workflows = [flow('clock', 'Tick on each second', {type:'interval',seconds:1}, [
      visible(false), text('Tick'), visible(true)
    ])];
  });
});

test('The event exchange needs real Begin and Reply listeners as well as a Start broadcast', () => {
  incorrect(15, p => {
    p.workflows[0].blocks.push(...p.workflows[1].blocks, ...p.workflows[2].blocks);
    p.workflows.length = 1;
  });
  incorrect(15, p => { p.workflows[0].blocks = [b('call', {workflow:'begin'})]; });
  incorrect(15, p => { p.workflows[1].blocks = [b('call', {workflow:'reply'})]; });
  incorrect(15, p => { p.workflows[2].blocks.push(text('Heard')); });
  incorrect(15, p => {
    p.variables.push(makeVariable('First reply', 'boolean', true, 'first'));
    p.workflows[0].blocks.unshift(text('Heard'));
    p.workflows[2].blocks = [b('if', { condition: {var:'first'} },
      [b('set', { variable: 'first', value: false })], [text('Heard')])];
  });
  alternate(15, p => {
    p.workflows[2].blocks = [b('send', { name: 'Show receipt', value: '' })];
    p.workflows.push(flow('receipt', 'Receipt', { type: 'custom', name: 'Show receipt' },
      [visible(false), text('Heard'), wait(0.25), visible(true)]));
  });
});
