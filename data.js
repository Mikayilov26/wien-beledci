/* Misir Bələdçi — static data: places, plan, phrases, stories, info. (Plan can be updated live from the server: kv "plan".) */
const TRIP = { start: "2026-11-27", end: "2026-12-04", cairoUntil: "2026-11-30T09:00:00+02:00" };
const HOTELS = {
  cairo: { id: "hotel-cairo", name: "Pyramisa Suites Hotel", lat: 30.03783, lng: 31.21808, addr: "60 Giza St, Dokki, Giza", ar: "فندق بيراميزا سويتس، ٦٠ شارع الجيزة، الدقي", phone: "+20 2 33368000", ci: "15:00-dan", co: "12:00-dək", pid: "ChIJqekwsypHWBQRCTjcjdRb1bw", note: "Nil sahilində, Dokki. Hava limanına ~40–60 dəq, piramidalara ~35–45 dəq (tıxacdan asılı)." },
  sharm: { id: "hotel-sharm", name: "Rixos Premium Seagate", lat: 28.03819, lng: 34.43131, addr: "Nabq Bay, Sharm El Sheikh", ar: "فندق ريكسوس بريميوم سي جيت، خليج نبق، شرم الشيخ", phone: "+20 69 3710130", ci: "14:00-dan", co: "12:00-dək", pid: "ChIJa7_mBzpMUxQRwkfYrPzVG_4", note: "Ultra all-inclusive. Hava limanına ~10–15 dəq. Ekskursiyaları oteldəki tur masasından və ya etibarlı agentlikdən sifariş edin." },
};
const CITY = {
  cairo: { az: "Qahirə", lat: 30.0444, lng: 31.2357, bb: [29.7, 30.35, 30.9, 31.75] },
  sharm: { az: "Şarm-əl-Şeyx", lat: 27.95, lng: 34.36, bb: [27.6, 28.4, 34.0, 34.75] },
};
const CAT = {
  yemek: { az: "Yemək", c: "#D9435B", e: "🍽" }, qedim: { az: "Qədim Misir", c: "#C8902E", e: "🏛" }, gezinti: { az: "Gəzinti", c: "#5E9E4A", e: "🌴" },
  nil: { az: "Nil / mənzərə", c: "#2F7BD6", e: "⛵" }, deniz: { az: "Dəniz / səfər", c: "#0891B2", e: "🐠" }, dini: { az: "Məscid / kilsə", c: "#0E9F8E", e: "🕌" },
  muzey: { az: "Muzey", c: "#8B5CF6", e: "🖼" }, bazar: { az: "Bazar", c: "#E46B3C", e: "🛍" }, hava: { az: "Hava limanı", c: "#64748B", e: "✈️" },
};
// [id, name, cat, city, lat, lng, description]
const P = [
 ["pyr-khufu","Böyük Piramida (Xeops)","qedim","cairo",29.97924,31.13420,"Dünyanın yeddi möcüzəsindən bu günə qalan yeganəsi. ~4500 il əvvəl firon Xufu (Xeops) üçün tikilib."],
 ["pyr-khafre","Xefren piramidası","qedim","cairo",29.97610,31.13080,"Daha hündür yerdə durduğu üçün ən böyüyü kimi görünür. Zirvəsində orijinal üz daşları qalıb."],
 ["pyr-menkaure","Mikerin piramidası","qedim","cairo",29.97250,31.12830,"Üç böyük piramidanın ən kiçiyi. Yanında üç kiçik “kraliça piramidası” var."],
 ["sphinx","Böyük Sfinks","qedim","cairo",29.97527,31.13757,"Aslan bədənli, insan başlı nəhəng heykəl. Birbaşa qayadan yonulub."],
 ["panorama","Panorama nöqtəsi (9 piramida)","qedim","cairo",29.97233,31.12066,"Bütün piramidaların bir kadra sığdığı ən məşhur foto nöqtəsi. Plato daxilində avtobusla getmək olar."],
 ["gem","Böyük Misir Muzeyi (GEM)","muzey","cairo",29.99320,31.12444,"Dünyanın ən böyük arxeologiya muzeyi. Tutanxamonun bütün xəzinəsi bir yerdədir. Bilet yalnız onlayn, vaxt seçərək."],
 ["egmuseum","Misir Muzeyi (Təhrir)","muzey","cairo",30.04832,31.23367,"1902-ci ildən çəhrayı rəngli tarixi muzey. Otelə 10 dəqiqəlik yoldur."],
 ["citadel","Səlahəddin qalası və Məhəmməd Əli məscidi","dini","cairo",30.02905,31.25980,"Təpədəki orta əsr qalası. “Alebastr məscidi”ndən bütün Qahirə görünür."],
 ["alazhar-park","Əl-Əzhər parkı","gezinti","cairo",30.04143,31.26558,"Köhnə Qahirənin və qalanın ən gözəl mənzərəsi. Gün batımında xüsusilə gözəldir."],
 ["alazhar","Əl-Əzhər məscidi","dini","cairo",30.04573,31.26266,"970-ci ildə tikilib — dünyanın ən qədim fəaliyyət göstərən universitetlərindən biri buradadır."],
 ["khan","Xan əl-Xəlili bazarı","bazar","cairo",30.04774,31.26225,"1382-ci ildən tarixi bazar: fənərlər, ədviyyat, ətir, misgərlik. Bazarlıq məcburidir."],
 ["muizz","Əl-Müizz küçəsi","gezinti","cairo",30.05093,31.26157,"Orta əsr İslam memarlığının açıq səma altında muzeyi. Axşam işıqlarında çox gözəldir."],
 ["fishawy","Əl-Fişavi kafesi","yemek","cairo",30.04743,31.26234,"250 illik məşhur çayxana. Diqqət: sifarişdən əvvəl qiyməti soruşun, hesabı yoxlayın."],
 ["hanging","Asma kilsə (Köhnə Qahirə)","dini","cairo",30.00524,31.23017,"Roma qalasının darvazası üzərində tikilmiş qədim kopt kilsəsi. Giriş pulsuzdur."],
 ["cairotower","Qahirə qülləsi","nil","cairo",30.04652,31.22430,"187 m-lik qüllə. Nil və şəhərin 360° mənzərəsi; aydın havada piramidalar da görünür."],
 ["felucca","Felukka gəzintisi (Nil sahili)","nil","cairo",30.03894,31.23213,"Ağ yelkənli ənənəvi Nil qayığı. 1 saatlıq gəzinti; qiyməti minməzdən əvvəl razılaşdırın."],
 ["nilemaxim","Nile Maxim — Nil üzərində şam yeməyi","nil","cairo",30.05686,31.22632,"Musiqi, təndirə (fırlanan rəqs) və şou ilə 2 saatlıq Nil kruizi. Əvvəlcədən rezerv edin."],
 ["ninepyr","9 Pyramids Lounge (piramida mənzərəli)","yemek","cairo",29.96778,31.13192,"Platonun içində, piramida mənzərəli kafe-restoran. 09:00–15:30 açıqdır."],
 ["koshary","Koshary Abou Tarek","yemek","cairo",30.05009,31.23793,"Misirin milli yeməyi koşari üçün ən məşhur yer. Sadə, ucuz və çox dadlı."],
 ["zooba","Zööba (Zamalek)","yemek","cairo",30.06107,31.21931,"Müasir Misir küçə yeməkləri: taameya (falafel), koşari, təzə şirələr."],
 ["pyr139","139 Pyramids Lounge (piramida mənzərəli)","yemek","cairo",29.97697,31.14409,"Sfinks girişinin yanında, damdan piramidaların gözəl mənzərəsi. Misir yeməkləri, qril; axşam piramidalar işıqlı görünür."],
 ["mazmazza","Mazmazza (plato içində)","yemek","cairo",29.97629,31.12494,"Platonun içində, piramida mənzərəli müasir Misir mətbəxi. Axşam yeməyi üçün rezerv məcburidir."],
 ["zeeyara","Zeeyara (Əl-Müizz, dam restoranı)","yemek","cairo",30.05217,31.26188,"Əl-Müizz küçəsində damda yerli Misir yeməkləri, təndir çörəyi. Rezerv tövsiyə olunur."],
 ["mahfouz","Nəcib Məhfuz kafesi (Xan əl-Xəlili)","yemek","cairo",30.04806,31.26162,"Bazarın içində sakit, gözəl bəzədilmiş restoran-kafe. Səs-küydən dincəlmək üçün."],
 ["saqqara","Səqqarə — Coser piramidası","qedim","cairo",29.87128,31.21650,"Dünyanın ən qədim pilləli piramidası (~4700 il). Gizədən ~40 dəq. Vaxt olarsa."],
 ["cai","Qahirə hava limanı (CAI)","hava","cairo",30.11200,31.40000,"Beynəlxalq hava limanı. Daxili uçuşlar adətən Terminal 3/2-dən olur — biletdə yoxlayın."],
 // Sharm
 ["oldmarket","Köhnə bazar (Old Market)","bazar","sharm",27.86555,34.29417,"Şarmın ən canlı yeri: suvenir, ədviyyat, şirniyyat. Axşam gedin, mütləq bazarlıq edin."],
 ["sahaba","Əs-Səhabə məscidi","dini","sharm",27.86642,34.29524,"2017-ci ildə açılmış möhtəşəm məscid. Qadınlar üçün abaya girişdə verilir."],
 ["cathedral","Səmavi kafedral (kopt kilsəsi)","dini","sharm",27.88806,34.29541,"İçi tamamilə əl ilə çəkilmiş rəsmlərlə bəzədilib. Giriş pulsuzdur."],
 ["soho","SOHO Square","gezinti","sharm",27.96249,34.39374,"Rəqs edən fəvvarə şousu, buz meydançası, kafe və mağazalar. Axşam gedin. Otelə ~15 dəq."],
 ["naama","Naama Bay sahil yolu","gezinti","sharm",27.91400,34.33000,"Şarmın mərkəzi: dəniz kənarı gəzinti yolu, restoranlar, kafelər."],
 ["farsha","Farsha Mountain Lounge","yemek","sharm",27.84968,34.30759,"Qayalar üzərində fənərli məşhur kafe, gün batımı mənzərəsi. Axşamlar növbə uzun olur — tez gedin."],
 ["sobhy","Sobhy Kaber (Səhabə mənzərəli dam)","yemek","sharm",27.86630,34.29678,"Köhnə bazarda, damından Səhabə məscidi və bazar görünür. Böyük porsiyalar, Misir qrili, sərfəli qiymət."],
 ["hossieny","El Hossieny (qril)","yemek","sharm",27.86719,34.29338,"Köhnə bazarda məşhur qril restoranı: kofta, kabab, dolma."],
 ["mahony","Mahony (dəniz məhsulları, Naama Bay)","yemek","sharm",27.91140,34.32124,"Naama Bay-də çox bəyənilən balıq restoranı. Balığı özünüz seçirsiniz."],
 ["masrien","El Masrien (Misir mətbəxi, Naama Bay)","yemek","sharm",27.91062,34.32302,"Ənənəvi Misir yeməkləri, gecə-gündüz açıqdır. Hesabı yoxlayın — sifariş etmədiyiniz salatı silsinlər."],
 ["museum-sharm","Şarm-əl-Şeyx muzeyi","muzey","sharm",27.93233,34.34574,"Kiçik amma gözəl qədim Misir muzeyi. 10:00–13:00 və 17:00–23:00 açıqdır."],
 ["rasmohammed","Ras Məhəmməd milli parkı","deniz","sharm",27.79376,34.17804,"Misirin ilk milli parkı. Dünyanın ən gözəl mərcan riflərindən. Qayıqla tam günlük səfər."],
 ["tiran","Tiran rifləri (qayıq səfəri)","deniz","sharm",27.95000,34.55000,"Tiran boğazındakı məşhur riflər — snorkel və dəniz mənzərəsi üçün qayıq səfəri."],
 ["nabq","Nəbq qoruğu (manqrov meşəsi)","gezinti","sharm",28.12071,34.44183,"Sinayın ən böyük manqrov meşəsi, qum təpələri, bədəvi düşərgələri. Otelə ən yaxın təbiət."],
 ["ssh","Şarm hava limanı (SSH)","hava","sharm",27.98060,34.38346,"Otelə ~10–15 dəqiqə."],
];
// extra: pid = Google place id, h = hours (string or Mon..Sun array; null = closed), pr = price note, free
const EX = {
 "pyr-khufu": { pid: "ChIJGymPrIdFWBQRJCSloj8vDIE", h: "07:00-17:00", pr: "Plato bileti ~700 EGP · içəri giriş ayrıca bilet" },
 sphinx: { pid: "ChIJeamuo2JPWBQRqb1mQKbw08k", h: "07:00-16:00", pr: "Plato biletinə daxildir" },
 panorama: { pid: "ChIJh7jPn4NPWBQRmSIMtoZjuTQ", h: "08:00-17:00", pr: "Plato biletinə daxildir" },
 gem: { pid: "ChIJ0YpKmDRFWBQRGibsxFtMdkU", h: ["09:00-18:00","09:00-18:00","09:00-21:00","09:00-18:00","09:00-18:00","09:00-21:00","09:00-18:00"], pr: "Xarici böyük ~1 830 EGP (1 noyabrdan) · yalnız onlayn, vaxt seçərək" },
 egmuseum: { pid: "ChIJKfCtck2xWBQR5L_ttrv5OJo", h: "09:00-17:00" },
 citadel: { pid: "ChIJn1b3gKpAWBQRbsg1WfPe1NA", h: "08:00-17:00" },
 "alazhar-park": { pid: "ChIJcdNCwlg_WBQRsqBpd7z8tbQ", h: "09:00-22:00" },
 khan: { pid: "ChIJD1gOLOtAWBQREX0CYeTgYRc", h: "11:00-23:00" },
 muizz: { pid: "ChIJIbGLO55AWBQRUPFbip1Ic5M", free: 1 },
 fishawy: { pid: "ChIJGbglAGA_WBQR0Ykz7VIRwq8", h: "12:30-01:00" },
 hanging: { pid: "ChIJn3WoRhBHWBQRuhsCgung4tQ", h: "09:00-16:00", free: 1 },
 cairotower: { pid: "ChIJpVgdqJpAWBQR_tZY0ny_5mw", h: "09:00-23:00" },
 nilemaxim: { pid: "ChIJi4buBtxAWBQR1xXk0KoihM8", tel: "+20 12 27388888" },
 ninepyr: { pid: "ChIJt7RfVHRPWBQRrZjkdi-4l1M", h: "09:00-15:30", tel: "+20 12 12299999" },
 koshary: { pid: "ChIJPRFR2cBAWBQRVzGtipOF0Dw", h: "07:00-01:00" },
 zooba: { pid: "ChIJ1QVQreFAWBQRpvyKGd13Dmg", h: "08:00-23:59" },
 oldmarket: { pid: "ChIJa-E1Hy46UxQRRJIer96S6Qo", free: 1 },
 sahaba: { pid: "ChIJSVTNrS86UxQRsvjUALKtRF0", h: "10:00-22:00", free: 1 },
 cathedral: { pid: "ChIJ2QNrIb85UxQROf85YfJfmOI", free: 1 },
 soho: { pid: "ChIJ-SUwp5hJUxQR13GK4yhFy-Q", h: "13:00-03:00", free: 1 },
 farsha: { pid: "ChIJnSTrOz46UxQRUCvBd_dzKWU", h: "11:00-01:00" },
 "museum-sharm": { pid: "ChIJY5_p7Z03UxQRYExafv8eQOY" },
 rasmohammed: { pid: "ChIJjaZakvEjUxQRRZNUw4HthtI" },
 nabq: { pid: "ChIJDzm8TMhTUxQRyVJlc3UEoNY" },
 pyr139: { pid: "ChIJ1dJt_-ZFWBQRkOyqgVRS8g0", h: "07:00-01:00", tel: "+20 10 93092222" },
 mazmazza: { pid: "ChIJnZ418pVPWBQRjZpBpuVj7y4", h: "08:00-23:00", tel: "+20 10 40667332" },
 zeeyara: { pid: "ChIJu7w5ZCxBWBQRu1qGUsu_cb8", h: "07:00-01:00", tel: "+20 10 22338401" },
 mahfouz: { pid: "ChIJd_AS459AWBQRgz8bhEbXjgM", h: "10:00-24:00" },
 sobhy: { pid: "ChIJ78qzDwk7UxQRFQMhuB_cHeQ", h: "12:00-02:00", tel: "+20 11 01107541" },
 hossieny: { pid: "ChIJ1zelxS86UxQRPiTnD_ovrFA", h: "12:30-02:00", tel: "+20 12 77240350" },
 mahony: { pid: "ChIJaYihni04UxQRj03fFSZgnXI", h: "12:00-24:00", tel: "+20 11 00100031" },
 masrien: { pid: "ChIJL4o1VCw4UxQRVw0Rbdrivro", h: "00:00-24:00" },
 ssh: { pid: "ChIJ9dN6VgxJUxQRbe0t-lw5ydc" },
};
const AR = {
 "pyr-khufu": "الهرم الأكبر، هضبة الأهرامات، الجيزة", "pyr-khafre": "أهرامات الجيزة", "pyr-menkaure": "أهرامات الجيزة", sphinx: "أبو الهول، الجيزة", panorama: "البانوراما، هضبة الأهرامات",
 gem: "المتحف المصري الكبير", egmuseum: "المتحف المصري، ميدان التحرير", citadel: "قلعة صلاح الدين - مسجد محمد علي", "alazhar-park": "حديقة الأزهر", alazhar: "الجامع الأزهر",
 khan: "خان الخليلي", muizz: "شارع المعز", fishawy: "مقهى الفيشاوي، خان الخليلي", hanging: "الكنيسة المعلقة، مصر القديمة", cairotower: "برج القاهرة، الزمالك",
 felucca: "مرسى الفلوكة، كورنيش النيل، جاردن سيتي", nilemaxim: "مركب نايل ماكسيم، الزمالك", ninepyr: "ناين بيراميدز لاونج، هضبة الأهرامات", koshary: "كشري أبو طارق، وسط البلد", zooba: "زووبا، الزمالك",
 pyr139: "١٣٩ بيراميدز لاونج، نزلة السمان", mazmazza: "مزمزة، هضبة الأهرامات", zeeyara: "مطعم زيارة، شارع المعز", mahfouz: "مقهى نجيب محفوظ، خان الخليلي",
 saqqara: "هرم زوسر، سقارة", cai: "مطار القاهرة الدولي", oldmarket: "السوق القديم، شرم الشيخ", sahaba: "مسجد الصحابة، شرم الشيخ", cathedral: "الكاتدرائية السماوية، شرم الشيخ",
 soho: "سوهو سكوير، شرم الشيخ", naama: "خليج نعمة، شرم الشيخ", farsha: "فرشة كافيه، شرم الشيخ", "museum-sharm": "متحف شرم الشيخ", rasmohammed: "محمية رأس محمد", nabq: "محمية نبق",
 ssh: "مطار شرم الشيخ الدولي", sobhy: "مطعم صبحي كابر، السوق القديم، شرم الشيخ", hossieny: "مطعم الحسيني، السوق القديم، شرم الشيخ", mahony: "مطعم ماهوني، خليج نعمة", masrien: "مطعم المصريين، خليج نعمة",
};
const POI = P.map(a => Object.assign({ id: a[0], name: a[1], cat: a[2], city: a[3], lat: a[4], lng: a[5], d: a[6], ar: AR[a[0]] }, EX[a[0]] || {}));
const byId = Object.fromEntries(POI.map(p => [p.id, p]));
Object.values(HOTELS).forEach(h => { byId[h.id] = Object.assign({ cat: "hotel", city: h.id === "hotel-cairo" ? "cairo" : "sharm", d: h.addr }, h); });

// ---------- the plan (gəzinti əsasdır). item: t = time, n = what, x = details, p = place id, k = key moment (fixed time), opt = optional ----------
const PLAN0 = { v: 4, days: [
 { d: "2026-11-27", city: "cairo", t: "27 noyabr", w: "Cümə", title: "Yola düşmə və Qahirəyə gəliş", brief: "07:30", tip: "Ciddədə 2 saat 25 dəq tranzit — tranzit zonasından çıxmayın. Viza üçün nağd dollar hazır saxlayın.", items: [
  { t: "11:00", tl: "13:00", n: "Bakı → Ciddə uçuşu", x: "Heydər Əliyev aeroportu, Bakı vaxtı ilə 13:00. Ciddəyə yerli vaxtla 16:35-də enirsiniz.", k: 1 },
  { t: "15:35", tl: "16:35", n: "Ciddədə tranzit (2 s 25 dəq)", x: "Saatlar Ciddə vaxtıdır. Pasport nəzarətindən keçmədən tranzit zonasında qalın. Növbəti uçuş 19:00-da.", k: 1 },
  { t: "18:00", tl: "19:00", n: "Ciddə → Qahirə uçuşu", x: "Ciddə vaxtı ilə 19:00. Qahirəyə 20:30-da (Misir vaxtı) enirsiniz. Misir Bakıdan 2 saat geridir.", k: 1, p: "cai" },
  { t: "20:30", n: "Qahirə: viza, pul, SIM-kart", x: "Pasport nəzarətindən əvvəl “Visa on arrival” — bank köşkündə viza markası alınır (adətən 25 $, nağd). Gəliş zalında Vodafone/Orange SIM-kart və pul dəyişmə var. Kartla ödənişdə həmişə EGP seçin.", p: "cai" },
  { t: "21:30", n: "Hava limanı → Pyramisa (taksi ~45 dəq)", x: "Ən rahatı Uber və ya Careem-dir (qiymət əvvəlcədən görünür). Küçə taksisinə minməyin. Sürücüyə “🪧 Sürücüyə göstər” kartını göstərin.", p: "hotel-cairo" },
  { t: "22:30", n: "Otelə yerləşmə və yüngül şam yeməyi", x: "Oteldə və ya otaq servisi. Sabah 07:15 səhər yeməyi, 08:00 piramidalara çıxış.", p: "hotel-cairo" },
 ]},
 { d: "2026-11-28", city: "cairo", t: "28 noyabr", w: "Şənbə", title: "Piramidalar və Böyük Misir Muzeyi", brief: "07:00", tip: "Rahat ayaqqabı, günəş eynəyi, papaq və su götürün. Dəvə və at sahibləri ilə qiyməti əvvəlcədən razılaşdırın.", items: [
  { t: "07:15", n: "Səhər yeməyi", x: "Oteldə bufet.", p: "hotel-cairo" },
  { t: "08:00", n: "Otel → Gizə platosu (Uber ~40 dəq)", x: "Yeni əsas giriş Fayum yolundakı “Great Gate”-dir (köhnə Mena House girişi bağlıdır). Plato daxilində elektrik avtobuslar gəzdirir.", p: "pyr-khufu" },
  { t: "08:45", n: "Böyük Piramida (Xeops)", x: "Səhər tez gəlmək ən yaxşısıdır — həm sərin, həm sakit. İçəri girmək ayrıca biletdir: dar və isti dəhlizdir, klaustrofobiyası olan girməsin.", p: "pyr-khufu", k: 1 },
  { t: "10:00", n: "Panorama nöqtəsi — 9 piramida bir kadrda", x: "Ən gözəl ümumi foto buradadır. Platonun avtobusu ilə gedin.", p: "panorama" },
  { t: "11:00", n: "Böyük Sfinks və Vadi məbədi", x: "Sfinksin “öpüşmə” fotosu üçün sol tərəfdəki terrasdan çəkin.", p: "sphinx" },
  { t: "12:15", n: "Nahar: 9 Pyramids Lounge", x: "Piramida mənzərəli restoran, platonun içindədir (15:30-dək açıqdır). Alternativ: Mazmazza (plato içində) və ya platodan çıxanda 139 Pyramids Lounge.", p: "ninepyr" },
  { t: "14:00", n: "Böyük Misir Muzeyi (GEM)", x: "Platodan ~5–10 dəq taksi. Bilet yalnız onlayn və vaxtlıdır — əvvəlcədən alın. Şənbə 21:00-dək açıqdır. Mütləq: Böyük pilləkən, II Ramzesin 11 m-lik heykəli, Tutanxamon qalereyaları, Xufu günəş qayığı.", p: "gem", k: 1 },
  { t: "18:30", n: "Muzeydən otelə (Uber ~40 dəq)", x: "Axşam tıxac ola bilər.", p: "hotel-cairo" },
  { t: "19:30", n: "Şam yeməyi və istirahət", x: "Yorğun gün olacaq. Oteldə və ya yaxında. Dadmaq üçün: Zööba (Zamalek, ~10 dəq taksi).", p: "zooba", opt: 1 },
 ]},
 { d: "2026-11-29", city: "cairo", t: "29 noyabr", w: "Bazar", title: "İslam Qahirəsi, bazar və Nil", brief: "07:30", tip: "Məscidlər üçün qadınlar baş örtüyü və uzun qol geyinsin. Sabah səhər 06:00-da hava limanına çıxış — çamadanları axşamdan yığın.", items: [
  { t: "08:00", n: "Səhər yeməyi", x: "", p: "hotel-cairo" },
  { t: "09:00", n: "Səlahəddin qalası və Məhəmməd Əli məscidi", x: "Otel → qala Uber ~25 dəq. Qalanın terrasından bütün Qahirə görünür. Məscidə girəndə ayaqqabı çıxarılır.", p: "citadel", k: 1 },
  { t: "11:30", n: "Əl-Əzhər məscidi", x: "Qaladan taksi ~10 dəq. Dünyanın ən qədim universitet-məscidlərindən.", p: "alazhar" },
  { t: "12:15", n: "Xan əl-Xəlili bazarı", x: "Fənər, ətir, ədviyyat, suvenir. Qiymətin yarısından başlayın — bazarlıq normaldır. Çanta və telefonu önünüzdə saxlayın.", p: "khan" },
  { t: "13:30", n: "Əl-Müizz küçəsi və nahar", x: "Orta əsr məscid və mədrəsələr küçəsi. Nahar: Zeeyara (küçənin üstündə dam restoranı) və ya bazarın içindəki Nəcib Məhfuz kafesi. Əl-Fişavidə çay içsəniz, qiyməti əvvəlcə soruşun.", p: "zeeyara" },
  { t: "15:30", n: "Otelə qayıdış və istirahət", x: "Bazar → otel Uber ~30 dəq.", p: "hotel-cairo" },
  { t: "16:15", n: "Gün batımında felukka (Nil)", x: "Gün ~16:55-də batır. Garden City/Dokki sahilində felukka sahibləri olur; 1 saat üçün qiyməti minməzdən əvvəl razılaşdırın (qayıq başına).", p: "felucca", k: 1 },
  { t: "17:45", n: "Qahirə qülləsi — gecə mənzərəsi", x: "Felukkadan taksi ~10 dəq. Axşam növbə ola bilər.", p: "cairotower", opt: 1 },
  { t: "19:30", n: "Nil üzərində şam yeməyi — Nile Maxim", x: "Musiqi və şou ilə 2 saatlıq kruiz, Zamalekdən. Əvvəlcədən rezerv edin. Sonra otelə ~15 dəq.", p: "nilemaxim", k: 1 },
  { t: "22:00", n: "Otel, çamadanlar", x: "Sabah 05:30 qalxırıq, 06:00 çıxış. Resepsiyadan “səhər yeməyi qutusu” (breakfast box) istəyin.", p: "hotel-cairo" },
 ]},
 { d: "2026-11-30", city: "sharm", t: "30 noyabr", w: "Bazar ertəsi", title: "Şarm-əl-Şeyxə uçuş", brief: "05:15", tip: "Daxili uçuş — 2 saat əvvəl hava limanında olun. Şarmda Uber adətən işləmir: oteldən taksi və ya transfer.", items: [
  { t: "05:30", n: "Qalxma, check-out", x: "Otaq kartlarını qaytarın, breakfast box götürün.", p: "hotel-cairo" },
  { t: "06:00", n: "Otel → Qahirə hava limanı (Uber ~40 dəq)", x: "Səhər tezdən yollar boş olur.", p: "cai", k: 1 },
  { t: "09:05", n: "Qahirə → Şarm-əl-Şeyx uçuşu", x: "Şarma 10:05-də enirsiniz.", p: "cai", k: 1 },
  { t: "10:30", n: "Hava limanı → Rixos Premium Seagate (~15 dəq)", x: "Oteldən transfer və ya hava limanı taksisi — qiyməti minməzdən əvvəl razılaşdırın.", p: "hotel-sharm" },
  { t: "11:00", n: "Otel: çantalar, çimərlik, nahar", x: "Rəsmi check-in 14:00-dandır, amma ultra all-inclusive xidmətlərdən dərhal istifadə etmək olur. Otelin rifində snorkel üçün rif ayaqqabısı geyinin.", p: "hotel-sharm" },
  { t: "15:00", n: "Tur masası: səfərləri sifariş edin", x: "Sabahkı Ras Məhəmməd qayıq səfərini və 3 dekabr səhra safarisini bu gün rezerv edin. “✨ Səfərlər” bölməsində müqayisə edin.", p: "hotel-sharm", k: 1 },
  { t: "19:30", n: "SOHO Square — rəqs edən fəvvarələr", x: "Oteldən taksi ~15 dəq. Fəvvarə şousu axşamlar olur; kafe, buz meydançası, mağazalar.", p: "soho", opt: 1 },
 ]},
 { d: "2026-12-01", city: "sharm", t: "1 dekabr", w: "Çərşənbə axşamı", title: "Ras Məhəmməd — dəniz günü", brief: "06:30", tip: "Günəş kremi (rifə zərərsiz), dəsmal, pasport surəti götürün. Mərcanlara toxunmayın.", items: [
  { t: "07:00", n: "Səhər yeməyi", x: "", p: "hotel-sharm" },
  { t: "07:30", n: "Transfer → marina (tur şirkəti götürür)", x: "Dəqiq vaxtı tur masası deyəcək — “📅 Rezervlər”ə əlavə edin ki, xatırladım.", p: "hotel-sharm", k: 1 },
  { t: "09:00", n: "Ras Məhəmməd: 2–3 snorkel dayanacağı", x: "Qayıqda nahar daxildir. Üzə bilməyənlər üçün xilasedici jilet istəyin. Ağ ada (White Island) dayanacağı ola bilər.", p: "rasmohammed", k: 1 },
  { t: "16:00", n: "Otelə qayıdış, spa / hamam", x: "", p: "hotel-sharm" },
  { t: "19:30", n: "Oteldə à la carte şam yeməyi", x: "Rixos restoranlarında yer üçün əvvəlcədən yazılmaq lazım ola bilər — resepsiyada soruşun.", p: "hotel-sharm", opt: 1 },
 ]},
 { d: "2026-12-02", city: "sharm", t: "2 dekabr", w: "Çərşənbə", title: "Şarm şəhəri: məscid, kafedral, köhnə bazar", brief: "08:00", tip: "Məscid üçün qadınlara abaya girişdə verilir. Bazar axşam canlanır.", items: [
  { t: "08:30", n: "Səhər: çimərlik və hovuz", x: "", p: "hotel-sharm" },
  { t: "15:30", n: "Otel → Səmavi kafedral (taksi ~30 dəq)", x: "İçi əl ilə çəkilmiş rəsmlərlə doludur.", p: "cathedral", k: 1 },
  { t: "16:30", n: "Əs-Səhabə məscidi", x: "Gün batımı və işıqlar yananda ən gözəldir.", p: "sahaba", k: 1 },
  { t: "17:15", n: "Köhnə bazar (Old Market)", x: "Suvenir, ədviyyat, xurma, ətir. Bir neçə dükanda qiyməti müqayisə edin, bazarlıq edin.", p: "oldmarket" },
  { t: "19:00", n: "Şam yeməyi: Sobhy Kaber (Səhabə mənzərəli dam)", x: "Köhnə bazarda, sərfəli Misir qrili. Alternativ: El Hossieny (qril) və ya gün batımı üçün Farsha kafesi (növbə uzun olur).", p: "sobhy", opt: 1 },
  { t: "21:00", n: "Otelə qayıdış (taksi ~30 dəq)", x: "", p: "hotel-sharm" },
 ]},
 { d: "2026-12-03", city: "sharm", t: "3 dekabr", w: "Cümə axşamı", title: "Səhra safarisi və bədəvi şam yeməyi", brief: "08:00", tip: "Səhrada axşam sərin olur — nazik gödəkçə götürün. Sabah 07:45-də hava limanına çıxış: çamadanları bu axşam yığın.", items: [
  { t: "08:30", n: "Səhər: istirahət, çimərlik, spa", x: "Son tam dəniz günü.", p: "hotel-sharm" },
  { t: "14:30", n: "Səhra safarisi (kvadrosikl / dəvə)", x: "Tur şirkəti oteldən götürür. Gün batımını səhrada izləyin.", p: "nabq", k: 1 },
  { t: "17:00", n: "Bədəvi düşərgəsi: çay, çörək, şam yeməyi", x: "Çox vaxt ulduz müşahidəsi də olur.", p: "nabq" },
  { t: "20:30", n: "Otelə qayıdış və çamadanlar", x: "Sabah 07:15 səhər yeməyi, 07:45 çıxış.", p: "hotel-sharm" },
 ]},
 { d: "2026-12-04", city: "sharm", t: "4 dekabr", w: "Cümə", title: "Misirlə vidalaşma → İstanbul", brief: "06:30", tip: "Beynəlxalq uçuş: ən gec 2,5 saat əvvəl hava limanında olun.", items: [
  { t: "07:00", n: "Səhər yeməyi və check-out", x: "", p: "hotel-sharm" },
  { t: "07:45", n: "Otel → Şarm hava limanı (~15 dəq)", x: "", p: "ssh", k: 1 },
  { t: "10:50", n: "Şarm → İstanbul (Sabiha Gökçen) uçuşu", x: "İstanbula 14:35-də enirsiniz. Misir səfəri bitdi — xatirələrinizi yazmağı unutmayın 💛", p: "ssh", k: 1 },
 ]},
]};

// Sharm excursions (book at the hotel's tour desk or a trusted agency — compare, ask what is included)
const TRIPS = [
  { e: "🐠", n: "Ras Məhəmməd — qayıqla", len: "Tam gün (~8 saat)", why: "Ən məşhur snorkel səfəri: mərcan divarları, rəngli balıqlar, çox vaxt Ağ ada.", tip: "Qayığın nə qədər adam götürdüyünü soruşun — kiçik qayıq daha rahatdır. Nahar və avadanlıq daxil olmalıdır.", p: "rasmohammed" },
  { e: "🏝", n: "Tiran rifləri — qayıqla", len: "Tam gün", why: "Tiran boğazının 4 məşhur rifi; Ras Məhəmmədə alternativ.", tip: "Dəniz dalğalı ola bilər — dəniz tutmasına həssas olanlar dərman götürsün.", p: "tiran" },
  { e: "🏜", n: "Səhra safarisi + bədəvi şam yeməyi", len: "Günorta–axşam (~5 saat)", why: "Kvadrosikl və ya dəvə, gün batımı, bədəvi çayı və şam yeməyi, ulduzlar.", tip: "Toz olur — şərf və gün eynəyi. Kvadrosikl sürmək istəməyənlər cip ilə gedə bilər.", p: "nabq" },
  { e: "🚤", n: "Şüşə dibli qayıq / yarımsualtı", len: "2–3 saat", why: "Üzə bilməyənlər üçün: rifi və balıqları quru qalaraq görmək.", tip: "Səhər saatları dəniz sakit olur.", p: "naama" },
  { e: "🌄", n: "Musa dağı və Müqəddəs Ketrin monastırı", len: "Gecə (~12–14 saat)", why: "Gecə dağa çıxıb gün doğuşunu izləmək, dünyanın ən qədim fəaliyyətdə olan monastırlarından biri.", tip: "Çox yorucudur və dekabrda zirvədə gecə çox soyuq olur (0°C ətrafı). Yalnız güclü olanlar üçün.", p: null },
  { e: "🏙", n: "Şarm şəhər turu", len: "Yarım gün", why: "Səhabə məscidi, Səmavi kafedral, Köhnə bazar, Naama Bay — bir dəfəyə.", tip: "Bunu taksi ilə özünüz də edə bilərsiniz (2 dekabr planına baxın).", p: "sahaba" },
];

// ---------- Arabic (Egyptian) phrases: [az, arabic, pronunciation (az letters), search words, group] ----------
const PHR = [
 ["Salam","السلام عليكم","əs-səlamu əleykum","salam","Ümumi"],
 ["Salam (cavab)","وعليكم السلام","və əleykum əs-salam","salam cavab","Ümumi"],
 ["Sabahınız xeyir","صباح الخير","sabah əl-xeyr","səhər","Ümumi"],
 ["Axşamınız xeyir","مساء الخير","məsa əl-xeyr","axşam","Ümumi"],
 ["Təşəkkür edirəm","شكراً","şukran","sağ ol təşəkkür","Ümumi"],
 ["Zəhmət olmasa","من فضلك","min fadlak (kişiyə) / min fadlik (qadına)","zəhmət xahiş","Ümumi"],
 ["Bəli / Xeyr","أيوه / لا","eyva / la","hə yox","Ümumi"],
 ["Lazım deyil, sağ olun","لا شكراً","la, şukran","yox istəmirəm satıcı","Ümumi"],
 ["Bağışlayın","لو سمحت","lav səməht","üzr bağışla","Ümumi"],
 ["İngiliscə danışırsınız?","بتتكلم إنجليزي؟","bititkəllim ingilizi?","ingilis dil","Ümumi"],
 ["Başa düşmədim","مش فاهم","miş fahim","anlamadım","Ümumi"],
 ["Problem yoxdur","مفيش مشكلة","mafiş muşkilə","problem","Ümumi"],
 ["Bu neçəyədir?","بكام ده؟","bikam da?","qiymət neçə pul","Bazar"],
 ["Çox bahadır!","غالي أوي!","ğali ovi!","baha","Bazar"],
 ["Son qiymət nədir?","آخر سعر كام؟","axir sir kam?","son qiymət endirim","Bazar"],
 ["Endirim edin","اعملي خصم","ə'milli xasm","endirim","Bazar"],
 ["Sadəcə baxıram","بتفرج بس","bətfərrəg bəs","baxıram","Bazar"],
 ["Kartla ödəmək olar?","ممكن أدفع بالكارت؟","mumkin ədfə' bil-kart?","kart ödəmə","Bazar"],
 ["Pul qalığını verin","الباقي من فضلك","əl-baqi min fadlak","qalıq pul","Bazar"],
 ["Menyu, zəhmət olmasa","المنيو من فضلك","əl-menyu min fadlak","menyu","Restoran"],
 ["Hesab, zəhmət olmasa","الحساب من فضلك","əl-hisab min fadlak","hesab çek","Restoran"],
 ["Donuz əti yoxdur, eləmi?","مفيش لحم خنزير؟","mafiş ləhm xınzir?","donuz","Restoran"],
 ["Acı olmasın","من غير شطة","min ğeyr şattə","acı istiot","Restoran"],
 ["Su (qazsız)","مية معدنية","mayyə mə'dəniyyə","su","Restoran"],
 ["Çay / qəhvə","شاي / قهوة","şay / ahva","çay qəhvə","Restoran"],
 ["Çox dadlı idi!","جميل جداً! تسلم إيدك","gəmil giddən! tislam eydak","dadlı","Restoran"],
 ["Bu ünvana aparın","وديني العنوان ده","vəddini əl-unvan da","taksi ünvan","Yol"],
 ["Nə qədər? (minməzdən əvvəl)","بكام المشوار؟","bikam əl-məşvar?","taksi qiymət","Yol"],
 ["Taksometri açın","شغل العداد","şəğğal əl-addad","taksometr sayğac","Yol"],
 ["Burada saxlayın","هنا كويس","hinə kuveyyis","saxla dayan","Yol"],
 ["Sağa / Sola / Düz","يمين / شمال / على طول","yəmin / şimal / ala tul","sağ sol düz","Yol"],
 ["Tualet haradadır?","فين الحمام؟","feyn əl-hammam?","tualet","Yol"],
 ["Otel","الفندق","əl-funduq","otel","Yol"],
 ["Kömək edin!","النجدة!","ən-nəcdə!","kömək imdad","Təcili"],
 ["Polis","البوليس","əl-bolis","polis","Təcili"],
 ["Həkimə ehtiyacım var","محتاج دكتور","mihtag doktor","həkim xəstə","Təcili"],
 ["Aptek haradadır?","فين الصيدلية؟","feyn əs-saydəliyyə?","aptek dərman","Təcili"],
 ["Çantamı itirmişəm","ضيعت شنطتي","dəyyə't şəntiti","itirdim çanta","Təcili"],
];

const STORIES = {
 "pyr-khufu": { s: "Böyük Piramida təxminən e.ə. 2560-cı ildə IV sülalədən olan firon Xufu (yunanca Xeops) üçün məzar kimi tikilib. Əvvəlcə hündürlüyü təxminən 146 metr olub, bu gün üst hissəsi itdiyinə görə ~138 metrdir. Onu təxminən 2,3 milyon daş blokdan qurublar, bəzi blokların çəkisi bir neçə tondur. Təxminən 3800 il ərzində dünyanın ən hündür insan tikilisi olub. Qədim dünyanın yeddi möcüzəsindən bu günə qədər qalan yeganəsi məhz budur.", f: ["İlkin hündürlük ~146 m, indi ~138 m", "~2,3 milyon daş blok", "Yeddi möcüzədən qalan yeganə"], t: "İçəri girmək ayrıca biletdir; dəhliz dar və istidir. Ən yaxşı foto — Panorama nöqtəsindən." },
 "pyr-khafre": { s: "Xefren (Xafra) Xufunun oğlu idi. Onun piramidası atasınınkından bir az alçaqdır, amma daha hündür qaya üzərində durduğu üçün çox vaxt ən böyüyü kimi görünür. Zirvəsində hələ də ağ əhəngdaşından orijinal üz qatının bir hissəsi qalıb — bir vaxtlar bütün piramidalar belə hamar və parlaq olub.", f: ["Zirvədə orijinal üz daşları qalıb", "Sfinks çox vaxt Xefrenə aid edilir"], t: "Sfinksin arxasında Xefren piramidası çox gözəl görünür — iki möcüzə bir kadrda." },
 "pyr-menkaure": { s: "Mikerin (Menkaura) piramidası Gizənin üç böyük piramidasının ən kiçiyidir — əvvəlcə ~65 metr olub. Aşağı hissəsi qırmızı Asuan qranitindən örtülüb. Yanında kraliçalar üçün üç kiçik piramida var.", f: ["Əvvəlcə ~65 m", "Aşağı qatı qırmızı qranitdir", "Yanında 3 kraliça piramidası"], t: "Panorama nöqtəsindən bütün piramidalar Mikerin önə düşəcək şəkildə sıralanır." },
 sphinx: { s: "Böyük Sfinks aslan bədənli və insan başlı nəhəng heykəldir: uzunluğu ~73 metr, hündürlüyü ~20 metrdir. O, birbaşa platonun əhəngdaşı qayasından yonulub və adətən firon Xefrenə aid edilir. Burnu çoxdan yoxdur — onu Napoleonun əsgərlərinin vurduğu deyilir, amma bu, əfsanədir: burun ondan əsrlər əvvəl itmişdi. Əsrlər boyu Sfinks boynuna qədər qumun altında qalıb.", f: ["~73 m uzunluq, ~20 m hündürlük", "Bütöv qayadan yonulub", "Burnu Napoleondan çox əvvəl itib"], t: "Ən məşhur foto: Sfinksi və arxasındakı Xefren piramidasını bir kadrda tutun." },
 panorama: { s: "Panorama nöqtəsi platonun cənub-qərbindəki təpədir. Buradan Gizənin bütün piramidaları — üç böyük piramida və kraliçaların kiçik piramidaları bir sırada görünür. Qədim karvanlar da Misirə bu səhradan yaxınlaşırdı.", f: ["9 piramida bir kadrda", "Platonun avtobusu burada dayanır"], t: "Dəvə sahibləri foto üçün “pulsuz” təklif edir — sonra pul istəyirlər. Qiyməti əvvəlcə razılaşdırın." },
 gem: { s: "Böyük Misir Muzeyi (GEM) 2025-ci ilin noyabrında tam açılıb və tək bir sivilizasiyaya həsr olunmuş dünyanın ən böyük muzeyidir. Piramidalardan təxminən 2 km aralıdadır. Girişdə 3200 illik II Ramzes heykəli qarşılayır. Böyük pilləkən firon heykəlləri ilə sizi yuxarı qalereyalara aparır. Ən böyük xəzinə — Tutanxamonun məzarından tapılmış 5000-dən çox əşyanın hamısı ilk dəfə bir yerdə nümayiş olunur: qızıl maska, taxtlar, döyüş arabaları. Ayrıca binada 4500 illik Xufu günəş qayığı saxlanılır.", f: ["2025-ci ilin noyabrında açılıb", "Tutanxamonun 5000+ əşyası bir yerdə", "II Ramzesin nəhəng heykəli girişdədir"], t: "Ən azı 3–4 saat ayırın. Audio-bələdçi üçün sənəd (pasport) girov qoyulur." },
 egmuseum: { s: "Təhrir meydanındakı Misir Muzeyi 1902-ci ildə açılıb və bir əsrdən çox dünyanın ən zəngin qədim Misir kolleksiyası olub. Tutanxamon xəzinəsi Böyük Misir Muzeyinə, fironların mumiyaları isə 2021-ci ildə məşhur “Qızıl parad”la Misir Sivilizasiyası Muzeyinə köçürülüb. Buna baxmayaraq, köhnə binanın şüşəsiz zalları xüsusi atmosfer yaradır.", f: ["1902-ci ildə açılıb", "Çəhrayı neoklassik bina", "Otelə ~10 dəq yol"], t: "GEM-dən sonra vaxtınız qalsa — sakit və atmosferlidir." },
 citadel: { s: "Qala 1176-cı ildə Səlahəddin Əyyubi tərəfindən səlibçilərdən qorunmaq üçün tikilməyə başlanıb və 700 ilə yaxın Misir hökmdarlarının iqamətgahı olub. Ən məşhur tikilisi — 1830–1848-ci illərdə inşa edilmiş Məhəmməd Əli məscididir. Divarları alebastrla örtüldüyü üçün “Alebastr məscidi” də adlanır və İstanbul məscidlərinə bənzər Osmanlı üslubundadır. Həyətdəki saat qülləsini Fransa kralı Lui-Filip Luksor obeliskinə əvəz olaraq hədiyyə edib — həmin obelisk bu gün Parisdə, Konkord meydanındadır.", f: ["1176-cı ildən", "Məscid 1830–1848-ci illərdə tikilib", "Saat qülləsi Fransanın hədiyyəsidir"], t: "Terrasdan Qahirənin panoramı açılır — aydın havada piramidalar da görünür." },
 alazhar: { s: "Əl-Əzhər məscidi 970–972-ci illərdə Fatimilər tərəfindən Qahirə şəhəri salınandan dərhal sonra tikilib. Burada fəaliyyət göstərən Əl-Əzhər universiteti dünyanın ən qədim davamlı işləyən təhsil müəssisələrindən biri sayılır və bu gün də İslam elmlərinin əsas mərkəzidir.", f: ["970-ci illərdə tikilib", "Dünyanın ən qədim universitetlərindən biri"], t: "Ayaqqabı çıxarılır, qadınlar baş örtüyü taxır. Xan əl-Xəliliyə yolun o tayındadır." },
 khan: { s: "Xan əl-Xəlili 1382-ci ildə Məmlük əmiri Cəhərkəs əl-Xəlili tərəfindən karvansara kimi salınıb. O vaxtdan bəri Qahirənin ən böyük bazarıdır: dar küçələrində mis fənərlər, ədviyyat, ətir yağları, gümüş, dəri və suvenirlər satılır. Bazarın ortasında 18-ci əsrdən fasiləsiz işləyən Əl-Fişavi çayxanası var.", f: ["1382-ci ildən", "Məmlük dövrü karvansarası", "Bazarlıq — adətdir"], t: "İlk deyilən qiymətin yarısından başlayın. Bəyənməsəniz, gülümsəyib “la, şukran” deyin." },
 muizz: { s: "Əl-Müizz küçəsi Qahirəni 969-cu ildə salan Fatimi xəlifəsi Əl-Müizz li-Dinillahın adını daşıyır. Bu, dünyada orta əsr İslam memarlığının ən sıx toplandığı yerdir: Qalavun kompleksi, Sultan Bərquq mədrəsəsi, Əl-Hakim məscidi və onlarla başqa abidə bir küçədə düzülüb. Axşamlar işıqlandırılır və piyada gəzinti üçün ən gözəl vaxtdır.", f: ["Qahirə 969-cu ildə salınıb", "Onlarla orta əsr abidəsi bir küçədə"], t: "Xan əl-Xəlilidən şimala doğru gedin — 10 dəqiqəlik gəzinti." },
 fishawy: { s: "Əl-Fişavi Xan əl-Xəlilinin içində 18-ci əsrdən işləyən əfsanəvi çayxanadır. Güzgülü divarları və köhnə mebeli ilə Nəcib Məhfuz kimi yazıçıların da gəldiyi yer olub.", f: ["250 ildən çox", "Güzgülü köhnə interyer"], t: "Rəylərdə hesabın şişirdilməsi barədə şikayət var: sifarişdən əvvəl qiyməti soruşun və istəmədiyiniz şeyi (su, qoz-fındıq) qaytarın." },
 hanging: { s: "Asma kilsə (Əl-Müəlləqə) Roma imperiyasının Babil qalasının darvaza qülləsi üzərində tikildiyi üçün belə adlanır — sanki havada asılı qalıb. Misirin ən qədim kopt xristian kilsələrindən biridir; taxta tavanı Nuhun gəmisinə bənzədilib. Şüşə döşəmədən aşağıdakı Roma xarabalıqları görünür.", f: ["Roma qalası üzərində tikilib", "Tavanı Nuhun gəmisinə bənzəyir", "Giriş pulsuzdur"], t: "Köhnə Qahirədə yaxınlıqda başqa qədim kilsələr və Ben Ezra sinaqoqu da var." },
 cairotower: { s: "Qahirə qülləsi 1961-ci ildə Nil üzərindəki Gəzirə adasında tikilib. Hündürlüyü 187 metrdir, beton qəfəsli gövdəsi lotus çiçəyinə bənzədilib — qədim Misirin simvoluna. Uzun illər Misirin ən hündür tikilisi olub.", f: ["1961-ci il", "187 m", "Lotus çiçəyi formasında"], t: "Gün batımında və ya qaranlıq düşəndə qalxın — Nil körpülərinin işıqları çox gözəldir." },
 felucca: { s: "Felukka ağ üçbucaq yelkənli taxta qayıqdır və min illərdir Nil üzərində istifadə olunur. Nil dünyanın ən uzun çaylarından biridir (~6650 km) və qədim Misir sivilizasiyası tamamilə onun sahillərində yaranıb — misirlilər ölkələrini “Nilin hədiyyəsi” adlandırırdılar.", f: ["Nil ~6650 km", "Qədim Misir Nil sahilində yaranıb"], t: "Gün batımı Qahirədə ~16:55-dədir. Qiyməti qayıq başına və saat üzrə razılaşdırın." },
 nilemaxim: { s: "Nil üzərində axşam kruizi Qahirənin ən sevilən təcrübələrindəndir: işıqlı körpülərin altından keçərkən şam yeməyi, canlı şərq musiqisi və sufilərin fırlanan rəqsi — təndirə şousu.", f: ["~2 saat", "Canlı musiqi və təndirə şousu"], t: "Rəylərə görə şou çox gözəldir, yemək adidir. Kiçik əskinaslar saxlayın — bahşiş istəyən çox olur." },
 "alazhar-park": { s: "Əl-Əzhər parkı 2005-ci ildə Ağa Xan Mədəniyyət Fondu tərəfindən 500 il zibillik olmuş ərazidə salınıb. Bu gün Qahirənin ən gözəl yaşıl məkanıdır: təpələrindən Qala, köhnə şəhərin minarələri görünür.", f: ["2005-ci ildə açılıb", "Keçmiş 500 illik zibillik üzərində"], t: "Gün batımı vaxtı gəlin — minarələrin arasından azan səsi eşidilir." },
 saqqara: { s: "Səqqarədəki Coser piramidası təxminən e.ə. 2670-ci ildə memar İmhotep tərəfindən tikilib və dünyanın ilk böyük daş tikilisi sayılır. Altı pilləli formasından sonra misirlilər hamar üzlü piramidalara keçiblər.", f: ["~4700 il əvvəl", "Memarı İmhotep", "İlk böyük daş tikili"], t: "Gizədən ~40 dəq. Vaxtınız artıq olsa." },
 rasmohammed: { s: "Ras Məhəmməd 1983-cü ildə Misirin ilk milli parkı elan edilib. Sinay yarımadasının cənub ucunda, Süveyş və Əqəbə körfəzlərinin birləşdiyi yerdədir. Buradakı mərcan divarları — Şark və Yolanda rifləri — dünyanın ən məşhur dalğıc yerlərindəndir. Sahildə manqrov ağacları və duzlu göllər də var.", f: ["1983-cü ildən milli park", "Sinayın cənub ucu", "Dünya şöhrətli rif divarları"], t: "Mərcanlara toxunmayın və ayaq basmayın. Rifə zərərsiz günəş kremi istifadə edin." },
 tiran: { s: "Tiran boğazı Əqəbə körfəzinin Qırmızı dənizə açıldığı yerdir. Burada dörd məşhur rif var: Cekson, Vudhaus, Tomas və Qordon. Güclü axınlar sayəsində suyu çox təmiz, həyatı çox zəngindir.", f: ["4 məşhur rif", "Çox təmiz su"], t: "Dəniz dalğalı ola bilər — həssaslar dərman içsin." },
 nabq: { s: "Nəbq qoruğu 1992-ci ildə yaradılıb və Sinayın ən böyük manqrov meşəsini qoruyur. Burada qum təpələri, bədəvi kəndləri, səhra tülküləri və köçəri quşlar var. Sahil boyunca rifdə köhnə gəmi qalığı görünür.", f: ["1992-ci ildən qoruq", "Sinayın ən böyük manqrov meşəsi"], t: "Otelinizə ən yaxın təbiət yeridir — səhra safarisi çox vaxt bu tərəfə gedir." },
 sahaba: { s: "Əs-Səhabə məscidi 2017-ci ildə Köhnə bazarın yanında açılıb. Osmanlı və Məmlük üslublarını birləşdirir; hündür minarələri və günbəzi gecə işıqlandırılanda çox gözəl görünür. Şarmın ən çox fotosu çəkilən binasıdır.", f: ["2017-ci ildə açılıb", "Osmanlı-Məmlük üslubu"], t: "Qadınlara girişdə abaya verilir. Gün batımından sonra işıqlar yanır." },
 cathedral: { s: "Səmavi kafedral Şarm-əl-Şeyxdəki kopt pravoslav kilsəsidir. Kənardan sadə görünsə də, içəri girəndə divar və tavanların hamısının əl ilə çəkilmiş bibliya səhnələri ilə örtüldüyünü görürsünüz.", f: ["Kopt pravoslav kilsəsi", "Bütün interyer əl ilə çəkilib"], t: "Giriş pulsuzdur, örtük girişdə verilir." },
 oldmarket: { s: "Köhnə bazar (Şarm-əl-Maya) şəhərin ən qədim hissəsidir. Bu gün suvenir, ədviyyat, xurma, ətir yağları və şirniyyat dükanları ilə doludur. Axşamlar canlanır, ortasında Əs-Səhabə məscidi ucalır.", f: ["Şəhərin ən qədim hissəsi", "Axşam canlanır"], t: "Eyni mal çox dükanda var — bir neçəsini gəzib müqayisə edin." },
 soho: { s: "SOHO Square Şarmın əyləncə mərkəzidir: musiqi ilə rəqs edən fəvvarələr, buz meydançası, restoranlar və mağazalar. Axşam işıqlarında daha gözəldir.", f: ["Rəqs edən fəvvarə", "Buz meydançası"], t: "Fəvvarə şousu axşamlar olur — saatı girişdə soruşun." },
 "museum-sharm": { s: "Şarm-əl-Şeyx muzeyi 2020-ci ildə açılıb və qədim Misirin həyatından əşyalar, mumiyalar, sarkofaqlar və qayıq modelini göstərir. Böyük Misir Muzeyini görmüş olsanız da, sakit və kiçik muzey kimi xoşdur.", f: ["2020-ci ildə açılıb"], t: "Ödəniş yalnız kartladır." },
};

const PHOTO = {
  "pyr-khufu": ["Piramidanın küncündən aşağıdan yuxarı — kənarı göyə uzanan xətt.", "Səhər 08:30–10:00"],
  panorama: ["Təpədəki terrasdan — bütün piramidalar bir sırada. Dəvə ilə foto istəsəniz qiyməti əvvəlcə razılaşdırın.", "Səhər, işıq yandan düşəndə"],
  sphinx: ["Sol tərəfdəki terrasdan Sfinks + Xefren piramidası bir kadrda.", "Səhər 11:00-a qədər"],
  gem: ["Böyük pilləkənin ən yuxarısından aşağıya, II Ramzes heykəli ilə.", "Gündüz"],
  citadel: ["Terrasın kənarından, şəhər fonunda Alebastr məscidi.", "Səhər, havanın aydın vaxtı"],
  muizz: ["Qalavun kompleksinin qarşısından, işıqlarla.", "Qaranlıq düşəndən sonra"],
  felucca: ["Yelkənin altından gün batımına doğru.", "16:30–17:00"],
  cairotower: ["Yuxarı terrasdan Nil körpüləri.", "Gün batımı"],
  sahaba: ["Bazar meydanının ortasından, minarələr işıqlı.", "Gün batımından sonra"],
  soho: ["Fəvvarə şousu zamanı qarşıdan.", "Axşam"],
};

const INFO_HTML = `<div class="info">
<div class="card warn"><h3>⚠️ Ən vacib 5 şey</h3><ul>
<li><b>Böyük Misir Muzeyi biletini onlayn alın</b> (vaxt seçərək) — kassada satılmır.</li>
<li><b>Dəvə, at, “pulsuz hədiyyə”</b>: əvvəlcə qiyməti razılaşdırın, sonra minin. Telefonu yad adama verməyin.</li>
<li><b>Taksi:</b> Qahirədə Uber/Careem. Şarmda qiyməti minməzdən əvvəl razılaşdırın.</li>
<li><b>Kartla ödəyəndə</b> terminal soruşsa, həmişə <b>EGP</b> seçin.</li>
<li><b>Yalnız qablaşdırılmış su</b> için; buz və çiy salata ehtiyatlı olun.</li></ul></div>
<div class="card"><h3>🛂 Viza və uçuşlar</h3><ul>
<li>Azərbaycan vətəndaşlarına <b>vizanı hava limanında</b> verirlər: pasport nəzarətindən əvvəl bank köşkündən viza markası alınır (adətən 25 $). <b>Nağd dollar</b> saxlayın. Pasport ən azı 6 ay etibarlı olmalıdır.</li>
<li>27 noy: Bakı 13:00 → Ciddə 16:35 · Ciddə 19:00 → Qahirə 20:30. Ciddədə tranzit zonasından çıxmayın.</li>
<li>30 noy: Qahirə 09:05 → Şarm 10:05 (daxili uçuş).</li>
<li>4 dek: Şarm 10:50 → İstanbul (SAW) 14:35.</li>
<li>Saat: <b>Misir = Bakı − 2 saat</b>. Telefon özü dəyişəcək.</li></ul></div>
<div class="card"><h3>💵 Pul və bahşiş</h3><ul>
<li>Valyuta Misir funtudur (EGP, “gine”). Bankomatlar çoxdur; otellərdə kart keçir.</li>
<li><b>Bahşiş</b> (“bəxşiş”) burada adətdir: tualet, çanta daşıma, kiçik xidmət — 10–20 EGP; restoranda hesabın ~10%-i (servis daxil deyilsə).</li>
<li>Kiçik əskinaslar (10, 20, 50 EGP) ayrıca cibdə saxlayın.</li>
<li>Tur və bəzi ekskursiyalarda dollar da qəbul olunur — qiyməti hansı valyutada dediklərini dəqiqləşdirin.</li></ul></div>
<div class="card"><h3>🚕 Nəqliyyat</h3><ul>
<li><b>Qahirə:</b> Uber və Careem rahatdır, qiyməti əvvəlcədən göstərir. Tıxac çox olur — vaxt ehtiyatı saxlayın.</li>
<li><b>Şarm:</b> Uber adətən yoxdur. Otel taksisi, tur şirkətinin transferi və ya qiyməti əvvəlcədən razılaşdırılmış taksi.</li>
<li>Sürücüyə ünvanı ərəbcə göstərmək üçün: <b>🚕 Taksi → 🪧 Sürücüyə göstər</b>.</li></ul></div>
<div class="card"><h3>🎟 Biletlər (təxmini, kassada yoxlayın)</h3><ul>
<li><b>Gizə platosu:</b> ~700 EGP. Böyük piramidanın içi — ayrıca bilet.</li>
<li><b>Böyük Misir Muzeyi:</b> xarici böyük ~1 830 EGP (1 noyabrdan), yalnız onlayn.</li>
<li>Kart əsasən keçir; kiçik nağd pul da saxlayın.</li></ul></div>
<div class="card"><h3>👗 Geyim</h3><ul>
<li>Məscid və kilsələrdə: çiyinlər və dizlər örtülü, qadınlar üçün baş örtüyü. Səhabə məscidində abaya verilir.</li>
<li>Qahirədə noyabrda gündüz ~24°, axşam ~15°; Şarmda gündüz ~27°, axşam ~19°. Səhrada gecə sərindir.</li>
<li>Dəniz üçün: rif ayaqqabısı, rifə zərərsiz günəş kremi.</li></ul></div>
<div class="card"><h3>☎️ Təcili nömrələr</h3><ul>
<li><a href="tel:122"><b>122</b></a> — polis</li><li><a href="tel:123"><b>123</b></a> — təcili tibbi yardım</li>
<li><a href="tel:126"><b>126</b></a> — turist polisi</li><li><a href="tel:180"><b>180</b></a> — yanğın</li></ul></div>
<div class="card"><h3>🧾 Tax-free</h3><ul>
<li>Misirdə ƏDV-nin geri qaytarılması hər mağazada yoxdur. Böyük alış-verişdə kassada <b>“Tax free?”</b> soruşun.</li>
<li>Tətbiq tax-free işarəsini <b>yalnız mal alışında</b> göstərir — otel, yemək, taksi, bilet və turlar heç vaxt.</li></ul></div>
<div class="note" style="text-align:center">Qiymət və iş saatları dəyişə bilər. Gedəndən əvvəl rəsmi saytda yoxlayın.</div>
</div>`;

const TICKETS = {
  gem: ["https://tickets.gem.eg", "Bilet yalnız onlayn və vaxt seçməklədir. Ən sakit vaxt — açılışdan sonrakı ilk saatlar."],
  "pyr-khufu": ["https://egymonuments.com", "Plato bileti girişdə kartla alınır. Böyük piramidanın içi üçün ayrıca bilet var."],
  egmuseum: ["https://egymonuments.com", "Rəsmi bilet saytı."],
  citadel: ["https://egymonuments.com", "Rəsmi bilet saytı."],
  nilemaxim: ["https://www.nilemaxim.com", "Rezerv lazımdır."],
};

const PACK = ["Pasport (6+ ay etibarlı) və biletlər", "Viza üçün nağd dollar (25 $+)", "Kiçik nağd EGP/dollar — bahşiş üçün", "Bank kartı (xaricdə işləməsi açıq)", "Rahat yeriş ayaqqabısı", "Papaq, günəş eynəyi, günəş kremi", "Rif ayaqqabısı və çimərlik paltarı", "Məscid üçün şərf / uzun qol", "Axşam üçün nazik gödəkçə", "Powerbank və adapter (Misir: C/F tipli rozetka)", "Dərman: mədə, allergiya, dəniz tutması"];

const HELP = [
  ["🚀 İlk dəfə (2 dəqiqə)", `<ol><li>Kənanın göndərdiyi <b>şəxsi linki</b> Safari-də aç.</li><li><b>Paylaş ⬆︎ → “Ana ekrana əlavə et”</b>. Bundan sonra tətbiqi ana ekrandakı <b>𓂀</b> ikonundan aç.</li><li>Tətbiq <b>bir dəfə</b> yer icazəsi istəyəcək — “İcazə ver” bas. Bir daha soruşmasın deyə: <b>Ayarlar → Safari → Məkan → “İcazə ver”</b>.</li><li><b>🔔 Bildirişləri aç</b> düyməsini bas — səhər brifinqi və xatırlatmalar gələcək.</li></ol>`],
  ["🏠 Ana səhifə", `<ul><li><b>İndi / Növbəti</b>: planda indi nə var, ora necə gedilir.</li><li><b>📷 Nədir bu?</b>: abidənin şəklini çək — tarixini danışır, 🔊 səsləndirir.</li><li><b>💸 Bazarlıq</b>: mal şəklini çək — ədalətli qiymət aralığını və nə deməli olduğunu deyir.</li><li><b>🍽 Menyu</b>: menyunu tərcümə edir.</li><li><b>✨ İndi nə edək?</b>: yaxınlıqda ən yaxşı seçimlər.</li></ul>`],
  ["🗺 Xəritə", `<ul><li>Rəngli nöqtəyə toxun → məlumat, hekayə, yol, taksi.</li><li>Yuxarıda <b>Qahirə / Şarm</b> və kateqoriya seç.</li><li><b>🏨</b>: otel, <b>◎</b>: mən haradayam, <b>👥</b>: qrup.</li></ul>`],
  ["🗣 Tərcümə", `<ul><li><b>Mən deyirəm</b>: azərbaycanca yaz → ərəbcə və oxunuşu. 🔊 səsləndirir, ⛶ ekranı satıcıya göstər.</li><li><b>Onlar deyir</b>: 🎤 bas, telefonu danışana tut — azərbaycanca çıxır.</li></ul>`],
  ["💶 Xərclər", `<ul><li>Məbləğ → valyuta (EGP/$/₼) → kim ödədi → kimlər üçün. Hesablaşma avtomatikdir, hamısı manatla göstərilir.</li><li><b>🧾</b> çekin şəklini çək — özü doldurur.</li><li><b>👤 Şəxsi</b> xərcləri yalnız sən görürsən.</li></ul>`],
  ["🔧 Problem olsa", `<ul><li>Yeni versiya <b>özü yüklənir</b> — bağla-aç lazım deyil.</li><li>Yer görünmürsə: <b>Ayarlar → Safari → Məkan → “İcazə ver”</b>.</li><li>“Link işləmir” yazsa: Kənanın göndərdiyi şəxsi linki yenidən aç.</li></ul>`],
];
