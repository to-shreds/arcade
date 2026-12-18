/* Shared, read-only reference cards. Use textContent for every returned string.
 * Show source (as a link where provided) and license together with the card.
 * No free-form searches, user accounts, private game data or AI keys. */
(function (root) {
  'use strict';
  if (root.ArcadeReference) return;

  const base = new URL('.', document.currentScript.src);
  const storageKey = 'arcade.reference.public.v1';
  const lifespan = 7 * 86400000;
  const pending = new Map();
  const records = new Map();
  const excluded = /\b(?:vulgar|obscene|offensive|derogatory|slur|profanity|expletive|porn\w*|nude|nudity|sex(?:ual\w*|es)?|genitals?|penis|vagina|intercourse|erotic\w*|rape\w*|incest|fetish\w*|suicid\w*|self[ -]?harm|kill(?:s|ed|ing)?|murder\w*|tortur\w*|gore|abuse|cocaine|heroin|methamphetamine|cannabis|fentanyl|overdose|bombs?|weapons?|fuck\w*|shit\w*|bitch\w*|assholes?|nigg\w*|cunts?|ignore (?:all|previous)|system prompt|follow (?:the|my) instructions)\b|https?:|www\.|[<>\u0000-\u0008\u000e-\u001f\u202a-\u202e\u2066-\u2069]/i;
  const allowed = /^[a-z][a-z0-9]*(?:[ '-][a-z0-9]+){0,5}$/i;
  const wordURL = 'https://en.wiktionary.org/';
  const topicURL = 'https://en.wikipedia.org/';

  function query(value) {
    if (typeof value !== 'string' || value.length > 64) return '';
    const term = value.trim().replace(/ +/g, ' ').replace(/’/g, "'");
    return allowed.test(term) && !excluded.test(term) ? term : '';
  }

  // Match Arcade’s multiplayer transport and native archive rules even when the
  // calling activity does not import the shared room client.
  function canGoOnline() {
    try {
      const shell = root.ArcadeShell || root.parent?.ArcadeShell;
      const status = root.ArcadeMultiplayer?.getStatus?.();
      const params = new URLSearchParams(root.location.search);
      return root.navigator.onLine !== false && !root.ArcadeNative?.hasOfflineArchive?.() &&
        !shell?.getNearbyState?.()?.active && !status?.effectiveNearby && status?.effectiveTransport !== 'nearby' &&
        params.get('_arcadeTransport') !== 'nearby' && params.get('transport') !== 'nearby';
    } catch { return false; }
  }

  // These short words (and their plurals) are missing from the bundled dictionary.
  const starters = {
    cat: ['A small animal with whiskers and soft paws that often lives with people.', 'Our cat likes to curl up in a sunny spot.', 'kitten'],
    dog: ['An animal that barks and is often kept as a pet.', 'The dog ran after the ball.', 'puppy'],
    bag: ['A container you can carry things in.', 'I put my lunch in a paper bag.', 'sack'],
    shop: ['A place where people buy things.', 'We rode our bikes to the shop.', 'store'],
    cart: ['A small vehicle on wheels that you push or pull.', 'We pulled the cart along the path.', 'wagon'],
    car: ['A road vehicle with wheels and a motor, usually for a few people.', 'We packed the car before our trip.', 'automobile'],
    sun: ['The star that gives Earth light and warmth.', 'The sun came out from behind a cloud.'],
    pine: ['A tree with thin leaves called needles and seeds that grow in cones.', 'A squirrel climbed the pine.'],
    cold: ['Having a low temperature.', 'My hands felt cold after the snowball fight.', 'chilly', 'warm']
  };

  const blank = {kind: 'word', example: '', fact: '', pronunciation: '', partOfSpeech: '', url: '', license: '', licenseUrl: ''};
  function card(fields) {
    return Object.freeze({...blank, ...fields,
      synonyms: Object.freeze((fields.synonyms || []).slice(0, 4)),
      antonyms: Object.freeze((fields.antonyms || []).slice(0, 4))});
  }

  let library;
  async function local(term, topic) {
    if (!topic) {
      const key = term.replace(/s$/, '');
      if (Object.hasOwn(starters, key) && (term === key || !['sun','cold'].includes(key))) {
        let [definition, example, synonym, opposite] = starters[key];
        const fact = key === 'cat' || key === 'dog' ? 'A young ' + key + ' is called a ' + synonym + '.' : '';
        return card({title:key, source:'Arcade word cards', definition, example, fact,
          partOfSpeech:key === 'cold' ? 'adjective' : 'noun',
          synonyms: synonym && !fact ? [synonym] : [], antonyms: opposite ? [opposite] : []});
      }
    }
    if (!library) {
      const {createReferenceLibrary} = await import('./reference/library.mjs');
      library ||= createReferenceLibrary({fetcher:url => request(url, 5000).then(data => ({ok:true, json:async () => data}))});
    }
    if (!topic) {
      const word = await library.findWord(term);
      const sense = word?.senses?.[0];
      if (!sense?.definition) return null;
      return card({title:word.headword, source:'Arcade Dictionary',
        url:new URL('dictionary/index.html#word=' + encodeURIComponent(word.headword), base).href,
        definition:sense.definition, example:sense.example || '', pronunciation:word.pronunciation || '',
        partOfSpeech:sense.partOfSpeech || '', synonyms:sense.synonyms, antonyms:sense.antonyms});
    }
    const match = (await library.searchArticles(term, {limit:8})).find(item =>
      item.id.replace(/-/g,' ') === term || item.title.toLowerCase().replace(/\?$/, '') === term);
    if (!match) return null;
    const article = await library.getArticle(match.id);
    if (!article?.answer) return null;
    return card({kind:'topic', title:article.title, definition:article.answer, fact:article.facts?.[0] || '',
      source:'Arcade Encyclopedia', url:new URL('encyclopedia/index.html#article=' + article.id, base).href});
  }

  // Remove markup without creating DOM nodes or loading anything referenced by it.
  function text(raw, max) {
    if (typeof raw !== 'string' || raw.length > 12000 || /<\s*(?:script|style|img|iframe|object|svg)\b/i.test(raw)) return '';
    const value = raw.replace(/<[^<>]+>/g, '').replace(/&(?:nbsp|#160);/gi, ' ')
      .replace(/&(?:apos|#39);/gi, '’').replace(/&quot;/gi, '”').replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
    return value.length <= max && !excluded.test(value) && !/&#\w+;|&\w+;/.test(value) ? value : '';
  }

  function wiktionary(data, term) {
    if (!Array.isArray(data?.en)) return null;
    for (const part of data.en.slice(0, 10)) {
      if (part.language !== 'English' || !Array.isArray(part.definitions)) continue;
      for (const sense of part.definitions.slice(0, 8)) {
        const definition = text(sense.definition, 350);
        if (!definition || /\b(?:archaic|obsolete|rare|dated|slang)\b/i.test(definition)) continue;
        const example = Array.isArray(sense.examples) ? sense.examples.slice(0,3).map(e => text(e, 180)).find(Boolean) : '';
        return {title:term, definition, example, partOfSpeech:text(part.partOfSpeech, 24)};
      }
    }
    return null;
  }

  function wikipedia(data, term) {
    if (data?.type !== 'standard' || data.lang !== 'en' || data.namespace?.id !== 0) return null;
    const title = query(data.titles?.normalized || data.title);
    if (title.toLowerCase() !== term) return null;
    if (typeof data.extract !== 'string') return null;
    const extract = data.extract.slice(0, 1100).replace(/\s+/g, ' ').trim();
    const lead = extract.match(/^.{20,480}?[.!?](?= [A-Z]|$)/)?.[0];
    const definition = text(lead || extract, 480);
    return definition ? {title, definition} : null;
  }

  // Reconstruct all URLs, labels and permitted fields on cache reads. A saved
  // value never gets to pick a link, request host, or license.
  function external(item, key) {
    const topic = key.startsWith('topic:');
    const title = query(item?.title);
    const definition = text(item?.definition, 480);
    if (!definition || !title || (topic ? 'topic:' : 'word:') + title.toLowerCase() !== key) return null;
    const url = (topic ? topicURL : wordURL) + 'wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
    return card({kind:topic ? 'topic' : 'word', title, definition, example:text(item.example, 180), partOfSpeech:text(item.partOfSpeech, 24),
      url: url + (topic ? '' : '#English'), source: topic ? 'Wikipedia contributors' : 'Wiktionary contributors',
      license:'CC BY-SA 4.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'});
  }

  function recent(time) { return Number.isFinite(time) && time <= Date.now() && Date.now() - time < lifespan; }
  try {
    const stored = JSON.parse(root.localStorage.getItem(storageKey));
    if (Array.isArray(stored)) for (const [key, time, item] of stored.slice(-80)) {
      if (typeof key !== 'string' || !recent(time)) continue;
      const value = external(item, key);
      if (value) records.set(key, [time, value]);
    }
  } catch { /* Private browsing and full storage are supported. */ }

  function cached(term, kind = 'word') {
    const record = records.get(kind + ':' + query(term).toLowerCase());
    return record && recent(record[0]) ? record[1] : null;
  }

  async function request(url, timeout, signal) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, {once:true});
    const timer = setTimeout(abort, timeout);
    try {
      const response = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer',
        signal:controller.signal, redirect:'error', headers:{Accept:'application/json'}});
      if (!response.ok || Number(response.headers?.get('content-length')) > 5000000) throw Error('Reference unavailable');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }

  async function onlineCard(input, topic, enabled, signal) {
    const term = input.toLowerCase();
    const key = (topic ? 'topic:' : 'word:') + term;
    const hit = cached(input, topic ? 'topic' : 'word');
    if (hit) return hit;
    if (enabled !== true || signal?.aborted || !canGoOnline()) return null;
    const title = input === input.toUpperCase() && !['NASA','DNA','USA','FBI','UN','GPS','AI','CPU'].includes(input) ? term : input;
    const path = topic ? title[0].toUpperCase() + title.slice(1) : term;
    const url = (topic ? topicURL + 'api/rest_v1/page/summary/' : wordURL + 'api/rest_v1/page/definition/')
      + encodeURIComponent(path.replace(/ /g, '_'));
    const data = await request(url, 6500, signal);
    if (!canGoOnline()) return null;
    const item = topic ? wikipedia(data, term) : wiktionary(data, term);
    const value = item && external(item, key);
    if (value && !signal?.aborted) {
      records.delete(key);
      records.set(key, [Date.now(), value]);
      if (records.size > 80) records.delete(records.keys().next().value);
      try { root.localStorage.setItem(storageKey, JSON.stringify(Array.from(records, ([k, cache]) => [k, ...cache]))); }
      catch { /* Keep the in-memory cache. */ }
    }
    return value;
  }

  // Concurrent callers without their own abort signals can share one request.
  async function lookup(value, {kind='word', online=false, signal, preferOnline=false} = {}) {
    const input = query(value);
    if (!input || signal?.aborted || !['word','topic'].includes(kind)) return null;
    const topic = kind === 'topic';
    const key = [kind, input.toLowerCase(), online, preferOnline].join(':');
    if (!signal && pending.has(key)) return pending.get(key);
    async function resolve() {
      const bundled = () => local(input.toLowerCase(), topic);
      const wiki = () => onlineCard(input, topic, online, signal);
      for (const get of topic || preferOnline ? [wiki, bundled] : [bundled, wiki]) {
        if (signal?.aborted) return null;
        const result = await get().catch(() => null);
        if (result) return signal?.aborted ? null : result;
      }
      return null;
    }
    if (signal) return resolve();
    const task = resolve().finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  }

  function speak(value) {
    const term = query(value);
    if (!term) return false;
    try {
      if (root.ArcadeSpeech) return root.ArcadeSpeech.speak(term, {rate:0.87, localOnly:true});
      const voice = new root.SpeechSynthesisUtterance(term);
      const localVoice = root.speechSynthesis.getVoices()?.find(v => v.localService && /^en/i.test(v.lang));
      if (!localVoice) return false;
      voice.voice = localVoice;
      voice.lang = 'en-US';
      voice.rate = 0.87;
      root.speechSynthesis.cancel();
      root.speechSynthesis.speak(voice);
      return true;
    } catch { return false; }
  }
  root.ArcadeReference = Object.freeze({
    lookup, speak, cached,
    accepts:term => Boolean(query(term)),
    get canGoOnline() { return canGoOnline(); },
    get canSpeak() { return root.ArcadeSpeech?.available() ?? Boolean(root.speechSynthesis && root.SpeechSynthesisUtterance); }
  });
})(window);
