// ליגת קרב בצירים – שרת הנקודות (Supabase Edge Function)
// מחליף את השרת שהיה ב-Netlify. אותן פעולות, אותן תשובות.
// הטבלאות נעולות למפתח הציבורי; רק הפונקציה הזו (עם המפתח הסודי שבשרת) כותבת וקוראת.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, apikey, authorization, x-client-info",
  "Access-Control-Max-Age": "86400"
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

// ---------- כלים ----------
const rnd = (n: number, abc: string) => { const b = crypto.getRandomValues(new Uint8Array(n)); let s = ""; for (let i = 0; i < n; i++) s += abc[b[i] % abc.length]; return s; };
const newId = () => rnd(12, "abcdefghijkmnpqrstuvwxyz23456789");
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const newToken = () => b64url(crypto.getRandomValues(new Uint8Array(24)));
const newRecovery = () => rnd(6, "ABCDEFGHJKMNPQRSTUVWXYZ23456789");
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))));
const isCid = (c: unknown) => /^\d{4}$/.test(String(c ?? ""));
const isSid = (s: unknown) => /^[a-z0-9]{12}$/.test(String(s ?? ""));
const int = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000 ? (v as number) : null);
const eq = (a: string, b: string) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

function cleanName(raw: unknown) {
  const s = String(raw ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩<>"`\\]/g, "").replace(/\s+/g, " ").trim();
  return s.length >= 2 && s.length <= 20 ? s : null;
}
const nameKey = (n: string) => n.replace(/[\s.'"׳״-]/g, "").toLowerCase();

type Stu = {
  cid: string; id: string; name: string; name_key: string; total: number; games: number; wins: number;
  joined: number; last: number; token_hash: string; recovery: string; note: string;
  gid: string | null; g_start: number; last_finish: number;
};

function must<T>(r: { data: T; error: unknown }): T { if (r.error) throw r.error; return r.data; }

async function getClass(cid: string) {
  return must(await db.from("liga_classes").select("*").eq("code", cid).maybeSingle()) as { code: string; name: string; created: number } | null;
}
async function readStudent(cid: string, sid: string) {
  return must(await db.from("liga_students").select("*").eq("cid", cid).eq("id", sid).maybeSingle()) as Stu | null;
}
async function auth(b: any) {
  const { c, s, t } = b;
  if (!isCid(c) || !isSid(s) || typeof t !== "string") return null;
  const st = await readStudent(c, s);
  if (!st || !eq(st.token_hash, await sha(t))) return null;
  return st;
}
async function listStudents(cid: string) {
  return (must(await db.from("liga_students").select("*").eq("cid", cid)) || []) as Stu[];
}
const publicRow = (s: Stu) => ({ id: s.id, name: s.name, total: s.total, games: s.games, wins: s.wins });
const ranked = (list: Stu[]) => list.slice().sort((a, b) => b.total - a.total || b.wins - a.wins || a.joined - b.joined);
async function rankOf(cid: string, sid: string) {
  const r = ranked(await listStudents(cid));
  return { rank: r.findIndex(x => x.id === sid) + 1, of: r.length };
}

// ---------- ניקוד ----------
// רביע נכון +1 · פגיעה +2 · הטבעה +5 · סימון נכון בניסיון ראשון +1 · ניצחון +10 · רביע לא נכון −1
const LENS = [2, 3, 3, 4, 5], CELLS = 17, BOARD = 121;
function score(st: any) {
  const k = ["shots", "hits", "qOk", "qBad", "markOk", "markBad", "sunk"].map(n => int(st && st[n]));
  if (k.includes(null)) return null;
  const [shots, hits, qOk, qBad, markOk, markBad, sunk] = k as number[];
  const win = st.win === true;
  if (qOk !== shots || shots > BOARD || hits > shots || hits > CELLS || sunk > 5) return null;
  if (hits < LENS.slice(0, sunk).reduce((a, b) => a + b, 0)) return null;
  if (win && (sunk !== 5 || hits !== CELLS)) return null;
  if (markOk + markBad > shots + qBad + 1) return null;
  const pts = qOk + 2 * hits + 5 * sunk + markOk + (win ? 10 : 0) - qBad;
  return { pts: Math.max(0, pts), win, minSec: Math.max(30, Math.round((shots + qBad + markOk + markBad) * 1.5)) };
}

// ---------- סיסמת מורה ----------
async function pinHash(pin: string, saltHex: string) {
  const salt = new Uint8Array(saltHex.match(/../g)!.map(h => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, key, 256));
}
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
async function cfgGet(key: string) {
  const r = must(await db.from("liga_config").select("value").eq("key", key).maybeSingle()) as { value: any } | null;
  return r ? r.value : null;
}
async function cfgSet(key: string, value: unknown) { must(await db.from("liga_config").upsert({ key, value })); }
async function teacherOk(pin: unknown) {
  const cfg = await cfgGet("pin");
  if (!cfg) return { ok: false, why: "nopin" };
  const lock = (await cfgGet("pinfail")) || { n: 0, t: 0 };
  const now = Date.now();
  if (lock.n >= 10 && now - lock.t < 10 * 60e3) return { ok: false, why: "locked" };
  const good = typeof pin === "string" && /^\d{4,10}$/.test(pin) && eq(await pinHash(pin, cfg.salt), cfg.hash);
  if (!good) {
    const n = now - lock.t > 10 * 60e3 ? 1 : lock.n + 1;
    await cfgSet("pinfail", { n, t: now });
    return { ok: false, why: "bad" };
  }
  if (lock.n) must(await db.from("liga_config").delete().eq("key", "pinfail"));
  return { ok: true };
}
const isDup = (e: any) => e && e.code === "23505";

// ---------- נתיבים ----------
const routes: Record<string, (b: any) => Promise<Response>> = {
  // פעולות תלמיד
  async join(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const cls = await getClass(b.c);
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    const name = cleanName(b.name);
    if (!name) return fail("השם צריך להיות בין 2 ל־20 תווים");
    const list = await listStudents(b.c);
    if (list.some(s => s.name_key === nameKey(name))) return fail("השם הזה כבר תפוס בכיתה. הוסיפו אות או בחרו כינוי אחר.", 409);
    if (list.length >= 60) return fail("הכיתה מלאה", 409);
    const token = newToken();
    for (let i = 0; i < 5; i++) {
      const s = { cid: b.c, id: newId(), name, name_key: nameKey(name), joined: Date.now(), token_hash: await sha(token), recovery: newRecovery() };
      const { error } = await db.from("liga_students").insert(s);
      if (!error) return json({ c: b.c, s: s.id, t: token, name, cls: cls.name, recovery: s.recovery, total: 0 });
      if (!isDup(error)) throw error;
      if (String((error as any).message || "").includes("name_key")) return fail("השם הזה כבר תפוס בכיתה. הוסיפו אות או בחרו כינוי אחר.", 409);
    }
    return fail("משהו השתבש. נסו שוב.", 500);
  },
  async restore(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const code = String(b.recovery || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) return fail("קוד השחזור הוא 6 תווים");
    const cls = await getClass(b.c);
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    const st = must(await db.from("liga_students").select("*").eq("cid", b.c).eq("recovery", code).maybeSingle()) as Stu | null;
    if (!st) return fail("קוד השחזור לא נמצא. בקשו אותו מהמורה.", 404);
    const token = newToken();
    must(await db.from("liga_students").update({ token_hash: await sha(token) }).eq("cid", b.c).eq("id", st.id));
    return json({ c: b.c, s: st.id, t: token, name: st.name, cls: cls.name, recovery: st.recovery, total: st.total });
  },
  async me(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    const cls = await getClass(b.c);
    return json({ name: st.name, cls: cls ? cls.name : "", total: st.total, games: st.games, wins: st.wins, recovery: st.recovery, ...(await rankOf(b.c, st.id)) });
  },
  async start(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    const gid = newId();
    must(await db.from("liga_students").update({ gid, g_start: Date.now() }).eq("cid", b.c).eq("id", st.id));
    return json({ gid });
  },
  async finish(b) {
    const st = await auth(b);
    if (!st) return fail("לא מחוברים", 401);
    if (!st.gid || b.gid !== st.gid) return fail("המשחק הזה כבר נספר", 409);
    const sc = score(b.stats);
    if (!sc) return fail("נתוני המשחק לא תקינים");
    const sec = (Date.now() - st.g_start) / 1000;
    if (sec < sc.minSec) return fail("המשחק נגמר מהר מדי מכדי להיספר");
    if (Date.now() - st.last_finish < 30e3) return fail("לאט לאט 🙂 נסו שוב בעוד רגע", 429);
    const now = Date.now();
    // העדכון קורה רק אם המשחק עוד לא נספר (gid עדיין זהה), כך ששתי שליחות לא ייספרו פעמיים
    const upd = must(await db.from("liga_students")
      .update({ gid: null, total: st.total + sc.pts, games: st.games + 1, wins: st.wins + (sc.win ? 1 : 0), last: now, last_finish: now })
      .eq("cid", b.c).eq("id", st.id).eq("gid", st.gid).eq("total", st.total).select("total")) as { total: number }[];
    if (!upd || !upd.length) return fail("המשחק הזה כבר נספר", 409);
    return json({ pts: sc.pts, total: upd[0].total, ...(await rankOf(b.c, st.id)) });
  },
  async board(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const cls = await getClass(b.c);
    if (!cls) return fail("לא נמצאה כיתה עם הקוד הזה", 404);
    return json({ cls: cls.name, rows: ranked(await listStudents(b.c)).map(publicRow) });
  },

  // פעולות מורה (דורשות סיסמה)
  async "t-setup"(b) {
    if (typeof b.newPin !== "string" || !/^\d{6,10}$/.test(b.newPin)) return fail("הסיסמה צריכה להיות 6–10 ספרות");
    const salt = newSalt();
    const { error } = await db.from("liga_config").insert({ key: "pin", value: { salt, hash: await pinHash(b.newPin, salt) } });
    if (error) { if (isDup(error)) return fail("כבר הוגדרה סיסמה", 409); throw error; }
    return json({ ok: true });
  },
  async "t-login"() { return json({ ok: true }); },
  async "t-pin"(b) {
    if (typeof b.newPin !== "string" || !/^\d{6,10}$/.test(b.newPin)) return fail("הסיסמה צריכה להיות 6–10 ספרות");
    const salt = newSalt();
    await cfgSet("pin", { salt, hash: await pinHash(b.newPin, salt) });
    return json({ ok: true });
  },
  async "t-classes"() {
    const cls = (must(await db.from("liga_classes").select("*").order("created")) || []) as { code: string; name: string; created: number }[];
    const stu = (must(await db.from("liga_students").select("cid")) || []) as { cid: string }[];
    const count: Record<string, number> = {};
    stu.forEach(s => { count[s.cid] = (count[s.cid] || 0) + 1; });
    return json({ classes: cls.map(c => ({ ...c, students: count[c.code] || 0 })) });
  },
  async "t-class-new"(b) {
    const name = cleanName(b.name);
    if (!name) return fail("שם הכיתה צריך להיות בין 2 ל־20 תווים");
    for (let i = 0; i < 20; i++) {
      const r = crypto.getRandomValues(new Uint16Array(1))[0];
      const code = String(1000 + (r % 9000));
      const { error } = await db.from("liga_classes").insert({ code, name, created: Date.now() });
      if (!error) return json({ code, name });
      if (!isDup(error)) throw error;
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
    const note = String(b.note || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 40);
    const r = must(await db.from("liga_students").update({ note }).eq("cid", b.c).eq("id", b.s).select("id")) as unknown[];
    if (!r || !r.length) return fail("התלמיד לא נמצא", 404);
    return json({ ok: true });
  },
  async "t-rename"(b) {
    if (!isCid(b.c) || !isSid(b.s)) return fail("חסרים פרטים");
    const name = cleanName(b.name);
    if (!name) return fail("השם צריך להיות בין 2 ל־20 תווים");
    const { data, error } = await db.from("liga_students").update({ name, name_key: nameKey(name) }).eq("cid", b.c).eq("id", b.s).select("id");
    if (error) { if (isDup(error)) return fail("השם הזה כבר תפוס בכיתה", 409); throw error; }
    if (!data || !data.length) return fail("התלמיד לא נמצא", 404);
    return json({ ok: true });
  },
  async "t-remove"(b) {
    if (!isCid(b.c) || !isSid(b.s)) return fail("חסרים פרטים");
    must(await db.from("liga_students").delete().eq("cid", b.c).eq("id", b.s));
    return json({ ok: true });
  },
  async "t-reset"(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    const r = must(await db.from("liga_students").update({ total: 0, games: 0, wins: 0 }).eq("cid", b.c).select("id")) as unknown[];
    return json({ ok: true, n: r ? r.length : 0 });
  },
  async "t-class-delete"(b) {
    if (!isCid(b.c)) return fail("קוד כיתה לא תקין");
    must(await db.from("liga_classes").delete().eq("code", b.c)); // התלמידים נמחקים איתה
    return json({ ok: true });
  }
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);
  const action = new URL(req.url).pathname.split("/").pop() || "";
  const fn = Object.prototype.hasOwnProperty.call(routes, action) ? routes[action] : null;
  if (!fn) return fail("לא קיים", 404);
  let body: any;
  try { body = await req.json(); } catch { return fail("גוף בקשה לא תקין"); }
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
});
