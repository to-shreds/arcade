import * as Practice from '../tanks/practice.js';
const $ = (id) => document.getElementById(id),
  stage = $('game');
const names = {
  dots: ['🟨', 'Dots', 'Double box'],
  tanks: ['🎯', 'Tank Tactics', 'Dial it in'],
  typing: ['⌨️', 'Typing', 'Find the letter'],
  maze: ['🏁', 'Maze', 'Race my route'],
  memory: ['🧠', 'Memory', 'One team'],
  time: ['🕒', 'Time', 'Five more minutes'],
  'make-10': ['🃏', 'Make 10', 'Clear the table'],
  'build-my-joke': ['🎤', 'Build My Joke', 'Pass the punchline'],
};
const ids = Object.keys(names);

let current,
  seq = 0,
  cleanup = () => {};
const embedded = window.parent !== window;
const direct = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
function leave() {
  if (embedded && (direct || !current))
    parent.postMessage('arcade-quick-close', location.origin === 'null' ? '*' : location.origin);
  else if (current) run(null);
}
function run(key) {
  const last = current;
  cleanup();
  cleanup = () => {};
  seq++;
  current = key;
  $('menu').hidden = !!key;
  $('reset').hidden = stage.hidden = !key;
  $('leave').hidden = !key && !embedded;
  $('leave').textContent = embedded && (direct || !key) ? (direct ? '‹ Back' : '⌂ Arcade') : '‹ Games';
  $('name').textContent = key ? names[key][2] : 'Quick games';
  stage.replaceChildren();
  stage.className = 'game ' + (key || '');
  if (key) rounds[key]();
  if (!key && last)
    $('pick')
      .querySelector('[data-k="' + last + '"]')
      .focus();
  else if (key) $('name').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
$('leave').onclick = leave;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    leave();
  }
});
$('pick').innerHTML = ids
  .map(
    (k) =>
      '<button data-k="' +
      k +
      '"><span aria-hidden="true">' +
      names[k][0] +
      '</span><strong>' +
      names[k][1] +
      '<small>' +
      names[k][2] +
      '</small></strong></button>',
  )
  .join('');
for (let b of $('pick').children) b.onclick = () => run(b.dataset.k);
$('reset').onclick = () => run(current);
const rounds = {},
  msg = (s, style = '') => {
    $('status').textContent = s;
    $('status').className = 'status ' + style;
  },
  statusBox = '<div id="status" class="status" role="status"></div>';
function later(f, n) {
  let token = seq;
  setTimeout(() => {
    if (token === seq) f();
  }, n);
}
function shuffle(arr) {
  let a = arr.slice();
  for (let i = a.length - 1; i; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function keyboard(handler) {
  const f = (e) => {
    if (!e.altKey && !e.metaKey && !e.ctrlKey && !e.repeat && handler(e.key)) e.preventDefault();
  };
  document.addEventListener('keydown', f);
  cleanup = () => document.removeEventListener('keydown', f);
}
rounds.dots = () => {
  const layouts = [
    ['v1', 'h4', 'v3', 'v4', 'h5', 'v5'],
    ['h2', 'h3', 'v5', 'h5', 'v2'],
    ['v1', 'v4'],
    ['h2', 'h3'],
  ];
  const goal = [2, 2, 4, 4],
    moves = [1, 1, 2, 2],
    cells = [
      ['h0', 'v0', 'h2', 'v1'],
      ['h1', 'v1', 'h3', 'v2'],
      ['v3', 'h2', 'v4', 'h4'],
      ['v4', 'h3', 'v5', 'h5'],
    ];
  let level = 0,
    missing,
    played,
    locked,
    rotation = 0;
  // After each set, turn each puzzle a quarter turn. Keep the same orientation on retry.
  function turn(edge) {
    let out = edge;
    for (let i = 0; i < rotation; i++) {
      const n = Number(out[1]);
      out =
        out[0] === 'h'
          ? 'v' + (3 * (n % 2) + 2 - Math.floor(n / 2))
          : 'h' + (2 * (n % 3) + 1 - Math.floor(n / 3));
    }
    return out;
  }
  stage.innerHTML =
    '<div class="row spread"><span class="badge" id="goal"></span><small id="puzzle"></small></div><p class="note">Tap a dashed line to fill it. Close all four sides of a box to score.</p><div class="mid"><div class="dboard" id="dboard"></div></div>' +
    statusBox +
    '<div class="group"><button id="again">Try again</button><button class="primary" id="next" disabled>Next board</button></div>';
  const board = $('dboard'),
    count = () => cells.filter((l) => l.every((k) => !missing.includes(k))).length;
  function draw() {
    let s = '';
    for (let i = 0; i < 4; i++) {
      let won = cells[i].every((k) => !missing.includes(k));
      s +=
        '<div class="box ' +
        (won ? 'won' : '') +
        '" style="left:' +
        (25 + (i % 2) * 50) +
        '%;top:' +
        (25 + Math.floor(i / 2) * 50) +
        '%">' +
        (won ? '★' : '') +
        '</div>';
    }
    for (let i = 0; i < 6; i++)
      for (let h of [true, false]) {
        let id = (h ? 'h' : 'v') + i,
          r = Math.floor(i / (h ? 2 : 3)),
          c = i % (h ? 2 : 3),
          free = missing.includes(id);
        s +=
          '<button data-id="' +
          id +
          '" class="edge ' +
          (h ? 'x' : 'y') +
          (played.includes(id) ? ' taken' : '') +
          '" aria-label="' +
          (h ? 'Across' : 'Down') +
          ' from row ' +
          (r + 1) +
          ' column ' +
          (c + 1) +
          '" ' +
          (free ? '' : 'disabled') +
          ' style="left:' +
          (c + (h ? 0.5 : 0)) * 50 +
          '%;top:' +
          (r + (h ? 0 : 0.5)) * 50 +
          '%"></button>';
      }
    for (let i = 0; i < 9; i++)
      s += '<div class="dot" style="left:' + 50 * (i % 3) + '%;top:' + 50 * Math.floor(i / 3) + '%"></div>';
    board.innerHTML = s;
    for (let b of board.querySelectorAll('button:not(:disabled)')) {
      const k = b.dataset.id;
      function preview(on) {
        if (locked) return;
        cells.forEach((c, i) =>
          board.children[i].classList.toggle(
            'look',
            on && c.includes(k) && c.every((x) => x === k || !missing.includes(x)),
          ),
        );
      }
      b.onpointerdown = b.onfocus = () => preview(true);
      b.onpointercancel = b.onblur = b.onpointerleave = () => preview(false);
      b.onclick = () => {
        if (locked) return;
        let before = count();
        played.push(k);
        missing = missing.filter((x) => x !== k);
        let score = count(),
          win = score === goal[level];
        locked = win || played.length >= moves[level] || score - before < 2;
        draw();
        if (locked) {
          for (let b of board.querySelectorAll('button:not(:disabled)')) {
            b.setAttribute('aria-disabled', 'true');
            b.tabIndex = -1;
            b.style.cursor = 'default';
          }
        }
        if (win) {
          msg(score + ' boxes! The shared line counts on both sides.', 'good');
          $('next').disabled = false;
        } else if (locked) {
          msg('Try a gap that closes two boxes.', 'bad');
          $('again').focus({ preventScroll: true });
        } else msg('Two boxes! Go again.', 'good');
      };
    }
  }
  function start() {
    missing = layouts[level].map(turn);
    played = [];
    locked = false;
    $('puzzle').textContent = 'Board ' + (level + 1) + ' / 4';
    $('goal').textContent = [
      '2 boxes in 1 move',
      'Find the other double',
      '4 boxes in 2 moves',
      '4 boxes in 2 moves',
    ][level];
    $('next').textContent = level === 3 ? 'Play again' : 'Next board';
    $('next').disabled = true;
    msg('Hold a gap to see what it closes.');
    draw();
  }
  $('again').onclick = start;
  $('next').onclick = () => {
    level = (level + 1) % 4;
    if (!level) rotation = (rotation + 1) % 4;
    start();
  };
  start();
};
let record = null;
rounds.memory = () => {
  let deck,
    turn,
    show,
    busy,
    won,
    attempts,
    round = 0;
  stage.innerHTML =
    '<p class="note">Two players, one score. Swap after every two cards. How few turns can you use together?</p><div class="row spread"><strong id="who" aria-live="polite"></strong><small id="pairs"></small></div><div class="stream"><i id="bar"></i></div><div class="twins" id="deck"></div>' +
    statusBox +
    '<div class="row spread"><span class="fine" id="best"></span><button id="rematch" class="primary" hidden>Beat our best</button></div>';
  function paint() {
    const done = won.size === 8;
    stage.dataset.turn = done ? 'win' : turn ? 'orange' : 'blue';
    $('who').textContent = done ? '⭐ Team win' : turn === 0 ? '🔵 Blue’s turn' : '🧡 Orange’s turn';
    $('pairs').textContent = won.size / 2 + ' / 4 pairs · ' + attempts + (attempts === 1 ? ' try' : ' tries');
    $('bar').style.width = won.size * 12.5 + '%';
    $('best').textContent = record
      ? 'Best together · ' + record + ' tries'
      : 'Both players share every pair.';
    for (let [i, b] of [...$('deck').children].entries()) {
      let matched = won.has(i),
        up = show.includes(i) || matched;
      b.className = matched ? 'pair' : up ? 'up' : '';
      b.disabled = matched;
      b.textContent = up ? deck[i] : '✦';
      b.setAttribute('aria-label', 'Card ' + (i + 1) + (up ? ' ' + deck[i] : ' hidden'));
    }
  }
  function pick(i) {
    if (busy || won.has(i) || show.includes(i)) return;
    show.push(i);
    if (show.length === 1) {
      paint();
      msg('Pick one more.');
      return;
    }
    attempts++;
    busy = true;
    let good = deck[i] === deck[show[0]];
    if (good) for (const n of show) won.add(n);
    let done = won.size === 8,
      old = record;
    if (done) {
      record = Math.min(attempts, record || 99);
      $('rematch').hidden = false;
    }
    paint();
    msg(
      done
        ? (old && attempts < old ? 'New team best! ' : 'You did it! ') + attempts + ' turns together.'
        : good
          ? 'A match for the team!'
          : 'Remember those two.',
      good ? 'good' : '',
    );
    if (!done)
      later(
        () => {
          show = [];
          turn = 1 - turn;
          busy = false;
          paint();
          msg('Pass to ' + (turn ? '🧡 Orange' : '🔵 Blue') + '.');
        },
        good ? 670 : 1080,
      );
  }
  function start() {
    const faces = shuffle(['🍉', '🦀', '🦉', '🍋', '🦋', '🦄', '🎈', '🌵', '🐟', '🚀', '🏀', '🍕']).slice(
      0,
      4,
    );
    deck = shuffle([...faces, ...faces]);
    show = [];
    turn = round++ % 2;
    busy = false;
    won = new Set();
    attempts = 0;
    $('rematch').hidden = true;
    $('deck').style.gridTemplateColumns = 'repeat(4,1fr)';
    $('deck').replaceChildren(
      ...deck.map((v, i) => {
        let b = document.createElement('button');
        b.onclick = () => pick(i);
        return b;
      }),
    );
    paint();
    msg('Find a pair for the team.');
  }
  $('rematch').onclick = start;
  start();
};
rounds.typing = () => {
  const words = [
    ['🐈', 'CAT'],
    ['🌞', 'SUN'],
    ['🐟', 'FISH'],
    ['🐸', 'FROG'],
    ['🚀', 'ROCKET'],
    ['🐶', 'DOG'],
    ['🍎', 'APPLE'],
    ['🦉', 'OWL'],
    ['🐳', 'WHALE'],
    ['⭐', 'STAR'],
    ['🍕', 'PIZZA'],
    ['🦀', 'CRAB'],
    ['🚂', 'TRAIN'],
    ['🐝', 'BEE'],
    ['🌙', 'MOON'],
    ['🎸', 'GUITAR'],
  ];
  let i = 0,
    pos = 0,
    glow = true;
  stage.innerHTML =
    '<div class="row spread"><span class="badge" id="tyLabel"></span><button class="small" id="glow"></button></div><button id="pic" aria-label="Show the next key"></button><div class="typeWord" id="word"></div><div id="letters"></div>' +
    statusBox +
    '<div class="group"><button id="redo">Try without help</button><button class="primary" id="next">Next picture</button></div>';
  for (let row of ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']) {
    let line = document.createElement('div');
    line.className = 'keys';
    for (let c of row) {
      let b = document.createElement('button');
      b.textContent = c;
      b.id = 'key' + c;
      b.onclick = () => press(c);
      line.append(b);
    }
    $('letters').append(line);
  }
  function paint() {
    let [emoji, w] = words[i];
    $('pic').textContent = emoji;
    $('tyLabel').textContent = 'Picture ' + (i + 1) + ' / ' + words.length;
    $('word').innerHTML = Array.from(
      w,
      (c, j) =>
        '<span class="' +
        (j < pos ? 'on' : j === pos ? 'next' : '') +
        '">' +
        (j < pos || glow ? c : '·') +
        '</span>',
    ).join('');
    $('glow').textContent = glow ? 'Hints on' : 'Hints off';
    $('glow').setAttribute('aria-pressed', glow);
    for (let b of $('letters').querySelectorAll('button'))
      b.classList.toggle('lit', glow && b.textContent === w[pos]);
    $('redo').textContent = glow ? 'Try without help' : 'Try with help';
    msg(
      pos === w.length
        ? '⭐ ' + w + '! You typed it.'
        : glow
          ? 'Tap the glowing letter.'
          : 'Tap the picture for a clue.',
      pos === w.length ? 'good' : '',
    );
  }
  function press(c) {
    let w = words[i][1];
    if (pos === w.length) return;
    if (c === w[pos]) {
      pos++;
      paint();
    } else {
      let b = $('key' + c);
      b.classList.add('shake');
      later(() => b.classList.remove('shake'), 250);
      msg('Try another key. Your letters are safe.');
    }
  }
  $('pic').onclick = () => {
    glow = true;
    paint();
  };
  $('glow').onclick = () => {
    glow = !glow;
    paint();
  };
  $('redo').onclick = () => {
    glow = !glow;
    pos = 0;
    paint();
  };
  $('next').onclick = () => {
    i = (i + 1) % words.length;
    pos = 0;
    glow = true;
    paint();
  };
  keyboard((k) => {
    if (!/^[a-z]$/i.test(k)) return false;
    press(k.toUpperCase());
    return true;
  });
  paint();
};
rounds['make-10'] = () => {
  let hand,
    selected,
    gone,
    groups,
    ix = 0;
  const deals = [
    [3, 7, 8, 4, 5, 3],
    [2, 4, 9, 7, 6, 2],
    [8, 4, 3, 7, 6, 2],
    [1, 9, 8, 7, 2, 3],
    [5, 5, 7, 3, 6, 4],
    [3, 3, 4, 9, 9, 2],
    [1, 2, 7, 5, 7, 8],
    [8, 1, 1, 6, 6, 8],
    [4, 4, 2, 9, 6, 5],
    [2, 3, 5, 8, 8, 4],
  ];
  stage.innerHTML =
    '<p class="note">Clear six cards in two groups. Each group must make 10 or 20.</p><div class="mid"><div class="row spread"><span id="add"></span><b id="sum"></b></div><div class="ticks" id="ticks"></div><div id="gap" class="badge"></div></div><div id="hand" class="twins" style="margin:12px 0"></div><div class="group"><button id="undo">Undo</button><button id="collect" class="primary" style="flex:2">Collect</button></div>' +
    statusBox;
  function paint() {
    let sum = selected.reduce((v, i) => v + hand[i], 0),
      ready = sum === 10 || sum === 20,
      finished = groups.length === 2;
    $('sum').textContent = 'Sum ' + sum;
    $('add').textContent = selected.map((i) => hand[i]).join(' + ') || 'Pick cards';
    $('gap').textContent = finished
      ? 'All six collected!'
      : ready
        ? 'Ready to collect'
        : sum > 20
          ? 'Save a card for the other group.'
          : 10 - (sum % 10) + ' more makes ' + (sum < 10 ? 10 : 20);
    $('ticks').innerHTML = Array.from(
      { length: 10 },
      (_, j) => '<i class="' + (j < (ready ? 10 : sum % 10) ? 'yes' : '') + '"></i>',
    ).join('');
    $('collect').disabled = !ready && !finished;
    $('collect').textContent = finished
      ? 'Next hand'
      : ready
        ? 'Collect · +' + selected.length + ' points'
        : 'Collect';
    $('undo').disabled = !groups.length && !selected.length;
    for (let [i, b] of [...$('hand').children].entries()) {
      b.textContent = gone.includes(i) ? '✓' : hand[i];
      b.disabled = gone.includes(i);
      b.setAttribute('aria-pressed', selected.includes(i));
    }
    msg(
      finished
        ? 'Excellent! You made ' + groups[0].sum + ' and ' + groups[1].sum + '.'
        : groups.length
          ? 'One group left.'
          : 'Tap a selected card to put it back.',
      finished ? 'good' : '',
    );
  }
  function start() {
    hand = shuffle(deals[ix]);
    gone = [];
    selected = [];
    groups = [];
    $('hand').replaceChildren(
      ...hand.map((n, i) => {
        let b = document.createElement('button');
        b.onclick = () => {
          selected = selected.includes(i) ? selected.filter((j) => j !== i) : selected.concat(i);
          paint();
        };
        return b;
      }),
    );
    paint();
  }
  $('collect').onclick = () => {
    if (groups.length === 2) {
      ix = (ix + 1) % deals.length;
      start();
      return;
    }
    groups.push({ ids: selected.slice(), sum: selected.reduce((a, v) => a + hand[v], 0) });
    gone.push(...selected);
    selected = [];
    paint();
  };
  $('undo').onclick = () => {
    if (selected.length) selected.pop();
    else if (groups.length) {
      let g = groups.pop();
      gone = gone.filter((i) => !g.ids.includes(i));
    }
    paint();
  };
  start();
};
rounds['build-my-joke'] = () => {
  const a = [
    [
      'the class hamster',
      'a talking toilet',
      'a very polite dragon',
      'a banana in sunglasses',
      'a sleepy astronaut',
      'a penguin in roller skates',
      'a very small tornado',
      'a dinosaur in pajamas',
    ],
    [
      'get sent to the principal',
      'run for mayor',
      'hide in the fridge',
      'bring a suitcase to the pool',
      'order 100 pancakes',
      'put a wig on the moon',
      'take a sandwich to the dentist',
      'bring a ladder to school',
    ],
    [
      'Because the goldfish dared it.',
      'Because that’s where the missing sock was.',
      'Because somebody said the homework was optional.',
      'Because it was the only way to stop the hiccups.',
      'Because nobody had explained what a Tuesday was.',
      'Because the instructions were upside down.',
      'Because it was opposite day.',
      'Because the dog had already tried it.',
    ],
  ];
  let pick = a.map((list) => Math.floor(Math.random() * list.length)),
    phase = 0;
  function setup() {
    return 'Why did ' + a[0][pick[0]] + ' ' + a[1][pick[1]] + '?';
  }
  function part(j) {
    return (
      '<button class="lineChoice" data-part="' +
      j +
      '"><div><span>' +
      ['Who', 'Did what', 'Punchline'][j] +
      '</span><strong>' +
      a[j][pick[j]] +
      '</strong></div></button>'
    );
  }
  function show() {
    stage.innerHTML =
      '<div class="row spread"><span class="badge">' +
      ['1 · Make a setup', '2 · Pass the phone', '3 · Pick a punchline', 'The big reveal'][phase] +
      '</span><small>Two players</small></div>' +
      (phase === 0
        ? '<p class="note">Tap either part to swap it. Keep the one you like.</p>' +
          part(0) +
          part(1) +
          '<div class="mid">' +
          setup() +
          '</div>'
        : phase === 1
          ? '<div class="mid">Your turn, comedian!<p class="note">Hand the phone to the next player. The setup is hidden until they’re ready.</p></div>'
          : phase === 2
            ? '<p class="note">Tap the ending to try another one.</p><div class="mid">' +
              setup() +
              '</div>' +
              part(2)
            : '<div class="mid">' +
              setup() +
              '<div style="margin-top:16px;color:var(--gold)">' +
              a[2][pick[2]] +
              '</div></div>') +
      '<div class="group">' +
      (phase === 3 ? '<button id="newLine">New ending</button>' : '') +
      '<button id="continue" class="primary">' +
      ['Pass it on', 'I’m ready', 'Tell the joke', 'Another joke'][phase] +
      '</button></div>';
    stage.querySelectorAll('[data-part]').forEach(
      (b) =>
        (b.onclick = () => {
          let n = +b.dataset.part;
          pick[n] = (pick[n] + 1) % a[n].length;
          show();
          stage.querySelector('[data-part="' + n + '"]').focus({ preventScroll: true });
        }),
    );
    if (phase === 3)
      $('newLine').onclick = () => {
        pick[2] = (pick[2] + 1) % a[2].length;
        show();
        $('newLine').focus();
      };
    $('continue').onclick = () => {
      phase = (phase + 1) % 4;
      if (!phase) pick = pick.map((n, i) => (n + 1) % a[i].length);
      show();
      stage.querySelector('button').focus();
    };
  }
  show();
};
rounds.time = () => {
  let idx = 0,
    minutes = 175,
    start = 175,
    goal = 185,
    marks = false,
    answered = false;
  const tasks = [
      [175, 10],
      [510, 15],
      [715, 10],
      [55, 5],
    ],
    stamp = (t) => (Math.floor(t / 60) % 12 || 12) + ':' + String(t % 60).padStart(2, '0');
  function pt(a, r) {
    return [150 + Math.sin((a * Math.PI) / 180) * r, 150 - Math.cos((a * Math.PI) / 180) * r];
  }
  function draw() {
    let s = '<circle cx="150" cy="150" r="130" fill="#edf4fa" stroke="#6188a6" stroke-width="3"/>';
    function hand(a, r, w, c) {
      let [x, y] = pt(a, r);
      return (
        '<line x1="150" y1="150" x2="' +
        x +
        '" y2="' +
        y +
        '" stroke="' +
        c +
        '" stroke-linecap="round" stroke-width="' +
        w +
        '"/>'
      );
    }
    for (let i = 0; i < 60; i++) {
      let [x, y] = pt(i * 6, 122),
        [u, v] = pt(i * 6, i % 5 ? 118 : 113);
      s +=
        '<path d="M' +
        x +
        ' ' +
        y +
        ' L' +
        u +
        ' ' +
        v +
        '" stroke="#52697e" stroke-width="' +
        (i % 5 ? 1 : 3) +
        '"/>';
    }
    for (let i = 1; i <= 12; i++) {
      let [x, y] = pt(i * 30, 94);
      s +=
        '<text x="' +
        x +
        '" y="' +
        (y + 7) +
        '" font-size="20" text-anchor="middle" fill="#12223a" font-weight="650">' +
        i +
        '</text>';
    }
    s +=
      hand(minutes * 0.5, 59, 10, '#13243d') +
      hand(minutes * 6, 106, 6, '#127ebf') +
      '<circle cx="150" cy="150" r="7" fill="#12304a"/>';
    $('clock').innerHTML = '<svg viewBox="0 0 300 300" aria-hidden="true">' + s + '</svg>';
    if (marks)
      for (let j = 0; j < 12; j++) {
        let [x, y] = pt(j * 30, 131),
          b = document.createElement('button');
        b.className = 'part';
        b.style.left = x / 3 + '%';
        b.style.top = y / 3 + '%';
        b.textContent = String(j * 5).padStart(2, '0');
        b.ariaLabel = j * 5 + ' minutes';
        b.onclick = (ev) => {
          ev.stopPropagation();
          msg('The ' + (j || 12) + ' means ' + j * 5 + ' minutes. Use +5 to move the hand.');
        };
        $('clock').append(b);
      }
    $('clock').setAttribute('aria-label', 'Clock showing ' + stamp(minutes) + '. Tap for minute marks.');
    $('mark').textContent = marks ? 'Hide minutes' : 'Show minutes';
    $('back').disabled = minutes <= start || answered;
    $('more').disabled = minutes >= start + 30 || answered;
  }
  function begin() {
    [start] = tasks[idx];
    minutes = start;
    goal = start + tasks[idx][1];
    marks = false;
    answered = false;
    stage.innerHTML =
      '<p class="note">The long blue hand counts minutes. Tap the clock to see minutes.</p><div class="row spread"><strong id="task">Move ' +
      stamp(start) +
      ' ahead ' +
      (goal - start) +
      ' minutes.</strong><small>' +
      (idx + 1) +
      ' / 4</small></div><div id="clock" role="group"></div><div class="group"><button id="back">−5 min</button><button id="mark" style="flex:1.6;padding:5px">Show minutes</button><button id="more">+5 min</button></div>' +
      statusBox +
      '<button class="full primary" id="check">Check the clock</button>';
    function step(v) {
      minutes += v;
      draw();
      msg('You moved ' + (minutes - start) + ' minutes forward.');
    }
    $('more').onclick = () => step(5);
    $('back').onclick = () => step(-5);
    $('clock').onclick = $('mark').onclick = () => {
      marks = !marks;
      draw();
    };
    $('check').onclick = () => {
      if (answered) {
        idx = (idx + 1) % tasks.length;
        if (idx === 0)
          for (let t = 0; t < tasks.length; t++)
            tasks[t] = [5 * Math.floor(Math.random() * 144), 5 * (t + 1)];
        begin();
        return;
      }
      if (goal === minutes) {
        answered = true;
        msg('Yes! ' + stamp(start) + ' plus ' + (goal - start) + ' minutes is ' + stamp(goal) + '.', 'good');
        $('check').textContent = idx === tasks.length - 1 ? 'Play again' : 'Next clock';
        draw();
      } else {
        marks = true;
        draw();
        msg(
          minutes < goal
            ? 'Keep going. Blue moves five minutes per number.'
            : 'Too far. Move the blue hand back a step.',
          'bad',
        );
      }
    };
    draw();
    msg('Start at ' + stamp(start) + '. Use +5 to move time forward.');
  }
  begin();
};
rounds.maze = () => {
  let size = 6,
    edges,
    record = [],
    track = [],
    mode,
    cell = 0,
    down;
  const side = 600,
    dirs = [
      [-1, 0],
      [0, -1],
      [1, 0],
      [0, 1],
    ];
  function create() {
    const n = size * size;
    edges = Array.from({ length: n }, () => []);
    let seen = new Set([0]),
      stack = [0];
    while (stack.length) {
      let a = stack.at(-1),
        x = a % size,
        y = Math.floor(a / size);
      let choices = shuffle(dirs)
        .map(([i, j]) => [x + i, y + j])
        .filter(([xx, yy]) => xx >= 0 && xx < size && yy >= 0 && yy < size && !seen.has(yy * size + xx));
      if (!choices.length) {
        stack.pop();
        continue;
      }
      let [xx, yy] = choices[0],
        b = yy * size + xx;
      edges[a].push(b);
      edges[b].push(a);
      seen.add(b);
      stack.push(b);
    }
    record = [];
    track = [0];
    cell = 0;
  }
  function draw() {
    const ctx = $('mazeBoard').getContext('2d'),
      w = side / size;
    ctx.fillStyle = '#0a1323';
    ctx.fillRect(0, 0, side, side);
    ctx.beginPath();
    function center(t) {
      return [w * ((t % size) + 0.5), w * (Math.floor(t / size) + 0.5)];
    }
    for (let i = 0; i < size * size; i++) {
      let x = (i % size) * w,
        y = Math.floor(i / size) * w;
      if (!edges[i].includes(i + 1)) {
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + w, y + w);
      }
      if (!edges[i].includes(i + size)) {
        ctx.moveTo(x, y + w);
        ctx.lineTo(x + w, y + w);
      }
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#9fb6d1';
    ctx.lineCap = 'round';
    ctx.rect(0, 0, side, side);
    ctx.stroke();
    function dot(i, c, r) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(...center(i), r * w, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i of track) dot(i, '#327771', 0.065);
    ctx.fillStyle = '#ffd258';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = Math.round(w * 0.8) + 'px sans-serif';
    ctx.fillText('★', ...center(size * size - 1));
    if (record.length) {
      ctx.beginPath();
      ctx.arc(...center(record[Math.min(track.length - 1, record.length - 1)]), w * 0.36, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#c499ff';
      ctx.stroke();
    }
    dot(cell, '#64f1bf', 0.24);
    $('steps').textContent =
      track.length - 1 + ' steps' + (record.length ? ' · Last route ' + (record.length - 1) : '');
  }
  function move(key) {
    if (mode !== 'run') return;
    let [a, b] = dirs[key],
      dest = cell + a + size * b;
    if (!edges[cell].includes(dest)) {
      msg('A wall! Try another direction.');
      return;
    }
    cell = dest;
    track.push(cell);
    draw();
    if (cell === size * size - 1) {
      mode = 'finish';
      let prev = record.length,
        newBest = prev && prev > track.length;
      msg(
        (!prev
          ? 'You found the star!'
          : newBest
            ? 'You beat your route by ' + (prev - track.length) + ' steps!'
            : track.length === prev
              ? 'A tie! Same number of steps.'
              : 'You made it. Try a shorter route.') +
          ' ' +
          (track.length - 1) +
          ' steps.',
        'good',
      );
      $('launch').textContent = 'Race my route';
      $('launch').hidden = false;
      $('arrows').hidden = true;
      $('fresh').hidden = false;
    } else msg(record.length ? 'The purple ring retraces your last run.' : 'Walk to the gold star.');
  }
  stage.innerHTML =
    '<div class="choose" id="sizes"></div><div class="row spread"><strong style="color:var(--mint)">● You</strong><small id="steps"></small></div><canvas width="600" height="600" id="mazeBoard" aria-label="Maze with green start and gold finish"></canvas><div class="group" id="arrows" hidden></div>' +
    statusBox +
    '<div class="group"><button class="primary" id="launch">Start maze</button><button id="fresh" hidden>New maze</button></div>';
  function choose(n) {
    mode = 'choose';
    size = n;
    create();
    draw();
    $('launch').hidden = false;
    $('launch').textContent = 'Start ' + n + ' × ' + n;
    $('sizes').hidden = false;
    $('arrows').hidden = true;
    $('fresh').hidden = true;
    msg('Choose a size. Press Start when you’re ready.');
    for (let b of $('sizes').children) b.setAttribute('aria-pressed', n === +b.dataset.n);
  }
  for (let [n, t] of [
    [6, 'Easy'],
    [8, 'Medium'],
    [10, 'Hard'],
  ]) {
    let b = document.createElement('button');
    b.dataset.n = n;
    b.innerHTML = t + '<span>' + n + ' × ' + n + '</span>';
    b.onclick = () => choose(n);
    $('sizes').append(b);
  }
  for (let [j, v] of [...'←↑→↓'].entries()) {
    let b = document.createElement('button');
    b.textContent = v;
    b.ariaLabel = ['Left', 'Up', 'Right', 'Down'][j];
    b.onclick = () => move(j);
    $('arrows').append(b);
  }
  $('launch').onclick = () => {
    if (mode === 'finish') record = track.slice();
    track = [0];
    cell = 0;
    mode = 'run';
    $('sizes').hidden = true;
    $('launch').hidden = true;
    $('fresh').hidden = false;
    $('arrows').hidden = false;
    draw();
    msg(
      record.length
        ? 'Move one step to advance the purple ring.'
        : 'Swipe or use the arrows. Reach the star.',
    );
  };
  $('fresh').onclick = () => choose(size);
  keyboard((k) => {
    let d = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(k);
    if (d < 0 || mode !== 'run') return false;
    move(d);
    return true;
  });
  $('mazeBoard').onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  $('mazeBoard').onpointerup = (e) => {
    if (!down) return;
    let x = e.clientX - down[0],
      y = e.clientY - down[1];
    down = null;
    if (Math.max(Math.abs(x), Math.abs(y)) > 9)
      move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 2 : 0) : y > 0 ? 3 : 1);
  };
  choose(6);
};
rounds.tanks = () => {
  let field,
    challenge,
    shot = null,
    attempt = 0,
    round = 0,
    active = false,
    won = false,
    frame = 0;
  const targets = [670, 810, 560];
  stage.innerHTML =
    '<p class="note">Angle locked at 55°. Get over the ridge and score a hit. Change only power. The hill resets after every shot.</p><div class="row spread"><span class="badge" id="range"></span><small id="tries">0 shots</small></div><canvas id="field" width="1000" height="515" aria-label="Blue tank left of a hill, red target on the right"></canvas><div class="row spread"><strong id="watts"></strong><small id="prior"></small></div><div class="power"><button id="minus" aria-label="Less power">−</button><input aria-label="Power" id="level" type="range" min="28" max="55" value="34"><button id="plus" aria-label="More power">+</button></div><button class="primary full" id="fire">Fire</button>' +
    statusBox +
    '<small>A blast near the target can score a hit.</small>';
  const ctx = $('field').getContext('2d'),
    val = () => +$('level').value;
  function paint(progress) {
    let bg = ctx.createLinearGradient(0, 0, 0, 515);
    bg.addColorStop(0, '#101a3e');
    bg.addColorStop(1, '#326283');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1000, 515);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = '#accaffaf';
      ctx.fillRect((i * 191 + 7) % 998, (i * 307 + 9) % 270, 3, 3);
    }
    ctx.beginPath();
    ctx.moveTo(0, 515);
    field.terrain.forEach((y, i) => ctx.lineTo((i * 1000) / (field.terrain.length - 1), y));
    ctx.lineTo(1000, 515);
    ctx.fillStyle = '#213a3c';
    ctx.fill();
    ctx.strokeStyle = '#72e8a9';
    ctx.lineWidth = 6;
    ctx.stroke();
    function circle(x, y, r, c) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    }
    field.tanks.forEach((t, i) => {
      let c = i ? '#ff848f' : '#76ceff';
      ctx.fillStyle = c;
      ctx.fillRect(t.x - 16, t.y - 12, 32, 12);
      circle(t.x, t.y - 14, 9, c);
      let ang = ((i ? 125 : 55) * Math.PI) / 180;
      ctx.strokeStyle = c;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y - 15);
      ctx.lineTo(t.x + 23 * Math.cos(ang), t.y - 15 - 23 * Math.sin(ang));
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = c;
      ctx.font = 'bold 31px system-ui';
      ctx.fillText(i ? 'Target' : 'You', t.x, 460);
      if (i) {
        ctx.strokeStyle = c;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(t.x - 13, t.y - 56);
        ctx.lineTo(t.x, t.y - 42);
        ctx.lineTo(t.x + 13, t.y - 56);
        ctx.stroke();
      }
    });
    if (!shot) return;
    let pts = shot.paths[0].points,
      last = pts.at(-1),
      tick = last[2] * progress;
    ctx.strokeStyle = '#ffdd88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.setLineDash([6, 9]);
    let x = pts[0][0],
      y = pts[0][1];
    ctx.moveTo(x, y);
    for (let i = 1; i < pts.length; i++) {
      let p = pts[i],
        prev = pts[i - 1],
        ratio = Math.min(1, (tick - prev[2]) / Math.max(0.001, p[2] - prev[2]));
      if (tick >= p[2]) ratio = 1;
      x = prev[0] + (p[0] - prev[0]) * ratio;
      y = prev[1] + (p[1] - prev[1]) * ratio;
      ctx.lineTo(x, y);
      if (tick < p[2]) break;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    circle(x, y, progress === 1 ? 14 : 9, '#ffdc67');
    if (progress === 1) {
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = won ? '#7bffc2' : '#ffdc67';
      ctx.stroke();
    }
  }
  function controls() {
    $('watts').textContent = 'Power ' + val() + '%';
    $('level').disabled = active || won;
    $('minus').disabled = active || won || val() === 28;
    $('plus').disabled = active || won || val() === 55;
    $('tries').textContent = attempt + ' shot' + (attempt === 1 ? '' : 's');
    $('fire').disabled = active;
    $('fire').textContent = active
      ? 'In flight…'
      : won
        ? round === 2
          ? 'Play again'
          : 'Next target'
        : 'Fire';
  }
  function start() {
    won = false;
    shot = null;
    challenge = { ...Practice.CHALLENGES[0], target: targets[round] };
    field = Practice.practiceField(challenge);
    $('prior').textContent = '';
    $('range').textContent = 'Target ' + (round + 1) + ' / 3';
    paint(0);
    controls();
    msg(round ? 'The target moved. Try a new power.' : 'Try the first shot at 34%.');
  }
  $('level').oninput = controls;
  for (let [id, step] of [
    ['minus', -1],
    ['plus', 1],
  ])
    $(id).onclick = () => {
      $('level').value = val() + step;
      controls();
    };
  $('fire').onclick = () => {
    if (active) return;
    if (won) {
      round = (round + 1) % 3;
      if (!round) {
        attempt = 0;
        $('level').value = 34;
      }
      start();
      return;
    }
    let power = val();
    shot = Practice.firePractice(field, { weaponId: 'cannonball', angle: 55, power }, challenge).after
      .lastShot;
    active = true;
    attempt++;
    controls();
    msg('Watch the landing.');
    const origin = performance.now(),
      duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 1350;
    function fly(now) {
      const f = Math.min(1, Math.max(0, (now - origin) / duration));
      if (f < 1) {
        paint(f);
        frame = requestAnimationFrame(fly);
        return;
      }
      active = false;
      won = Practice.challengeHit(challenge, shot);
      paint(1);
      let [x, y] = shot.paths[0].points.at(-1),
        delta = (x - challenge.target) / 30;
      const d = Math.round(Math.abs(delta));
      $('prior').textContent = 'Last shot ' + power + '%';
      if (won)
        msg(
          round === 2
            ? 'All three targets in ' + attempt + ' shots!'
            : 'Hit! You scored ' + shot.scoreGain[0] + ' points.',
          'good',
        );
      else if (y < 395 && x < 440) msg('Hit the ridge. Give it more power.');
      else
        msg(
          (delta < 0 ? 'Short' : 'Long') +
            ' by about ' +
            d +
            ' tank widths. Try ' +
            (delta < 0 ? 'more' : 'less') +
            ' power.',
        );
      controls();
    }
    frame = requestAnimationFrame(fly);
  };
  cleanup = () => cancelAnimationFrame(frame);
  start();
};

run(direct);
