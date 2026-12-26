// Keep a short game isolated from the caller's keyboard controls, saves and room.
(() => {
  const url = new URL('index.html', document.currentScript.src);
  const trigger = document.querySelector('[data-quick-game]');
  if (!trigger) return;
  trigger.addEventListener('click', () => {
    if (window.ArcadeSharedActivity?.getState()?.active || document.querySelector('#quickDialog')) return;
    url.hash = trigger.dataset.quickGame;
    const dialog = document.createElement('dialog');
    dialog.id = 'quickDialog';
    dialog.setAttribute('aria-label', 'Quick games');
    dialog.dataset.sharedUi = 'true';
    const frame = document.createElement('iframe');
    frame.title = 'Quick games';
    frame.src = url.href;
    dialog.append(frame);
    const close = (e) => {
      if (e.source === frame.contentWindow && e.origin === location.origin && e.data === 'arcade-quick-close')
        dialog.close();
    };
    window.addEventListener('message', close);
    dialog.addEventListener(
      'close',
      () => {
        window.removeEventListener('message', close);
        dialog.remove();
        trigger.focus({ preventScroll: true });
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    frame.focus();
  });
})();
