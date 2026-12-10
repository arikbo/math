// ליגת קרב בצירים – שרת הנקודות
// כל תלמיד נשמר במפתח משלו (stu/<כיתה>/<מזהה>), כך שרק המכשיר שלו כותב אליו.
import { getStore } from "@netlify/blobs";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

const store = () => getStore({ name: "tzirim-liga", consistency: "strong" });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const fail = (msg, status = 400) => json({ error: msg }, status);

// ---------- כלים ----------
const rnd = (n, abc) => { const b = randomBytes(n); let s = ""; for (let i = 0; i < n; i++) s += abc[b[i] % abc.length]; return s; };
const newId = () => rnd(12, "abcdefghijkmnpqrstuvwxyz23456789");
const newToken = () => randomBytes(24).toString("base64url");
const newRecovery = () => rnd(6, "ABCDEFGHJKMNPQRSTUVWXYZ23456789");
const sha = s => createHash("sha256").update(String(s)).digest("hex");
const isCid = c => /^\d{4}$/.test(String(c || ""));
const isSid = s => /^[a-z0-9]{12}$/.test(String(s || ""));
const int = v => (Number.isInteger(v) && v >= 0 && v <= 1000 ? v : null);

function cleanName(raw) {
  let s = String(raw || "").normalize("NFC").replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩<>"`\\]/g, "").replace(/\s+/g, " ").trim();
  return s.length >= 2 && s.length <= 20 ? s : null;
}
const nameKey = n => n.replace(/[\s.'"׳״-]/g, "").toLowerCase();

async function readStudent(cid, sid) { return store().get(`stu/${cid}/${sid}`, { type: "json" }); }
async function writeStudent(cid, s) { await store().setJSON(`stu/${cid}/${s.id}`, s); }
async function auth(body) {
  const { c, s, t } = body;
  if (!isCid(c) || !isSid(s) || typeof t !== "string") return null;
  const st = await readStudent(c, s);
  if (!st || st.tokenHash !== sha(t)) return null;
  return st;
}
async function listStudents(cid) {
  const { blobs } = await store().list({ prefix: `stu/${cid}/` });
  const all = await Promise.all(blobs.map(b => store().get(b.key, { type: "json" })));
  return all.filter(Boolean);
}
const publicRow = s => ({ id: s.id, name: s.name, total: s.total, games: s.games, wins: s.wins });
function ranked(list) {
  return list.slice().sort((a, b) => b.total - a.total || b.wins - a.wins || a.joined - b.joined);
}
async function rankOf(cid, sid) {
  const r = ranked(await listStudents(cid));
  return { rank: r.findIndex(x => x.id === sid) + 1, of: r.length };
}

// ---------- ניקוד ----------
// רביע נכון +1 · פגיעה +2 · הטבעה +5 · סימון נכון בניסיון ראשון +1 · ניצחון +10 · רביע לא נכון −1
const LENS = [2, 3, 3, 4, 5], CELLS = 17, BOARD = 121;
function score(st) {
  const k = ["shots", "hits", "qOk", "qBad", "markOk", "markBad", "sunk"].map(n => int(st && st[n]));
  if (k.includes(null)) return null;
  const [shots, hits, qOk, qBad, markOk, markBad, sunk] = k;
  const win = st.win === true;
  if (qOk !== shots || shots > BOARD || hits > shots || hits > CELLS || sunk > 5) return null;
  if (hits < LENS.slice(0, sunk).reduce((a, b) => a + b, 0)) return null;
  if (win && (sunk !== 5 || hits !== CELLS)) return null;
  if (markOk + markBad > shots + qBad + 1) return null;
  const pts = qOk + 2 * hits + 5 * sunk + markOk + (win ? 10 : 0) - qBad;
  return { pts: Math.max(0, pts), win, minSec: Math.max(30, Math.round((shots + qBad + markOk + markBad) * 1.5)) };
}

// ---------- סיסמת מורה ----------
function pinHash(pin, salt) { return scryptSync(String(pin), salt, 32).toString("hex"); }
async function teacherOk(pin) {
  const cfg = await store().get("cfg/pin", { type: "json" });
  if (!cfg) return { ok: false, why: "nopin" };
  const lock = (await store().get("cfg/pinfail", { type: "json" })) || { n: 0, t: 0 };
  const now = Date.now();
  if (lock.n >= 10 && now - lock.t < 10 * 60e3) return { ok: false, why: "locked" };
  const good = typeof pin === "string" && /^\d{4,10}$/.test(pin) &&
    timingSafeEqual(Buffer.from(pinHash(pin, cfg.salt), "hex"), Buffer.from(cfg.hash, "hex"));
  if (!good) {
    const n = now - lock.t > 10 * 60e3 ? 1 : lock.n + 1;
    await store().setJSON("cfg/pinfail", { n, t: now });
    return { ok: false, why: "bad" };
  }
  if (lock.n) await store().delete("cfg/pinfail");
  return { ok: true };
}

// ---------- נתיבים ----------
const routes = {
  // פעולות תלמיד
  async join(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const cls = await store().get(`cls/${b.c}`, { type: "json" });
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    const name = cleanName(b.name);
    if (!name) return fail("השם צריך להיות בין 2 ל־20 תווים");
    const list = await listStudents(b.c);
    if (list.some(s => nameKey(s.name) === nameKey(name))) return fail("השם הזה כבר תפוס בכיתה. הוסיפו אות או בחרו כינוי אחר.", 409);
    if (list.length >= 60) return fail("הכיתה מלאה", 409);
    const token = newToken();
    const s = { id: newId(), name, total: 0, games: 0, wins: 0, joined: Date.now(), last: 0,
      tokenHash: sha(token), recovery: newRecovery(), note: "", gid: null, gStart: 0, lastFinish: 0 };
    await writeStudent(b.c, s);
    return json({ c: b.c, s: s.id, t: token, name, cls: cls.name, recovery: s.recovery, total: 0 });
  },
  async restore(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const code = String(b.recovery || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) return fail("קוד השחזור הוא 6 תווים");
    const cls = await store().get(`cls/${b.c}`, { type: "json" });
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    const st = (await listStudents(b.c)).find(s => s.recovery === code);
    if (!st) return fail("קוד השחזור לא נמצא. בקשו אותו מהמורה.", 404);
    const token = newToken();
    st.tokenHash = sha(token);
    await writeStudent(b.c, st);
    return json({ c: b.c, s: st.id, t: token, name: st.name, cls: cls.name, recovery: st.recovery, total: st.total });
  },
  async me(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    const cls = await store().get(`cls/${b.c}`, { type: "json" });
    return json({ name: st.name, cls: cls ? cls.name : "", total: st.total, games: st.games, wins: st.wins, recovery: st.recovery, ...(await rankOf(b.c, st.id)) });
  },
  async start(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    st.gid = newId(); st.gStart = Date.now();
    await writeStudent(b.c, st);
    return json({ gid: st.gid });
  },
  async finish(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    if (!st.gid || b.gid !== st.gid) return fail("המשחק הזה כבר נספר", 409);
    const sc = score(b.stats);
    if (!sc) return fail("נתוני המשחק לא תקינים");
    const sec = (Date.now() - st.gStart) / 1000;
    if (sec < sc.minSec) return fail("המשחק נגמר מהר מדי מכדי להיספר");
    if (Date.now() - st.lastFinish < 30e3) return fail("לאט לאט 🙂 נסו שוב בעוד רגע", 429);
    st.gid = null; st.total += sc.pts; st.games += 1; if (sc.win) st.wins += 1;
    st.last = st.lastFinish = Date.now();
    await writeStudent(b.c, st);
    return json({ pts: sc.pts, total: st.total, ...(await rankOf(b.c, st.id)) });
  },
  async board(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const cls = await store().get(`cls/${b.c}`, { type: "json" });
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    return json({ cls: cls.name, rows: ranked(await listStudents(b.c)).map(publicRow) });
  },

  // פעולות מורה (דורשות סיסמה)
  async "t-setup"(b) {
    if (typeof b.newPin !== "string" || !/^\d{6,10}$/.test(b.newPin)) return fail("הסיסמה צריכה להיות 6–10 ספרות");
    const salt = randomBytes(16).toString("hex");
    const res = await store().setJSON("cfg/pin", { salt, hash: pinHash(b.newPin, salt) }, { onlyIfNew: true });
    if (!res.modified) return fail("כבר הוגדרה סיסמה", 409);
    return json({ ok: true });
  },
  async "t-login"() { return json({ ok: true }); },
  async "t-pin"(b) {
    if (typeof b.newPin !== "string" || !/^\d{6,10}$/.test(b.newPin)) return fail("הסיסמה צריכה להיות 6–10 ספרות");
    const salt = randomBytes(16).toString("hex");
    await store().setJSON("cfg/pin", { salt, hash: pinHash(b.newPin, salt) });
    return json({ ok: true });
  },
  async "t-classes"() {
    const { blobs } = await store().list({ prefix: "cls/" });
    const cls = (await Promise.all(blobs.map(x => store().get(x.key, { type: "json" })))).filter(Boolean);
    const counts = await Promise.all(cls.map(c => store().list({ prefix: `stu/${c.code}/` }).then(r => r.blobs.length)));
    return json({ classes: cls.map((c, i) => ({ ...c, students: counts[i] })).sort((a, b) => a.created - b.created) });
  },
  async "t-class-new"(b) {
    const name = cleanName(b.name);
    if (!name) return fail("שם הכיתה צריך להיות בין 2 ל־20 תווים");
    for (let i = 0; i < 20; i++) {
      const code = String(1000 + (randomBytes(2).readUInt16BE(0) % 9000));
      const r = await store().setJSON(`cls/${code}`, { code, name, created: Date.now() }, { onlyIfNew: true });
      if (r.modified) return json({ code, name });
    }
    return fail("לא הצלחתי ליצור קוד, נסו שוב", 500);
  },
  async "t-students"(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const rows = ranked(await listStudents(b.c)).map(s => ({ ...publicRow(s), recovery: s.recovery, note: s.note || "", last: s.last, joined: s.joined }));
    return json({ rows });
  },
  async "t-note"(b) {
    if (!isCid(b.c) || !isSid(b.s)) return fail("חסרים פרטים");
    const st = await readStudent(b.c, b.s);
    if (!st) return fail("התלמיד לא נמצא", 404);
    st.note = String(b.note || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 40);
    await writeStudent(b.c, st);
    return json({ ok: true });
  },
  async "t-rename"(b) {
    if (!isCid(b.c) || !isSid(b.s)) return fail("חסרים פרטים");
    const name = cleanName(b.name);
    if (!name) return fail("השם צריך להיות בין 2 ל־20 תווים");
    const st = await readStudent(b.c, b.s);
    if (!st) return fail("התלמיד לא נמצא", 404);
    st.name = name;
    await writeStudent(b.c, st);
    return json({ ok: true });
  },
  async "t-remove"(b) {
    if (!isCid(b.c) || !isSid(b.s)) return fail("חסרים פרטים");
    await store().delete(`stu/${b.c}/${b.s}`);
    return json({ ok: true });
  },
  async "t-reset"(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const list = await listStudents(b.c);
    await Promise.all(list.map(s => { s.total = 0; s.games = 0; s.wins = 0; return writeStudent(b.c, s); }));
    return json({ ok: true, n: list.length });
  },
  async "t-class-delete"(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const { blobs } = await store().list({ prefix: `stu/${b.c}/` });
    await Promise.all(blobs.map(x => store().delete(x.key)));
    await store().delete(`cls/${b.c}`);
    return json({ ok: true });
  }
};

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);
  const action = new URL(req.url).pathname.split("/").pop();
  const fn = routes[action];
  if (!fn) return fail("לא קיים", 404);
  let body;
  try { body = await req.json(); } catch (e) { return fail("גוף בקשה לא תקין"); }
  if (!body || typeof body !== "object") return fail("גוף בקשה לא תקין");
  try {
    if (action.startsWith("t-") && action !== "t-setup") {
      const ok = await teacherOk(body.pin);
      if (!ok.ok) return fail(ok.why === "locked" ? "יותר מדי ניסיונות. נסו שוב בעוד 10 דקות." : ok.why === "nopin" ? "עוד לא הוגדרה סיסמה" : "סיסמה שגויה", 403);
    }
    return await fn(body);
  } catch (e) {
    console.error(action, e);
    return fail("שגיאת שרת", 500);
  }
};

export const config = { path: "/api/*" };
