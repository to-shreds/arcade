(function(){
  'use strict';

  if(window.ArcadeSave) return;

  // Shared start-screen pieces (Online multiplayer button, Play button):
  // arcade-theme.css sits beside this script.
  (function linkArcadeTheme(){
    try{
      if(document.querySelector('link[data-arcade-theme]')) return;
      var script = document.currentScript;
      if(!script || !script.src) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL('arcade-theme.css', script.src).href;
      link.setAttribute('data-arcade-theme', '');
      (document.head || document.documentElement).appendChild(link);
    }catch(_){}
  })();

  // Online multiplayer sits behind one button on a start screen. The button
  // carries data-online-toggle and aria-controls naming a hidden panel with
  // the room options. A saved or open room inside the panel, marked
  // data-online-active, opens it by itself so a room is never hidden.
  // data-more-toggle works the same way for a start screen's extra options.
  (function installOnlineDisclosure(){
    function panelFor(button){
      var id = button.getAttribute('aria-controls');
      return id ? document.getElementById(id) : null;
    }
    function setOpen(button, open){
      var panel = panelFor(button);
      if(!panel) return;
      panel.hidden = !open;
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
      if(open){ try{ panel.scrollIntoView({block:'nearest'}); }catch(_){} }
    }
    document.addEventListener('click', function(event){
      var button = event.target && event.target.closest ? event.target.closest('[data-online-toggle],[data-more-toggle]') : null;
      if(!button) return;
      event.preventDefault();
      setOpen(button, button.getAttribute('aria-expanded') !== 'true');
    });
    function watch(){
      Array.prototype.forEach.call(document.querySelectorAll('[data-online-toggle],[data-more-toggle]'), function(button){
        var panel = panelFor(button);
        if(!panel || panel.__arcadeOnlineWatched) return;
        panel.__arcadeOnlineWatched = true;
        function sync(){
          var active = Array.prototype.some.call(panel.querySelectorAll('[data-online-active]'), function(el){
            return !el.hidden && el.style.display !== 'none';
          });
          if(active && panel.hidden) panel.hidden = false;
          button.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
        }
        new MutationObserver(sync).observe(panel, {subtree:true, attributes:true, attributeFilter:['hidden', 'style']});
        sync();
      });
    }
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, {once:true});
    else watch();
  })();

  // Where online play is one value of a start screen's play-mode select, the
  // select keeps that value hidden and one button switches to it and back:
  // data-online-select names the select, data-online-value the online value
  // and data-online-panel the room controls the game shows for that value.
  (function installOnlineModeButtons(){
    function parts(button){
      return {
        select: document.getElementById(button.getAttribute('data-online-select')),
        value: button.getAttribute('data-online-value') || 'network',
        panel: document.getElementById(button.getAttribute('data-online-panel'))
      };
    }
    function sync(button){
      var p = parts(button);
      if(!p.select) return;
      var online = p.select.value === p.value;
      button.textContent = online ? 'Play on this device instead' : 'Online multiplayer';
      button.classList.toggle('arcade-online-button', !online);
      button.classList.toggle('arcade-local-button', online);
      button.setAttribute('aria-pressed', online ? 'true' : 'false');
    }
    document.addEventListener('click', function(event){
      var button = event.target && event.target.closest ? event.target.closest('[data-online-select]') : null;
      if(!button) return;
      var p = parts(button);
      if(!p.select) return;
      event.preventDefault();
      var toOnline = p.select.value !== p.value;
      var local = Array.prototype.find.call(p.select.options, function(option){ return option.value !== p.value; });
      p.select.value = toOnline ? p.value : (button.__arcadeLocalValue || (local && local.value) || '');
      if(!toOnline) button.__arcadeLocalValue = '';
      p.select.dispatchEvent(new Event('change', {bubbles:true}));
      sync(button);
      if(toOnline && p.panel){ try{ p.panel.scrollIntoView({block:'nearest'}); }catch(_){} }
    });
    function watch(){
      Array.prototype.forEach.call(document.querySelectorAll('[data-online-select]'), function(button){
        var p = parts(button);
        if(!p.select || button.__arcadeOnlineWatched) return;
        button.__arcadeOnlineWatched = true;
        p.select.addEventListener('change', function(){
          if(p.select.value !== p.value) button.__arcadeLocalValue = p.select.value;
          sync(button);
        });
        // A game can switch to its online value itself (a join link, a saved room).
        if(p.panel) new MutationObserver(function(){ sync(button); }).observe(p.panel, {attributes:true, attributeFilter:['hidden']});
        sync(button);
      });
    }
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, {once:true});
    else watch();
  })();

  var DB_NAME = 'arcade-autosaves';
  var DB_VERSION = 1;
  var STORE_NAME = 'saves';
  var REGISTRY_KEY = 'arcade.autosave.registry.v1';
  var FALLBACK_PREFIX = 'arcade.autosave.data.v1.';
  var adapter = null;
  var currentEntry = null;
  var saveTimer = 0;
  var intervalTimer = 0;
  var restoring = false;
  var externalSession = false;
  var decisionPending = false;
  var sessionEngaged = false;
  var dirty = false;
  var saving = false;
  var saveChain = Promise.resolve();
  var ui = null;

  function now(){ return Date.now(); }
  function clone(value){
    if(value === undefined) return value;
    return JSON.parse(JSON.stringify(value));
  }
  function safeCall(fn, fallback){
    try{
      var value = typeof fn === 'function' ? fn() : fn;
      return value === undefined ? fallback : value;
    }catch(_){ return fallback; }
  }
  function deriveId(){
    var parts = location.pathname.split('/').filter(Boolean);
    if(/\.html?$/i.test(parts[parts.length - 1])) parts.pop();
    return (parts[parts.length - 1] || document.title || 'item')
      .replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
  }
  function readRegistry(){
    try{
      var parsed = JSON.parse(localStorage.getItem(REGISTRY_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    }catch(_){ return {}; }
  }
  function writeRegistry(registry){
    try{ localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry)); }catch(_){}
  }
  function setRegistryEntry(entry){
    var registry = readRegistry();
    if(entry){
      if(savedTime(registry[entry.id]) > savedTime(entry)) return;
      registry[entry.id] = {
        id: entry.id,
        title: entry.title,
        updatedAt: entry.updatedAt,
        version: entry.version,
        summary: entry.summary || ''
      };
    }else if(adapter){
      delete registry[adapter.id];
    }
    writeRegistry(registry);
  }

  function openDb(){
    return new Promise(function(resolve, reject){
      if(!window.indexedDB){ reject(new Error('IndexedDB unavailable')); return; }
      var request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function(){
        var db = request.result;
        if(!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, {keyPath:'id'});
      };
      request.onsuccess = function(){ resolve(request.result); };
      request.onerror = function(){ reject(request.error || new Error('Could not open save storage')); };
    });
  }
  function idbRequest(mode, action){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, mode);
        var store = tx.objectStore(STORE_NAME);
        var request;
        try{ request = action(store); }
        catch(error){ db.close(); reject(error); return; }
        tx.oncomplete = function(){ db.close(); resolve(request && request.result); };
        tx.onerror = function(){ var error = tx.error || new Error('Save storage failed'); db.close(); reject(error); };
        tx.onabort = tx.onerror;
      });
    });
  }
  function savedTime(entry){
    var value = entry && Number(entry.updatedAt);
    return Number.isSafeInteger(value) && value > 0 && value < Number.MAX_SAFE_INTEGER ? value : 0;
  }
  function saveTime(id){
    // Sequential saves from two tabs may share the same millisecond.
    return Math.max(now(), savedTime(readRegistry()[id]) + 1, savedTime(fallbackRead(id)) + 1);
  }
  function fallbackValue(id){
    try{ return localStorage.getItem(FALLBACK_PREFIX + id); }
    catch(_){ return null; }
  }
  function fallbackRead(id){
    try{ return JSON.parse(fallbackValue(id)); }
    catch(_){ return null; }
  }
  function fallbackWrite(entry){
    try{
      var value = JSON.stringify(entry);
      localStorage.setItem(FALLBACK_PREFIX + entry.id, value);
      return value;
    }catch(_){ return null; }
  }
  function fallbackDelete(id, expected){
    // A different tab may have written its only copy while this transaction ran.
    if(expected === null || fallbackValue(id) !== expected) return;
    try{ localStorage.removeItem(FALLBACK_PREFIX + id); }catch(_){}
  }
  function readEntry(id){
    return idbRequest('readonly', function(store){ return store.get(id); })
      .then(function(stored){
        var fallback = fallbackRead(id);
        if(fallback && (!stored || savedTime(fallback) > savedTime(stored))) return fallback;
        return stored || fallback;
      })
      .catch(function(){ return fallbackRead(id); });
  }
  function writeEntry(entry){
    // A synchronous shadow copy protects navigation-triggered saves when the
    // browser closes the page before IndexedDB finishes its transaction.
    var shadow = fallbackWrite(entry);
    return idbRequest('readwrite', function(store){
      // Check and replace in one transaction, even if two opens finished out of order.
      var prior = store.get(entry.id);
      prior.onsuccess = function(){
        if(savedTime(prior.result) <= entry.updatedAt) store.put(entry);
      };
      return prior;
    }).then(function(prior){
      fallbackDelete(entry.id, shadow);
      return savedTime(prior) > entry.updatedAt ? prior : entry;
    }).catch(function(error){ if(shadow !== null) return entry; throw error; });
  }
  function deleteEntry(id, target){
    // A stale tab may discard only the revision it saw or an older copy.
    // Keep the registry until commit so another tab can advance the timestamp.
    var shadow = fallbackValue(id);
    function canRemove(entry){
      if(!entry) return true;
      if(!target) return false;
      if(savedTime(entry) !== savedTime(target)) return savedTime(entry) < savedTime(target);
      return JSON.stringify(entry) === JSON.stringify(target);
    }
    return idbRequest('readwrite', function(store){
      var prior = store.get(id);
      prior.onsuccess = function(){ if(canRemove(prior.result)) store.delete(id); };
      return prior;
    }).catch(function(){}).then(function(prior){
      if(canRemove(fallbackRead(id))) fallbackDelete(id, shadow);
      if(!canRemove(prior) || fallbackValue(id) !== null || savedTime(readRegistry()[id]) > savedTime(target)) return false;
      setRegistryEntry(null);
      return true;
    });
  }

  function ageLabel(timestamp){
    var seconds = Math.max(0, Math.round((now() - Number(timestamp || 0)) / 1000));
    if(seconds < 10) return 'just now';
    if(seconds < 60) return seconds + ' seconds ago';
    var minutes = Math.round(seconds / 60);
    if(minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');
    var hours = Math.round(minutes / 60);
    if(hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
    var days = Math.round(hours / 24);
    return days + (days === 1 ? ' day ago' : ' days ago');
  }
  function ensureUi(){
    if(ui) return ui;
    var style = document.createElement('style');
    style.id = 'arcade-save-style';
    style.textContent = [
      '.arcade-save-layer{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:rgba(3,7,20,.78);backdrop-filter:blur(8px);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff}',
      '.arcade-save-layer[hidden]{display:none!important}',
      '.arcade-save-card{width:min(430px,94vw);max-height:min(560px,92vh);overflow:auto;border:1px solid rgba(255,255,255,.2);border-radius:24px;padding:22px;background:linear-gradient(145deg,#17203f,#0e142d);box-shadow:0 24px 70px rgba(0,0,0,.55);text-align:center}',
      '.arcade-save-icon{width:68px;height:68px;margin:0 auto 12px;display:grid;place-items:center;border-radius:22px;background:linear-gradient(135deg,#21dcff,#6d72ff);color:#071126;font-size:34px;font-weight:1000;box-shadow:0 12px 28px rgba(33,220,255,.25)}',
      '.arcade-save-card h2{margin:0 0 7px;font-size:clamp(24px,7vw,34px);line-height:1.05;font-weight:1000;letter-spacing:-.6px}',
      '.arcade-save-card p{margin:0;color:#c5cee9;font-size:15px;line-height:1.35;font-weight:700}',
      '.arcade-save-summary{margin-top:8px!important;color:#fff!important}',
      '.arcade-save-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:20px}',
      '.arcade-save-actions button{min-height:52px;border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:10px 12px;background:rgba(255,255,255,.08);color:#fff;font:900 15px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-tap-highlight-color:transparent}',
      '.arcade-save-actions button:active{transform:scale(.97)}',
      '.arcade-save-actions .arcade-save-primary{border-color:transparent;background:linear-gradient(135deg,#21dcff,#4d7cff);color:#071126}',
      '.arcade-save-toast{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));z-index:2147483647;translate:-50% 0;max-width:min(420px,90vw);padding:10px 14px;border-radius:999px;background:rgba(9,13,30,.94);border:1px solid rgba(255,255,255,.18);color:#fff;font:850 13px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease;transform:translateY(8px);text-align:center}',
      '.arcade-save-toast.show{opacity:1;transform:translateY(0)}',
      '@media(max-width:380px),(max-height:480px){.arcade-save-card{padding:17px;border-radius:19px}.arcade-save-icon{width:54px;height:54px;border-radius:17px;font-size:27px}.arcade-save-actions{margin-top:14px}.arcade-save-actions button{min-height:46px;font-size:13px}}'
    ].join('');
    document.head.appendChild(style);

    var layer = document.createElement('div');
    layer.className = 'arcade-save-layer';
    layer.hidden = true;
    layer.innerHTML = '<section class="arcade-save-card" role="dialog" aria-modal="true" aria-labelledby="arcade-save-heading">' +
      '<div class="arcade-save-icon" aria-hidden="true">↺</div>' +
      '<h2 id="arcade-save-heading">Continue?</h2>' +
      '<p class="arcade-save-meta"></p>' +
      '<p class="arcade-save-summary"></p>' +
      '<div class="arcade-save-actions"><button class="arcade-save-fresh" type="button">Start Fresh</button><button class="arcade-save-primary" type="button">Load Saved</button></div>' +
      '</section>';
    document.body.appendChild(layer);
    var toast = document.createElement('div');
    toast.className = 'arcade-save-toast';
    toast.setAttribute('role','status');
    toast.setAttribute('aria-live','polite');
    document.body.appendChild(toast);
    ui = {
      layer: layer,
      heading: layer.querySelector('h2'),
      meta: layer.querySelector('.arcade-save-meta'),
      summary: layer.querySelector('.arcade-save-summary'),
      fresh: layer.querySelector('.arcade-save-fresh'),
      load: layer.querySelector('.arcade-save-primary'),
      toast: toast,
      toastTimer: 0
    };
    return ui;
  }
  function toast(message){
    var controls = ensureUi();
    clearTimeout(controls.toastTimer);
    controls.toast.textContent = message;
    controls.toast.classList.add('show');
    controls.toastTimer = setTimeout(function(){ controls.toast.classList.remove('show'); }, 1800);
  }
  function showPrompt(entry){
    var controls = ensureUi();
    decisionPending = true;
    controls.heading.textContent = 'Continue ' + adapter.title + '?';
    controls.meta.textContent = 'Autosaved ' + ageLabel(entry.updatedAt) + '.';
    var summary = entry.summary || '';
    controls.summary.textContent = summary;
    controls.summary.hidden = !summary;
    controls.layer.hidden = false;
    controls.load.onclick = function(){ restoreEntry(entry, true); };
    controls.fresh.onclick = function(){
      decisionPending = false;
      sessionEngaged = true;
      controls.layer.hidden = true;
      clearSaved(false).then(function(){
        if(typeof adapter.startFresh === 'function'){
          try{ adapter.startFresh(); }catch(_){}
        }
        toast('Fresh start ready.');
      });
    };
    setTimeout(function(){ try{ controls.load.focus({preventScroll:true}); }catch(_){} }, 40);
  }

  function isMeaningful(){
    return adapter && safeCall(adapter.meaningful, true) !== false;
  }
  function captureEntry(){
    if(!adapter || restoring || decisionPending || !sessionEngaged) return Promise.resolve(null);
    if(!isMeaningful()){
      if(currentEntry) return clearSaved(false).then(function(){ return null; });
      return Promise.resolve(null);
    }
    var data;
    try{ data = adapter.capture(); }
    catch(error){ return Promise.reject(error); }
    function persist(resolved){
      if(resolved === undefined) return null;
      var summary = safeCall(adapter.summary, '');
      var entry = {
        schema: 1,
        id: adapter.id,
        title: adapter.title,
        version: adapter.version,
        updatedAt: saveTime(adapter.id),
        summary: typeof summary === 'string' ? summary.slice(0, 160) : '',
        data: clone(resolved)
      };
      return writeEntry(entry).then(function(saved){
        currentEntry = saved;
        dirty = false;
        setRegistryEntry(saved);
        return saved;
      });
    }
    if(data && typeof data.then === 'function') return Promise.resolve(data).then(persist);
    return persist(data);
  }
  function saveNow(){
    if(externalSession) return Promise.resolve(null);
    clearTimeout(saveTimer);
    saveTimer = 0;
    function runCapture(){
      saving = true;
      var result;
      try{ result = captureEntry(); }
      catch(_){ result = null; }
      return Promise.resolve(result).then(function(value){ saving = false; return value; }, function(){ saving = false; return null; });
    }
    if(!saving) saveChain = runCapture();
    else saveChain = saveChain.then(runCapture, runCapture);
    return saveChain;
  }

  function leaveForArcade(){
    // Multiplayer games already have a versioned bridge with their own frame
    // identity. Prefer it so an active room can close its virtual sockets
    // before the persistent shell removes the game frame.
    try{
      if(window.ArcadeMultiplayer && typeof window.ArcadeMultiplayer.goHome === 'function' && window.ArcadeMultiplayer.goHome({bridgeOnly:true})) return true;
    }catch(_){}

    // Other games use this deliberately tiny navigation message. The shell
    // accepts it only from its current same-origin game frame and validates the
    // exact message shape; a direct game URL never takes this branch.
    try{
      if(window.parent !== window && window.parent.ArcadeShell && typeof window.parent.ArcadeShell.goHome === 'function'){
        window.parent.postMessage({scope:'arcade-shell-navigation', version:1, type:'home'}, window.location.origin);
        return true;
      }
    }catch(_){}

    // Keep legacy/direct Android game URLs working outside the web shell.
    try{
      if(window.ArcadeNative && typeof window.ArcadeNative.goHome === 'function'){
        window.ArcadeNative.goHome();
        return true;
      }
    }catch(_){}

    window.location.href = '../index.html';
    return true;
  }

  function goHome(){
    return Promise.resolve(saveNow()).catch(function(){ return null; }).then(leaveForArcade);
  }

  // Make every actual Arcade exit recognizable to children who cannot read.
  // This is UI-only: existing game/menu click handlers and save behavior stay intact.
  function installArcadeHomePictures(){
    var selector = 'button,a[href]';
    function plainLabel(value){
      return String(value || '').replace(/^\s*(?:[⌂←↩‹«]|🏠|🏡|⬅️?)+\s*/u, '').trim();
    }
    function isHome(element){
      if(element.hasAttribute('data-shared-menu-toggle') ||
         /^(?:activity|game|pause) menu$/i.test(element.getAttribute('aria-label') || '')) return false;
      var guidance = [element.getAttribute('aria-label'), element.getAttribute('title')].filter(Boolean).join(' ');
      if(/(?:back|return|go) to (?:the )?arcade\b|arcade home\b|arcade menu\b/i.test(guidance)) return true;
      if(/^(?:menu|back to menu)$/i.test(plainLabel(element.textContent)) &&
         (element.matches('.back-btn') || /\bgoToMenu\s*\(/.test(element.getAttribute('onclick') || ''))) return true;
      if(element.matches('.arcade-home-link,.arcade-home,[data-shared-home],#shared-menu-home,#arcade-home-nav')) return true;
      return /^(?:(?:back|return|go) to (?:the )?arcade(?: home)?|arcade home|arcade)$/i
        .test(plainLabel(element.textContent));
    }
    function decorate(element){
      if(!element || !element.matches || !element.matches(selector)) return;
      var icon = element.querySelector(':scope > .arcade-home-picture');
      if(!isHome(element)){
        if(icon) icon.remove();
        return;
      }
      if(icon || /🏠|🏡/u.test(element.textContent)) return;
      // Replace the abstract roof and back-arrow glyphs with a real house.
      for(var node = element.firstChild; node; node = node.nextSibling){
        if(node.nodeType !== 3) break;
        if(!node.nodeValue.trim()) continue;
        node.nodeValue = node.nodeValue.replace(/^\s*[⌂←↩‹«]+\s*/u, '');
        break;
      }
      var visibleWords = !!plainLabel(element.textContent);
      icon = document.createElement('span');
      icon.className = 'arcade-home-picture';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '🏠';
      icon.style.cssText = 'display:inline-block;flex-shrink:0;font-size:clamp(17px,1.2em,24px);line-height:1;vertical-align:-.08em;margin-inline-end:' + (visibleWords ? '.25em' : '0');
      if(!visibleWords && !element.getAttribute('aria-label') && !element.getAttribute('title')){
        element.setAttribute('aria-label', 'Back to Arcade');
      }
      element.prepend(icon);
    }
    function scan(root){
      if(!root) return;
      if(root.nodeType === 1) decorate(root);
      if(root.querySelectorAll){
        root.querySelectorAll(selector).forEach(decorate);
      }
    }
    scan(document);
    if(typeof MutationObserver === 'function'){
      var observer = new MutationObserver(function(changes){
        changes.forEach(function(change){
          if(change.type === 'attributes'){
            decorate(change.target);
            return;
          }
          var parent = change.target.nodeType === 1 && change.target.closest && change.target.closest(selector);
          if(parent) decorate(parent);
          change.addedNodes.forEach(function(node){
            if(node.nodeType === 1 && !node.classList.contains('arcade-home-picture')) scan(node);
          });
        });
      });
      observer.observe(document.documentElement, {
        subtree:true, childList:true, attributes:true,
        attributeFilter:['aria-label','title','data-shared-menu-toggle']
      });
    }
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', installArcadeHomePictures, {once:true});
  }else{
    installArcadeHomePictures();
  }

  // A few older activities use a real link so Home still works without
  // JavaScript. Intercept that shared control when scripts are available and
  // route it through the persistent shell instead of loading a nested index.
  document.addEventListener('click', function(event){
    var link = event.target && event.target.closest ? event.target.closest('a.arcade-home-link[href]') : null;
    if(!link) return;
    try{
      var target = new URL(link.href, window.location.href);
      var home = new URL('../index.html', window.location.href);
      if(target.origin !== home.origin || target.pathname !== home.pathname) return;
    }catch(_){ return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    goHome();
  }, true);
  function scheduleSave(delay){
    if(externalSession || !adapter || restoring || decisionPending || !sessionEngaged) return;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, typeof delay === 'number' ? delay : 550);
  }
  function clearSaved(showToast){
    if(!adapter) return Promise.resolve();
    var target = currentEntry;
    currentEntry = null;
    dirty = false;
    return deleteEntry(adapter.id, target).then(function(cleared){
      if(showToast) toast(cleared ? 'Saved progress cleared.' : 'A newer save was kept.');
    });
  }
  function compatible(entry){
    return entry && entry.schema === 1 && entry.id === adapter.id && entry.data !== undefined;
  }
  function stripResumeQuery(){
    try{
      var url = new URL(location.href);
      url.searchParams.delete('resume');
      url.searchParams.delete('load');
      history.replaceState(null, document.title, url.pathname + (url.search ? url.search : '') + (url.hash || ''));
    }catch(_){}
  }
  function wantsAutomaticResume(){
    try{
      var params = new URLSearchParams(location.search);
      return params.get('resume') === '1' || params.get('load') === '1';
    }catch(_){ return false; }
  }
  function restoreEntry(entry, showToast){
    if(!compatible(entry)) return Promise.resolve(false);
    function failedRestore(message){
      restoring = false;
      clearTimeout(saveTimer);
      saveTimer = 0;
      dirty = false;
      // Keep the saved progress until the user retries or chooses Start Fresh.
      // A rejected restore must not let the default game overwrite that save.
      showPrompt(entry);
      toast(message);
      return false;
    }
    decisionPending = false;
    restoring = true;
    if(ui) ui.layer.hidden = true;
    var data = entry.data;
    if(entry.version !== adapter.version && typeof adapter.migrate === 'function'){
      try{ data = adapter.migrate(clone(data), entry.version); }
      catch(_){ data = undefined; }
    }
    if(data === undefined) return Promise.resolve(failedRestore('This saved game is not compatible.'));
    var restored;
    try{ restored = adapter.restore(clone(data)); }
    catch(error){ restored = Promise.reject(error); }
    return Promise.resolve(restored).then(function(result){
      if(result === false) return failedRestore('Could not load this saved game.');
      restoring = false;
      sessionEngaged = true;
      currentEntry = entry;
      stripResumeQuery();
      if(showToast) toast('Saved progress loaded.');
      scheduleSave(900);
      return true;
    }).catch(function(){
      return failedRestore('Could not load this saved game.');
    });
  }

  function activityTarget(event){
    var target = event && event.target;
    if(!target || !target.closest) return true;
    if(target.closest('.arcade-save-layer')) return false;
    var element = target.closest('button,input,select,textarea,[contenteditable="true"],canvas,[role="button"],svg');
    return !!element || event.type === 'keydown';
  }
  function wireAutosave(){
    ['pointerup','click','change','input','keydown'].forEach(function(type){
      document.addEventListener(type, function(event){ if(activityTarget(event)) scheduleSave(type === 'input' ? 850 : 450); }, true);
    });
    window.addEventListener('pagehide', saveNow);
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('arcadepause', saveNow);
    document.addEventListener('arcadepause', saveNow);
    document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') saveNow(); });
    intervalTimer = setInterval(function(){
      if(document.visibilityState !== 'hidden' && (dirty || adapter.alwaysSave)) saveNow();
    }, 5000);
  }

  function register(options){
    if(adapter) throw new Error('ArcadeSave is already registered for this page.');
    options = options || {};
    if(typeof options.capture !== 'function' || typeof options.restore !== 'function'){
      throw new Error('ArcadeSave requires capture and restore functions.');
    }
    adapter = {
      id: String(options.id || deriveId()),
      title: String(options.title || document.title || 'this game'),
      version: Number(options.version || 1),
      capture: options.capture,
      restore: options.restore,
      meaningful: options.meaningful,
      summary: options.summary,
      migrate: options.migrate,
      startFresh: options.startFresh,
      alwaysSave: options.alwaysSave === true
    };
    wireAutosave();
    var ready = readEntry(adapter.id).then(function(entry){
      if(entry && !compatible(entry)){
        return deleteEntry(adapter.id, entry).then(function(){ return null; });
      }
      currentEntry = entry || null;
      if(entry) setRegistryEntry(entry);
      if(externalSession){ sessionEngaged = true; return false; }
      if(entry && wantsAutomaticResume()) return restoreEntry(entry, true);
      if(entry){ showPrompt(entry); return true; }
      sessionEngaged = true;
      return false;
    }).catch(function(){ sessionEngaged = true; return false; });
    return ready;
  }

  window.ArcadeSave = {
    register: register,
    saveNow: saveNow,
    goHome: goHome,
    touch: scheduleSave,
    load: function(){ return currentEntry ? restoreEntry(currentEntry, true) : readEntry(adapter.id).then(function(entry){ return entry ? restoreEntry(entry, true) : false; }); },
    clear: function(){ return clearSaved(true); },
    hasSave: function(){ return !!currentEntry; },
    getRegistry: readRegistry,
    getAdapter: function(){ return adapter; },
    setExternalSession: function(active){
      externalSession = active === true;
      clearTimeout(saveTimer); saveTimer = 0; dirty = false;
      if(externalSession){ decisionPending = false; if(ui) ui.layer.hidden = true; }
    },
    getCurrentEntry: function(){ return currentEntry ? clone(currentEntry) : null; }
  };
})();
