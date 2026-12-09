// בינגו שיפועים – התקנה כאפליקציה (PWA)
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;

  // כפתור ההתקנה מופיע רק בדף שיש בו מקום עבורו (#install), ורק אם האפליקציה עוד לא מותקנת
  function wire() {
    const box = document.getElementById('install');
    if (!box || standalone) return;
    if (!deferred && !ios) return;
    box.hidden = false;
    const btn = box.querySelector('button'), help = box.querySelector('.help');
    btn.onclick = async () => {
      if (deferred) {
        deferred.prompt();
        await deferred.userChoice.catch(() => {});
        deferred = null;
        box.hidden = true;
      } else {
        help.hidden = !help.hidden;
      }
    };
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    wire();
  });
  window.addEventListener('appinstalled', () => {
    const box = document.getElementById('install');
    if (box) box.hidden = true;
  });
  window.BingoPWA = { wire };
  document.addEventListener('DOMContentLoaded', wire);
})();
