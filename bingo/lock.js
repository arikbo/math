// בינגו שיפועים – המסך עומד במקום, כמו אפליקציה
// גרירה מותרת רק בתוך אזור שבאמת יש בו מה לגלול; צביטה וזום חסומים.
(function () {
  function canScroll(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;
    }
    return false;
  }
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1 || !canScroll(e.target)) e.preventDefault();
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(t =>
    document.addEventListener(t, e => e.preventDefault(), { passive: false }));
})();
