/* Misir Bələdçi — mobile web app (Render static site + Supabase Edge Function "misir"). */
"use strict";
const API = "https://trdtnccapajlvowdavlb.supabase.co/functions/v1/misir";
const PEOPLE = ["Rauf", "Leyla", "Sədaqət"];
const TZ = "Africa/Cairo";
const VERSION = "5";

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem("eg." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("eg." + k, JSON.stringify(v)); } catch (e) {} },
};
function toast(t, ms) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), ms || 2600); }
function fm(v, dec) {
  if (!isFinite(v)) return "0";
  if (dec === 0) return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const s = (Math.round(v * 100) / 100).toFixed(2); let [i, f] = s.split(".");
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " "); return f === "00" ? i : i + "," + f;
}
const toNum = s => { const v = parseFloat(String(s || "").replace(/\s/g, "").replace(",", ".")); return isFinite(v) ? v : 0; };
const short = n => String(n || "").split(" (")[0].split(" — ")[0];
const AZM = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
const WD = ["Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə", "Bazar"];

/* ---------- Egypt time ---------- */
function eNow(t) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false });
  const o = {}; f.formatToParts(t ? new Date(t) : new Date()).forEach(p => o[p.type] = p.value);
  const hh = o.hour === "24" ? "00" : o.hour;
  return { date: `${o.year}-${o.month}-${o.day}`, time: `${hh}:${o.minute}`, mins: (+hh) * 60 + (+o.minute), wd: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(o.weekday) };
}
const eDate = ts => eNow(ts).date;
const hhmm = iso => eNow(Date.parse(iso)).time;
const toMin = s => { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); };
const dLabel = d => `${+d.slice(8, 10)} ${AZM[+d.slice(5, 7) - 1]}`;
const atISO = (date, time) => new Date(`${date}T${time}:00+02:00`).toISOString();
function openState(p) {
  if (!p.h) return null; const now = eNow();
  const h = Array.isArray(p.h) ? p.h[now.wd] : p.h;
  if (h === null) return { open: false, txt: "Bu gün bağlıdır" };
  if (!h) return null;
  const [a, b] = h.split("-"); let o = toMin(a), c = toMin(b), m = now.mins;
  if (c <= o) { c += 1440; if (m < o) m += 1440; }
  const open = m >= o && m < c;
  return { open, txt: open ? `Açıqdır · ${b}-dək` : (m < o ? `Bağlıdır · ${a}-da açılır` : "Bağlıdır") };
}

/* ---------- state ---------- */
const S = {
  code: null, u: null, me: LS.get("lastMe", null), gps: "off", online: true,
  plan: LS.get("plan", null), live: LS.get("live", {}), expenses: LS.get("expCache", []), pending: LS.get("expPending", []),
  prog: LS.get("prog", { done: {}, skip: {} }), rates: LS.get("rates", { usdEgp: 53.5, aznUsd: 1.7, eurUsd: 0.86, ts: 0 }), wx: LS.get("wx", {}),
  friends: {}, share: LS.get("shareLoc", false), inbox: LS.get("inbox", []), ai: true,
  mapCity: null, filter: null, notes: LS.get("notes", []), photos: LS.get("photos", []),
};
if (S.me) S.me.src = "old";
let ME = LS.get("who", null), ADMIN = LS.get("admin", false);
const PLAN = () => (S.plan && S.plan.days && S.plan.v >= PLAN0.v ? S.plan : PLAN0);
const curCity = () => (Date.now() < Date.parse(PLAN().cairoUntil || TRIP.cairoUntil) ? "cairo" : "sharm");
const hotel = c => HOTELS[c || curCity()];
const dayOf = date => PLAN().days.find(d => d.d === date);
function tripDay() { const n = eNow().date; const days = PLAN().days; if (n < days[0].d) return days[0]; if (n > days[days.length - 1].d) return days[days.length - 1]; return dayOf(n) || days[0]; }
const inTrip = () => { const n = eNow().date; return n >= TRIP.start && n <= TRIP.end; };

/* ---------- money: EGP / USD / AZN ---------- */
const R = () => S.rates;
const toAzn = (v, cur) => { const r = R(); const usd = cur === "USD" ? v : cur === "AZN" ? v / r.aznUsd : cur === "EUR" ? v / r.eurUsd : v / r.usdEgp; return usd * r.aznUsd; };
const aznTo = (azn, cur) => { const r = R(); const usd = azn / r.aznUsd; return cur === "USD" ? usd : cur === "AZN" ? azn : cur === "EUR" ? usd * r.eurUsd : usd * r.usdEgp; };
const CURS = { EGP: "EGP", USD: "$", AZN: "₼", EUR: "€" };
async function loadRates() {
  if (Date.now() - (S.rates.ts || 0) < 6 * 3600000) return;
  try {
    const j = await (await fetch("https://open.er-api.com/v6/latest/USD")).json();
    if (j && j.rates && j.rates.EGP && j.rates.AZN) { S.rates = { usdEgp: j.rates.EGP, aznUsd: j.rates.AZN, eurUsd: j.rates.EUR || 0.86, ts: Date.now() }; LS.set("rates", S.rates); renderConv(); renderStrip(); }
  } catch (e) {}
}

/* ---------- weather (Open-Meteo, free, no key) ---------- */
const WXC = c => c === 0 ? ["☀️", "açıq"] : c <= 2 ? ["🌤", "az buludlu"] : c === 3 ? ["☁️", "buludlu"] : c <= 48 ? ["🌫", "dumanlı"] : c <= 67 ? ["🌧", "yağış"] : c <= 77 ? ["🌨", "qar"] : c <= 82 ? ["🌦", "leysan"] : ["⛈", "tufan"];
async function loadWx() {
  if (Date.now() - (S.wx.ts || 0) < 3 * 3600000) return;
  try {
    const out = { ts: Date.now() };
    await Promise.all(Object.entries(CITY).map(async ([k, c]) => {
      const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&daily=weathercode,temperature_2m_max,temperature_2m_min,sunset&current=temperature_2m,weathercode&timezone=Africa%2FCairo&forecast_days=10`)).json();
      out[k] = { now: j.current ? { t: Math.round(j.current.temperature_2m), c: j.current.weathercode } : null, days: (j.daily.time || []).map((d, i) => ({ d, hi: Math.round(j.daily.temperature_2m_max[i]), lo: Math.round(j.daily.temperature_2m_min[i]), c: j.daily.weathercode[i], ss: (j.daily.sunset[i] || "").slice(11, 16) })) };
    }));
    S.wx = out; LS.set("wx", out); renderStrip(); renderHero();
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
  S.me = { lat, lng, acc: acc || 0, ts: Date.now(), src: "gps", label: !c ? "Misirdən kənar" : n && n.d < 400 ? short(n.p.name) : CITY[c].az };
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
  alertBox("📍 Yer icazəsi həmişəlik qalsın", `iPhone bəzən icazəni yenidən soruşur. Bir dəfə belə edin, bir daha soruşmayacaq:<ol style="text-align:left;padding-left:20px"><li><b>Ayarlar</b> (Settings) aç</li><li><b>Tətbiqlər → Safari</b> (köhnə iPhone-da birbaşa <b>Safari</b>)</li><li><b>Məkan</b> (Location) → <b>“İcazə ver”</b> (Allow) seç</li></ol>Sonra Misir tətbiqini yenidən aç.`);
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
const SHARE_END = Date.parse("2026-12-04T14:00:00+02:00");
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
   <p class="mute sm">${ADMIN ? "Səyahətçilər yerini paylaşanda burada görünür." : "Yerini paylaşsan, yoldaşların və <b>Kənan</b> səni xəritədə görəcək. İstədiyin vaxt söndür. 4 dekabrda özü sönür."}</p>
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
  catch (e) { if (!/^(ai|tts|gt|sync|bookings)$/.test(op) || !transient(e)) throw e; await new Promise(r => setTimeout(r, 1500)); return await api1(op, data); }
}
async function api1(op, data) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000); let r;
  try { r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ k: S.code, u: S.u, as: ADMIN ? ME : undefined, op }, data || {})), signal: ctl.signal }); }
  catch (e) { clearTimeout(tm); throw { code: e && e.name === "AbortError" ? "timeout" : "network" }; }
  let j = null; try { j = await r.json(); } catch (e) {}
  clearTimeout(tm);
  if (!r.ok) throw { code: (j && j.error) || "http_" + r.status };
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
  return ({ no_key: "Süni intellekt qoşulmayıb.", bad_key: "API açarı səhvdir.", no_credit: "API balansı bitib — Kənana xəbər ver.", rate_limited: "Bu gün çox sorğu getdi, bir az sonra yenidən cəhd et.", network: "İnternet yoxdur. Bağlantını yoxla.", timeout: "Cavab gecikdi. Yenidən cəhd et.", forbidden: "Link səhvdir." })[c] || "Xəta baş verdi, yenidən cəhd et.";
}
const CTX = () => {
  const n = eNow(), day = dayOf(n.date), c = curCity();
  return `Kontekst: 3 azərbaycanlı səyahətçi (Rauf, Leyla, Sədaqət) 27 noyabr – 4 dekabr 2026 Misirdədir: 27–30 noyabr Qahirə (otel Pyramisa Suites, Dokki), 30 noyabr – 4 dekabr Şarm-əl-Şeyx (Rixos Premium Seagate, Nəbq körfəzi, ultra all-inclusive). Əsas məqsəd gəzməkdir. İndi Misir vaxtı ilə ${n.date}, saat ${n.time}; onlar ${CITY[c].az}dadır.` +
    (day ? ` Bugünkü plan: ${day.items.map(i => i.t + " " + i.n).join("; ")}.` : "") + ` Donuz əti olan yeməkləri qeyd et. Sadə Azərbaycan dilində yaz, markdown işarələri (#, *, **) istifadə etmə.`;
};

/* ---------- sync shared data ---------- */
let syncing = false, lastSig = "";
async function sync() {
  if (syncing || !S.code) return; syncing = true;
  try {
    const j = await api("sync");
    S.online = true; S.ai = j.ai !== false; applyWho(j);
    S.expenses = j.expenses || []; LS.set("expCache", S.expenses);
    const kv = j.kv || {};
    if (kv.plan && kv.plan.days && kv.plan.v >= PLAN0.v && JSON.stringify(kv.plan) !== JSON.stringify(S.plan)) { S.plan = kv.plan; LS.set("plan", S.plan); }
    if (kv.live) { S.live = kv.live; LS.set("live", S.live); }
    if (kv.prog) { S.prog = Object.assign({ done: {}, skip: {} }, kv.prog); LS.set("prog", S.prog); }
    S.notice = kv.notice || null;
    if (Array.isArray(j.inbox)) { S.inbox = j.inbox; LS.set("inbox", j.inbox.slice(0, 60)); renderBell(); }
    S.friends = {}; Object.keys(kv).forEach(k => { if (k.startsWith("loc:")) S.friends[k.slice(4)] = kv[k]; }); mapFriends();
    await flushPending();
  } catch (e) { S.online = false; if (e.code === "forbidden" || e.code === "no_user") { syncing = false; return gate("Bu link işləmir. Kənanın göndərdiyi şəxsi linki yenidən aç."); } }
  finally { syncing = false; }
  const sig = JSON.stringify([S.expenses.length, S.expenses[0] && S.expenses[0].id, S.expenses.reduce((a, e) => a + (+e.azn || 0), 0), S.prog, S.plan && S.plan.v, S.notice, S.pending.length, S.online]);
  if (sig !== lastSig) { lastSig = sig; renderSafe(); }
}
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
let renderLater = false;
function renderSafe() { if (typing()) { renderLater = true; return; } renderLater = false; renderHome(); if (curView() === "exp") renderExp(); if (curView() === "plan") renderPlan(); }
document.addEventListener("focusout", () => setTimeout(() => { if (renderLater && !typing()) renderSafe(); }, 300));
async function flushPending() {
  if (!S.pending.length) return; const left = [];
  for (const p of S.pending) { try { const j = await api("exp.add", { row: p }); S.expenses.unshift(j.row); } catch (e) { left.push(p); } }
  S.pending = left; LS.set("expPending", left);
}
setInterval(() => { if (!document.hidden) sync(); }, 25000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { sync(); renderHome(); checkVersion(); } });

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
  S.code = k; S.u = u; $("#gateMsg").textContent = "Yoxlanılır…";
  try { const j = await api("ping"); LS.set("code", k); LS.set("u", u); $("#gate").hidden = true; applyWho(j); boot2(); }
  catch (err) { $("#gateMsg").textContent = err.code === "forbidden" || err.code === "no_user" ? "Link səhvdir." : aiErr(err); }
};
function applyWho(j) {
  if (!j) return; ADMIN = !!j.admin; LS.set("admin", ADMIN);
  if (!ADMIN && j.who && j.who !== ME) { ME = j.who; LS.set("who", ME); renderHome(); }
  if (ADMIN && !ME && !$("#whoModal").classList.contains("on")) askWho();
  const b = $("#whoBtn"); b.hidden = !ADMIN; b.textContent = ADMIN ? `🧪 Test: ${ME || "seç"} · dəyiş` : "";
}
function askWho() {
  if (!ADMIN) return;
  $("#whoBtns").innerHTML = PEOPLE.map(p => `<button data-who="${p}">🙋 ${p}</button>`).join("");
  $("#whoModal").classList.add("on");
  $$("[data-who]").forEach(b => b.onclick = () => { ME = b.dataset.who; LS.set("who", ME); $("#whoModal").classList.remove("on"); applyWho({ admin: true }); renderHome(); sync(); });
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
// "now" = the last item whose time has come (and is not skipped); "next" = the following one
function nowNext() {
  const n = eNow(), day = tripDay(); const items = day.items;
  if (n.date < day.d) return { day, now: null, next: 0 };
  if (n.date > day.d) return { day, now: null, next: null, over: true };
  let now = null;
  items.forEach((it, i) => { if (toMin(it.t) <= n.mins && itemState(day.d, i) !== "skip") now = i; });
  let next = null; for (let i = (now == null ? 0 : now + 1); i < items.length; i++) if (itemState(day.d, i) !== "skip" && toMin(items[i].t) > n.mins) { next = i; break; }
  return { day, now, next };
}
// GPS: arriving at a planned place marks it done (silently)
function progFromGps() {
  if (!meHere()) return; const day = dayOf(eNow().date); if (!day) return;
  day.items.forEach((it, i) => { const p = byId[it.p]; if (p && p.cat !== "hotel" && p.cat !== "hava" && dist(S.me, p) < 250 && !S.prog.done[ik(day.d, i)]) { S.prog.done[ik(day.d, i)] = Date.now(); progSave(); } });
}

/* ---------- home ---------- */
function renderHome() {
  if (!$("#homeMain")) return;
  const n = eNow(), h = n.mins < 12 * 60 ? "Sabahınız xeyir" : n.mins < 18 * 60 ? "Salam" : "Axşamınız xeyir";
  $("#hello").textContent = `${h}${ME ? ", " + ME : ""} 👋`;
  const d0 = PLAN().days[0].d, dn = Math.ceil((Date.parse(d0 + "T00:00:00+02:00") - Date.now()) / 86400000);
  $("#sub").textContent = n.date < d0 ? (dn <= 0 ? "Bu gün yola düşürsünüz ✈️" : `Səfərə ${dn} gün qaldı`) : n.date > TRIP.end ? "Səfər bitdi 💛" : `${CITY[curCity()].az} · ${dLabel(n.date)}`;
  renderSetup(); renderAlerts(); renderHero(); renderTodayPlan(); renderStrip(); renderConv(); renderTodayMini();
}
function renderAlerts() {
  const a = [];
  if (S.notice && S.notice.text) a.push(`<div class="alert ${S.notice.level === "info" ? "info" : ""}"><span>${S.notice.level === "info" ? "ℹ️" : "⚠️"}</span><div>${esc(S.notice.text)}</div></div>`);
  if (!LS.get("gemTicketOk", false) && eNow().date <= "2026-11-28") a.push(`<div class="alert"><span>🎟</span><div><b>Böyük Misir Muzeyi bileti</b><span class="mute sm">28 noyabr 14:00 üçün onlayn alın — kassada satılmır. </span><a class="lnk" href="https://tickets.gem.eg" target="_blank" rel="noopener">tickets.gem.eg</a> · <button class="lnk" id="gemOk">Aldıq ✓</button></div></div>`);
  $("#alertsBar").innerHTML = a.join("");
  if ($("#gemOk")) $("#gemOk").onclick = () => { LS.set("gemTicketOk", true); renderAlerts(); };
}
function renderHero() {
  const box = $("#heroCard"); if (!box) return;
  const nn = nowNext(), day = nn.day, n = eNow();
  if (n.date > TRIP.end) {
    box.innerHTML = `<div class="hero"><div class="k">Səfər bitdi</div><h3>Misir xatirələri 💛</h3><div class="w">Şəkilləri albomə əlavə edin və günün xatirəsini yazın.</div><div class="acts"><button data-more="alb"><span>🖼</span>Albom</button><button data-more="mem"><span>📔</span>Xatirələr</button><button data-v2="exp"><span>💶</span>Hesab</button></div></div>`;
    bindHero(); return;
  }
  const it = nn.now != null ? day.items[nn.now] : nn.next != null ? day.items[nn.next] : null;
  const nx = nn.now != null && nn.next != null ? day.items[nn.next] : null;
  const isNow = nn.now != null, p = it && byId[it.p];
  const before = n.date < day.d;
  const label = before ? `${dLabel(day.d)} · ${day.w}` : isNow ? "İndi" : it ? `Növbəti · ${it.tl || it.t}` : "Bu günün planı bitdi";
  const d = p && meHere() ? dist(S.me, p) : null;
  box.innerHTML = `<div class="hero">
    <div class="k">${esc(label)}</div>
    <h3>${it ? esc(it.n) : esc(day.title)}</h3>
    <div class="w">${it ? `${esc(it.tl || it.t)}${p ? " · " + esc(short(p.name)) : ""}${d != null ? " · " + fmtKm(d) : ""}` : "Yaxşı istirahət! Sabahın planına baxın."}</div>
    ${it && it.x ? `<div class="w" style="margin-top:6px;opacity:.8;font-size:13px">${esc(it.x.length > 150 ? it.x.slice(0, 147) + "…" : it.x)}</div>` : ""}
    <div class="acts">${p && p.cat !== "hotel" ? `<button data-hgo="${p.id}"><span>🧭</span>Yol</button>` : `<button data-v2="map"><span>🗺</span>Xəritə</button>`}
      ${p ? `<button data-htaxi="${p.id}"><span>🚕</span>Taksi</button>` : `<button data-more="taxi"><span>🚕</span>Taksi</button>`}
      ${p && STORIES[p.id] ? `<button data-hstory="${p.id}"><span>🔊</span>Hekayə</button>` : `<button data-v2="plan"><span>🗓</span>Plan</button>`}</div>
    ${nx ? `<div class="nx"><b>${esc(nx.tl || nx.t)}</b><span>Sonra: ${esc(nx.n)}</span></div>` : ""}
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
function renderTodayPlan() {
  const box = $("#todayPlan"); if (!box) return;
  const nn = nowNext(), day = nn.day, n = eNow();
  if (nn.over) { box.innerHTML = ""; return; }
  const today = n.date === day.d;
  const rows = day.items.map((it, i) => ({ it, i, st: itemState(day.d, i) })).filter(x => x.st !== "skip");
  box.innerHTML = `<div class="card mt"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>📅 ${today ? "Bu gün" : dLabel(day.d)} · ${esc(day.title)}</b><button class="lnk" id="tpAll">hamısı →</button></div>
   ${rows.map(({ it, i, st }) => `<div class="tp ${st === "done" || (today && nn.now != null && i < nn.now) ? "done" : ""} ${today && nn.now === i ? "nowi" : ""}" data-tpi="${i}"><b>${esc(it.tl || it.t)}</b><span>${esc(it.n)}${it.opt ? ` <i class="opt">istəyə görə</i>` : ""}</span></div>`).join("")}</div>`;
  $("#tpAll").onclick = () => { planDay = day.d; goView("plan"); };
  $$("[data-tpi]").forEach(el => el.onclick = () => { planDay = day.d; goView("plan"); setTimeout(() => { const li = $$("#planBody .tl > li")[+el.dataset.tpi]; if (li) li.scrollIntoView({ block: "center" }); }, 60); });
}
function renderStrip() {
  const c = curCity(), n = eNow(), w = S.wx[c], wd = wxDay(c, n.date) || (w && w.days && w.days[0]);
  const r = R(), eAzn = 1 / r.usdEgp * r.aznUsd;
  const parts = [];
  if (w && w.now) { const [e, t] = WXC(w.now.c); parts.push(`<div><b>${e} ${w.now.t}°</b>${CITY[c].az} · ${t}</div>`); }
  if (wd) parts.push(`<div><b>${wd.hi}° / ${wd.lo}°</b>🌇 gün batır ${wd.ss}</div>`);
  parts.push(`<div><b>100 EGP ≈ ${fm(100 * eAzn)} ₼</b>1 $ = ${fm(r.usdEgp)} EGP</div>`);
  parts.push(`<div><b>🕐 ${n.time}</b>Bakıda ${eNow(Date.now() + 2 * 3600000).time}</div>`);
  $("#strip").innerHTML = parts.join("");
}
function renderTodayMini() {
  const box = $("#todayMini"); if (!box) return;
  if (!ME) { box.innerHTML = ""; return; }
  const today = eNow().date, mine = expAll().filter(e => eDate(e.ts) === today), sum = mine.reduce((a, e) => a + myShare(e), 0);
  box.innerHTML = `<div class="card mt" style="display:flex;justify-content:space-between;align-items:center"><div><div class="sm mute">Bu gün mənim xərcim</div><b style="font:700 22px 'New York',Georgia,serif">${fm(sum)} ₼</b> <span class="sm dim">≈ ${fm(aznTo(sum, "EGP"), 0)} EGP</span></div><button class="btn s" id="tmAdd">+ Xərc</button></div>`;
  $("#tmAdd").onclick = () => goView("exp");
}
function renderSetup() {
  const box = $("#setupCard"); if (!box) return;
  const inst = isStandalone(), loc = LS.get("locOk", false) || S.gps === "on", push = LS.get("pushOk", false);
  if (inst && loc && push) { box.innerHTML = ""; return; }
  if (LS.get("setupHide", 0) > Date.now()) { box.innerHTML = ""; return; }
  const step = (ok, n, t, btn) => `<div class="step ${ok ? "ok" : ""}"><div class="n">${ok ? "✓" : n}</div><div class="grow tx">${t}</div>${ok ? "" : btn || ""}</div>`;
  box.innerHTML = `<div class="card setup"><b style="font-size:17px">Quraşdırma — 1 dəqiqə</b><div class="sm mute" style="margin-bottom:6px">Hər şey bir dəfəlikdir, sonra soruşmayacaq.</div>
    ${step(inst, 1, isIOS() ? "Ana ekrana əlavə et: aşağıda <b>Paylaş ⬆︎</b> → <b>“Ana ekrana əlavə et”</b>, sonra ikondan aç" : "Ana ekrana əlavə et (brauzer menyusu → “Ana ekrana əlavə et”)", "")}
    ${step(loc, 2, "Yer icazəsi — <b>bir dəfə</b> “İcazə ver”", `<button class="btn s pri" id="stLoc">Aç</button>`)}
    ${step(push, 3, inst || !isIOS() ? "Bildirişlər — səhər brifinqi və xatırlatmalar" : "Bildirişlər (ana ekrandan açandan sonra)", inst || !isIOS() ? `<button class="btn s pri" id="stPush">Aç</button>` : "")}
    <button class="lnk mt" id="stHide" style="display:block">Sonra</button></div>`;
  if ($("#stLoc")) $("#stLoc").onclick = askLocation;
  if ($("#stPush")) $("#stPush").onclick = enablePush;
  $("#stHide").onclick = () => { LS.set("setupHide", Date.now() + 6 * 3600000); renderSetup(); };
}
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);

/* ---------- converter ---------- */
let convCur = LS.get("convCur", "EGP");
function renderConv() {
  if (!$("#convIn")) return;
  const v = toNum($("#convIn").value), r = R();
  $("#convCur").textContent = convCur === "EGP" ? "EGP" : convCur === "USD" ? "$" : "₼";
  const azn = toAzn(v, convCur);
  $("#convOut").innerHTML = convCur === "AZN" ? `<b>${fm(aznTo(azn, "EGP"), 0)} EGP</b><span>${fm(aznTo(azn, "USD"))} $ · 1 ₼ = ${fm(r.usdEgp / r.aznUsd)} EGP</span>`
    : `<b>${fm(azn)} ₼</b><span>${convCur === "EGP" ? fm(aznTo(azn, "USD")) + " $" : fm(aznTo(azn, "EGP"), 0) + " EGP"} · 100 EGP = ${fm(100 / r.usdEgp * r.aznUsd)} ₼</span>`;
}
$("#convIn").addEventListener("input", renderConv);
$("#convCur").onclick = () => { convCur = convCur === "EGP" ? "USD" : convCur === "USD" ? "AZN" : "EGP"; LS.set("convCur", convCur); renderConv(); };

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
  const albumCopy = async () => { if (!album) { album = await shrink(file, 1280, 0.78); if (album.length > 185000) album = await shrink(file, 1000, 0.7); } return album; };
  const showStory = async id => { shown = id; renderStory(byId[id], show, null); };
  // 1) fast step (~1–2 s): a quick model only names the place → if it is a known landmark, the checked story opens at once
  ai({ mode: "identify-q", tier: "fast", think: "minimal", image: b64(small), max_tokens: 40,
    prompt: `Misirdə çəkilmiş şəkil. Bu siyahıdakı yerlərdən biridirsə id-sini yaz, əmin deyilsənsə "yox" yaz: ${near}.\nYalnız iki sətir: ID: <id və ya yox>\nAD: <adı azərbaycanca>` })
    .then(t => { const m = t.match(/ID:\s*([a-z0-9-]+)/i); if (!done && !shown && m && STORIES[m[1]] && alive()) showStory(m[1]); }).catch(() => {});
  // 2) accurate step: the strong model checks the photo and writes the story (streamed as it is written)
  const draw = () => { if (!alive() || !$("#idOut")) return; $("#idOut").innerHTML = `<div class="ttl"><h2>${esc(name || "Tanıyıram…")}</h2></div><div class="story">${esc(body)}</div>${body ? "" : loading("Yazıram…")}`; };
  try {
    const t = await ai({ mode: "identify", tier: "vision", image: b64(img), max_tokens: 800, signal: ctl.signal,
      prompt: `${CTX()}\nŞəkildə nə var? Misirdə çəkilib. Diqqətlə bax və yalnız əmin olduğun şeyi yaz. Bu siyahıdakı yerlərdən biridirsə, onun id-sini yaz: ${near}.\nCavabın birinci sətri: ID: <id və ya yox>. İkinci sətri: AD: <yerin/əşyanın adı azərbaycanca>. Sonra 4–5 cümləlik maraqlı tarixçə/izah (yalnız dəqiq faktlar, uydurma yoxdur; əmin deyilsənsə açıq de). Sonda “İpucu:” ilə bir praktik məsləhət.`,
      onText: t => {
        if (done || !alive()) return;
        const m = t.match(/ID:\s*([a-z0-9-]+)\s*\n/i), id = m && m[1];
        const n = t.match(/AD:\s*(.+)\n/i); if (n) name = n[1].trim();
        if (id && STORIES[id]) { done = true; try { ctl.abort(); } catch (e) {} if (shown !== id) showStory(id); albumCopy().then(a => addPhoto(a, byId[id].name, id)); return; }
        if (n) { body = t.slice(t.indexOf(n[0]) + n[0].length).trim(); if (body.length > 20 || !shown) { shown = null; draw(); } }
      } });
    if (done || !alive()) return;
    const m = t.match(/ID:\s*([a-z0-9-]+)/i), id = m ? m[1] : null; const n = t.match(/AD:\s*(.+)/i); name = n ? n[1].trim() : name;
    const p = id && byId[id];
    if (p && STORIES[p.id]) { if (shown !== p.id) showStory(p.id); albumCopy().then(a => addPhoto(a, p.name, p.id)); return; }
    done = true;
    body = t.replace(/^.*ID:.*\n?/im, "").replace(/^.*AD:.*\n?/im, "").trim();
    if (!$("#idOut")) showResult(`<img class="photo" src="${show}"><div id="idOut"></div>`);
    $("#idOut").innerHTML = `<div class="ttl"><h2>${esc(name || "Nə tapdım")}</h2><button class="btn s" id="spk">🔊 Dinlə</button></div><div class="story">${esc(body)}</div>${askBox()}`;
    $("#spk").onclick = () => speak(body, "az"); bindAsk(name || "bu yer", body);
    if (p) $("#idOut").insertAdjacentHTML("beforeend", `<button class="btn wide mt" id="idMap">🗺 Xəritədə göstər</button>`), $("#idMap").onclick = () => { goView("map"); setTimeout(() => selectPoi(p.id, true), 300); };
    albumCopy().then(a => addPhoto(a, name || "", p ? p.id : ""));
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
  if (album) addPhoto(album, p.name, p.id);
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

/* ---------- 💸 bargaining helper ---------- */
$("#bargIn").onchange = async e => { const f = e.target.files[0]; clearInputs(); if (f) bargain(f); };
async function bargain(file) {
  useTrack("barg");
  const thumb = URL.createObjectURL(file), img = await shrink(file, 1024, 0.8);
  showResult(`<img class="photo" src="${thumb}"><div class="row mt"><input class="inp grow" id="bgAsk" inputmode="decimal" placeholder="Satıcının dediyi qiymət (EGP)"><button class="btn pri" id="bgGo">Yoxla</button></div><div id="bgOut"></div>`);
  const run = async () => {
    const said = toNum($("#bgAsk").value); $("#bgOut").innerHTML = loading("Qiyməti qiymətləndirirəm…");
    try {
      await ai({ mode: "bargain", tier: "vision", image: b64(img), max_tokens: 700, prompt: `${CTX()}\nŞəkildəki mal ${curCity() === "cairo" ? "Qahirədə (Xan əl-Xəlili kimi turist bazarı)" : "Şarm-əl-Şeyxdə (Köhnə bazar, otel mağazaları)"} satılır.${said ? ` Satıcı ${said} EGP deyir.` : ""} Yaz: 1) bu nədir (1 cümlə); 2) turist bazarında ədalətli qiymət aralığı EGP ilə (təxmini olduğunu de); 3) nədən başlamaq lazımdır; ${said ? "4) deyilən qiymət baha, normal, yoxsa ucuzdur; " : ""}5) bazarlıq üçün 2 qısa ərəbcə ifadə (ərəb hərfləri + azərbaycan hərfləri ilə oxunuşu). Qısa, siyahı şəklində, markdown yox.`, onText: t => $("#bgOut").innerHTML = `<div class="card mt story" style="font-size:16px">${esc(t)}</div>` });
      $("#bgOut").insertAdjacentHTML("beforeend", `<div class="note">Qiymətlər təxminidir. Bəyənmirsinizsə gülümsəyib “la, şukran” deyin və gedin — çox vaxt arxanızca ucuz qiymətlə çağırırlar.</div>`);
    } catch (err) { $("#bgOut").innerHTML = `<div class="card mt">${esc(aiErr(err))}</div>`; }
  };
  $("#bgGo").onclick = run; run();
}

/* ---------- 🍽 menu ---------- */
$("#menuIn").onchange = async e => { const f = e.target.files[0]; clearInputs(); if (!f) return; useTrack("menu");
  const img = await shrink(f, 1600, 0.82); showResult(`<img class="photo" src="${URL.createObjectURL(f)}"><div id="mnOut">${loading("Oxuyuram…")}</div>`);
  try { await ai({ mode: "menu", tier: "vision", image: b64(img), max_tokens: 1400, prompt: `${CTX()}\nBu menyunu azərbaycancaya tərcümə et. Hər yemək üçün: ad (orijinal + tərcümə), qısa izah, qiymət. Donuz əti varsa 🐷 qoy, acıdırsa 🌶. Sonda 2–3 yerli yemək tövsiyə et. Markdown yox.`, onText: t => $("#mnOut").innerHTML = `<div class="card mt story" style="font-size:15.5px">${esc(t)}</div>` }); }
  catch (err) { $("#mnOut").innerHTML = `<div class="card mt">${esc(aiErr(err))}</div>`; } };

/* ---------- ✨ what now? ---------- */
$("#recoBtn").onclick = reco;
async function reco() {
  useTrack("reco");
  const c = curCity(), pt = meHere() ? S.me : hotel(c);
  const list = POI.filter(p => p.city === c && p.cat !== "hava").map(p => ({ p, d: dist(pt, p), o: openState(p) })).filter(x => !x.o || x.o.open).sort((a, b) => a.d - b.d).slice(0, 12);
  const box = $("#recoOut");
  box.innerHTML = `<div class="card mt"><b>Yaxınlıqda açıq olanlar</b><ul class="list mt">${list.slice(0, 6).map(({ p, d }) => `<li data-rp="${p.id}" style="cursor:pointer"><span class="dot" style="background:${CAT[p.cat].c}"></span><div class="grow"><b>${esc(short(p.name))}</b><span class="s2">${CAT[p.cat].e} ${CAT[p.cat].az} · ${d < 1500 ? walkMin(d) + " dəq piyada" : "~" + carMin(d) + " dəq maşınla"}</span></div></li>`).join("")}</ul><div id="recoAi" class="mt">${loading("Məsləhət hazırlayıram…")}</div></div>`;
  $$("[data-rp]").forEach(li => li.onclick = () => { goView("map"); setTimeout(() => selectPoi(li.dataset.rp, true), 300); });
  try { await ai({ mode: "reco", max_tokens: 450, prompt: `${CTX()}\nOnlar indi ${meHere() ? S.me.label + " yaxınlığındadır" : hotel(c).name + " otelindədir (təxmini)"}. Yaxındakı açıq yerlər: ${list.map(x => short(x.p.name) + " (" + fmtKm(x.d) + ")").join(", ")}. Planı və saatı nəzərə alıb indi nə etməyi məsləhət görürsən? 3 qısa variant, hər biri 1–2 cümlə.`, onText: t => $("#recoAi").innerHTML = `<div class="story" style="font-size:15.5px">${esc(t)}</div>` }); }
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
  } catch (e) { try { const u = new SpeechSynthesisUtterance(text); u.lang = lang === "ar" ? "ar-EG" : lang === "az" ? "tr-TR" : "en-US"; speechSynthesis.speak(u); } catch (e2) { toast("Səsləndirmə alınmadı"); } }
}

/* ---------- 🗣 translator (Arabic) ---------- */
const normT = s => String(s || "").toLowerCase().replace(/ə/g, "e").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c");
let phrGroup = "Hamısı";
function renderPhr(q) {
  const groups = ["Hamısı", ...new Set(PHR.map(p => p[4]))];
  $("#phrGroups").innerHTML = groups.map(g => `<button class="chip ${g === phrGroup ? "on" : ""}" data-g="${g}">${g}</button>`).join("");
  $$("#phrGroups [data-g]").forEach(b => b.onclick = () => { phrGroup = b.dataset.g; renderPhr($("#trIn").value); });
  const nq = normT(q || "");
  const list = PHR.filter(p => (phrGroup === "Hamısı" || p[4] === phrGroup) && (!nq || normT(p[0] + " " + p[3]).includes(nq)));
  $("#phrList").innerHTML = (list.length ? list : PHR.slice(0, 0)).map((p, i) => `<div class="phr"><div class="grow"><b>${esc(p[0])}</b><div class="ar" style="font-size:20px">${esc(p[1])}</div><span>🗣 ${esc(p[2])}</span></div><button class="btn s" data-sp="${PHR.indexOf(p)}">🔊</button><button class="btn s" data-big="${PHR.indexOf(p)}">⛶</button></div>`).join("") || `<div class="mute sm">Hazır ifadə tapılmadı — “→ ərəbcə” bas, tərcümə edim.</div>`;
  $$("[data-sp]").forEach(b => b.onclick = () => { speak(PHR[b.dataset.sp][1], "ar"); useTrack("phr"); });
  $$("[data-big]").forEach(b => b.onclick = () => showBig(PHR[b.dataset.big][1], PHR[b.dataset.big][0], PHR[b.dataset.big][2]));
}
function showBig(ar, az, pr, lang) { lang = lang || "ar"; $("#bigBox").innerHTML = `<div class="big-ar" style="direction:${lang === "ar" ? "rtl" : "ltr"}">${esc(ar)}</div><div class="mute">${esc(az)}</div>${pr ? `<div class="sm dim mt">🗣 ${esc(pr)}</div>` : ""}<div class="row mt"><button class="btn grow" id="bgSp">🔊 Səsləndir</button><button class="btn pri grow" id="bgX">Bağla</button></div>`; $("#bigModal").classList.add("on"); $("#bgSp").onclick = () => speak(ar, lang); $("#bgX").onclick = closeModal; }
$("#trIn").addEventListener("input", e => renderPhr(e.target.value));
let trTo = LS.get("trTo", "ar");
const TRL = { ar: "ərəbcə", en: "ingiliscə" };
function setTrTo(l) { trTo = l; LS.set("trTo", l); $$("#trTo [data-l]").forEach(x => x.classList.toggle("on", x.dataset.l === l)); $("#trGo").textContent = "→ " + TRL[l]; }
$$("#trTo [data-l]").forEach(b => b.onclick = () => setTrTo(b.dataset.l));
async function sayTranslate(q, auto) {
  q = String(q || "").trim(); if (!q) return; useTrack(auto ? "trvoice" : "tr");
  const to = trTo, card = t => `<div class="card mt">${t}</div>`;
  $("#trOut").innerHTML = loading("Tərcümə edirəm…");
  try {
    const j = await api("gt", { q, sl: "auto", tl: to });
    let pr = "";
    if (to === "ar") { try { const t = await ai({ mode: "translit", max_tokens: 120, prompt: `Bu ərəbcə ifadənin oxunuşunu yalnız Azərbaycan hərfləri ilə yaz (heç nə əlavə etmə): ${j.text}` }); pr = t.trim().split("\n")[0]; } catch (e2) {} }
    $("#trOut").innerHTML = card(`<div class="sm mute">🙋 ${esc(q)}</div><div class="${to === "ar" ? "ar" : ""} mt" style="${to === "ar" ? "" : "font:700 24px/1.3 'New York',Georgia,serif;color:var(--lapis)"}">${esc(j.text)}</div>${pr ? `<div class="sm mute mt">🗣 ${esc(pr)}</div>` : ""}<div class="row mt"><button class="btn grow" id="trSp">🔊 Yenə səsləndir</button><button class="btn grow" id="trBig">⛶ Göstər</button></div>`);
    $("#trSp").onclick = () => speak(j.text, to); $("#trBig").onclick = () => showBig(j.text, q, pr, to);
    if (auto) speak(j.text, to);
  } catch (err) { $("#trOut").innerHTML = card(esc(aiErr(err))); }
}
$("#trF").onsubmit = e => { e.preventDefault(); sayTranslate($("#trIn").value, false); };
// 🎤 we speak Azerbaijani → it is translated and read aloud in Arabic / English
let saRec = null;
function startSay(lang) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Bu telefonda səs tanıma yoxdur — mətni yaz");
  if (saRec) { try { saRec.stop(); } catch (e) {} return; }
  let got = "", failed = false;
  saRec = new SR(); saRec.lang = lang; saRec.interimResults = true; saRec.continuous = false;
  $("#saMic").classList.add("on"); $("#saHint").textContent = "Dinləyirəm… danış";
  saRec.onresult = e => { got = Array.from(e.results).map(r => r[0].transcript).join(" "); $("#trIn").value = got; };
  saRec.onerror = e => { failed = true; if (lang === "az-AZ" && /language-not-supported|no-speech|network/.test(e.error || "")) { LS.set("sayLang", "tr-TR"); } else if (e.error === "not-allowed") toast("Mikrofon icazəsi lazımdır: Ayarlar → Safari → Mikrofon"); };
  saRec.onend = () => {
    $("#saMic").classList.remove("on"); $("#saHint").textContent = "Bas və azərbaycanca danış — tərcüməni səsli oxuyacam"; saRec = null;
    if (got.trim()) sayTranslate(got, true);
    else if (failed && lang === "az-AZ") startSay("tr-TR"); // iPhone may not know Azerbaijani: Turkish recognition understands it well
  };
  try { saRec.start(); } catch (e) { saRec = null; $("#saMic").classList.remove("on"); }
}
$("#saMic").onclick = () => startSay(LS.get("sayLang", "az-AZ"));
$$("#trMode button").forEach(b => b.onclick = () => { $$("#trMode button").forEach(x => x.classList.toggle("on", x === b)); $("#trSay").hidden = b.dataset.m !== "say"; $("#trListen").hidden = b.dataset.m === "say"; });
let lsLang = "ar";
$$("#lsSrc [data-l]").forEach(b => b.onclick = () => { lsLang = b.dataset.l; $$("#lsSrc [data-l]").forEach(x => x.classList.toggle("on", x === b)); });
let rec = null;
$("#lsMic").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Bu telefonda səs tanıma yoxdur — mətni əl ilə yaz");
  if (rec) { try { rec.stop(); } catch (e) {} return; }
  rec = new SR(); rec.lang = lsLang === "ar" ? "ar-EG" : "en-US"; rec.interimResults = true; rec.continuous = false;
  $("#lsMic").classList.add("on"); $("#lsHint").textContent = "Dinləyirəm…";
  rec.onresult = e => { $("#lsIn").value = Array.from(e.results).map(r => r[0].transcript).join(" "); };
  rec.onend = () => { $("#lsMic").classList.remove("on"); $("#lsHint").textContent = "Bas və telefonu danışan adama tut"; rec = null; if ($("#lsIn").value.trim()) listenTr(); };
  rec.onerror = () => { toast("Eşidə bilmədim, yenidən cəhd et"); };
  try { rec.start(); } catch (e) { rec = null; $("#lsMic").classList.remove("on"); }
};
$("#lsGo").onclick = listenTr;
async function listenTr() {
  const q = $("#lsIn").value.trim(); if (!q) return; useTrack("listen");
  const o = $("#lsOut"); o.hidden = false; o.innerHTML = `<span class="spin"></span>`;
  try { const j = await api("gt", { q, sl: "auto", tl: "az" }); o.innerHTML = `<div class="sm mute">${esc(q)}</div><b style="font-size:20px;display:block;margin-top:6px">${esc(j.text)}</b><div class="row mt"><button class="btn s" id="lsSp">🔊 Azərbaycanca dinlə</button><button class="btn s" id="lsReply">↩︎ Cavab ver</button></div>`; $("#lsSp").onclick = () => speak(j.text, "az"); $("#lsReply").onclick = () => { setTrTo(lsLang === "en" ? "en" : "ar"); $$("#trMode button")[0].click(); $("#trIn").value = ""; $("#trIn").focus(); }; }
  catch (e) { o.textContent = aiErr(e); }
}

/* ---------- 💶 expenses (base: AZN; shared balances) ---------- */
const ECAT = ["🍽 Yemək", "☕ Kafe", "🚕 Taksi", "🎟 Bilet", "🧭 Tur", "🛍 Alış-veriş", "🎁 Suvenir", "💁 Bahşiş", "🏨 Otel", "📦 Digər"];
const TF_CAT = ["🛍 Alış-veriş", "🎁 Suvenir"];
const tfEligible = e => !!e && TF_CAT.includes(e.cat) && !/(otel|hotel|restoran|taksi|uber|bilet|tur\b|tour|ekskursiya|bahşiş)/i.test(e.d || "");
const expAll = () => S.expenses.concat(S.pending.map(p => Object.assign({ pending: true, id: "p" + p.ts }, p)));
const shared = l => l.filter(e => !e.priv);
const myShare = e => !ME ? 0 : e.priv ? (e.payer === ME ? +e.azn : 0) : (e.parts || []).includes(ME) ? +e.azn / e.parts.length : 0;
function balances() {
  const s = {}; PEOPLE.forEach(p => s[p] = { paid: 0, share: 0 }); let tot = 0;
  shared(expAll()).forEach(e => { const v = +e.azn || 0; tot += v; if (s[e.payer]) s[e.payer].paid += v; (e.parts || []).forEach(p => { if (s[p]) s[p].share += v / e.parts.length; }); });
  return { s, tot };
}
function settle(s) {
  const bal = PEOPLE.map(p => ({ p, v: Math.round((s[p].paid - s[p].share) * 100) / 100 }));
  const cr = bal.filter(x => x.v > 0.01).sort((a, b) => b.v - a.v), db = bal.filter(x => x.v < -0.01).sort((a, b) => a.v - b.v), out = [];
  let i = 0, j = 0; while (i < db.length && j < cr.length) { const m = Math.min(-db[i].v, cr[j].v); out.push({ from: db[i].p, to: cr[j].p, v: m }); db[i].v += m; cr[j].v -= m; if (db[i].v > -0.01) i++; if (cr[j].v < 0.01) j++; }
  return out;
}
let expUI = { cur: LS.get("expCur", "EGP"), payer: null, parts: null, cat: null, priv: false, tf: false, editing: null, tab: "add" };
function renderExp() {
  const B = $("#expBody"); if (!B) return;
  if (!ME) { B.innerHTML = `<div class="card mt">Əvvəl kim olduğunu seç.</div>`; return; }
  if (!expUI.payer) expUI.payer = ME; if (!expUI.parts) expUI.parts = PEOPLE.slice();
  const { s, tot } = balances(), st = settle(s), all = expAll().slice().sort((a, b) => b.ts - a.ts);
  const mine = all.reduce((a, e) => a + myShare(e), 0);
  const e0 = expUI.editing ? all.find(x => x.id === expUI.editing) : null;
  B.innerHTML = `<div class="hello"><h2>Xərclər</h2><span class="sync ${S.online ? "" : "warn"}">${S.online ? "✓ ortaq, sinxron" : "oflayn — sonra göndəriləcək"}</span></div>
   <div class="card"><b>${e0 ? "✎ Xərci düzəlt" : "+ Yeni xərc"}</b>
    <div class="conv mt"><div class="in"><input id="exAmt" inputmode="decimal" placeholder="Məbləğ" value="${e0 ? (e0.orig != null ? e0.orig : e0.azn) : ""}"><button class="cur" id="exCur">${esc(CURS[expUI.cur])}</button></div><div class="out" id="exConv"></div></div>
    <input class="inp mt" id="exD" placeholder="Nə üçün? (məs. nahar, taksi, suvenir)" value="${e0 ? esc(e0.d) : ""}" maxlength="80">
    <div class="sm mute mt">Kateqoriya</div><div class="chips" id="exCat">${ECAT.map(c => `<button class="chip ${expUI.cat === c ? "on" : ""}" data-c="${c}">${c}</button>`).join("")}</div>
    <div class="seg mt" id="exPriv"><button data-pv="0" class="${expUI.priv ? "" : "on"}">👥 Ortaq</button><button data-pv="1" class="${expUI.priv ? "on" : ""}">👤 Şəxsi (yalnız mən)</button></div>
    ${expUI.priv ? "" : `<div class="sm mute mt">Kim ödədi?</div><div class="chips" id="exPayer">${PEOPLE.map(p => `<button class="chip ${expUI.payer === p ? "on" : ""}" data-p="${p}">${p}</button>`).join("")}</div>
    <div class="sm mute mt">Kimlər üçün? (bərabər bölünür)</div><div class="chips" id="exParts">${PEOPLE.map(p => `<button class="chip ${expUI.parts.includes(p) ? "on" : ""}" data-q="${p}">${p}</button>`).join("")}</div>`}
    ${TF_CAT.includes(expUI.cat) ? `<label class="sm mt" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="exTf" ${expUI.tf ? "checked" : ""}> 🧾 Tax-free forması aldım</label>` : ""}
    <div class="row mt"><button class="btn pri grow" id="exSave">${e0 ? "Yadda saxla" : "Əlavə et"}</button>${e0 ? `<button class="btn" id="exCancel">Ləğv</button>` : `<label class="btn" style="position:relative;overflow:hidden">🧾 Çek<input type="file" accept="image/*" id="exRcpt" style="position:absolute;inset:0;opacity:0"></label>`}</div></div>
   <div class="card mt"><div style="display:flex;justify-content:space-between"><b>Hesablaşma</b><span class="sm mute">Ortaq cəmi: <b>${fm(tot)} ₼</b></span></div>
    ${PEOPLE.map(p => { const v = s[p].paid - s[p].share; return `<div class="person"><div><b>${p}</b><span class="s2">ödədi ${fm(s[p].paid)} ₼ · payı ${fm(s[p].share)} ₼</span></div><div class="bal ${v > 0.01 ? "pos" : v < -0.01 ? "neg" : ""}">${v > 0.01 ? "+" : ""}${fm(v)} ₼</div></div>`; }).join("")}
    ${st.length ? st.map(x => `<div class="settle">💸 <b>${x.from}</b> → <b>${x.to}</b>: ${fm(x.v)} ₼ <span class="dim sm">(${fm(aznTo(x.v, "EGP"), 0)} EGP)</span></div>`).join("") : `<div class="settle">✓ Hamı bərabərdir</div>`}</div>
   <div class="card mt"><b>Mənim xərcim: ${fm(mine)} ₼</b> <span class="sm dim">≈ ${fm(aznTo(mine, "USD"))} $</span>${catBars(all)}</div>
   <div class="card mt"><b>Bütün xərclər</b><ul class="list mt">${all.length ? all.map(e => `<li><div class="grow"><b>${esc(e.d)}${e.priv ? " 🔒" : ""}${e.tf ? " 🧾" : ""}</b><span class="s2">${e.cat ? esc(e.cat) + " · " : ""}${esc(e.payer)}${e.priv ? "" : " → " + (e.parts.length === 3 ? "hamı" : e.parts.join(", "))} · ${dLabel(eDate(e.ts))}${e.pending ? " · ⏳" : ""}</span></div><div style="text-align:right"><b>${fm(e.azn)} ₼</b><span class="s2">${e.orig != null && e.cur !== "AZN" ? fm(e.orig, e.cur === "EGP" ? 0 : undefined) + " " + CURS[e.cur] : ""}</span>${e.pending ? "" : `<button class="lnk" data-ed="${e.id}">✎</button> <button class="lnk" data-del="${e.id}" style="color:var(--red)">✕</button>`}</div></li>`).join("") : `<li class="mute sm">Hələ xərc yoxdur.</li>`}</ul></div>`;
  const conv = () => { const v = toNum($("#exAmt").value); $("#exConv").innerHTML = v ? `<b>${fm(toAzn(v, expUI.cur))} ₼</b><span>${expUI.cur === "USD" ? fm(aznTo(toAzn(v, "USD"), "EGP"), 0) + " EGP" : fm(aznTo(toAzn(v, expUI.cur), "USD")) + " $"}</span>` : `<span>EGP · $ · ₼ — düyməyə bas</span>`; };
  conv(); $("#exAmt").oninput = conv;
  $("#exCur").onclick = () => { expUI.cur = expUI.cur === "EGP" ? "USD" : expUI.cur === "USD" ? "AZN" : "EGP"; LS.set("expCur", expUI.cur); $("#exCur").textContent = CURS[expUI.cur]; conv(); };
  $$("#exCat [data-c]").forEach(b => b.onclick = () => { expUI.cat = expUI.cat === b.dataset.c ? null : b.dataset.c; if (!TF_CAT.includes(expUI.cat)) expUI.tf = false; keepForm(renderExp); });
  $$("#exPriv [data-pv]").forEach(b => b.onclick = () => { expUI.priv = b.dataset.pv === "1"; keepForm(renderExp); });
  $$("#exPayer [data-p]").forEach(b => b.onclick = () => { expUI.payer = b.dataset.p; $$("#exPayer .chip").forEach(x => x.classList.toggle("on", x === b)); });
  $$("#exParts [data-q]").forEach(b => b.onclick = () => { const p = b.dataset.q; expUI.parts = expUI.parts.includes(p) ? expUI.parts.filter(x => x !== p) : expUI.parts.concat(p); b.classList.toggle("on"); });
  if ($("#exTf")) $("#exTf").onchange = e => expUI.tf = e.target.checked;
  $("#exSave").onclick = saveExp;
  if ($("#exCancel")) $("#exCancel").onclick = () => { expUI.editing = null; renderExp(); };
  if ($("#exRcpt")) $("#exRcpt").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) readReceipt(f); };
  $$("[data-ed]").forEach(b => b.onclick = () => { const e = all.find(x => x.id === b.dataset.ed); if (!e) return; expUI.editing = e.id; expUI.cur = e.cur || "EGP"; expUI.cat = e.cat; expUI.priv = !!e.priv; expUI.payer = e.payer; expUI.parts = e.parts.slice(); expUI.tf = !!e.tf; renderExp(); $("#v-exp").scrollTop = 0; });
  $$("[data-del]").forEach(b => b.onclick = async () => { if (!confirm("Bu xərc silinsin?")) return; try { await api("exp.del", { id: b.dataset.del }); S.expenses = S.expenses.filter(x => x.id !== b.dataset.del); renderExp(); } catch (e) { toast(aiErr(e)); } });
}
function keepForm(fn) { const a = $("#exAmt") ? $("#exAmt").value : "", d = $("#exD") ? $("#exD").value : ""; fn(); if ($("#exAmt")) { $("#exAmt").value = a; $("#exAmt").dispatchEvent(new Event("input")); } if ($("#exD")) $("#exD").value = d; }
function catBars(all) {
  const m = {}; all.forEach(e => { const v = myShare(e); if (v > 0) m[e.cat || "📦 Digər"] = (m[e.cat || "📦 Digər"] || 0) + v; });
  const arr = Object.entries(m).sort((a, b) => b[1] - a[1]), mx = arr.length ? arr[0][1] : 1;
  return arr.map(([c, v]) => `<div class="catrow"><span>${esc(c)}</span><div class="bar"><i style="width:${Math.round(v / mx * 100)}%"></i></div><b>${fm(v)} ₼</b></div>`).join("");
}
async function saveExp() {
  const v = toNum($("#exAmt").value); if (!(v > 0)) return toast("Məbləği yaz");
  const parts = expUI.priv ? [ME] : expUI.parts; if (!parts.length) return toast("Kimlər üçün olduğunu seç");
  const row = { d: $("#exD").value.trim() || (expUI.cat ? expUI.cat.slice(2).trim() : "Xərc"), azn: Math.round(toAzn(v, expUI.cur) * 100) / 100, orig: v, cur: expUI.cur, payer: expUI.priv ? ME : expUI.payer, parts, cat: expUI.cat, priv: expUI.priv, ts: Date.now() };
  row.tf = expUI.tf && tfEligible(row);
  const btn = $("#exSave"); btn.disabled = true;
  try {
    if (expUI.editing) { const j = await api("exp.upd", { id: expUI.editing, row }); S.expenses = S.expenses.map(x => x.id === expUI.editing ? j.row : x); toast("✓ Düzəldildi"); }
    else { const j = await api("exp.add", { row }); S.expenses.unshift(j.row); toast("✓ Əlavə olundu"); useTrack("exp"); }
  } catch (e) { if (!expUI.editing && (e.code === "network" || e.code === "timeout")) { S.pending.push(row); LS.set("expPending", S.pending); toast("Oflayn — internet gələndə göndəriləcək"); } else { btn.disabled = false; return toast(aiErr(e)); } }
  LS.set("expCache", S.expenses); expUI.editing = null; expUI.cat = null; expUI.tf = false; renderExp(); renderTodayMini();
}
async function readReceipt(file) {
  toast("🧾 Çeki oxuyuram…", 4000); useTrack("rcpt");
  try {
    const img = await shrink(file, 1400, 0.8);
    const t = await ai({ mode: "receipt", tier: "vision", image: b64(img), max_tokens: 300, prompt: `Bu çekdən YALNIZ JSON çıxar: {"amount": ümumi məbləğ rəqəm, "currency": "EGP" | "USD" | "EUR" | "AZN", "place": "yerin adı", "cat": ${JSON.stringify(ECAT)} siyahısından biri}. Görünmürsə null.` });
    const o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    if (o.currency && CURS[o.currency]) { expUI.cur = o.currency; LS.set("expCur", expUI.cur); }
    if (o.cat && ECAT.includes(o.cat)) expUI.cat = o.cat;
    renderExp(); if (o.amount) { $("#exAmt").value = o.amount; $("#exAmt").dispatchEvent(new Event("input")); } if (o.place) $("#exD").value = String(o.place).slice(0, 80);
    toast("✓ Yoxla və “Əlavə et” bas");
  } catch (e) { toast("Çeki oxuya bilmədim — əl ilə yaz"); }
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
    const h = hotel(S.mapCity);
    try { map = new (ML().Map)({ container: "map", style: MAP_STYLE, center: [h.lng, h.lat], zoom: 12, minZoom: 5, maxZoom: 18.5, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true } }); }
    catch (e) { return mapFail(); }
    try { map.touchZoomRotate.disableRotation(); } catch (e) {}
    map.on("load", () => {
      mapReady = true;
      try { (map.getStyle().layers || []).forEach(l => { if (/^poi/.test(l.id) && !/airport|aerodrome/.test(l.id)) map.setLayoutProperty(l.id, "visibility", "none"); }); } catch (e) {}
      map.addSource("pois", { type: "geojson", data: fc([]), cluster: false });
      map.addSource("route", { type: "geojson", data: fc([]) });
      map.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#1F4E8C", "line-width": 6, "line-opacity": .85 } });
      map.addLayer({ id: "poi-c", type: "circle", source: "pois", paint: { "circle-radius": ["case", ["==", ["get", "sel"], 1], 15, ["==", ["get", "plan"], 1], 13, 9], "circle-color": ["get", "c"], "circle-stroke-color": "#fff", "circle-stroke-width": ["case", ["==", ["get", "sel"], 1], 4, 2.5] } });
      map.addLayer({ id: "poi-n", type: "symbol", source: "pois", filter: ["!=", ["get", "num"], ""], layout: { "text-field": ["get", "num"], "text-size": 12, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#fff" } });
      map.addLayer({ id: "poi-l", type: "symbol", source: "pois", minzoom: 11, layout: { "text-field": ["get", "lbl"], "text-size": 12, "text-font": ["Noto Sans Bold"], "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true, "text-max-width": 9 }, paint: { "text-color": "#1E1A14", "text-halo-color": "#fff", "text-halo-width": 2 } });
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
  day.items.forEach(it => { const p = byId[it.p]; if (!p || p.cat === "hotel" || p.city !== city || seen.has(p.id)) return; seen.add(p.id); out.push(Object.assign({}, p, { _n: out.length + 1, _t: it.t })); });
  return out;
}
function visiblePois() {
  const c = S.mapCity || curCity();
  if (S.filter == null) { const st = planStops(c); return st.length ? st : POI.filter(p => p.city === c && p.cat !== "hava"); }
  return POI.filter(p => p.city === c && (S.filter === "all" ? true : p.cat === S.filter));
}
function drawPOI() {
  if (!map || !mapReady) return;
  const list = visiblePois(), plan = S.filter == null && list.some(p => p._n);
  map.getSource("pois").setData(fc(list.map(p => ({ type: "Feature", properties: { id: p.id, c: p.id === selPoi ? "#C0392B" : CAT[p.cat] ? CAT[p.cat].c : "#888", num: plan ? String(p._n) : "", lbl: short(p.name), plan: plan ? 1 : 0, sel: p.id === selPoi ? 1 : 0 }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } }))));
  renderNear(list, plan);
}
function fitCity() { const l = visiblePois(); fitTo(l.concat(meHere() && cityOf(S.me) === S.mapCity ? [S.me] : []).concat([hotel(S.mapCity)]), 15); }
function renderNear(list, plan) {
  const box = $("#nearBar"), r = meHere() ? S.me : hotel(S.mapCity);
  const l = plan ? list : list.map(p => Object.assign({}, p, { _d: dist(r, p) })).sort((a, b) => a._d - b._d).slice(0, 12);
  box.innerHTML = (plan ? `<div class="nc" style="background:var(--ink);color:#fff"><b>📅 ${dLabel(tripDay().d)} planı</b><span style="color:#d8cdbb">kateqoriya seç ↑</span></div>` : "") + l.map(p => `<button class="nc" data-p="${p.id}"><b>${plan ? `<em style="background:${CAT[p.cat].c}">${p._n}</em>` : CAT[p.cat].e}${esc(short(p.name))}</b><span>${plan ? p._t : fmtKm(p._d != null ? p._d : dist(r, p))}</span></button>`).join("");
  box.hidden = !l.length; box.scrollLeft = 0;
  box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => selectPoi(b.dataset.p, true));
}
function renderFilters() {
  $("#cityChips").innerHTML = Object.entries(CITY).map(([k, c]) => `<button class="chip ${(S.mapCity || curCity()) === k ? "on" : ""}" data-city="${k}">${k === "cairo" ? "🏙" : "🏝"} ${c.az}</button>`).join("");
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
  if (!map) return; if (MK.hotel) { MK.hotel.remove(); MK.hotel = null; } const h = hotel(S.mapCity || curCity());
  const el = document.createElement("div"); el.className = "hpin"; el.textContent = "🏨"; el.onclick = ev => { ev.stopPropagation(); openPoi(byId[h.id]); };
  MK.hotel = addMk(el, h.lng, h.lat);
}
function mapFriends() {
  if (!map) return; MK.fr.forEach(m => m.remove()); MK.fr = [];
  friendsList().forEach(f => { const el = document.createElement("div"); el.className = "friend"; el.innerHTML = `<i>${esc(f.n[0])}</i>${esc(f.n)}`; el.onclick = ev => { ev.stopPropagation(); groupSheet(); }; MK.fr.push(addMk(el, f.lng, f.lat, "left")); });
}
const gPlace = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(short(p.name) + (p.city === "sharm" ? " Sharm El Sheikh" : " Cairo"))}${p.pid ? `&query_place_id=${p.pid}` : ""}`;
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
   <p class="mute" style="margin:8px 0">${esc(p.d || p.note || "")}</p>${p.pr ? `<div class="sm">🎟 ${esc(p.pr)}</div>` : ""}
   ${d != null ? `<div class="stat"><div><b>${fmtKm(d)}</b><span>məsafə</span></div><div><b>${d < 1500 ? walkMin(d) + " dəq" : "~" + carMin(d) + " dəq"}</b><span>${d < 1500 ? "piyada" : "maşınla"}</span></div></div>` : ""}
   ${TICKETS[p.id] ? `<div class="note">🎟 ${esc(TICKETS[p.id][1])}</div>` : ""}${PHOTO[p.id] ? `<div class="note">📸 ${esc(PHOTO[p.id][0])} <b>${esc(PHOTO[p.id][1])}</b></div>` : ""}
   <div class="pbtns mt"><button class="btn pri" id="pGo">🧭 Ora necə gedim?</button><button class="btn" id="pTaxi">🚕 Taksi</button>${STORIES[p.id] ? `<button class="btn" id="pTell">🔊 Hekayə</button>` : `<button class="btn" id="pTell">✨ Haqqında</button>`}
   ${TICKETS[p.id] ? `<a class="btn" href="${TICKETS[p.id][0]}" target="_blank" rel="noopener">🎟 Bilet</a>` : ""}<a class="btn" href="${gPlace(p)}" target="_blank" rel="noopener">📸 Şəkil və rəylər</a>${p.tel || p.phone ? `<a class="btn" href="tel:${esc(String(p.tel || p.phone).replace(/[^+\d]/g, ""))}">📞 Zəng</a>` : ""}</div>`);
  $("#pGo").onclick = () => routeTo(p); $("#pTaxi").onclick = () => taxiFor(p); $("#pTell").onclick = () => tellAbout(p);
}
async function routeTo(p) {
  if (!p) return; if (!map) initMap(); useTrack("route");
  const from = meHere() ? S.me : hotel(p.city || curCity());
  const fromTxt = meHere() ? "Sənin yerindən" : "Oteldən (yerin məlum deyil)";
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
   <div class="ways">${walk ? `<a href="${gDir(p, "walking")}" target="_blank" rel="noopener">🚶<b>Piyada</b><span>Google</span></a>` : ""}<a href="${uberLink(p)}" target="_blank" rel="noopener">🚕<b>Uber</b><span>${p.city === "sharm" ? "Şarmda az" : "qiymət əvvəlcədən"}</span></a><button id="rtCard">🪧<b>Sürücüyə</b><span>ərəbcə ünvan</span></button><a href="${gDir(p, "driving")}" target="_blank" rel="noopener">🗺<b>Google</b><span>naviqasiya</span></a></div>
   ${!walk && curCity() === "cairo" ? `<div class="note">Qahirədə tıxac çox olur — vaxta 15–30 dəq əlavə edin.</div>` : ""}`);
  $("#rtCard").onclick = () => driverCard(p);
}
function taxiFor(p) {
  useTrack("taxi");
  const sh = (p.city || curCity()) === "sharm";
  $("#bigBox").innerHTML = `<h3 style="font-size:21px">🚕 ${esc(short(p.name))}</h3>
   <div class="mute sm mt" style="text-align:left">${sh ? "Şarmda Uber çox vaxt yoxdur: otel resepsiyasından taksi istəyin və ya küçə taksisi ilə <b>minməzdən əvvəl qiyməti</b> razılaşdırın." : "Qahirədə ən rahatı Uber və ya Careem-dir — qiymət əvvəlcədən görünür, nağd da ödəmək olar."}</div>
   <div class="row mt"><a class="btn pri grow" href="${uberLink(p)}" target="_blank" rel="noopener">Uber</a><button class="btn grow" id="txCard">🪧 Sürücüyə göstər</button></div>
   <div class="row mt"><a class="btn grow" href="tel:${hotel(p.city).phone.replace(/[^+\d]/g, "")}">📞 Otelə zəng</a><button class="btn grow" id="txX">Bağla</button></div>
   <div class="sm mt" style="text-align:left">🗣 “Bikam əl-məşvar?” — <i>Neçəyə aparırsan?</i></div>`;
  $("#bigModal").classList.add("on"); $("#txCard").onclick = () => driverCard(p); $("#txX").onclick = closeModal;
}
function driverCard(p) {
  const ar = p.ar;
  $("#bigBox").innerHTML = `<div class="sm dim">من فضلك وديني هنا — Zəhmət olmasa məni bura aparın:</div><div class="taxi">${esc(ar || short(p.name))}</div><div style="font-size:18px;font-weight:700">${esc(short(p.name))}</div>${p.addr ? `<div class="mute">${esc(p.addr)}</div>` : ""}<div class="sm dim mt">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div><button class="btn pri wide mt" id="dcX">Oldu</button>`;
  $("#bigModal").classList.add("on"); $("#dcX").onclick = closeModal;
}
$("#hotBtn").onclick = () => { const h = hotel(S.mapCity || curCity()); mapGo(h.lat, h.lng, 15); openPoi(byId[h.id]); };
$("#grpBtn").onclick = groupSheet; $("#grpBtn").classList.toggle("on", !!S.share);
$("#meBtn").onclick = () => { if (!LS.get("locOk", false) || S.gps === "denied") return S.gps === "denied" ? locFix() : askLocation(); if (S.me && map) { const c = cityOf(S.me); if (c && c !== S.mapCity) { S.mapCity = c; renderFilters(); drawPOI(); mapHotel(); } mapGo(S.me.lat, S.me.lng, 16); } else toast("Yer axtarılır…"); };

/* ---------- 🗓 plan ---------- */
let planDay = null;
function renderPlan() {
  const days = PLAN().days, n = eNow();
  if (!planDay) planDay = tripDay().d;
  $("#dayTabs").innerHTML = days.map(d => `<button class="${d.d === planDay ? "on" : ""}" data-d="${d.d}">${d.d === n.date ? "• " : ""}${dLabel(d.d)}</button>`).join("");
  $$("#dayTabs [data-d]").forEach(b => b.onclick = () => { planDay = b.dataset.d; renderPlan(); useTrack("planday"); });
  const day = dayOf(planDay), today = planDay === n.date, nn = today ? nowNext() : {};
  const w = wxDay(day.city, day.d);
  $("#planBody").innerHTML = `<div class="dayhead"><div class="sm mute">${esc(day.w)} · ${day.city === "cairo" ? "🏙 Qahirə" : "🏝 Şarm-əl-Şeyx"}${w ? ` · ${WXC(w.c)[0]} ${w.hi}°/${w.lo}° · 🌇 ${w.ss}` : ""}</div><h2>${esc(day.title)}</h2></div>
   ${day.tip ? `<div class="tip">💡 ${esc(day.tip)}</div>` : ""}
   <ul class="tl">${day.items.map((it, i) => { const st = itemState(day.d, i), p = byId[it.p];
     return `<li class="${it.k ? "key" : ""} ${st} ${today && nn.now === i ? "now" : ""} ${today && !st && nn.now != null && i < nn.now ? "past" : ""}"><div class="t">${esc(it.tl || it.t)}</div><div><b>${esc(it.n)}${it.opt ? `<span class="opt">istəyə görə</span>` : ""}</b>${it.x ? `<div class="x2">${esc(it.x)}</div>` : ""}
       <div class="ops">${p ? `<button class="lnk" data-pmap="${p.id}">🗺 ${esc(short(p.name))}</button>` : ""}${p && STORIES[p.id] ? `<button class="lnk" data-pst="${p.id}">🔊 Hekayə</button>` : ""}
       <button class="lnk" data-st="${i}" data-v="${st === "done" ? "" : "done"}" style="color:var(--green)">${st === "done" ? "↺ geri al" : "✓ getdik"}</button><button class="lnk" data-st="${i}" data-v="${st === "skip" ? "" : "skip"}" style="color:var(--mute)">${st === "skip" ? "↺ qaytar" : "keç"}</button></div></div></li>`; }).join("")}</ul>
   ${bookingsFor(day.d)}
   <div class="row mt"><button class="btn grow" id="plBook">📅 Bilet / rezerv əlavə et</button></div>`;
  $$("[data-pmap]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.pmap, true), 300); });
  $$("[data-pst]").forEach(b => b.onclick = () => { goView("home"); renderStory(byId[b.dataset.pst]); });
  $$("[data-st]").forEach(b => b.onclick = () => markItem(day.d, +b.dataset.st, b.dataset.v));
  $("#plBook").onclick = () => bookingForm(null, day.d);
  if (today && renderPlan.lastDay !== day.d) { renderPlan.lastDay = day.d; setTimeout(() => { const li = $("#planBody .tl > li.now"); if (li) li.scrollIntoView({ block: "center" }); }, 60); }
  $$("[data-bk]").forEach(b => b.onclick = () => bookingView(BOOK.find(x => x.id === b.dataset.bk)));
}

/* ---------- 📅 bookings / tickets + reminders ---------- */
let BOOK = LS.get("book", []);
async function bookingsLoad() { try { const j = await api("bookings"); BOOK = j.bookings || []; LS.set("book", BOOK); if (j.vapid) LS.set("vapid", j.vapid); } catch (e) {} }
function bookingsFor(date) {
  const l = BOOK.filter(b => eDate(Date.parse(b.at)) === date); if (!l.length) return "";
  return `<div class="card mt"><b>🎟 Biletlər və rezervlər</b><ul class="list mt">${l.map(b => `<li data-bk="${b.id}" style="cursor:pointer"><b style="min-width:46px;color:var(--lapis)">${hhmm(b.at)}</b><div class="grow"><b>${esc(b.title)}</b><span class="s2">${esc(b.place || "")}${b.shared ? "" : " · 🔒 yalnız mən"}${b.img ? " · 📎" : ""}</span></div></li>`).join("")}</ul></div>`;
}
function bookScreen() {
  const l = BOOK.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  moreScreen("📅 Biletlər və rezervlər", `<p class="mute sm">Hamısı vaxtında xatırladılır (bildirişlər açıq olmalıdır).</p>
   <button class="btn pri wide" id="bkNew">+ Yeni bilet / rezerv</button>
   <div class="card mt"><ul class="list">${l.length ? l.map(b => `<li data-bk="${b.id}" style="cursor:pointer"><div style="min-width:62px"><b style="color:var(--lapis)">${hhmm(b.at)}</b><span class="s2">${dLabel(eDate(Date.parse(b.at)))}</span></div><div class="grow"><b>${esc(b.title)}</b><span class="s2">${esc(b.place || "")}${b.shared ? "" : " · 🔒"}${b.img ? " · 📎" : ""}</span></div></li>`).join("") : `<li class="mute sm">Hələ yoxdur.</li>`}</ul></div>`);
  $("#bkNew").onclick = () => bookingForm(null);
  $$("[data-bk]").forEach(b => b.onclick = () => bookingView(BOOK.find(x => x.id === b.dataset.bk)));
}
function bookingView(b) {
  if (!b) return;
  $("#bigBox").innerHTML = `<h3 style="font-size:21px">${esc(b.title)}</h3><div class="mute mt">${dLabel(eDate(Date.parse(b.at)))}, ${hhmm(b.at)}${b.place ? " · " + esc(b.place) : ""}</div>${b.note ? `<div class="memo">${esc(b.note)}</div>` : ""}${b.img ? `<img src="${b.img}" style="width:100%;border-radius:14px;margin-top:10px">` : ""}
   <div class="sm dim mt">⏰ ${b.lead_min >= 60 ? Math.round(b.lead_min / 60) + " saat" : b.lead_min + " dəq"} əvvəl xatırladılır · ${b.shared ? "hamı üçün" : "yalnız mən"}</div>
   <div class="row mt">${b.by === ME || ADMIN ? `<button class="btn grow" id="bvE">✎ Düzəlt</button>` : ""}<button class="btn pri grow" id="bvX">Bağla</button></div>`;
  $("#bigModal").classList.add("on"); $("#bvX").onclick = closeModal; if ($("#bvE")) $("#bvE").onclick = () => bookingForm(b);
}
function bookingForm(b, date) {
  const d0 = b ? eDate(Date.parse(b.at)) : (date || tripDay().d), t0 = b ? hhmm(b.at) : "10:00";
  $("#bigBox").innerHTML = `<h3 style="font-size:21px">${b ? "✎ Düzəlt" : "+ Bilet / rezerv"}</h3>
   <label class="fld">Nə?<input class="inp" id="bfT" value="${b ? esc(b.title) : ""}" placeholder="məs. Nil kruizi, Ras Məhəmməd turu"></label>
   <div class="row"><label class="fld grow">Gün<select class="inp" id="bfD">${PLAN().days.map(d => `<option value="${d.d}" ${d.d === d0 ? "selected" : ""}>${dLabel(d.d)}</option>`).join("")}</select></label><label class="fld grow">Saat<input class="inp" id="bfH" type="time" value="${t0}"></label></div>
   <label class="fld">Harada?<input class="inp" id="bfP" value="${b ? esc(b.place || "") : ""}" placeholder="məs. Zamalek, marina"></label>
   <label class="fld">Qeyd<textarea class="inp" id="bfN" rows="2">${b ? esc(b.note || "") : ""}</textarea></label>
   <label class="fld">Nə vaxt xatırladım?<select class="inp" id="bfL">${[[30, "30 dəq əvvəl"], [60, "1 saat əvvəl"], [120, "2 saat əvvəl"], [180, "3 saat əvvəl"], [720, "12 saat əvvəl"]].map(([v, t]) => `<option value="${v}" ${(b ? b.lead_min : 60) == v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
   <label class="sm mt" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="bfS" ${!b || b.shared ? "checked" : ""}> Hamı üçün (qrupa)</label>
   <label class="btn wide mt" style="position:relative;overflow:hidden">📎 Bilet şəkli / QR${b && b.img ? " ✓" : ""}<input type="file" accept="image/*" id="bfI" style="position:absolute;inset:0;opacity:0"></label>
   <div class="row mt"><button class="btn pri grow" id="bfOk">Yadda saxla</button>${b ? `<button class="btn" id="bfDel" style="color:var(--red)">Sil</button>` : ""}<button class="btn" id="bfX">Ləğv</button></div>`;
  $("#bigModal").classList.add("on"); let img;
  $("#bfI").onchange = async e => { const f = e.target.files[0]; if (f) { img = await shrink(f, 1400, 0.82); toast("📎 Əlavə olundu"); } };
  $("#bfX").onclick = closeModal;
  $("#bfOk").onclick = async () => {
    const row = { title: $("#bfT").value.trim(), at: atISO($("#bfD").value, $("#bfH").value || "10:00"), place: $("#bfP").value.trim(), note: $("#bfN").value.trim(), lead_min: +$("#bfL").value, shared: $("#bfS").checked };
    if (!row.title) return toast("Adını yaz"); if (img) row.img = img;
    try { const j = await api(b ? "booking.upd" : "booking.add", b ? { id: b.id, row } : { row }); BOOK = BOOK.filter(x => x.id !== j.booking.id).concat(j.booking); LS.set("book", BOOK); closeModal(); toast("✓ Yadda saxlandı — xatırladacağam"); useTrack("booking"); if (curView() === "plan") renderPlan(); else if (moreTab === "book") bookScreen(); }
    catch (e) { toast(aiErr(e)); }
  };
  if ($("#bfDel")) $("#bfDel").onclick = async () => { if (!confirm("Silinsin?")) return; try { await api("booking.del", { id: b.id }); BOOK = BOOK.filter(x => x.id !== b.id); LS.set("book", BOOK); closeModal(); if (curView() === "plan") renderPlan(); else bookScreen(); } catch (e) { toast(aiErr(e)); } };
}

/* ---------- 🔔 push ---------- */
const urlB64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, "+").replace(/_/g, "/"), r = atob(b); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
async function enablePush() {
  if (isIOS() && !isStandalone()) return alertBox("🔔 Əvvəl ana ekrana əlavə et", "iPhone bildirişləri yalnız ana ekrandan açılan tətbiqə göndərir: <b>Paylaş ⬆︎ → “Ana ekrana əlavə et”</b>, sonra ikondan aç və bu düyməni yenə bas.");
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return toast("Bu telefonda bildiriş dəstəklənmir");
  try {
    const perm = await Notification.requestPermission(); if (perm !== "granted") return alertBox("🔔 Bildirişlər bağlıdır", "Ayarlar → Bildirişlər → Misir → “İcazə ver”.");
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
  alertBox("🔔 Bildirişlər açıqdır", `Səhər brifinqi, uçuş və rezerv xatırlatmaları bu telefona gələcək.<button class="btn wide mt" id="psTest">Test bildirişi göndər</button>`);
  $("#psTest").onclick = async () => { try { const t = await api("push.test"); toast(t.sent ? "✓ Göndərildi — bir neçə saniyəyə gəlməlidir" : "Göndərilmədi — “Bildirişləri yenidən aç”", 4000); if (!t.sent) { LS.set("pushOk", false); enablePush(); } } catch (e) { toast(aiErr(e)); } };
}
function renderBell() { const n = (S.inbox || []).filter(x => x.t > LS.get("bellSeen", 0)).length; $("#bellBtn").innerHTML = "🔔" + (n ? `<i class="bdg">${n}</i>` : ""); }
$("#bellBtn").onclick = () => {
  LS.set("bellSeen", Date.now()); renderBell();
  $("#bigBox").innerHTML = `<h3 style="font-size:21px">🔔 Bildirişlər</h3>${LS.get("pushOk", false) ? "" : `<button class="btn pri wide mt" id="ibPush">🔔 Bildirişləri aç</button>`}<ul class="list mt" style="text-align:left">${(S.inbox || []).length ? S.inbox.map(x => `<li><div class="grow"><b>${esc(x.title)}</b><span class="s2" style="white-space:pre-wrap">${esc(x.body)}</span><span class="s2 dim">${dLabel(eDate(x.t))}, ${eNow(x.t).time}</span></div></li>`).join("") : `<li class="mute sm">Hələ bildiriş yoxdur.</li>`}</ul><button class="btn wide mt" id="ibX">Bağla</button>`;
  $("#bigModal").classList.add("on"); $("#ibX").onclick = closeModal; if ($("#ibPush")) $("#ibPush").onclick = () => { closeModal(); enablePush(); };
};

/* ---------- ⋯ more ---------- */
let moreTab = null;
function renderMore() {
  moreTab = null;
  const items = [["book", "📅", "Biletlər"], ["trips", "🐠", "Şarm səfərləri"], ["alb", "🖼", "Albom"], ["mem", "📔", "Xatirələr"], ["tr", "🗣", "Ərəbcə"], ["taxi", "🚕", "Taksi"], ["hotel", "🏨", "Otellər"], ["info", "ℹ️", "Vacib məlumat"], ["pack", "🧳", "Çanta"], ["sos", "🆘", "Kömək lazımdır"], ["push", "🔔", "Bildirişlər"], ["help", "❓", "Necə istifadə?"]];
  if (ADMIN) items.push(["admin", "🧪", "Admin"]);
  $("#moreBody").innerHTML = `<div class="hello"><h2>Daha çox</h2></div><div class="grid3">${items.map(([k, e, t]) => `<button class="mi" data-m="${k}"><span>${e}</span>${t}</button>`).join("")}</div>
   <div class="note" style="text-align:center;margin-top:20px">Misir Bələdçi · v${VERSION}${ME ? " · " + esc(ME) : ""}</div>`;
  $$("#moreBody [data-m]").forEach(b => b.onclick = () => openMore(b.dataset.m));
}
function moreScreen(title, html) { $("#moreBody").innerHTML = `<button class="back" id="mBack">← Geri</button><div class="hello"><h2>${title}</h2></div>${html}`; $("#mBack").onclick = renderMore; $("#v-more").scrollTop = 0; }
function openMore(k) {
  useTrack("more:" + k);
  if (k === "tr") return goView("tr");
  if (k === "taxi") { const nn = nowNext(); const it = nn.next != null ? nn.day.items[nn.next] : null; return taxiFor((it && byId[it.p]) || byId[hotel().id]); }
  if (k === "push") return pushStatus();
  if (curView() !== "more") goView("more");
  moreTab = k;
  if (k === "book") return bookScreen();
  if (k === "trips") return moreScreen("🐠 Şarm səfərləri", `<p class="mute sm">Otelin tur masasında və ya etibarlı agentlikdə sifariş edin. Qiyməti, nəyin daxil olduğunu (transfer, nahar, avadanlıq) və qayıqda neçə nəfər olacağını soruşun.</p>${TRIPS.map(t => `<div class="card mt trip"><div class="e">${t.e}</div><div class="grow"><b style="font-size:17px">${esc(t.n)}</b><div class="sm dim">⏱ ${esc(t.len)}</div><div class="mt">${esc(t.why)}</div><div class="note">💡 ${esc(t.tip)}</div>${t.p ? `<div class="row mt"><button class="btn s" data-tp="${t.p}">🗺 Xəritə</button>${STORIES[t.p] ? `<button class="btn s" data-ts="${t.p}">🔊 Hekayə</button>` : ""}<button class="btn s" data-tb="${esc(t.n)}">📅 Rezerv yaz</button></div>` : ""}</div></div>`).join("")}`), bindTrips();
  if (k === "alb") return albumScreen();
  if (k === "mem") return memScreen();
  if (k === "hotel") return moreScreen("🏨 Otellər", Object.values(HOTELS).map(h => `<div class="card mt"><b style="font-size:18px">${esc(h.name)}</b><div class="mute">${esc(h.addr)}</div><div class="sm mt">🛎 Check-in ${esc(h.ci)} · check-out ${esc(h.co)}</div><div class="sm mt">${esc(h.note)}</div><div class="row mt"><a class="btn s" href="tel:${h.phone.replace(/[^+\d]/g, "")}">📞 Zəng</a><button class="btn s" data-hd="${h.id}">🪧 Sürücüyə</button><button class="btn s" data-hm="${h.id}">🗺 Xəritə</button></div></div>`).join("")), bindHotels();
  if (k === "info") return moreScreen("ℹ️ Vacib məlumat", INFO_HTML);
  if (k === "pack") return packScreen();
  if (k === "sos") return sosScreen();
  if (k === "help") return moreScreen("❓ Necə istifadə edim?", `<div class="help">${HELP.map(([t, h]) => `<div class="card mt"><b style="font-size:17px">${t}</b><div class="mt">${h}</div></div>`).join("")}</div>`);
  if (k === "admin") return adminScreen();
}
function bindTrips() {
  $$("[data-tp]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.tp, true), 300); });
  $$("[data-ts]").forEach(b => b.onclick = () => { goView("home"); renderStory(byId[b.dataset.ts]); });
  $$("[data-tb]").forEach(b => b.onclick = () => { bookingForm(null, "2026-11-30"); setTimeout(() => { $("#bfT").value = b.dataset.tb; }, 50); });
}
function bindHotels() { $$("[data-hd]").forEach(b => b.onclick = () => driverCard(byId[b.dataset.hd])); $$("[data-hm]").forEach(b => b.onclick = () => { goView("map"); setTimeout(() => selectPoi(b.dataset.hm, true), 300); }); }
function packScreen() {
  const st = LS.get("pack." + (ME || "x"), {});
  moreScreen("🧳 Çanta siyahısı", `<div class="card"><ul class="list">${PACK.map((p, i) => `<li class="chk ${st[i] ? "on" : ""}" data-pk="${i}"><span class="bx">${st[i] ? "✓" : ""}</span><div class="grow">${esc(p)}</div></li>`).join("")}</ul></div>`);
  $$("[data-pk]").forEach(li => li.onclick = () => { st[li.dataset.pk] = !st[li.dataset.pk]; LS.set("pack." + (ME || "x"), st); packScreen(); });
}
function sosScreen() {
  const h = hotel(), loc = S.me ? `https://maps.google.com/?q=${S.me.lat.toFixed(5)},${S.me.lng.toFixed(5)}` : "";
  moreScreen("🆘 Kömək lazımdır", `<div class="card"><b>Yerimi göndər</b><div class="sm mute">Yoldaşlarına və ya Kənana: WhatsApp, Telegram, SMS…</div><button class="btn pri wide mt" id="sosShare">📍 Yerimi paylaş</button></div>
   <div class="card mt"><b>Otelə qayıt</b><div class="sm mute">${esc(h.name)}</div><div class="row mt"><button class="btn grow" id="sosTaxi">🚕 Taksi</button><button class="btn grow" id="sosCard">🪧 Sürücüyə göstər</button></div><a class="btn wide mt" href="tel:${h.phone.replace(/[^+\d]/g, "")}">📞 Otelə zəng: ${esc(h.phone)}</a></div>
   <div class="card mt"><b>Təcili nömrələr (Misir)</b><div class="row mt"><a class="btn grow" href="tel:122">👮 122 Polis</a><a class="btn grow" href="tel:123">🚑 123 Təcili</a></div><div class="row mt"><a class="btn grow" href="tel:126">🧭 126 Turist polisi</a><a class="btn grow" href="tel:180">🚒 180 Yanğın</a></div></div>
   <div class="card mt"><b>Ərəbcə</b>${PHR.filter(p => p[4] === "Təcili").map(p => `<div class="phr"><div class="grow"><b>${esc(p[0])}</b><div class="ar" style="font-size:20px">${esc(p[1])}</div></div><button class="btn s" data-sp2="${esc(p[1])}">🔊</button></div>`).join("")}</div>`);
  $("#sosShare").onclick = async () => {
    if (!S.me) { if (!LS.get("locOk", false)) askLocation(); return toast("Yer tapılır… bir az sonra yenidən bas"); }
    const txt = `📍 Mən buradayam: ${loc}`; useTrack("sos");
    if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else { try { await navigator.clipboard.writeText(txt); toast("Kopyalandı"); } catch (e) {} }
  };
  $("#sosTaxi").onclick = () => taxiFor(byId[h.id]); $("#sosCard").onclick = () => driverCard(byId[h.id]);
  $$("[data-sp2]").forEach(b => b.onclick = () => speak(b.dataset.sp2, "ar"));
}

/* ---------- 🖼 album (shared) ---------- */
async function addPhoto(thumb, name, poi) { /* a photo used for "what is this?" also goes to the shared album */ if (!ME || !thumb || thumb.length > 185000) return; try { await api("photo.add", { thumb, name, poi, ts: Date.now() }); } catch (e) {} }
async function albumScreen() {
  moreScreen("🖼 Albom", `<p class="mute sm">Hamının şəkilləri burada toplanır. 🔒 şəxsi şəkili yalnız sən görürsən.</p>
   <div class="row"><label class="btn pri grow" style="position:relative;overflow:hidden">+ Şəkil əlavə et<input type="file" accept="image/*" multiple id="alIn" style="position:absolute;inset:0;opacity:0"></label><label class="btn" style="gap:6px"><input type="checkbox" id="alPriv"> 🔒</label></div>
   <div id="alGrid" class="grid2 mt">${loading("Yüklənir…")}</div>`);
  $("#alIn").onchange = async e => {
    const files = Array.from(e.target.files || []); e.target.value = ""; if (!files.length) return;
    toast(`⏳ ${files.length} şəkil yüklənir…`, 5000);
    for (const f of files) { try { let t = await shrink(f, 1280, 0.78); if (t.length > 185000) t = await shrink(f, 1000, 0.7); await api("photo.add", { thumb: t, name: "", poi: "", ts: f.lastModified || Date.now(), priv: $("#alPriv").checked }); } catch (er) { toast("Bir şəkil yüklənmədi"); } }
    useTrack("photo"); toast("✓ Albomə əlavə olundu"); loadAlbum();
  };
  loadAlbum();
}
async function loadAlbum() {
  try { const j = await api("photos"); S.photos = j.photos || []; } catch (e) {}
  const g = $("#alGrid"); if (!g) return;
  g.innerHTML = S.photos.length ? S.photos.map(p => `<div class="stamp" data-ph="${p.id}"><img src="${p.thumb}" loading="lazy" alt=""><div><b>${esc(p.who)}</b>${p.priv ? " 🔒" : ""} · ${dLabel(eDate(p.ts))}${p.name ? `<div class="dim">${esc(short(p.name))}</div>` : ""}</div></div>`).join("") : `<div class="mute sm">Hələ şəkil yoxdur.</div>`;
  $$("[data-ph]").forEach(el => el.onclick = () => { const p = S.photos.find(x => x.id === el.dataset.ph); if (!p) return;
    $("#bigBox").innerHTML = `<img src="${p.thumb}" style="width:100%;border-radius:14px"><div class="mute mt">${esc(p.who)} · ${dLabel(eDate(p.ts))}</div><div class="row mt">${p.who === ME ? `<button class="btn grow" id="phDel" style="color:var(--red)">Sil</button>` : ""}<button class="btn pri grow" id="phX">Bağla</button></div>`;
    $("#bigModal").classList.add("on"); $("#phX").onclick = closeModal;
    if ($("#phDel")) $("#phDel").onclick = async () => { try { await api("photo.del", { id: p.id }); closeModal(); loadAlbum(); } catch (e) { toast(aiErr(e)); } }; });
}

/* ---------- 📔 memories (private per person) ---------- */
async function memScreen() {
  const days = PLAN().days, today = tripDay().d;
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
  const days = PLAN().days;
  showResult(`<h2 style="font-size:28px">Misir · 27 noyabr – 4 dekabr 2026</h2><div class="mute">${esc(ME || "")} — xatirələr</div>
   ${days.map(d => { const ns = S.notes.filter(n => n.day === d.d), ph = S.photos.filter(p => eDate(p.ts) === d.d && (p.who === ME || !p.priv)).slice(0, 6);
     return ns.length || ph.length ? `<div class="card mt"><b style="font-size:18px">${dLabel(d.d)} · ${esc(d.title)}</b>${ns.map(n => `<div class="memo">${esc(n.txt)}</div>`).join("")}${ph.length ? `<div class="grid2 mt">${ph.map(p => `<img src="${p.thumb}" style="width:100%;border-radius:10px">`).join("")}</div>` : ""}</div>` : ""; }).join("")}
   <button class="btn pri wide mt noprint" onclick="window.print()">📄 PDF kimi saxla / çap et</button>`);
}

/* ---------- 🧪 admin (Kənan's test link only) ---------- */
async function adminScreen() {
  moreScreen("🧪 Admin", `<div id="adm">${loading("Yüklənir…")}</div>`);
  try {
    const j = await api("admin.status"), by = {};
    (j.use || []).forEach(u => { by[u.who] = by[u.who] || { n: 0, last: 0 }; by[u.who].n++; by[u.who].last = Math.max(by[u.who].last, Date.parse(u.ts)); });
    $("#adm").innerHTML = `<div class="card"><b>🔔 Bildiriş abunəsi</b>${PEOPLE.map(p => `<div class="person"><b>${p}</b><span>${(j.subs || []).some(s => s.who === p) ? "✅ açıq" : "❌ yoxdur"}</span></div>`).join("")}</div>
     <div class="card mt"><b>📊 İstifadə (son 300 hadisə)</b>${PEOPLE.map(p => `<div class="person"><b>${p}</b><span class="sm">${by[p] ? by[p].n + " · son: " + ago(by[p].last) : "hələ yox"}</span></div>`).join("")}</div>
     <div class="card mt"><b>✉️ Hamıya mesaj</b><input class="inp mt" id="pmT" placeholder="Başlıq"><textarea class="inp mt" id="pmB" rows="2" placeholder="Mətn"></textarea><button class="btn pri wide mt" id="pmGo">Göndər</button></div>
     <div class="card mt"><b>⚠️ Xətalar</b><div class="sm mute">${(j.errlog || []).slice(0, 8).map(e => esc(e.t.slice(5, 16) + " " + e.op + ": " + e.err)).join("<br>") || "yoxdur"}</div></div>`;
    $("#pmGo").onclick = async () => { const title = $("#pmT").value.trim(); if (!title) return; if (!confirm("Hər üç səyahətçiyə göndərilsin?")) return; try { await api("push.send", { title, body: $("#pmB").value.trim() }); toast("✓ Göndərildi"); } catch (e) { toast(aiErr(e)); } };
  } catch (e) { $("#adm").innerHTML = `<div class="card">${esc(aiErr(e))}</div>`; }
}

/* ---------- navigation ---------- */
const curView = () => { const v = $(".view.on"); return v ? v.id.slice(2) : "home"; };
function goView(v) {
  $$(".view").forEach(x => x.classList.toggle("on", x.id === "v-" + v));
  $$("#nav button").forEach(b => b.classList.toggle("on", b.dataset.v === (v === "tr" ? "more" : v)));
  useTrack("view:" + v);
  if (v === "home") { closeResult(); renderHome(); }
  if (v === "map") { renderFilters(); initMap(); if (map) { setTimeout(() => map.resize(), 30); drawPOI(); } }
  if (v === "plan") { planDay = planDay || tripDay().d; renderPlan(); }
  if (v === "exp") renderExp();
  if (v === "more") { if (!moreTab) renderMore(); }
  if (v === "tr") { setTrTo(trTo); renderPhr($("#trIn").value); }
}
$$("#nav button").forEach(b => b.onclick = () => { if (b.dataset.v === "more" && curView() === "more") moreTab = null; if (b.dataset.v === "plan" && curView() === "plan") planDay = tripDay().d; goView(b.dataset.v); });
$$("[data-go]").forEach(b => b.onclick = () => goView(b.dataset.go));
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
function handleGo(go) { if (go === "plan") goView("plan"); else if (go === "map") goView("map"); else if (go === "exp") goView("exp"); else if (go === "book") openMore("book"); }

/* ---------- boot ---------- */
function boot2() {
  renderHome(); renderBell(); renderLoc(); sync(); bookingsLoad(); loadRates(); loadWx(); pushCheck(); autoGPS(); useTrack("open"); checkVersion();
  const m = location.search.match(/[?&]go=([a-z]+)/); if (m) { handleGo(m[1]); }
  if (/[?&](k|u)=/.test(location.search)) history.replaceState(null, "", location.pathname);
  setInterval(() => { if (!document.hidden && !userBusy()) { renderHero(); renderStrip(); } }, 60000);
}
let touchAt = 0; document.addEventListener("touchstart", () => touchAt = Date.now(), { passive: true });
const userBusy = () => Date.now() - touchAt < 4000 || typing();
(function boot() {
  S.code = readCode();
  if (!S.code || !S.u) return gate();
  $("#gate").hidden = true; boot2();
})();
