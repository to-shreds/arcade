/* The Arcade look. Yellow is the default; Arcade Settings can switch a device back to
   the original. To restore the original for everyone, change DEFAULT to 'original'. */
(function(){
  'use strict';
  var DEFAULT = 'yellow', KEY = 'arcade.look';
  var root = document.documentElement, src = document.currentScript.src;
  function valid(look){ return look === 'yellow' || look === 'original'; }
  function saved(){ try{ return localStorage.getItem(KEY); }catch(_){ return null; } }
  function apply(look){
    look = valid(look) ? look : DEFAULT;
    root.setAttribute('data-look', look);
    var button = document.getElementById('lookSetting');
    if(button) button.textContent = look === 'yellow' ? 'Yellow' : 'Original';
  }
  function choose(look){ try{ localStorage.setItem(KEY, look); }catch(_){} apply(look); }
  var parts = location.pathname.split('/');
  root.setAttribute('data-game', parts[parts.length - 2] || 'arcade');
  var asked = new URLSearchParams(location.search).get('look');
  if(valid(asked)) choose(asked); else apply(saved());
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('looks.css', src).href;
  document.head.appendChild(link);
  window.addEventListener('storage', function(event){ if(event.key === KEY) apply(event.newValue); });

  function addSetting(){
    var list = document.querySelector('#arcadeSettingsOverlay .arcade-settings-list');
    if(!list || document.getElementById('lookSetting')) return !!list;
    var row = document.createElement('div');
    row.className = 'arcade-setting';
    row.innerHTML = '<div><strong>Look</strong><small id="lookHelp">Tap to switch between yellow and the original.</small></div><button id="lookSetting" type="button" aria-describedby="lookHelp"></button>';
    list.prepend(row);
    row.querySelector('button').onclick = function(){
      choose(root.getAttribute('data-look') === 'yellow' ? 'original' : 'yellow');
    };
    apply(root.getAttribute('data-look'));
    return true;
  }
  document.addEventListener('DOMContentLoaded', function(){
    if(!document.querySelector('main.app') || addSetting()) return;
    var watch = new MutationObserver(function(){ if(addSetting()) watch.disconnect(); });
    watch.observe(document.body, {childList:true});
  });
})();
