/* Lissabon Bələdçi — static data: places, plan, food, phrases, stories, info. No bookings, codes or hotel here (repo is public). */
const TRIP = { start: "2026-12-26", end: "2027-01-02" };
const FAM = { "Şirin": ["Asad", "Kəmalə", "Ziya"], "Məmmədov": ["Samir", "Səlmi", "Maksud", "Selin"] };
const CENTER = { id: "hotel", name: "Mərkəz (Rossio)", lat: 38.7138, lng: -9.13937, none: true, city: "lis", addr: "", phone: "" };
const CITY = {
  lis: { az: "Lissabon", lat: 38.7139, lng: -9.1394, bb: [38.66, 38.86, -9.26, -8.98], e: "🌉" },
  sin: { az: "Sintra", lat: 38.7939, lng: -9.3907, bb: [38.76, 38.86, -9.46, -9.32], e: "🏰" },
  cas: { az: "Kaşkayş", lat: 38.6979, lng: -9.4215, bb: [38.67, 38.8, -9.52, -9.36], e: "🌊" },
};
const CAT = {
  gor: { az: "Görməli", c: "#1D4E9E", e: "🏛" }, menzere: { az: "Mənzərə", c: "#D9822B", e: "🌇" }, yemek: { az: "Restoran", c: "#C8374B", e: "🍽" },
  sirin: { az: "Qənnadı", c: "#B8860B", e: "🥐" }, seher: { az: "Səhər yeməyi", c: "#7A5AA8", e: "☕" }, deniz: { az: "Okean", c: "#0E8FA8", e: "🌊" }, yol: { az: "Nəqliyyat", c: "#64748B", e: "🚆" },
};
// [id, name, cat, city, lat, lng, description]
const P = [
 ["comercio","Praça do Comércio","gor","lis",38.70728,-9.13636,"Tejo çayına açılan nəhəng meydan, yerlilər “Terreiro do Paço” deyir. Yeni il gecəsi əsas konsert və atəşfəşanlıq buradadır."],
 ["arco","Augusta tağı (Arco da Rua Augusta)","menzere","lis",38.70844,-9.13682,"Meydandan Baixa küçələrinə açılan zəfər tağı. Üstündə 360 dərəcə mənzərə terrası var."],
 ["rossio","Rossio meydanı","gor","lis",38.7138,-9.13937,"Dalğa naxışlı daş döşəmə, iki fəvvarə, milli teatr. Şəhərin görüş yeri."],
 ["carmo","Karmo monastırı (Convento do Carmo)","gor","lis",38.71204,-9.14061,"1755-ci il zəlzələsində damı uçmuş qotik kilsə. Tağları açıq səmanın altındadır."],
 ["sroque","São Roque kilsəsi","gor","lis",38.71352,-9.14347,"Çöldən çox sadə, içəridən qızıl və mərmərlə dolu. Girişi pulsuzdur."],
 ["bertrand","Bertrand kitab evi","gor","lis",38.71065,-9.14114,"1732-ci ildən işləyir, Ginnesə görə dünyanın ən köhnə fəaliyyətdə olan kitab mağazası."],
 ["castelo","Müqəddəs Georgi qalası (Castelo de São Jorge)","gor","lis",38.71391,-9.13348,"Şəhərin ən hündür təpəsində mavr qalası. Divarlardan bütün Lissabon görünür."],
 ["se","Lissabon kafedralı (Sé)","gor","lis",38.70983,-9.13295,"1147-ci ildən, şəhərin ən qədim kilsəsi. Qarşısından məşhur 28 nömrəli tramvay keçir."],
 ["portas","Portas do Sol terrası","menzere","lis",38.71193,-9.12996,"Alfamanın qırmızı damları və çay bir kadrda. Taksi düz yanına qədər gəlir."],
 ["luzia","Santa Luzia terrası","menzere","lis",38.7117,-9.1302,"Mavi kaşılar və çiçəkli çardaq altında mənzərə. Portas do Sol-dan 1 dəqiqə."],
 ["alfama","Alfama (Chafariz de Dentro)","gor","lis",38.71124,-9.12805,"Zəlzələdən salamat çıxmış köhnə məhəllə, fadonun vətəni."],
 ["graca","Graça terrası","menzere","lis",38.71645,-9.13159,"Qala və çayla birlikdə geniş mənzərə, kafesi var."],
 ["monte","Senhora do Monte terrası","menzere","lis",38.71921,-9.13278,"Şəhərin ən hündür baxış nöqtəsi. Gün batımı üçün ən yaxşısı."],
 ["alcantara","São Pedro de Alcântara terrası","menzere","lis",38.71531,-9.14418,"Qarşı təpədə qalaya baxan bağ-terras."],
 ["jeronimos","Jeronimuş monastırı (Jerónimos)","gor","lis",38.69789,-9.2067,"UNESCO irsi, Portuqaliyanın ən məşhur abidəsi. Vasko da Qama burada dəfn olunub."],
 ["belemtower","Belem qülləsi (Torre de Belém)","gor","lis",38.69158,-9.21598,"XVI əsrdə çayın ağzını qoruyan qala-qüllə. Bərpadan sonra 2026-cı ilin mayında yenidən açılıb."],
 ["padrao","Kəşflər abidəsi (Padrão dos Descobrimentos)","gor","lis",38.6936,-9.20571,"Dənizçilərin gəmi formalı abidəsi. Liftlə yuxarı qalxmaq olur."],
 ["maat","MAAT muzeyi","gor","lis",38.69586,-9.19331,"Çay sahilində dalğavari müasir bina. Damında gəzmək olur."],
 ["lx","LX Factory","gor","lis",38.70346,-9.17878,"Köhnə fabrikdə kafelər, qalereyalar, məşhur kitab mağazası."],
 ["oceanario","Lissabon Okeanariumu","gor","lis",38.76354,-9.09374,"Avropanın ən böyük akvariumlarından biri: mərkəzdə nəhəng okean hovuzu."],
 ["telecabine","Kanat yolu (Telecabine)","menzere","lis",38.77348,-9.09138,"Çay boyunca 8–12 dəqiqəlik oturaq gəzinti, Vasko da Qama körpüsünə mənzərə."],
 ["uma","Uma Marisqueira (Baixa)","yemek","lis",38.71203,-9.1387,"Mərkəzdə dəniz məhsulları: krevet, midiya, dəniz məhsullu düyü."],
 ["cataplana","Cataplana","yemek","lis",38.71218,-9.13706,"Mis qazanda bişən dəniz məhsulları — kataplana. Paylaşmaq üçün ideal."],
 ["emalta","Em Alta Na Baixa","yemek","lis",38.71062,-9.13645,"Baixada rahat, geniş menyulu restoran."],
 ["portugues","O Português Chiado","yemek","lis",38.70826,-9.14211,"Şiadoda klassik portuqal mətbəxi."],
 ["bairro","Taberna do Bairro Alto","yemek","lis",38.7138,-9.1448,"Kiçik, səmimi, çox sevilən taberna. Yer üçün mütləq rezerv edin."],
 ["timeout","Time Out Market","yemek","lis",38.70706,-9.14567,"Bir dam altında onlarla mətbəx: hərə öz istədiyini alır, bir masada oturursunuz."],
 ["corrido","O Corrido (fado evi)","yemek","lis",38.71447,-9.12474,"Canlı fado ilə şam yeməyi, 19:30-dan. Rezerv lazımdır."],
 ["fadocarmo","Fado ao Carmo (Alfama)","yemek","lis",38.7093,-9.1322,"Alfamada canlı fado və şam yeməyi, 19:30-dan."],
 ["frade","O Frade (Belem)","yemek","lis",38.69793,-9.19932,"Belemdə bar masası ətrafında yeni tərzdə portuqal yeməkləri. Kiçikdir, rezerv edin."],
 ["guelra","Guelra (Belem)","yemek","lis",38.69718,-9.20241,"Belemdə balıq və dəniz məhsulları, monastıra 5 dəqiqə."],
 ["jardins","Jardins de Belém","yemek","lis",38.69701,-9.2025,"Bağa baxan açıq terras, böyük qrup üçün rahatdır."],
 ["submerso","Submerso (Okeanarium)","yemek","lis",38.76193,-9.09344,"Okeanariumun binasında, çaya yaxın. Balıq şorbası və bakalyar."],
 ["lusa","Marisqueira Lusa","yemek","lis",38.7714,-9.09234,"Parque das Nações-də dəniz məhsulları, ahtapot."],
 ["zubir","Zubir Churrasqueira (halal)","yemek","lis",38.72816,-9.13402,"Halal köz toyuğu, sadə və sərfəli."],
 ["mohal","Mohal (halal, Alfama)","yemek","lis",38.7137,-9.13043,"Alfamada halal hind-nepal mətbəxi."],
 ["pasteis","Pastéis de Belém","sirin","lis",38.69751,-9.20323,"1837-ci ildən orijinal resept. Alıb getmək növbəsi uzundursa, içəridə masa daha tez tapılır."],
 ["mant","Manteigaria (Chiado)","sirin","lis",38.71084,-9.14406,"İsti pastel de nata, gözünüzün qabağında bişir."],
 ["mantaug","Manteigaria (Rua Augusta)","sirin","lis",38.71152,-9.13812,"Baixanın düz ortasında, pilləkənsiz."],
 ["brasileira","A Brasileira","sirin","lis",38.7107,-9.14203,"1905-ci ildən ədəbiyyatçıların kafesi. Qarşısında şair Pessoanın heykəli oturur."],
 ["lovers","Breakfast Lovers Chiado","seher","lis",38.70805,-9.14149,"Səhər yeməyi və branç, 16:00-dək."],
 ["dear","Dear Breakfast (Chiado)","seher","lis",38.70901,-9.13951,"Sakit, işıqlı branç yeri."],
 ["brunch","Brunch Café (Baixa)","seher","lis",38.7088,-9.13447,"Meydanın yanında, 08:00-dan 20:00-dək."],
 ["lisair","Lissabon hava limanı (LIS)","yol","lis",38.77885,-9.13198,"Mərkəzə taksi ~20–30 dəq. Vueling və KLM Terminal 1-dən uçur."],
 ["rossiost","Rossio stansiyası (Sintra qatarı)","yol","lis",38.71434,-9.14106,"Sintraya birbaşa qatar, ~40 dəqiqə."],
 ["pena","Pena sarayı","gor","sin",38.78759,-9.39061,"Dağın başında sarı-qırmızı nağıl sarayı. Bilet vaxtlıdır, əvvəlcədən onlayn alın."],
 ["regaleira","Quinta da Regaleira","gor","sin",38.79631,-9.39602,"Sirli bağ, tunellər və 27 metrlik “Təşəbbüs quyusu”."],
 ["sintrapal","Sintra milli sarayı","gor","sin",38.79766,-9.39066,"Mərkəzdə, iki ağ konus bacası olan kral sarayı. Yoxuşsuzdur."],
 ["moor","Mavr qalası","menzere","sin",38.79256,-9.38934,"VIII–IX əsr qala divarları. Çoxlu pilləkən var."],
 ["cantinho","Cantinho da Vila","yemek","sin",38.79678,-9.39038,"Sintranın mərkəzində, günboyu açıq."],
 ["romaria","Romaria de Baco","yemek","sin",38.79644,-9.39162,"Kiçik portuqal qəlyanaltıları və balıq."],
 ["comosin","COMO (Sintra)","yemek","sin",38.79872,-9.38854,"Bir az sakit yerdə, rahat oturmaq üçün."],
 ["piriquita","Casa Piriquita","sirin","sin",38.79671,-9.39055,"Sintranın məşhur şirniyyatı “travesseiro” buradadır. Girişdə növbə nömrəsi götürün."],
 ["roca","Roka burnu (Cabo da Roca)","deniz","cas",38.78184,-9.4974,"Avropa materikinin ən qərb nöqtəsi. 140 metrlik qayalar və Atlantik okeanı."],
 ["guincho","Guincho çimərliyi","deniz","cas",38.73247,-9.47248,"Vəhşi, küləkli okean çimərliyi, sörfçülər."],
 ["boca","Boca do Inferno","deniz","cas",38.69131,-9.43069,"“Cəhənnəm ağzı”: dalğaların qaya mağarasına çırpıldığı yer."],
 ["casst","Kaşkayş mərkəzi və stansiyası","yol","cas",38.70078,-9.4186,"Lissabona (Cais do Sodré) sahil qatarı, ~40 dəqiqə."],
 ["marinferno","Mar do Inferno","yemek","cas",38.69097,-9.43003,"Boca do Inferno-nun yanında, okean mənzərəli balıq restoranı."],
 ["baia","Baía do Peixe","yemek","cas",38.69562,-9.41979,"Kaşkayş sahilində balıq və dəniz məhsulları."],
 ["pescadoras","As Pescadoras","yemek","cas",38.71184,-9.43169,"Sərfəli və çox sevilən balıq restoranı, mərkəzdən bir az kənarda."],
];
const ALL = "00:00-24:00";
const EX = {
 comercio: { free: 1, ease: 1 }, rossio: { free: 1, ease: 1 }, arco: { h: "10:00-19:00", ease: 2, en: "Lift var, sonda qısa dar pilləkən." },
 carmo: { h: ["10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00",null], ease: 1, tel: "+351213460473" },
 sroque: { h: ["13:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00"], free: 1, ease: 1 },
 bertrand: { h: "09:00-22:00", ease: 1 },
 castelo: { h: "09:00-18:00", pr: "17 €", ease: 3, en: "Daş yol və pilləkən çoxdur. Girişə qədər taksi və ya tuk-tuk ilə qalxın.", hol: { "2026-12-31": "09:00-13:00", "2027-01-01": null } },
 se: { h: ["10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00","10:00-18:00",null], ease: 2 },
 portas: { free: 1, ease: 1 }, luzia: { free: 1, ease: 1 }, alfama: { free: 1, ease: 3, en: "Dar və dik pilləkənlər. Yuxarıdan aşağı enmək daha asandır." },
 graca: { free: 1, ease: 2, en: "Taksi yaxınına qədər gəlir. Graça funikulyoru 07:00–21:00 işləyir." }, monte: { free: 1, ease: 2, en: "Taksi ilə qalxın, piyada çox dikdir." }, alcantara: { free: 1, ease: 1 },
 jeronimos: { h: [null,"09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30"], pr: "Həyət 18 €, 65+ yaş 9 €. Kilsə pulsuz (çər.a.–şən. 10:30–17:00)", ease: 1, hol: { "2027-01-01": null } },
 belemtower: { h: [null,"09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30","09:30-17:30"], pr: "15 €, 65+ yaş 7,50 €. Bilet qüllədə satılmır, onlayn alın", ease: 3, en: "Çöldən baxmaq rahatdır. İçəridə çox dar spiral pilləkən var.", hol: { "2027-01-01": null } },
 padrao: { h: "10:00-18:00", ease: 1, en: "Lift var." }, maat: { h: ["10:00-19:00",null,"10:00-19:00","10:00-19:00","10:00-19:00","10:00-19:00","10:00-19:00"], ease: 1, tel: "+351210028130" },
 lx: { h: "10:30-22:30", free: 1, ease: 1 },
 oceanario: { h: "10:00-20:00", ease: 1, en: "Tam düz, lift var, oturmağa yer çoxdur.", hol: { "2027-01-01": "11:00-20:00" } }, telecabine: { h: "11:00-18:00", ease: 1, tel: "+351218956143" },
 uma: { h: "10:00-22:30", eu: 2 }, cataplana: { h: "12:00-23:00", eu: 2 }, emalta: { h: "12:00-24:00", eu: 3 }, portugues: { h: "12:00-24:00", eu: 2 }, bairro: { h: "12:00-23:30", eu: 2, rz: 1 },
 timeout: { h: "10:00-24:00", eu: 2 }, corrido: { h: "19:30-23:30", eu: 4, rz: 1 }, fadocarmo: { h: "19:30-02:00", eu: 4, rz: 1 }, frade: { h: "12:30-23:00", eu: 3, rz: 1 }, guelra: { h: "12:00-22:00", eu: 3 },
 jardins: { h: "10:30-23:00", eu: 2 }, submerso: { h: "12:00-19:00", eu: 2, tel: "+351910996944" }, lusa: { h: "12:00-23:00", eu: 2, tel: "+351215897576" }, zubir: { h: "12:00-23:00", eu: 1, halal: 1 }, mohal: { h: "10:00-23:30", eu: 1, halal: 1 },
 pasteis: { h: "08:00-21:00", ease: 1 }, mant: { h: "08:00-24:00" }, mantaug: { h: "08:00-24:00" }, brasileira: { h: "08:00-24:00" },
 lovers: { h: "08:00-16:00", eu: 2 }, dear: { h: "08:00-16:00", eu: 2 }, brunch: { h: "08:00-20:00", eu: 2 },
 pena: { h: "09:30-18:30", pr: "Saray 20 €, 65+ yaş 18 €. Dağ avtobusu (park daxilində) 4,50 €", ease: 3, en: "Park girişindən saraya dik yoxuşdur — 4,50 €-luq servis avtobusunu götürün. İçəridə pilləkən var.", hol: { "2026-12-31": null, "2027-01-01": null } },
 regaleira: { h: "10:00-18:30", ease: 3, en: "Quyunun içi spiral pilləkəndir, tunellər qaranlıqdır. Bağı pilləkənsiz də gəzmək olar.", hol: { "2026-12-31": null, "2027-01-01": null } },
 sintrapal: { h: "09:30-18:30", ease: 2, hol: { "2026-12-31": null, "2027-01-01": null } }, moor: { h: "09:30-18:00", pr: "12 €", ease: 3, en: "Çox pilləkən, külək güclü olur.", hol: { "2026-12-31": null, "2027-01-01": null } },
 cantinho: { h: "10:00-22:00", eu: 2 }, romaria: { h: "12:00-23:30", eu: 2 }, comosin: { h: "12:00-23:00", eu: 3 }, piriquita: { h: "08:30-19:30", tel: "+351219230626" },
 roca: { free: 1, ease: 1, en: "Maşın yanına qədər gəlir. Külək çox güclüdür, hasardan kənara keçməyin." }, guincho: { free: 1, ease: 1 }, boca: { free: 1, ease: 2 },
 marinferno: { h: ["12:30-22:30","12:30-22:30",null,"12:30-22:30","12:30-22:30","12:30-22:30","12:30-22:30"], eu: 4, rz: 1, tel: "+351214832218", hol: { "2026-12-30": "12:30-22:30" } }, baia: { h: "12:00-23:30", eu: 3 }, pescadoras: { h: "12:00-22:00", eu: 2 },
};
const POI = P.map(a => Object.assign({ id: a[0], name: a[1], cat: a[2], city: a[3], lat: a[4], lng: a[5], d: a[6] }, EX[a[0]] || {}));
const byId = Object.fromEntries(POI.map(p => [p.id, p]));

// ---------- plan. t = Lisbon time, tl = shown local time, n = what, s = short name for notifications, x = details, p = place,
// k = main stop, opt = optional, who = only for these people, dep = [lat,lng] first stop from the hotel.
// day: brief = morning note time (none = no note), eve = [title, text] sent 20:00 that evening, absent = not there yet ----------
const FIVE = ["Asad", "Kəmalə", "Samir", "Səlmi", "Selin"];
const PLAN0 = { v: 2, days: [
 { d: "2026-12-26", city: "lis", w: "Şənbə", title: "Barselona üzərindən Lissabona", brief: "10:15", absent: ["Maksud"], tip: "Barselonada saat Bakıdan 3, Lissabonda 4 saat geridir.", items: [
  { t: "02:50", tl: "06:50", n: "Bakı → Barselona uçuşu", s: "Barselona uçuşu", x: "Hava limanında 03:50-də olun. Baqajı Barselonada götürəcəksiniz.", k: 1 },
  { t: "08:45", tl: "09:45", n: "Barselonaya gəliş, Terminal 2", x: "Şengenə giriş buradadır. Barmaq izi və üz şəkli götürülə bilər, növbə uzun ola bilər. Baqajı götürün, pulsuz avtobusla Terminal 1-ə keçin (~10 dəq)." },
  { t: "11:00", tl: "12:00", n: "Terminal 1: baqaj və nahar", s: "Terminal 1-də nahar", x: "Vueling baqaj qəbulu açılan kimi çamadanları verin, sonra rahat nahar edin.", k: 1 },
  { t: "11:01", tl: "12:00", n: "Şəhərə qısa çıxış", x: "Yalnız 11:00-dək nəzarətdən çıxsanız. Aerobús mərkəzə ~35 dəqiqədir. Ən gec 13:30-da Terminal 1-də olun. Yorğunsunuzsa, hava limanında qalın.", opt: 1 },
  { t: "14:50", tl: "15:50", n: "Barselona → Lissabon uçuşu", s: "Lissabon uçuşu", x: "Terminal 1.", k: 1 },
  { t: "16:55", n: "Lissabona gəliş", x: "7 yerlik Uber/Bolt “XL” sifariş edin və ya iki taksi götürün. Mərkəzə ~20–30 dəq.", p: "lisair" },
  { t: "19:30", n: "Mərkəzdə yüngül şam yeməyi", s: "şam yeməyi", x: "İlk axşam üçün sadə və yaxın: dəniz məhsullu düyü (arroz de marisco) paylaşın.", p: "uma", k: 1 },
  { t: "21:00", n: "Rossio və Baixanın bayram işıqları", x: "Düz yol, 15–20 dəqiqəlik gəzinti.", p: "rossio", opt: 1 } ] },
 { d: "2026-12-27", city: "lis", w: "Bazar", title: "Baixa, qala və fado axşamı", brief: "09:00", eve: ["Sabah Sintra", "Çıxış 09:15. Pena biletinin vaxtını yoxlayın, isti gödəkçə götürün."], tip: "Yoxuşa taksi və ya tuk-tuk ilə qalxın, aşağı piyada enin. Maksud bu gün qoşulur.", items: [
  { t: "10:00", n: "Branç", x: "Baixada, 08:00-dan açıqdır.", p: "brunch", dep: [38.7088, -9.13447] },
  { t: "11:15", n: "Praça do Comércio və Augusta tağı", s: "Praça do Comércio", x: "Çay sahili, sonra liftlə tağın üstünə. Dörd gün sonra Yeni ili burada qarşılayacaqsınız.", p: "comercio", k: 1 },
  { t: "12:15", n: "Rua Augusta boyu Rossioya", x: "Piyada küçə, tam düz. Yolda isti pastel de nata.", p: "mantaug" },
  { t: "13:15", n: "Nahar: kataplana", s: "kataplana naharı", x: "Mis qazanda dəniz məhsulları, 2 nəfərə bir porsiya kifayətdir.", p: "cataplana", k: 1 },
  { t: "15:00", n: "Müqəddəs Georgi qalası", s: "qala", x: "Girişə qədər taksi və ya tuk-tuk. ~1 saat 15 dəq.", p: "castelo", k: 1 },
  { t: "16:30", n: "Gün batımı: Portas do Sol", x: "Gün ~17:20-də batır. Terrasda kafe var.", p: "portas" },
  { t: "17:45", n: "Otelə qayıdış, istirahət" },
  { t: "20:00", n: "Fado ilə şam yeməyi", s: "fado axşamı", x: "Canlı fado, ~3 saat. Rezervi dərhal edin: sayt e-poçtla təsdiq istəyir. Yer olmasa — Fado ao Carmo.", p: "corrido", k: 1 } ] },
 { d: "2026-12-28", city: "sin", w: "Bazar ertəsi", title: "Sintra sarayları", pt: [38.7939, -9.3907], tip: "Sintra Lissabondan 3–5 dərəcə soyuq və rütubətli olur. Tufan olsa saraylar bağlana bilər — səhər saytı yoxlayın.", items: [
  { t: "09:15", n: "Lissabon → Pena sarayı", s: "Sintraya çıxış", x: "Ən rahatı 7 yerlik Bolt/Uber və ya sürücülü minivendir (~45 dəq). Alternativ: Rossio stansiyasından qatar ~40 dəq, sonra yerli taksi.", p: "rossiost" },
  { t: "10:30", n: "Pena sarayı", s: "Pena sarayı", x: "Biletdəki vaxta görə gəlin. Park girişindən saraya servis avtobusu götürün.", p: "pena", k: 1 },
  { t: "13:00", n: "Sintra mərkəzində nahar", s: "nahar", x: "Balıq və ya “bitoque” (mal əti).", p: "cantinho", k: 1 },
  { t: "14:15", n: "Travesseiro — Sintranın şirniyyatı", x: "Badam kremli isti qat xəmir. Girişdə nömrə götürün.", p: "piriquita" },
  { t: "15:00", n: "Quinta da Regaleira", s: "Regaleira bağı", x: "Bağ, tunellər, məşhur quyu. Pilləkən istəməyənlər üçün: Sintra milli sarayı, düz mərkəzdədir.", p: "regaleira", k: 1 },
  { t: "17:15", n: "Lissabona qayıdış", x: "~45 dəq, axşam tıxac ola bilər." },
  { t: "19:30", n: "Otelə yaxın sakit şam", x: "Yorğun gün idi. Toyuq piri-piri və ya şorba.", opt: 1 } ] },
 { d: "2026-12-29", city: "lis", w: "Çərşənbə axşamı", title: "Belem və çay sahili", brief: "09:00", pt: [38.697, -9.206], tip: "Belem tam düzdür, rahat gündür. Monastırın biletini əvvəlcədən onlayn alın.", items: [
  { t: "10:00", n: "Jeronimuş monastırı", s: "Jeronimuş", x: "Kilsə pulsuz, həyət biletlə. Vasko da Qamanın məzarı girişdə solda.", p: "jeronimos", k: 1, dep: [38.69789, -9.2067] },
  { t: "11:45", n: "Pastéis de Belém", s: "Pastéis de Belém", x: "İçəridə masa istəyin. Üstünə darçın və şəkər tozu səpin.", p: "pasteis", k: 1 },
  { t: "12:30", n: "Kəşflər abidəsi və sahil", x: "Liftlə yuxarı qalxmaq olur.", p: "padrao" },
  { t: "13:15", n: "Nahar Belemdə", s: "nahar", x: "Guelra — balıq. Alternativ: Jardins de Belém (böyük terras).", p: "guelra", k: 1 },
  { t: "15:00", n: "Belem qülləsi", x: "Çöldən baxmaq kifayətdir, içəri çox dar pilləkəndir.", p: "belemtower" },
  { t: "16:00", n: "LX Factory", x: "Kafe, kitab mağazası, qalereyalar.", p: "lx", opt: 1 },
  { t: "19:30", n: "Şam: Time Out Market", x: "Hərə öz istədiyini alır. 19:00-dan əvvəl masa tapmaq asandır.", p: "timeout" } ] },
 { d: "2026-12-30", city: "cas", w: "Çərşənbə", title: "Atlantik sahili və Kaşkayş", brief: "09:00", pt: [38.6979, -9.4215], eve: ["Sabah metro tətildədir", "24 saatlıq tətil elan olunub. Mərkəzdə qalın, taksiyə əlavə vaxt ayırın. Yeni il şamının rezervini yoxlayın."], tip: "Külək güclü olur: şərf və papaq götürün.", items: [
  { t: "10:00", n: "Lissabon → Roka burnu", x: "7 yerlik maşınla ~45 dəq. Sürücü ilə yarım günə razılaşmaq ən rahatıdır.", dep: [38.72, -9.17] },
  { t: "11:00", n: "Roka burnu — Avropanın sonu", s: "Roka burnu", x: "~40 dəqiqə kifayətdir.", p: "roca", k: 1 },
  { t: "12:00", n: "Guincho çimərliyi", x: "Okean yolu ilə qısa dayanacaq.", p: "guincho" },
  { t: "12:45", n: "Boca do Inferno", x: "Dalğaların qayaya çırpılmasına yuxarıdan baxın.", p: "boca" },
  { t: "13:15", n: "Okean kənarında nahar", s: "okean kənarında nahar", x: "Köz balığı və ya krevet. Adətən çərşənbə bağlıdır, amma 30 dekabr üçün açıq göstərilib — zənglə təsdiqləyin və rezerv edin. Daha sərfəlisi: As Pescadoras.", p: "marinferno", k: 1 },
  { t: "15:00", n: "Kaşkayşın köhnə mərkəzi", s: "Kaşkayş", x: "Düz piyada küçələr, liman, dondurma.", p: "casst", k: 1 },
  { t: "16:45", n: "Lissabona qayıdış", x: "Sahil qatarı ~40 dəq (Cais do Sodré) və ya maşın." },
  { t: "20:00", n: "Şam: O Português Chiado", x: "Bacalhau à brás yemək üçün yaxşı yerdir.", p: "portugues", opt: 1 } ] },
 { d: "2026-12-31", city: "lis", w: "Cümə axşamı", title: "Yeni il gecəsi", brief: "10:00", tip: "Metroda 24 saatlıq tətil elan olunub. Ötən il mərkəzə maşın girişi 16:00-dan bağlanmışdı: axşam otelə piyada qayıtmağı planlaşdırın.", items: [
  { t: "11:00", n: "Şiado: A Brasileira və Bertrand", s: "Şiadoda qəhvə", x: "Gec başlayın. Qəhvə, dünyanın ən köhnə kitab evi.", p: "brasileira", k: 1, dep: [38.7107, -9.14203] },
  { t: "12:00", n: "Karmo monastırı və ya São Roque", x: "Bayram günü saatlar qısala bilər.", p: "carmo", opt: 1 },
  { t: "13:30", n: "Nahar", x: "Axşam restoranlar gec və baha olacaq, günorta yaxşı yeyin.", p: "emalta" },
  { t: "15:00", n: "Oteldə istirahət", x: "Gecə uzundur." },
  { t: "20:00", n: "Yeni il şam yeməyi", s: "bayram şamı", x: "Rezervsiz yer tapılmır. Rezervi “Biletlər” bölməsinə yazın, vaxtında xatırladılacaq.", k: 1 },
  { t: "22:15", n: "Terreiro do Paço", s: "meydan", x: "Konsert 21:30-dan. Girişdə çanta yoxlanır: şüşə butulka və çətir buraxılmır. İzdiham istəməyənlər çay sahilində bir az kənarda dayansın.", p: "comercio", k: 1 },
  { t: "23:58", tl: "00:00", n: "Atəşfəşanlıq, 10 dəqiqə", x: "Dron şousu ilə geri sayım. Əvvəlcədən görüş nöqtəsi təyin edin, şəbəkə yüklənə bilər.", p: "comercio" } ] },
 { d: "2027-01-01", city: "lis", w: "Cümə", title: "Sakit gün və okeanarium", brief: "10:30", pt: [38.7635, -9.0937], tip: "Bayram günüdür: abidələr bağlı, çox kafe gec açılır.", items: [
  { t: "11:30", n: "Gec səhər yeməyi", x: "Otelə yaxın, açıq olanı seçin.", p: "brunch" },
  { t: "13:00", n: "Lissabon Okeanariumu", s: "Okeanarium", x: "Bu gün 11:00–20:00 açıqdır. Biletin onlaynı 10% ucuzdur. ~2 saat.", p: "oceanario", k: 1, dep: [38.76354, -9.09374] },
  { t: "15:15", n: "Gec nahar: Submerso", s: "nahar", x: "Okeanariumun binasındadır. Bu gün üçün saatını telefonla dəqiqləşdirin.", p: "submerso", k: 1 },
  { t: "16:30", n: "Kanat yolu ilə çay üstü", x: "Oturaq gəzinti, 8–12 dəq. 18:00-dək.", p: "telecabine", opt: 1 },
  { t: "19:30", n: "Vida şamı", s: "vida şamı", x: "Hamının birlikdə son axşamı.", p: "cataplana", k: 1 },
  { t: "21:00", n: "Çamadanlar", x: "Sabah çıxış günüdür." } ] },
 { d: "2027-01-02", city: "lis", w: "Şənbə", title: "Yola düşmə günü", brief: "09:00", tip: "Hava limanına ən gec 3 saat əvvəl gəlin.", items: [
  { t: "09:30", n: "Səhər yeməyi və son pastel de nata", x: "Evə qutu götürmək olar, 1–2 gün qalır.", p: "mantaug" },
  { t: "10:30", n: "Oteldən hava limanına", s: "hava limanına çıxış", x: "Barselona və Amsterdam reysləri Terminal 1-dəndir. Maksud öz uçuş saatına baxsın.", p: "lisair", k: 1 },
  { t: "14:05", n: "Lissabon → Barselona uçuşu", s: "Barselona uçuşu", x: "17:05-də enirsiniz. Bakı reysi 3 yanvar 10:45-də, Terminal 2-dəndir.", k: 1, who: FIVE },
  { t: "15:35", n: "Lissabon → Amsterdam uçuşu", s: "Amsterdam uçuşu", x: "19:30-da enirsən.", k: 1, who: ["Ziya"] },
  { t: "15:36", tl: "—", n: "Sənin uçuşun", x: "Saatını “Uçuşlarım” bölməsinə yaz, burada görünəcək.", who: ["Maksud"], fly: 1 } ] },
] };

// ---------- food: what to eat. pork / alc = shown clearly ----------
const FOOD = [
 { n: "Pastel de nata", e: "🥮", d: "Xırtıldayan xəmirdə isti yumurta kremi. Darçınla.", w: ["mantaug", "pasteis"], p: "~1,50 €" },
 { n: "Arroz de marisco", e: "🥘", d: "Dəniz məhsullu sulu düyü. İki nəfərə bir qazan.", w: ["uma", "lusa"], p: "~18–25 € adambaşı" },
 { n: "Cataplana", e: "🍲", d: "Bağlı mis qazanda balıq, krevet, midiya. Bəzən içinə kolbasa qoyulur: “sem chouriço” deyin.", w: ["cataplana"], p: "~20–25 € adambaşı" },
 { n: "Bacalhau à brás", e: "🐟", d: "Didilmiş bakalyar, nazik kartof, yumurta. Portuqaliyanın ev yeməyi.", w: ["portugues", "submerso"], p: "~14–18 €" },
 { n: "Polvo à lagareiro", e: "🐙", d: "Sobada zeytun yağı ilə bişmiş yumşaq ahtapot.", w: ["lusa", "guelra"], p: "~20–26 €" },
 { n: "Gambas à guilho", e: "🦐", d: "Sarımsaqlı qaynar yağda krevet. Çörəklə.", w: ["uma", "baia"], p: "~12–16 €" },
 { n: "Peixe grelhado", e: "🐠", d: "Köz balığı: robalo (dəniz xanısı), dourada. Qiymət çəki ilədir, əvvəl soruşun.", w: ["marinferno", "pescadoras"], p: "çəki ilə" },
 { n: "Bitoque", e: "🥩", d: "Mal əti steyki, yumurta, kartof. Balıq istəməyənlər üçün.", w: ["emalta", "cantinho"], p: "~13–18 €" },
 { n: "Frango piri-piri", e: "🍗", d: "Acılı köz toyuğu. Halal variantı Zubir-dədir.", w: ["zubir"], p: "~8–12 €" },
 { n: "Travesseiro", e: "🥐", d: "Sintranın badam kremli isti qat xəmiri.", w: ["piriquita"], p: "~2 €" },
 { n: "Queijo de Azeitão", e: "🧀", d: "Qaşıqla yeyilən yumşaq qoyun pendiri, başlanğıc üçün.", w: ["timeout"], p: "~6–9 €" },
 { n: "Caldo verde", e: "🥣", pork: 1, d: "Kələm və kartof şorbası. Adətən içində kolbasa olur: “sem chouriço” deyin.", w: ["portugues"], p: "~4 €" },
 { n: "Bifana, chouriço, presunto, leitão", e: "🥪", pork: 1, d: "Bunların hamısı donuz ətidir. Menyuda bu sözləri görsəniz, bilin.", w: [], p: "" },
 { n: "Ginjinha", e: "🍒", alc: 1, d: "Albalı likoru, kiçik stəkanda. Spirtlidir.", w: [], p: "~1,50 €" },
];

// ---------- Portuguese phrases: [az, portuguese, pronunciation, search words, group] ----------
const PHR = [
 ["Salam (gündüz)","Bom dia","bon dia","salam səhər","Ümumi"], ["Salam (günortadan sonra)","Boa tarde","boa tard","salam","Ümumi"], ["Axşamınız xeyir","Boa noite","boa noyt","axşam","Ümumi"],
 ["Təşəkkür edirəm (kişi / qadın)","Obrigado / Obrigada","obriqadu / obriqada","sağ ol","Ümumi"], ["Zəhmət olmasa","Por favor","pur favor","xahiş","Ümumi"], ["Bağışlayın","Desculpe","dişkulp","üzr","Ümumi"],
 ["Bəli / Xeyr","Sim / Não","sin / nauñ","hə yox","Ümumi"], ["İngiliscə danışırsınız?","Fala inglês?","fala inqleş?","ingilis","Ümumi"], ["Yeni iliniz mübarək!","Feliz Ano Novo!","feliş anu novu!","bayram","Ümumi"], ["Çox gözəldir","É muito bonito","e muytu bonitu","gözəl","Ümumi"],
 ["7 nəfərlik masa, zəhmət olmasa","Uma mesa para sete, por favor","uma meza para set, pur favor","masa yer","Restoran"], ["Rezervimiz var","Temos uma reserva","temuş uma rezerva","rezerv","Restoran"], ["Menyu, zəhmət olmasa","A ementa, por favor","a imenta, pur favor","menyu","Restoran"],
 ["Donuz əti olmadan","Sem carne de porco, por favor","sey karn dı porku, pur favor","donuz","Restoran"], ["Bunun içində donuz əti var?","Isto tem carne de porco?","iştu tey karn dı porku?","donuz","Restoran"], ["Spirtsiz","Sem álcool","sey alkol","spirt içki","Restoran"],
 ["Nə məsləhət görürsünüz?","O que recomenda?","u kı rıkomenda?","məsləhət","Restoran"], ["Adi su, qazsız","Água sem gás","aqua sey qaş","su","Restoran"], ["Qara çay","Chá preto","şa pretu","çay","Restoran"], ["Hesab, zəhmət olmasa","A conta, por favor","a konta, pur favor","hesab çek","Restoran"], ["Çox dadlı idi","Estava delicioso","iştava delisiozu","dadlı","Restoran"], ["Bunu yeməyəcəyik (çörək, zeytun)","Não queremos o couvert","nauñ kıremuş u kuver","kuver çörək pulsuz","Restoran"],
 ["Neçəyədir?","Quanto custa?","kuantu kuşta?","qiymət","Yol"], ["Kartla ödəmək olar?","Posso pagar com cartão?","posu paqar kon kartauñ?","kart","Yol"], ["Bu ünvana, zəhmət olmasa","Para esta morada, por favor","para eşta morada, pur favor","taksi ünvan","Yol"], ["Burada saxlayın","Pare aqui, por favor","par aki, pur favor","dayan","Yol"], ["Tualet haradadır?","Onde é a casa de banho?","ond e a kaza dı banyu?","tualet","Yol"], ["Lift var?","Há elevador?","a ilevador?","lift","Yol"], ["Senior bileti (65 yaş)","Bilhete sénior, por favor","bilyet senior, pur favor","bilet senior","Yol"],
 ["Kömək edin!","Socorro!","sukorru!","imdad","Təcili"], ["Həkim lazımdır","Preciso de um médico","presizu dı un mediku","həkim","Təcili"], ["Aptek haradadır?","Onde é a farmácia?","ond e a farmasia?","aptek","Təcili"], ["Polis çağırın","Chame a polícia","şam a pulisia","polis","Təcili"], ["Çantam oğurlanıb","Roubaram a minha mala","robarauñ a minya mala","oğurluq","Təcili"],
];

const STORIES = {
 comercio: { s: "1755-ci ilin 1 noyabrına qədər burada kral sarayı dururdu. Zəlzələ, sunami və yanğın onu tamamilə dağıtdı, 70 min cildlik kral kitabxanası da məhv oldu. Baş nazir Markiz de Pombal şəhəri yenidən düz küçələrlə qurdu, sarayın yerində isə bu meydan yarandı. Ortadakı atlı heykəl kral I Jozedir: o, zəlzələdən sonra daş binada yatmaqdan qorxub illərlə çadırda yaşayıb.", f: ["Yerlilər hələ də “Terreiro do Paço” — Saray meydanı deyir", "1908-ci ildə kral I Karluş burada öldürülüb"], t: "Çaya enən mərmər pilləkənlər (Cais das Colunas) gün batımında çox gözəldir." },
 castelo: { s: "Təpədəki qalanı XI əsrdə mavrlar tikib. 1147-ci ildə Portuqaliyanın ilk kralı Afonsu Enrikiş uzun mühasirədən sonra səlibçilərin köməyi ilə şəhəri alıb, qala sonra kralların iqamətgahı olub. Bu gün divarlarında gəzib bütün Lissabonu, çayı və 25 Aprel körpüsünü görmək olur.", f: ["Bağında sərbəst gəzən tovuz quşları var", "11 qülləsi var"], t: "Divarlara qalxmaq istəməyənlər üçün girişdəki geniş terras kifayətdir." },
 jeronimos: { s: "Kral I Manuel monastırı 1501-ci ildə, Vasko da Qamanın Hindistana dəniz yolunu açmasından sonra tikdirməyə başlayıb. Tikinti təxminən yüz il çəkib və ədviyyat ticarətindən alınan vergi ilə maliyyələşib. Daşda kəndirlər, dəniz yosunları, lövbərlər oyulub: bu üslub “manuelino” adlanır.", f: ["UNESCO irsi, 1983", "Vasko da Qama və şair Kamoenş burada dəfn olunub", "1755-ci il zəlzələsindən demək olar zərərsiz çıxıb"], t: "Kilsənin növbəsi ilə həyətin növbəsi ayrıdır." },
 belemtower: { s: "Qüllə 1514–1520-ci illərdə Tejo çayının ağzını qorumaq üçün tikilib. Uzaq səfərə çıxan dənizçilərin gördüyü son, qayıdanda gördüyü ilk yer idi. Sonralar gömrük, mayak və həbsxana kimi istifadə olunub.", f: ["UNESCO irsi", "Divarında Avropanın ilk kərgədan təsvirlərindən biri var"], t: "Ən gözəl foto qüllənin sol tərəfindəki sahildəndir." },
 padrao: { s: "Abidə dənizə çıxan gəmi formasındadır. Ən qabaqda Portuqaliya dəniz səfərlərini başladan şahzadə Henrix dayanır, arxasında dənizçilər, xəritəçilər, şairlər. Bugünkü daş abidə 1960-cı ildə, şahzadənin ölümünün 500 illiyinə tikilib.", f: ["Hündürlüyü 56 metr", "Qarşıdakı yerdə 50 metrlik mərmər külək gülü və dünya xəritəsi var"] },
 pasteis: { s: "XIX əsrin əvvəlində monastırlar bağlananda rahiblər dolanmaq üçün şirniyyat satmağa başladılar. 1837-ci ildə bu resept yaxınlıqdakı şəkər zavodunun sahibinə satıldı və həmin vaxtdan burada bişirilir. Tam resepti yalnız bir neçə usta bilir.", f: ["1837-ci ildən", "Yalnız buradakılar “Pastel de Belém” adlanır, qalan hər yerdə “pastel de nata”"], t: "İçəridə yüzlərlə yerlik zal var: çöldəki növbə yalnız paket üçündür." },
 carmo: { s: "Qotik monastır 1389-cu ildə sərkərdə Nunu Alvareş Pereyra tərəfindən qurulub. 1755-ci il 1 noyabr səhəri, bayram duası vaxtı zəlzələ damı uçurdu. Sonra onu qəsdən bərpa etmədilər: açıq tağlar o günün xatirəsidir.", f: ["Yanındakı meydanda 1974-cü il Qərənfil inqilabı qələbə çalıb"], t: "Yanındakı Santa Justa lifti hazırda bağlıdır, amma terrasın mənzərəsi pulsuzdur." },
 alfama: { s: "Alfama adı ərəbcə “əl-hammə” — isti bulaq sözündəndir. Məhəllə bərk qaya üzərində olduğu üçün 1755-ci il zəlzələsindən salamat çıxıb. Dar dalanlarda balıqçılar və dənizçilər yaşayıb, həsrət mahnısı olan fado da belə küçələrdə yaranıb.", f: ["Fado 2011-ci ildən UNESCO siyahısındadır"], t: "Yuxarıdan, Portas do Sol-dan aşağı enin." },
 corrido: { s: "Fado “tale” deməkdir. Bir müğənni, bir portuqal gitarası, bir klassik gitara; mövzu çox vaxt “saudade” — tərcüməsi olmayan həsrət hissidir. Ən məşhur ifaçısı Amaliya Rodrigeş olub. Mahnı başlayanda işıq azaldılır və zalda heç kim danışmır.", f: ["Alqış mahnıdan sonra"] },
 pena: { s: "Dağdakı köhnə monastırın xarabalığını 1838-ci ildə kral II Fernandu alıb və xəyalındakı sarayı tikdirib. Sarayda qotik, mavr və renessans üslubları qəsdən qarışdırılıb. Portuqaliyanın son kraliçası Amelia 1910-cu ildə sürgünə getməzdən əvvəl son gecəsini burada keçirib.", f: ["UNESCO irsi, 1995", "Otaqlar kral ailəsinin tərk etdiyi kimi saxlanılıb"], t: "Dumanlı gündə də gözəldir, amma külək üçün gödəkçə lazımdır." },
 regaleira: { s: "XX əsrin əvvəlində milyonçu Karvalyu Monteyru italyan memar Luici Maniniyə simvollarla dolu bir bağ sifariş edib. Ən məşhur yeri 27 metrlik tərs qülləyə bənzəyən quyudur: spiral pilləkənlə aşağı enib tunellərlə şəlaləyə çıxırlar. Onun mason və tampliyer rəmzləri ilə bağlı olduğu deyilir.", f: ["Quyudan heç vaxt su çəkilməyib"], t: "Quyuya yuxarı girişdən düşün, aşağıdan çıxmaq yorucudur." },
 sintrapal: { s: "Portuqaliyada ən uzun müddət yaşayış olan kral sarayıdır: krallar burada təxminən səkkiz əsr boyunca yay və ov mövsümünü keçiriblər. Üstündəki iki nəhəng ağ konus mətbəx bacalarıdır, hündürlüyü 33 metrdir.", f: ["Qu quşları və sağsağanlar zalı məşhurdur"] },
 roca: { s: "Romalılar bu tərəfləri dünyanın sonu sayırdılar. Şair Kamoenş isə yazıb ki, burada quru bitir, dəniz başlayır; bu sözlər abidənin daşına həkk olunub. Qaya okeandan təxminən 140 metr yüksəkdir, 1772-ci ildən burada mayak işləyir.", f: ["Avropa materikinin ən qərb nöqtəsi"], t: "Turizm ofisində adınıza “ən qərb nöqtədə oldum” sertifikatı almaq olur." },
 boca: { s: "Okean əsrlər boyu əhəng qayanı yuyub mağara açıb, sonra mağaranın damı uçub. Fırtınalı gündə dalğalar buradan yuxarı fəvvarə kimi vurur, adı da buradandır.", f: ["1896-cı ildə burada çəkilmiş dalğa kadrı Portuqaliyada çəkilən ilk filmlərdəndir"] },
 oceanario: { s: "Okeanarium 1998-ci ilin dünya sərgisi EXPO üçün suyun üzərində tikilib. Ortada beş milyon litrlik bir hovuz var, ətrafındakı dörd zal dörd okeanı göstərir. Köpəkbalıqları, skatlar və nəhəng ay-balığı bir yerdə üzür.", f: ["1998-ci ildə açılıb", "Dəniz su samurları ən sevimli sakinlərdir"], t: "Əsas hovuza iki mərtəbədən baxılır, oturacaqlar var." },
 bertrand: { s: "Kitab evi 1732-ci ildə açılıb. 1755-ci il zəlzələsi binanı dağıtdıqdan sonra indiki yerinə köçüb və o vaxtdan fasiləsiz işləyir. Ginnes kitabı onu dünyanın ən köhnə fəaliyyətdə olan kitab mağazası sayır.", f: ["1732-ci ildən"], t: "Aldığınız kitaba xüsusi möhür vurdura bilərsiniz." },
};
const PHOTO = { comercio: ["Cais das Colunas pilləkənlərindən çaya doğru.", "Gün batımı, ~17:10"], portas: ["Terrasın sol küncündən damlar və çay.", "~16:45"], monte: ["Bütün şəhər və qala bir kadrda.", "Gün batımı"], jeronimos: ["Qarşıdakı bağdan, fəvvarənin yanından.", "Səhər"], belemtower: ["Sol tərəfdəki sahildən.", "Günorta sonrası"], pena: ["Sarı terrasın tağlarından.", "Açılışdan dərhal sonra"], roca: ["Daş xaçın yanından, arxada qayalar.", "Açıq havada"] };
const TICKETS = {
 pena: ["https://www.parquesdesintra.pt/en/", "28 dekabr 10:30 üçün onlayn, vaxtlı bilet alın."], jeronimos: ["https://www.museusemonumentos.pt/pt/pagina/bilhetes", "29 dekabr 10:00 üçün onlayn alın."], belemtower: ["https://www.museusemonumentos.pt/pt/pagina/bilhetes", "Qüllədə kassa yoxdur, bilet onlayn satılır."],
 regaleira: ["https://www.regaleira.pt", "30 dəqiqəlik vaxt aralığı ilə, onlayn."], castelo: ["https://castelodesaojorge.pt", "Onlayn bilet kassa növbəsini qısaldır."], oceanario: ["https://www.oceanario.pt", "Onlayn 10% ucuzdur."],
};
const TODO = [
 ["fado", "Fado axşamı, 27 dekabr 20:00", "2026-12-27"], ["pena", "Pena sarayı bileti, 28 dekabr 10:30", "2026-12-28"], ["jeronimos", "Jeronimuş bileti, 29 dekabr 10:00", "2026-12-29"], ["marinferno", "Kaşkayşda nahar, 30 dekabr 13:15", "2026-12-30"], ["nye", "Yeni il şamı, 31 dekabr 20:00", "2026-12-31"],
];
const INFO_HTML = `<div class="info">
<div class="card warn"><h3>Bilməli olduğunuz 5 şey</h3><ul>
<li><b>31 dekabrda metro tətili</b> elan olunub (24 saat). Dəqiq vəziyyəti bir gün əvvəl metrolisboa.pt saytında yoxlayın. Qatarlarda (CP) 31 dekabr 20:00 – 1 yanvar 06:00 tətil var.</li>
<li><b>Cibgirlər:</b> 28 nömrəli tramvay, Baixa və Yeni il izdihamı. Telefon və pasport öndə, bağlı cibdə.</li>
<li><b>Masadakı çörək, zeytun, pendir pulludur</b> (“couvert”). Yemirsinizsə, qaytarın.</li>
<li><b>65+ yaşa endirim</b> var: Jeronimuş və Belem qülləsi yarı qiymətə. Pasport göstərin.</li>
<li><b>Daş döşəmə yağışda sürüşkəndir.</b> Altı rezin ayaqqabı geyin.</li></ul></div>
<div class="card"><h3>Nəqliyyat</h3><ul>
<li><b>7 nəfər:</b> Bolt və Uber-də “XL” / “Van” seçin, çox vaxt iki taksidən ucuz və rahatdır.</li>
<li><b>Metro və avtobus:</b> bir gediş 1,90 €, 24 saat 7,25 €. Sintra və Kaşkayş qatarı daxil 24 saatlıq bilet 11,40 €. Hər nəfərə ayrı kart lazımdır.</li>
<li><b>Glória, Bica və Lavra funikulyorları, Santa Justa lifti bağlıdır.</b> Graça funikulyoru işləyir (07:00–21:00).</li>
<li>Hava limanından mərkəzə taksi ~20–30 dəq.</li></ul></div>
<div class="card"><h3>Pul</h3><ul><li>Avro. Kart demək olar hər yerdə keçir, kiçik kafelər üçün 30–50 € nağd saxlayın.</li><li>Terminal soruşsa, həmişə <b>EUR</b> seçin, manat yox.</li><li>Bahşiş məcburi deyil: razı qalsanız 5–10%.</li><li>Bankomat üçün “Multibanco” yazılanı seçin, “Euronet” bahadır.</li></ul></div>
<div class="card"><h3>Saat və hava</h3><ul><li>Lissabon Bakıdan <b>4 saat</b>, Barselona və Amsterdam <b>3 saat</b> geridir.</li><li>Gündüz ~15°, gecə ~8°, yağış tez-tez olur. Yığılan çətir və su keçirməyən gödəkçə götürün.</li><li>Gün ~17:20-də batır.</li></ul></div>
<div class="card"><h3>Yemək vaxtları</h3><ul><li>Nahar 12:30–15:00, şam 19:30-dan sonra. Arada çox mətbəx bağlı olur.</li><li>7 nəfərlə restorana həmişə rezerv edin.</li></ul></div>
<div class="card"><h3>Təcili</h3><ul><li><a href="tel:112"><b>112</b></a> — təcili yardım, polis, yanğın (ingiliscə danışırlar)</li><li><a href="tel:+351808242424"><b>808 24 24 24</b></a> — SNS 24, tibbi məsləhət</li><li>CUF Tejo xəstəxanası, 24 saat: Av. José Manuel de Mello 171</li></ul></div>
<div class="note" style="text-align:center">Qiymət və saatlar dekabrda yoxlanılıb, dəyişə bilər.</div></div>`;
const PACK = [
 ["Sənədlər və pul", ["Pasport və Şengen vizası", "Uçuş biletləri, telefonda da", "Səfər sığortası", "Bank kartı, xaricdə işləməsi yoxlanılıb", "30–50 € nağd"]],
 ["Uçuşdan əvvəl", ["Onlayn qeydiyyat (AZAL və Vueling ayrıca)", "Baqaj çəkisi hər iki reys üçün yoxlanılıb", "Portuqaliya üçün internet: eSIM və ya rouminq", "Tətbiqdə bildirişlər və yer icazəsi açıqdır"]],
 ["Geyim", ["Altı sürüşməyən rahat ayaqqabı", "Su keçirməyən gödəkçə", "Şərf və papaq, Roka burnu küləklidir", "Fado və Yeni il şamı üçün səliqəli geyim"]],
 ["Əl çantası", ["Daimi dərmanlar", "Telefon doldurucu və powerbank", "Yığılan çətir (Yeni il meydanına buraxılmır)", "Öndə gəzdirmək üçün kiçik çanta"]],
];
const HELP = [
 ["Bu gün", "İndi nə var, sonra nə var. Günün bütün planı “Plan” bölməsindədir."],
 ["Uçuşlarım", "Yalnız öz reyslərin, bron kodun və yerin. Yeni reys əlavə etmək üçün “Uçuş əlavə et”. Bron kodunu səndən başqa heç kim görmür."],
 ["Xərclər", "<b>Özüm</b> — yalnız sən görürsən. <b>Ailəm</b> — yalnız ailən görür. <b>Hamı</b> — 7 nəfərə bərabər bölünür. <b>Seçim</b> — istədiyin adamlar. Hesablaşma ailələr arasında bir rəqəmlə çıxır."],
 ["Tərcümə", "Türkcə, rusca və ya ingiliscə danış, portuqalca səsli oxunur. Onlar danışanda da seçdiyin dilə çevirir. Dayandırmaq üçün mikrofona yenidən bas."],
 ["Hazırlıq siyahısı", "Rezervlər hamı üçün ortaqdır, qalanı yalnız sənindir."],
 ["Kim hara?", "Ayrılanda hərə harada olduğunu yazır, görüş yeri və vaxtı təyin edir. Hamıya bir bildiriş gedir."],
 ["Yemək", "Nə yemək və harada. Donuz əti və spirtli olanlar qeyd olunub."],
 ["Nədir bu?", "Abidənin şəklini çək — tarixini danışır. Menyunun şəklini çək — tərcümə edir."],
 ["Bildirişlər", "Səhər günün planı, lazım olanda axşam bir qeyd, uçuşdan 3 saat əvvəl xatırlatma. Başqa heç nə."],
];
if (typeof module !== "undefined") module.exports = { PLAN0, POI, P, STORIES, FOOD, byId, TICKETS };
