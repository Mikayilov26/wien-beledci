// Lissabon Bələdçi API — trip-code protected gateway: shared data + AI + push.
// Lives in its own function and its own ls_* tables: it never reads or writes any other app's data in this project.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const FAM: Record<string, string[]> = { "Şirin": ["Asad", "Kəmalə", "Ziya"], "Məmmədov": ["Samir", "Səlmi", "Maksud", "Selin"] };
const PEOPLE = Object.values(FAM).flat();
const famOf = (p: string) => Object.keys(FAM).find((f) => FAM[f].includes(p)) ?? "";
const TZ = "Europe/Lisbon";
const APP_URL = "https://lissabon-beledci.onrender.com";
const GKEY = () => Deno.env.get("LISSABON_GEMINI_KEY") || "";

const cfgCache: Record<string, { v: string; t: number }> = {};
async function cfg(key: string, def = ""): Promise<string> {
  const c = cfgCache[key];
  if (c && Date.now() - c.t < 60_000) return c.v;
  const { data } = await sb.from("ls_config").select("value").eq("key", key).maybeSingle();
  const v = data?.value ?? def;
  if (data) cfgCache[key] = { v, t: Date.now() };
  return v;
}
async function kvGet(key: string) { const { data } = await sb.from("ls_kv").select("value").eq("key", key).maybeSingle(); return data?.value ?? null; }
async function kvPut(key: string, value: unknown) { const { error } = await sb.from("ls_kv").upsert({ key, value, updated_at: new Date().toISOString() }); if (error) throw error; }
// true only for the first caller: a message can never be sent twice
async function once(key: string) { const { error } = await sb.from("ls_kv").insert({ key: "sent:" + key, value: Date.now() }); return !error; }
async function logErr(op: string, who: string, err: unknown, extra?: unknown) {
  try {
    const log = (await kvGet("errlog")) as any[] ?? [];
    const e = { t: new Date().toISOString(), op, who, err: String((err as any)?.code ?? (err as any)?.message ?? err).slice(0, 160), detail: String((err as any)?.detail ?? (err as any)?.message ?? extra ?? "").slice(0, 200) };
    await kvPut("errlog", [e, ...(Array.isArray(log) ? log : [])].slice(0, 40));
  } catch { /* never block */ }
}
const local = (t: number, tz = TZ) => { const o: Record<string, string> = {}; new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(t)).forEach((p) => o[p.type] = p.value); return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour === "24" ? "00" : o.hour}:${o.minute}` }; };
const addDay = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + (m || 0); };
const minTo = (m: number) => `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
const okTz = (z: unknown) => { try { new Intl.DateTimeFormat("en", { timeZone: String(z) }); return typeof z === "string" && z.includes("/"); } catch { return false; } };

async function vapid() {
  let pub = await cfg("vapid_pub"), priv = await cfg("vapid_priv");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    // one row insert decides who wins if two requests arrive together
    const { error } = await sb.from("ls_config").insert([{ key: "vapid_pub", value: k.publicKey }, { key: "vapid_priv", value: k.privateKey }]);
    if (!error) { pub = k.publicKey; priv = k.privateKey; } else { pub = await cfg("vapid_pub"); priv = await cfg("vapid_priv"); }
  }
  return { pub, priv };
}

const canSee = (e: any, who: string) => e.scope === "me" ? e.by === who : e.scope === "fam" ? e.fam === famOf(who) : true;
const myFlight = (f: any, who: string) => ({ id: f.id, no: f.no, from_c: f.from_c, to_c: f.to_c, from_n: f.from_n, to_n: f.to_n, dep: f.dep, arr: f.arr, dep_tz: f.dep_tz, arr_tz: f.arr_tz, pax: f.pax, note: f.note, by: f.by, sbx: f.sbx, mine: f.pax.includes(who), pnr: f.pax.includes(who) ? f.pnr?.[who] ?? "" : "", seat: f.pax.includes(who) ? f.seat?.[who] ?? "" : "" });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  if (!b || typeof b !== "object") return json({ error: "bad_json" }, 400);
  if (b.op === "push.tick" || b.op === "preview") {
    if (!b.cron || b.cron !== (await cfg("cron_secret"))) return json({ error: "forbidden" }, 403);
    try { return json(b.op === "push.tick" ? await pushTick(Date.now(), false) : await pushTick(Date.parse(String(b.at)), true)); }
    catch (e) { await logErr(b.op, "", e); return json({ error: String((e as any)?.message ?? e) }, 500); }
  }
  const code = await cfg("trip_code");
  if (!code || b.k !== code) return json({ error: "forbidden" }, 403);
  let users: Record<string, string> = {};
  try { users = JSON.parse(await cfg("users", "{}")); } catch { /* */ }
  const uname = Object.hasOwn(users, String(b.u ?? "")) ? users[String(b.u)] : "";
  if (!uname) return json({ error: "no_user" }, 403);
  const admin = uname === "admin";
  const who = admin ? (PEOPLE.includes(b.as) ? b.as : "") : uname;
  const real = admin && b.real === true; // the admin (Kənan) link is a sandbox unless he explicitly confirms a real change
  b.who = who; b.sbx = admin;
  const op = String(b.op ?? "");
  if (who && !admin && !["sync", "ping", "use", "push.sub", "kv.set", "photo.small"].includes(op))
    await sb.from("ls_usage").insert({ who, ev: "op:" + op.slice(0, 30) }).then(() => {}, () => {});
  try {
    switch (op) {
      case "use": {
        if (!who || admin) return json({ ok: true });
        const now = Date.now();
        const rows = (Array.isArray(b.ev) ? b.ev : []).slice(0, 80).filter((x: any) => x && /^[a-z0-9:._-]{1,40}$/.test(String(x.e)))
          .map((x: any) => { const t = Number(x.t); return { who, ev: String(x.e), ts: new Date(t > now - 3 * 86400000 && t <= now + 60000 ? t : now).toISOString() }; });
        if (rows.length) await sb.from("ls_usage").insert(rows);
        return json({ ok: true });
      }
      case "ping": return json({ ok: true, ai: !!GKEY(), who, admin, vapid: (await vapid()).pub });
      case "sync": {
        const [ex, kv, fl, bk] = await Promise.all([
          sb.from("ls_expenses").select("*").order("ts", { ascending: false }).limit(2000),
          sb.from("ls_kv").select("key,value").not("key", "like", "sent:%").neq("key", "errlog").neq("key", "pushlog"),
          sb.from("ls_flights").select("*").order("dep"),
          sb.from("ls_bookings").select("id,title,at,place,note,poi,who,lead_min,by,sbx").order("at"),
        ]);
        for (const r of [ex, kv, fl, bk]) if ((r as any).error) throw (r as any).error;
        const kvm: Record<string, unknown> = {};
        for (const r of kv.data ?? []) if (!/^(inbox:|sbx:)/.test(r.key)) kvm[r.key] = r.value;
        if (admin) for (const r of kv.data ?? []) if (r.key.startsWith("sbx:")) kvm[r.key.slice(4)] = r.value;
        const ib = (kv.data ?? []).find((r: any) => r.key === "inbox:" + (admin ? "admin" : who));
        const out: any = {
          expenses: (ex.data ?? []).filter((e: any) => admin ? (e.sbx ? canSee(e, who) : e.scope !== "me" && canSee(e, who)) : !e.sbx && canSee(e, who)),
          flights: (fl.data ?? []).filter((f: any) => admin || !f.sbx).map((f: any) => myFlight(f, who)),
          bookings: (bk.data ?? []).filter((x: any) => (admin || !x.sbx) && (x.who.includes(who) || x.by === who)),
          kv: kvm, inbox: ib?.value ?? [], ai: !!GKEY(), who, admin,
        };
        const h = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(JSON.stringify(out))));
        const sig = Array.from(h.slice(0, 8)).map((x) => x.toString(16).padStart(2, "0")).join("");
        return b.sig === sig ? json({ same: true }) : json({ ...out, sig });
      }
      case "exp.add": case "exp.upd": {
        if (!who) return json({ error: "no_user" }, 403);
        const r = b.row ?? {}, eur = Math.round(Number(r.eur) * 100) / 100, fam = famOf(who), scope = String(r.scope);
        if (!(eur > 0 && eur < 100000)) return json({ error: "invalid" }, 400);
        let parts: string[] = [...new Set((Array.isArray(r.parts) ? r.parts : []).filter((p: string) => PEOPLE.includes(p)))] as string[], payer = String(r.payer);
        if (scope === "me") { payer = who; parts = [who]; }
        else if (scope === "fam") { parts = parts.filter((p) => FAM[fam].includes(p)); if (!FAM[fam].includes(payer)) return json({ error: "invalid" }, 400); }
        else if (scope === "all") parts = PEOPLE.slice();
        else if (scope === "settle") { const other = Object.keys(FAM).find((f) => f !== famOf(payer))!; parts = FAM[other].slice(); }
        else if (scope !== "pick") return json({ error: "invalid" }, 400);
        if (!PEOPLE.includes(payer) || !parts.length) return json({ error: "invalid" }, 400);
        const orig = Number(r.orig);
        const row = { d: String(r.d ?? "Xərc").trim().slice(0, 80) || "Xərc", eur, orig: orig > 0 && orig < 10000000 ? Math.round(orig * 100) / 100 : null, cur: ["EUR", "AZN", "USD"].includes(r.cur) ? r.cur : "EUR", payer, parts, scope, fam: scope === "fam" ? fam : null, cat: r.cat ? String(r.cat).slice(0, 30) : null };
        if (op === "exp.add") {
          const cid = /^[a-z0-9-]{8,40}$/i.test(String(r.cid ?? "")) ? String(r.cid) : null;
          const { data, error } = await sb.from("ls_expenses").insert({ ...row, cid, by: who, ts: Number(r.ts) || Date.now(), sbx: admin }).select().single();
          if (error && error.code === "23505" && cid) { const { data: old } = await sb.from("ls_expenses").select("*").eq("cid", cid).eq("by", who).single(); return json({ row: old }); }
          if (error) throw error;
          return json({ row: data });
        }
        const { data: old } = await sb.from("ls_expenses").select("*").eq("id", String(b.id)).maybeSingle();
        if (!old || old.sbx !== admin || !canSee(old, who)) return json({ error: "not_found" }, 404);
        const { data, error } = await sb.from("ls_expenses").update(row).eq("id", old.id).select().single();
        if (error) throw error;
        return json({ row: data });
      }
      case "exp.del": {
        const { data: old } = await sb.from("ls_expenses").select("*").eq("id", String(b.id)).maybeSingle();
        if (!old) return json({ ok: true });
        if (old.sbx !== admin || !canSee(old, who)) return json({ error: "forbidden" }, 403);
        const { error } = await sb.from("ls_expenses").delete().eq("id", old.id);
        if (error) throw error;
        return json({ ok: true });
      }
      case "kv.set": {
        const key = String(b.key || ""), v = b.value;
        if (!who && !real) return json({ error: "no_user" }, 403);
        let val: unknown = null;
        if (key === "prog") {
          if (!v || typeof v !== "object" || Array.isArray(v) || JSON.stringify(v).length > 30000) return json({ error: "invalid" }, 400);
          val = v;
        } else if (key === "loc:" + who) {
          if (v !== null && !(v && typeof v.lat === "number" && typeof v.lng === "number")) return json({ error: "invalid" }, 400);
          val = v && { lat: v.lat, lng: v.lng, acc: Number(v.acc) || 0, ts: Date.now() };
        } else if (key === "st:" + who || key === "st:" + famOf(who)) {
          val = v && { txt: String(v.txt ?? "").trim().slice(0, 80), by: who, ts: Date.now() };
          if (val && !(val as any).txt) return json({ error: "invalid" }, 400);
        } else if ((key === "plan" || key === "notice" || key === "hotel") && real) {
          if (JSON.stringify(v ?? null).length > 100000) return json({ error: "invalid" }, 400);
          if (key === "hotel" && v && !(typeof v.lat === "number" && typeof v.lng === "number" && v.name)) return json({ error: "invalid" }, 400);
          if (v == null) { const { error } = await sb.from("ls_kv").delete().eq("key", key); if (error) throw error; } else await kvPut(key, v);
          return json({ ok: true, published: true });
        } else return json({ error: "readonly" }, 400);
        const kk = admin ? "sbx:" + key : key;
        if (val == null) { const { error } = await sb.from("ls_kv").delete().eq("key", kk); if (error) throw error; } else await kvPut(kk, val);
        return json({ ok: true });
      }
      // ---- shared meeting point: the group splits up and meets again ----
      case "meet.set": {
        if (!who) return json({ error: "no_user" }, 403);
        const kk = admin ? "sbx:meet" : "meet";
        if (b.value === null) { const { error } = await sb.from("ls_kv").delete().eq("key", kk); if (error) throw error; return json({ ok: true }); }
        const place = String(b.value?.place ?? "").trim().slice(0, 80), at = Date.parse(String(b.value?.at ?? ""));
        if (!place || !(at > Date.now() - 600000 && at < Date.now() + 3 * 86400000)) return json({ error: "invalid" }, 400);
        const m = { place, poi: b.value.poi ? String(b.value.poi).slice(0, 40) : null, at: new Date(at).toISOString(), by: who, ts: Date.now() };
        await kvPut(kk, m);
        const l = local(at), today = local(Date.now());
        await sendTo(admin ? ["admin"] : PEOPLE.filter((p) => p !== who), { title: `Görüş ${l.date === today.date ? "" : "sabah "}${l.time}`.replace(/\s+/g, " "), body: `${place}\n${who} təyin etdi.` }, !quiet());
        return json({ ok: true, meet: m });
      }
      // ---- flights: everyone sees only their own booking code and seat ----
      case "flight.add": case "flight.upd": {
        if (!who) return json({ error: "no_user" }, 403);
        const r = b.row ?? {}, dep = Date.parse(r.dep), arr = Date.parse(r.arr);
        const s = (x: unknown, n: number) => String(x ?? "").trim().slice(0, n);
        const row = { no: s(r.no, 10).toUpperCase(), from_c: s(r.from_c, 4).toUpperCase(), to_c: s(r.to_c, 4).toUpperCase(), from_n: s(r.from_n, 40), to_n: s(r.to_n, 40), dep: "", arr: "", dep_tz: r.dep_tz, arr_tz: r.arr_tz, note: s(r.note, 200) };
        if (!row.no || !row.from_n || !row.to_n || !(arr > dep) || arr - dep > 86400000 || !okTz(r.dep_tz) || !okTz(r.arr_tz)) return json({ error: "invalid" }, 400);
        row.dep = new Date(dep).toISOString(); row.arr = new Date(arr).toISOString();
        const mine = { pnr: s(r.pnr, 12).toUpperCase(), seat: s(r.seat, 6).toUpperCase() };
        const sbx = admin && !real;
        if (op === "flight.add") {
          const { data, error } = await sb.from("ls_flights").insert({ ...row, pax: [who], pnr: mine.pnr ? { [who]: mine.pnr } : {}, seat: mine.seat ? { [who]: mine.seat } : {}, by: who, sbx }).select().single();
          if (error) throw error;
          return json({ flight: myFlight(data, who) });
        }
        const { data: f } = await sb.from("ls_flights").select("*").eq("id", String(b.id)).maybeSingle();
        if (!f || f.sbx !== sbx) return json({ error: "not_found" }, 404);
        if (!real && (f.pax.length !== 1 || f.pax[0] !== who)) return json({ error: "forbidden" }, 403);
        const { data, error } = await sb.from("ls_flights").update({ ...row, pnr: { ...f.pnr, [who]: mine.pnr }, seat: { ...f.seat, [who]: mine.seat }, sent: Date.parse(f.dep) === dep ? f.sent : {} }).eq("id", f.id).select().single();
        if (error) throw error;
        return json({ flight: myFlight(data, who) });
      }
      case "flight.join": case "flight.mine": case "flight.leave": {
        if (!who) return json({ error: "no_user" }, 403);
        const { data: f } = await sb.from("ls_flights").select("*").eq("id", String(b.id)).maybeSingle();
        if (!f || f.sbx !== (admin && !real)) return json({ error: "not_found" }, 404);
        const pnr = { ...f.pnr }, seat = { ...f.seat }; let pax: string[] = f.pax;
        if (op === "flight.leave") { pax = pax.filter((p) => p !== who); delete pnr[who]; delete seat[who]; }
        else {
          if (op === "flight.join" && !pax.includes(who)) pax = [...pax, who];
          if (!pax.includes(who)) return json({ error: "forbidden" }, 403);
          if (b.pnr != null) pnr[who] = String(b.pnr).trim().toUpperCase().slice(0, 12);
          if (b.seat != null) seat[who] = String(b.seat).trim().toUpperCase().slice(0, 6);
        }
        const q = pax.length ? sb.from("ls_flights").update({ pax, pnr, seat }).eq("id", f.id) : sb.from("ls_flights").delete().eq("id", f.id);
        const { error } = await q; if (error) throw error;
        return json({ ok: true });
      }
      // ---- photos: the list is light; pictures come separately and are cached on the phone ----
      case "photo.add": {
        const small = String(b.small || ""), full = String(b.full || "");
        const ok = (x: string, n: number) => x.startsWith("data:image/jpeg;base64,") && x.length <= n;
        if (!who || !ok(small, 45000) || !ok(full, 230000)) return json({ error: "invalid" }, 400);
        const { count } = await sb.from("ls_photos").select("id", { count: "exact", head: true });
        if ((count ?? 0) >= 700) return json({ error: "full" }, 400); // keeps the shared database small
        const { error } = await sb.from("ls_photos").insert({ ts: Number(b.ts) || Date.now(), who, name: String(b.name ?? "").slice(0, 100), poi: String(b.poi ?? "").slice(0, 40), small, full_img: full, priv: b.priv === true, sbx: admin });
        if (error) throw error;
        return json({ ok: true });
      }
      case "photos": case "photo.small": case "photo.full": {
        const cols = op === "photos" ? "id,ts,who,name,poi,priv,sbx" : op === "photo.small" ? "id,who,priv,sbx,small" : "id,who,priv,sbx,full_img";
        let q: any = sb.from("ls_photos").select(cols);
        if (op === "photo.small") q = q.in("id", (Array.isArray(b.ids) ? b.ids : []).slice(0, 24).map(String));
        if (op === "photo.full") q = q.eq("id", String(b.id));
        const { data, error } = await (op === "photos" ? q.order("ts", { ascending: false }).limit(700) : q);
        if (error) throw error;
        return json({ photos: (data ?? []).filter((p: any) => admin ? (p.sbx || !p.priv) : !p.sbx && (!p.priv || p.who === who)) });
      }
      case "photo.del": {
        const { error } = await sb.from("ls_photos").delete().eq("id", String(b.id)).eq("who", who).eq("sbx", admin);
        if (error) throw error;
        return json({ ok: true });
      }
      case "notes": {
        if (!who) return json({ notes: [] });
        const { data, error } = await sb.from("ls_notes").select("id,day,txt,ts").eq("by", who).eq("sbx", admin).order("ts");
        if (error) throw error;
        return json({ notes: data });
      }
      case "note.add": {
        const txt = String(b.txt ?? "").trim().slice(0, 3000), day = String(b.day ?? "").slice(0, 10);
        if (!who || !txt || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "invalid" }, 400);
        const { data, error } = await sb.from("ls_notes").insert({ by: who, day, txt, ts: Date.now(), sbx: admin }).select("id,day,txt,ts").single();
        if (error) throw error;
        return json({ note: data });
      }
      case "note.del": {
        const { error } = await sb.from("ls_notes").delete().eq("id", String(b.id)).eq("by", who).eq("sbx", admin);
        if (error) throw error;
        return json({ ok: true });
      }
      case "booking.add": case "booking.upd": {
        if (!who) return json({ error: "no_user" }, 403);
        const r = b.row ?? {}, at = new Date(String(r.at ?? "")), title = String(r.title ?? "").trim().slice(0, 100);
        const people = r.to === "me" ? [who] : r.to === "fam" ? FAM[famOf(who)] : PEOPLE;
        if (!title || isNaN(at.getTime())) return json({ error: "invalid" }, 400);
        const lead = Number(r.lead_min);
        const row: Record<string, unknown> = { title, at: at.toISOString(), who: people, poi: r.poi ? String(r.poi).slice(0, 40) : null, place: String(r.place ?? "").slice(0, 120), note: String(r.note ?? "").slice(0, 600), lead_min: lead >= 0 && lead <= 1440 ? lead : 60, sent: false };
        if (typeof r.img === "string" && r.img.startsWith("data:image/jpeg;base64,") && r.img.length < 600000) row.img = r.img;
        const sbx = admin && !real, sel = "id,title,at,place,note,poi,who,lead_min,by,sbx";
        const q = op === "booking.add" ? sb.from("ls_bookings").insert({ ...row, by: who, sbx }).select(sel).single()
          : sb.from("ls_bookings").update(row).eq("id", String(b.id)).eq("sbx", sbx).eq("by", who).select(sel).single();
        const { data, error } = await q; if (error) throw error;
        return json({ booking: data });
      }
      case "booking.img": {
        const { data } = await sb.from("ls_bookings").select("img,who,by,sbx").eq("id", String(b.id)).maybeSingle();
        if (!data || (data.sbx && !admin) || !(data.who.includes(who) || data.by === who)) return json({ error: "not_found" }, 404);
        return json({ img: data.img });
      }
      case "booking.del": {
        const { error } = await sb.from("ls_bookings").delete().eq("id", String(b.id)).eq("by", who).eq("sbx", admin && !real);
        if (error) throw error;
        return json({ ok: true });
      }
      case "push.sub": {
        const sub = b.sub;
        if (!who && !admin) return json({ error: "no_user" }, 403);
        if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://") || !sub.keys) return json({ error: "invalid" }, 400);
        const { error } = await sb.from("ls_push_subs").upsert({ endpoint: sub.endpoint, who: admin ? "admin" : who, sub });
        if (error) throw error;
        return json({ ok: true });
      }
      case "push.test": {
        const res = await sendTo([admin ? "admin" : who], { title: "Bildirişlər açıqdır", body: "Səhər planı və uçuş xatırlatmaları bura gələcək." });
        return json({ sent: res.filter((r) => r.status >= 200 && r.status < 300).length });
      }
      case "push.send": {
        if (!admin) return json({ error: "forbidden" }, 403);
        const to = (Array.isArray(b.to) ? b.to : PEOPLE).filter((p: string) => PEOPLE.includes(p)), title = String(b.title ?? "").trim().slice(0, 80);
        if (!title) return json({ error: "invalid" }, 400);
        const res = await sendTo(to, { title, body: String(b.body ?? "").slice(0, 400) });
        return json({ sent: res.filter((r) => r.status >= 200 && r.status < 300).length });
      }
      case "admin.status": {
        if (!admin) return json({ error: "forbidden" }, 403);
        const [{ data: subs }, { data: use }, err, plog] = await Promise.all([
          sb.from("ls_push_subs").select("who,created_at"),
          sb.from("ls_usage").select("who,ev,ts").order("ts", { ascending: false }).limit(1000),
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
    return json({ error: "server" }, 500);
  }
});

/* ------------------------------------------------------------------ notifications: few, short, on time */
type Msg = { title: string; body: string; url?: string };
type PushRes = { who: string; status: number; err?: string };
const quiet = (t = Date.now()) => { const x = local(t).time; return x >= "22:00" || x < "09:00"; };
async function sendTo(people: string[], msg: Msg, push = true): Promise<PushRes[]> {
  for (const w of people) { // everything also stays in the in-app list
    try { const list = (await kvGet("inbox:" + w)) as any[] ?? []; await kvPut("inbox:" + w, [{ t: Date.now(), title: msg.title.slice(0, 90), body: msg.body.slice(0, 400) }, ...list].slice(0, 40)); } catch { /* */ }
  }
  if (!push || !people.length) return [];
  const { pub, priv } = await vapid(); webpush.setVapidDetails(APP_URL, pub, priv);
  const { data } = await sb.from("ls_push_subs").select("endpoint,sub,who").in("who", people);
  const out: PushRes[] = await Promise.all((data ?? []).map(async (s: any) => {
    try { const r: any = await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 3 * 3600, urgency: "high" }); return { who: s.who, status: r?.statusCode ?? 201 }; }
    catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("ls_push_subs").delete().eq("endpoint", s.endpoint);
      return { who: s.who, status: e?.statusCode ?? -1, err: String(e?.body || e?.message || e).slice(0, 120) };
    }
  }));
  try { const log = (await kvGet("pushlog")) as any[] ?? []; await kvPut("pushlog", [{ t: new Date().toISOString(), title: msg.title.slice(0, 60), to: people, ok: out.filter((r) => r.status >= 200 && r.status < 300).map((r) => r.who), err: out.filter((r) => r.err).map((r) => r.who + " " + r.status) }, ...log].slice(0, 60)); } catch { /* */ }
  return out;
}

let planCache: { v: any; t: number } | null = null;
async function getPlan() {
  const o = await kvGet("plan"); if (o) return o as any;
  if (planCache && Date.now() - planCache.t < 600000) return planCache.v;
  try { const r = await fetch(APP_URL + "/plan.json", { signal: AbortSignal.timeout(6000) }); if (r.ok) planCache = { v: await r.json(), t: Date.now() }; } catch { /* keep the last copy */ }
  return planCache?.v ?? null;
}
async function weather(pt: number[], date: string) {
  try {
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pt[0]}&longitude=${pt[1]}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FLisbon&forecast_days=10`, { signal: AbortSignal.timeout(5000) })).json();
    const i = (j.daily?.time ?? []).indexOf(date); if (i < 0) return "";
    const rain = j.daily.precipitation_probability_max[i];
    return `${Math.round(j.daily.temperature_2m_max[i])}° / ${Math.round(j.daily.temperature_2m_min[i])}°${rain >= 50 ? ", yağış gözlənilir" : ""}`;
  } catch { return ""; }
}
const roadMin = (a: number[], c: number[]) => { const r = Math.PI / 180, h = Math.sin((c[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(c[0] * r) * Math.sin((c[1] - a[1]) * r / 2) ** 2; const km = 12742 * Math.asin(Math.sqrt(h)) * 1.35; return Math.max(5, Math.round((km / (km > 15 ? 50 : 20) * 60 + 5) / 5) * 5); };

async function pushTick(now: number, dry: boolean) {
  const out: any[] = [];
  if (!dry && (await cfg("push_on")) !== "1") return { off: true };
  const send = async (flag: string, people: string[], m: Msg) => { if (!people.length) return; if (dry) { out.push({ flag, people, ...m }); return; } if (await once(flag)) { const r = await sendTo(people, m); out.push({ flag, n: r.length }); } };
  const L = local(now), plan = await getPlan(), day = (plan?.days ?? []).find((d: any) => d.d === L.date);
  const { data: fl, error: fe } = await sb.from("ls_flights").select("*").eq("sbx", false).order("dep"); if (fe) throw fe;

  // 1) flights — the evening before (20:00 at the departure city) and 3 hours before
  const flyEve = new Set<string>();
  for (const f of fl ?? []) {
    const dep = Date.parse(f.dep), d = local(dep, f.dep_tz), at = local(dep - 3 * 3600000, f.dep_tz), here = local(now, f.dep_tz);
    const first = f.pax.filter((p: string) => !(fl ?? []).some((g: any) => g.id !== f.id && g.pax.includes(p) && Date.parse(g.dep) < dep && dep - Date.parse(g.arr) < 10 * 3600000));
    if (d.time < "16:00" && here.date === addDay(d.date, -1)) { first.forEach((p: string) => flyEve.add(p)); if (here.time >= "20:00" && here.time < "22:00") await send(`fe:${f.id}:${d.date}`, first, { title: `Sabah ${d.time}, ${f.from_n} – ${f.to_n}`, body: `${f.no}. Hava limanında ən gec: ${at.time}. ${(plan?.days ?? []).find((x: any) => x.d === d.date)?.fly ?? "Pasport və biletləri bu axşam hazırlayın."}`, url: "./?go=fly" }); }
    if (now >= dep - 3 * 3600000 && now < dep - 2 * 3600000) await send(`fp:${f.id}:${f.dep}`, f.pax, { title: `${f.no}, ${d.time}`, body: `${f.from_n} – ${f.to_n}. ${f.note || "Yer nömrəsi və bron kodu tətbiqdədir."}`, url: "./?go=fly" });
  }
  // 2) the morning plan, once a day
  if (day) {
    const here = PEOPLE.filter((p) => !(day.absent ?? []).includes(p));
    if (day.brief && L.time >= day.brief && toMin(L.time) < toMin(day.brief) + 90) {
      const wx = await weather(day.pt ?? [38.7139, -9.1394], day.d), hs = await kvGet("hotel") as any, hotel = [hs, ...(hs?.more ?? [])].filter((h: any) => h?.lat && (!h.from || L.date >= h.from) && (!h.to || L.date <= h.to))[0];
      const groups: Record<string, string[]> = {};
      for (const p of here) {
        const items = (day.items ?? []).filter((i: any) => i.k && (!i.who || i.who.includes(p)) && i.t > L.time).slice(0, 3);
        const dep = (day.items ?? []).find((i: any) => i.dep && (!i.who || i.who.includes(p)) && i.t > L.time);
        const lines = [items.map((i: any) => `${i.tl ?? i.t} ${i.s ?? i.n}`).join(", "), hotel && dep ? `Oteldən çıxış ${minTo(toMin(dep.t) - roadMin([hotel.lat, hotel.lng], dep.dep))}.` : "", wx && `Hava ${wx}.`].filter(Boolean);
        (groups[lines.join("\n")] ??= []).push(p);
      }
      if (dry || await once(`br:${day.d}`)) for (const [body, ppl] of Object.entries(groups)) await send(`br:${day.d}:${ppl[0]}`, ppl, { title: day.title, body, url: "./?go=plan" });
    }
    // 3) one evening note, only on days when tomorrow really needs it
    if (day.eve && L.time >= "20:00" && L.time < "21:30") {
      const tm = (plan.days ?? []).find((d: any) => d.d === addDay(day.d, 1)), wx = tm ? await weather(tm.pt ?? [38.7139, -9.1394], tm.d) : "";
      await send(`ev:${day.d}`, here.filter((p) => !flyEve.has(p)), { title: day.eve[0], body: day.eve[1] + (wx ? ` Hava ${wx}.` : ""), url: "./?go=plan" });
    }
  }
  // 4) reservations people wrote themselves
  const { data: bks } = await sb.from("ls_bookings").select("id,title,at,place,who,lead_min,sbx").eq("sent", false).gte("at", new Date(now).toISOString()).lte("at", new Date(now + 1440 * 60000).toISOString());
  for (const x of bks ?? []) {
    if (Date.parse(x.at) - x.lead_min * 60000 > now) continue;
    await send(`bk:${x.id}:${x.at}`, x.sbx ? ["admin"] : x.who, { title: `${local(Date.parse(x.at)).time}, ${x.title}`, body: x.place || "Rezerv vaxtı yaxınlaşır.", url: "./?go=book" });
    if (!dry) await sb.from("ls_bookings").update({ sent: true }).eq("id", x.id);
  }
  return { ok: true, out };
}

/* ------------------------------------------------------------------ free speech + translation (no AI cost) */
async function freeTts(b: any): Promise<Response> {
  let tl = String(b.tl ?? "pt-PT"); if (!["pt-PT", "es", "en", "tr", "az", "ru"].includes(tl)) tl = "pt-PT";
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
const clean = (t: string) => t.replace(/&#(x?)([0-9a-f]+);/gi, (_m, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+$/g, "").trim();
async function freeTranslate(b: any): Promise<Response> {
  const q = String(b.q ?? "").slice(0, 1500).trim();
  const sl = /^[a-z]{2}$|^auto$/.test(b.sl) ? b.sl : "auto", tl = /^[a-z]{2}(-[A-Z]{2})?$/.test(b.tl) ? b.tl : "pt-PT";
  if (!q) return json({ error: "invalid" }, 400);
  try {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&dt=rm&q=${encodeURIComponent(q)}`, { headers: { "user-agent": "Mozilla/5.0" } });
    if (r.ok) {
      const j = await r.json();
      const segs = (j?.[0] ?? []);
      const text = segs.map((x: any) => (typeof x?.[0] === "string" ? x[0] : "")).join("").trim();
      const translit = segs.map((x: any) => (x && x[0] == null && typeof x?.[2] === "string" ? x[2] : "")).join(" ").trim();
      if (text) return json({ text: clean(text), translit, src: j?.[2] ?? sl, via: "google" });
    }
  } catch { /* fall through */ }
  try {
    const pair = `${sl === "auto" ? "az" : sl}|${tl}`;
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${pair}`);
    if (r.ok) { const j = await r.json(); const text = String(j?.responseData?.translatedText ?? "").trim(); if (text && j?.responseStatus === 200) return json({ text: clean(text), src: sl, via: "mymemory" }); }
  } catch { /* */ }
  // last resort: the AI model (only when both free services are down)
  if (GKEY() && await allow("gt", b.sbx ? "admin" : String(b.who ?? ""), "gemini")) try {
    const names: Record<string, string> = { az: "Azerbaijani", "pt-PT": "European Portuguese", pt: "European Portuguese", en: "English", es: "Spanish", tr: "Turkish", ru: "Russian" };
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent", { method: "POST", headers: { "x-goog-api-key": GKEY(), "content-type": "application/json" }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: `Translate the text into ${names[tl] ?? tl}. Output only the translation.\n\n${q}` }] }], generationConfig: { maxOutputTokens: 1500 } }) });
    if (r.ok) { const j = await r.json(); const text = (j.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("").trim(); if (text) return json({ text: clean(text), src: sl, via: "ai" }); }
  } catch { /* */ }
  return json({ error: "upstream" }, 502);
}

/* ------------------------------------------------------------------ AI (streaming), with a daily cap */
async function allow(mode: string, who: string, provider: string): Promise<boolean> {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await sb.from("ls_ai_log").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((count ?? 0) >= Number(await cfg("ai_daily_limit", "600"))) return false;
  await sb.from("ls_ai_log").insert({ mode: mode.slice(0, 20), who: who.slice(0, 20), provider });
  return true;
}
function cleanMessages(b: any) {
  const m = Array.isArray(b.messages) ? b.messages.slice(-12) : [];
  return m.filter((x: any) => (x.role === "user" || x.role === "assistant") && typeof x.content === "string").map((x: any) => ({ role: x.role, content: x.content.slice(0, 12000) }));
}
async function aiText(b: any): Promise<Response> {
  if (!GKEY()) return json({ error: "no_key" }, 503);
  if (!(await allow(String(b.mode ?? ""), b.sbx ? "admin" : String(b.who ?? ""), "gemini"))) return json({ error: "rate_limited" }, 429);
  const msgs = cleanMessages(b);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "invalid" }, 400);
  const tier = ["fast", "vision"].includes(b.tier) ? b.tier : "fast";
  const maxTok = Math.min(Number(b.max_tokens) || 900, 1600);
  const image = typeof b.image === "string" && b.image.length < 3_000_000 ? b.image : null;
  const system = typeof b.system === "string" ? b.system.slice(0, 8000) : undefined;
  const think = b.think === "minimal" ? "minimal" : "low"; // "minimal" = answer at once (short recognition step)
  return geminiStream(tier === "vision" ? "gemini-3.8-flash" : "gemini-3.1-flash-lite", msgs, image, system, maxTok, think);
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
const gemChain = (m: string) => m === "gemini-3.1-flash-lite" ? [m, "gemini-3.8-flash"] : [m, "gemini-3.1-flash-lite"];
async function geminiStream(model: string, msgs: any[], image: string | null, system: string | undefined, maxTok: number, think = "low") {
  const contents = msgs.map((m, i) => { const parts: any[] = []; if (image && i === msgs.length - 1) parts.push({ inline_data: { mime_type: "image/jpeg", data: image } }); parts.push({ text: m.content }); return { role: m.role === "assistant" ? "model" : "user", parts }; });
  const body: any = { contents, generationConfig: { maxOutputTokens: maxTok + 1500, thinkingConfig: { thinkingLevel: think } } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  let r: Response | null = null;
  for (const m of gemChain(model)) {
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "x-goog-api-key": GKEY(), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }); }
    catch { r = null; continue; }
    if (r.status === 400 && think !== "low") { body.generationConfig.thinkingConfig.thinkingLevel = "low"; think = "low"; r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "x-goog-api-key": GKEY(), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }).catch(() => null) as any; if (!r) continue; }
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
