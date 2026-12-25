/* Lissabon Bələdçi — mobile web app (Render static site + Supabase Edge Function "lissabon"). */
"use strict";
const API = "https://sgonkofwgymayuqukmjj.supabase.co/functions/v1/lissabon";
const PEOPLE = Object.values(FAM).flat();
const famOf = p => Object.keys(FAM).find(f => FAM[f].includes(p)) || "";
const famPl = (f, c) => f === "Şirin" ? f + "lər" + ({ a: "ə", n: "in" }[c] || "") : f + "lar" + ({ a: "a", n: "ın" }[c] || "");
const TZ = "Europe/Lisbon";
const VERSION = "8";

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem("ls." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("ls." + k, JSON.stringify(v)); } catch (e) {} },
};
function toast(t, ms) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), ms || 2600); }
function fm(v, dec) {
  if (!isFinite(v)) return "0"; const neg = v < 0 ? "−" : ""; v = Math.abs(v);
  if (dec === 0) return neg + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const s = (Math.round(v * 100) / 100).toFixed(2); let [i, f] = s.split(".");
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " "); return neg + (f === "00" ? i : i + "," + f);
}
const toNum = s => { const v = parseFloat(String(s || "").replace(/\s/g, "").replace(",", ".")); return isFinite(v) ? v : 0; };
const short = n => String(n || "").split(" (")[0].split(" — ")[0];
const AZM = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];

/* ---------- time: Lisbon by default, any zone for flights ---------- */
function eNow(t, tz) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz || TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false });
  const o = {}; f.formatToParts(t ? new Date(t) : new Date()).forEach(p => o[p.type] = p.value);
  const hh = o.hour === "24" ? "00" : o.hour;
  return { date: `${o.year}-${o.month}-${o.day}`, time: `${hh}:${o.minute}`, mins: (+hh) * 60 + (+o.minute), wd: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(o.weekday) };
}
const eDate = ts => eNow(ts).date;
const hhmm = iso => eNow(Date.parse(iso)).time;
const toMin = s => { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); };
const minTo = m => `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, "0")}:${String((m + 1440) % 60).padStart(2, "0")}`;
const dLabel = d => `${+d.slice(8, 10)} ${AZM[+d.slice(5, 7) - 1]}`;
// wall-clock time in a zone → real moment
function atISO(date, time, tz) {
  const want = Date.parse(`${date}T${time}:00Z`); let t = want;
  for (let i = 0; i < 2; i++) { const n = eNow(t, tz); t += want - Date.parse(`${n.date}T${n.time}:00Z`); }
  return new Date(t).toISOString();
}
function openState(p) {
  const now = eNow(Date.now(), CITY[p.city] && CITY[p.city].tz); let h;
  if (p.hol && now.date in p.hol) h = p.hol[now.date];
  else if (now.date === "2026-12-31" || now.date === "2027-01-01") return p.h ? { hol: true, open: true, txt: "Bayram günü, saatı yoxlayın" } : null;
  else { if (!p.h) return null; h = Array.isArray(p.h) ? p.h[now.wd] : p.h; }
  if (h === null) return { open: false, txt: "Bu gün bağlıdır" };
  const [a, b] = h.split("-"); let o = toMin(a), c = toMin(b), m = now.mins;
  if (c <= o) { c += 1440; if (m < o - 180) m += 1440; }
  const open = m >= o && m < c;
  return { open, txt: open ? `Açıqdır, ${b === "24:00" ? "00:00" : b}-dək` : m < o ? `Bağlıdır, açılış ${a}` : "Bağlıdır" };
}
const EASE = { 1: ["Düz, rahat", "e1"], 2: ["Bir az yoxuş", "e2"], 3: ["Yoxuş və pilləkən", "e3"] };
const easePill = p => p && p.ease ? `<span class="pill ${EASE[p.ease][1]}">${EASE[p.ease][0]}</span>` : "";
const easeLine = p => p && p.en ? `<div class="ease ${EASE[p.ease || 2][1]}">${esc(p.en)}</div>` : "";

/* ---------- state ---------- */
const S = {
  code: null, u: null, me: LS.get("lastMe", null), gps: "off", online: true, sig: null, mut: 0,
  plan: LS.get("plan", null), hotel: LS.get("hotel", null), expenses: LS.get("expCache", []), pending: LS.get("expPending", []), flights: LS.get("flights", []),
  prog: LS.get("prog", { done: {}, skip: {} }), rates: LS.get("rates", { eurUsd: 0.86, aznUsd: 1.7, ts: 0 }), wx: LS.get("wx", {}),
  kv: LS.get("kvc", {}), friends: {}, share: LS.get("shareLoc", false), inbox: LS.get("inbox", []), ai: true,
  mapCity: null, filter: null, notes: LS.get("notes", []), photos: LS.get("photos", []),
};
if (S.me) S.me.src = "old";
let ME = LS.get("who", null), ADMIN = LS.get("admin", false), BOOK = LS.get("book", []), planDay = null;
const PLAN = () => (S.plan && S.plan.days && S.plan.v >= PLAN0.v ? S.plan : PLAN0);
// Maksud flies home on his own ticket: his plan shows the time he wrote himself
function ownFlight() {
  const day = PLAN().days.find(d => d.d === "2027-01-02"), it = day && day.items.find(i => i.fly), f = it && S.flights.find(x => x.mine && x.from_c === "LIS");
  if (!it) return; it.t = f ? eNow(Date.parse(f.dep)).time : "15:36"; it.tl = f ? it.t : "—";
  it.n = f ? `Lissabon → ${f.to_n} uçuşu` : "Sənin uçuşun"; it.x = f ? "" : "Saatını “Uçuşlarım” bölməsinə yaz, burada görünəcək.";
}
const PDAYS = () => PLAN().days.filter(d => !(d.absent || []).includes(ME));
const forMe = it => !it.who || !ME || it.who.includes(ME);
const dayOf = date => PLAN().days.find(d => d.d === date);
function tripDay() { const n = eNow().date, days = PDAYS(); if (n < days[0].d) return days[0]; if (n > days[days.length - 1].d) return days[days.length - 1]; return days.find(d => d.d === n) || days[0]; }
const curCity = () => (meHere() ? cityOf(S.me) : curCityPlan());
// the group changes hotels: pick the one for today; until the next is booked there is simply no hotel after check-out
const HOTELS = () => { const h = S.hotel; return (h && h.name ? [h].concat(h.more || []) : []).filter(x => x && x.name).map(x => Object.assign({ cat: "hotel", city: "lis", phone: "", addr: "", d: "" }, x, { id: "hotel" })); };
const cityCenter = c => c === "lis" ? CENTER : Object.assign({}, CENTER, { name: `Mərkəz (${CITY[c].az})`, city: c, lat: CITY[c].lat, lng: CITY[c].lng });
function hotel() {
  const n = eNow(), l = HOTELS(), go = PDAYS()[0].d, d = n.date < go ? go : n.date;
  const now = l.filter(h => !h.who || !ME || h.who.includes(ME)).filter(h => (!h.from || d >= h.from) && (!h.to || d < h.to || (d === h.to && n.time < "14:30")));
  return now[now.length - 1] || cityCenter(curCityPlan());
}
const curCityPlan = () => { const n = eNow(), d = tripDay(); return d.d === "2027-01-02" && n.date === d.d && n.time >= "14:30" && FIVE.includes(ME) ? "bcn" : d.city; };
const tripEnd = () => { const l = PDAYS(); return l[l.length - 1].d; };
Object.defineProperty(byId, "hotel", { get: hotel, enumerable: false });

/* ---------- money: EUR base, shown with AZN ---------- */
const R = () => S.rates, CURS = { EUR: "€", AZN: "₼", USD: "$" }, CLIST = ["EUR", "AZN", "USD"];
const toEur = (v, cur) => cur === "EUR" ? v : cur === "USD" ? v * R().eurUsd : v / R().aznUsd * R().eurUsd;
const eurTo = (e, cur) => cur === "EUR" ? e : cur === "USD" ? e / R().eurUsd : e / R().eurUsd * R().aznUsd;
const azn = e => `${fm(eurTo(e, "AZN"), 0)} ₼`;
async function loadRates() {
  if (Date.now() - (S.rates.ts || 0) < 6 * 3600000) return;
  try {
    const j = await (await fetch("https://open.er-api.com/v6/latest/USD")).json();
    if (j && j.rates && j.rates.EUR && j.rates.AZN) { S.rates = { eurUsd: j.rates.EUR, aznUsd: j.rates.AZN, ts: Date.now() }; LS.set("rates", S.rates); renderConv(); renderStrip(); }
  } catch (e) {}
}

/* ---------- weather (Open-Meteo, free, no key) ---------- */
const WXC = c => c === 0 ? ["☀️", "açıq"] : c <= 2 ? ["🌤", "az buludlu"] : c === 3 ? ["☁️", "buludlu"] : c <= 48 ? ["🌫", "dumanlı"] : c <= 67 ? ["🌧", "yağış"] : c <= 77 ? ["🌨", "qar"] : c <= 82 ? ["🌦", "leysan"] : ["⛈", "tufan"];
async function loadWx() {
  if (Date.now() - (S.wx.ts || 0) < 3 * 3600000) return;
  try {
    const o = { ts: Date.now() };
    await Promise.all(Object.entries(CITY).map(async ([k, c]) => {
      const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&current=temperature_2m,weathercode&timezone=${encodeURIComponent(c.tz || "Europe/Lisbon")}&forecast_days=10`)).json();
      o[k] = { now: j.current ? { t: Math.round(j.current.temperature_2m), c: j.current.weathercode } : null, days: (j.daily.time || []).map((d, i) => ({ d, hi: Math.round(j.daily.temperature_2m_max[i]), lo: Math.round(j.daily.temperature_2m_min[i]), c: j.daily.weathercode[i], r: j.daily.precipitation_probability_max[i], ss: (j.daily.sunset[i] || "").slice(11, 16) })) };
    }));
    S.wx = o; LS.set("wx", o); renderStrip(); renderHero();
  } catch (e) {}
}
const wxDay = (city, date) => { const w = S.wx[city]; return w && w.days ? w.days.find(x => x.d === date) : null; };

/* ---------- geo ---------- */
function dist(a, b) { const R0 = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(h)); }
const fmtKm = m => m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",") + " km";
const walkMin = d => Math.max(1, Math.round(d * 1.3 / 75));
const carMin = d => Math.max(5, Math.round(d * 1.35 / 1000 / 22 * 60 + 4));
const cityOf = pt => { for (const [k, c] of Object.entries(CITY)) { const b = c.bb; if (pt.lat > b[0] && pt.lat < b[1] && pt.lng > b[2] && pt.lng < b[3]) return k; } return null; };
const nearest = (pt, n, f) => POI.filter(p => !f || f(p)).map(p => ({ p, d: dist(pt, p) })).sort((a, b) => a.d - b.d).slice(0, n);
const meHere = () => S.me && S.me.src === "gps" && Date.now() - S.me.ts < 15 * 60000 && !!cityOf(S.me);
const ref = () => (meHere() ? S.me : hotel());
function setMe(lat, lng, acc) {
  const c = cityOf({ lat, lng }), n = nearest({ lat, lng }, 1)[0];
  S.me = { lat, lng, acc: acc || 0, ts: Date.now(), src: "gps", label: !c ? "Lissabondan kənar" : n && n.d < 400 ? short(n.p.name) : CITY[c].az };
  LS.set("lastMe", S.me); S.gps = "on"; renderLoc(); mapMe(); pushLoc(); progFromGps();
}

/* ---------- 📍 location: ask ONCE, then always on ----------
   The app never asks again by itself if permission is already given. If iPhone forgets (Safari's per-site setting is "Ask"),
   we show the one-time fix: Settings → Safari → Location → Allow. */
let gpsWatch = null;
async function permState() { try { if (navigator.permissions && navigator.permissions.query) return (await navigator.permissions.query({ name: "geolocation" })).state; } catch (e) {} return "unknown"; }
function startGPS() {
  if (!navigator.geolocation) { S.gps = "none"; renderLoc(); return; }
  try {
    if (gpsWatch != null) navigator.geolocation.clearWatch(gpsWatch);
    gpsWatch = navigator.geolocation.watchPosition(p => {
      const c = p.coords; LS.set("locOk", true); LS.set("locAsks", 0);
      if (S.me && S.me.src === "gps" && S.me.acc && c.accuracy > Math.max(150, S.me.acc * 4) && Date.now() - S.me.ts < 45000) return;
      setMe(c.latitude, c.longitude, c.accuracy);
    }, e => { if (e.code === 1) { S.gps = "denied"; LS.set("locOk", false); } else if (S.gps !== "on") S.gps = "off"; renderLoc(); renderSetup(); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
  } catch (e) { S.gps = "off"; renderLoc(); }
}
async function autoGPS() {
  const st = await permState();
  if (st === "granted" || (st !== "denied" && LS.get("locOk", false))) {
    // iPhone sometimes asks again when Safari is set to "Ask": count it, and show the permanent fix once
    if (st !== "granted" && LS.get("locOk", false)) { const n = LS.get("locAsks", 0) + 1; LS.set("locAsks", n); if (n >= 2 && !LS.get("locFixShown", false)) { LS.set("locFixShown", true); setTimeout(locFix, 1500); } }
    startGPS();
  } else if (st === "denied") { S.gps = "denied"; renderLoc(); }
}
function askLocation() { LS.set("locAsked", true); startGPS(); }
function locFix() {
  alertBox("Yer icazəsi həmişəlik qalsın", `iPhone bəzən icazəni yenidən soruşur. Bir dəfə belə edin, bir daha soruşmayacaq:<ol style="text-align:left;padding-left:20px"><li><b>Ayarlar</b> (Settings) aç</li><li><b>Tətbiqlər → Safari</b> (köhnə iPhone-da birbaşa <b>Safari</b>)</li><li><b>Məkan</b> (Location) → <b>“İcazə ver”</b> (Allow) seç</li></ol>Sonra Lissabon tətbiqini yenidən aç.`);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.gps !== "denied" && (!S.me || S.me.src !== "gps" || Date.now() - S.me.ts > 60000) && LS.get("locOk", false)) startGPS(); });
function renderLoc() {
  const c = $("#locChip"), t = $("#locTxt"); c.classList.toggle("on", S.gps === "on");
  t.textContent = S.gps === "on" && S.me ? S.me.label : S.gps === "denied" ? "Yer bağlıdır" : LS.get("locOk", false) ? (S.me ? S.me.label : "Yer axtarılır…") : "📍 Yeri aç";
}
$("#locChip").onclick = () => {
  if (S.gps === "denied") return locFix();
  if (!LS.get("locOk", false)) return askLocation();
  goView("map"); if (S.me && map) mapGo(S.me.lat, S.me.lng, 15);
};
function alertBox(title, html) { $("#bigBox").innerHTML = `<h3 style="font-size:21px">${title}</h3><div class="mute mt" style="text-align:left">${html}</div><button class="btn pri wide mt" id="bbX">Oldu</button>`; $("#bigModal").classList.add("on"); $("#bbX").onclick = closeModal; }
const closeModal = () => $("#bigModal").classList.remove("on");
$("#bigModal").addEventListener("click", e => { if (e.target.id === "bigModal") closeModal(); });

/* ---------- group location (opt-in) ---------- */
let lastPush = 0;
const SHARE_END = Date.parse("2027-01-03T18:00:00Z");
async function pushLoc(force) {
  if (ADMIN || !ME || !S.code) return;
  if (S.share && Date.now() > SHARE_END) { S.share = false; LS.set("shareLoc", false); api("kv.set", { key: "loc:" + ME, value: null }).catch(() => {}); return; }
  if (!S.share || !S.me || S.me.src !== "gps") return;
  if (!force && Date.now() - lastPush < 45000) return; lastPush = Date.now();
  try { await api("kv.set", { key: "loc:" + ME, value: { lat: +S.me.lat.toFixed(5), lng: +S.me.lng.toFixed(5), acc: Math.round(S.me.acc || 0) } }); } catch (e) {}
}
const friendsList = () => Object.entries(S.friends).filter(([n, v]) => (ADMIN || n !== ME) && v && Date.now() - v.ts < 3 * 3600000).map(([n, v]) => ({ n, ...v }));
const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? "indicə" : m < 60 ? m + " dəq əvvəl" : Math.floor(m / 60) + " saat əvvəl"; };
function groupSheet() {
  const fr = friendsList();
  openSheet(`<h3 style="font-size:21px;margin-right:36px">👥 Qrup</h3>
   <p class="mute sm">${ADMIN ? "Səyahətçilər yerini paylaşanda burada görünür." : "Yerini paylaşsan, qrupdakılar və <b>Kənan</b> səni xəritədə görəcək. İstədiyin vaxt söndür. 3 yanvarda özü sönür."}</p>
   ${ADMIN ? "" : `<button class="btn wide ${S.share ? "" : "pri"}" id="shTg">${S.share ? "⏸ Paylaşmanı dayandır" : "📍 Yerimi qrupla paylaş"}</button>`}
   <ul class="list mt">${fr.length ? fr.map(f => `<li data-fr="${esc(f.n)}" style="cursor:pointer"><span class="friend"><i>${esc(f.n[0])}</i>${esc(f.n)}</span><div class="grow"></div><span class="sm dim">${S.me ? fmtKm(dist(S.me, f)) + " · " : ""}${ago(f.ts)}</span></li>`).join("") : `<li class="mute sm">Hələ heç kim yerini paylaşmır.</li>`}</ul>`);
  if ($("#shTg")) $("#shTg").onclick = async () => {
    S.share = !S.share; LS.set("shareLoc", S.share); $("#grpBtn").classList.toggle("on", S.share);
    if (S.share) { if (!LS.get("locOk", false)) askLocation(); await pushLoc(true); toast("📍 Yerin qrupla paylaşılır"); }
    else { try { await api("kv.set", { key: "loc:" + ME, value: null }); } catch (e) {} toast("Paylaşma dayandı"); }
    groupSheet(); };
  $$("[data-fr]").forEach(li => li.onclick = () => { const f = S.friends[li.dataset.fr]; if (f) { closeSheet(); mapGo(f.lat, f.lng, 16); } });
}

/* ---------- API ---------- */
const transient = e => e && /^(network|timeout|upstream|rate_limited|http_50[0-9]|http_429)$/.test(e.code || "");
async function api(op, data) {
  try { return await api1(op, data); }
  catch (e) { if (!/^(ai|tts|gt|sync|photos|photo.small|photo.full)$/.test(op) || !transient(e)) throw e; await new Promise(r => setTimeout(r, 1500)); return await api1(op, data); }
}
const MUT = /^(exp|flight|booking|meet|kv)\./;
async function api1(op, data) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000); let r;
  try { r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ k: S.code, u: S.u, as: ADMIN ? ME : undefined, op }, data || {})), signal: ctl.signal }); }
  catch (e) { clearTimeout(tm); throw { code: e && e.name === "AbortError" ? "timeout" : "network" }; }
  let j = null; try { j = await r.json(); } catch (e) {}
  clearTimeout(tm);
  if (!r.ok) throw { code: (j && j.error) || "http_" + r.status };
  if (MUT.test(op)) { S.mut++; S.sig = null; }
  return j;
}
async function ai(o) {
  try { return await ai1(o); }
  catch (e) { if (!transient(e) || o.__r || (o.signal && o.signal.aborted)) throw e; o.__r = true; toast("⏳ Bir az da gözləyin…"); await new Promise(r => setTimeout(r, 2000)); return await ai1(o); }
}
async function ai1(o) {
  const body = { k: S.code, u: S.u, as: ADMIN ? ME : undefined, op: "ai", mode: o.mode || "", who: ME || "", tier: o.tier || "fast", system: o.system, messages: o.messages || [{ role: "user", content: o.prompt }], image: o.image, max_tokens: o.max_tokens, think: o.think };
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 60000); let r;
  if (o.signal) o.signal.addEventListener("abort", () => ctl.abort());
  try { r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal }); }
  catch (e) { clearTimeout(tm); if (o.signal && o.signal.aborted) return ""; throw { code: e && e.name === "AbortError" ? "timeout" : "network" }; }
  if (!r.ok) { clearTimeout(tm); let j = null; try { j = await r.json(); } catch (e) {} throw { code: (j && j.error) || "http_" + r.status }; }
  let t = "";
  if (!r.body || !r.body.getReader) { t = await r.text(); o.onText && o.onText(t); clearTimeout(tm); return t; }
  const rd = r.body.getReader(), dec = new TextDecoder();
  try { while (true) { const { value, done } = await rd.read(); if (done) break; t += dec.decode(value, { stream: true }); o.onText && o.onText(t); } }
  catch (e) { if (!(o.signal && o.signal.aborted)) { clearTimeout(tm); throw { code: "network" }; } }
  clearTimeout(tm); return t;
}
function aiErr(e) {
  const c = e && e.code;
  return ({ no_key: "Süni intellekt qoşulmayıb.", bad_key: "API açarı səhvdir.", no_credit: "Balans bitib — Kənana xəbər ver.", rate_limited: "Bu gün çox sorğu getdi, bir az sonra yenidən cəhd et.", network: "İnternet yoxdur. Bağlantını yoxla.", timeout: "Cavab gecikdi. Yenidən cəhd et.", forbidden: "Buna icazə yoxdur.", invalid: "Məlumat tam deyil, yoxla.", full: "Albom doludur.", not_found: "Bu qeyd artıq yoxdur." })[c] || "Xəta baş verdi, yenidən cəhd et.";
}

const CTX = () => {
  const n = eNow(), day = PDAYS().find(d => d.d === n.date), h = hotel();
  return `Kontekst: 7 azərbaycanlı səyahətçi, iki dost ailə (valideynlər və gənclər), 9 yerlik icarə minivanı var, 26 dekabr 2026 – 3 yanvar 2027 səyahətdədir: 26–29 dekabr Lissabon, 29 dekabr – 1 yanvar Faro, 1–2 yanvar Lissabon, 2–3 yanvar Barselona (5 nəfər)${h.none ? "" : `, otel: ${h.name}`}. Əsas məqsəd gəzmək və yaxşı yemək, alış-veriş yox. Yoxuş və pilləkəni nəzərə al, rahat variant təklif et. İndi Lissabon vaxtı ilə ${n.date}, saat ${n.time}; yer: ${CITY[curCity()].az}.` +
    (day ? ` Bugünkü plan: ${day.items.filter(forMe).map(i => (i.tl || i.t) + " " + i.n).join("; ")}.` : "") + ` Glória, Bica, Lavra funikulyorları və Santa Justa lifti bağlıdır. 31 dekabrda Lissabon metrosunda, 20:00-dan qatarlarda tətil elan olunub. Donuz əti və spirt olan yeməkləri qeyd et.${noPork() ? " Bu istifadəçi DONUZ ƏTİ YEMİR: donuz olan heç nə tövsiyə etmə, şübhəli yeməkdə (chouriço, presunto, banha) xəbərdarlıq et." : ""} Restoran tövsiyəsində yalnız reytinqi 4,5-dən yuxarı olan yerləri de. Sadə Azərbaycan dilində yaz, markdown işarələri (#, *, **) və emoji istifadə etmə.`;
};

/* ---------- sync shared data (the server answers "same" when nothing changed) ---------- */
let syncing = false, lastSig = "";
async function sync() {
  if (syncing || !S.code) return; syncing = true;
  const mut = S.mut;
  try {
    const j = await api("sync", { sig: S.sig || undefined });
    S.online = true;
    if (!j.same && mut === S.mut) {
      S.sig = j.sig; S.ai = j.ai !== false; applyWho(j);
      S.expenses = j.expenses || []; S.flights = j.flights || []; BOOK = j.bookings || [];
      const kv = j.kv || {}; S.kv = kv;
      S.plan = kv.plan && kv.plan.days ? kv.plan : null; S.hotel = kv.hotel || null;
      S.prog = Object.assign({ done: {}, skip: {} }, kv.prog || {});
      S.inbox = Array.isArray(j.inbox) ? j.inbox : [];
      LS.set("expCache", S.expenses); LS.set("flights", S.flights); LS.set("book", BOOK); LS.set("kvc", kv); LS.set("plan", S.plan); LS.set("hotel", S.hotel); LS.set("prog", S.prog); LS.set("inbox", S.inbox);
      renderBell();
      S.friends = {}; Object.keys(kv).forEach(k => { if (k.startsWith("loc:")) S.friends[k.slice(4)] = kv[k]; }); mapFriends(); mapHotel();
    }
    await flushPending();
  } catch (e) { S.online = false; if (e.code === "forbidden" || e.code === "no_user") { syncing = false; return gate("Bu link işləmir. Kənanın göndərdiyi şəxsi linki yenidən aç."); } }
  finally { syncing = false; }
  const sig = [S.sig, S.pending.length, S.online, ME].join("|");
  if (sig !== lastSig) { lastSig = sig; renderSafe(); }
}
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
let renderLater = false;
function renderSafe() { if (typing()) { renderLater = true; return; } renderLater = false; renderHome(); if (curView() === "exp") renderExp(); if (curView() === "plan") renderPlan(); if (curView() === "more" && moreTab === "fly") flyScreen(); if (curView() === "more" && moreTab === "book") bookScreen(); }
document.addEventListener("focusout", () => setTimeout(() => { if (renderLater && !typing()) renderSafe(); }, 300));
async function flushPending() {
  if (!S.pending.length) return; const left = [];
  for (const p of S.pending) { try { const j = await api("exp.add", { row: p }); if (!S.expenses.some(x => x.id === j.row.id)) S.expenses.unshift(j.row); } catch (e) { if (e.code !== "invalid") left.push(p); } }
  S.pending = left; LS.set("expPending", left);
}
setInterval(() => { if (!document.hidden) sync(); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { sync(); renderHome(); checkVersion(); loadWx(); } });
// Kənan's link is a sandbox: a change for the real group needs his explicit yes
const askReal = t => ADMIN && confirm(`${t}\n\nBu dəyişiklik REAL olsun və səyahətçilər görsün?`);

/* ---------- gate + identity (?k=<trip>&u=<person>) ---------- */
function parseLink(str) {
  let k = null, u = null;
  try { const x = new URL(str, location.href); k = x.searchParams.get("k"); u = x.searchParams.get("u"); } catch (e) {}
  const h = String(str || ""); k = k || (h.match(/[?&#]k=([a-z0-9]+)/i) || [])[1] || null; u = u || (h.match(/[?&#]u=([a-z0-9]+)/i) || [])[1] || null;
  return { k, u };
}
function readCode() {
  const { k, u } = parseLink(location.href);
  if (k) LS.set("code", k);
  if (u) { if (u !== LS.get("u", null)) { LS.set("who", null); ME = null; LS.set("admin", false); ADMIN = false; } LS.set("u", u); }
  S.u = LS.get("u", null); return LS.get("code", null);
}
function gate(msg) { $("#gate").hidden = false; $("#gateMsg").textContent = msg || ""; }
$("#gateF").onsubmit = async e => {
  e.preventDefault(); const { k, u } = parseLink($("#gateIn").value.trim());
  if (!k || !u) { $("#gateMsg").textContent = "Linkin tamamını yapışdır (…?k=…&u=…)."; return; }
  if (u !== LS.get("u", null)) { LS.set("who", null); ME = null; }
  S.code = k; S.u = u; S.sig = null; $("#gateMsg").textContent = "Yoxlanılır…";
  try { const j = await api("ping"); LS.set("code", k); LS.set("u", u); $("#gate").hidden = true; applyWho(j); boot2(); }
  catch (err) { $("#gateMsg").textContent = err.code === "forbidden" || err.code === "no_user" ? "Link səhvdir." : aiErr(err); }
};
function applyWho(j) {
  if (!j) return; ADMIN = !!j.admin; LS.set("admin", ADMIN);
  if (!ADMIN && j.who && j.who !== ME) { ME = j.who; LS.set("who", ME); renderHome(); }
  if (ADMIN && !ME && !$("#whoModal").classList.contains("on")) askWho();
  const b = $("#whoBtn"); b.hidden = !ADMIN; b.textContent = ADMIN ? `Test: ${ME || "seç"} · dəyiş` : "";
}
function askWho() {
  if (!ADMIN) return;
  $("#whoBtns").innerHTML = PEOPLE.map(p => `<button data-who="${p}">${p}</button>`).join("");
  $("#whoModal").classList.add("on");
  $$("[data-who]").forEach(b => b.onclick = () => { ME = b.dataset.who; LS.set("who", ME); S.sig = null; planDay = null; $("#whoModal").classList.remove("on"); applyWho({ admin: true }); renderHome(); sync(); });
}
$("#whoBtn").onclick = askWho;

/* ---------- usage stats (who · which section · when — never content) ---------- */
let USEQ = LS.get("useq", []);
function useTrack(e) { if (ADMIN || !ME) return; USEQ.push({ e, t: Date.now() }); if (USEQ.length > 300) USEQ.splice(0, USEQ.length - 300); LS.set("useq", USEQ); }
async function useFlush() { if (!USEQ.length || !S.code || ADMIN) return; const b = USEQ.splice(0, 80); try { await api1("use", { ev: b }); LS.set("useq", USEQ); } catch (e) { USEQ = b.concat(USEQ); } }
setInterval(useFlush, 60000); document.addEventListener("visibilitychange", () => { if (document.hidden) useFlush(); else useTrack("open"); });

/* ---------- plan progress (shared): done / skip ---------- */
const ik = (date, i) => date + "#" + i;
function itemState(date, i) { const k = ik(date, i); return S.prog.skip[k] ? "skip" : S.prog.done[k] ? "done" : ""; }
function progSave() { LS.set("prog", S.prog); if (S.code) api("kv.set", { key: "prog", value: S.prog }).catch(() => {}); }
function markItem(date, i, st) { const k = ik(date, i); delete S.prog.done[k]; delete S.prog.skip[k]; if (st) S.prog[st][k] = Date.now(); progSave(); renderHome(); if (curView() === "plan") renderPlan(); }
function nowNext() {
  const n = eNow(), day = tripDay(), ok = i => forMe(day.items[i]) && itemState(day.d, i) !== "skip";
  if (n.date < day.d) return { day, now: null, next: day.items.findIndex((it, i) => ok(i)) };
  if (n.date > day.d) return { day, now: null, next: null, over: true };
  let now = null, next = null;
  day.items.forEach((it, i) => { if (toMin(it.t) <= n.mins && ok(i) && !it.opt) now = i; });
  for (let i = 0; i < day.items.length; i++) if (ok(i) && toMin(day.items[i].t) > n.mins) { next = i; break; }
  return { day, now, next };
}
function progFromGps() {
  if (!meHere() || ADMIN) return; const day = dayOf(eNow().date); if (!day) return; let ch = false;
  day.items.forEach((it, i) => { const p = byId[it.p]; if (p && !["hotel", "yol"].includes(p.cat) && toMin(it.t) - eNow().mins < 45 && dist(S.me, p) < 150 && !S.prog.done[ik(day.d, i)]) { S.prog.done[ik(day.d, i)] = Date.now(); ch = true; } });
  if (ch) progSave();
}
// "leave the hotel at …" — worked out from the hotel's address as soon as it is known
const roadMin = (a, c) => { const km = dist(a, { lat: c[0], lng: c[1] }) * 1.35 / 1000; return Math.max(5, Math.round((km / (km > 15 ? 50 : 20) * 60 + 5) / 5) * 5); };
function leaveLine(it) { const h = hotel(); if (!it.dep || h.none) return ""; const m = roadMin(h, it.dep); return `Oteldən maşınla ~${m} dəq, çıxış ${minTo(toMin(it.t) - m)}.`; }

/* ---------- home ---------- */
function renderHome() {
  if (!$("#homeMain")) return; ownFlight();
  const n = eNow(), h = n.mins < 12 * 60 ? "Sabahınız xeyir" : n.mins < 18 * 60 ? "Salam" : "Axşamınız xeyir";
  $("#hello").textContent = `${h}${ME ? ", " + ME : ""}`;
  const d0 = PDAYS()[0].d, b = eNow(Date.now(), "Asia/Baku").date, dn = Math.round((Date.parse(d0) - Date.parse(b)) / 86400000);
  $("#sub").textContent = n.date < d0 ? (dn <= 0 ? "Bu gün yola düşürsünüz" : dn === 1 ? "Səfər sabahdır" : `Səfərə ${dn} gün qaldı`) : n.date > tripEnd() ? "Səfər bitdi" : `${CITY[curCity()].az}, ${dLabel(n.date)}`;
  renderAlerts(); renderHero(); renderFlyCard(); renderSetup(); renderTodo(); renderWhere(); renderStrip(); renderConv(); renderTodayMini();
}
function renderAlerts() {
  const a = [], n = eNow().date;
  if (S.kv.notice && S.kv.notice.text) a.push(`<div class="alert ${S.kv.notice.level === "info" ? "info" : ""}"><div>${esc(S.kv.notice.text)}</div></div>`);
  $("#alertsBar").innerHTML = a.join("");
}
function renderHero() {
  const box = $("#heroCard"); if (!box) return;
  const n = eNow();
  if (n.date > tripEnd()) {
    box.innerHTML = `<div class="hero"><div class="k">Səfər bitdi</div><h3>Lissabondan qalanlar</h3><div class="w">Şəkilləri alboma əlavə edin, son hesablaşmaya baxın.</div><div class="acts"><button data-more="alb">Albom</button><button data-more="mem">Xatirələr</button><button data-v2="exp">Hesab</button></div></div>`;
    bindHero(); return;
  }
  const nn = nowNext(), day = nn.day, isNow = nn.now != null;
  const it = isNow ? day.items[nn.now] : nn.next != null ? day.items[nn.next] : null, nx = isNow && nn.next != null ? day.items[nn.next] : null;
  const p = it && byId[it.p], before = n.date < day.d, d = p && meHere() ? dist(S.me, p) : null;
  const label = before ? `${dLabel(day.d)}, ${day.w.toLowerCase()}` : isNow ? "İndi" : it ? "Növbəti" : "Bu gün";
  box.innerHTML = `<div class="hero">
    <div class="k">${esc(label)}</div>
    <h3>${it ? esc(it.n) : "Günün planı bitdi"}</h3>
    <div class="w">${it ? `${esc(it.tl || it.t)}${p ? " · " + esc(short(p.name)) : ""}${d != null ? " · " + fmtKm(d) : ""}` : "Yaxşı istirahət."}</div>
    ${it && it.x ? `<div class="w2">${esc(it.x)}</div>` : ""}${it && leaveLine(it) ? `<div class="w2"><b>${esc(leaveLine(it))}</b></div>` : ""}
    <div class="acts">${p ? `<button data-hgo="${p.id}">Yol</button><button data-htaxi="${p.id}">Taksi</button>` : `${it && /uçuş/i.test(it.n) ? `<button data-more="fly">Uçuşlarım</button>` : `<button data-more="food">Yemək</button>`}<button data-v2="map">Xəritə</button>`}
      ${p && STORIES[p.id] ? `<button data-hstory="${p.id}">Hekayə</button>` : `<button data-v2="plan">Plan</button>`}</div>
    ${nx ? `<div class="nx"><b>${esc(nx.tl || nx.t)}</b><span>${esc(nx.n)}</span></div>` : ""}
  </div>`;
  bindHero();
}
function bindHero() {
  $$("[data-hgo]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => routeTo(byId[b.dataset.hgo]), 300); });
  $$("[data-htaxi]").forEach(b => b.onclick = () => taxiFor(byId[b.dataset.htaxi]));
  $$("[data-hstory]").forEach(b => b.onclick = () => tellAbout(byId[b.dataset.hstory]));
  $$("[data-v2]").forEach(b => b.onclick = () => goView(b.dataset.v2));
  $$("[data-more]").forEach(b => b.onclick = () => openMore(b.dataset.more));
}
function renderStrip() {
  const c = curCity(), n = eNow(), w = S.wx[c], day = tripDay(), wd = wxDay(c, day.d) || (w && w.days && w.days[0]), parts = [];
  if (w && w.now) { const [e, t] = WXC(w.now.c); parts.push(`<div><b>${e} ${w.now.t}°</b>${CITY[c].az}, ${t}</div>`); }
  if (wd) parts.push(`<div><b>${wd.hi}° / ${wd.lo}°</b>${dLabel(wd.d)}${wd.r != null ? `, yağış ${wd.r}%` : ""}</div><div><b>${wd.ss}</b>gün batır</div>`);
  parts.push(`<div><b>1 € = ${fm(eurTo(1, "AZN"))} ₼</b>məzənnə</div>`, `<div><b>${CITY[c].tz ? eNow(Date.now(), CITY[c].tz).time : n.time}</b>Bakıda ${eNow(Date.now(), "Asia/Baku").time}</div>`);
  $("#strip").innerHTML = parts.join("");
}
function renderTodayMini() {
  const box = $("#todayMini"); if (!box) return; if (!ME) { box.innerHTML = ""; return; }
  const today = eNow().date, sum = expAll().filter(e => eDate(e.ts) === today).reduce((a, e) => a + shareOf(e, ME), 0);
  box.innerHTML = `<div class="card mt chead"><div><div class="sm mute">Bu gün mənim xərcim</div><b class="big">${fm(sum)} €</b> <span class="sm dim">${azn(sum)}</span></div><button class="btn s pri" id="tmAdd">Xərc yaz</button></div>`;
  $("#tmAdd").onclick = () => { goView("exp"); expForm(); };
}
/* ---------- Hazırlıq: one closed row; opens to a tick list. Reservations are shared, the rest is personal ---------- */
let prepOpen = false;
const prepKey = () => "prep." + (ME || "x");
function prepGroups() {
  const n = eNow().date, st = LS.get(prepKey(), {});
  return [{ t: "Rezervlər və biletlər", sub: "Hamı üçün ortaqdır: kim edirsə, işarələsin", items: TODO.filter(t => t[2] >= n).map(t => { const p = byId[t[0] === "fado" ? "corrido" : t[0]], tk = p && TICKETS[p.id];
    return { k: "todo#" + t[0], shared: 1, on: !!S.prog.done["todo#" + t[0]], n: t[1], x: t[3] ? `<a class="lnk" href="${t[3]}" target="_blank" rel="noopener">${t[4]}</a>` : tk ? `<a class="lnk" href="${tk[0]}" target="_blank" rel="noopener">Bilet saytı</a>` : p ? `<button class="lnk" data-tdp="${p.id}">${p.tel ? "Zəng və ünvan" : "Yerə bax"}</button>` : "" }; }) }]
    .concat(PACK.map(([t, l]) => ({ t, items: l.map(x => ({ k: x, on: !!st[x], n: x })) }))).filter(g => g.items.length);
}
const prepHtml = gs => gs.map(g => `<div class="pgr"><b>${g.t}</b>${g.sub ? `<div class="sm mute">${g.sub}</div>` : ""}<ul class="list">${g.items.map(i => `<li class="chk ${i.on ? "on" : ""}"><button class="bx" data-pk="${esc(i.k)}" data-sh="${i.shared || ""}" role="checkbox" aria-checked="${i.on}" aria-label="${esc(i.n)}">${i.on ? "✓" : ""}</button><div class="grow"><span data-pt>${esc(i.n)}</span>${i.x ? `<div>${i.x}</div>` : ""}</div></li>`).join("")}</ul></div>`).join("");
function bindPrep(root, again) {
  root.querySelectorAll("[data-pk]").forEach(b => { const go = () => { const k = b.dataset.pk;
    if (b.dataset.sh) { if (S.prog.done[k]) delete S.prog.done[k]; else S.prog.done[k] = Date.now(); progSave(); } else { const st = LS.get(prepKey(), {}); st[k] = !st[k]; LS.set(prepKey(), st); } again(); };
    b.onclick = go; b.parentElement.querySelector("[data-pt]").onclick = go; });
  root.querySelectorAll("[data-tdp]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.tdp, true), 300); });
}
function renderTodo() {
  const box = $("#todoCard"); if (!box) return;
  if (eNow().date > "2027-01-01") { box.innerHTML = ""; return; }
  const gs = prepGroups(), all = gs.flatMap(g => g.items), n = all.filter(i => i.on).length;
  box.innerHTML = `<div class="card mt"><button class="prh" id="prT" aria-expanded="${prepOpen}"><b>Hazırlıq siyahısı</b><span>${n} / ${all.length}</span><i class="${prepOpen ? "up" : ""}"></i></button>${prepOpen ? prepHtml(gs) : ""}</div>`;
  $("#prT").onclick = () => { prepOpen = !prepOpen; renderTodo(); useTrack("prep"); }; bindPrep(box, renderTodo);
}
function packScreen() { moreScreen("Hazırlıq siyahısı", `<div class="card" id="pkB">${prepHtml(prepGroups())}</div>`); bindPrep($("#pkB"), packScreen); }

/* ---------- who is where: status per person + one shared meeting point ---------- */
function renderWhere() {
  const box = $("#whereCard"); if (!box) return;
  const today = eNow().date, st = k => { const v = S.kv["st:" + k]; return v && eDate(v.ts) === today ? v : null; };
  const m = S.kv.meet && Date.parse(S.kv.meet.at) > Date.now() - 3600000 ? S.kv.meet : null;
  const rows = Object.keys(FAM).map(f => { const v = st(f), one = FAM[f].map(p => [p, st(p)]).filter(x => x[1]);
    return `<div class="person"><div class="grow"><b>${famPl(f)}</b>${v ? `<span class="s2">${esc(v.txt)} · ${ago(v.ts)}</span>` : one.length ? "" : `<span class="s2">hələ yazılmayıb</span>`}${one.map(([p, x]) => `<span class="s2">${p}: ${esc(x.txt)} · ${ago(x.ts)}</span>`).join("")}</div></div>`; }).join("");
  box.innerHTML = `<div class="card mt"><div class="chead"><b>Kim hara?</b><button class="lnk" id="whG">Xəritədə</button></div>
   ${m ? `<div class="meet"><div class="grow"><b>Görüş ${eDate(Date.parse(m.at)) === today ? "" : dLabel(eDate(Date.parse(m.at))) + ", "}${hhmm(m.at)}</b><span>${esc(m.place)} · ${esc(m.by)}</span></div>${m.poi && byId[m.poi] ? `<button class="btn s" id="whGo">Yol</button>` : ""}<button class="btn s" id="whX" aria-label="Görüşü sil">Sil</button></div>` : ""}
   ${rows}<div class="row mt"><button class="btn grow s" id="whS">Harada olduğumu yaz</button><button class="btn grow s" id="whM">Görüş təyin et</button></div></div>`;
  $("#whG").onclick = () => { goView("map"); setTimeout(groupSheet, 300); };
  $("#whS").onclick = statusForm; $("#whM").onclick = () => meetForm();
  if ($("#whGo")) $("#whGo").onclick = () => { goView("map"); setTimeout(() => routeTo(byId[m.poi]), 300); };
  if ($("#whX")) $("#whX").onclick = async () => { if (!confirm("Görüş silinsin?")) return; try { await api("meet.set", { value: null }); delete S.kv.meet; renderWhere(); } catch (e) { toast(aiErr(e)); } };
}
function statusForm() {
  if (!ME) return askWho(); let fam = true;
  const near = meHere() ? short(nearest(S.me, 1)[0].p.name) + " yaxınlığında" : null;
  $("#bigBox").innerHTML = `<h3>Haradasan?</h3><div class="seg mt" id="sfW"><button class="on" data-f="1">Ailəmlə</button><button data-f="0">Təkəm</button></div>
   <div class="chips mt">${[near, "Oteldəyik", "Yemək yeyirik", "Gəzirik", "Kafedə oturmuşuq", "Otelə qayıdırıq"].filter(Boolean).map(t => `<button class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div>
   <input class="inp mt" id="sfT" maxlength="80" placeholder="Və ya özün yaz"><div class="row mt"><button class="btn pri grow" id="sfOk">Yaz</button><button class="btn" id="sfX">Ləğv</button></div>`;
  openModal(); $("#sfX").onclick = closeModal;
  $$("#sfW button").forEach(b => b.onclick = () => { fam = b.dataset.f === "1"; $$("#sfW button").forEach(x => x.classList.toggle("on", x === b)); });
  $$("#bigBox [data-t]").forEach(b => b.onclick = () => { $("#sfT").value = b.dataset.t; });
  $("#sfOk").onclick = async () => { const txt = $("#sfT").value.trim(); if (!txt) return toast("Bir şey seç və ya yaz"); const k = fam ? famOf(ME) : ME;
    try { await api("kv.set", { key: "st:" + k, value: { txt } }); S.kv["st:" + k] = { txt, by: ME, ts: Date.now() }; closeModal(); renderWhere(); useTrack("status"); } catch (e) { toast(aiErr(e)); } };
}
function meetForm(p) {
  if (!ME) return askWho();
  const n = eNow(), t0 = minTo(Math.ceil((n.mins + 45) / 15) * 15), pts = ["rossio", "comercio", "portas", "castelo", "jeronimos", "bivar", "vilam"].map(i => byId[i]);
  $("#bigBox").innerHTML = `<h3>Görüş təyin et</h3><label class="fld">Harada?<input class="inp" id="mfP" maxlength="80" value="${p ? esc(short(p.name)) : ""}" placeholder="Yer və ya kafe adı"></label>
   <div class="chips mt">${(hotel().none ? [] : [hotel()]).concat(pts).map(x => `<button class="chip" data-mp="${x.id}">${esc(x.id === "hotel" ? "Otel" : short(x.name))}</button>`).join("")}</div>
   <div class="row"><label class="fld grow">Gün<select class="inp" id="mfD"><option value="0">Bu gün</option><option value="1" ${toMin(t0) < n.mins ? "selected" : ""}>Sabah</option></select></label><label class="fld grow">Saat<input class="inp" type="time" id="mfT" value="${t0}"></label></div>
   <div class="sm mute mt">Qalanlara bir bildiriş gedəcək (22:00–09:00 arası səssiz).</div><div class="row mt"><button class="btn pri grow" id="mfOk">Təyin et</button><button class="btn" id="mfX">Ləğv</button></div>`;
  openModal(); let poi = p ? p.id : null; $("#mfX").onclick = closeModal;
  $("#mfP").oninput = () => { poi = null; };
  $$("[data-mp]").forEach(b => b.onclick = () => { poi = b.dataset.mp; $("#mfP").value = poi === "hotel" ? hotel().name : short(byId[poi].name); });
  $("#mfOk").onclick = async () => { const place = $("#mfP").value.trim(); if (!place) return toast("Yeri yaz");
    const d = eDate(Date.now() + $("#mfD").value * 86400000), at = atISO(d, $("#mfT").value || t0); if (Date.parse(at) < Date.now()) return toast("Bu saat artıq keçib");
    try { const j = await api("meet.set", { value: { place, poi, at } }); S.kv.meet = j.meet; closeModal(); closeSheet(); renderWhere(); toast("Görüş təyin olundu"); useTrack("meet"); } catch (e) { toast(aiErr(e)); } };
}
const openModal = () => { $("#bigModal").classList.add("on"); $("#bigBox").scrollTop = 0; };

function renderSetup() {
  const box = $("#setupCard"); if (!box) return;
  const inst = isStandalone(), loc = LS.get("locOk", false) || S.gps === "on", push = LS.get("pushOk", false);
  if ((inst && loc && push) || eNow().date > tripEnd() || LS.get("setupHide", 0) > Date.now()) { box.innerHTML = ""; return; }
  const step = (ok, n, t, btn) => `<div class="step ${ok ? "ok" : ""}"><div class="n">${ok ? "✓" : n}</div><div class="grow tx">${t}</div>${ok ? "" : btn || ""}</div>`;
  box.innerHTML = `<div class="card setup mt"><b style="font-size:17px">Quraşdırma, 1 dəqiqə</b>
    ${step(inst, 1, isIOS() ? "Safari-də <b>Paylaş</b> → <b>“Ana ekrana əlavə et”</b>, sonra ikondan aç" : "Brauzer menyusu → “Ana ekrana əlavə et”", "")}
    ${step(loc, 2, "Yer icazəsi, bir dəfə", `<button class="btn s pri" id="stLoc">Aç</button>`)}
    ${step(push, 3, inst || !isIOS() ? "Bildirişlər: səhər planı və uçuşlar" : "Bildirişlər (ana ekrandan açandan sonra)", inst || !isIOS() ? `<button class="btn s pri" id="stPush">Aç</button>` : "")}
    <button class="lnk mt" id="stHide">Sonra</button></div>`;
  if ($("#stLoc")) $("#stLoc").onclick = askLocation;
  if ($("#stPush")) $("#stPush").onclick = enablePush;
  $("#stHide").onclick = () => { LS.set("setupHide", Date.now() + 6 * 3600000); renderSetup(); };
}
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);

/* ---------- converter ---------- */
let convCur = LS.get("convCur", "EUR");
function renderConv() {
  if (!$("#convIn")) return; const v = toNum($("#convIn").value), e = toEur(v, convCur);
  $("#convCur").textContent = CURS[convCur];
  $("#convOut").innerHTML = convCur === "EUR" ? `<b>${fm(eurTo(e, "AZN"))} ₼</b><span>${fm(eurTo(e, "USD"))} $</span>` : `<b>${fm(e)} €</b><span>${convCur === "AZN" ? fm(eurTo(e, "USD")) + " $" : fm(eurTo(e, "AZN")) + " ₼"}</span>`;
}
$("#convIn").addEventListener("input", renderConv);
$("#convCur").onclick = () => { convCur = CLIST[(CLIST.indexOf(convCur) + 1) % 3]; LS.set("convCur", convCur); renderConv(); };

/* ---------- images ---------- */
function loadImg(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = rej; i.src = u; }); }
async function shrink(file, max, q) {
  const img = await loadImg(file); const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q || 0.8);
}
const b64 = d => d.split(",")[1];
const clearInputs = () => $$("input[type=file]").forEach(i => i.value = "");

/* ---------- result screen (inside home) ---------- */
function showResult(html) { goView("home"); $("#homeMain").hidden = true; const r = $("#result"); r.hidden = false; r.innerHTML = `<button class="back" data-back>← Geri</button>` + html; $("#v-home").scrollTop = 0; $$("[data-back]").forEach(b => b.onclick = closeResult); }
function closeResult() { stopSpeak(); $("#result").hidden = true; $("#homeMain").hidden = false; }
const loading = t => `<div class="card mt"><span class="spin"></span> ${esc(t)}</div>`;

/* ---------- 📷 what is this? ---------- */
$("#camIn").onchange = async e => { const f = e.target.files[0]; clearInputs(); if (f) identify(f); };
let idSeq = 0;
async function identify(file) {
  useTrack("cam");
  const my = ++idSeq, alive = () => my === idSeq && !$("#result").hidden;
  // on screen: the original photo in full quality
  const show = URL.createObjectURL(file);
  showResult(`<img class="photo" src="${show}"><div id="idOut">${loading("Tanıyıram…")}</div>`);
  const nearList = meHere() ? nearest(S.me, 8).map(x => x.p) : POI.filter(p => p.city === curCity());
  const close = meHere() ? nearest(S.me, 1, p => !!STORIES[p.id])[0] : null;
  const near = nearList.map(p => `${p.id}: ${p.name}`).join("; ") + (close && close.d < 400 ? `. GPS-ə görə ən yaxın yer: ${close.p.id}` : "");
  const small = await shrink(file, 640, 0.72), img = await shrink(file, 1024, 0.8);
  const ctl = new AbortController(); let done = false, shown = null, name = "", body = "", album = null;
  const showStory = async id => { shown = id; renderStory(byId[id], show, null); };
  // 1) fast step (~1–2 s): a quick model only names the place → if it is a known landmark, the checked story opens at once
  ai({ mode: "identify-q", tier: "fast", think: "minimal", image: b64(small), max_tokens: 40,
    prompt: `Lissabon və ətrafında çəkilmiş şəkil. Bu siyahıdakı yerlərdən biridirsə id-sini yaz, əmin deyilsənsə "yox" yaz: ${near}.\nYalnız iki sətir: ID: <id və ya yox>\nAD: <adı azərbaycanca>` })
    .then(t => { const m = t.match(/ID:\s*([a-z0-9-]+)/i); if (!done && !shown && m && STORIES[m[1]] && alive()) showStory(m[1]); }).catch(() => {});
  // 2) accurate step: the strong model checks the photo and writes the story (streamed as it is written)
  const draw = () => { if (!alive() || !$("#idOut")) return; $("#idOut").innerHTML = `<div class="ttl"><h2>${esc(name || "Tanıyıram…")}</h2></div><div class="story">${esc(body)}</div>${body ? "" : loading("Yazıram…")}`; };
  try {
    const t = await ai({ mode: "identify", tier: "vision", image: b64(img), max_tokens: 800, signal: ctl.signal,
      prompt: `${CTX()}\nŞəkildə nə var? Lissabon, Sintra və ya Kaşkayşda çəkilib. Diqqətlə bax və yalnız əmin olduğun şeyi yaz. Bu siyahıdakı yerlərdən biridirsə, onun id-sini yaz: ${near}.\nCavabın birinci sətri: ID: <id və ya yox>. İkinci sətri: AD: <yerin/əşyanın adı azərbaycanca>. Sonra 4–5 cümləlik maraqlı tarixçə/izah (yalnız dəqiq faktlar, uydurma yoxdur; əmin deyilsənsə açıq de). Sonda “İpucu:” ilə bir praktik məsləhət.`,
      onText: t => {
        if (done || !alive()) return;
        const m = t.match(/ID:\s*([a-z0-9-]+)\s*\n/i), id = m && m[1];
        const n = t.match(/AD:\s*(.+)\n/i); if (n) name = n[1].trim();
        if (id && STORIES[id]) { done = true; try { ctl.abort(); } catch (e) {} if (shown !== id) showStory(id); keepPhoto(file, byId[id].name, id); return; }
        if (n) { body = t.slice(t.indexOf(n[0]) + n[0].length).trim(); if (body.length > 20 || !shown) { shown = null; draw(); } }
      } });
    if (done || !alive()) return;
    const m = t.match(/ID:\s*([a-z0-9-]+)/i), id = m ? m[1] : null; const n = t.match(/AD:\s*(.+)/i); name = n ? n[1].trim() : name;
    const p = id && byId[id];
    if (p && STORIES[p.id]) { if (shown !== p.id) showStory(p.id); keepPhoto(file, p.name, p.id); return; }
    done = true;
    body = t.replace(/^.*ID:.*\n?/im, "").replace(/^.*AD:.*\n?/im, "").trim();
    if (!$("#idOut")) showResult(`<img class="photo" src="${show}"><div id="idOut"></div>`);
    $("#idOut").innerHTML = `<div class="ttl"><h2>${esc(name || "Nə tapdım")}</h2><button class="btn s" id="spk">🔊 Dinlə</button></div><div class="story">${esc(body)}</div>${askBox()}`;
    $("#spk").onclick = () => speak(body, "az"); bindAsk(name || "bu yer", body);
    if (p) $("#idOut").insertAdjacentHTML("beforeend", `<button class="btn wide mt" id="idMap">🗺 Xəritədə göstər</button>`), $("#idMap").onclick = () => { goView("map"); setTimeout(() => selectPoi(p.id, true), 300); };
    keepPhoto(file, name || "", p ? p.id : "");
  } catch (err) { if (done || shown || !alive()) return; $("#idOut").innerHTML = `<div class="card mt">${esc(aiErr(err))}</div>`; }
}
function renderStory(p, img, album) {
  const s = STORIES[p.id];
  showResult(`${img ? `<img class="photo" src="${img}">` : ""}<div class="ttl"><h2>${esc(p.name)}</h2><button class="btn s" id="spk">🔊 Dinlə</button></div>
   <div class="story">${esc(s.s)}</div>${s.f ? `<ul class="facts">${s.f.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}${s.t ? `<div class="tip mt">💡 ${esc(s.t)}</div>` : ""}
   ${PHOTO[p.id] ? `<div class="note">📸 ${esc(PHOTO[p.id][0])} <b>${esc(PHOTO[p.id][1])}</b></div>` : ""}
   <div class="row mt"><button class="btn grow" id="stMap">🗺 Xəritə</button>${TICKETS[p.id] ? `<a class="btn grow" href="${TICKETS[p.id][0]}" target="_blank" rel="noopener">🎟 Bilet</a>` : ""}</div>${askBox()}`);
  $("#spk").onclick = () => speak(s.s + " " + (s.f || []).join(". "), "az");
  $("#stMap").onclick = () => { closeResult(); goView("map"); setTimeout(() => selectPoi(p.id, true), 300); };
  bindAsk(p.name, s.s); useTrack("story");
}
function tellAbout(p) { if (!p) return; if (STORIES[p.id]) return renderStory(p); showResult(`<div class="ttl"><h2>${esc(p.name)}</h2></div><div id="idOut">${loading("Hazırlayıram…")}</div>`);
  let out = ""; ai({ mode: "story", prompt: `${CTX()}\n"${p.name}" (${p.d}) haqqında 5–6 cümləlik maraqlı, dəqiq hekayə yaz. Sonda “İpucu:” ilə bir praktik məsləhət.`, onText: t => { out = t; $("#idOut").innerHTML = `<div class="story">${esc(t)}</div>`; } })
    .then(() => { $("#idOut").insertAdjacentHTML("afterbegin", `<button class="btn s" id="spk">🔊 Dinlə</button>`); $("#spk").onclick = () => speak(out, "az"); $("#idOut").insertAdjacentHTML("beforeend", askBox()); bindAsk(p.name, out); })
    .catch(e => { $("#idOut").innerHTML = `<div class="card">${esc(aiErr(e))}</div>`; }); }
const askBox = () => `<div id="chat" class="mt"></div><form class="ask" id="askF"><input class="inp" id="askIn" placeholder="Sual ver…" autocomplete="off"><button class="btn pri">→</button></form>`;
function bindAsk(topic, story) {
  const hist = [];
  $("#askF").onsubmit = async e => {
    e.preventDefault(); const q = $("#askIn").value.trim(); if (!q) return; $("#askIn").value = "";
    $("#chat").insertAdjacentHTML("beforeend", `<div class="msg me">${esc(q)}</div><div class="msg ai"><span class="spin"></span></div>`);
    const el = $$("#chat .msg.ai").pop(); hist.push({ role: "user", content: q });
    try { const t = await ai({ mode: "ask", system: CTX() + `\nMövzu: ${topic}. Əvvəlki izah: ${String(story).slice(0, 1500)}\nQısa cavab ver (3–5 cümlə).`, messages: hist.slice(), onText: x => el.textContent = x }); hist.push({ role: "assistant", content: t }); }
    catch (err) { el.textContent = aiErr(err); hist.pop(); }
  };
}

/* ---------- 🍽 menu ---------- */
$("#menuIn").onchange = async e => { const f = e.target.files[0]; clearInputs(); if (!f) return; useTrack("menu");
  const img = await shrink(f, 1600, 0.82); showResult(`<img class="photo" src="${URL.createObjectURL(f)}"><div id="mnOut">${loading("Oxuyuram…")}</div>`);
  try { await ai({ mode: "menu", tier: "vision", image: b64(img), max_tokens: 1400, prompt: `${CTX()}\nBu menyunu azərbaycancaya tərcümə et. Hər yemək üçün: ad (orijinal + tərcümə), qısa izah, qiymət. Donuz əti (porco, presunto, chouriço, bacon, leitão) varsa adın yanında (DONUZ), spirtlidirsə (SPİRT) yaz. Sonda 2–3 yerli yemək tövsiyə et. Markdown yox.`, onText: t => $("#mnOut").innerHTML = `<div class="card mt story" style="font-size:15.5px">${esc(t)}</div>` }); }
  catch (err) { $("#mnOut").innerHTML = `<div class="card mt">${esc(aiErr(err))}</div>`; } };

/* ---------- ✨ what now? ---------- */
$("#recoBtn").onclick = reco;
async function reco() {
  useTrack("reco");
  const c = curCity(), pt = meHere() ? S.me : hotel(c);
  const list = POI.filter(p => p.city === c && p.cat !== "yol").map(p => ({ p, d: dist(pt, p), o: openState(p) })).filter(x => !x.o || x.o.open).sort((a, b) => a.d - b.d).slice(0, 12);
  const box = $("#recoOut");
  box.innerHTML = `<div class="card mt"><b>Yaxınlıqda açıq olanlar</b><ul class="list mt">${list.slice(0, 6).map(({ p, d }) => `<li data-rp="${p.id}" style="cursor:pointer"><span class="dot" style="background:${CAT[p.cat].c}"></span><div class="grow"><b>${esc(short(p.name))}</b><span class="s2">${CAT[p.cat].e} ${CAT[p.cat].az} · ${d < 1500 ? walkMin(d) + " dəq piyada" : "~" + carMin(d) + " dəq maşınla"}</span></div></li>`).join("")}</ul><div id="recoAi" class="mt">${loading("Məsləhət hazırlayıram…")}</div></div>`;
  $$("[data-rp]").forEach(li => li.onclick = () => { goView("map"); setTimeout(() => selectPoi(li.dataset.rp, true), 300); });
  try { await ai({ mode: "reco", max_tokens: 450, prompt: `${CTX()}\nOnlar indi ${meHere() ? S.me.label + " yaxınlığındadır" : CITY[c].az + "dadır (dəqiq yer məlum deyil)"}. Yaxındakı açıq yerlər: ${list.map(x => short(x.p.name) + " (" + fmtKm(x.d) + ")").join(", ")}. Planı və saatı nəzərə alıb indi nə etməyi məsləhət görürsən? 3 qısa variant, hər biri 1–2 cümlə.`, onText: t => $("#recoAi").innerHTML = `<div class="story" style="font-size:15.5px">${esc(t)}</div>` }); }
  catch (e) { $("#recoAi").innerHTML = `<div class="sm mute">${esc(aiErr(e))}</div>`; }
}

/* ---------- 🔊 speech (server MP3: works even on silent mode) ---------- */
const player = new Audio(); player.preload = "auto"; let spkSeq = 0, audioUnlocked = false;
// iPhone only lets sound play after a tap: unlock the player on the first touch, so the translation can be read aloud automatically
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
function unlockAudio() { if (audioUnlocked) return; audioUnlocked = true; try { player.src = SILENT; const p = player.play(); if (p && p.catch) p.catch(() => { audioUnlocked = false; }); } catch (e) { audioUnlocked = false; } }
document.addEventListener("touchend", unlockAudio, { passive: true }); document.addEventListener("click", unlockAudio);
function stopSpeak() { spkSeq++; try { player.pause(); } catch (e) {} try { speechSynthesis.cancel(); } catch (e) {} }
async function speak(text, lang) {
  stopSpeak(); const my = spkSeq; toast("🔊 …", 1200);
  try {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: S.code, u: S.u, op: "tts", q: String(text).slice(0, 1500), tl: lang }) });
    if (!r.ok) throw 0; const blob = await r.blob(); if (my !== spkSeq) return;
    player.src = URL.createObjectURL(blob); await player.play(); useTrack("tts");
  } catch (e) { try { const u = new SpeechSynthesisUtterance(text); u.lang = { "pt-PT": "pt-PT", es: "es-ES", ru: "ru-RU", tr: "tr-TR" }[lang] ? { "pt-PT": "pt-PT", es: "es-ES", ru: "ru-RU", tr: "tr-TR" }[lang] : lang === "az" ? "tr-TR" : "en-US"; speechSynthesis.speak(u); } catch (e2) { toast("Səsləndirmə alınmadı"); } }
}

/* ---------- 🗣 translator (Portuguese) ---------- */
const normT = s => String(s || "").toLowerCase().replace(/ə/g, "e").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c");
let phrGroup = "Hamısı";
function renderPhr(q) {
  const groups = ["Hamısı", ...new Set(PHR.map(p => p[4]))];
  $("#phrGroups").innerHTML = groups.map(g => `<button class="chip ${g === phrGroup ? "on" : ""}" data-g="${g}">${g}</button>`).join("");
  $$("#phrGroups [data-g]").forEach(b => b.onclick = () => { phrGroup = b.dataset.g; renderPhr($("#trIn").value); });
  const nq = normT(q || "");
  const list = PHR.filter(p => (phrGroup === "Hamısı" || p[4] === phrGroup) && (!nq || normT(p[0] + " " + p[3]).includes(nq)));
  $("#phrList").innerHTML = (list.length ? list : PHR.slice(0, 0)).map((p, i) => `<div class="phr"><div class="grow"><b>${esc(p[0])}</b><div class="ar" style="font-size:20px">${esc(p[1])}</div><span>🗣 ${esc(p[2])}</span></div><button class="btn s" data-sp="${PHR.indexOf(p)}">🔊</button><button class="btn s" data-big="${PHR.indexOf(p)}">⛶</button></div>`).join("") || `<div class="mute sm">Hazır ifadə tapılmadı — “→ portuqalca” bas, tərcümə edim.</div>`;
  $$("[data-sp]").forEach(b => b.onclick = () => { speak(PHR[b.dataset.sp][1], "pt-PT"); useTrack("phr"); });
  $$("[data-big]").forEach(b => b.onclick = () => showBig(PHR[b.dataset.big][1], PHR[b.dataset.big][0], PHR[b.dataset.big][2]));
}
function showBig(ar, az, pr, lang) { lang = lang || "pt-PT"; $("#bigBox").innerHTML = `<div class="big-ar" >${esc(ar)}</div><div class="mute">${esc(az)}</div>${pr ? `<div class="sm dim mt">🗣 ${esc(pr)}</div>` : ""}<div class="row mt"><button class="btn grow" id="bgSp">🔊 Səsləndir</button><button class="btn pri grow" id="bgX">Bağla</button></div>`; $("#bigModal").classList.add("on"); $("#bgSp").onclick = () => speak(ar, lang); $("#bgX").onclick = closeModal; }
$("#trIn").addEventListener("input", e => renderPhr(e.target.value));
let trTo = LS.get("trTo", "pt-PT");
const TRL = { "pt-PT": "portuqalca", en: "ingiliscə", es: "ispanca" };
function setTrTo(l) { trTo = l; LS.set("trTo", l); $$("#trTo [data-l]").forEach(x => x.classList.toggle("on", x.dataset.l === l)); $("#trGo").textContent = "→ " + TRL[l]; }
$$("#trTo [data-l]").forEach(b => b.onclick = () => setTrTo(b.dataset.l));
async function sayTranslate(q, auto, sl) {
  q = String(q || "").trim(); if (!q) return; useTrack(auto ? "trvoice" : "tr");
  const to = trTo, card = t => `<div class="card mt">${t}</div>`;
  $("#trOut").innerHTML = loading("Tərcümə edirəm…");
  try {
    const j = await api("gt", { q, sl: /ə/i.test(q) ? "az" : sl || (myL === "tr" && /[xq]/i.test(q) ? "az" : myL), tl: to });
    let pr = "";
    if (to !== "en") { try { const t = await ai({ mode: "translit", max_tokens: 120, prompt: `Bu ${to === "es" ? "ispanca" : "portuqalca (Portuqaliya)"} ifadənin oxunuşunu yalnız ${myL === "ru" ? "rus (kiril)" : "Azərbaycan"} hərfləri ilə yaz (heç nə əlavə etmə): ${j.text}` }); pr = t.trim().split("\n")[0]; } catch (e2) {} }
    $("#trOut").innerHTML = card(`<div class="sm mute">${esc(q)}</div><div class="ar mt">${esc(j.text)}</div>${pr ? `<div class="sm mute mt">🗣 ${esc(pr)}</div>` : ""}<div class="row mt"><button class="btn grow" id="trSp">🔊 Yenə səsləndir</button><button class="btn grow" id="trBig">⛶ Göstər</button></div>`);
    $("#trSp").onclick = () => speak(j.text, to); $("#trBig").onclick = () => showBig(j.text, q, pr, to);
    if (auto) speak(j.text, to);
  } catch (err) { $("#trOut").innerHTML = card(esc(aiErr(err))); }
}
$("#trF").onsubmit = e => { e.preventDefault(); sayTranslate($("#trIn").value, false); };
/* 🎤 one listener for both directions. It always stops: by itself after a short silence, or at once on a second tap —
   even when iPhone "forgets" to report the end of listening. */
let LIS = null;
function listen(o) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Bu telefonda səs tanıma yoxdur, mətni yaz");
  if (LIS) return LIS.stop();
  stopSpeak();
  let got = "", err = "", over = false, tSil = 0, tMax = 0, tForce = 0; const rec = new SR(), mic = $(o.mic), hint = $(o.hint);
  const end = cancel => {
    if (over) return; over = true; clearTimeout(tSil); clearTimeout(tMax); clearTimeout(tForce); LIS = null;
    rec.onresult = rec.onerror = rec.onend = null; try { rec.abort(); } catch (e) {}
    mic.classList.remove("on"); mic.textContent = "🎤"; mic.setAttribute("aria-label", "Danış"); hint.textContent = o.idle();
    if (cancel === true) return;
    if (got.trim()) return o.done(got.trim());
    toast(err === "not-allowed" || err === "service-not-allowed" ? "Mikrofon icazəsi lazımdır: Ayarlar → Safari → Mikrofon" : err === "network" ? "İnternet zəifdir, yenidən cəhd et" : "Eşidə bilmədim, yenidən cəhd et", 3500);
  };
  const stop = () => { clearTimeout(tSil); try { rec.stop(); } catch (e) {} clearTimeout(tForce); tForce = setTimeout(end, 700); };
  const quiet = ms => { clearTimeout(tSil); tSil = setTimeout(stop, ms); };
  rec.lang = o.lang; rec.interimResults = true; rec.continuous = false;
  rec.onresult = e => { const t = Array.from(e.results).map(r => r[0].transcript).join(" "); if (t !== got) { got = t; o.text(got); quiet(1700); } };
  rec.onerror = e => { err = e.error || "error"; clearTimeout(tForce); tForce = setTimeout(end, 300); };
  rec.onend = () => end();
  LIS = { stop, cancel: () => end(true) };
  mic.classList.add("on"); mic.textContent = "■"; mic.setAttribute("aria-label", "Dayandır"); hint.textContent = "Dinləyirəm… bitirəndə bas və ya sus";
  try { rec.start(); quiet(8000); tMax = setTimeout(stop, 30000); } catch (e) { end(true); toast("Mikrofon açılmadı, yenidən bas"); }
}
const lisCancel = () => { if (LIS) LIS.cancel(); };

/* my language: Turkish (best recognised on iPhone, understands Azerbaijani speakers), Russian or English */
const MYL = { tr: ["türkcə", "tr-TR"], ru: ["rusca", "ru-RU"], en: ["ingiliscə", "en-US"] };
let myL = LS.get("myL", "tr"), lsLang = "pt-PT";
const sayIdle = () => `Bas və ${MYL[myL][0]} danış, tərcüməni səsli oxuyacam`, lsIdle = () => "Bas və telefonu danışan adama tut";
function setMyL(l) {
  lisCancel(); myL = MYL[l] ? l : "tr"; LS.set("myL", myL);
  $$("[data-my]").forEach(x => x.classList.toggle("on", x.dataset.my === myL));
  // no English → English
  $$('#trTo [data-l="en"], #lsSrc [data-l="en"]').forEach(x => { x.hidden = myL === "en"; });
  if (myL === "en") { setTrTo("pt-PT"); setLs("pt-PT"); }
  $("#saHint").textContent = sayIdle(); $("#lsHint").textContent = lsIdle();
}
function setLs(l) { lisCancel(); lsLang = l; $$("#lsSrc [data-l]").forEach(x => x.classList.toggle("on", x.dataset.l === l)); }
$$("[data-my]").forEach(b => b.onclick = () => setMyL(b.dataset.my));
$$("#lsSrc [data-l]").forEach(b => b.onclick = () => setLs(b.dataset.l));
$("#saMic").onclick = () => listen({ mic: "#saMic", hint: "#saHint", idle: sayIdle, lang: MYL[myL][1], text: t => { $("#trIn").value = t; }, done: t => { $("#trIn").value = t; sayTranslate(t, true, myL); } });
$("#lsMic").onclick = () => listen({ mic: "#lsMic", hint: "#lsHint", idle: lsIdle, lang: { en: "en-US", es: "es-ES" }[lsLang] || "pt-PT", text: t => { $("#lsIn").value = t; }, done: t => { $("#lsIn").value = t; listenTr(true); } });
$$("#trMode button").forEach(b => b.onclick = () => { lisCancel(); $$("#trMode button").forEach(x => x.classList.toggle("on", x === b)); $("#trSay").hidden = b.dataset.m !== "say"; $("#trListen").hidden = b.dataset.m === "say"; });
$("#lsGo").onclick = () => listenTr(false);
async function listenTr(auto) {
  const q = $("#lsIn").value.trim(); if (!q) return; useTrack("listen");
  const o = $("#lsOut"), to = myL; o.hidden = false; o.innerHTML = `<span class="spin"></span>`;
  try {
    const j = await api("gt", { q, sl: lsLang.slice(0, 2), tl: to });
    o.innerHTML = `<div class="sm mute">${esc(q)}</div><b style="font-size:20px;display:block;margin-top:6px">${esc(j.text)}</b><div class="row mt"><button class="btn s" id="lsSp">Səsləndir</button><button class="btn s" id="lsReply">Cavab ver</button></div>`;
    $("#lsSp").onclick = () => speak(j.text, to); if (auto) speak(j.text, to);
    $("#lsReply").onclick = () => { setTrTo(lsLang); $$("#trMode button")[0].click(); $("#trIn").value = ""; $("#trOut").innerHTML = ""; };
  } catch (e) { o.textContent = aiErr(e); }
}

/* ---------- expenses: Özüm (private) · Ailəm · Hamı · Seçim; settled between the two families as one number ---------- */
const ECAT = ["🍽 Yemək", "☕ Kafe", "🚕 Nəqliyyat", "🎟 Bilet", "🏨 Otel", "🛍 Alış-veriş", "📦 Digər"];
const expAll = () => S.expenses.concat(S.pending.filter(p => !S.expenses.some(e => e.cid === p.cid)).map(p => Object.assign({ pending: true, id: p.cid, by: ME, fam: p.scope === "fam" ? famOf(ME) : null }, p)));
const shareOf = (e, p) => e.scope === "settle" || !(e.parts || []).includes(p) ? 0 : +e.eur / e.parts.length;
const famShare = (e, f) => e.scope === "me" ? 0 : FAM[f].reduce((a, p) => a + shareOf(e, p), 0);
function famBalance() {
  const paid = {}, share = {}; Object.keys(FAM).forEach(f => { paid[f] = 0; share[f] = 0; });
  let tot = 0, moved = {};
  expAll().forEach(e => {
    if (e.scope === "me" || e.scope === "fam") return;
    if (e.scope === "settle") { moved[famOf(e.payer)] = (moved[famOf(e.payer)] || 0) + +e.eur; return; }
    tot += +e.eur; paid[famOf(e.payer)] += +e.eur; Object.keys(FAM).forEach(f => share[f] += famShare(e, f));
  });
  const [a, b] = Object.keys(FAM), net = paid[a] - share[a] + (moved[a] || 0) - (moved[b] || 0); // > 0: family b owes family a
  return { paid, share, tot, debt: Math.abs(net) < 0.01 ? null : net > 0 ? { from: b, to: a, v: net } : { from: a, to: b, v: -net } };
}
const SC = { me: ["Özüm", "yalnız sən görürsən"], fam: ["Ailəm", "yalnız ailən görür"], all: ["Hamı", "7 nəfərə bərabər"], pick: ["Seçim", "kimlər olduğunu seç"] };
let expTab = LS.get("expTab", "me");
function renderExp() {
  const B = $("#expBody"); if (!B) return;
  if (!ME) { B.innerHTML = `<div class="card mt">Əvvəl kim olduğunu seç.</div>`; return; }
  const f = famOf(ME), all = expAll().slice().sort((a, b) => b.ts - a.ts), b = famBalance();
  const val = e => expTab === "me" ? shareOf(e, ME) : expTab === "fam" ? famShare(e, f) : e.scope === "all" || e.scope === "pick" ? +e.eur : 0;
  const list = all.filter(e => val(e) > 0 || (e.scope === "settle" && expTab !== "me")), sum = list.reduce((a, e) => a + val(e), 0);
  const txt = { me: "Özümə yazdıqlarım və ortaq xərclərdən payım", fam: `${famPl(f, "n")} ailə xərcləri və ortaq xərclərdən payı. Şəxsi xərclər daxil deyil`, all: "Hər iki ailənin ortaq xərcləri" }[expTab];
  const days = {}; list.forEach(e => { (days[eDate(e.ts)] = days[eDate(e.ts)] || []).push(e); });
  B.innerHTML = `<div class="hello"><h2>Xərclər</h2>${S.online ? "" : `<span class="sync warn">Oflayn, sonra göndəriləcək</span>`}</div>
   <div class="seg" id="exTabs">${[["me", "Mən"], ["fam", "Ailəm"], ["all", "Ümumi"]].map(([k, t]) => `<button data-et="${k}" class="${expTab === k ? "on" : ""}">${t}</button>`).join("")}</div>
   <div class="card mt"><div class="big2">${fm(sum)} €</div><div class="mute">${azn(sum)}</div><div class="sm dim" style="margin-top:4px">${txt}</div>${catBars(list, val)}</div>
   <button class="btn pri wide mt" id="exNew">Xərc yaz</button>
   ${expTab === "me" ? "" : `<div class="card mt"><b>Ailələr arasında hesab</b>${Object.keys(FAM).map(x => `<div class="person"><div><b>${famPl(x)}</b><span class="s2">ödədi ${fm(b.paid[x])} € · payı ${fm(b.share[x])} €</span></div></div>`).join("")}
    ${b.debt ? `<div class="settle"><div class="grow"><b>${famPl(b.debt.from)} → ${famPl(b.debt.to)}</b><div class="big">${fm(b.debt.v)} €</div><span class="sm mute">${azn(b.debt.v)}</span></div><button class="btn s" id="exPay">Ödənildi</button></div>` : `<div class="settle">Hesab bərabərdir</div>`}</div>`}
   ${Object.keys(days).sort().reverse().map(d => `<div class="card mt"><div class="chead"><b>${dLabel(d)}</b><span class="sm mute">${fm(days[d].reduce((a, e) => a + val(e), 0))} €</span></div><ul class="list">${days[d].map(e => {
     const st = e.scope === "settle", v = val(e), who = st ? `${famPl(famOf(e.payer))} → ${famPl(famOf(e.parts[0]))}` : `${e.scope === "me" ? "şəxsi" : esc(e.payer) + " ödədi"} · ${e.scope === "pick" ? e.parts.join(", ") : SC[e.scope][0].toLowerCase().replace("özüm", "yalnız mən")}`;
     return `<li data-ex="${e.id}" style="cursor:pointer"><div class="grow"><b>${st ? "Hesablaşma" : esc(e.d)}</b><span class="s2">${who}${e.pending ? " · göndəriləcək" : ""}</span></div><div style="text-align:right"><b>${fm(st ? e.eur : v)} €</b><span class="s2">${!st && Math.abs(v - e.eur) > 0.009 ? "cəmi " + fm(e.eur) + " €" : e.cur !== "EUR" && e.orig != null ? fm(e.orig) + " " + CURS[e.cur] : azn(st ? e.eur : v)}</span></div></li>`; }).join("")}</ul></div>`).join("") || `<div class="card mt mute">Hələ xərc yoxdur. İlk xərci “Xərc yaz” ilə əlavə et.</div>`}`;
  $$("[data-et]").forEach(x => x.onclick = () => { expTab = x.dataset.et; LS.set("expTab", expTab); renderExp(); });
  $("#exNew").onclick = () => expForm();
  if ($("#exPay")) $("#exPay").onclick = () => payForm(b.debt);
  $$("[data-ex]").forEach(li => li.onclick = () => { const e = all.find(x => x.id === li.dataset.ex); if (!e || e.pending) return; e.scope === "settle" ? delExp(e) : expForm(e); });
}
function catBars(list, val) {
  const m = {}; list.forEach(e => { const v = val(e); if (v > 0) m[e.cat || "📦 Digər"] = (m[e.cat || "📦 Digər"] || 0) + v; });
  const arr = Object.entries(m).sort((a, b) => b[1] - a[1]), mx = arr.length ? arr[0][1] : 1;
  return arr.length ? `<div class="mt">${arr.map(([c, v]) => `<div class="catrow"><span>${esc(c)}</span><div class="bar"><i style="width:${Math.max(2, Math.round(v / mx * 100))}%"></i></div><b>${fm(v)} €</b></div>`).join("")}</div>` : "";
}
const newCid = () => Date.now().toString(36) + "-" + Array.from(crypto.getRandomValues(new Uint8Array(6))).map(x => x.toString(16).padStart(2, "0")).join("");
async function delExp(e) {
  if (!confirm("Silinsin?")) return;
  try { await api("exp.del", { id: e.id }); S.expenses = S.expenses.filter(x => x.id !== e.id); LS.set("expCache", S.expenses); closeModal(); renderExp(); renderTodayMini(); } catch (er) { toast(aiErr(er)); }
}
async function sendExp(row, id) {
  try {
    if (id) { const j = await api("exp.upd", { id, row }); S.expenses = S.expenses.map(x => x.id === id ? j.row : x); toast("Düzəldildi"); }
    else { const j = await api("exp.add", { row }); if (!S.expenses.some(x => x.id === j.row.id)) S.expenses.unshift(j.row); toast("Əlavə olundu"); useTrack("exp"); }
  } catch (e) {
    if (id || !(e.code === "network" || e.code === "timeout")) { toast(aiErr(e)); return false; }
    S.pending.push(row); LS.set("expPending", S.pending); toast("Oflayn — internet gələndə göndəriləcək");
  }
  LS.set("expCache", S.expenses); closeModal(); if (curView() === "exp") renderExp(); renderTodayMini(); return true;
}
function expForm(e) {
  if (!ME) return askWho();
  const my = famOf(ME), u = e ? { scope: e.scope, cur: e.cur, payer: e.payer, parts: e.parts.slice(), cat: e.cat } : { scope: LS.get("expScope", "all"), cur: LS.get("expCur", "EUR"), payer: ME, parts: [], cat: null }, cid = newCid();
  const fix = () => { const pool = u.scope === "fam" ? FAM[my] : PEOPLE; if (u.scope === "me") u.payer = ME; if (!pool.includes(u.payer)) u.payer = ME; if (u.scope === "all") u.parts = PEOPLE.slice(); else if (u.scope === "fam") { u.parts = u.parts.filter(p => pool.includes(p)); if (!u.parts.length || !u.famSet) u.parts = pool.slice(); } else if (u.scope === "pick" && u.parts.length === 7) u.parts = [ME]; if (!u.parts.length) u.parts = [ME]; };
  if (e && e.scope === "fam") u.famSet = true; fix();
  $("#bigBox").innerHTML = `<h3>${e ? "Xərci düzəlt" : "Yeni xərc"}</h3>
   <div class="conv mt"><div class="in"><input id="exAmt" inputmode="decimal" placeholder="0" aria-label="Məbləğ" value="${e ? String(e.orig != null ? e.orig : e.eur).replace(".", ",") : ""}"><button class="cur" id="exCur">${CURS[u.cur]}</button></div><div class="out" id="exConv"></div></div>
   <input class="inp mt" id="exD" placeholder="Nə üçün? (nahar, taksi)" value="${e ? esc(e.d) : ""}" maxlength="80">
   <div class="hscroll mt" id="exCat">${ECAT.map(c => `<button class="chip ${u.cat === c ? "on" : ""}" data-c="${c}">${c}</button>`).join("")}</div>
   <div class="sm mute mt">Kimin üçün?</div><div class="seg four" id="exSc">${Object.entries(SC).map(([k, t]) => `<button data-s="${k}">${t[0]}</button>`).join("")}</div>
   <div id="exWho"></div>
   <div class="row mt"><button class="btn pri grow" id="exSave">${e ? "Yadda saxla" : "Əlavə et"}</button>${e ? `<button class="btn red" id="exDel">Sil</button>` : S.ai ? `<label class="btn file">Çeki oxu<input type="file" accept="image/*" id="exRcpt"></label>` : ""}<button class="btn" id="exX">Ləğv</button></div>`;
  openModal();
  const conv = () => { const v = toNum($("#exAmt").value); $("#exConv").innerHTML = v ? (u.cur === "EUR" ? `<b>${fm(eurTo(v, "AZN"))} ₼</b>` : `<b>${fm(toEur(v, u.cur))} €</b>`) : ""; per(); };
  const per = () => { const v = toEur(toNum($("#exAmt").value), u.cur), x = $("#exPer"); if (x) x.textContent = v && u.scope !== "me" ? `Adambaşı ${fm(v / u.parts.length)} €` : ""; };
  const who = () => {
    $$("#exSc button").forEach(b => b.classList.toggle("on", b.dataset.s === u.scope));
    const pool = u.scope === "fam" ? FAM[my] : PEOPLE;
    $("#exWho").innerHTML = `<div class="sm dim" style="margin-top:6px">${SC[u.scope][1]}</div>${u.scope === "me" ? "" : `<div class="sm mute mt">Kim ödədi?</div><div class="chips">${pool.map(p => `<button class="chip ${u.payer === p ? "on" : ""}" data-p="${p}">${p}</button>`).join("")}</div>`}
     ${u.scope === "fam" || u.scope === "pick" ? `<div class="sm mute mt">Kimlərə bölünür?</div><div class="chips">${pool.map(p => `<button class="chip ${u.parts.includes(p) ? "on" : ""}" data-q="${p}">${p}</button>`).join("")}</div>` : ""}<div class="sm mt" id="exPer"></div>`;
    $$("#exWho [data-p]").forEach(b => b.onclick = () => { u.payer = b.dataset.p; who(); });
    $$("#exWho [data-q]").forEach(b => b.onclick = () => { const p = b.dataset.q; const n = u.parts.includes(p) ? u.parts.filter(x => x !== p) : u.parts.concat(p); if (!n.length) return toast("Ən azı bir nəfər olmalıdır"); u.parts = n; u.famSet = true; who(); });
    per();
  };
  who(); conv(); $("#exAmt").oninput = conv; if (!e) $("#exAmt").focus();
  $("#exCur").onclick = () => { u.cur = CLIST[(CLIST.indexOf(u.cur) + 1) % 3]; $("#exCur").textContent = CURS[u.cur]; conv(); };
  $$("#exSc button").forEach(b => b.onclick = () => { u.scope = b.dataset.s; u.famSet = false; fix(); who(); });
  const cats = () => $$("#exCat [data-c]").forEach(x => x.classList.toggle("on", x.dataset.c === u.cat));
  $$("#exCat [data-c]").forEach(b => b.onclick = () => { u.cat = u.cat === b.dataset.c ? null : b.dataset.c; cats(); });
  $("#exX").onclick = closeModal; if ($("#exDel")) $("#exDel").onclick = () => delExp(e);
  $("#exSave").onclick = async () => {
    const v = toNum($("#exAmt").value), eur = Math.round(toEur(v, u.cur) * 100) / 100; if (!(eur > 0)) return toast("Məbləği yaz");
    const row = { d: $("#exD").value.trim() || (u.cat ? u.cat.slice(2).trim() : "Xərc"), eur, orig: v, cur: u.cur, payer: u.payer, parts: u.scope === "me" ? [ME] : u.parts, scope: u.scope, cat: u.cat, ts: e ? e.ts : Date.now(), cid: e ? undefined : cid };
    LS.set("expScope", u.scope); LS.set("expCur", u.cur);
    const btn = $("#exSave"); btn.disabled = true; if (!(await sendExp(row, e && e.id)) && $("#exSave")) btn.disabled = false;
  };
  if ($("#exRcpt")) $("#exRcpt").onchange = async ev => {
    const file = ev.target.files[0]; ev.target.value = ""; if (!file) return; toast("Çeki oxuyuram…", 5000); useTrack("rcpt");
    try {
      const t = await ai({ mode: "receipt", tier: "vision", image: b64(await shrink(file, 1400, 0.8)), max_tokens: 300, prompt: `Bu çekdən YALNIZ JSON çıxar: {"amount": ödənilən yekun məbləğ rəqəm, "currency": "EUR" | "USD" | "AZN", "place": "yerin adı", "cat": ${JSON.stringify(ECAT)} siyahısından biri}. Görünmürsə null.` });
      const o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); if (!$("#exAmt")) return;
      if (CURS[o.currency]) { u.cur = o.currency; $("#exCur").textContent = CURS[u.cur]; } if (ECAT.includes(o.cat)) { u.cat = o.cat; cats(); }
      if (o.amount) $("#exAmt").value = String(o.amount).replace(".", ","); if (o.place) $("#exD").value = String(o.place).slice(0, 80); conv(); toast("Yoxla və “Əlavə et” bas");
    } catch (er) { toast("Çeki oxuya bilmədim, əl ilə yaz"); }
  };
}
function payForm(d) {
  let payer = FAM[d.from].includes(ME) ? ME : FAM[d.from][0]; const cid = newCid();
  $("#bigBox").innerHTML = `<h3>Hesablaşma</h3><p class="mute">${famPl(d.from)} ${famPl(d.to, "a")} ödədi:</p><div class="conv"><div class="in"><input id="pfA" inputmode="decimal" value="${fm(d.v).replace(/\s/g, "")}" aria-label="Məbləğ"><button class="cur" disabled>€</button></div><div class="out"></div></div>
   <div class="sm mute mt">Kim verdi?</div><div class="chips" id="pfW">${FAM[d.from].map(p => `<button class="chip ${p === payer ? "on" : ""}" data-p="${p}">${p}</button>`).join("")}</div><div class="row mt"><button class="btn pri grow" id="pfOk">Qeyd et</button><button class="btn" id="pfX">Ləğv</button></div>`;
  openModal(); $("#pfX").onclick = closeModal;
  $$("#pfW .chip").forEach(b => b.onclick = () => { payer = b.dataset.p; $$("#pfW .chip").forEach(x => x.classList.toggle("on", x === b)); });
  $("#pfOk").onclick = () => { const eur = toNum($("#pfA").value); if (!(eur > 0)) return toast("Məbləği yaz"); $("#pfOk").disabled = true; sendExp({ d: "Hesablaşma", eur, orig: eur, cur: "EUR", payer, parts: FAM[d.to].slice(), scope: "settle", cat: null, ts: Date.now(), cid }).then(ok => { if (!ok && $("#pfOk")) $("#pfOk").disabled = false; }); };
}

/* ---------- 🗺 map: MapLibre + OpenFreeMap; places are a WebGL layer (fast, never flickers) ---------- */
let map = null, mapReady = false, selPoi = null;
const MK = { me: null, hotel: null, fr: [] };
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const ML = () => window.maplibregl;
const fc = f => ({ type: "FeatureCollection", features: f });
function loadMapLib() {
  if (!document.querySelector('link[href*="maplibre-gl.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css"; document.head.appendChild(l); }
  if (window.maplibregl) return Promise.resolve();
  return new Promise((ok, bad) => { let n = 0; const t = setInterval(() => { if (window.maplibregl) { clearInterval(t); ok(); } else if (++n > 150) { clearInterval(t); bad(); } }, 100); });
}
function mapGo(lat, lng, z) { if (map) map.easeTo({ center: [lng, lat], zoom: z == null ? map.getZoom() : z, duration: 600 }); }
function fitTo(pts, maxZ) {
  if (!map || !pts.length) return; if (pts.length === 1) return mapGo(pts[0].lat, pts[0].lng, maxZ || 15);
  const b = new (ML().LngLatBounds)(); pts.forEach(p => b.extend([p.lng, p.lat]));
  map.fitBounds(b, { padding: { top: 120, bottom: 110, left: 40, right: 70 }, maxZoom: maxZ || 15.5, duration: 500 });
}
function addMk(el, lng, lat, anchor) { return new (ML().Marker)({ element: el, anchor: anchor || "center" }).setLngLat([lng, lat]).addTo(map); }
function initMap() {
  if (map) { setTimeout(() => map.resize(), 50); return; }
  if (!$("#map .card")) $("#map").innerHTML = `<div class="card" style="margin:110px 16px"><span class="spin"></span> Xəritə yüklənir…</div>`;
  loadMapLib().then(() => {
    if (map) return; $("#map").innerHTML = "";
    if (!S.mapCity) S.mapCity = meHere() ? cityOf(S.me) : curCity();
    const h = CITY[S.mapCity];
    try { map = new (ML().Map)({ container: "map", style: MAP_STYLE, center: [h.lng, h.lat], zoom: 12, minZoom: 5, maxZoom: 18.5, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true } }); }
    catch (e) { return mapFail(); }
    try { map.touchZoomRotate.disableRotation(); } catch (e) {}
    map.on("load", () => {
      mapReady = true;
      try { (map.getStyle().layers || []).forEach(l => { if (/^poi/.test(l.id) && !/airport|aerodrome/.test(l.id)) map.setLayoutProperty(l.id, "visibility", "none"); }); } catch (e) {}
      map.addSource("pois", { type: "geojson", data: fc([]), cluster: false });
      map.addSource("route", { type: "geojson", data: fc([]) });
      map.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#1D4E9E", "line-width": 6, "line-opacity": .85 } });
      map.addLayer({ id: "poi-c", type: "circle", source: "pois", paint: { "circle-radius": ["case", ["==", ["get", "sel"], 1], 15, ["==", ["get", "plan"], 1], 13, 9], "circle-color": ["get", "c"], "circle-stroke-color": "#fff", "circle-stroke-width": ["case", ["==", ["get", "sel"], 1], 4, 2.5] } });
      map.addLayer({ id: "poi-n", type: "symbol", source: "pois", filter: ["!=", ["get", "num"], ""], layout: { "text-field": ["get", "num"], "text-size": 12, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#fff" } });
      map.addLayer({ id: "poi-l", type: "symbol", source: "pois", minzoom: 11, layout: { "text-field": ["get", "lbl"], "text-size": 12, "text-font": ["Noto Sans Bold"], "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true, "text-max-width": 9 }, paint: { "text-color": "#14213D", "text-halo-color": "#fff", "text-halo-width": 2 } });
      const hit = e => { const f = map.queryRenderedFeatures([[e.point.x - 14, e.point.y - 14], [e.point.x + 14, e.point.y + 14]], { layers: ["poi-c"] })[0]; return f && f.properties.id; };
      map.on("click", e => { const id = hit(e); if (id) selectPoi(id); else if (selPoi) { selPoi = null; drawPOI(); } });
      map.on("mouseenter", "poi-c", () => map.getCanvas().style.cursor = "pointer");
      drawPOI(); fitCity(); mapMe(); mapHotel(); mapFriends();
    });
    map.on("error", () => {});
  }).catch(mapFail);
}
function mapFail() { map = null; const h = hotel(); $("#map").innerHTML = `<div class="card" style="margin:110px 16px">Xəritə yüklənmədi — internet zəifdir. <button class="btn s mt" id="mapRetry">🔄 Yenidən</button> <a class="btn s mt" href="https://www.google.com/maps/@${h.lat},${h.lng},13z" target="_blank" rel="noopener">Google Maps</a></div>`; if ($("#mapRetry")) $("#mapRetry").onclick = initMap; }
function planStops(city) {
  const day = tripDay();
  const seen = new Set(), out = [];
  day.items.filter(forMe).forEach(it => { const p = byId[it.p]; if (!p || p.cat === "hotel" || p.city !== city || seen.has(p.id)) return; seen.add(p.id); out.push(Object.assign({}, p, { _n: out.length + 1, _t: it.tl || it.t })); });
  return out;
}
function visiblePois() {
  const c = S.mapCity || curCity();
  if (S.filter == null) { const st = planStops(c); return st.length ? st : POI.filter(p => p.city === c && p.cat !== "yol"); }
  return POI.filter(p => p.city === c && (S.filter === "all" ? true : p.cat === S.filter));
}
function drawPOI() {
  if (!map || !mapReady) return;
  const list = visiblePois(), plan = S.filter == null && list.some(p => p._n);
  map.getSource("pois").setData(fc(list.map(p => ({ type: "Feature", properties: { id: p.id, c: p.id === selPoi ? "#C0392B" : CAT[p.cat] ? CAT[p.cat].c : "#888", num: plan ? String(p._n) : "", lbl: short(p.name), plan: plan ? 1 : 0, sel: p.id === selPoi ? 1 : 0 }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } }))));
  renderNear(list, plan);
}
function fitCity() { const l = visiblePois(); fitTo(l.concat(meHere() && cityOf(S.me) === S.mapCity ? [S.me] : []).concat(!hotel().none && S.mapCity === hotel().city ? [hotel()] : []), 15); }
function renderNear(list, plan) {
  const box = $("#nearBar"), r = meHere() ? S.me : (S.mapCity || "lis") === hotel().city ? hotel() : CITY[S.mapCity || "lis"];
  const l = plan ? list : list.map(p => Object.assign({}, p, { _d: dist(r, p) })).sort((a, b) => a._d - b._d).slice(0, 12);
  box.innerHTML = (plan ? `<div class="nc" style="background:var(--ink);color:#fff"><b>📅 ${dLabel(tripDay().d)} planı</b><span style="color:#d8cdbb">kateqoriya seç ↑</span></div>` : "") + l.map(p => `<button class="nc" data-p="${p.id}"><b>${plan ? `<em style="background:${CAT[p.cat].c}">${p._n}</em>` : CAT[p.cat].e}${esc(short(p.name))}</b><span>${plan ? p._t : fmtKm(p._d != null ? p._d : dist(r, p))}</span></button>`).join("");
  box.hidden = !l.length; box.scrollLeft = 0;
  box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => selectPoi(b.dataset.p, true));
}
function renderFilters() {
  $("#cityChips").innerHTML = Object.entries(CITY).map(([k, c]) => `<button class="chip ${(S.mapCity || curCity()) === k ? "on" : ""}" data-city="${k}">${c.e} ${c.az}</button>`).join("");
  $$("#cityChips [data-city]").forEach(b => b.onclick = () => { S.mapCity = b.dataset.city; S.filter = null; selPoi = null; closeSheet(); renderFilters(); drawPOI(); mapHotel(); fitCity(); });
  const cats = Object.keys(CAT).filter(k => POI.some(p => p.city === (S.mapCity || curCity()) && p.cat === k));
  $("#filters").innerHTML = `<button class="chip ${S.filter == null ? "on" : ""}" data-f="">📅 Plan</button><button class="chip ${S.filter === "all" ? "on" : ""}" data-f="all">Hamısı</button>` + cats.map(k => `<button class="chip ${S.filter === k ? "on" : ""}" data-f="${k}">${CAT[k].e} ${CAT[k].az}</button>`).join("");
  $$("#filters [data-f]").forEach(b => b.onclick = () => { S.filter = b.dataset.f || null; selPoi = null; closeSheet(); renderFilters(); drawPOI(); fitCity(); useTrack("filter"); });
}
function selectPoi(id, fly) {
  const p = byId[id]; if (!p) return; selPoi = id;
  if (p.city && p.city !== S.mapCity) { S.mapCity = p.city; renderFilters(); mapHotel(); }
  drawPOI(); if (fly && map) mapGo(p.lat, p.lng, Math.max(map.getZoom(), 14.5)); openPoi(p);
}
function mapMe() {
  if (!map) return; if (MK.me) { MK.me.remove(); MK.me = null; } if (!S.me || S.me.src !== "gps") return;
  const el = document.createElement("div"); el.className = "medot"; MK.me = addMk(el, S.me.lng, S.me.lat);
}
function mapHotel() {
  if (!map) return; if (MK.hotel) { MK.hotel.remove(); MK.hotel = null; } const h = hotel(); if (h.none) return;
  const el = document.createElement("div"); el.className = "hpin"; el.textContent = "🏨"; el.onclick = ev => { ev.stopPropagation(); openPoi(byId[h.id]); };
  MK.hotel = addMk(el, h.lng, h.lat);
}
function mapFriends() {
  if (!map) return; MK.fr.forEach(m => m.remove()); MK.fr = [];
  friendsList().forEach(f => { const el = document.createElement("div"); el.className = "friend"; el.innerHTML = `<i>${esc(f.n[0])}</i>${esc(f.n)}`; el.onclick = ev => { ev.stopPropagation(); groupSheet(); }; MK.fr.push(addMk(el, f.lng, f.lat, "left")); });
}
const gname = p => (String(p.name).match(/\(([^)]+)\)/) && /[a-z]/i.test(p.name) && ["gor", "deniz", "menzere"].includes(p.cat) ? p.name.match(/\(([^)]+)\)/)[1] : short(p.name));
const gPlace = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gname(p) + " " + ({ sin: "Sintra", cas: "Cascais", far: "Faro", alg: "Algarve", bcn: "Barcelona" }[p.city] || "Lisboa"))}`;
const gDir = (p, mode) => `https://www.google.com/maps/dir/?api=1${meHere() ? `&origin=${S.me.lat},${S.me.lng}` : ""}&destination=${p.lat},${p.lng}&travelmode=${mode || "driving"}`;
const uberLink = p => `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${p.lat}&dropoff[longitude]=${p.lng}&dropoff[nickname]=${encodeURIComponent(short(p.name))}`;
function openSheet(html) { $("#sheetBody").innerHTML = html; $("#sheet").scrollTop = 0; $("#sheet").classList.add("on"); }
function closeSheet() { $("#sheet").classList.remove("on"); }
$("#sheetX").onclick = () => { closeSheet(); if (selPoi) { selPoi = null; drawPOI(); } };
function openPoi(p) {
  if (!p) return; useTrack("poi");
  const o = openState(p), d = meHere() ? dist(S.me, p) : null, c = CAT[p.cat] || { e: "🏨", az: "Otel" };
  openSheet(`<h3 style="font-size:21px;margin-right:36px">${esc(p.name)}</h3>
   <div><span class="pill">${c.e} ${c.az}</span>${o ? `<span class="pill ${o.open ? "open" : "closed"}">${o.txt}</span>` : ""}${p.free ? `<span class="pill open">Pulsuz</span>` : ""}</div>
   <p class="mute" style="margin:8px 0">${esc(p.d || p.note || "")}</p>${easeLine(p)}${p.pr ? `<div class="sm mt">Bilet: ${esc(p.pr)}</div>` : ""}${p.eu ? `<div class="sm mt">${"€".repeat(p.eu)} · ${p.rz ? "rezerv lazımdır" : "7 nəfər üçün rezerv məsləhətdir"}${p.halal ? " · halal" : ""}</div>` : ""}
   ${d != null ? `<div class="stat"><div><b>${fmtKm(d)}</b><span>məsafə</span></div><div><b>${d < 1500 ? walkMin(d) + " dəq" : "~" + carMin(d) + " dəq"}</b><span>${d < 1500 ? "piyada" : "maşınla"}</span></div></div>` : ""}
   ${TICKETS[p.id] ? `<div class="note">${esc(TICKETS[p.id][1])}</div>` : ""}${PHOTO[p.id] ? `<div class="note">Foto: ${esc(PHOTO[p.id][0])} <b>${esc(PHOTO[p.id][1])}</b></div>` : ""}
   <div class="pbtns mt"><button class="btn pri" id="pGo">Ora necə gedim?</button><button class="btn" id="pTaxi">Taksi</button>${STORIES[p.id] ? `<button class="btn" id="pTell">Hekayə</button>` : `<button class="btn" id="pTell">Haqqında</button>`}
   ${TICKETS[p.id] ? `<a class="btn" href="${TICKETS[p.id][0]}" target="_blank" rel="noopener">Bilet</a>` : ""}<a class="btn" href="${gPlace(p)}" target="_blank" rel="noopener">Şəkil və rəylər</a>${p.tel || p.phone ? `<a class="btn" href="tel:${esc(String(p.tel || p.phone).replace(/[^+\d]/g, ""))}">Zəng</a>` : ""}<button class="btn" id="pBook">Rezerv yaz</button><button class="btn" id="pMeet">Burada görüşək</button></div>`);
  $("#pBook").onclick = () => bookingForm(null, null, p); $("#pMeet").onclick = () => meetForm(p);
  $("#pGo").onclick = () => routeTo(p); $("#pTaxi").onclick = () => taxiFor(p); $("#pTell").onclick = () => tellAbout(p);
}
async function routeTo(p) {
  if (!p) return; if (!map) initMap(); useTrack("route");
  const from = meHere() ? S.me : hotel();
  const fromTxt = meHere() ? "Sənin yerindən" : hotel().none ? "Mərkəzdən (yerin məlum deyil)" : "Oteldən (yerin məlum deyil)";
  const d = dist(from, p), walk = d < 1500;
  openSheet(`<h3 style="font-size:21px;margin-right:36px">→ ${esc(short(p.name))}</h3><div class="mt"><span class="spin"></span> Marşrut…</div>`);
  let line = [from, p], meters = Math.round(d * 1.35), mins = walk ? walkMin(d) : carMin(d), real = false;
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
    const j = await (await fetch(`https://routing.openstreetmap.de/routed-${walk ? "foot" : "car"}/route/v1/driving/${from.lng},${from.lat};${p.lng},${p.lat}?overview=full&geometries=geojson`, { signal: ctl.signal })).json();
    if (j.routes && j.routes[0]) { line = j.routes[0].geometry.coordinates.map(c => ({ lat: c[1], lng: c[0] })); meters = Math.round(j.routes[0].distance); mins = walk ? Math.max(1, Math.round(meters / 75)) : Math.round(j.routes[0].duration / 60 * 1.35 + 3); real = true; }
  } catch (e) {}
  if (map && mapReady) { map.getSource("route").setData(fc([{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line.map(c => [c.lng, c.lat]) } }])); fitTo(line, 16); }
  openSheet(`<h3 style="font-size:21px;margin-right:36px">→ ${esc(short(p.name))}</h3><div class="sm mute">${fromTxt}</div>
   <div class="stat"><div><b>${mins} dəq</b><span>${walk ? "piyada" : "maşınla (tıxacsız)"}</span></div><div><b>${fmtKm(meters)}</b><span>${real ? "real yol" : "təxmini"}</span></div></div>
   <div class="ways">${walk ? `<a href="${gDir(p, "walking")}" target="_blank" rel="noopener">🚶<b>Piyada</b><span>Google</span></a>` : ""}<a href="${uberLink(p)}" target="_blank" rel="noopener">🚕<b>Uber</b><span>7 nəfər: XL</span></a><button id="rtCard">🪧<b>Sürücüyə</b><span>ünvanı göstər</span></button><a href="${gDir(p, "driving")}" target="_blank" rel="noopener">🗺<b>Google</b><span>naviqasiya</span></a></div>
   ${easeLine(p)}${walk ? `<div class="ways"><a href="${gDir(p, "transit")}" target="_blank" rel="noopener">🚋<b>Metro, tramvay</b><span>yoxuşdan qaçmaq üçün</span></a></div>` : `<div class="note"><a href="${gDir(p, "transit")}" target="_blank" rel="noopener">Metro və qatarla necə?</a></div>`}`);
  $("#rtCard").onclick = () => driverCard(p);
}
function taxiFor(p) {
  useTrack("taxi"); const h = hotel();
  $("#bigBox").innerHTML = `<h3>Taksi: ${esc(short(p.name))}</h3><div class="mute sm mt">7 nəfər üçün Uber və ya Bolt-da “XL” / “Van” seçin. Qiymət əvvəlcədən görünür.</div>${easeLine(p)}
   <div class="row mt"><a class="btn pri grow" href="${uberLink(p)}" target="_blank" rel="noopener">Uber aç</a><button class="btn grow" id="txCard">Sürücüyə göstər</button></div>
   <div class="row mt"><button class="btn grow" id="txCopy">Ünvanı kopyala (Bolt üçün)</button></div>
   ${p.id !== "hotel" && !h.none ? `<div class="row mt"><button class="btn grow" id="txHome">Otelə qayıt</button></div>` : ""}<button class="btn wide mt" id="txX">Bağla</button>`;
  openModal(); $("#txCard").onclick = () => driverCard(p); $("#txX").onclick = closeModal;
  $("#txCopy").onclick = async () => { try { await navigator.clipboard.writeText(p.addr || gname(p) + ", Portugal"); toast("Kopyalandı"); } catch (e) { toast("Kopyalanmadı"); } };
  if ($("#txHome")) $("#txHome").onclick = () => taxiFor(h);
}
function driverCard(p) {
  $("#bigBox").innerHTML = `<div class="sm dim">Por favor, leve-me a — Zəhmət olmasa, bura aparın:</div><div class="taxi">${esc(p.id === "hotel" ? p.name : gname(p))}</div>${p.addr ? `<div style="font-size:18px">${esc(p.addr)}</div>` : ""}<div class="sm dim mt">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div><button class="btn pri wide mt" id="dcX">Oldu</button>`;
  openModal(); $("#dcX").onclick = closeModal;
}
$("#hotBtn").onclick = () => { const h = hotel(); if (h.none) return toast("Otel hələ əlavə olunmayıb"); mapGo(h.lat, h.lng, 15); openPoi(byId[h.id]); };
$("#grpBtn").onclick = groupSheet; $("#grpBtn").classList.toggle("on", !!S.share);
$("#meBtn").onclick = () => { if (!LS.get("locOk", false) || S.gps === "denied") return S.gps === "denied" ? locFix() : askLocation(); if (S.me && map) { const c = cityOf(S.me); if (c && c !== S.mapCity) { S.mapCity = c; renderFilters(); drawPOI(); mapHotel(); } mapGo(S.me.lat, S.me.lng, 16); } else toast("Yer axtarılır…"); };

/* ---------- plan ---------- */
function renderPlan() {
  const days = PDAYS(), n = eNow();
  if (!planDay || !days.some(d => d.d === planDay)) planDay = tripDay().d;
  $("#dayTabs").innerHTML = days.map(d => `<button class="${d.d === planDay ? "on" : ""}" data-d="${d.d}">${dLabel(d.d)}${d.d === n.date ? ", bu gün" : ""}</button>`).join("");
  $$("#dayTabs [data-d]").forEach(b => b.onclick = () => { planDay = b.dataset.d; renderPlan(); useTrack("planday"); });
  const on = $("#dayTabs .on"); if (on && on.scrollIntoView) $("#dayTabs").scrollLeft = on.offsetLeft - 40;
  const day = dayOf(planDay), today = planDay === n.date, nn = today ? nowNext() : {}, w = wxDay(day.city, day.d);
  $("#planBody").innerHTML = `<div class="dayhead"><div class="sm mute">${esc(day.w)}, ${CITY[day.city].az}${w ? ` · ${WXC(w.c)[0]} ${w.hi}°/${w.lo}°${w.r >= 40 ? `, yağış ${w.r}%` : ""}` : ""}</div><h2>${esc(day.title)}</h2></div>
   ${day.tip ? `<div class="tip">${esc(day.tip)}</div>` : ""}
   <ul class="tl">${day.items.map((it, i) => { if (!forMe(it)) return ""; const st = itemState(day.d, i), p = byId[it.p], lv = leaveLine(it);
     return `<li data-i="${i}" class="${it.k ? "key" : ""} ${st} ${today && nn.now === i ? "now" : ""} ${today && !st && nn.now != null && i < nn.now ? "past" : ""}"><div class="t">${esc(it.tl || it.t)}</div><div><b>${esc(it.n)}${it.opt ? `<span class="opt">istəyə görə</span>` : ""}</b>${it.x ? `<div class="x2">${esc(it.x)}</div>` : ""}${lv ? `<div class="x2"><b style="font-size:14px">${esc(lv)}</b></div>` : ""}${p && p.ease > 1 && p.en ? easeLine(p) : ""}
       <div class="ops">${p ? `<button class="lnk" data-pmap="${p.id}">Xəritə</button>` : ""}${p && STORIES[p.id] ? `<button class="lnk" data-pst="${p.id}">Hekayə</button>` : ""}${p && TICKETS[p.id] ? `<a class="lnk" href="${TICKETS[p.id][0]}" target="_blank" rel="noopener">Bilet</a>` : ""}
       <button class="lnk g" data-st="${i}" data-v="${st === "done" ? "" : "done"}">${st === "done" ? "Geri al" : "Getdik"}</button><button class="lnk m" data-st="${i}" data-v="${st === "skip" ? "" : "skip"}">${st === "skip" ? "Qaytar" : "Keç"}</button></div></div></li>`; }).join("")}</ul>
   ${flightsOn(day.d)}${bookingsFor(day.d)}
   <button class="btn wide mt" id="plBook">Bilet və ya rezerv əlavə et</button>`;
  $$("[data-pmap]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.pmap, true), 300); });
  $$("[data-pst]").forEach(b => b.onclick = () => renderStory(byId[b.dataset.pst]));
  $$("#planBody [data-st]").forEach(b => b.onclick = () => markItem(day.d, +b.dataset.st, b.dataset.v));
  $("#plBook").onclick = () => bookingForm(null, day.d);
  if (today && renderPlan.lastDay !== day.d) { renderPlan.lastDay = day.d; setTimeout(() => { const li = $("#planBody .tl > li.now"); if (li) li.scrollIntoView({ block: "center" }); }, 60); }
  bindBk(); bindFl();
}

/* ---------- flights: only my own booking code and seat ---------- */
const AIR = { GYD: ["Bakı", "Asia/Baku"], LIS: ["Lissabon", "Europe/Lisbon"], BCN: ["Barselona", "Europe/Madrid"], AMS: ["Amsterdam", "Europe/Amsterdam"], IST: ["İstanbul", "Europe/Istanbul"], SAW: ["İstanbul (Sabiha)", "Europe/Istanbul"], MAD: ["Madrid", "Europe/Madrid"], CDG: ["Paris", "Europe/Paris"], FRA: ["Frankfurt", "Europe/Berlin"], BRU: ["Brüssel", "Europe/Brussels"], RTM: ["Rotterdam", "Europe/Amsterdam"], EIN: ["Eyndhoven", "Europe/Amsterdam"], OPO: ["Porto", "Europe/Lisbon"], LHR: ["London", "Europe/London"] };
const myFl = () => S.flights.filter(f => f.mine).sort((a, b) => Date.parse(a.dep) - Date.parse(b.dep));
const flT = (iso, tz) => eNow(Date.parse(iso), tz);
function flCard(f, big) {
  const d = flT(f.dep, f.dep_tz), a = flT(f.arr, f.arr_tz), c = eNow(Date.parse(f.dep) - 3 * 3600000, f.dep_tz);
  return `<div class="fl" data-fl="${f.id}" role="button"><div class="flh"><span>${dLabel(d.date)}</span><b>${esc(f.no)}</b></div>
   <div class="flr"><div><b>${d.time}</b><span>${esc(f.from_n)}</span></div><i></i><div style="text-align:right"><b>${a.time}</b><span>${esc(f.to_n)}${a.date !== d.date ? " +1" : ""}</span></div></div>
   <div class="flm">${f.pnr ? `<div><span>Bron kodu</span><b>${esc(f.pnr)}</b></div>` : ""}${f.seat ? `<div><span>Yer</span><b>${esc(f.seat)}</b></div>` : ""}<div><span>Hava limanında</span><b>${c.time}</b></div></div></div>`;
}
const bindFl = () => $$("[data-fl]").forEach(x => x.onclick = () => flightView(S.flights.find(f => f.id === x.dataset.fl)));
const flightsOn = date => { const l = myFl().filter(f => flT(f.dep, f.dep_tz).date === date || eDate(Date.parse(f.dep)) === date); return l.length ? `<div class="mt2"><b>Uçuşlarım</b>${l.map(f => flCard(f)).join("")}</div>` : ""; };
function renderFlyCard() {
  const box = $("#flyCard"); if (!box) return; const now = Date.now(), next = myFl().find(f => Date.parse(f.arr) > now);
  const need = !ME ? "" : !myFl().some(f => f.to_c === "LIS") && eNow().date <= "2026-12-27" ? "Gəliş" : !myFl().some(f => f.from_c === "LIS") && eNow().date <= tripEnd() ? "Qayıdış" : "";
  if (need) { box.innerHTML = `<div class="card mt chead"><div><b>${need} uçuşunu yaz</b><div class="sm mute">Saatı kifayətdir, xatırlatma vaxtında gələcək.</div></div><button class="btn s pri" id="fcAdd">Yaz</button></div>`; $("#fcAdd").onclick = () => flightForm(); return; }
  box.innerHTML = next && eNow().date > tripEnd() ? `<div class="mt">${flCard(next, true)}</div>` : ""; bindFl();
}
function flyScreen() {
  const mine = myFl(), other = S.flights.filter(f => !f.mine && Date.parse(f.dep) > Date.now());
  moreScreen("Uçuşlarım", `<p class="mute sm">Bron kodunu və yerini yalnız sən görürsən. Saatlar həmin şəhərin yerli vaxtıdır.</p>${mine.map(f => flCard(f)).join("") || `<div class="card mute">Hələ uçuşun yoxdur.</div>`}
   <button class="btn pri wide mt" id="flNew">Uçuş əlavə et</button>
   ${other.length ? `<div class="mt2"><b>Qrupun digər reysləri</b><div class="sm mute">Eyni reyslə uçursansa, “Mən də varam” seç.</div>${other.map(f => { const d = flT(f.dep, f.dep_tz); return `<div class="card mt chead"><div><b>${esc(f.no)} · ${dLabel(d.date)}, ${d.time}</b><div class="sm">${esc(f.from_n)} → ${esc(f.to_n)}</div><div class="sm mute">${f.pax.map(esc).join(", ")}</div></div><button class="btn s" data-fj="${f.id}">Mən də varam</button></div>`; }).join("")}</div>` : ""}`);
  bindFl(); $("#flNew").onclick = () => flightForm();
  $$("[data-fj]").forEach(b => b.onclick = async () => { const f = S.flights.find(x => x.id === b.dataset.fj), real = askReal(`${ME}, ${f.no} reysinə əlavə olunur.`); if (ADMIN && !real) return; try { await api("flight.join", { id: f.id, real }); await sync(); flyScreen(); toast("Əlavə olundu"); useTrack("fly"); flightView(S.flights.find(x => x.id === f.id)); } catch (e) { toast(aiErr(e)); } });
}
function flightView(f) {
  if (!f) return; const d = flT(f.dep, f.dep_tz), a = flT(f.arr, f.arr_tz), own = f.mine && f.pax.length === 1 && (f.by === ME || ADMIN);
  $("#bigBox").innerHTML = `<h3>${esc(f.no)}: ${esc(f.from_n)} → ${esc(f.to_n)}</h3><div class="mute mt">${dLabel(d.date)}, ${d.time} – ${a.time} (yerli vaxt)</div>${f.note ? `<div class="tip mt">${esc(f.note)}</div>` : ""}
   <div class="sm mute mt">Uçanlar: ${f.pax.map(esc).join(", ")}</div>
   ${f.mine ? `<div class="row"><label class="fld grow">Bron kodu (PNR)<input class="inp" id="fvP" maxlength="12" autocapitalize="characters" autocomplete="off" value="${esc(f.pnr)}"></label><label class="fld" style="width:34%">Yer<input class="inp" id="fvS" maxlength="6" autocapitalize="characters" autocomplete="off" value="${esc(f.seat)}" placeholder="12A"></label></div><button class="btn pri wide mt" id="fvOk">Yadda saxla</button>` : ""}
   <div class="row mt"><a class="btn grow s" href="https://www.google.com/search?q=${encodeURIComponent(f.no + " flight status")}" target="_blank" rel="noopener">Reysin vəziyyəti</a>${own ? `<button class="btn s" id="fvE">Reysi düzəlt</button>` : ""}${f.mine ? `<button class="btn s red" id="fvL">Mən uçmuram</button>` : ""}</div><button class="btn wide mt" id="fvX">Bağla</button>`;
  openModal(); $("#fvX").onclick = closeModal; if ($("#fvE")) $("#fvE").onclick = () => flightForm(f);
  const act = async (op, x, msg) => { let real = false; if (ADMIN && !f.sbx) { real = askReal(`${ME}: ${f.no}`); if (!real) return; } try { await api(op, Object.assign({ id: f.id, real }, x)); closeModal(); toast(msg); await sync(); renderSafe(); } catch (e) { toast(aiErr(e)); } };
  if ($("#fvOk")) $("#fvOk").onclick = () => act("flight.mine", { pnr: $("#fvP").value, seat: $("#fvS").value }, "Yadda saxlandı");
  if ($("#fvL")) $("#fvL").onclick = () => { if (confirm("Bu reys sənin siyahından silinsin?")) act("flight.leave", {}, "Silindi"); };
}
function flightForm(f) {
  if (!ME) return askWho();
  const d = f ? flT(f.dep, f.dep_tz) : { date: myFl().some(x => x.to_c === "LIS") ? "2027-01-02" : ME === "Maksud" ? "2026-12-27" : "2026-12-26", time: "" }, a = f ? flT(f.arr, f.arr_tz) : { date: "", time: "" };
  const from = f ? f.from_c : myFl().some(x => x.to_c === "LIS") ? "LIS" : "AMS", to = f ? f.to_c : myFl().some(x => x.to_c === "LIS") ? "AMS" : "LIS";
  const opts = c => Object.entries(AIR).map(([k, v]) => `<option value="${k}" ${k === c ? "selected" : ""}>${v[0]} (${k})</option>`).join("") + (AIR[c] ? "" : `<option value="${esc(c)}" selected>${esc(c)}</option>`);
  $("#bigBox").innerHTML = `<h3>${f ? "Reysi düzəlt" : "Uçuş əlavə et"}</h3>
   <div class="row"><label class="fld grow">Reys (istəyə görə)<input class="inp" id="ffN" maxlength="10" autocapitalize="characters" autocomplete="off" placeholder="KL1583" value="${f ? esc(f.no) : ""}"></label><label class="fld grow">Tarix<input class="inp" id="ffD" type="date" value="${d.date}"></label></div>
   <div class="row"><label class="fld grow">Haradan<select class="inp" id="ffF">${opts(from)}</select></label><label class="fld grow">Hara<select class="inp" id="ffT">${opts(to)}</select></label></div>
   <div class="row"><label class="fld grow">Uçuş saatı<input class="inp" id="ffA" type="time" value="${d.time}"></label><label class="fld grow">Eniş saatı<input class="inp" id="ffB" type="time" value="${a.time}"></label></div>
   <div class="sm dim" style="margin-top:6px">Biletdəki kimi, hər şəhərin yerli vaxtı ilə.</div>
   <div class="row"><label class="fld grow">Bron kodu (istəyə görə)<input class="inp" id="ffP" maxlength="12" autocapitalize="characters" autocomplete="off" value="${f ? esc(f.pnr) : ""}"></label><label class="fld grow">Yer (istəyə görə)<input class="inp" id="ffS" maxlength="6" autocapitalize="characters" autocomplete="off" value="${f ? esc(f.seat) : ""}"></label></div>
   <div class="row mt"><button class="btn pri grow" id="ffOk">Yadda saxla</button><button class="btn" id="ffX">Ləğv</button></div>`;
  openModal(); $("#ffX").onclick = closeModal;
  $("#ffOk").onclick = async () => {
    const F = $("#ffF").value, T = $("#ffT").value, no = $("#ffN").value.trim() || "Uçuş", dt = $("#ffD").value, t1 = $("#ffA").value, t2 = $("#ffB").value;
    if (!dt || !t1 || !t2) return toast("Tarixi və saatları yaz"); if (F === T) return toast("Haradan və hara eynidir");
    const z1 = AIR[F] ? AIR[F][1] : f.dep_tz, z2 = AIR[T] ? AIR[T][1] : f.arr_tz, dep = atISO(dt, t1, z1); let arr = atISO(dt, t2, z2);
    if (Date.parse(arr) <= Date.parse(dep)) arr = atISO(new Date(Date.parse(dt) + 86400000).toISOString().slice(0, 10), t2, z2);
    const row = { no, from_c: F, to_c: T, from_n: AIR[F] ? AIR[F][0] : f.from_n, to_n: AIR[T] ? AIR[T][0] : f.to_n, dep, arr, dep_tz: z1, arr_tz: z2, pnr: $("#ffP").value, seat: $("#ffS").value };
    const real = ADMIN && (f ? !f.sbx : askReal(`${ME}: ${no}`)); $("#ffOk").disabled = true;
    try { await api(f ? "flight.upd" : "flight.add", { id: f && f.id, row, real }); closeModal(); toast("Yadda saxlandı"); useTrack("fly"); await sync(); renderSafe(); } catch (e) { toast(aiErr(e)); if ($("#ffOk")) $("#ffOk").disabled = false; }
  };
}

/* ---------- bookings / tickets + reminders ---------- */
const bkWho = b => b.who.length === 7 ? "hamı" : b.who.length === 1 ? "yalnız mən" : "ailəm";
const bkRow = (b, day) => `<li data-bk="${b.id}" style="cursor:pointer"><div style="min-width:52px"><b class="blue">${hhmm(b.at)}</b>${day ? `<span class="s2">${dLabel(eDate(Date.parse(b.at)))}</span>` : ""}</div><div class="grow"><b>${esc(b.title)}</b><span class="s2">${[esc(b.place || ""), bkWho(b)].filter(Boolean).join(" · ")}</span></div></li>`;
const bindBk = () => $$("[data-bk]").forEach(x => x.onclick = () => bookingView(BOOK.find(b => b.id === x.dataset.bk)));
function bookingsFor(date) { const l = BOOK.filter(b => eDate(Date.parse(b.at)) === date); return l.length ? `<div class="card mt"><b>Biletlər və rezervlər</b><ul class="list">${l.map(b => bkRow(b)).join("")}</ul></div>` : ""; }
function bookScreen() {
  const l = BOOK.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  moreScreen("Biletlər və rezervlər", `<p class="mute sm">Restoran, muzey, sürücü — vaxtında xatırladılır. Uçuşlar ayrıca “Uçuşlarım”dadır.</p><button class="btn pri wide" id="bkNew">Əlavə et</button>${l.length ? `<div class="card mt"><ul class="list">${l.map(b => bkRow(b, 1)).join("")}</ul></div>` : `<div class="card mt mute">Hələ yoxdur.</div>`}`);
  $("#bkNew").onclick = () => bookingForm(null); bindBk();
}
function bookingView(b) {
  if (!b) return; const own = b.by === ME && (!ADMIN || b.sbx);
  $("#bigBox").innerHTML = `<h3>${esc(b.title)}</h3><div class="mute mt">${dLabel(eDate(Date.parse(b.at)))}, ${hhmm(b.at)}${b.place ? " · " + esc(b.place) : ""}</div>${b.note ? `<div class="memo">${esc(b.note)}</div>` : ""}<div id="bvI"></div>
   <div class="sm dim mt">${esc(b.by)} əlavə edib · ${bkWho(b)} · ${b.lead_min >= 60 ? b.lead_min / 60 + " saat" : b.lead_min + " dəq"} əvvəl xatırladılır</div>
   <div class="row mt">${b.poi && byId[b.poi] ? `<button class="btn grow" id="bvM">Xəritə</button>` : ""}${own ? `<button class="btn grow" id="bvE">Düzəlt</button>` : ""}<button class="btn pri grow" id="bvX">Bağla</button></div>`;
  openModal(); $("#bvX").onclick = closeModal; if ($("#bvE")) $("#bvE").onclick = () => bookingForm(b);
  if ($("#bvM")) $("#bvM").onclick = () => { closeModal(); goView("map"); setTimeout(() => selectPoi(b.poi, true), 300); };
  phCache("b" + b.id + Date.parse(b.at), async () => (await api("booking.img", { id: b.id })).img || "").then(i => { if (i && $("#bvI")) $("#bvI").innerHTML = `<img src="${i}" alt="Bilet" style="width:100%;border-radius:14px;margin-top:10px">`; }).catch(() => {});
}
function bookingForm(b, date, p) {
  if (!ME) return askWho();
  const d0 = b ? eDate(Date.parse(b.at)) : date || tripDay().d, t0 = b ? hhmm(b.at) : "20:00"; let to = b ? (b.who.length === 7 ? "all" : b.who.length === 1 ? "me" : "fam") : "all", img;
  $("#bigBox").innerHTML = `<h3>${b ? "Düzəlt" : "Bilet və ya rezerv"}</h3><label class="fld">Nə?<input class="inp" id="bfT" maxlength="100" value="${b ? esc(b.title) : p ? esc(short(p.name)) : ""}" placeholder="Fado axşamı, Pena bileti"></label>
   <div class="row"><label class="fld grow">Gün<select class="inp" id="bfD">${PDAYS().map(d => `<option value="${d.d}" ${d.d === d0 ? "selected" : ""}>${dLabel(d.d)}</option>`).join("")}</select></label><label class="fld grow">Saat (Lissabon)<input class="inp" id="bfH" type="time" value="${t0}"></label></div>
   <label class="fld">Harada?<input class="inp" id="bfP" maxlength="120" value="${b ? esc(b.place || "") : p ? esc(short(p.name)) : ""}"></label><label class="fld">Qeyd<textarea class="inp" id="bfN" rows="2" placeholder="Rezerv adı, neçə nəfər">${b ? esc(b.note || "") : ""}</textarea></label>
   <label class="fld">Nə vaxt xatırladım?<select class="inp" id="bfL">${[[30, "30 dəqiqə əvvəl"], [60, "1 saat əvvəl"], [90, "1,5 saat əvvəl"], [120, "2 saat əvvəl"], [180, "3 saat əvvəl"]].map(([v, t]) => `<option value="${v}" ${(b ? b.lead_min : 90) == v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
   <div class="sm mute mt">Kim görsün?</div><div class="seg" id="bfS">${[["all", "Hamı"], ["fam", "Ailəm"], ["me", "Mən"]].map(([k, t]) => `<button data-s="${k}" class="${to === k ? "on" : ""}">${t}</button>`).join("")}</div>
   <label class="btn wide mt file">Bilet şəkli və ya QR əlavə et<input type="file" accept="image/*" id="bfI"></label>
   <div class="row mt"><button class="btn pri grow" id="bfOk">Yadda saxla</button>${b ? `<button class="btn red" id="bfDel">Sil</button>` : ""}<button class="btn" id="bfX">Ləğv</button></div>`;
  openModal(); $("#bfX").onclick = closeModal;
  $$("#bfS button").forEach(x => x.onclick = () => { to = x.dataset.s; $$("#bfS button").forEach(y => y.classList.toggle("on", y === x)); });
  $("#bfI").onchange = async e => { const f = e.target.files[0]; if (f) { try { img = await shrink(f, 1300, 0.8); if (img.length > 590000) img = await shrink(f, 1000, 0.7); toast("Şəkil əlavə olundu"); } catch (er) { toast("Şəkil açılmadı"); } } };
  $("#bfOk").onclick = async () => {
    const row = { title: $("#bfT").value.trim(), at: atISO($("#bfD").value, $("#bfH").value || "20:00"), place: $("#bfP").value.trim(), note: $("#bfN").value.trim(), lead_min: +$("#bfL").value, to, poi: p ? p.id : b ? b.poi : null };
    if (!row.title) return toast("Adını yaz"); if (img) row.img = img;
    const real = ADMIN && !b && askReal(row.title); $("#bfOk").disabled = true;
    try { const j = await api(b ? "booking.upd" : "booking.add", { id: b && b.id, row, real }); BOOK = BOOK.filter(x => x.id !== j.booking.id).concat(j.booking); LS.set("book", BOOK); closeModal(); toast("Yadda saxlandı"); useTrack("booking"); renderSafe(); } catch (e) { toast(aiErr(e)); if ($("#bfOk")) $("#bfOk").disabled = false; }
  };
  if ($("#bfDel")) $("#bfDel").onclick = async () => { if (!confirm("Silinsin?")) return; try { await api("booking.del", { id: b.id }); BOOK = BOOK.filter(x => x.id !== b.id); LS.set("book", BOOK); closeModal(); renderSafe(); } catch (e) { toast(aiErr(e)); } };
}

/* ---------- 🔔 push ---------- */
const urlB64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, "+").replace(/_/g, "/"), r = atob(b); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
async function enablePush() {
  if (isIOS() && !isStandalone()) return alertBox("Əvvəl ana ekrana əlavə et", "iPhone bildirişləri yalnız ana ekrandan açılan tətbiqə göndərir: <b>Paylaş ⬆︎ → “Ana ekrana əlavə et”</b>, sonra ikondan aç və bu düyməni yenə bas.");
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return toast("Bu telefonda bildiriş dəstəklənmir");
  try {
    const perm = await Notification.requestPermission(); if (perm !== "granted") return alertBox("Bildirişlər bağlıdır", "Ayarlar → Bildirişlər → Lissabon → “İcazə ver”.");
    const reg = await navigator.serviceWorker.ready; let vapid = LS.get("vapid", null);
    if (!vapid) { const j = await api("ping"); vapid = j.vapid; LS.set("vapid", vapid); }
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(vapid) });
    await api("push.sub", { sub: sub.toJSON() }); LS.set("pushOk", true); renderSetup();
    const t = await api("push.test"); toast(t.sent ? "✓ Bildirişlər açıqdır" : "Abunə oldu, test bildirişi gəlmədi — Kənana de", 4000); useTrack("push");
  } catch (e) { toast("Bildiriş açılmadı: " + (e.message || e.code || "")); }
}
// every open: re-check the real subscription and re-register it on the server (iOS sometimes drops it)
async function pushCheck() {
  try { if (!("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") { if (LS.get("pushOk", false) && Notification.permission !== "granted") { LS.set("pushOk", false); renderSetup(); } return; }
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await api("push.sub", { sub: sub.toJSON() }); LS.set("pushOk", true); } else if (LS.get("vapid", null)) { const s2 = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(LS.get("vapid")) }); await api("push.sub", { sub: s2.toJSON() }); LS.set("pushOk", true); }
    renderSetup();
  } catch (e) {}
}
function pushStatus() {
  const on = LS.get("pushOk", false) && "Notification" in window && Notification.permission === "granted";
  if (!on) return enablePush();
  alertBox("Bildirişlər açıqdır", `Səhər günün planı, uçuşdan 3 saat əvvəl xatırlatma və yazdığın rezervlər. Gündə ən çox iki planlı bildiriş.<button class="btn wide mt" id="psTest">Test bildirişi göndər</button>`);
  $("#psTest").onclick = async () => { try { const t = await api("push.test"); toast(t.sent ? "✓ Göndərildi — bir neçə saniyəyə gəlməlidir" : "Göndərilmədi — “Bildirişləri yenidən aç”", 4000); if (!t.sent) { LS.set("pushOk", false); enablePush(); } } catch (e) { toast(aiErr(e)); } };
}
function renderBell() { const n = (S.inbox || []).filter(x => x.t > LS.get("bellSeen", 0)).length; $("#bellBtn").innerHTML = "🔔" + (n ? `<i class="bdg">${n}</i>` : ""); }
$("#bellBtn").onclick = () => {
  LS.set("bellSeen", Date.now()); renderBell();
  $("#bigBox").innerHTML = `<h3 style="font-size:21px">Bildirişlər</h3>${LS.get("pushOk", false) ? "" : `<button class="btn pri wide mt" id="ibPush">Bildirişləri aç</button>`}<ul class="list mt" style="text-align:left">${(S.inbox || []).length ? S.inbox.map(x => `<li><div class="grow"><b>${esc(x.title)}</b><span class="s2" style="white-space:pre-wrap">${esc(x.body)}</span><span class="s2 dim">${dLabel(eDate(x.t))}, ${eNow(x.t).time}</span></div></li>`).join("") : `<li class="mute sm">Hələ bildiriş yoxdur.</li>`}</ul><button class="btn wide mt" id="ibX">Bağla</button>`;
  $("#bigModal").classList.add("on"); $("#ibX").onclick = closeModal; if ($("#ibPush")) $("#ibPush").onclick = () => { closeModal(); enablePush(); };
};

/* ---------- more ---------- */
let moreTab = null;
function renderMore() {
  moreTab = null;
  const items = [["fly", "✈️", "Uçuşlarım"], ["book", "🎟", "Biletlər"], ["food", "🍽", "Yemək"], ["tr", "💬", "Portuqalca"], ["taxi", "🚕", "Taksi"], ["hotel", "🏨", "Otel"], ["alb", "🖼", "Albom"], ["mem", "📔", "Xatirələr"], ["info", "ℹ️", "Vacib məlumat"], ["pack", "🧳", "Hazırlıq"], ["sos", "🆘", "Kömək"], ["push", "🔔", "Bildirişlər"], ["help", "❔", "Necə işləyir"]];
  if (ADMIN) items.push(["admin", "⚙️", "Admin"]);
  $("#moreBody").innerHTML = `<div class="hello"><h2>Daha çox</h2></div><div class="grid3">${items.map(([k, e, t]) => `<button class="mi" data-m="${k}"><span>${e}</span>${t}</button>`).join("")}</div><div class="note" style="text-align:center;margin-top:20px">Lissabon Bələdçi, v${VERSION}${ME ? " · " + esc(ME) : ""}</div>`;
  $$("#moreBody [data-m]").forEach(b => b.onclick = () => openMore(b.dataset.m));
}
function moreScreen(title, html) { const keep = moreScreen.t === title ? $("#v-more").scrollTop : 0; moreScreen.t = title; $("#moreBody").innerHTML = `<button class="back" id="mBack">← Geri</button><div class="hello"><h2>${title}</h2></div>${html}`; $("#mBack").onclick = () => { moreScreen.t = null; renderMore(); $("#v-more").scrollTop = 0; }; $("#v-more").scrollTop = keep; }
function openMore(k) {
  useTrack("more:" + k);
  if (k === "tr") return goView("tr");
  if (k === "taxi") { const nn = nowNext(), it = nn.next != null ? nn.day.items[nn.next] : null; return taxiFor((it && byId[it.p]) || hotel()); }
  if (k === "push") return pushStatus();
  if (curView() !== "more") { moreTab = k; goView("more"); }
  moreTab = k;
  if (k === "fly") return flyScreen();
  if (k === "book") return bookScreen();
  if (k === "food") return foodScreen();
  if (k === "alb") return albumScreen();
  if (k === "mem") return memScreen();
  if (k === "hotel") return hotelScreen();
  if (k === "info") return moreScreen("Vacib məlumat", INFO_HTML);
  if (k === "pack") return packScreen();
  if (k === "sos") return sosScreen();
  if (k === "help") return moreScreen("Necə işləyir", `<div class="help">${HELP.map(([t, h]) => `<div class="card mt"><b style="font-size:17px">${t}</b><div>${h}</div></div>`).join("")}</div>`);
  if (k === "admin") return adminScreen();
}

/* ---------- food ---------- */
const noPork = () => LS.get("noPork." + (ME || "x"), false);
const FF = { all: "Hamısı", fish: "Balıq", halal: "Halal", sweet: "Şirniyyat" };
const hasPork = p => p.cat === "yemek" && !p.np && !p.halal ? 1 : 0;
let foodTab = "dish", foodCity = null, foodF = "all";
function foodScreen() {
  const c = foodCity || curCity(), r = meHere() ? S.me : c === hotel().city ? hotel() : CITY[c], np = noPork(), sw = p => p.cat !== "yemek";
  const ok = p => (foodF === "fish" ? p.np && !p.halal && !sw(p) : foodF === "halal" ? p.halal : foodF === "sweet" ? sw(p) : true);
  const places = POI.filter(p => ["yemek", "sirin", "seher"].includes(p.cat) && p.city === c && ok(p)).map(p => ({ p, d: dist(r, p), o: openState(p) })).sort((a, b) => (np ? hasPork(a.p) - hasPork(b.p) : 0) || a.d - b.d);
  const near = i => byId[i] && (!np || byId[i].np || byId[i].halal || sw(byId[i]));
  moreScreen("Yemək", `<div class="seg" id="fdT"><button data-t="dish" class="${foodTab === "dish" ? "on" : ""}">Nə yeyək</button><button data-t="place" class="${foodTab === "place" ? "on" : ""}">Harada</button></div>
   <button class="card mt nopork ${np ? "on" : ""}" id="fdNp" role="switch" aria-checked="${np}"><span class="grow"><b>Donuz yemirəm</b><span class="s2">${np ? "Donuzlu yeməklər gizlədilib, balıq və halal yerlər öndədir" : "Yandır: siyahı və menyu tərcüməsi uyğunlaşsın"}</span></span><i></i></button>
   ${np ? `<div class="tip mt">Sousda, şorbada və bəzi şirniyyatda donuz yağı ola bilər. Sifariş verəndə göstər: <button class="lnk" id="fdSay">“Sem carne de porco”</button></div>` : ""}
   ${foodTab === "dish" ? `<label class="btn wide mt file">Menyunun şəklini çək, tərcümə edim<input type="file" accept="image/*" id="fdMenu"></label>${FOOD.filter(f => !np || !f.pork).map(f => `<div class="card mt dish"><div class="e">${f.e}</div><div class="grow"><div class="chead"><b>${esc(f.n)}</b><span class="sm mute" style="white-space:nowrap">${f.p}</span></div>${f.pork ? `<span class="pill closed">donuz əti</span>` : ""}${f.alc ? `<span class="pill closed">spirtli</span>` : ""}<div class="mute">${esc(f.d)}</div>${f.w.filter(near).map(i => `<button class="lnk" data-fp="${i}">${esc(short(byId[i].name))}</button>`).join("")}</div></div>`).join("")}`
    : `<div class="hscroll mt">${Object.entries(CITY).map(([k, x]) => `<button class="chip ${k === c ? "on" : ""}" data-fc="${k}">${x.az}</button>`).join("")}</div><div class="hscroll mt">${Object.entries(FF).map(([k, x]) => `<button class="chip ${k === foodF ? "on" : ""}" data-ff="${k}">${x}</button>`).join("")}</div>
     <div class="sm mute mt">Yalnız Google reytinqi 4,5 və yuxarı olanlar, yaxından uzağa.</div>${places.length ? `<div class="card mt"><ul class="list">${places.map(({ p, d, o }) => `<li data-fp="${p.id}" style="cursor:pointer"><div class="grow"><b>${esc(p.name)}</b><span class="s2">${esc(p.d)}</span><span class="pill">${CAT[p.cat].az}</span>${p.eu ? `<span class="pill">${"€".repeat(p.eu)}</span>` : ""}${p.halal ? `<span class="pill open">halal</span>` : p.np ? `<span class="pill">balıq</span>` : np && hasPork(p) ? `<span class="pill closed">menyuda donuz ola bilər</span>` : ""}${p.rz ? `<span class="pill">rezerv</span>` : ""}${o ? `<span class="pill ${o.hol ? "" : o.open ? "open" : "closed"}">${o.txt}</span>` : ""}</div><span class="sm dim" style="white-space:nowrap">${fmtKm(d)}</span></li>`).join("")}</ul></div>` : `<div class="card mt mute">Bu seçimlə burada yer yoxdur. Başqa filtr və ya şəhər seç.</div>`}`}`);
  $("#fdNp").onclick = () => { LS.set("noPork." + (ME || "x"), !np); foodScreen(); };
  if ($("#fdSay")) $("#fdSay").onclick = () => showBig("Sem carne de porco, por favor", "Donuz əti olmadan, zəhmət olmasa", "sey karn dı porku, pur favor");
  $$("#fdT button").forEach(b => b.onclick = () => { foodTab = b.dataset.t; moreScreen.t = null; foodScreen(); });
  $$("[data-fc]").forEach(b => b.onclick = () => { foodCity = b.dataset.fc; foodScreen(); });
  $$("[data-ff]").forEach(b => b.onclick = () => { foodF = b.dataset.ff; foodScreen(); });
  $$("[data-fp]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.fp, true), 300); });
  if ($("#fdMenu")) $("#fdMenu").onchange = $("#menuIn").onchange;
}

/* ---------- hotel ---------- */
const STOPS = [["lis", "2026-12-26", "2026-12-29"], ["far", "2026-12-29", "2027-01-01"], ["lis", "2027-01-01", "2027-01-02"], ["bcn", "2027-01-02", "2027-01-03", FIVE]];
function hotelScreen() {
  const l = HOTELS().filter(h => !h.who || !ME || h.who.includes(ME)), rng = h => h.from && h.to ? `${dLabel(h.from)} – ${dLabel(h.to)}` : "";
  const cards = l.map((h, i) => [h.from || "", `<div class="card mt"><div class="sm blue"><b>${CITY[h.city].az}${rng(h) ? ", " + rng(h) : ""}</b></div><b style="font-size:19px">${esc(h.name)}</b><div class="mute">${esc(h.addr)}</div>${h.ci || h.co ? `<div class="sm mt">Giriş ${esc(h.ci || "—")}, çıxış ${esc(h.co || "—")}</div>` : ""}${h.note ? `<div class="sm mt">${esc(h.note)}</div>` : ""}<div class="row mt">${h.phone ? `<a class="btn grow s" href="tel:${esc(h.phone.replace(/[^+\d]/g, ""))}">Zəng</a>` : ""}<button class="btn grow s" data-hd="${i}">Sürücüyə göstər</button><a class="btn grow s" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.name + " " + h.addr)}" target="_blank" rel="noopener">Xəritə</a><button class="btn grow s" data-ht="${i}">Taksi</button></div></div>`])
    .concat(STOPS.filter(s => (!s[3] || !ME || s[3].includes(ME)) && !l.some(h => h.from === s[1])).map(s => [s[1], `<div class="card mt"><div class="sm blue"><b>${CITY[s[0]].az}, ${dLabel(s[1])} – ${dLabel(s[2])}</b></div><b>Hələ seçilməyib</b><div class="mute">Seçilən kimi burada özü görünəcək.</div></div>`]));
  moreScreen("Otel", cards.sort((p, q) => p[0] < q[0] ? -1 : 1).map(c => c[1]).join(""));
  $$("[data-hd]").forEach(b => b.onclick = () => driverCard(l[b.dataset.hd])); $$("[data-ht]").forEach(b => b.onclick = () => taxiFor(l[b.dataset.ht]));
}
function sosScreen() {
  const h = hotel();
  moreScreen("Kömək", `<div class="card"><a class="btn wide red2" href="tel:112">112 — təcili yardım, polis, yanğın</a><div class="sm mute mt">Pulsuzdur, ingiliscə danışırlar.</div></div>
   <div class="card mt"><b>Yerimi göndər</b><div class="sm mute">WhatsApp, Telegram və ya SMS ilə</div><button class="btn pri wide mt" id="sosShare">Yerimi paylaş</button></div>
   ${h.none ? "" : `<div class="card mt"><b>Otelə qayıt</b><div class="sm mute">${esc(h.name)}</div><div class="row mt"><button class="btn grow" id="sosTaxi">Taksi</button><button class="btn grow" id="sosCard">Sürücüyə göstər</button></div></div>`}
   <div class="card mt"><b>Xəstəxana, 24 saat</b><div class="sm mute">CUF Tejo — Av. José Manuel de Mello 171</div><a class="btn wide mt" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=Hospital+CUF+Tejo+Lisboa">Yol göstər</a></div>
   <div class="card mt"><b>Portuqalca</b>${PHR.filter(p => p[4] === "Təcili").map(p => `<div class="phr"><div class="grow"><b>${esc(p[0])}</b><div class="ar" style="font-size:19px">${esc(p[1])}</div></div><button class="btn s" data-sp2="${esc(p[1])}">Səsləndir</button></div>`).join("")}</div>`);
  $("#sosShare").onclick = async () => {
    if (!S.me) { if (!LS.get("locOk", false)) askLocation(); return toast("Yer tapılır… bir az sonra yenidən bas"); }
    const txt = `Mən buradayam: https://maps.google.com/?q=${S.me.lat.toFixed(5)},${S.me.lng.toFixed(5)}`; useTrack("sos");
    if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else { try { await navigator.clipboard.writeText(txt); toast("Kopyalandı"); } catch (e) {} }
  };
  if ($("#sosTaxi")) { $("#sosTaxi").onclick = () => taxiFor(h); $("#sosCard").onclick = () => driverCard(h); }
  $$("[data-sp2]").forEach(b => b.onclick = () => speak(b.dataset.sp2, "pt-PT"));
}

/* ---------- album: light list; each picture is downloaded once and kept on the phone ---------- */
async function phCache(key, load) {
  let c = null; const url = "https://photo.local/" + encodeURIComponent(key);
  try { c = await caches.open("ls-photos"); const hit = await c.match(url); if (hit) return await hit.text(); } catch (e) {}
  const v = await load(); if (v && c) c.put(url, new Response(v)).catch(() => {}); return v;
}
async function upPhoto(file, x) {
  let small = await shrink(file, 380, 0.68); if (small.length > 44000) small = await shrink(file, 280, 0.6);
  let full = await shrink(file, 1280, 0.76); if (full.length > 228000) full = await shrink(file, 1000, 0.68); if (full.length > 228000) full = await shrink(file, 800, 0.6);
  await api("photo.add", Object.assign({ small, full, ts: file.lastModified || Date.now() }, x));
}
async function keepPhoto(file, name, poi) { if (!ME) return; try { await upPhoto(file, { name, poi }); } catch (e) {} }
async function albumScreen() {
  moreScreen("Albom", `<p class="mute sm">Hamının şəkilləri burada toplanır.</p><div class="row"><label class="btn pri grow file">Şəkil əlavə et<input type="file" accept="image/*" multiple id="alIn"></label><label class="btn"><input type="checkbox" id="alPriv"> Yalnız mən</label></div><div id="alGrid" class="grid2 mt">${loading("Yüklənir…")}</div>`);
  $("#alIn").onchange = async e => {
    const files = Array.from(e.target.files || []), priv = $("#alPriv").checked; e.target.value = ""; if (!files.length) return; let ok = 0, full = false;
    for (const f of files) { toast(`${ok + 1} / ${files.length} yüklənir…`, 20000); try { await upPhoto(f, { priv }); ok++; } catch (er) { if (er.code === "full") { full = true; break; } } }
    useTrack("photo"); toast(full ? "Albom doludur" : ok === files.length ? "Alboma əlavə olundu" : `${ok} şəkil əlavə olundu, ${files.length - ok} alınmadı`, 3500); loadAlbum();
  };
  loadAlbum();
}
async function smalls(ids) {
  const out = {}, miss = [];
  for (const id of ids) { try { out[id] = await phCache("s" + id, () => { throw 0; }); } catch (e) { miss.push(id); } }
  for (let i = 0; i < miss.length; i += 20) { const j = await api("photo.small", { ids: miss.slice(i, i + 20) }); for (const p of j.photos) { out[p.id] = p.small; phCache("s" + p.id, async () => p.small); } }
  return out;
}
async function loadAlbum() {
  try { const j = await api("photos"); S.photos = j.photos || []; LS.set("photos", S.photos); } catch (e) {}
  const g = $("#alGrid"); if (!g) return;
  g.innerHTML = S.photos.length ? S.photos.map(p => `<div class="stamp" data-ph="${p.id}"><div class="im"></div><div class="cp"><b>${esc(p.who)}</b>${p.priv ? ", yalnız mən" : ""} · ${dLabel(eDate(p.ts))}${p.name ? `<div class="dim">${esc(short(p.name))}</div>` : ""}</div></div>`).join("") : `<div class="mute sm">Hələ şəkil yoxdur.</div>`;
  $$("[data-ph]").forEach(el => el.onclick = () => photoView(S.photos.find(x => x.id === el.dataset.ph)));
  const fill = async els => { const ids = els.map(e => e.dataset.ph); try { const m = await smalls(ids); els.forEach(e => { if (m[e.dataset.ph]) e.querySelector(".im").innerHTML = `<img src="${m[e.dataset.ph]}" alt="">`; }); } catch (e) {} };
  const io = new IntersectionObserver(es => { const v = es.filter(x => x.isIntersecting).map(x => x.target); v.forEach(x => io.unobserve(x)); if (v.length) fill(v); }, { root: $("#v-more"), rootMargin: "400px" });
  $$("[data-ph]").forEach(e => io.observe(e));
}
const fullPhoto = id => phCache("f" + id, async () => { const j = await api("photo.full", { id }); return j.photos[0] ? j.photos[0].full_img : ""; });
function photoView(p) {
  if (!p) return;
  $("#bigBox").innerHTML = `<div id="phI">${loading("Yüklənir…")}</div><div class="mute mt">${esc(p.who)}, ${dLabel(eDate(p.ts))}</div><div class="row mt">${p.who === ME && (!ADMIN || p.sbx) ? `<button class="btn grow red" id="phDel">Sil</button>` : ""}<button class="btn pri grow" id="phX">Bağla</button></div>`;
  openModal(); $("#phX").onclick = closeModal;
  fullPhoto(p.id).then(i => { if ($("#phI")) $("#phI").innerHTML = i ? `<img src="${i}" alt="" style="width:100%;border-radius:14px">` : "Şəkil tapılmadı"; }).catch(e => { if ($("#phI")) $("#phI").textContent = aiErr(e); });
  if ($("#phDel")) $("#phDel").onclick = async () => { if (!confirm("Şəkil silinsin?")) return; try { await api("photo.del", { id: p.id }); closeModal(); loadAlbum(); } catch (e) { toast(aiErr(e)); } };
}

/* ---------- 📔 memories (private per person) ---------- */
async function memScreen() {
  const days = PDAYS(), today = tripDay().d;
  moreScreen("📔 Xatirələrim", `<p class="mute sm">🔒 Yalnız sən görürsən. Hər günün 1–2 cümləsi kifayətdir — sonda hamısı bir kitabça olur.</p>
   <div class="card"><select class="inp" id="mmD">${days.map(d => `<option value="${d.d}" ${d.d === today ? "selected" : ""}>${dLabel(d.d)} — ${esc(d.title)}</option>`).join("")}</select>
   <textarea class="inp mt" id="mmT" rows="4" placeholder="Bu gün nə yadda qaldı?"></textarea><button class="btn pri wide mt" id="mmSave">Yadda saxla</button></div>
   <div id="mmList" class="mt">${loading("Yüklənir…")}</div>
   <button class="btn wide mt noprint" id="mmPdf">📄 Kitabça (PDF / çap)</button>`);
  $("#mmSave").onclick = async () => { const txt = $("#mmT").value.trim(); if (!txt) return; try { const j = await api("note.add", { day: $("#mmD").value, txt }); S.notes.push(j.note); LS.set("notes", S.notes); $("#mmT").value = ""; toast("✓ Yadda saxlandı"); useTrack("mem"); drawMem(); } catch (e) { toast(aiErr(e)); } };
  $("#mmPdf").onclick = memBook;
  try { const j = await api("notes"); S.notes = j.notes || []; LS.set("notes", S.notes); } catch (e) {}
  drawMem();
}
function drawMem() {
  const box = $("#mmList"); if (!box) return;
  const by = {}; S.notes.forEach(n => (by[n.day] = by[n.day] || []).push(n));
  box.innerHTML = Object.keys(by).sort().map(d => `<b>${dLabel(d)} — ${esc((dayOf(d) || {}).title || "")}</b>${by[d].map(n => `<div class="memo">${esc(n.txt)}<div class="row" style="justify-content:flex-end"><button class="lnk" data-nd="${n.id}" style="color:var(--red)">sil</button></div></div>`).join("")}`).join("<div class='mt'></div>") || `<div class="mute sm">Hələ xatirə yoxdur.</div>`;
  $$("[data-nd]").forEach(b => b.onclick = async () => { if (!confirm("Silinsin?")) return; try { await api("note.del", { id: b.dataset.nd }); S.notes = S.notes.filter(x => x.id !== b.dataset.nd); LS.set("notes", S.notes); drawMem(); } catch (e) { toast(aiErr(e)); } });
}
async function memBook() {
  try { const j = await api("photos"); S.photos = j.photos || []; } catch (e) {}
  const days = PDAYS(), pick = d => S.photos.filter(p => eDate(p.ts) === d && (p.who === ME || !p.priv)).slice(0, 6);
  let m = {}; try { m = await smalls(days.flatMap(d => pick(d.d).map(p => p.id))); } catch (e) {}
  showResult(`<h2 style="font-size:28px">Portuqaliya, 26 dekabr 2026 – 3 yanvar 2027</h2><div class="mute">${esc(ME || "")}, xatirələr</div>
   ${days.map(d => { const ns = S.notes.filter(n => n.day === d.d), ph = pick(d.d); return ns.length || ph.length ? `<div class="card mt"><b style="font-size:18px">${dLabel(d.d)}, ${esc(d.title)}</b>${ns.map(n => `<div class="memo">${esc(n.txt)}</div>`).join("")}${ph.length ? `<div class="grid2 mt">${ph.map(p => m[p.id] ? `<img src="${m[p.id]}" alt="" style="width:100%;border-radius:10px">` : "").join("")}</div>` : ""}</div>` : ""; }).join("")}
   <button class="btn pri wide mt noprint" id="mbP">PDF kimi saxla və ya çap et</button>`);
  $("#mbP").onclick = () => window.print();
}

/* ---------- admin (Kənan's link only) ---------- */
async function adminScreen() {
  moreScreen("Admin", `<div id="adm">${loading("Yüklənir…")}</div>`);
  try {
    const j = await api("admin.status"), by = {}, h = S.hotel || {};
    (j.use || []).forEach(u => { by[u.who] = by[u.who] || { n: 0, last: 0 }; by[u.who].n++; by[u.who].last = Math.max(by[u.who].last, Date.parse(u.ts)); });
    if (!$("#adm")) return;
    $("#adm").innerHTML = `<div class="card"><b>Səyahətçilər</b>${PEOPLE.map(p => `<div class="person"><div><b>${p}</b><span class="s2">${by[p] ? `son giriş ${ago(by[p].last)}` : "hələ açmayıb"}</span></div><span class="sm ${(j.subs || []).some(s => s.who === p) ? "gr" : "mute"}">${(j.subs || []).some(s => s.who === p) ? "bildiriş açıq" : "bildiriş yox"}</span></div>`).join("")}</div>
     <div class="card mt"><b>Otel (real)</b><input class="inp mt" id="ahN" placeholder="Adı" value="${esc(h.name || "")}"><input class="inp mt" id="ahA" placeholder="Ünvan" value="${esc(h.addr || "")}"><input class="inp mt" id="ahL" placeholder="Koordinat: 38.7101, -9.1390" value="${h.lat ? h.lat + ", " + h.lng : ""}"><input class="inp mt" id="ahP" placeholder="Telefon" value="${esc(h.phone || "")}"><button class="btn pri wide mt" id="ahOk">Oteli yadda saxla</button></div>
     <div class="card mt"><b>Hamıya mesaj</b><input class="inp mt" id="pmT" placeholder="Başlıq"><textarea class="inp mt" id="pmB" rows="2" placeholder="Mətn"></textarea><button class="btn pri wide mt" id="pmGo">Göndər</button></div>
     <div class="card mt"><b>Göndərilmiş bildirişlər</b>${(j.pushlog || []).slice(0, 15).map(x => `<div class="person"><div><b style="font-weight:600">${esc(x.title)}</b><span class="s2">${eNow(Date.parse(x.t), "Asia/Baku").time} Bakı, ${dLabel(eNow(Date.parse(x.t), "Asia/Baku").date)} · çatdı: ${(x.ok || []).join(", ") || "heç kim"}</span></div></div>`).join("") || `<div class="sm mute">Hələ yoxdur.</div>`}</div>
     <div class="card mt"><b>Xətalar</b><div class="sm mute">${(j.errlog || []).slice(0, 8).map(e => esc(e.t.slice(5, 16) + " " + e.op + ": " + e.err)).join("<br>") || "yoxdur"}</div></div>`;
    $("#pmGo").onclick = async () => { const title = $("#pmT").value.trim(); if (!title) return; if (!confirm("7 nəfərin hamısına göndərilsin?")) return; try { const r = await api("push.send", { title, body: $("#pmB").value.trim() }); toast(`Göndərildi: ${r.sent} telefon`); } catch (e) { toast(aiErr(e)); } };
    $("#ahOk").onclick = async () => { const m = $("#ahL").value.match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/), name = $("#ahN").value.trim(); if (!name || !m) return toast("Ad və koordinat lazımdır"); if (!askReal("Otel: " + name)) return;
      const v = Object.assign({}, h, { name, addr: $("#ahA").value.trim(), lat: +m[1], lng: +m[2], phone: $("#ahP").value.trim() }); try { await api("kv.set", { key: "hotel", value: v, real: true }); S.hotel = v; toast("Otel yadda saxlandı"); sync(); } catch (e) { toast(aiErr(e)); } };
  } catch (e) { if ($("#adm")) $("#adm").innerHTML = `<div class="card">${esc(aiErr(e))}</div>`; }
}

/* ---------- navigation ---------- */
const curView = () => { const v = $(".view.on"); return v ? v.id.slice(2) : "home"; };
function goView(v) {
  if (v !== "tr") lisCancel();
  $$(".view").forEach(x => x.classList.toggle("on", x.id === "v-" + v));
  $$("#nav button").forEach(b => b.classList.toggle("on", b.dataset.v === (v === "tr" ? "more" : v)));
  useTrack("view:" + v);
  if (v === "home") { closeResult(); renderHome(); }
  if (v === "map") { renderFilters(); initMap(); if (map) { setTimeout(() => map.resize(), 30); drawPOI(); } }
  if (v === "plan") { planDay = planDay || tripDay().d; renderPlan(); }
  if (v === "exp") renderExp();
  if (v === "more") { if (!moreTab) renderMore(); }
  if (v === "tr") { setTrTo(trTo); setMyL(myL); renderPhr($("#trIn").value); }
}
$$("#nav button").forEach(b => b.onclick = () => { if (b.dataset.v === "more" && curView() === "more") moreTab = null; if (b.dataset.v === "plan" && curView() === "plan") planDay = tripDay().d; goView(b.dataset.v); });
$$("[data-go]").forEach(b => b.onclick = () => goView(b.dataset.go));
$("#qFood").onclick = () => openMore("food");
$$("[data-goback]").forEach(b => b.onclick = () => goView("more"));

/* ---------- auto-update: never "close and reopen" again ---------- */
async function checkVersion() {
  try {
    const v = (await (await fetch("version.txt?t=" + Date.now(), { cache: "no-store" })).text()).trim();
    if (v && v !== VERSION) {
      if ("serviceWorker" in navigator) { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); }
      if (LS.get("reloadedFor", "") === v) return; // never loop
      if (!typing() && $("#result").hidden) { LS.set("reloadedFor", v); location.reload(); }
    }
  } catch (e) {}
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || typing()) return; reloaded = true; location.reload(); });
  navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.go) handleGo(e.data.go); });
}
function handleGo(go) { if (go === "plan") goView("plan"); else if (go === "map") goView("map"); else if (go === "exp") goView("exp"); else if (go === "book" || go === "fly" || go === "food") openMore(go); }

/* ---------- boot ---------- */
function boot2() {
  renderHome(); renderBell(); renderLoc(); sync(); loadRates(); loadWx(); pushCheck(); autoGPS(); useTrack("open"); checkVersion();
  const m = location.search.match(/[?&]go=([a-z]+)/); if (m) { handleGo(m[1]); }
  // in Safari the personal link stays in the address, so “Add to Home Screen” saves it inside the icon
  if (isStandalone() && /[?&](k|u)=/.test(location.search)) history.replaceState(null, "", location.pathname);
  setInterval(() => { if (!document.hidden && !userBusy()) { renderHero(); renderStrip(); } }, 60000);
  setInterval(() => { if (!document.hidden && !userBusy() && !$("#bigModal").classList.contains("on")) checkVersion(); }, 180000);
}
let touchAt = 0; document.addEventListener("touchstart", () => touchAt = Date.now(), { passive: true });
const userBusy = () => Date.now() - touchAt < 4000 || typing();
(function boot() {
  S.code = readCode();
  if (!S.code || !S.u) return gate();
  $("#gate").hidden = true; boot2();
})();
