// Misir Bələdçi API — trip-code protected gateway: shared data + AI + push. Separate tables (eg_*) — never touches the Vienna app.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const PEOPLE = ["Rauf", "Leyla", "Sədaqət"];
const LOC_KEY = /^loc:(Rauf|Leyla|Sədaqət)$/;
const TZ = "Africa/Cairo";
const APP_URL = "https://misir-beledci.onrender.com";
const keys = () => ({ claude: Deno.env.get("ANTHROPIC_API_KEY") || "", gemini: Deno.env.get("GEMINI_API_KEY") || "" });

const cfgCache: Record<string, { v: string; t: number }> = {};
async function cfg(key: string, def = ""): Promise<string> {
  const c = cfgCache[key];
  if (c && Date.now() - c.t < 60_000) return c.v;
  const { data } = await sb.from("eg_config").select("value").eq("key", key).maybeSingle();
  const v = data?.value ?? def;
  cfgCache[key] = { v, t: Date.now() };
  return v;
}
async function kvGet(key: string) { const { data } = await sb.from("eg_kv").select("value").eq("key", key).maybeSingle(); return data?.value ?? null; }
async function kvPut(key: string, value: unknown) { await sb.from("eg_kv").upsert({ key, value, updated_at: new Date().toISOString() }); }
async function logErr(op: string, who: string, err: unknown, extra?: unknown) {
  try {
    const log = (await kvGet("errlog")) as any[] ?? [];
    const e = { t: new Date().toISOString(), op, who, err: String((err as any)?.code ?? (err as any)?.message ?? err).slice(0, 160), detail: String((err as any)?.detail ?? extra ?? "").slice(0, 200) };
    await kvPut("errlog", [e, ...(Array.isArray(log) ? log : [])].slice(0, 60));
  } catch { /* never block */ }
}
async function models() { try { return JSON.parse(await cfg("models", "{}")); } catch { return {}; } }
async function pick(): Promise<"claude" | "gemini" | null> {
  const k = keys(); const pref = await cfg("provider_text", "auto");
  if (pref === "claude" && k.claude) return "claude";
  if (pref === "gemini" && k.gemini) return "gemini";
  for (const p of ["claude", "gemini"] as const) if (k[p]) return p;
  return null;
}
const vParts = (t: number) => { const o: Record<string, string> = {}; new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(t)).forEach((p) => o[p.type] = p.value); return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour === "24" ? "00" : o.hour}:${o.minute}` }; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  if (b && (b.op === "push.tick" || b.op === "brief.preview")) {
    if (!b.cron || b.cron !== (await cfg("cron_secret"))) return json({ error: "forbidden" }, 403);
    return json(b.op === "push.tick" ? await pushTick() : await briefMsg(String(b.date)));
  }
  const code = await cfg("trip_code");
  if (!b || !code || b.k !== code) return json({ error: "forbidden" }, 403);
  let users: Record<string, string> = {};
  try { users = JSON.parse(await cfg("users", "{}")); } catch { /* */ }
  const uname = users[String(b.u ?? "")];
  if (!uname) return json({ error: "no_user" }, 403);
  const admin = uname === "admin";
  const who = admin ? (PEOPLE.includes(b.as) ? b.as : "") : uname;
  b.who = who; b.sbx = admin; // the admin (Kənan) test link is a sandbox: its writes never reach the travellers
  const k = keys();
  const aiOn = !!(k.claude || k.gemini);
  const op = String(b.op ?? "");
  // usage stats from day one: who · which function · when (never any content)
  if (who && !admin && !["sync", "ping", "use", "push.sub", "kv.set"].includes(op))
    await sb.from("eg_usage").insert({ who, ev: "op:" + op.slice(0, 30) }).then(() => {}, () => {});
  try {
    switch (op) {
      case "use": {
        if (!who || admin) return json({ ok: true });
        const now = Date.now();
        const rows = (Array.isArray(b.ev) ? b.ev : []).slice(0, 80).filter((x: any) => x && /^[a-z0-9:._-]{1,40}$/.test(String(x.e)))
          .map((x: any) => { const t = Number(x.t); return { who, ev: String(x.e), ts: new Date(t > now - 3 * 86400000 && t <= now + 60000 ? t : now).toISOString() }; });
        if (rows.length) await sb.from("eg_usage").insert(rows);
        return json({ ok: true });
      }
      case "ping": return json({ ok: true, ai: aiOn, who, admin, vapid: await cfg("vapid_pub") });
      case "sync": {
        const [ex, kv] = await Promise.all([
          admin ? sb.from("eg_expenses").select("*").or("priv.eq.false,sbx.eq.true").order("ts", { ascending: false }).limit(1500)
            : sb.from("eg_expenses").select("*").eq("sbx", false).or(`priv.eq.false,by.eq.${who || "-"}`).order("ts", { ascending: false }).limit(1500),
          sb.from("eg_kv").select("key,value,updated_at"),
        ]);
        if (ex.error) throw ex.error;
        if (kv.error) throw kv.error;
        const kvm: Record<string, unknown> = {};
        for (const r of kv.data ?? []) if (!/^(pushlog|errlog|brief:|inbox:|sbx:)/.test(r.key)) kvm[r.key] = r.value;
        if (admin) for (const r of kv.data ?? []) if (r.key.startsWith("sbx:")) kvm[r.key.slice(4)] = r.value;
        const ib = (kv.data ?? []).find((r: any) => r.key === "inbox:" + (admin ? "admin" : who));
        return json({ expenses: ex.data, kv: kvm, inbox: ib?.value ?? [], ai: aiOn, who, admin });
      }
      case "exp.add": case "exp.upd": {
        if (!who) return json({ error: "no_user" }, 403);
        const r = b.row ?? {};
        const azn = Number(r.azn);
        const parts = Array.isArray(r.parts) ? r.parts.filter((p: string) => PEOPLE.includes(p)) : [];
        if (!(azn > 0 && azn < 1000000) || !PEOPLE.includes(r.payer) || !parts.length) return json({ error: "invalid" }, 400);
        if (r.priv === true && (r.payer !== who || parts.length !== 1 || parts[0] !== who)) return json({ error: "invalid" }, 400);
        const cat = r.cat ? String(r.cat).slice(0, 30) : null;
        // tax-free is only for goods you take home — never hotel, food, transport, tickets or tours
        const tfOk = !/(Otel|Yemək|Kafe|Nəqliyyat|Taksi|Bilet|Tur|Bahşiş)/.test(cat ?? "") && !/(otel|hotel|rixos|pyramisa|restoran|restaurant|kafe|cafe|taksi|taxi|uber|bilet|ticket|tur\b|tour|ekskursiya|cruise|felucca|bahşiş|bakhshish)/i.test(String(r.d ?? ""));
        const row = { d: String(r.d ?? "Xərc").slice(0, 80), azn: Math.round(azn * 100) / 100, orig: r.orig != null ? Math.round(Number(r.orig) * 100) / 100 : null,
          cur: ["EGP", "USD", "AZN", "EUR"].includes(r.cur) ? r.cur : "EGP", payer: r.payer, parts, cat, priv: r.priv === true, tf: r.tf === true && tfOk };
        if (op === "exp.add") {
          const { data, error } = await sb.from("eg_expenses").insert({ ...row, by: who, ts: Number(r.ts) || Date.now(), sbx: admin }).select().single();
          if (error) throw error;
          return json({ row: data });
        }
        const { data: old } = await sb.from("eg_expenses").select("priv,by,sbx").eq("id", String(b.id)).maybeSingle();
        if (!old || old.sbx !== admin) return json({ error: "not_found" }, 404);
        if (old.priv && old.by !== who) return json({ error: "forbidden" }, 403);
        const { data, error } = await sb.from("eg_expenses").update(row).eq("id", String(b.id)).select().single();
        if (error) throw error;
        return json({ row: data });
      }
      case "exp.del": {
        const { data: row } = await sb.from("eg_expenses").select("priv,by").eq("id", String(b.id)).maybeSingle();
        if (row && row.priv && row.by !== who) return json({ error: "forbidden" }, 403);
        const { error } = await sb.from("eg_expenses").delete().eq("id", String(b.id)).eq("sbx", admin);
        if (error) throw error;
        return json({ ok: true });
      }
      case "kv.set": {
        const key = String(b.key || ""), v = b.value;
        if (key === "prog") {
          if (!v || typeof v !== "object" || Array.isArray(v) || JSON.stringify(v).length > 30000) return json({ error: "invalid" }, 400);
        } else if (LOC_KEY.test(key)) {
          if (key !== "loc:" + who) return json({ error: "forbidden" }, 403);
          if (v !== null && !(v && typeof v.lat === "number" && typeof v.lng === "number")) return json({ error: "invalid" }, 400);
        } else if ((key === "plan" || key === "live" || key === "notice") && admin && b.real === true) {
          // only Kənan's test link may publish a new plan / live info, and only when it says so explicitly
          if (JSON.stringify(v).length > 200000) return json({ error: "invalid" }, 400);
          await kvPut(key, v); return json({ ok: true, published: true });
        } else return json({ error: "readonly" }, 400);
        const kk = admin ? "sbx:" + key : key;
        if (v === null) { await sb.from("eg_kv").delete().eq("key", kk); return json({ ok: true }); }
        const val = key === "prog" ? v : { lat: v.lat, lng: v.lng, acc: Number(v.acc) || 0, ts: Date.now() };
        await kvPut(kk, val);
        return json({ ok: true });
      }
      case "photo.add": {
        const t = String(b.thumb || "");
        if (!t.startsWith("data:image/jpeg;base64,") || t.length > 190000) return json({ error: "invalid" }, 400);
        if (!who) return json({ error: "no_user" }, 403);
        const { error } = await sb.from("eg_photos").insert({ ts: Number(b.ts) || Date.now(), who, name: String(b.name ?? "").slice(0, 100), poi: String(b.poi ?? "").slice(0, 40), thumb: t, priv: b.priv === true, sbx: admin });
        if (error) throw error;
        return json({ ok: true });
      }
      case "photos": {
        const q = admin ? sb.from("eg_photos").select("id,ts,who,name,poi,thumb,priv").or("priv.eq.false,sbx.eq.true")
          : sb.from("eg_photos").select("id,ts,who,name,poi,thumb,priv").eq("sbx", false).or(`priv.eq.false,who.eq.${who || "-"}`);
        const { data, error } = await q.order("ts", { ascending: false }).limit(150);
        if (error) throw error;
        return json({ photos: data });
      }
      case "photo.del": {
        const { error } = await sb.from("eg_photos").delete().eq("id", String(b.id)).eq("who", who).eq("sbx", admin);
        if (error) throw error;
        return json({ ok: true });
      }
      // ---- 📔 memories: private per person (only the writer sees them) ----
      case "notes": {
        if (!who) return json({ notes: [] });
        const { data, error } = await sb.from("eg_notes").select("id,day,txt,ts").eq("by", who).eq("sbx", admin).order("ts", { ascending: true });
        if (error) throw error;
        return json({ notes: data });
      }
      case "note.add": {
        if (!who) return json({ error: "no_user" }, 403);
        const txt = String(b.txt ?? "").trim().slice(0, 3000), day = String(b.day ?? "").slice(0, 10);
        if (!txt || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "invalid" }, 400);
        const { data, error } = await sb.from("eg_notes").insert({ by: who, day, txt, ts: Date.now(), sbx: admin }).select("id,day,txt,ts").single();
        if (error) throw error;
        return json({ note: data });
      }
      case "note.del": {
        const { error } = await sb.from("eg_notes").delete().eq("id", String(b.id)).eq("by", who).eq("sbx", admin);
        if (error) throw error;
        return json({ ok: true });
      }
      case "bookings": {
        const q = admin ? sb.from("eg_bookings").select("*").or("and(shared.eq.true,sbx.eq.false),sbx.eq.true")
          : sb.from("eg_bookings").select("*").eq("sbx", false).or(`shared.eq.true,by.eq.${who || "-"}`);
        const { data, error } = await q.order("at", { ascending: true });
        if (error) throw error;
        return json({ bookings: data, vapid: await cfg("vapid_pub") });
      }
      case "booking.add": case "booking.upd": {
        if (!who && !admin) return json({ error: "no_user" }, 403);
        const r = b.row ?? {};
        const at = new Date(String(r.at ?? "")); const title = String(r.title ?? "").trim().slice(0, 100);
        if (!title || isNaN(at.getTime())) return json({ error: "invalid" }, 400);
        const img = typeof r.img === "string" && r.img.startsWith("data:image/jpeg;base64,") && r.img.length < 700000 ? r.img : (r.img === null ? null : undefined);
        const row: Record<string, unknown> = { title, at: at.toISOString(), shared: r.shared !== false, poi: r.poi ? String(r.poi).slice(0, 40) : null, place: String(r.place ?? "").slice(0, 120), note: String(r.note ?? "").slice(0, 600), lead_min: Math.max(0, Math.min(1440, Number(r.lead_min) || 60)), sent: false };
        if (img !== undefined) row.img = img;
        // Kənan's admin link may add real shared bookings (tickets he sends) when it says so explicitly
        const real = admin && b.real === true;
        if (op === "booking.add") {
          const { data, error } = await sb.from("eg_bookings").insert({ ...row, by: who || "Kənan", sbx: admin && !real }).select().single();
          if (error) throw error;
          return json({ booking: data });
        }
        let q = sb.from("eg_bookings").update(row).eq("id", String(b.id));
        if (!real) q = q.eq("sbx", admin).eq("by", who || "Kənan");
        const { data, error } = await q.select().single();
        if (error) throw error;
        return json({ booking: data });
      }
      case "booking.del": {
        let q = sb.from("eg_bookings").delete().eq("id", String(b.id));
        if (!(admin && b.real === true)) q = q.eq("sbx", admin).eq("by", who || "Kənan");
        const { error } = await q;
        if (error) throw error;
        return json({ ok: true });
      }
      case "push.sub": {
        if (!who && !admin) return json({ error: "no_user" }, 403);
        const sub = b.sub;
        if (!sub || typeof sub.endpoint !== "string" || !sub.keys) return json({ error: "invalid" }, 400);
        const { error } = await sb.from("eg_push_subs").upsert({ endpoint: sub.endpoint, who: admin ? "admin" : who, sub });
        if (error) throw error;
        return json({ ok: true });
      }
      case "push.test": {
        const res = await sendToR([admin ? "admin" : who], { title: "🔔 Misir Bələdçi", body: "Bildirişlər işləyir! Səhər brifinqi və xatırlatmalar bura gələcək." });
        return json({ sent: res.filter((r) => r.status >= 200 && r.status < 300).length, results: res });
      }
      case "push.send": {
        if (!admin) return json({ error: "forbidden" }, 403);
        const to = (Array.isArray(b.to) ? b.to : PEOPLE).filter((p: string) => PEOPLE.includes(p));
        const msg = { title: String(b.title ?? "").slice(0, 80), body: String(b.body ?? "").slice(0, 400), url: "./" };
        if (!msg.title) return json({ error: "invalid" }, 400);
        const res = await sendToR(to, msg);
        await sendToR(["admin"], { ...msg, title: `📋 ${to.join(", ")}: ${msg.title}` });
        return json({ results: res });
      }
      case "admin.status": {
        if (!admin) return json({ error: "forbidden" }, 403);
        const [{ data: subs }, { data: use }, err, plog] = await Promise.all([
          sb.from("eg_push_subs").select("who,created_at"),
          sb.from("eg_usage").select("who,ev,ts").order("ts", { ascending: false }).limit(300),
          kvGet("errlog"), kvGet("pushlog"),
        ]);
        return json({ subs, use, errlog: err ?? [], pushlog: plog ?? [] });
      }
      case "tts": return await freeTts(b);
      case "gt": return await freeTranslate(b);
      case "ai": return await aiText(b);
      default: return json({ error: "unknown_op" }, 400);
    }
  } catch (e) {
    await logErr(op, who, e);
    return json({ error: String((e as any)?.message ?? e) }, 500);
  }
});

/* ------------------------------------------------------------------ push */
type PushRes = { who: string; ep: string; status: number; err?: string };
async function sendToR(people: string[], msg: { title: string; body: string; url?: string }): Promise<PushRes[]> {
  const pub = await cfg("vapid_pub"), priv = await cfg("vapid_priv");
  if (!pub || !priv) return [{ who: "-", ep: "", status: 0, err: "no_vapid" }];
  webpush.setVapidDetails(APP_URL, pub, priv);
  // every message also lands in the in-app 🔔 list — so nothing is lost if notifications are off
  for (const w of people) {
    try {
      const list = (await kvGet("inbox:" + w)) as any[] ?? [];
      await kvPut("inbox:" + w, [{ t: Date.now(), title: msg.title.slice(0, 90), body: String(msg.body ?? "").slice(0, 500) }, ...(Array.isArray(list) ? list : [])].slice(0, 60));
    } catch { /* */ }
  }
  const { data } = await sb.from("eg_push_subs").select("endpoint,sub,who").in("who", people);
  const out: PushRes[] = [];
  for (const s of data ?? []) {
    const ep = String(s.endpoint).slice(0, 40);
    try { const r: any = await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: "high" }); out.push({ who: s.who, ep, status: r?.statusCode ?? 201 }); }
    catch (e: any) {
      out.push({ who: s.who, ep, status: e?.statusCode ?? -1, err: String(e?.body || e?.message || e).slice(0, 200) });
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("eg_push_subs").delete().eq("endpoint", s.endpoint);
    }
  }
  try {
    const log = (await kvGet("pushlog")) as any[] ?? [];
    const add = out.length ? out.map((r) => ({ ...r, t: new Date().toISOString(), title: msg.title.slice(0, 40) })) : [{ who: people.join(","), ep: "", status: 0, err: "no_subscription", t: new Date().toISOString(), title: msg.title.slice(0, 40) }];
    await kvPut("pushlog", [...add, ...(Array.isArray(log) ? log : [])].slice(0, 40));
  } catch { /* */ }
  return out;
}

// ☀️ morning briefing, built from the shared plan (eg_kv "plan" — the same plan the app shows)
async function briefMsg(date: string) {
  const plan = (await kvGet("plan")) as any;
  const day = (plan?.days ?? []).find((d: any) => d.d === date);
  if (!day) return null;
  let wx: any = null;
  try {
    const c = day.city === "sharm" ? [27.95, 34.36] : [30.0444, 31.2357];
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&daily=temperature_2m_max,temperature_2m_min,sunset&timezone=Africa%2FCairo&forecast_days=10`, { signal: AbortSignal.timeout(5000) })).json();
    const i = (j.daily?.time ?? []).indexOf(date);
    if (i >= 0) wx = { hi: Math.round(j.daily.temperature_2m_max[i]), lo: Math.round(j.daily.temperature_2m_min[i]), txt: "gün batır " + String(j.daily.sunset[i] ?? "").slice(11, 16) };
  } catch { /* weather is optional */ }
  const items = (day.items ?? []).filter((i: any) => !i.opt && (date !== vParts(Date.now()).date || (i.t ?? "") >= vParts(Date.now()).time)).slice(0, 4).map((i: any) => `${i.tl ?? i.t} ${i.n}`);
  const dayStart = new Date(`${date}T00:00:00+02:00`).toISOString(), dayEnd = new Date(`${date}T23:59:59+02:00`).toISOString();
  const { data: bks } = await sb.from("eg_bookings").select("title,at").eq("shared", true).eq("sbx", false).gte("at", new Date(Math.max(Date.now(), Date.parse(dayStart))).toISOString()).lte("at", dayEnd).order("at");
  const hm = (iso: string) => vParts(new Date(iso).getTime()).time;
  const lines = [
    wx ? `🌤 ${wx.hi}° / ${wx.lo}°${wx.txt ? ", " + wx.txt : ""}` : "",
    `🗓 ${items.join(" · ")}`,
    (bks ?? []).length ? `🎟 ${(bks ?? []).map((x: any) => hm(x.at) + " " + x.title).join(" · ")}` : "",
    day.tip ? `💡 ${day.tip}` : "",
  ].filter(Boolean);
  return { title: `☀️ ${day.title}`, body: lines.join("\n"), url: "./?go=plan" };
}
async function pushTick() {
  const now = Date.now(); const vp = vParts(now);
  const plan = (await kvGet("plan")) as any;
  const day = (plan?.days ?? []).find((d: any) => d.d === vp.date);
  const at = day?.brief ?? "07:30";
  let briefed = false;
  if (day && vp.time >= at && vp.time < "12:00") {
    const flag = "brief:" + vp.date;
    if (!(await kvGet(flag))) {
      await kvPut(flag, { ts: now });
      const m = await briefMsg(vp.date);
      if (m) { await sendToR(PEOPLE, m); await sendToR(["admin"], { ...m, title: "📋 Hamıya: " + m.title }); briefed = true; }
    }
  }
  const { data } = await sb.from("eg_bookings").select("*").eq("sent", false).lte("at", new Date(now + 1440 * 60000).toISOString()).gte("at", new Date(now - 3600000).toISOString());
  let sent = 0;
  for (const bk of data ?? []) {
    const due = new Date(bk.at).getTime() - (bk.lead_min ?? 60) * 60000;
    if (due > now) continue;
    const mins = Math.max(0, Math.round((new Date(bk.at).getTime() - now) / 60000));
    const t = vParts(new Date(bk.at).getTime()).time;
    const people = bk.sbx ? ["admin"] : bk.shared ? PEOPLE : [bk.by];
    const rm = { title: `⏰ ${mins > 0 ? (mins >= 90 ? Math.round(mins / 60) + " saat" : mins + " dəq") + " sonra" : "İndi"}: ${bk.title}`, body: `${t}${bk.place ? " · " + bk.place : ""}${bk.note ? "\n" + bk.note : ""}` };
    const r = await sendToR(people, rm);
    sent += r.filter((x) => x.status >= 200 && x.status < 300).length;
    if (!bk.sbx) await sendToR(["admin"], { ...rm, title: "📋 " + (bk.shared ? "Hamıya" : bk.by + "-a") + ": " + rm.title });
    await sb.from("eg_bookings").update({ sent: true }).eq("id", bk.id);
  }
  return { ok: true, sent, briefed };
}

/* ------------------------------------------------------------------ free speech + translation (no AI cost) */
async function freeTts(b: any): Promise<Response> {
  let tl = String(b.tl ?? "ar"); if (!["ar", "en", "tr", "az", "ru"].includes(tl)) tl = "ar";
  let q = String(b.q ?? "").replace(/\s+/g, " ").trim().slice(0, 1500);
  if (!q) return json({ error: "invalid" }, 400);
  if (tl === "az") { tl = "tr"; q = q.replace(/ə/g, "e").replace(/Ə/g, "E").replace(/x/g, "h").replace(/X/g, "H").replace(/q/g, "g").replace(/Q/g, "G"); }
  const chunks: string[] = [];
  for (const sent of q.match(/[^.!?;:؟،]+[.!?;:؟،]*/g) ?? [q]) {
    let s = sent.trim(); if (!s) continue;
    while (s.length > 190) { let cut = s.lastIndexOf(" ", 190); if (cut < 60) cut = 190; chunks.push(s.slice(0, cut)); s = s.slice(cut).trim(); }
    const last = chunks[chunks.length - 1];
    if (last && last.length + s.length + 1 <= 190) chunks[chunks.length - 1] = last + " " + s; else chunks.push(s);
  }
  try {
    const parts = await Promise.all(chunks.slice(0, 12).map(async (c, i) => {
      const r = await fetch(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&total=${chunks.length}&idx=${i}&textlen=${c.length}&q=${encodeURIComponent(c)}`, { headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", referer: "https://translate.google.com/" } });
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("audio")) throw new Error("tts " + r.status);
      return new Uint8Array(await r.arrayBuffer());
    }));
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return new Response(out, { headers: { ...CORS, "content-type": "audio/mpeg", "cache-control": "private, max-age=86400" } });
  } catch { return json({ error: "upstream" }, 502); }
}
async function freeTranslate(b: any): Promise<Response> {
  const q = String(b.q ?? "").slice(0, 1500).trim();
  const sl = /^[a-z]{2}$|^auto$/.test(b.sl) ? b.sl : "auto", tl = /^[a-z]{2}$/.test(b.tl) ? b.tl : "ar";
  if (!q) return json({ error: "invalid" }, 400);
  try {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&dt=rm&q=${encodeURIComponent(q)}`, { headers: { "user-agent": "Mozilla/5.0" } });
    if (r.ok) {
      const j = await r.json();
      const segs = (j?.[0] ?? []);
      const text = segs.map((x: any) => (typeof x?.[0] === "string" ? x[0] : "")).join("").trim();
      const translit = segs.map((x: any) => (x && x[0] == null && typeof x?.[2] === "string" ? x[2] : "")).join(" ").trim();
      if (text) return json({ text, translit, src: j?.[2] ?? sl, via: "google" });
    }
  } catch { /* fall through */ }
  try {
    const pair = `${sl === "auto" ? "az" : sl}|${tl}`;
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${pair}`);
    if (r.ok) { const j = await r.json(); const text = String(j?.responseData?.translatedText ?? "").trim(); if (text && j?.responseStatus === 200) return json({ text, src: sl, via: "mymemory" }); }
  } catch { /* */ }
  return json({ error: "upstream" }, 502);
}

/* ------------------------------------------------------------------ AI (streaming), with a daily cap */
async function allow(mode: string, who: string, provider: string): Promise<boolean> {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await sb.from("eg_ai_log").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((count ?? 0) >= Number(await cfg("ai_daily_limit", "600"))) return false;
  await sb.from("eg_ai_log").insert({ mode: mode.slice(0, 20), who: who.slice(0, 20), provider });
  return true;
}
function cleanMessages(b: any) {
  const m = Array.isArray(b.messages) ? b.messages.slice(-12) : [];
  return m.filter((x: any) => (x.role === "user" || x.role === "assistant") && typeof x.content === "string").map((x: any) => ({ role: x.role, content: x.content.slice(0, 12000) }));
}
async function aiText(b: any): Promise<Response> {
  const prov = await pick();
  if (!prov) return json({ error: "no_key" }, 503);
  if (!(await allow(String(b.mode ?? ""), b.sbx ? "admin" : String(b.who ?? ""), prov))) return json({ error: "rate_limited" }, 429);
  const msgs = cleanMessages(b);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "invalid" }, 400);
  const tier = ["fast", "vision"].includes(b.tier) ? b.tier : "fast";
  const M = await models();
  const maxTok = Math.min(Number(b.max_tokens) || 900, 1600);
  const image = typeof b.image === "string" && b.image.length < 3_000_000 ? b.image : null;
  const system = typeof b.system === "string" ? b.system.slice(0, 8000) : undefined;
  const think = b.think === "minimal" ? "minimal" : "low"; // "minimal" = answer at once (short recognition step)
  return prov === "claude"
    ? claudeStream(M.claude?.[tier] || "claude-haiku-5-5", msgs, image, system, maxTok)
    : geminiStream(M.gemini?.[tier] || "gemini-3.8-flash", msgs, image, system, maxTok, think);
}
const textStream = (gen: (push: (t: string) => void) => Promise<void>) => {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({ async start(ctrl) { try { await gen((t) => ctrl.enqueue(enc.encode(t))); } finally { ctrl.close(); } } }),
    { headers: { ...CORS, "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" } });
};
async function sseLines(body: ReadableStream<Uint8Array>, onData: (d: any) => void) {
  const reader = body.getReader(); const dec = new TextDecoder(); let buf = "";
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith("data:")) continue; try { onData(JSON.parse(line.slice(5))); } catch { /* */ } }
  }
}
async function claudeStream(model: string, msgs: any[], image: string | null, system: string | undefined, maxTok: number) {
  const messages = msgs.map((m) => ({ ...m }));
  if (image) messages[messages.length - 1].content = [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } }, { type: "text", text: messages[messages.length - 1].content }];
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": keys().claude, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model, max_tokens: maxTok, messages, system, stream: true }) });
  if (!r.ok || !r.body) return upstreamError(r);
  return textStream((push) => sseLines(r.body!, (ev) => { if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") push(ev.delta.text); }));
}
const gemChain = (m: string) => m === "gemini-3.1-flash-lite" ? [m, "gemini-3.8-flash"] : [m, "gemini-3.1-flash-lite"];
async function geminiStream(model: string, msgs: any[], image: string | null, system: string | undefined, maxTok: number, think = "low") {
  const contents = msgs.map((m, i) => { const parts: any[] = []; if (image && i === msgs.length - 1) parts.push({ inline_data: { mime_type: "image/jpeg", data: image } }); parts.push({ text: m.content }); return { role: m.role === "assistant" ? "model" : "user", parts }; });
  const body: any = { contents, generationConfig: { maxOutputTokens: maxTok + 1500, thinkingConfig: { thinkingLevel: think } } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  let r: Response | null = null;
  for (const m of gemChain(model)) {
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "x-goog-api-key": keys().gemini, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }); }
    catch { r = null; continue; }
    if (r.status === 400 && think !== "low") { body.generationConfig.thinkingConfig.thinkingLevel = "low"; think = "low"; r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "x-goog-api-key": keys().gemini, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }).catch(() => null) as any; if (!r) continue; }
    if (r.ok || ![429, 500, 503].includes(r.status)) break;
  }
  if (!r) { await logErr("ai", "", "timeout"); return json({ error: "upstream", detail: "timeout" }, 502); }
  if (!r.ok || !r.body) return upstreamError(r);
  return textStream((push) => sseLines(r!.body!, (ev) => { for (const p of ev.candidates?.[0]?.content?.parts ?? []) if (p.text && !p.thought) push(p.text); }));
}
async function upstreamError(r: Response) {
  const t = await r.text().catch(() => "");
  const code = r.status === 429 || r.status === 529 ? "rate_limited" : r.status === 401 || r.status === 403 ? "bad_key" : /credit|billing|quota/i.test(t) ? "no_credit" : "upstream";
  await logErr("upstream", "", code, t.slice(0, 200));
  return json({ error: code, detail: t.slice(0, 300) }, r.status === 401 || r.status === 403 ? 503 : 502);
}
