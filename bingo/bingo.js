/* בינגו שיפועים — לוגיקה משותפת
   נבנה על ידי: אריק - @mathfun.with.arik */
(function () {
  'use strict';
  const MINUS = '−';

  // ---------- אקראיות עם זרע (כל המכשירים מקבלים אותו סבב מאותו קוד) ----------
  function rngFrom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- שברים ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  function F(n, d) {
    d = d === undefined ? 1 : d;
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  }
  const key = v => v.n + '/' + v.d;
  const fromKey = k => { const [n, d] = k.split('/').map(Number); return F(n, d); };

  // ---------- מאגרי שיפועים ----------
  // f = עם שברים, i = שלמים בלבד; 4 = כרטיס 4×4 (25 שיפועים), 5 = כרטיס 5×5 (35 שיפועים)
  const ints = (a, b) => { const v = []; for (let i = a; i <= b; i++) v.push(F(i)); return v; };
  const FR = [[1, 2], [1, 3], [2, 3]].reduce((v, [n, d]) => v.concat(F(n, d), F(-n, d)), []);
  const POOLS = {
    f4: ints(-9, 9).concat(FR),      // 19 + 6 = 25
    f5: ints(-14, 14).concat(FR),    // 29 + 6 = 35
    i4: ints(-12, 12),               // 25
    i5: ints(-17, 17)                // 35
  };
  const sortVals = arr => arr.slice().sort((a, b) => a.n / a.d - b.n / b.d);

  // קוד סבב (4 ספרות) מקודד גם את המאגר וגם את גודל הכרטיס
  const RANGES = { f4: [1000, 2999], f5: [3000, 4999], i4: [5000, 7499], i5: [7500, 9999] };
  const validCode = c => /^[1-9]\d{3}$/.test(String(c).trim());
  const poolOf = code => { const c = Number(code); return Object.keys(RANGES).find(k => c >= RANGES[k][0] && c <= RANGES[k][1]); };
  const sizeOf = code => Number(poolOf(code)[1]);
  const newCode = (pool, size) => { const r = RANGES[pool + size]; return ri(Math.random, r[0], r[1]); };
  const order = code => shuffle(POOLS[poolOf(code)], rngFrom(Number(code) * 7919 + 13));

  // ---------- תצוגה מתמטית ----------
  const num = n => (n < 0 ? MINUS + Math.abs(n) : String(n));
  const par = n => (n < 0 ? '(' + num(n) + ')' : String(n));
  const stack = (top, bot) => '<span class="fr"><span>' + top + '</span><span>' + bot + '</span></span>';
  const val = v => (v.d === 1 ? num(v.n) : (v.n < 0 ? MINUS : '') + stack(Math.abs(v.n), v.d));
  const ratio = (top, bot, m) => (bot === 1 ? val(m) : stack(num(top), num(bot)) + ' = ' + val(m));
  const M = html => '<span class="m" dir="ltr">' + html + '</span>';
  const X = '<i>x</i>', Y = '<i>y</i>';
  // ביטוי לינארי מרשימת איברים [מקדם, משתנה]
  function expr(terms) {
    let out = '', first = true;
    for (const [c, v] of terms) {
      if (c.n === 0) continue;
      const neg = c.n < 0, abs = F(Math.abs(c.n), c.d);
      const body = v && abs.n === 1 && abs.d === 1 ? v : val(abs) + v;
      out += first ? (neg ? MINUS : '') + body : (neg ? ' ' + MINUS + ' ' : ' + ') + body;
      first = false;
    }
    return first ? '0' : out;
  }

  // ---------- סוגי שאלות ----------
  const TYPES = [
    { id: 'points', label: 'שתי נקודות' },
    { id: 'eq', label: 'משוואה מפורשת (y = mx + b)' },
    { id: 'table', label: 'טבלת ערכים' },
    { id: 'graph', label: 'גרף' },
    { id: 'implicit', label: 'משוואה ש־y לא מבודד בה' }
  ];

  function kOptions(m, maxDy, maxDx, maxK) {
    const out = [];
    for (let k = 1; k <= maxK; k++) if (Math.abs(m.n * k) <= maxDy && m.d * k <= maxDx) out.push(k);
    return out.length ? out : [1];
  }

  const MAKE = {
    points(m, r) {
      const k = pick(r, kOptions(m, 12, 8, m.d === 1 ? 3 : 2));
      const dx = m.d * k, dy = m.n * k;
      const x1 = ri(r, -5, Math.max(-5, 5 - dx));
      const y1 = ri(r, Math.max(-9, -9 - dy), Math.min(9, 9 - dy));
      let P = [x1, y1], Q = [x1 + dx, y1 + dy];
      if (r() < 0.5) [P, Q] = [Q, P];
      const pt = (name, p) => M(name + '(' + num(p[0]) + ', ' + num(p[1]) + ')');
      return {
        prompt: 'מה שיפוע הישר העובר דרך שתי הנקודות?',
        body: '<div class="pts">' + pt('A', P) + pt('B', Q) + '</div>',
        explain: M(stack(num(Q[1]) + ' ' + MINUS + ' ' + par(P[1]), num(Q[0]) + ' ' + MINUS + ' ' + par(P[0])) +
          ' = ' + stack(num(Q[1] - P[1]), num(Q[0] - P[0])) + ' = ' + val(m))
      };
    },

    eq(m, r) {
      const b = F(pick(r, [-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7]));
      const swap = m.n !== 0 && r() < 0.35;
      const rhs = swap ? expr([[b, ''], [m, X]]) : expr([[m, X], [b, '']]);
      return {
        prompt: 'מה שיפוע הישר?',
        body: '<div class="big">' + M(Y + ' = ' + rhs) + '</div>',
        explain: m.n === 0
          ? 'אין איבר עם ' + M(X) + ': הישר מקביל לציר ה־' + M(X) + ' והשיפוע ' + M('0')
          : 'השיפוע הוא המקדם של ' + M(X) + ': ' + M(val(m))
      };
    },

    table(m, r) {
      const k = pick(r, kOptions(m, 12, 6, 2));
      const s = m.d * k, dy = m.n * k;
      const x0 = ri(r, -3, 1), y0 = ri(r, -6, 6);
      const xs = [0, 1, 2, 3].map(j => x0 + j * s), ys = [0, 1, 2, 3].map(j => y0 + j * dy);
      const row = (h, arr) => '<tr><th>' + h + '</th>' + arr.map(v => '<td>' + num(v) + '</td>').join('') + '</tr>';
      const move = dy > 0 ? 'עולה ב־' + M(num(dy)) : dy < 0 ? 'יורד ב־' + M(num(-dy)) : 'לא משתנה';
      return {
        prompt: 'הטבלה מתארת פונקציה קווית. מה השיפוע?',
        body: '<table class="vt" dir="ltr">' + row(X, xs) + row(Y, ys) + '</table>',
        explain: 'כש־' + M(X) + ' עולה ב־' + M(num(s)) + ', ' + M(Y) + ' ' + move + ' ← שיפוע ' +
          M(ratio(dy, s, m))
      };
    },

    graph(m, r) {
      const k = pick(r, kOptions(m, 12, 8, 2));
      const dx = m.d * k, dy = m.n * k;
      const L = dx <= 10 && Math.abs(dy) <= 10 ? 5 : 6;   // להרחיק את הנקודות מקצה הרשת
      const x1 = ri(r, -L, Math.max(-L, L - dx));
      const y1 = ri(r, Math.max(-L, -L - dy), Math.min(L, L - dy));
      const vert = dy > 0 ? ', למעלה ' + M(num(dy)) : dy < 0 ? ', למטה ' + M(num(-dy)) : ', בלי לעלות או לרדת';
      return {
        prompt: 'מה שיפוע הישר שבגרף?',
        body: graphSVG(x1, y1, x1 + dx, y1 + dy),
        explain: 'מ־' + M('A') + ' ל־' + M('B') + ': ימינה ' + M(num(dx)) + vert + ' ← שיפוע ' +
          M(ratio(dy, dx, m))
      };
    },

    implicit(m, r) {
      const n = m.d === 1 ? pick(r, [2, 3]) : pick(r, [1, 2]);
      const K = m.d * n, A = m.n * n;
      const C = pick(r, [-12, -10, -9, -8, -6, -4, -3, 3, 4, 6, 8, 9, 10, 12]);
      const form = ri(r, 0, 2);
      let e;
      if (form === 0) e = expr([[F(K), Y]]) + ' = ' + expr([[F(A), X], [F(C), '']]);
      else if (form === 1) e = expr([[F(-A), X], [F(K), Y]]) + ' = ' + num(C);
      else e = expr([[F(K), Y], [F(-A), X], [F(-C), '']]) + ' = 0';
      return {
        prompt: 'מה שיפוע הישר?',
        body: '<div class="big">' + M(e) + '</div>',
        explain: 'מבודדים את ' + M(Y) + ': ' + M(Y + ' = ' + expr([[m, X], [F(C, K), '']])) + ' ← שיפוע ' + M(val(m))
      };
    }
  };

  function graphSVG(ax, ay, bx, by) {
    const N = 6, c = 32, W = (2 * N + 2) * c, o = W / 2;
    const px = x => o + x * c, py = y => o - y * c;
    let s = '<svg class="graph" viewBox="0 0 ' + W + ' ' + W + '" dir="ltr" role="img" aria-label="גרף של ישר">';
    s += '<defs><clipPath id="gclip"><rect x="' + px(-N - 0.5) + '" y="' + py(N + 0.5) + '" width="' + (2 * N + 1) * c + '" height="' + (2 * N + 1) * c + '"/></clipPath>' +
      '<marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ax-fill"/></marker></defs>';
    for (let i = -N; i <= N; i++) {
      s += '<line class="gl" x1="' + px(i) + '" y1="' + py(N + 0.5) + '" x2="' + px(i) + '" y2="' + py(-N - 0.5) + '"/>';
      s += '<line class="gl" x1="' + px(-N - 0.5) + '" y1="' + py(i) + '" x2="' + px(N + 0.5) + '" y2="' + py(i) + '"/>';
    }
    s += '<line class="ax" marker-end="url(#arr)" x1="' + px(-N - 0.6) + '" y1="' + o + '" x2="' + px(N + 0.8) + '" y2="' + o + '"/>';
    s += '<line class="ax" marker-end="url(#arr)" x1="' + o + '" y1="' + py(-N - 0.6) + '" x2="' + o + '" y2="' + py(N + 0.8) + '"/>';
    s += '<text class="axl" x="' + (px(N + 0.8) - 4) + '" y="' + (o - 10) + '">x</text><text class="axl" x="' + (o + 10) + '" y="' + (py(N + 0.8) + 14) + '">y</text>';
    for (let i = -N; i <= N; i++) {
      if (i === 0) continue;
      s += '<text class="tk" x="' + px(i) + '" y="' + (o + 18) + '" text-anchor="middle">' + num(i) + '</text>';
      s += '<text class="tk" x="' + (o - 7) + '" y="' + (py(i) + 5) + '" text-anchor="end">' + num(i) + '</text>';
    }
    s += '<text class="tk" x="' + (o - 7) + '" y="' + (o + 18) + '" text-anchor="end">0</text>';
    const dx = bx - ax, dy = by - ay, t = 30;
    s += '<line class="ln" clip-path="url(#gclip)" x1="' + px(ax - dx * t) + '" y1="' + py(ay - dy * t) + '" x2="' + px(ax + dx * t) + '" y2="' + py(ay + dy * t) + '"/>';
    [['A', ax, ay], ['B', bx, by]].forEach(([name, x, y]) => {
      s += '<circle class="pt" cx="' + px(x) + '" cy="' + py(y) + '" r="7"/>';
      const lx = px(x) + (x >= N - 1 ? -14 : 12), ly = py(y) + (y >= N - 1 ? 22 : -10);
      s += '<text class="ptl" x="' + lx + '" y="' + ly + '" text-anchor="middle">' + name + '</text>';
    });
    return s + '</svg>';
  }

  function typeSeq(code, allowed, n) {
    const r = rngFrom(Number(code) * 31 + 7);
    let seq = [];
    while (seq.length < n) {
      const block = shuffle(allowed, r);
      if (seq.length && block.length > 1 && block[0] === seq[seq.length - 1]) block.push(block.shift());
      seq = seq.concat(block);
    }
    return seq.slice(0, n);
  }

  // כל הסבב: שאלה אחת לכל שיפוע במאגר (25 או 35)
  function makeRound(code, allowed) {
    const ok = allowed && allowed.length ? allowed : TYPES.map(t => t.id);
    const vals = order(code), types = typeSeq(code, ok, vals.length);
    // בגרף רק שיפוע שלם וקטן (שבר או ישר תלול מאוד קשה לקרוא בעין): מחליפים סוג עם שאלה מתאימה
    const graphable = w => w.d === 1 && Math.abs(w.n) <= 6;
    vals.forEach((m, i) => {
      if (graphable(m) || types[i] !== 'graph') return;
      const j = vals.findIndex((w, k) => graphable(w) && types[k] !== 'graph');
      if (j >= 0) [types[i], types[j]] = [types[j], types[i]];
      else types[i] = ok.find(t => t !== 'graph') || 'points';
    });
    return vals.map((m, i) => Object.assign({ m: m, type: types[i] }, MAKE[types[i]](m, rngFrom(Number(code) * 1000 + i * 97 + 3))));
  }

  // ---------- כרטיס ----------
  const FREE = 'FREE';
  const LINES = {};
  [4, 5].forEach(n => {
    const L = [], idx = [...Array(n).keys()];
    idx.forEach(i => { L.push(idx.map(j => n * i + j)); L.push(idx.map(j => n * j + i)); });
    L.push(idx.map(i => n * i + i), idx.map(i => n * i + (n - 1 - i)));
    LINES[n] = L;
  });
  const winCells = (marks, n) => LINES[n || 4].filter(l => l.every(i => marks.includes(i)));
  // כרטיס: 16 שיפועים (4×4) או 24 שיפועים ומשבצת חופשית באמצע (5×5)
  function randomCard(pool) {
    const n = Number(pool[1]), vals = shuffle(POOLS[pool], Math.random).slice(0, n * n - (n === 5 ? 1 : 0)).map(key);
    if (n === 5) vals.splice(12, 0, FREE);
    return vals;
  }
  const cellHTML = k => (k === FREE ? '<span class="free">חופשי<br>★</span>' : M(val(fromKey(k))));

  // ---------- שמירה ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function qrSVG(text) {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  window.Bingo = { MINUS, F, key, fromKey, POOLS, sortVals, validCode, poolOf, sizeOf, newCode, order, FREE, cellHTML, val, num, M, stack,
    TYPES, makeRound, LINES, winCells, randomCard, store, qrSVG };
})();
