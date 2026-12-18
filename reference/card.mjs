// Reusable in a game, the Dictionary and the Encyclopedia. A submitted search
// stays on the device unless the player explicitly requests the named source.
function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function button(label, handler) {
  const item = node('button', label, document.body.classList.contains('reference-app') ? 'reference-control' : 'arcade-btn compact');
  item.type = 'button';
  item.addEventListener('click', handler);
  return item;
}

function credit(label, href) {
  const item = node('a', label);
  if (!href) return label;
  const url = new URL(href, location.href);
  if (url.origin !== location.origin && !['https://en.wikipedia.org','https://en.wiktionary.org','https://creativecommons.org'].includes(url.origin)) return label;
  item.href = url.href;
  item.target = '_blank';
  item.rel = 'noreferrer noopener';
  return item;
}

function details(container, card) {
  container.append(node('p', card.definition));
  if (card.example) container.append(node('p', '“' + card.example + '”', 'definition-example'));
  for (const [label, words] of [['Similar words', card.synonyms], ['Opposites', card.antonyms]]) {
    if (!words?.length) continue;
    const list = node('p');
    list.append(node('strong', label), ' · ' + words.join(', '));
    container.append(list);
  }
  if (card.fact) container.append(node('p', card.fact));
}

export function renderCard(container, card, {ai = true, signal} = {}) {
  const ref = window.ArcadeReference;
  const frame = node('div', '', 'word-card');
  container.replaceChildren(frame);
  if (!card) {
    frame.textContent = 'No entry found.';
    return;
  }
  frame.append(node('h3', card.title));
  const meta = [card.partOfSpeech, card.pronunciation].filter(Boolean);
  if (meta.length) frame.append(node('p', meta.join(' · '), 'reference-note'));
  details(frame, card);
  const attribution = node('small', '', 'word-source');
  attribution.append(credit(card.source, card.url));
  if (card.license) attribution.append(' · ', credit(card.license, card.licenseUrl));
  const actions = node('div', '', 'reference-actions');
  const feedback = node('div', '', 'word-explanation');
  feedback.setAttribute('role', 'status');
  frame.append(attribution, actions, feedback);
  if (card.kind !== 'topic' && ref?.canSpeak) {
    const hear = button('Hear word', () => {
      if (!ref.speak(card.title)) hear.textContent = 'Voice unavailable';
    });
    actions.append(hear);
  }
  if (!ai || !ref?.canGoOnline) return;
  const explain = button('Explain with AI', async () => {
    explain.disabled = true;
    feedback.textContent = 'Asking the tutor…';
    try {
      const coach = await import('../arcade-coach.mjs');
      if (signal?.aborted || !frame.isConnected) return;
      if (!ref.canGoOnline || !coach.available()) {
        feedback.textContent = ref.canGoOnline ? 'The AI tutor needs a linked Arcade device.' : 'The AI tutor is offline.';
        return;
      }
      const result = await coach.ask('simplify', {term:card.title, text:card.definition, kind:card.kind || 'word'}, {signal});
      if (signal?.aborted || !frame.isConnected) return;
      if (!result) throw Error();
      feedback.replaceChildren(node('strong', 'AI explanation'));
      details(feedback, result);
      explain.hidden = true;
    } catch {
      feedback.textContent = 'The tutor is unavailable right now.';
    } finally {
      explain.disabled = false;
    }
  });
  actions.append(explain);
}

export function lookupButton(term, kind = 'word', options = {}) {
  const ref = window.ArcadeReference;
  const panel = node('div', '', 'reference-lookup');
  if (kind === 'topic') term = term.replace(/^(?:what|who) (?:is|are) (?:an? |the )?/i, '').replace(/\?$/, '');
  if (!ref?.accepts(term)) return panel;
  if (!ref.canGoOnline) {
    const saved = ref.cached(term, kind);
    if (saved) renderCard(panel, saved, {...options, ai:false});
    else panel.append(node('small', 'Online lookup is unavailable offline or in Nearby play.', 'reference-note'));
    return panel;
  }
  const source = kind === 'topic' ? 'Wikipedia' : 'Wiktionary';
  const status = node('div', '', 'reference-note');
  status.setAttribute('role', 'status');
  const action = button('Look up “' + term + '” on ' + source, async () => {
    if (!ref.canGoOnline) {
      status.textContent = 'Online lookup is unavailable right now.';
      return;
    }
    action.disabled = true;
    status.textContent = 'Checking ' + source + '…';
    const card = await ref.lookup(term, {kind, preferOnline:true, online:true, signal:options.signal});
    if (options.signal?.aborted || !panel.isConnected) return;
    if (!card?.license) {
      status.textContent = 'No matching ' + source + ' entry is available right now.';
      action.disabled = false;
      return;
    }
    renderCard(panel, card, options);
    options.onCard?.(card);
    const heading = panel.querySelector('h3');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  });
  panel.append(action, status);
  return panel;
}
