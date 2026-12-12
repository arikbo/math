// ליגת הכיתה – צבירת נקודות במשחק נגד המחשב, שמורה בשרת (Supabase, פרויקט arik-math)
(function () {
  const API = (location.hostname === 'localhost' && new URLSearchParams(location.search).get('ligaapi')) || 'https://haiasssdvqyzxrxmiupy.supabase.co/functions/v1/liga/';
  const KEY = 'tzirim-liga', PEND = 'tzirim-liga-pending';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  let me = load(KEY);          // {c, s, t, name, cls, recovery, total, rank, of}
  let gid = null;

  async function api(action, body) {
    let r;
    try {
      r = await fetch(API + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (e) { const err = new Error('אין חיבור לאינטרנט. נסו שוב.'); err.net = true; throw err; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const err = new Error(d.error || 'משהו השתבש. נסו שוב.'); err.status = r.status; throw err; }
    return d;
  }
  const cred = () => ({ c: me.c, s: me.s, t: me.t });

  // ---------- סרגל בדף הבית ----------
  function paintBar() {
    const b = $('ligaBar');
    if (!b) return;
    if (!me) {
      b.innerHTML = '<span class="lg-ic">🏆</span><span class="lg-tx"><b>ליגת הכיתה</b><small>מצטרפים עם קוד הכיתה וצוברים נקודות</small></span><span class="lg-go">הצטרפות</span>';
    } else {
      b.innerHTML = '<span class="lg-ic">🏆</span><span class="lg-tx"><b>' + esc(me.name) + ' · ' + esc(me.cls) + '</b><small>' +
        (me.rank ? 'מקום ' + me.rank + ' מתוך ' + me.of : 'ליגת הכיתה') + '</small></span><span class="lg-pts"><b>' + (me.total || 0) + '</b><small>נקודות</small></span>';
    }
  }

  // ---------- מסך הליגה ----------
  function view(html) { $('liga').innerHTML = '<div class="bar2"><button class="back" onclick="go(\'home\')">→ חזרה</button><h2>ליגת הכיתה</h2><span style="width:70px"></span></div>' + html + '<div class="foot">נבנה על ידי: אריק - <span class="ltr">@mathfun.with.arik</span></div>'; }

  function joinView(mode) {
    const restore = mode === 'restore';
    view('<div class="roomcard">' +
      '<h3>' + (restore ? 'החזרת הנקודות שלי' : 'הצטרפות לליגה') + '</h3>' +
      '<div class="lg-lab">קוד הכיתה (מהמורה)</div>' +
      '<input class="codein" id="lgC" type="tel" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="····">' +
      (restore
        ? '<div class="lg-lab">קוד השחזור שלי (6 תווים)</div><input class="lg-in ltr" id="lgR" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false">'
        : '<div class="lg-lab">השם שלי בטבלה</div><input class="lg-in" id="lgN" maxlength="20" autocomplete="off" placeholder="למשל: נועה ל">' +
          '<div class="tip">שם פרטי ואות ראשונה משם המשפחה, או כינוי. המורה יודע מי זה מי.</div>') +
      '<div class="row" style="margin-top:14px"><button class="btn ok" id="lgGo">' + (restore ? 'החזרה' : 'הצטרפות') + '</button></div>' +
      '<div class="status bad" id="lgSt"></div>' +
      '<p class="tip"><a href="#" id="lgSw">' + (restore ? 'אני חדש בליגה' : 'כבר הצטרפתי בטלפון אחר? החזרת הנקודות') + '</a></p></div>');
    $('lgSw').onclick = e => { e.preventDefault(); joinView(restore ? 'join' : 'restore'); };
    $('lgGo').onclick = async () => {
      const c = $('lgC').value.replace(/\D/g, ''), st = $('lgSt');
      if (c.length !== 4) { st.textContent = 'קוד הכיתה הוא 4 ספרות.'; return; }
      const body = restore ? { c, recovery: $('lgR').value } : { c, name: $('lgN').value };
      $('lgGo').disabled = true; st.textContent = '';
      try {
        const d = await api(restore ? 'restore' : 'join', body);
        me = { c: d.c, s: d.s, t: d.t, name: d.name, cls: d.cls, recovery: d.recovery, total: d.total };
        save(KEY, me);
        try { window.tapSnd && window.tapSnd(); } catch (e) {}
        await refreshMe();
        boardView(true);
      } catch (e) { st.textContent = e.message; $('lgGo').disabled = false; }
    };
  }

  async function boardView(fresh) {
    view('<div class="card lg-me"><div class="lg-mename">' + esc(me.name) + '</div><div class="lg-mecls">' + esc(me.cls) + '</div>' +
      '<div class="lg-mepts"><b id="lgPts">' + (me.total || 0) + '</b> נקודות</div><div class="lg-merank" id="lgRank">' + (me.rank ? 'מקום ' + me.rank + ' מתוך ' + me.of : '') + '</div>' +
      (fresh ? '<div class="lg-rec">קוד השחזור שלכם: <b class="ltr">' + esc(me.recovery || '') + '</b><br>צלמו או רשמו אותו. בעזרתו מחזירים את הנקודות בטלפון אחר.</div>' : '') +
      '<div class="row" style="margin-top:10px"><button class="btn ok" onclick="MODEset(\'cpu\');go(\'bsSetup\')">לשחק ולצבור נקודות</button></div></div>' +
      '<div class="card"><h3 class="lg-h">הטבלה של ' + esc(me.cls) + '</h3><ol class="lg-list" id="lgList"><li class="lg-wait">טוען...</li></ol></div>' +
      '<div class="card lg-rules"><h3 class="lg-h">איך צוברים נקודות?</h3><ul>' +
      '<li>רביע נכון: <b class="ltr">+1</b></li><li>פגיעה בספינה: <b class="ltr">+2</b></li><li>הטבעת ספינה: <b class="ltr">+5</b></li>' +
      '<li>סימון נקודה נכון בניסיון הראשון: <b class="ltr">+1</b></li><li>ניצחון: <b class="ltr">+10</b></li><li>רביע לא נכון: <b class="ltr">−1</b></li></ul>' +
      '<div class="tip">נספרים רק משחקים נגד המחשב. ' + (fresh ? '' : 'קוד השחזור שלכם: <b class="ltr">' + esc(me.recovery || '') + '</b>') + '</div></div>');
    go('liga');
    try {
      const d = await api('board', { c: me.c });
      const list = $('lgList');
      if (!list) return;
      list.innerHTML = d.rows.length ? d.rows.map((r, i) => {
        const medal = ['🥇', '🥈', '🥉'][i] || (i + 1);
        return '<li class="' + (r.id === me.s ? 'me' : '') + (i < 3 ? ' top' : '') + '"><span class="lg-n">' + medal + '</span><span class="lg-nm">' + esc(r.name) +
          '</span><span class="lg-pt">' + r.total + '</span></li>';
      }).join('') : '<li class="lg-wait">עוד אין שחקנים</li>';
    } catch (e) { const l = $('lgList'); if (l) l.innerHTML = '<li class="lg-wait">' + esc(e.message) + '</li>'; }
  }

  async function refreshMe() {
    if (!me) return;
    try {
      const d = await api('me', cred());
      Object.assign(me, { name: d.name, cls: d.cls, total: d.total, recovery: d.recovery, rank: d.rank, of: d.of });
      save(KEY, me);
    } catch (e) {
      if (e.status === 401) { me = null; save(KEY, null); }  // המורה מחק את השחקן
    }
    paintBar();
  }

  // ---------- חיבור למשחק ----------
  async function start() {
    gid = null;
    if (!me) return;
    try { gid = (await api('start', cred())).gid; } catch (e) {}
  }
  function endBox(html) { const e = $('ligaEnd'); if (e) e.innerHTML = html; }
  async function send(p) {
    const d = await api('finish', p);
    Object.assign(me, { total: d.total, rank: d.rank, of: d.of });
    save(KEY, me); paintBar();
    return d;
  }
  async function finish(stats) {
    endBox('');
    if (!me) { endBox('<button class="lg-cta" onclick="Liga.open()">🏆 רוצים לצבור נקודות? הצטרפו לליגת הכיתה</button>'); return; }
    if (!gid) { endBox('<div class="lg-end off">המשחק הזה לא נספר בליגה (לא היה חיבור כשהתחיל).</div>'); return; }
    const p = { ...cred(), gid, stats };
    gid = null;
    endBox('<div class="lg-end">שומרים את הנקודות...</div>');
    try {
      const d = await send(p);
      endBox('<div class="lg-end"><b class="ltr">+' + d.pts + '</b> נקודות לליגה · סה"כ ' + d.total + ' · מקום ' + d.rank + ' מתוך ' + d.of +
        '<br><a href="#" onclick="Liga.open();return false">לטבלת הכיתה ←</a></div>');
    } catch (e) {
      if (e.net) { save(PEND, p); endBox('<div class="lg-end off">אין אינטרנט. הנקודות יישלחו כשהחיבור יחזור.</div>'); }
      else endBox('<div class="lg-end off">' + esc(e.message) + '</div>');
    }
  }
  async function flushPending() {
    const p = load(PEND);
    if (!p || !me) return;
    try { await send(p); save(PEND, null); } catch (e) { if (!e.net) save(PEND, null); }
  }

  // ---------- נקודות בזמן המשחק ----------
  let live = 0;
  function liveShow() {
    const c = $('lgLive');
    if (!c) return;
    c.hidden = !me;
    c.innerHTML = '🏆 <span class="ltr">' + Math.max(0, live) + '</span>';
  }
  function liveAdd(d, label) {
    if (d === 0) { live = 0; liveShow(); return; }
    if (!me) return;
    live += d;
    liveShow();
    const p = document.createElement('div');
    p.className = 'lg-pop' + (d < 0 ? ' neg' : '');
    p.innerHTML = '<span class="ltr">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</span>' + (label ? '<small>' + esc(label) + '</small>' : '');
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1400);
  }

  window.Liga = {
    start, finish, live: liveAdd,
    open() { if (me) boardView(false); else { joinView('join'); go('liga'); } }
  };

  function init() {
    paintBar();
    if (me) refreshMe().then(flushPending);
    window.addEventListener('online', flushPending);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
