/* Preview only: applies one of two trial looks. The switch sits under the Arcade
   home screen; games opened from it follow along without reloading. */
(function(){
  'use strict';
  var KEY = 'arcade.preview.look', NAMES = {simple:'Simple', yellow:'Yellow', original:'Original'};
  var root = document.documentElement, src = document.currentScript.src;
  function saved(){ try{ return localStorage.getItem(KEY); }catch(_){ return null; } }
  function apply(look){
    if(!NAMES[look]) look = 'simple';
    root.setAttribute('data-look', look);
    Array.prototype.forEach.call(document.querySelectorAll('#lookBar button'), function(b){
      b.setAttribute('aria-pressed', b.value === look ? 'true' : 'false');
    });
  }
  var asked = new URLSearchParams(location.search).get('look');
  if(NAMES[asked]){ try{ localStorage.setItem(KEY, asked); }catch(_){} }
  apply(NAMES[asked] ? asked : saved());
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('looks.css', src).href;
  document.head.appendChild(link);
  window.addEventListener('storage', function(event){ if(event.key === KEY) apply(event.newValue); });
  document.addEventListener('DOMContentLoaded', function(){
    if(window.top !== window || !document.querySelector('main.app')) return;
    root.setAttribute('data-look-bar', '');
    var bar = document.createElement('div');
    bar.id = 'lookBar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Choose a look');
    Object.keys(NAMES).forEach(function(look){
      var b = document.createElement('button');
      b.type = 'button'; b.value = look; b.textContent = NAMES[look];
      b.onclick = function(){ try{ localStorage.setItem(KEY, look); }catch(_){} apply(look); };
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
    apply(root.getAttribute('data-look'));
  });
})();
