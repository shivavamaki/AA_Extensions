"use strict";

/*
 * medical-glossary.js
 *
 * Two-layer translation:
 *
 * Layer 1 — PATTERNS (sentence-level regex)
 *   matchPattern(text, lang) tries each pattern in order.
 *   If matched, returns the fully-translated sentence immediately.
 *   No Google API call needed.
 *
 * Layer 2 — TERMS (word-level glossary)
 *   applyGlossary() in translate-core.js uses MEDICAL_GLOSSARY
 *   for word substitutions on text that didn't match any pattern.
 *
 * Pattern syntax:
 *   Each entry: { re: RegExp, fn: (match, lang) => string }
 *   Capture groups in `re` are passed to `fn` as m[1], m[2], ...
 *
 * Variables used in templates:
 *   {N}   = number of units (tablets, capsules, drops, sprays)
 *   {U}   = unit name (already translated)
 *   {F}   = frequency (once/twice/3x etc., already translated)
 *   {T}   = timing (before/after breakfast etc., already translated)
 *   {D}   = number of days
 */

/* ── Shared number/unit helpers ─────────────────────────────── */

// Translate digit quantity to word in target lang (optional, used by some langs)
function _qty(n, lang) {
  const MAP = {
    th:    ["", "หนึ่ง","สอง","สาม","สี่","ห้า","หก","เจ็ด","แปด","เก้า","สิบ"],
    lo:    ["", "ໜຶ່ງ","ສອງ","ສາມ","ສີ່","ຫ້າ","ຫົກ","ເຈັດ","ແປດ","ເກົ້າ","ສິບ"],
    my:    ["", "တစ်","နှစ်","သုံး","လေး","ငါး","ခြောက်","ခုနစ်","ရှစ်","ကိုး","တစ်ဆယ်"],
    km:    ["", "មួយ","ពីរ","បី","បួន","ប្រាំ","ប្រាំមួយ","ប្រាំពីរ","ប្រាំបី","ប្រាំបួន","ដប់"],
    "zh-CN":["","一","二","三","四","五","六","七","八","九","十"],
    "zh-TW":["","一","二","三","四","五","六","七","八","九","十"],
    ja:    ["","1","2","3","4","5","6","7","8","9","10"],
    ko:    ["","1","2","3","4","5","6","7","8","9","10"],
    ar:    ["","واحد","اثنان","ثلاثة","أربعة","خمسة","ستة","سبعة","ثمانية","تسعة","عشرة"],
    hi:    ["","एक","दो","तीन","चार","पाँच","छह","सात","आठ","नौ","दस"],
    vi:    ["","một","hai","ba","bốn","năm","sáu","bảy","tám","chín","mười"],
  };
  const words = MAP[lang];
  if (!words) return String(n);
  const i = parseInt(n);
  return (i >= 1 && i <= 10) ? words[i] : String(n);
}

// Unit translation: "tablet"/"capsule"/"drop"/"spray"/"ml"/"bottle"/"vial"/...
function _unit(raw, lang, count) {
  const r = raw.toLowerCase().replace(/s$/, ""); // singularise
  const UNITS = {
    tablet:  { th:"เม็ด", lo:"ເມັດ", my:"ဆေးပြား", km:"គ្រាប់", vi:"viên",   "zh-CN":"片", "zh-TW":"錠",  ja:"錠",    ko:"정",   ar:"قرص",   hi:"गोली",  id:"tablet", ms:"tablet", ru:"таблетку", fr:"comprimé", de:"Tablette", es:"comprimido", pt:"comprimido", tr:"tablet" },
    capsule: { th:"แคปซูล", lo:"ແຄັບຊູນ", my:"တောင့်", km:"កម្រៀប",  vi:"viên nang","zh-CN":"粒", "zh-TW":"粒",  ja:"カプセル",ko:"캡슐", ar:"كبسولة", hi:"कैप्सूल",id:"kapsul",ms:"kapsul", ru:"капсулу",  fr:"gélule",  de:"Kapsel",    es:"cápsula",    pt:"cápsula",   tr:"kapsül" },
    drop:    { th:"หยด",   lo:"ຢອດ",  my:"စက်",   km:"ដំណក់",  vi:"giọt",  "zh-CN":"滴", "zh-TW":"滴",  ja:"滴",    ko:"방울",ar:"قطرة",  hi:"बूँद",  id:"tetes",  ms:"titik",  ru:"каплю",   fr:"goutte",  de:"Tropfen",   es:"gota",       pt:"gota",      tr:"damla" },
    spray:   { th:"ครั้ง", lo:"ເທື່ອ",my:"ဖျန်း",  km:"ដង",     vi:"lần",   "zh-CN":"喷", "zh-TW":"噴",  ja:"回",    ko:"번",  ar:"رشة",   hi:"स्प्रे",id:"semprotan",ms:"semburan",ru:"вдох",  fr:"bouffée", de:"Hub",       es:"pulverización",pt:"pulverização",tr:"puf" },
    ml:       { th:"มล.",  lo:"ມລ",   my:"မီလီ",  km:"មីលីលីត្រ",vi:"ml",  "zh-CN":"毫升","zh-TW":"毫升",ja:"ml",   ko:"ml",  ar:"مل",    hi:"मिली",  id:"ml",     ms:"ml",     ru:"мл",      fr:"ml",      de:"ml",        es:"ml",         pt:"ml",        tr:"ml" },
    bottle:  { th:"ขวด",   lo:"ຂວດ",  my:"ပုလင်း", km:"ដប",     vi:"chai",  "zh-CN":"瓶", "zh-TW":"瓶",  ja:"本",    ko:"병",  ar:"زجاجة", hi:"बोतल",  id:"botol",  ms:"botol",  ru:"флакон",  fr:"flacon",  de:"Flasche",   es:"frasco",     pt:"frasco",    tr:"şişe" },
    vial:    { th:"ขวด",   lo:"ຂວດ",  my:"ပုလင်း", km:"ដប",     vi:"lọ",    "zh-CN":"瓶", "zh-TW":"瓶",  ja:"バイアル",ko:"바이알",ar:"قارورة",hi:"शीशी",  id:"vial",   ms:"vial",   ru:"флакон",  fr:"flacon",  de:"Fläschchen",es:"vial",       pt:"frasco",    tr:"flakon" },
    box:     { th:"กล่อง", lo:"ກ່ອງ", my:"သေတ္တာ", km:"ប្រអប់",  vi:"hộp",   "zh-CN":"盒", "zh-TW":"盒",  ja:"箱",    ko:"상자",ar:"علبة",  hi:"डिब्बा",id:"kotak",  ms:"kotak",  ru:"коробку", fr:"boîte",   de:"Schachtel", es:"caja",       pt:"caixa",     tr:"kutu" },
    ampoule: { th:"แอมพูล",lo:"ຫຼອດ", my:"အင်ပူး", km:"ដបតូច", vi:"ống",   "zh-CN":"安瓿","zh-TW":"安瓿",ja:"アンプル",ko:"앰플",ar:"أمبولة",hi:"एम्पुल",id:"ampul",  ms:"ampul",  ru:"ампулу",  fr:"ampoule", de:"Ampulle",   es:"ampolla",    pt:"ampola",    tr:"ampul" },
    tube:    { th:"หลอด", lo:"ຫຼອດ", my:"ပိုက်",  km:"បំពង់",   vi:"tuýp",  "zh-CN":"管", "zh-TW":"管",  ja:"チューブ",ko:"튜브",ar:"أنبوب", hi:"ट्यूब",id:"tabung", ms:"tiub",   ru:"тюбик",   fr:"tube",    de:"Tube",      es:"tubo",       pt:"tubo",      tr:"tüp" },
    sachet:  { th:"ซอง",  lo:"ຊອງ",  my:"ထုပ်",   km:"កញ្ចប់", vi:"gói",   "zh-CN":"袋", "zh-TW":"包",  ja:"袋",    ko:"포",  ar:"كيس",   hi:"पाउच",  id:"sachet", ms:"sachet", ru:"пакетик",fr:"sachet",  de:"Beutel",    es:"sobre",      pt:"sachê",     tr:"poşet" },
    syringe: { th:"กระบอก",lo:"ກະບອກ",my:"ဆေးထိုးအပ်",km:"ស្រាំ",vi:"ống tiêm","zh-CN":"支","zh-TW":"支", ja:"本",    ko:"개",  ar:"محقنة", hi:"सिरिंज",id:"jarum",  ms:"picagari",ru:"шприц",   fr:"seringue",de:"Spritze",   es:"jeringa",    pt:"seringa",   tr:"şırınga" },
    patch:   { th:"แผ่น", lo:"ແຜ່ນ",  my:"ပြင်",    km:"ប្លែក",  vi:"miếng", "zh-CN":"贴",  "zh-TW":"貼",   ja:"枚",         ko:"장",   ar:"لصقة",  hi:"पैच",   id:"lembar", ms:"keping",  ru:"пластырь", fr:"timbre",  de:"Pflaster",  es:"parche",     pt:"adesivo",   tr:"yama" },
    pack:    { th:"แพ็ค", lo:"ແພັກ", my:"ထုပ်",   km:"កញ្ចប់", vi:"gói",   "zh-CN":"包", "zh-TW":"包",  ja:"パック",ko:"팩",  ar:"عبوة",  hi:"पैक",   id:"paket",  ms:"pek",    ru:"упаковку",fr:"paquet",  de:"Packung",   es:"paquete",    pt:"pacote",    tr:"paket" },
    piece:   { th:"ชิ้น", lo:"ອັນ",  my:"ခု",     km:"គ្រឿង",  vi:"chiếc", "zh-CN":"个", "zh-TW":"個",  ja:"個",    ko:"개",  ar:"قطعة",  hi:"टुकड़ा",id:"buah",   ms:"biji",   ru:"штуку",   fr:"pièce",   de:"Stück",     es:"unidad",     pt:"unidade",   tr:"adet" },
  };
  // Aliases
  const aliases = {
    millilitre:"ml", milliliter:"ml", millitre:"ml", millilitr:"ml", litre:"ml", liter:"ml",
    ampule:"ampoule", amp:"ampoule",
    pcs:"piece", pc:"piece",
    puff:"spray",  // metered-dose inhaler puff
  };
  const rr = aliases[r] || r;
  const map = UNITS[rr];
  if (!map) return raw;
  return map[lang] || raw;
}

// Frequency translation
function _freq(raw, lang) {
  const r = raw.toLowerCase().trim();
  const FREQ = {
    "once daily":        { th:"วันละ 1 ครั้ง",   lo:"ມື້ລະ 1 ເທື່ອ",  my:"တစ်နေ့ တစ်ကြိမ်",   km:"ថ្ងៃ 1 ដង",     vi:"1 lần/ngày",    "zh-CN":"每天一次",  "zh-TW":"每天一次",  ja:"1日1回",   ko:"하루 1회",  ar:"مرة يومياً",     hi:"दिन में एक बार", id:"sekali sehari",  ms:"sekali sehari",  ru:"один раз в день",  fr:"une fois par jour",  de:"einmal täglich",     es:"una vez al día",    tr:"günde bir kez" },
    "twice daily":       { th:"วันละ 2 ครั้ง",   lo:"ມື້ລະ 2 ເທື່ອ",  my:"တစ်နေ့ နှစ်ကြိမ်",  km:"ថ្ងៃ 2 ដង",     vi:"2 lần/ngày",    "zh-CN":"每天两次",  "zh-TW":"每天兩次",  ja:"1日2回",   ko:"하루 2회",  ar:"مرتين يومياً",   hi:"दिन में दो बार",id:"dua kali sehari", ms:"dua kali sehari", ru:"два раза в день",  fr:"deux fois par jour", de:"zweimal täglich",    es:"dos veces al día",  tr:"günde iki kez" },
    "three times daily": { th:"วันละ 3 ครั้ง",   lo:"ມື້ລະ 3 ເທື່ອ",  my:"တစ်နေ့ သုံးကြိမ်",  km:"ថ្ងៃ 3 ដង",     vi:"3 lần/ngày",    "zh-CN":"每天三次",  "zh-TW":"每天三次",  ja:"1日3回",   ko:"하루 3회",  ar:"ثلاث مرات يومياً",hi:"दिन में तीन बार",id:"tiga kali sehari",ms:"tiga kali sehari",ru:"три раза в день",  fr:"trois fois par jour",de:"dreimal täglich",   es:"tres veces al día", tr:"günde üç kez" },
    "four times daily":  { th:"วันละ 4 ครั้ง",   lo:"ມື້ລະ 4 ເທື່ອ",  my:"တစ်နေ့ လေးကြိမ်",   km:"ថ្ងៃ 4 ដង",     vi:"4 lần/ngày",    "zh-CN":"每天四次",  "zh-TW":"每天四次",  ja:"1日4回",   ko:"하루 4회",  ar:"أربع مرات يومياً",hi:"दिन में चार बार",id:"empat kali sehari",ms:"empat kali sehari",ru:"четыре раза в день",fr:"quatre fois par jour",de:"viermal täglich",es:"cuatro veces al día",tr:"günde dört kez" },
    "every 4 hours":     { th:"ทุก 4 ชั่วโมง",  lo:"ທຸກ 4 ຊົ່ວໂມງ",my:"နာရီ 4 ကြိမ်တစ်",  km:"រៀងរាល់ 4 ម៉ោង",vi:"mỗi 4 giờ",     "zh-CN":"每4小时",   "zh-TW":"每4小時",  ja:"4時間毎",  ko:"4시간마다",ar:"كل 4 ساعات",     hi:"हर 4 घंटे",    id:"setiap 4 jam",   ms:"setiap 4 jam",   ru:"каждые 4 часа",    fr:"toutes les 4 heures", de:"alle 4 Stunden",    es:"cada 4 horas",      tr:"her 4 saatte" },
    "every 6 hours":     { th:"ทุก 6 ชั่วโมง",  lo:"ທຸກ 6 ຊົ່ວໂມງ",my:"နာရီ 6 ကြိမ်တစ်",  km:"រៀងរាល់ 6 ម៉ោង",vi:"mỗi 6 giờ",     "zh-CN":"每6小时",   "zh-TW":"每6小時",  ja:"6時間毎",  ko:"6시간마다",ar:"كل 6 ساعات",     hi:"हर 6 घंटे",    id:"setiap 6 jam",   ms:"setiap 6 jam",   ru:"каждые 6 часов",   fr:"toutes les 6 heures", de:"alle 6 Stunden",    es:"cada 6 horas",      tr:"her 6 saatte" },
    "every 8 hours":     { th:"ทุก 8 ชั่วโมง",  lo:"ທຸກ 8 ຊົ່ວໂມງ",my:"နာရီ 8 ကြိမ်တစ်",  km:"រៀងរាល់ 8 ម៉ោង",vi:"mỗi 8 giờ",     "zh-CN":"每8小时",   "zh-TW":"每8小時",  ja:"8時間毎",  ko:"8시간마다",ar:"كل 8 ساعات",     hi:"हर 8 घंटे",    id:"setiap 8 jam",   ms:"setiap 8 jam",   ru:"каждые 8 часов",   fr:"toutes les 8 heures", de:"alle 8 Stunden",    es:"cada 8 horas",      tr:"her 8 saatte" },
    "every 12 hours":    { th:"ทุก 12 ชั่วโมง", lo:"ທຸກ 12 ຊົ່ວໂມງ",my:"နာရီ 12 ကြိမ်တစ်",km:"រៀងរាល់ 12 ម៉ោង",vi:"mỗi 12 giờ",   "zh-CN":"每12小时",  "zh-TW":"每12小時", ja:"12時間毎", ko:"12시간마다",ar:"كل 12 ساعة",   hi:"हर 12 घंटे",   id:"setiap 12 jam",  ms:"setiap 12 jam",  ru:"каждые 12 часов",  fr:"toutes les 12 heures",de:"alle 12 Stunden",  es:"cada 12 horas",     tr:"her 12 saatte" },
    "once a week":       { th:"สัปดาห์ละ 1 ครั้ง",lo:"ອາທິດລະ 1 ເທື່ອ",my:"တစ်ပတ် တစ်ကြိမ်",km:"ម្តងក្នុងមួយសប្តាហ៍",vi:"1 lần/tuần","zh-CN":"每周一次","zh-TW":"每週一次",ja:"週1回",   ko:"주 1회",  ar:"مرة في الأسبوع", hi:"सप्ताह में एक बार",id:"sekali seminggu",ms:"sekali seminggu",ru:"один раз в неделю",fr:"une fois par semaine",de:"einmal wöchentlich",es:"una vez a la semana",tr:"haftada bir kez" },
    "once at bedtime":   { th:"วันละ 1 ครั้ง ก่อนนอน",lo:"ກ່ອນນອນ 1 ເທື່ອ",my:"အိပ်ရာမဝင်မီ တစ်ကြိမ်",km:"មុនពេលគេង 1 ដង",vi:"1 lần trước khi ngủ","zh-CN":"睡前一次","zh-TW":"睡前一次",ja:"就寝前1回",ko:"취침 전 1회",ar:"مرة واحدة عند النوم",hi:"सोने से पहले एक बार",id:"sekali sebelum tidur",ms:"sekali sebelum tidur",ru:"один раз перед сном",fr:"une fois au coucher",de:"einmal zur Schlafenszeit",es:"una vez al acostarse",tr:"yatmadan önce bir kez" },
  };
  // Detect & strip PRN suffix so it can be appended after frequency lookup
  const PRN_SUFFIX = {
    th:"เมื่อมีอาการ",        lo:"ເມື່ອມີອາການ",     my:"လိုအပ်သောအခါ",      km:"ពេលត្រូវការ",
    vi:"khi cần",            "zh-CN":"必要时",        "zh-TW":"必要時",        ja:"必要時",
    ko:"필요 시",            ar:"عند الحاجة",        hi:"जरूरत पड़ने पर",     id:"bila perlu",
    ms:"bila perlu",         ru:"при необходимости", fr:"si nécessaire",       de:"bei Bedarf",
    es:"si es necesario",    pt:"se necessário",     tr:"gerektiğinde",
  };
  const prnRe = /\b(if\s+needed|when\s+needed|as\s+needed|prn|p\.r\.n\.?)\b/i;
  const isPrn = prnRe.test(r);
  const rNoPrn = isPrn ? r.replace(prnRe, "").replace(/\s+/g, " ").trim() : r;

  // Normalise input
  const norm = rNoPrn
    // "N times a day" / "N times daily" / "N times per day" → canonical
    .replace(/\b(\d+)\s*times?\s*(?:a|per)?\s*day\b/i, (_, n) => {
      const i = parseInt(n);
      if (i === 1) return "once daily";
      if (i === 2) return "twice daily";
      if (i === 3) return "three times daily";
      if (i === 4) return "four times daily";
      return `${n} times daily`;
    })
    .replace(/\b(\d+)\s*times?\s*daily\b/i, (_, n) => {
      const i = parseInt(n);
      if (i === 1) return "once daily";
      if (i === 2) return "twice daily";
      if (i === 3) return "three times daily";
      if (i === 4) return "four times daily";
      return `${n} times daily`;
    })
    .replace(/\bonce\s+daily\b/i, "once daily")
    .replace(/\btwice\s+daily\b/i, "twice daily")
    .replace(/\bevery\s+(\d+)\s*hours?\b/i, (_, h) => `every ${h} hours`)
    .replace(/\bonce\s+a\s+week\b/i, "once a week")
    .replace(/\bat\s+bedtime\b/i, "once at bedtime");

  // Standalone PRN (no frequency given) — just return "when needed"
  if (isPrn && !norm) return PRN_SUFFIX[lang] || null;

  const hours = norm.match(/^every (\d+) hours$/);
  const map = FREQ[norm] || (hours ? Object.fromEntries(
    Object.entries(FREQ["every 4 hours"]).map(([code, value]) => [code, value.replace(/4/g, hours[1])])
  ) : null);
  if (!map) return null;
  const base = map[lang] || null;
  if (!base) return null;
  if (!isPrn) return base;
  const suffix = PRN_SUFFIX[lang];
  return suffix ? `${base} ${suffix}` : base;
}

// Timing translation
function _timing(raw, lang) {
  const r = raw.toLowerCase().trim();
  const TIMING = {
    "before breakfast":      { th:"ก่อนอาหารเช้า",    lo:"ກ່ອນອາຫານເຊົ້າ",  my:"မနက်စာမစားမီ",       km:"មុនអាហារពេលព្រឹក",    vi:"trước bữa sáng",   "zh-CN":"早饭前",    "zh-TW":"早飯前",   ja:"朝食前",    ko:"아침 식사 전",  ar:"قبل الإفطار",       hi:"नाश्ते से पहले",  id:"sebelum sarapan", ms:"sebelum sarapan",  ru:"до завтрака",         fr:"avant le petit-déjeuner",de:"vor dem Frühstück",  es:"antes del desayuno",  tr:"kahvaltıdan önce" },
    "after breakfast":       { th:"หลังอาหารเช้า",     lo:"ຫຼັງອາຫານເຊົ້າ",  my:"မနက်စာစားပြီးနောက်",  km:"ក្រោយអាហារពេលព្រឹក",  vi:"sau bữa sáng",    "zh-CN":"早饭后",    "zh-TW":"早飯後",   ja:"朝食後",    ko:"아침 식사 후",  ar:"بعد الإفطار",       hi:"नाश्ते के बाद",  id:"setelah sarapan", ms:"setelah sarapan",  ru:"после завтрака",      fr:"après le petit-déjeuner",de:"nach dem Frühstück", es:"después del desayuno",tr:"kahvaltıdan sonra" },
    "before lunch":          { th:"ก่อนอาหารกลางวัน",  lo:"ກ່ອນອາຫານທ່ຽງ",   my:"နေ့လည်စာမစားမီ",      km:"មុនអាហារថ្ងៃត្រង់",   vi:"trước bữa trưa",  "zh-CN":"午饭前",    "zh-TW":"午飯前",   ja:"昼食前",    ko:"점심 식사 전",  ar:"قبل الغداء",        hi:"दोपहर के खाने से पहले",id:"sebelum makan siang",ms:"sebelum makan tengah hari",ru:"до обеда",    fr:"avant le déjeuner",   de:"vor dem Mittagessen",es:"antes del almuerzo",  tr:"öğle yemeğinden önce" },
    "after lunch":           { th:"หลังอาหารกลางวัน",  lo:"ຫຼັງອາຫານທ່ຽງ",   my:"နေ့လည်စာစားပြီးနောက်",km:"ក្រោយអាហារថ្ងៃត្រង់", vi:"sau bữa trưa",   "zh-CN":"午饭后",    "zh-TW":"午飯後",   ja:"昼食後",    ko:"점심 식사 후",  ar:"بعد الغداء",        hi:"दोपहर के खाने के बाद",id:"setelah makan siang",ms:"setelah makan tengah hari",ru:"после обеда",  fr:"après le déjeuner",   de:"nach dem Mittagessen",es:"después del almuerzo",tr:"öğle yemeğinden sonra" },
    "before dinner":         { th:"ก่อนอาหารเย็น",     lo:"ກ່ອນອາຫານແລງ",    my:"ညနေစာမစားမီ",        km:"មុនអាហារពេលល្ងាច",    vi:"trước bữa tối",   "zh-CN":"晚饭前",    "zh-TW":"晚飯前",   ja:"夕食前",    ko:"저녁 식사 전",  ar:"قبل العشاء",        hi:"रात के खाने से पहले",id:"sebelum makan malam",ms:"sebelum makan malam",ru:"до ужина",          fr:"avant le dîner",       de:"vor dem Abendessen", es:"antes de la cena",    tr:"akşam yemeğinden önce" },
    "after dinner":          { th:"หลังอาหารเย็น",      lo:"ຫຼັງອາຫານແລງ",    my:"ညနေစာစားပြီးနောက်",  km:"ក្រោយអាហារពេលល្ងាច",  vi:"sau bữa tối",    "zh-CN":"晚饭后",    "zh-TW":"晚飯後",   ja:"夕食後",    ko:"저녁 식사 후",  ar:"بعد العشاء",        hi:"रात के खाने के बाद",id:"setelah makan malam",ms:"setelah makan malam",ru:"после ужина",        fr:"après le dîner",       de:"nach dem Abendessen",es:"después de la cena",  tr:"akşam yemeğinden sonra" },
    "before meal":           { th:"ก่อนอาหาร",          lo:"ກ່ອນອາຫານ",       my:"ထမင်းမစားမီ",         km:"មុនពេលញ៉ាំ",          vi:"trước bữa ăn",   "zh-CN":"饭前",      "zh-TW":"飯前",     ja:"食前",      ko:"식사 전",      ar:"قبل الوجبة",        hi:"खाने से पहले",    id:"sebelum makan",   ms:"sebelum makan",    ru:"до еды",              fr:"avant le repas",       de:"vor dem Essen",      es:"antes de comer",      tr:"yemekten önce" },
    "after meal":            { th:"หลังอาหาร",           lo:"ຫຼັງອາຫານ",       my:"ထမင်းစားပြီးနောက်",  km:"ក្រោយពេលញ៉ាំ",        vi:"sau bữa ăn",     "zh-CN":"饭后",      "zh-TW":"飯後",     ja:"食後",      ko:"식사 후",      ar:"بعد الوجبة",        hi:"खाने के बाद",    id:"setelah makan",   ms:"setelah makan",    ru:"после еды",           fr:"après le repas",       de:"nach dem Essen",     es:"después de comer",    tr:"yemekten sonra" },
    "with meal":             { th:"พร้อมอาหาร",          lo:"ພ້ອມກັບອາຫານ",    my:"အစာနှင့်အတူ",         km:"ជាមួយនឹងអាហារ",        vi:"cùng bữa ăn",    "zh-CN":"随餐",      "zh-TW":"隨餐",     ja:"食事と共に",  ko:"식사와 함께",  ar:"مع الوجبة",         hi:"खाने के साथ",    id:"bersama makan",   ms:"bersama makan",    ru:"во время еды",        fr:"avec le repas",        de:"zum Essen",          es:"con la comida",       tr:"yemekle birlikte" },
    "with breakfast":        { th:"พร้อมอาหารเช้า",        lo:"ພ້ອມອາຫານເຊົ້າ",  my:"မနက်စာနှင့်အတူ",      km:"ជាមួយអាហារពេលព្រឹក",   vi:"cùng bữa sáng",   "zh-CN":"随早餐",    "zh-TW":"隨早餐",   ja:"朝食と共に",  ko:"아침 식사와 함께",ar:"مع الإفطار",       hi:"नाश्ते के साथ",   id:"bersama sarapan", ms:"bersama sarapan",  ru:"во время завтрака",   fr:"avec le petit-déjeuner",de:"zum Frühstück",     es:"con el desayuno",    tr:"kahvaltıyla birlikte" },
    "with lunch":            { th:"พร้อมอาหารกลางวัน",     lo:"ພ້ອມອາຫານທ່ຽງ",   my:"နေ့လည်စာနှင့်အတူ",    km:"ជាមួយអាហារថ្ងៃត្រង់",  vi:"cùng bữa trưa",   "zh-CN":"随午餐",    "zh-TW":"隨午餐",   ja:"昼食と共に",  ko:"점심 식사와 함께",ar:"مع الغداء",        hi:"दोपहर के खाने के साथ",id:"bersama makan siang",ms:"bersama makan tengah hari",ru:"во время обеда",fr:"avec le déjeuner",   de:"zum Mittagessen",     es:"con el almuerzo",   tr:"öğle yemeğiyle birlikte" },
    "with dinner":           { th:"พร้อมอาหารเย็น",        lo:"ພ້ອມອາຫານແລງ",    my:"ညနေစာနှင့်အတူ",       km:"ជាមួយអាហារពេលល្ងាច",   vi:"cùng bữa tối",    "zh-CN":"随晚餐",    "zh-TW":"隨晚餐",   ja:"夕食と共に",  ko:"저녁 식사와 함께",ar:"مع العشاء",        hi:"रात के खाने के साथ",id:"bersama makan malam",ms:"bersama makan malam",ru:"во время ужина",    fr:"avec le dîner",      de:"zum Abendessen",     es:"con la cena",       tr:"akşam yemeğiyle birlikte" },
    "before scheduled time": { th:"ก่อนเวลาที่กำหนด",      lo:"ກ່ອນເວລາທີ່ກຳນົດ", my:"သတ်မှတ်ထားသောအချိန်မတိုင်မီ",km:"មុនពេលកំណត់",       vi:"trước giờ quy định","zh-CN":"在预定时间前","zh-TW":"在預定時間前",ja:"指定時刻前",ko:"지정된 시간 전",ar:"قبل الموعد المحدد",hi:"निर्धारित समय से पहले",id:"sebelum waktu yang ditentukan",ms:"sebelum waktu yang ditetapkan",ru:"перед назначенным временем",fr:"avant l'heure prévue",de:"vor der vorgesehenen Zeit",es:"antes de la hora programada",tr:"belirlenen saatten önce" },
    "at scheduled time":     { th:"ตามเวลาที่กำหนด",       lo:"ຕາມເວລາທີ່ກຳນົດ", my:"သတ်မှတ်ထားသောအချိန်တွင်", km:"តាមពេលកំណត់",       vi:"đúng giờ quy định","zh-CN":"按预定时间","zh-TW":"按預定時間",ja:"指定時刻に",ko:"지정된 시간에",ar:"في الموعد المحدد",hi:"निर्धारित समय पर",id:"pada waktu yang ditentukan",ms:"pada waktu yang ditetapkan",ru:"в назначенное время",fr:"à l'heure prévue",de:"zur vorgesehenen Zeit",es:"a la hora programada",tr:"belirlenen saatte" },
    "before bedtime":        { th:"ก่อนนอน",             lo:"ກ່ອນນອນ",         my:"အိပ်ရာမဝင်မီ",        km:"មុនពេលគេង",           vi:"trước khi ngủ",  "zh-CN":"睡前",      "zh-TW":"睡前",     ja:"就寝前",    ko:"취침 전",      ar:"قبل النوم",         hi:"सोने से पहले",    id:"sebelum tidur",   ms:"sebelum tidur",    ru:"перед сном",          fr:"avant le coucher",     de:"vor dem Schlafen",   es:"antes de dormir",     tr:"yatmadan önce" },
    "at bedtime":            { th:"ก่อนนอน",             lo:"ກ່ອນນອນ",         my:"အိပ်ရာမဝင်မီ",        km:"មុនពេលគេង",           vi:"khi đi ngủ",     "zh-CN":"睡前",      "zh-TW":"睡前",     ja:"就寝前",    ko:"취침 시",      ar:"عند النوم",         hi:"सोते समय",        id:"saat tidur",      ms:"ketika tidur",     ru:"перед сном",          fr:"au coucher",           de:"zur Schlafenszeit",  es:"al acostarse",        tr:"yatarken" },
    "in the morning":        { th:"ตอนเช้า",             lo:"ຕອນເຊົ້າ",        my:"နံနက်",               km:"ពេលព្រឹក",             vi:"vào buổi sáng",  "zh-CN":"早上",      "zh-TW":"早上",     ja:"朝",        ko:"아침에",       ar:"في الصباح",         hi:"सुबह में",        id:"di pagi hari",    ms:"pada waktu pagi",  ru:"утром",               fr:"le matin",             de:"morgens",            es:"por la mañana",       tr:"sabahları" },
    "in the evening":        { th:"ตอนเย็น",             lo:"ຕອນແລງ",          my:"ညနေ",                km:"ពេលល្ងាច",             vi:"vào buổi tối",   "zh-CN":"晚上",      "zh-TW":"晚上",     ja:"夕方",      ko:"저녁에",       ar:"في المساء",         hi:"शाम में",         id:"di malam hari",   ms:"pada waktu petang","ru":"вечером",           fr:"le soir",              de:"abends",             es:"por la tarde/noche",  tr:"akşamları" },
    "at night":              { th:"ตอนกลางคืน",          lo:"ຕອນກາງຄືນ",       my:"ညဘက်",               km:"ពេលយប់",               vi:"vào ban đêm",    "zh-CN":"夜间",      "zh-TW":"夜間",     ja:"夜",        ko:"밤에",         ar:"في الليل",          hi:"रात में",         id:"di malam hari",   ms:"pada waktu malam", ru:"ночью",               fr:"la nuit",              de:"nachts",             es:"por la noche",        tr:"geceleri" },
    "when needed":           { th:"เมื่อมีอาการ",         lo:"ເມື່ອຕ້ອງການ",    my:"လိုအပ်သောအခါ",        km:"ពេលត្រូវការ",           vi:"khi cần",        "zh-CN":"必要时",    "zh-TW":"必要時",   ja:"必要時",    ko:"필요 시",      ar:"عند الحاجة",        hi:"जरूरत पड़ने पर",  id:"bila diperlukan", ms:"bila perlu",       ru:"при необходимости",   fr:"si nécessaire",        de:"bei Bedarf",         es:"cuando sea necesario",tr:"gerektiğinde" },
    "at noon":               { th:"ตอนเที่ยง",        lo:"ຕອນທ່ຽງ",         my:"နေ့လည်",              km:"ពេលថ្ងៃត្រង់",          vi:"vào buổi trưa",  "zh-CN":"中午",      "zh-TW":"中午",     ja:"昼",        ko:"점심때",       ar:"ظهراً",             hi:"दोपहर में",       id:"siang hari",     ms:"tengah hari",    ru:"в обед",              fr:"à midi",               de:"mittags",            es:"al mediodía",         tr:"öğle vakti" },
    "at lunchtime":          { th:"ตอนเที่ยง",        lo:"ຕອນທ່ຽງ",         my:"နေ့လည်",              km:"ពេលថ្ងៃត្រង់",          vi:"lúc trưa",       "zh-CN":"午餐时",    "zh-TW":"午餐時",   ja:"昼食時",    ko:"점심때",       ar:"وقت الغداء",        hi:"दोपहर के वक्त",  id:"waktu makan siang",ms:"waktu makan tengah hari",ru:"в обеденное время",fr:"à l'heure du déjeuner",de:"zur Mittagszeit",    es:"a la hora del almuerzo",tr:"öğle yemeği zamanı" },
    "at noon":               { th:"ตอนเที่ยง",        lo:"ຕອນທ່ຽງ",         my:"နေ့လည်",              km:"ពេលថ្ងៃត្រង់",          vi:"vào buổi trưa",  "zh-CN":"中午",      "zh-TW":"中午",     ja:"昼",        ko:"점심때",       ar:"ظهراً",             hi:"दोपहर में",       id:"siang hari",     ms:"tengah hari",    ru:"в обед",              fr:"à midi",               de:"mittags",            es:"al mediodía",         tr:"öğle vakti" },
    "as needed":             { th:"เมื่อมีอาการ",         lo:"ເມື່ອຕ້ອງການ",    my:"လိုအပ်သောအခါ",        km:"ពេលត្រូវការ",           vi:"khi cần",        "zh-CN":"必要时",    "zh-TW":"必要時",   ja:"必要時",    ko:"필요 시",      ar:"حسب الحاجة",        hi:"जैसी जरूरत हो",   id:"sesuai kebutuhan",ms:"mengikut keperluan",ru:"по необходимости",    fr:"au besoin",            de:"nach Bedarf",        es:"según sea necesario", tr:"gerektiği gibi" },
    "before noon":           { th:"ก่อนเที่ยง",          lo:"ກ່ອນທ່ຽງ",        my:"နေ့လည်မတိုင်မီ",     km:"មុនថ្ងៃត្រង់",          vi:"trước trưa",     "zh-CN":"中午前",    "zh-TW":"中午前",   ja:"昼前",      ko:"점심 전",      ar:"قبل الظهر",          hi:"दोपहर से पहले",  id:"sebelum siang",  ms:"sebelum tengah hari",ru:"до полудня",         fr:"avant midi",            de:"vor Mittag",         es:"antes del mediodía",  tr:"öğleden önce" },
    "after noon":            { th:"หลังเที่ยง",          lo:"ຫຼັງທ່ຽງ",        my:"နေ့လည်ပြီးနောက်",     km:"ក្រោយថ្ងៃត្រង់",        vi:"sau trưa",       "zh-CN":"中午后",    "zh-TW":"中午後",   ja:"昼後",      ko:"점심 후",      ar:"بعد الظهر",          hi:"दोपहर के बाद",   id:"setelah siang",  ms:"selepas tengah hari",ru:"после полудня",      fr:"après midi",            de:"nach Mittag",        es:"después del mediodía",tr:"öğleden sonra" },
    // Single-word timing tokens used by some HIS frequency names (e.g. "Once Daily Morning")
    "morning":               { th:"เช้า",               lo:"ເຊົ້າ",           my:"နံနက်",               km:"ព្រឹក",                vi:"sáng",           "zh-CN":"早上",      "zh-TW":"早上",     ja:"朝",        ko:"아침",         ar:"صباح",               hi:"सुबह",            id:"pagi",            ms:"pagi",             ru:"утром",               fr:"matin",                de:"morgens",            es:"mañana",              tr:"sabah" },
    "evening":               { th:"เย็น",               lo:"ແລງ",             my:"ညနေ",                km:"ល្ងាច",                vi:"chiều",          "zh-CN":"晚上",      "zh-TW":"晚上",     ja:"夕方",      ko:"저녁",         ar:"مساء",               hi:"शाम",             id:"sore",            ms:"petang",           ru:"вечером",             fr:"soir",                 de:"abends",             es:"tarde",               tr:"akşam" },
    "noon":                  { th:"เที่ยง",             lo:"ທ່ຽງ",            my:"နေ့လည်",              km:"ថ្ងៃត្រង់",             vi:"trưa",           "zh-CN":"中午",      "zh-TW":"中午",     ja:"昼",        ko:"점심",         ar:"ظهراً",              hi:"दोपहर",           id:"siang",           ms:"tengah hari",      ru:"в обед",              fr:"midi",                 de:"mittags",            es:"mediodía",            tr:"öğle" },
    "lunch":                 { th:"กลางวัน",            lo:"ທ່ຽງ",            my:"နေ့လည်",              km:"ថ្ងៃត្រង់",             vi:"trưa",           "zh-CN":"中午",      "zh-TW":"中午",     ja:"昼",        ko:"점심",         ar:"الغداء",             hi:"दोपहर",           id:"siang",           ms:"tengah hari",      ru:"в обед",              fr:"déjeuner",             de:"mittags",            es:"mediodía",            tr:"öğle" },
    "bedtime":               { th:"ก่อนนอน",            lo:"ກ່ອນນອນ",         my:"အိပ်ရာမဝင်မီ",        km:"មុនពេលគេង",            vi:"trước khi ngủ",  "zh-CN":"睡前",      "zh-TW":"睡前",     ja:"就寝前",    ko:"취침 전",      ar:"قبل النوم",          hi:"सोने से पहले",    id:"sebelum tidur",   ms:"sebelum tidur",    ru:"перед сном",          fr:"coucher",              de:"vor dem Schlafen",   es:"acostarse",           tr:"yatmadan önce" },
  };
  const map = TIMING[r];
  if (!map) return null;
  return map[lang] || null;
}

// "For N days" translation
function _days(n, lang) {
  const DAYS = {
    th:`เป็นเวลา ${n} วัน`, lo:`ເປັນເວລາ ${n} ວັນ`, my:`နေ့ ${n} ကြာ`,
    km:`រយៈពេល ${n} ថ្ងៃ`, vi:`trong ${n} ngày`,
    "zh-CN":`共${n}天`, "zh-TW":`共${n}天`, ja:`${n}日間`, ko:`${n}일 동안`,
    ar:`لمدة ${n} أيام`, hi:`${n} दिनों के लिए`,
    id:`selama ${n} hari`, ms:`selama ${n} hari`,
    ru:`в течение ${n} дней`,
    fr:`pendant ${n} jours`, de:`für ${n} Tage`, es:`por ${n} días`,
    pt:`por ${n} dias`, tr:`${n} gün boyunca`,
  };
  return DAYS[lang] || `for ${n} days`;
}

// Route: take N unit(s) — verb varies by dose form (oral / drop / spray / inhaler)
// `unit` (tablet|capsule|drop|spray|ml|...) drives the verb so a nasal spray
// doesn't render as "รับประทาน" (eat).
function _take(n, unit, lang) {
  const u = (unit || "").toLowerCase().replace(/s$/, "");
  const isDrop      = u === "drop";
  const isSpray     = u === "spray" || u === "puff";
  const isLiquid    = u === "ml" || /^millilit/.test(u) || u === "litre" || u === "liter";
  const isMouthSpray   = u === "mouth-spray";
  const isMouthPuff    = u === "mouth-puff";
  const isMouthUlcer   = u === "mouth-ulcer";
  const isChewSwallow  = u === "chew-tablet";
  const isPatch        = u === "patch";
  const isNasalSpray   = u === "nasal-spray";
  const isMouthCapsule = u === "mouth-capsule";

  // Oral verb (default — tablet/capsule/ml taken by mouth)
  // Thai & Lao prescriptions don't write "by mouth" — the verb already
  // implies it. The literal "ทางปาก / ທາງປາກ" reads odd to patients.
  const ORAL = {
    th:  (n, u) => `รับประทาน ${n} ${u}`,
    lo:  (n, u) => `ກິນ ${n} ${u}`,
    my:  (n, u) => `${n} ${u} ပါးစပ်မှ သောက်ပါ`,
    km:  (n, u) => `ញ៉ាំ ${n} ${u} តាមមាត់`,
    vi:  (n, u) => `Uống ${n} ${u} qua đường miệng`,
    "zh-CN": (n, u) => `口服 ${n} ${u}`,
    "zh-TW": (n, u) => `口服 ${n} ${u}`,
    ja:  (n, u) => `${n}${u}を経口服用`,
    ko:  (n, u) => `${n}${u} 경구 복용`,
    ar:  (n, u) => `تناول ${n} ${u} عن طريق الفم`,
    hi:  (n, u) => `${n} ${u} मुँह से लें`,
    id:  (n, u) => `Minum ${n} ${u} secara oral`,
    ms:  (n, u) => `Ambil ${n} ${u} secara oral`,
    ru:  (n, u) => `Принять ${n} ${u} перорально`,
    fr:  (n, u) => `Prendre ${n} ${u} par voie orale`,
    de:  (n, u) => `${n} ${u} oral einnehmen`,
    es:  (n, u) => `Tomar ${n} ${u} por vía oral`,
    pt:  (n, u) => `Tomar ${n} ${u} por via oral`,
    tr:  (n, u) => `${n} ${u} ağız yoluyla alın`,
  };

  // Drop verb ("instill")
  const DROP = {
    th:  (n, u) => `หยอด ${n} ${u}`,
    lo:  (n, u) => `ຢອດ ${n} ${u}`,
    my:  (n, u) => `${n} ${u} တို့ပါ`,
    km:  (n, u) => `ដាក់ ${n} ${u}`,
    vi:  (n, u) => `Nhỏ ${n} ${u}`,
    "zh-CN": (n, u) => `滴入 ${n} ${u}`,
    "zh-TW": (n, u) => `滴入 ${n} ${u}`,
    ja:  (n, u) => `${n}${u}を点眼/点鼻`,
    ko:  (n, u) => `${n}${u} 점적`,
    ar:  (n, u) => `قطّر ${n} ${u}`,
    hi:  (n, u) => `${n} ${u} डालें`,
    id:  (n, u) => `Teteskan ${n} ${u}`,
    ms:  (n, u) => `Titiskan ${n} ${u}`,
    ru:  (n, u) => `Закапать ${n} ${u}`,
    fr:  (n, u) => `Instiller ${n} ${u}`,
    de:  (n, u) => `${n} ${u} eintropfen`,
    es:  (n, u) => `Aplicar ${n} ${u}`,
    pt:  (n, u) => `Aplicar ${n} ${u}`,
    tr:  (n, u) => `${n} ${u} damlatın`,
  };

  // Spray verb ("spray/puff")
  const SPRAY = {
    th:  (n, u) => `พ่น ${n} ${u}`,
    lo:  (n, u) => `ພົ່ນ ${n} ${u}`,
    my:  (n, u) => `${n} ${u} ဖျန်းပါ`,
    km:  (n, u) => `បាញ់ ${n} ${u}`,
    vi:  (n, u) => `Xịt ${n} ${u}`,
    "zh-CN": (n, u) => `喷 ${n} ${u}`,
    "zh-TW": (n, u) => `噴 ${n} ${u}`,
    ja:  (n, u) => `${n}${u} 噴霧`,
    ko:  (n, u) => `${n}${u} 분무`,
    ar:  (n, u) => `رشّ ${n} ${u}`,
    hi:  (n, u) => `${n} ${u} स्प्रे करें`,
    id:  (n, u) => `Semprotkan ${n} ${u}`,
    ms:  (n, u) => `Sembur ${n} ${u}`,
    ru:  (n, u) => `Распылить ${n} ${u}`,
    fr:  (n, u) => `Pulvériser ${n} ${u}`,
    de:  (n, u) => `${n} ${u} sprühen`,
    es:  (n, u) => `Pulverizar ${n} ${u}`,
    pt:  (n, u) => `Pulverizar ${n} ${u}`,
    tr:  (n, u) => `${n} ${u} sıkın`,
  };

  // Liquid verb ("measure/take")
  const LIQUID = {
    th:  (n, u) => `รับประทาน ${n} ${u}`,
    lo:  (n, u) => `ກິນ ${n} ${u}`,
    my:  (n, u) => `${n} ${u} သောက်ပါ`,
    km:  (n, u) => `ផឹក ${n} ${u}`,
    vi:  (n, u) => `Uống ${n} ${u}`,
    "zh-CN": (n, u) => `口服 ${n} ${u}`,
    "zh-TW": (n, u) => `口服 ${n} ${u}`,
    ja:  (n, u) => `${n}${u}を服用`,
    ko:  (n, u) => `${n}${u} 복용`,
    ar:  (n, u) => `تناول ${n} ${u}`,
    hi:  (n, u) => `${n} ${u} पिएँ`,
    id:  (n, u) => `Minum ${n} ${u}`,
    ms:  (n, u) => `Minum ${n} ${u}`,
    ru:  (n, u) => `Принять ${n} ${u}`,
    fr:  (n, u) => `Prendre ${n} ${u}`,
    de:  (n, u) => `${n} ${u} einnehmen`,
    es:  (n, u) => `Tomar ${n} ${u}`,
    pt:  (n, u) => `Tomar ${n} ${u}`,
    tr:  (n, u) => `${n} ${u} alın`,
  };

  // Mouth spray: "Spray into the Mouth" → "พ่นปาก / ພົ່ນໃສ່ປາກ / ..."
  const MOUTH_SPRAY = {
    th:      (n, u) => `พ่นปาก ${n} ${u}`,
    lo:      (n, u) => `ພົ່ນໃສ່ປາກ ${n} ${u}`,
    my:      (n, u) => `ပါးစပ်ထဲ ${n} ${u} ဖျန်းပါ`,
    km:      (n, u) => `បាញ់ ${n} ${u} ក្នុងមាត់`,
    vi:      (n, u) => `Xịt ${n} ${u} vào miệng`,
    "zh-CN": (n, u) => `口腔喷 ${n} ${u}`,
    "zh-TW": (n, u) => `口腔噴 ${n} ${u}`,
    ja:      (n, u) => `口腔内へ${n}${u}噴霧`,
    ko:      (n, u) => `구강 내에 ${n}${u} 분무`,
    ar:      (n, u) => `رشّ ${n} ${u} في الفم`,
    hi:      (n, u) => `${n} ${u} मुँह में स्प्रे करें`,
    id:      (n, u) => `Semprotkan ${n} ${u} ke mulut`,
    ms:      (n, u) => `Sembur ${n} ${u} ke dalam mulut`,
    ru:      (n, u) => `${n} ${u} распылить в рот`,
    fr:      (n, u) => `Pulvériser ${n} ${u} dans la bouche`,
    de:      (n, u) => `${n} ${u} in den Mund sprühen`,
    es:      (n, u) => `Pulverizar ${n} ${u} en la boca`,
    pt:      (n, u) => `Pulverizar ${n} ${u} na boca`,
    tr:      (n, u) => `${n} ${u} ağıza sıkın`,
  };

  // Transdermal patch: "Patch on the skin" → "แปะที่ผิวหนัง / ..."
  // Thai/Lao omit the qty — one patch at a time is self-evident; other languages include it.
  const PATCH = {
    th:      (n, u) => `แปะที่ผิวหนัง`,
    lo:      (n, u) => `ຕິດທີ່ຜິວໜັງ`,
    my:      (n, u) => `အရေပြားပေါ် ${n} ${u} ကပ်ပါ`,
    km:      (n, u) => `貼 ${n} ${u} ស្បែក`,
    vi:      (n, u) => `Dán ${n} ${u} lên da`,
    "zh-CN": (n, u) => `贴 ${n} ${u} 于皮肤`,
    "zh-TW": (n, u) => `貼 ${n} ${u} 於皮膚`,
    ja:      (n, u) => `皮膚に${n}${u}貼付`,
    ko:      (n, u) => `피부에 ${n}${u} 부착`,
    ar:      (n, u) => `ضع ${n} ${u} على الجلد`,
    hi:      (n, u) => `${n} ${u} त्वचा पर लगाएँ`,
    id:      (n, u) => `Tempelkan ${n} ${u} pada kulit`,
    ms:      (n, u) => `Tampalkan ${n} ${u} pada kulit`,
    ru:      (n, u) => `Наклеить ${n} ${u} на кожу`,
    fr:      (n, u) => `Appliquer ${n} ${u} sur la peau`,
    de:      (n, u) => `${n} ${u} auf die Haut kleben`,
    es:      (n, u) => `Colocar ${n} ${u} sobre la piel`,
    pt:      (n, u) => `Colar ${n} ${u} na pele`,
    tr:      (n, u) => `${n} ${u} cilde yapıştırın`,
  };

  // "Inhale through the Mouth N puff" → "สูดยาทางปาก N กด"
  // Unit display hardcoded per-language (กด/กด/press); unitKey unused for this table.
  const INHALE_MOUTH = {
    th:      (n, u) => `สูดยาทางปาก ${n} กด`,
    lo:      (n, u) => `ສູດຢາທາງປາກ ${n} ກົດ`,
    my:      (n, u) => `ပါးစပ်မှ ရှူပါ ${n} ကြိမ်`,
    km:      (n, u) => `ស្រូបតាមមាត់ ${n} ដង`,
    vi:      (n, u) => `Hít qua miệng ${n} lần`,
    "zh-CN": (n, u) => `经口吸入 ${n} 喷`,
    "zh-TW": (n, u) => `經口吸入 ${n} 噴`,
    ja:      (n, u) => `口から${n}回吸入`,
    ko:      (n, u) => `입으로 ${n}회 흡입`,
    ar:      (n, u) => `استنشاق عن طريق الفم ${n} بخة`,
    hi:      (n, u) => `मुँह से ${n} पफ श्वास लें`,
    id:      (n, u) => `Hirup melalui mulut ${n} kali`,
    ms:      (n, u) => `Sedut melalui mulut ${n} kali`,
    ru:      (n, u) => `Вдохнуть через рот ${n} раз`,
    fr:      (n, u) => `Inhaler par la bouche ${n} bouffée`,
    de:      (n, u) => `Durch den Mund ${n}× inhalieren`,
    es:      (n, u) => `Inhalar por la boca ${n} inhalación`,
    pt:      (n, u) => `Inalar pela boca ${n} inalação`,
    tr:      (n, u) => `Ağız yoluyla ${n} kez inhale et`,
  };

  // "Spray into Nostril N Spray …" → "พ่นจมูกข้างละ N กด [freq]"
  const NASAL_SPRAY = {
    th:      (n, u) => `พ่นจมูกข้างละ ${n} กด`,
    lo:      (n, u) => `ພ່ນດັງຂ້າງລະ ${n} ກົດ`,
    my:      (n, u) => `နှာခေါင်းတစ်ဖက်စီ ${n} ကြိမ် ဖျန်းပါ`,
    km:      (n, u) => `បាញ់ ${n} ដង ក្នុងរន្ធច្រមុះ`,
    vi:      (n, u) => `Xịt ${n} lần vào mỗi lỗ mũi`,
    "zh-CN": (n, u) => `每侧鼻孔喷${n}下`,
    "zh-TW": (n, u) => `每側鼻孔噴${n}下`,
    ja:      (n, u) => `各鼻孔に${n}回噴霧`,
    ko:      (n, u) => `각 콧구멍에 ${n}회 분무`,
    ar:      (n, u) => `${n} بخة في كل منخر`,
    hi:      (n, u) => `प्रत्येक नासिका में ${n} पफ स्प्रे करें`,
    id:      (n, u) => `Semprotkan ${n} kali ke setiap lubang hidung`,
    ms:      (n, u) => `Sembur ${n} kali ke setiap lubang hidung`,
    ru:      (n, u) => `По ${n} вдыханию в каждую ноздрю`,
    fr:      (n, u) => `${n} pulvérisation dans chaque narine`,
    de:      (n, u) => `${n} Sprühstoß in jedes Nasenloch`,
    es:      (n, u) => `${n} pulsación en cada fosa nasal`,
    pt:      (n, u) => `${n} aplicação em cada narina`,
    tr:      (n, u) => `Her burun deliğine ${n} puf`,
  };

  // "Inhale through the Mouth N Capsule …" → "สูดยาทางปากครั้งละ N แคปซูล [freq]"
  const INHALE_MOUTH_CAP = {
    th:      (n, u) => `สูดยาทางปากครั้งละ ${n} ${u}`,
    lo:      (n, u) => `ສູດຢາທາງປາກຄັ້ງລະ ${n} ${u}`,
    my:      (n, u) => `ပါးစပ်မှ တစ်ကြိမ်လျှင် ${n} ${u} ရှူပါ`,
    km:      (n, u) => `ស្រូបតាមមាត់ ${n} ${u} ក្នុងមួយដង`,
    vi:      (n, u) => `Hít qua miệng ${n} ${u} mỗi lần`,
    "zh-CN": (n, u) => `经口吸入每次 ${n} ${u}`,
    "zh-TW": (n, u) => `經口吸入每次 ${n} ${u}`,
    ja:      (n, u) => `口から1回${n}${u}吸入`,
    ko:      (n, u) => `입으로 매번 ${n}${u} 흡입`,
    ar:      (n, u) => `استنشاق عن طريق الفم ${n} ${u} في كل مرة`,
    hi:      (n, u) => `मुँह से प्रत्येक बार ${n} ${u} श्वास लें`,
    id:      (n, u) => `Hirup melalui mulut ${n} ${u} setiap kali`,
    ms:      (n, u) => `Sedut melalui mulut ${n} ${u} setiap kali`,
    ru:      (n, u) => `Вдохнуть через рот ${n} ${u} за один раз`,
    fr:      (n, u) => `Inhaler par la bouche ${n} ${u} par prise`,
    de:      (n, u) => `Durch den Mund ${n} ${u} pro Einnahme inhalieren`,
    es:      (n, u) => `Inhalar por la boca ${n} ${u} por toma`,
    pt:      (n, u) => `Inalar pela boca ${n} ${u} por dose`,
    tr:      (n, u) => `Ağız yoluyla her seferinde ${n} ${u} inhale et`,
  };

  // "Apply to the Ulcer in Mouth N ml" → "ทาแผลในปากหรืออมกลั้วปาก N มิลลิลิตร"
  // unitKey = "ml" so the standard liquid unit translation is used.
  const MOUTH_ULCER = {
    th:      (n, u) => `ทาแผลในปากหรืออมกลั้วปาก ${n} ${u}`,
    lo:      (n, u) => `ທາແຜລໃນປາກ ${n} ${u}`,
    my:      (n, u) => `ခံတွင်းအနာကျော် ${n} ${u} သုတ်ပါ`,
    km:      (n, u) => `លាបដំបៅក្នុងមាត់ ${n} ${u}`,
    vi:      (n, u) => `Bôi vết loét trong miệng ${n} ${u}`,
    "zh-CN": (n, u) => `涂口腔溃疡 ${n} ${u}`,
    "zh-TW": (n, u) => `塗口腔潰瘍 ${n} ${u}`,
    ja:      (n, u) => `口内炎に${n}${u}塗布`,
    ko:      (n, u) => `구내염에 ${n}${u} 도포`,
    ar:      (n, u) => `وضع على قرحة الفم ${n} ${u}`,
    hi:      (n, u) => `मुँह के छाले पर ${n} ${u} लगाएँ`,
    id:      (n, u) => `Oleskan pada sariawan ${n} ${u}`,
    ms:      (n, u) => `Sapu pada sariawan mulut ${n} ${u}`,
    ru:      (n, u) => `Нанести на язву во рту ${n} ${u}`,
    fr:      (n, u) => `Appliquer sur l'aphte ${n} ${u}`,
    de:      (n, u) => `Auf Mundgeschwür ${n} ${u} auftragen`,
    es:      (n, u) => `Aplicar en la úlcera bucal ${n} ${u}`,
    pt:      (n, u) => `Aplicar na úlcera bucal ${n} ${u}`,
    tr:      (n, u) => `Ağız ülserine ${n} ${u} uygula`,
  };

  // "Chew Before Swallowing N tablet" → "เคี้ยวก่อนกลืน N เม็ด"
  const CHEW_SWALLOW = {
    th:      (n, u) => `เคี้ยวก่อนกลืน ${n} ${u}`,
    lo:      (n, u) => `ຊ້ຽນກ່ອນກືນ ${n} ${u}`,
    my:      (n, u) => `မျိုမချိုးဘဲ ဝါးပြီးမှ မျိုပါ ${n} ${u}`,
    km:      (n, u) => `ចិញ្ចឹមមុនបើក ${n} ${u}`,
    vi:      (n, u) => `Nhai trước khi nuốt ${n} ${u}`,
    "zh-CN": (n, u) => `嚼碎后吞服 ${n} ${u}`,
    "zh-TW": (n, u) => `嚼碎後吞服 ${n} ${u}`,
    ja:      (n, u) => `噛んでから飲み込む ${n}${u}`,
    ko:      (n, u) => `씹어서 삼키기 ${n}${u}`,
    ar:      (n, u) => `مضغ قبل البلع ${n} ${u}`,
    hi:      (n, u) => `निगलने से पहले चबाएं ${n} ${u}`,
    id:      (n, u) => `Kunyah sebelum ditelan ${n} ${u}`,
    ms:      (n, u) => `Kunyah sebelum menelan ${n} ${u}`,
    ru:      (n, u) => `Разжевать перед проглатыванием ${n} ${u}`,
    fr:      (n, u) => `Croquer avant d'avaler ${n} ${u}`,
    de:      (n, u) => `Vor dem Schlucken kauen ${n} ${u}`,
    es:      (n, u) => `Masticar antes de tragar ${n} ${u}`,
    pt:      (n, u) => `Mastigar antes de engolir ${n} ${u}`,
    tr:      (n, u) => `Yutmadan önce çiğne ${n} ${u}`,
  };

  // mouth-spray → spray unit; mouth-ulcer → ml unit; chew-tablet → tablet; mouth-capsule → capsule; others use raw unit key.
  const unitKey = isMouthSpray ? "spray" : isMouthUlcer ? "ml" : isChewSwallow ? "tablet"
                : isMouthCapsule ? "capsule" : unit;
  const TABLE = isDrop          ? DROP           : isMouthSpray   ? MOUTH_SPRAY
              : isSpray         ? SPRAY          : isLiquid       ? LIQUID
              : isPatch         ? PATCH          : isMouthPuff    ? INHALE_MOUTH
              : isMouthUlcer    ? MOUTH_ULCER    : isChewSwallow  ? CHEW_SWALLOW
              : isNasalSpray    ? NASAL_SPRAY    : isMouthCapsule ? INHALE_MOUTH_CAP : ORAL;
  const fn = TABLE[lang];
  if (!fn) return null;
  return fn(n, _unit(unitKey, lang, n));
}

/* ═══════════════════════════════════════════════════════════════
 * PATTERN LIBRARY
 * matchPattern(text, lang) → translated string | null
 * ═══════════════════════════════════════════════════════════════ */

// Compound timing map: "Morning Noon Evening and Bedtime" etc.
// Keys are lowercase, sorted for matching
const COMPOUND_TIMING = {
  "after breakfast dinner":        { th:"หลังอาหารเช้าและเย็น",       lo:"ຫຼັງອາຫານເຊົ້າ ແລະ ແລງ",      my:"မနက်စာနှင့် ညနေစာ စားပြီး",    km:"ក្រោយអាហារព្រឹក និងល្ងាច",      vi:"sau bữa sáng và tối",     "zh-CN":"早餐和晚餐后",  "zh-TW":"早餐和晚餐後",  ja:"朝食後と夕食後",    ko:"아침 식사 후와 저녁 식사 후",  ar:"بعد الإفطار والعشاء",       hi:"नाश्ते और रात के खाने के बाद",id:"setelah sarapan dan makan malam",ms:"selepas sarapan dan makan malam",ru:"после завтрака и ужина",   fr:"après le petit-déjeuner et le dîner",de:"nach dem Frühstück und Abendessen",es:"después del desayuno y la cena",tr:"kahvaltı ve akşam yemeğinden sonra" },
  "after breakfast lunch dinner":  { th:"หลังอาหารเช้า กลางวัน และเย็น",lo:"ຫຼັງອາຫານເຊົ້າ ທ່ຽງ ແລະ ແລງ",  my:"မနက်၊ နေ့လည်၊ ညနေ စားပြီး",   km:"ក្រោយអាហារព្រឹក ថ្ងៃ ល្ងាច",   vi:"sau 3 bữa",               "zh-CN":"三餐后",        "zh-TW":"三餐後",        ja:"毎食後",            ko:"매 식사 후",               ar:"بعد كل وجبة",               hi:"तीनों भोजन के बाद",           id:"setelah setiap makan",   ms:"selepas setiap makan",           ru:"после каждого приёма пищи","fr":"après chaque repas",       de:"nach jeder Mahlzeit",        es:"después de cada comida",       tr:"her öğünden sonra" },
  "before breakfast dinner":       { th:"ก่อนอาหารเช้าและเย็น",          lo:"ກ່ອນອາຫານເຊົ້າ ແລະ ແລງ",       my:"မနက်စာနှင့် ညနေစာ မစားမီ",     km:"មុនអាហារព្រឹក និងល្ងាច",        vi:"trước bữa sáng và tối",   "zh-CN":"早餐和晚餐前",  "zh-TW":"早餐和晚餐前",  ja:"朝食前と夕食前",    ko:"아침과 저녁 식사 전",          ar:"قبل الإفطار والعشاء",       hi:"नाश्ते और रात के खाने से पहले",id:"sebelum sarapan dan makan malam",ms:"sebelum sarapan dan makan malam",ru:"до завтрака и ужина",      fr:"avant le petit-déjeuner et le dîner",de:"vor dem Frühstück und Abendessen",es:"antes del desayuno y la cena",tr:"kahvaltı ve akşam yemeğinden önce" },
  "after breakfast lunch":         { th:"หลังอาหารเช้าและกลางวัน",        lo:"ຫຼັງອາຫານເຊົ້າ ແລະ ທ່ຽງ",       my:"မနက်နှင့် နေ့လည်စာ စားပြီး",   km:"ក្រោយអាហារព្រឹក និងថ្ងៃ",      vi:"sau bữa sáng và trưa",    "zh-CN":"早餐和午餐后",  "zh-TW":"早餐和午餐後",  ja:"朝食後と昼食後",    ko:"아침과 점심 식사 후",          ar:"بعد الإفطار والغداء",       hi:"नाश्ते और दोपहर के खाने के बाद",id:"setelah sarapan dan makan siang",ms:"selepas sarapan dan makan tengah hari",ru:"после завтрака и обеда","fr":"après le petit-déjeuner et le déjeuner",de:"nach dem Frühstück und Mittagessen",es:"después del desayuno y el almuerzo",tr:"kahvaltı ve öğle yemeğinden sonra" },
  "after lunch dinner":            { th:"หลังอาหารกลางวันและเย็น",         lo:"ຫຼັງອາຫານທ່ຽງ ແລະ ແລງ",        my:"နေ့လည်နှင့် ညနေစာ စားပြီး",   km:"ក្រោយអាហារថ្ងៃ និងល្ងាច",      vi:"sau bữa trưa và tối",     "zh-CN":"午餐和晚餐后",  "zh-TW":"午餐和晚餐後",  ja:"昼食後と夕食後",    ko:"점심과 저녁 식사 후",          ar:"بعد الغداء والعشاء",        hi:"दोपहर और रात के खाने के बाद",id:"setelah makan siang dan malam",ms:"selepas makan tengah hari dan malam",ru:"после обеда и ужина","fr":"après le déjeuner et le dîner",de:"nach dem Mittag- und Abendessen",es:"después del almuerzo y la cena",tr:"öğle ve akşam yemeğinden sonra" },
  "morning noon evening bedtime":       { th:"เช้า เที่ยง เย็น ก่อนนอน",         lo:"ເຊົ້າ ທ່ຽງ ແລງ ກ່ອນນອນ",           my:"မနက် နေ့လည် ညနေ အိပ်ရာမဝင်မီ",     km:"ព្រឹក ថ្ងៃត្រង់ ល្ងាច មុនពេលគេង",    vi:"sáng trưa chiều trước khi ngủ",   "zh-CN":"早中晚睡前",  "zh-TW":"早中晚睡前",  ja:"朝昼夕就寝前",    ko:"아침 점심 저녁 취침 전",  ar:"صباح ظهر مساء قبل النوم", hi:"सुबह दोपहर शाम सोने से पहले", id:"pagi siang sore sebelum tidur", ms:"pagi tengah hari petang sebelum tidur", ru:"утром днём вечером перед сном", fr:"matin midi soir coucher", de:"morgens mittags abends vor dem Schlafen", es:"mañana mediodía tarde acostarse", tr:"sabah öğle akşam yatmadan önce" },
  "morning evening bedtime":            { th:"เช้า เย็น ก่อนนอน",                lo:"ເຊົ້າ ແລງ ກ່ອນນອນ",                 my:"မနက် ညနေ အိပ်ရာမဝင်မီ",             km:"ព្រឹក ល្ងាច មុនពេលគេង",               vi:"sáng chiều trước khi ngủ",        "zh-CN":"早晚睡前",   "zh-TW":"早晚睡前",   ja:"朝夕就寝前",     ko:"아침 저녁 취침 전",       ar:"صباح مساء قبل النوم",      hi:"सुबह शाम सोने से पहले",        id:"pagi sore sebelum tidur",       ms:"pagi petang sebelum tidur",             ru:"утром вечером перед сном",       fr:"matin soir coucher",              de:"morgens abends vor dem Schlafen",    es:"mañana tarde acostarse",          tr:"sabah akşam yatmadan önce" },
  "morning noon evening":               { th:"เช้า เที่ยง เย็น",                  lo:"ເຊົ້າ ທ່ຽງ ແລງ",                    my:"မနက် နေ့လည် ညနေ",                   km:"ព្រឹក ថ្ងៃត្រង់ ល្ងាច",               vi:"sáng trưa chiều",                 "zh-CN":"早中晚",     "zh-TW":"早中晚",     ja:"朝昼夕",         ko:"아침 점심 저녁",           ar:"صباح ظهر مساء",            hi:"सुबह दोपहर शाम",                id:"pagi siang sore",               ms:"pagi tengah hari petang",               ru:"утром днём вечером",             fr:"matin midi soir",                 de:"morgens mittags abends",             es:"mañana mediodía tarde",           tr:"sabah öğle akşam" },
  "morning evening":                    { th:"เช้า เย็น",                          lo:"ເຊົ້າ ແລງ",                         my:"မနက် ညနေ",                           km:"ព្រឹក ល្ងាច",                         vi:"sáng chiều",                      "zh-CN":"早晚",       "zh-TW":"早晚",       ja:"朝夕",           ko:"아침 저녁",               ar:"صباح مساء",                hi:"सुबह शाम",                      id:"pagi sore",                     ms:"pagi petang",                           ru:"утром вечером",                  fr:"matin soir",                      de:"morgens abends",                     es:"mañana tarde",                    tr:"sabah akşam" },
  "morning bedtime":                    { th:"เช้า ก่อนนอน",                       lo:"ເຊົ້າ ກ່ອນນອນ",                     my:"မနက် အိပ်ရာမဝင်မီ",                  km:"ព្រឹក មុនពេលគេង",                    vi:"sáng trước khi ngủ",              "zh-CN":"早睡前",     "zh-TW":"早睡前",     ja:"朝就寝前",       ko:"아침 취침 전",             ar:"صباح قبل النوم",           hi:"सुबह सोने से पहले",             id:"pagi sebelum tidur",            ms:"pagi sebelum tidur",                    ru:"утром перед сном",               fr:"matin coucher",                   de:"morgens vor dem Schlafen",           es:"mañana acostarse",                tr:"sabah yatmadan önce" },
  /* 4-dose standard (Thai BKN convention written with "lunch" instead of "noon") */
  "morning lunch evening bedtime":      { th:"เช้า กลางวัน เย็น ก่อนนอน",         lo:"ເຊົ້າ ທ່ຽງ ແລງ ກ່ອນນອນ",           my:"မနက် နေ့လည် ညနေ အိပ်ရာမဝင်မီ",     km:"ព្រឹក ថ្ងៃត្រង់ ល្ងាច មុនពេលគេង",    vi:"sáng trưa chiều trước khi ngủ",   "zh-CN":"早中晚睡前",  "zh-TW":"早中晚睡前",  ja:"朝昼夕就寝前",    ko:"아침 점심 저녁 취침 전",  ar:"صباح ظهر مساء قبل النوم", hi:"सुबह दोपहर शाम सोने से पहले", id:"pagi siang sore sebelum tidur", ms:"pagi tengah hari petang sebelum tidur", ru:"утром днём вечером перед сном", fr:"matin midi soir coucher", de:"morgens mittags abends vor dem Schlafen", es:"mañana mediodía tarde acostarse", tr:"sabah öğle akşam yatmadan önce" },
  "morning lunch evening":              { th:"เช้า กลางวัน เย็น",                 lo:"ເຊົ້າ ທ່ຽງ ແລງ",                    my:"မနက် နေ့လည် ညနေ",                   km:"ព្រឹក ថ្ងៃត្រង់ ល្ងាច",               vi:"sáng trưa chiều",                 "zh-CN":"早中晚",     "zh-TW":"早中晚",     ja:"朝昼夕",         ko:"아침 점심 저녁",           ar:"صباح ظهر مساء",            hi:"सुबह दोपहर शाम",                id:"pagi siang sore",               ms:"pagi tengah hari petang",               ru:"утром днём вечером",             fr:"matin midi soir",                 de:"morgens mittags abends",             es:"mañana mediodía tarde",           tr:"sabah öğle akşam" },
  /* 4-dose with explicit meal-relation */
  "after breakfast lunch dinner bedtime": { th:"หลังอาหารเช้า กลางวัน เย็น และก่อนนอน", lo:"ຫຼັງອາຫານເຊົ້າ ທ່ຽງ ແລງ ແລະກ່ອນນອນ", my:"မနက် နေ့လည် ညနေစာ ပြီးနောက် နှင့် အိပ်ရာမဝင်မီ", km:"ក្រោយអាហារព្រឹក ថ្ងៃ ល្ងាច និងមុនពេលគេង", vi:"sau 3 bữa và trước khi ngủ", "zh-CN":"三餐后及睡前", "zh-TW":"三餐後及睡前", ja:"毎食後と就寝前", ko:"매 식사 후와 취침 전", ar:"بعد كل وجبة وقبل النوم", hi:"तीनों भोजन के बाद और सोने से पहले", id:"setelah setiap makan dan sebelum tidur", ms:"selepas setiap makan dan sebelum tidur", ru:"после каждого приёма пищи и перед сном", fr:"après chaque repas et au coucher", de:"nach jeder Mahlzeit und vor dem Schlafen", es:"después de cada comida y al acostarse", tr:"her öğünden sonra ve yatmadan önce" },
};

function _compoundTiming(raw, lang) {
  const r = raw.toLowerCase().trim();

  // Expand "after/before X and Y" → "after X Y" for key lookup
  // e.g. "after breakfast and dinner" → "after breakfast dinner"
  const expanded = r
    .replace(/\b(after|before|with)\s+(\w+)\s+and\s+(\w+)/gi, (_, prep, a, b) => `${prep} ${a} ${prep} ${b}`)
    .replace(/\band\b/gi, " ").replace(/&/g, " ")
    .replace(/\s+/g, " ").trim();

  // Extract unique meal tokens for key
  const tokens = expanded
    .replace(/\bbedtime\b/i, "bedtime")
    .replace(/\bnoon\b/i, "noon")
    .split(/[\s,]+/).filter(Boolean);

  // Try direct key
  const key = tokens.join(" ");
  let map = COMPOUND_TIMING[key];

  if (!map) {
    // Sort tokens alphabetically and retry
    const sorted = [...tokens].sort().join(" ");
    map = Object.entries(COMPOUND_TIMING).find(([k]) =>
      [...k.split(" ")].sort().join(" ") === sorted
    )?.[1];
  }

  if (!map) {
    const prep = tokens[0];
    const meals = tokens.slice(1);
    if (/^(before|after|with)$/.test(prep) && meals.length > 1 &&
        meals.every(meal => /^(breakfast|lunch|dinner)$/.test(meal))) {
      const parts = meals.map(meal => _timing(`${prep} ${meal}`, lang));
      if (parts.every(Boolean)) return parts.join(" / ");
    }
    return null;
  }
  return map[lang] || null;
}

// Master regex — covers the HIS standard format:
// "<Verb> N Unit(s) [Orally|in Mouth|in Nostril|...] FREQ [once] TIMING For D Days"
// Each group optional except N and unit. Leading verb may be Take/Spray/Apply/etc.
const MASTER_RE = new RegExp(
  [
    /^(?:Take|Spray|Apply|Insert|Use|Instill|Inhale|Place|Put|Patch|Chew)\s+/i,
    /(\d+(?:\.\d+)?|\bquarter\b|\bhalf\b|\bthree-quarter\b)\s+/,  // [1] qty
    /(tablet|caplet|capsule|drop|spray|puff|ml|millilit(?:re|er)|millilitr|pack|sachet|bottle|vial|tube|ampoule|ampule|amp|piece|pcs|pc|patch)s?\s*/i,   // [2] unit
    // Optional route phrase ("orally" / "in mouth" / "in nostril" / "in eye" / ...)
    /(?:(?:orally|in\s+(?:the\s+)?(?:mouth|throat|nose|nostril|nasal|eye|ear|rectum|vagina|affected\s+area))\s*)?/i,
    // [3] freq: "N times a day" OR canonical forms, optionally suffixed with PRN
    /((?:\d+\s+times?\s+(?:a\s+)?day|once\s+daily|twice\s+daily|\d+\s+times?\s+daily|every\s+\d+\s+hours?|once\s+a\s+week|at\s+bedtime|once\s+at\s+bedtime)(?:\s+(?:if|when|as)\s+needed|\s+prn|\s+p\.r\.n\.?)?)?\s*/i,
    // [4] timing — allow optional leading "once" so "once after dinner" works
    /(?:once\s+)?((?:(?:(?:before|after|with|at|in\s+the)\s+)?(?:morning|noon|evening|night|bedtime|breakfast|lunch|dinner|meals?)(?:\s+(?:and\s+)?)?)+|when\s+needed|as\s+needed|before\s+scheduled\s+time|at\s+scheduled\s+time)?\s*/i,
    /(?:for\s+(\d+)\s+days?)?\s*$/i,                                    // [5] days
  ].map(r => r.source).join(""),
  "i"
);

// Loose fallback — just the leading "<Verb> N Unit [route...]" with whatever
// trailing freq/timing text. Used when MASTER_RE can't parse the English tail
// but we still have an authoritative Thai frequency (opts.freqOverride) to use,
// so the dose verb is localised and the messy English tail is dropped.
const TAKE_QTY_RE = new RegExp(
  [
    /^(?:Take|Spray|Apply|Insert|Use|Instill|Inhale|Place|Put|Patch|Chew)\s+/i,
    /(?:(?:to|in|into|on|onto)\s+(?:the\s+)?(?:mouth|throat|nose|nostril|nasal|eye|ear|skin|affected\s+area)\s+)?/i,
    /(\d+(?:\.\d+)?|\bquarter\b|\bhalf\b|\bthree-quarter\b)\s+/,        // [1] qty
    /(tablet|caplet|capsule|drop|spray|puff|ml|millilit(?:re|er)|millilitr|pack|sachet|bottle|vial|tube|ampoule|ampule|amp|piece|pcs|pc|patch)s?\b/i, // [2] unit
  ].map(r => r.source).join(""),
  "i"
);

// Topical application verbs for instructions that have no quantity+unit, e.g.
// "Apply to the Affected Area (Topical) ..." / "Apply on Dry Skin ...". Returns
// the localised verb phrase, or "" if `t` isn't a topical-apply instruction.
function _applyVerb(t, lang) {
  // Pharmacist-curated topical verb phrases (pattern-editor → PATTERN_OVERRIDES)
  // take priority — so a phrase like "apply to the ulcer in mouth" → "ทาแผลในปาก"
  // can be added WITHOUT a code deploy. Because a topical instruction is
  // "<verb phrase> <frequency tail>", we match a curated key as a PREFIX of the
  // instruction (longest key first, so a more specific phrase wins), then let the
  // caller append the Thai frequency. Keys are the normalized lowercased English
  // verb phrase (same normalization matchAuxiliaryPhrase uses).
  const curated = _matchApplyVerbOverride(t, lang);
  if (curated) return curated;

  if (/^apply\s+and\s+gently\s+massage\s+on\s+painful\s+area\b/i.test(t)) {
    return lang === "th" ? "ทานวดเบาๆ" : "Apply and gently massage on painful area";
  }
  if (/^apply\s+on\s+dry\s+skin/i.test(t)) {
    const M = { th:"ทาบริเวณผิวที่แห้ง", lo:"ທາບໍລິເວນຜິວທີ່ແຫ້ງ", en:"Apply on dry skin",
                "zh-CN":"涂抹于干燥皮肤", my:"ခြောက်သွေ့သောအသားအရေတွင် လိမ်းပါ", km:"លាបលើស្បែកស្ងួត" };
    return M[lang] || M.en;
  }
  if (/^apply\s+(to|on|over)\b/i.test(t)) {
    // Reuse the curated auxiliary phrase for "apply to affected area".
    const g = AUXILIARY_PHRASES["apply to affected area"];
    return (g && g[lang]) || "Apply to the affected area";
  }
  return "";
}

// Find a curated verb phrase that is a PREFIX of the (lowercased, space-
// normalized) instruction `t`, in the requested language. Longest matching key
// wins so "dissolve in mouth" beats a shorter "dissolve". The caller appends the
// Thai frequency, so a pharmacist can localise ANY leading verb phrase the
// built-in engine doesn't recognise (e.g. "dissolve in mouth" → "อม") WITHOUT a
// code deploy — not just apply/ทา topicals.
//
// Safety against hijacking a normal instruction: the remainder after the key
// must be empty OR start with a dose/frequency token (a digit, a fraction word,
// or a frequency keyword). This means a curated key only matches when it truly
// sits in front of a dosing tail — "take" would never swallow "take 1 tablet"
// unless "take" itself were curated, and even then only the leading verb is
// replaced while the dose/freq tail is rebuilt by the engine.
const _DOSE_TAIL_RE = /^(?:\d|quarter\b|half\b|three-quarter\b|once\b|twice\b|every\b|as\b|before\b|after\b|at\b|when\b|if\b|[1-9])/i;
function _matchCuratedVerbPrefix(t, lang) {
  const overrides = (typeof window !== "undefined" && window.PATTERN_OVERRIDES) || null;
  // Promoted Exact/verb phrases must still work without server overrides.
  // Only explicitly marked built-ins participate; unrelated exact phrases
  // retain their existing matching behavior. Pharmacist overrides win by key.
  const phrases = Object.fromEntries(Object.entries(AUXILIARY_PHRASES)
    .filter(([, value]) => value.verbPrefix));
  Object.assign(phrases, overrides || {});
  const norm = String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
  const isTopical = /^(apply|ทา)\b/i.test(norm);
  let best = null, bestLen = 0;
  for (const key of Object.keys(phrases)) {
    const ov = phrases[key];
    if (!ov || ov.mode === "replace") continue;   // replace-mode is a substring rule, not a prefix verb
    const k = String(key || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!k || k.length <= bestLen) continue;
    if (norm !== k && !norm.startsWith(k + " ")) continue;   // must be a whole-word prefix
    // For non-topical verbs, require the remainder to look like a dose/freq tail
    // so a curated phrase can't hijack an unrelated instruction. Topical
    // apply/ทา phrases keep the original permissive behaviour.
    if ((!isTopical || ov.verbPrefix) && norm !== k) {
      const rest = norm.slice(k.length).trim();
      if (rest && !_DOSE_TAIL_RE.test(rest)) continue;
    }
    const val = ov[lang];
    if (val) { best = val; bestLen = k.length; }
  }
  return best;
}
// Back-compat alias — older call sites referenced the apply-only name.
const _matchApplyVerbOverride = _matchCuratedVerbPrefix;

// Oral-rehydration / fluid instructions with no quantity+unit, e.g.
// "Drink Instead of Water Every 2-3 Hours When have Symptom" (ORS sachets).
// "Slowly" is the standard ORS counselling point (sip, don't gulp), so it's
// baked into the verb phrase rather than left to the frequency tail.
function _drinkVerb(t, lang) {
  if (/^drink\b/i.test(t)) {
    const M = { th:"ดื่มช้าๆ", lo:"ດື່ມຊ້າໆ", en:"Drink slowly",
                "zh-CN":"慢慢喝", my:"တဖြည်းဖြည်း သောက်ပါ", km:"ផឹកបន្តិចម្តងៗ" };
    return M[lang] || M.en;
  }
  return "";
}

function matchPattern(text, lang, opts = {}) {
  const freqOverrideRaw = (lang === "th" && opts.freqOverride) ? String(opts.freqOverride).trim() : "";

  // Normalize ArcusAir unit suffixes before regex matching (e.g. PUFF_PU → PUFF).
  let t = text.trim().replace(
    /\b(tablet|capsule|caplet|drop|spray|puff|ml|pack|sachet|bottle|vial|tube|piece|patch)_\w+/gi,
    "$1"
  );

  // Equivalent HIS spellings observed in stored medication instructions.
  t = t.replace(/\bbed\s+time\b/gi, "bedtime")
       .replace(/\bevery\s+1\s+week\b/gi, "once a week")
       .replace(/\bwhen\s+have\s+symptom(?:s)?\b/gi, "if needed");

  // Already in Thai/Lao script — return as-is; dose + frequency already embedded.
  if (/[฀-໿]/.test(t)) return t;

  // "Spray N Puff Into Each Nostril ..." — bilateral nasal spray.
  // ArcusAir encodes "1 puff per nostril, both sides" as a single instruction.
  // The standard spray verb cannot express this; handle it with a dedicated table.
  const _nostrilM = t.match(/^Spray\s+(\d+(?:\.\d+)?)\s+Puff\s+Into\s+Each\s+Nostril\b/i);
  if (_nostrilM) {
    const _n = _nostrilM[1];
    const _NT = {
      th:      n => `พ่นจมูก 2 ข้าง ข้างละ ${n} กด`,
      lo:      n => `ພົ່ນດັງ 2 ຂ້າງ ຂ້າງລະ ${n} ກົດ`,
      my:      n => `နှာခေါင်းတစ်ဖက်စီ ${n} ကြိမ် ဖျန်းပါ`,
      km:      n => `បាញ់ ${n} ដង ក្នុងរន្ធច្រមុះម្ខាង`,
      vi:      n => `Xịt ${n} lần vào mỗi lỗ mũi`,
      "zh-CN": n => `每侧鼻孔喷${n}下`,
      "zh-TW": n => `每側鼻孔噴${n}下`,
      ja:      n => `各鼻孔に${n}回噴霧`,
      ko:      n => `각 콧구멍에 ${n}회 분무`,
      ar:      n => `${n} بخة في كل منخر`,
      hi:      n => `प्रत्येक नासिका में ${n} पफ स्प्रे करें`,
      id:      n => `Semprotkan ${n} kali ke setiap lubang hidung`,
      ms:      n => `Sembur ${n} kali ke setiap lubang hidung`,
      ru:      n => `По ${n} вдыханию в каждую ноздрю`,
      fr:      n => `${n} pulvérisation dans chaque narine`,
      de:      n => `${n} Sprühstoß in jedes Nasenloch`,
      es:      n => `${n} pulsación en cada fosa nasal`,
      pt:      n => `${n} aplicação em cada narina`,
      tr:      n => `Her burun deliğine ${n} puf`,
    };
    const _fn = _NT[lang] || (n => `Spray ${n} puff into each nostril`);
    return [_fn(_n), freqOverrideRaw].filter(Boolean).join(" ");
  }

  // Normalize compound verbs before route/regex processing.
  // "Chew Before Swallowing N unit" → "Chew N unit" + preQtyRoute = "chew-swallow"
  let preQtyRoute = "";
  t = t.replace(/^(Chew)\s+Before\s+Swallowing\b\s*/i, (_, v) => {
    preQtyRoute = "chew-swallow";
    return v + " ";
  });

  // Strip route phrases between verb and qty; supports multi-word routes
  // (e.g. "Spray into the Mouth 3 spray", "Apply to the Ulcer in Mouth 1 ml").
  t = t.replace(
    /^((?:Take|Spray|Apply|Use|Instill|Inhale|Place|Put|Patch|Chew)\s+)((?:to|in|into|on|onto|through)\s+(?:the\s+)?(.+?)\s+)(?=\d|\bquarter\b|\bhalf\b|\bthree-quarter\b)/i,
    (_, verb, _rp, routeLoc) => { preQtyRoute = routeLoc.toLowerCase().trim(); return verb; }
  );

  // ArcusAir puts PRN after the meal sequence as well as after frequency.
  // Keep the condition explicit; never drop an unrecognized indication.
  let trailingPrn = false;
  let prnReason = "";
  const prn = t.match(/\s+(?:if|when|as)\s+needed(?:\s+for\s+(high fever|fever|abdominal pain|severe pain|pain))?$/i);
  if (prn) {
    trailingPrn = true;
    prnReason = (prn[1] || "").toLowerCase();
    t = t.slice(0, prn.index).trim();
  }
  const m = t.match(MASTER_RE);
  if (!m) {
    // No strict match. If we have an authoritative Thai frequency, salvage the
    // dose verb from the loose pattern and append the Thai frequency — so the
    // line is fully Thai instead of mixed (the unparsed English tail is dropped).
    if (freqOverrideRaw) {
      // A pharmacist-CURATED verb prefix wins first (any verb, not just apply/ทา):
      // e.g. "Dissolve in mouth 1 Tablet …" with a curated "dissolve in mouth" →
      // "อม" becomes "อม <thai-freq>" instead of the generic "รับประทาน …" that
      // TAKE_QTY_RE would otherwise produce (which would drop the curated verb).
      const cvp = _matchCuratedVerbPrefix(text, lang);
      if (cvp) return [cvp, freqOverrideRaw].filter(Boolean).join(" ");
      const lm = t.match(TAKE_QTY_RE);
      if (lm) {
        let unit = lm[2] || "tablet";
        if (/^caplet/i.test(unit)) unit = "tablet";
        if (preQtyRoute === "mouth" && /^spray$/i.test(unit)) unit = "mouth-spray";
        if (preQtyRoute === "mouth" && /^puff$/i.test(unit)) unit = "mouth-puff";
        if (preQtyRoute === "mouth" && /^capsule$/i.test(unit)) unit = "mouth-capsule";
        if (/ulcer.*mouth/i.test(preQtyRoute) && /^m[il]/i.test(unit)) unit = "mouth-ulcer";
        if (preQtyRoute === "chew-swallow") unit = "chew-tablet";
        if (preQtyRoute === "nostril" && /^spray$/i.test(unit)) unit = "nasal-spray";
        let q = lm[1] || "1";
        if (/^quarter$/i.test(q)) q = "¼";
        else if (/^half$/i.test(q)) q = lang === "th" ? "ครึ่ง" : lang === "lo" ? "ເຄິ່ງ" : "½";
        else if (/^three.quarter$/i.test(q)) q = "¾";
        const take = _take(q, unit, lang);
        if (take) return [take, freqOverrideRaw].filter(Boolean).join(" ");
      }
      // Topical "Apply ..." instructions carry no qty+unit, so TAKE_QTY_RE
      // misses them. Salvage the application verb (ทา ...) so it isn't reduced
      // to a bare frequency. Match against the ORIGINAL text, not the transformed
      // `t`: the route-strip regex above (its (?=\d) lookahead) wrongly eats the
      // verb's own words when the frequency starts with a digit ("Apply on Dry
      // Skin 2 times…" → "Apply 2 times…"), which would drop the verb.
      const ap = _applyVerb(text, lang);
      if (ap) return [ap, freqOverrideRaw].filter(Boolean).join(" ");
      // Same for fluid/ORS instructions ("Drink Instead of Water ...") — no
      // qty+unit to match, but the verb still needs to survive into Thai.
      const dr = _drinkVerb(t, lang);
      if (dr) return [dr, freqOverrideRaw].filter(Boolean).join(" ");
      // No dose verb/qty either (e.g. "As Directed (Nasal) As directed") —
      // the Thai frequency alone is the whole instruction.
      return freqOverrideRaw;
    }
    // No authoritative Thai frequency, and MASTER_RE didn't match. Salvage only a
    // pharmacist-CURATED topical verb (pattern-editor override) so a phrase like
    // "apply to the ulcer in mouth ..." localises even without a freq-master value.
    // (We intentionally do NOT apply the generic hardcoded "affected area"
    // fallback here — that would change behaviour for every uncurated topical;
    // those still fall through to the qty/glossary layers as before.)
    const apNoFreq = _matchApplyVerbOverride(text, lang);   // original text (see above)
    if (apNoFreq) return apNoFreq;
    return null;
  }

  const rawQty    = m[1] || "1";
  let   rawUnit   = m[2] || "tablet";
  if (/^caplet/i.test(rawUnit)) rawUnit = "tablet";
  if (preQtyRoute === "mouth" && /^spray$/i.test(rawUnit)) rawUnit = "mouth-spray";
  if (preQtyRoute === "mouth" && /^puff$/i.test(rawUnit))  rawUnit = "mouth-puff";
  if (preQtyRoute === "mouth" && /^capsule$/i.test(rawUnit)) rawUnit = "mouth-capsule";
  if (/ulcer.*mouth/i.test(preQtyRoute) && /^m[il]/i.test(rawUnit)) rawUnit = "mouth-ulcer";
  if (preQtyRoute === "chew-swallow") rawUnit = "chew-tablet";
  if (preQtyRoute === "nostril" && /^spray$/i.test(rawUnit)) rawUnit = "nasal-spray";
  const rawFreq   = [(m[3] || "").trim(), trailingPrn ? "if needed" : ""].filter(Boolean).join(" ");
  const rawTiming = (m[4] || "").trim();
  const rawDays   = m[5] || "";

  // Resolve quantity (handle fractions); use native words for Thai/Lao
  let qty = rawQty;
  if (/^quarter$/i.test(qty))           qty = "¼";
  else if (/^half$/i.test(qty))         qty = lang === "th" ? "ครึ่ง" : lang === "lo" ? "ເຄິ່ງ" : "½";
  else if (/^three.quarter$/i.test(qty)) qty = "¾";

  // Build sentence parts
  const takePart   = _take(qty, rawUnit, lang);
  if (!takePart) return null;

  // The BKN frequency master (opts.freqOverride) is authoritative for Thai — it
  // wins over the engine's own frequency translation whenever supplied. Covers
  // the full PRN/timing phrasing the master encodes (e.g. "วันละ 1 ครั้ง เวลามีอาการ").
  const freqOverride = freqOverrideRaw;
  let freqPart   = freqOverride || (rawFreq ? _freq(rawFreq, lang) : null);
  if (trailingPrn && freqOverride && !/เมื่อ|เวลามีอาการ|ตามอาการ/.test(freqOverride)) freqPart += " เมื่อมีอาการ";
  // The master frequency name embeds its own timing (e.g. "2 Time Daily Morning
  // and Evening" → "วันละ 2 ครั้ง เช้า เย็น"). MASTER_RE captures that trailing
  // timing separately, so when the override is used we must NOT re-append the
  // engine's timing — it would duplicate ("... เช้า เย็น เช้า เย็น").
  const timingPart = (freqOverride ? null : (rawTiming
    ? (_compoundTiming(rawTiming, lang) || _timing(rawTiming, lang))
    : null));
  if (!freqOverride && ((rawFreq && !freqPart) || (rawTiming && !timingPart))) return null;
  const daysPart   = rawDays   ? _days(rawDays, lang)        : null;

  // Assemble — language-specific word order
  const ASSEMBLERS = {
    // Thai: รับประทาน N เม็ด [freq] [timing] [days]
    th:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    lo:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    my:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    km:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    vi:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    "zh-CN": (take, freq, timing, days) => [freq, timing, take, days].filter(Boolean).join("，"),
    "zh-TW": (take, freq, timing, days) => [freq, timing, take, days].filter(Boolean).join("，"),
    ja:  (take, freq, timing, days) => [freq, timing, take, days].filter(Boolean).join("、"),
    ko:  (take, freq, timing, days) => [freq, timing, take, days].filter(Boolean).join(" "),
    ar:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    hi:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    id:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    ms:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "),
    ru:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    fr:  (take, freq, timing, days) => [take, timing, freq, days ? `(${days})` : null].filter(Boolean).join(", "),
    de:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    es:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    pt:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
    tr:  (take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(", "),
  };

  const assembler = ASSEMBLERS[lang] || ((take, freq, timing, days) => [take, freq, timing, days].filter(Boolean).join(" "));
  const sentence = assembler(takePart, freqPart, timingPart, daysPart);
  if (!prnReason) return sentence;
  const reasons = {"high fever": {th:"ไข้สูง", en:"high fever"}, "fever": {th:"ไข้", en:"fever"}, "pain": {th:"ปวด", en:"pain"}, "abdominal pain": {th:"ปวดท้อง", en:"abdominal pain"}, "severe pain": {th:"ปวดรุนแรง", en:"severe pain"}};
  const reason = reasons[prnReason][lang];
  // Do not claim a complete translation when the indication has no dictionary.
  if (!reason) return null;
  return sentence + (lang === "th" ? " (" + reason + ")" : " (for " + reason + ")");
}

// Quantity-only pattern: dispensed amount (e.g. "6 Tablets", "1 Vial", "1 Bottle").
// This appears on the dispensed-quantity line of the sticker. We prefix it
// with the per-language word for "Quantity" so the patient doesn't confuse
// it with the per-dose amount on the line above.
const QTY_RE = /^(\d+(?:\.\d+)?)\s+(tablet|capsule|caplet|drop|spray|ml|millilit(?:re|er)|millilitr|bottle|vial|box|ampoule|ampule|amp|tube|sachet|syringe|pack|piece|pcs|pc)s?$/i;

const QTY_LABEL = {
  th:"จำนวน",       lo:"ຈຳນວນ",        my:"အရေအတွက်",     km:"ចំនួន",
  vi:"Số lượng",    "zh-CN":"数量",      "zh-TW":"數量",      ja:"数量",
  ko:"수량",         ar:"الكمية",         hi:"मात्रा",         id:"Jumlah",
  ms:"Jumlah",      ru:"Количество",    fr:"Quantité",       de:"Menge",
  es:"Cantidad",    pt:"Quantidade",    tr:"Miktar",         tl:"Dami",
};

function matchQtyPattern(text, lang, opts = {}) {
  const m = text.trim().match(QTY_RE);
  if (!m) return null;
  const n = m[1];
  // Normalise millilitre variants → "ml", caplet → tablet for _unit lookup
  let unitRaw = m[2].toLowerCase().replace(/s$/, "");
  if (/^millilit/.test(unitRaw)) unitRaw = "ml";
  if (unitRaw === "caplet")      unitRaw = "tablet"; // caplet = tablet form
  const u = _unit(unitRaw, lang, parseInt(n));
  // Language-specific qty+unit order
  const QTY_TMPL = {
    ja: (n, u) => `${n}${u}`,
    ko: (n, u) => `${n}${u}`,
    "zh-CN": (n, u) => `${n}${u}`,
    "zh-TW": (n, u) => `${n}${u}`,
  };
  const fn = QTY_TMPL[lang] || ((n, u) => `${n} ${u}`);
  const body = fn(n, u);
  // Some callers (e.g. the Home Med Sheet's Qty column, which already has a
  // "จำนวน" header) want the bare "7 เม็ด" without the per-language label.
  if (opts.noLabel) return body;
  const label = QTY_LABEL[lang];
  return label ? `${label} ${body}` : body;
}

// Bare quantity localiser ("7 Tablet" → "7 เม็ด"), no label prefix. Offline.
window.matchQtyNoLabel = function (text, lang) {
  return matchQtyPattern(text, lang, { noLabel: true });
};

/* ═══════════════════════════════════════════════════════════════
 * AUXILIARY-LABEL PHRASES
 * Common Thai pharmacy auxiliary stickers (BKN convention).
 * Each entry is a full phrase, matched verbatim after the master regex
 * fails. Keys are lowercase canonical English; values are per-language
 * translations. Falls through to local glossary replacements if not matched.
 * ═══════════════════════════════════════════════════════════════ */
const AUXILIARY_PHRASES = {
  "apply to the ulcer": { th: "ทาแผลในปาก", verbPrefix: true },
  "spray into the nostril": { th: "พ่นจมูก", verbPrefix: true },
  "apply to rectum": { th: "ทาบริเวณทวารหนัก", verbPrefix: true },
  "apply on local swelling, bruised area": { th: "ทาบริเวณที่ปวด บวม", verbPrefix: true },
  "dissolve in mouth": {
    th:"อมให้ละลายแล้วกลืน",
  },
  "drop": {
    th:"หยด",
  },
  "instill": {
    th:"หยอดตา",
  },
  "apply and gently massage on painful area": {
    th:"ทาและนวดเบา ๆ บริเวณที่ปวด",
  },
  "chew before swallowing": {
    th:"เคี้ยวก่อนกลืน",
  },
  "drink instead of water": {
    th:"ดื่มแทนน้ำ",
  },
  "inhale through the mouth": {
    th:"สูดเข้าทางปาก",
  },
  "spray into the mouth": {
    th:"พ่นเข้าปาก",
  },
  "shake well before use": {
    th:"เขย่าขวดก่อนใช้",            lo:"ໝູນຂວດກ່ອນໃຊ້",
    my:"အသုံးပြုခြင်းမတိုင်မီ ကောင်းစွာလှုပ်ပါ", km:"ឱ្យល្បាស់មុនពេលប្រើ",
    vi:"Lắc đều trước khi dùng",      "zh-CN":"使用前摇匀",  "zh-TW":"使用前搖勻",
    ja:"使用前によく振ってください",     ko:"사용 전 잘 흔드세요",
    ar:"رجّ جيداً قبل الاستعمال",       hi:"उपयोग से पहले अच्छी तरह हिलाएँ",
    id:"Kocok dulu sebelum digunakan", ms:"Goncang dengan baik sebelum digunakan",
    ru:"Перед употреблением взболтать",fr:"Bien agiter avant emploi",
    de:"Vor Gebrauch gut schütteln",   es:"Agitar bien antes de usar",
    pt:"Agitar bem antes de usar",     tr:"Kullanmadan önce iyice çalkalayın",
  },
  "for external use only": {
    th:"ใช้ภายนอกเท่านั้น",           lo:"ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
    my:"အပြင်ပိုင်းသာ အသုံးပြုပါ",     km:"ប្រើខាងក្រៅប៉ុណ្ណោះ",
    vi:"Chỉ dùng ngoài da",            "zh-CN":"仅供外用",     "zh-TW":"僅供外用",
    ja:"外用のみ",                       ko:"외용으로만 사용",
    ar:"للاستعمال الخارجي فقط",         hi:"केवल बाहरी उपयोग के लिए",
    id:"Hanya untuk pemakaian luar",   ms:"Untuk kegunaan luaran sahaja",
    ru:"Только для наружного применения",fr:"Usage externe uniquement",
    de:"Nur zur äußerlichen Anwendung", es:"Sólo para uso externo",
    pt:"Apenas para uso externo",      tr:"Sadece haricen kullanılır",
  },
  "do not crush or chew": {
    th:"ห้ามบดหรือเคี้ยว",             lo:"ຫ້າມບົດຫຼືຄ້ຽວ",
    my:"မချေ၊ မဝါးပါနှင့်",            km:"ហាមកិន ឬទំពាស",
    vi:"Không nghiền hoặc nhai",       "zh-CN":"勿压碎或咀嚼",  "zh-TW":"勿壓碎或咀嚼",
    ja:"砕いたり噛んだりしないでください",ko:"부수거나 씹지 마세요",
    ar:"لا تسحق أو تمضغ",               hi:"कुचलें या चबाएँ नहीं",
    id:"Jangan dihancurkan atau dikunyah",ms:"Jangan dihancurkan atau dikunyah",
    ru:"Не разламывать и не разжёвывать",fr:"Ne pas écraser ni mâcher",
    de:"Nicht zerdrücken oder kauen",  es:"No triturar ni masticar",
    pt:"Não esmagar nem mastigar",     tr:"Ezmeyin veya çiğnemeyin",
  },
  "swallow whole": {
    th:"กลืนทั้งเม็ด",                lo:"ກືນທັງເມັດ",
    my:"တလုံးလုံး မျိုပါ",            km:"លេបទាំងគ្រាប់",
    vi:"Nuốt nguyên viên",            "zh-CN":"整片吞服",     "zh-TW":"整錠吞服",
    ja:"丸ごと飲み込んでください",       ko:"통째로 삼키세요",
    ar:"ابلع كاملاً",                   hi:"पूरी गोली निगलें",
    id:"Telan utuh",                  ms:"Telan bulat-bulat",
    ru:"Глотать целиком",             fr:"Avaler en entier",
    de:"Ganz schlucken",              es:"Tragar entero",
    pt:"Engolir inteiro",             tr:"Bütün olarak yutun",
  },
  "dissolve under the tongue": {
    th:"อมใต้ลิ้นจนละลาย",            lo:"ອົມໃຕ້ລີ້ນຈົນລະລາຍ",
    my:"လျှာအောက်တွင် ပျော်ဝင်အောင်ထား",km:"រលាយក្រោមអណ្តាត",
    vi:"Ngậm dưới lưỡi đến tan",       "zh-CN":"舌下含化",     "zh-TW":"舌下含化",
    ja:"舌下で溶かしてください",          ko:"혀 밑에서 녹이세요",
    ar:"يذوب تحت اللسان",               hi:"जीभ के नीचे घुलने दें",
    id:"Larutkan di bawah lidah",       ms:"Lekapkan di bawah lidah hingga lebur",
    ru:"Рассасывать под языком",        fr:"Laisser fondre sous la langue",
    de:"Unter der Zunge auflösen",      es:"Disolver bajo la lengua",
    pt:"Dissolver sob a língua",        tr:"Dilin altında eritin",
  },
  "with a full glass of water": {
    th:"ดื่มน้ำตามมาก ๆ",              lo:"ດື່ມນ້ຳຕາມຫຼາຍໆ",
    my:"ရေအပြည့်တစ်ခွက်နှင့်",          km:"ជាមួយទឹកពេញកែវ",
    vi:"Uống với một cốc nước đầy",     "zh-CN":"用一满杯水送服","zh-TW":"用一滿杯水送服",
    ja:"コップ一杯の水で",               ko:"물 한 컵과 함께",
    ar:"مع كوب ماء كامل",                hi:"भरे गिलास पानी के साथ",
    id:"Dengan segelas penuh air",      ms:"Dengan segelas penuh air",
    ru:"Запить полным стаканом воды",   fr:"Avec un grand verre d'eau",
    de:"Mit einem vollen Glas Wasser",  es:"Con un vaso lleno de agua",
    pt:"Com um copo cheio de água",     tr:"Bir bardak dolusu suyla",
  },
  "may cause drowsiness": {
    th:"อาจทำให้ง่วงนอน",              lo:"ອາດເຮັດໃຫ້ງ່ວງນອນ",
    my:"အိပ်ငိုက်စေနိုင်သည်",          km:"អាចបណ្តាលឱ្យងងុយដេក",
    vi:"Có thể gây buồn ngủ",          "zh-CN":"可能引起嗜睡",   "zh-TW":"可能引起嗜睡",
    ja:"眠気を催すことがあります",        ko:"졸음을 유발할 수 있음",
    ar:"قد يسبب النعاس",                hi:"उनींदापन हो सकता है",
    id:"Dapat menyebabkan kantuk",     ms:"Boleh menyebabkan rasa mengantuk",
    ru:"Может вызывать сонливость",    fr:"Peut provoquer de la somnolence",
    de:"Kann Schläfrigkeit verursachen",es:"Puede causar somnolencia",
    pt:"Pode causar sonolência",       tr:"Uykuya neden olabilir",
  },
  "do not drive": {
    th:"ห้ามขับรถ",                   lo:"ຫ້າມຂັບລົດ",
    my:"ကားမမောင်းပါနှင့်",            km:"ហាមបើកបរ",
    vi:"Không lái xe",                "zh-CN":"勿驾驶",        "zh-TW":"勿駕駛",
    ja:"運転しないでください",           ko:"운전하지 마세요",
    ar:"لا تقد السيارة",                hi:"वाहन न चलाएँ",
    id:"Jangan mengemudi",            ms:"Jangan memandu",
    ru:"Не садиться за руль",          fr:"Ne pas conduire",
    de:"Nicht Auto fahren",            es:"No conducir",
    pt:"Não dirigir",                  tr:"Araç kullanmayın",
  },
  "avoid alcohol": {
    th:"งดเครื่องดื่มแอลกอฮอล์",        lo:"ງົດເຄື່ອງດື່ມທີ່ມີແອວກໍຮໍ",
    my:"အရက်ရှောင်ပါ",                 km:"ជៀសវាងគ្រឿងស្រវឹង",
    vi:"Tránh rượu bia",               "zh-CN":"避免饮酒",      "zh-TW":"避免飲酒",
    ja:"アルコールを避けてください",       ko:"음주를 피하세요",
    ar:"تجنب الكحول",                   hi:"शराब से बचें",
    id:"Hindari alkohol",              ms:"Elakkan alkohol",
    ru:"Избегайте алкоголя",           fr:"Éviter l'alcool",
    de:"Alkohol vermeiden",            es:"Evitar el alcohol",
    pt:"Evitar álcool",                tr:"Alkolden kaçının",
  },
  "store in refrigerator": {
    th:"เก็บในตู้เย็น",                lo:"ເກັບໃນຕູ້ເຢັນ",
    my:"အအေးခန်းတွင်သိုလှောင်ပါ",      km:"រក្សាទុកក្នុងទូទឹកកក",
    vi:"Bảo quản trong tủ lạnh",       "zh-CN":"冷藏保存",      "zh-TW":"冷藏保存",
    ja:"冷蔵庫で保管",                  ko:"냉장 보관",
    ar:"يحفظ في الثلاجة",              hi:"रेफ्रिजरेटर में रखें",
    id:"Simpan di lemari es",          ms:"Simpan dalam peti sejuk",
    ru:"Хранить в холодильнике",       fr:"Conserver au réfrigérateur",
    de:"Im Kühlschrank aufbewahren",   es:"Conservar en el refrigerador",
    pt:"Conservar no refrigerador",    tr:"Buzdolabında saklayın",
  },
  "store at room temperature": {
    th:"เก็บที่อุณหภูมิห้อง",          lo:"ເກັບໄວ້ໃນອຸນຫະພູມຫ້ອງ",
    my:"အခန်းအပူချိန်တွင် သိုလှောင်ပါ",km:"រក្សាទុកក្នុងសីតុណ្ហភាពបន្ទប់",
    vi:"Bảo quản ở nhiệt độ phòng",    "zh-CN":"室温保存",      "zh-TW":"室溫保存",
    ja:"室温で保管",                    ko:"실온 보관",
    ar:"يحفظ في درجة حرارة الغرفة",    hi:"कमरे के तापमान पर रखें",
    id:"Simpan pada suhu kamar",       ms:"Simpan pada suhu bilik",
    ru:"Хранить при комнатной температуре",fr:"Conserver à température ambiante",
    de:"Bei Raumtemperatur aufbewahren",es:"Conservar a temperatura ambiente",
    pt:"Conservar à temperatura ambiente",tr:"Oda sıcaklığında saklayın",
  },
  "keep out of reach of children": {
    th:"เก็บให้พ้นมือเด็ก",            lo:"ເກັບໃຫ້ພົ້ນມືເດັກ",
    my:"ကလေးများလက်လှမ်းမမီရာတွင်ထားပါ",km:"ទុកឱ្យឆ្ងាយពីដៃកុមារ",
    vi:"Để xa tầm tay trẻ em",         "zh-CN":"放在儿童触不到的地方","zh-TW":"放在兒童觸不到的地方",
    ja:"小児の手の届かない所に保管",      ko:"어린이의 손이 닿지 않는 곳에 보관",
    ar:"يحفظ بعيداً عن متناول الأطفال",hi:"बच्चों की पहुँच से दूर रखें",
    id:"Jauhkan dari jangkauan anak-anak",ms:"Jauhkan dari capaian kanak-kanak",
    ru:"Хранить в недоступном для детей месте",fr:"Tenir hors de portée des enfants",
    de:"Außerhalb der Reichweite von Kindern aufbewahren",es:"Mantener fuera del alcance de los niños",
    pt:"Manter fora do alcance das crianças",tr:"Çocukların erişemeyeceği yerde saklayın",
  },
  "apply to affected area": {
    th:"ทาบริเวณที่เป็น",              lo:"ທາບໍລິເວນທີ່ເປັນ",
    my:"ထိခိုက်သောနေရာတွင် လိမ်းပါ",   km:"លាបលើតំបន់ដែលរងគ្រោះ",
    vi:"Bôi lên vùng bị bệnh",         "zh-CN":"涂抹于患处",   "zh-TW":"塗抹於患處",
    ja:"患部に塗布",                    ko:"환부에 바르세요",
    ar:"يوضع على المنطقة المصابة",     hi:"प्रभावित स्थान पर लगाएँ",
    id:"Oleskan pada area yang bermasalah",ms:"Sapukan pada kawasan yang terjejas",
    ru:"Нанести на поражённый участок",fr:"Appliquer sur la zone affectée",
    de:"Auf die betroffene Stelle auftragen",es:"Aplicar en la zona afectada",
    pt:"Aplicar na área afetada",      tr:"Etkilenen bölgeye uygulayın",
  },
  "inhale 1 puff": {
    th:"สูดดม 1 ครั้ง",                lo:"ສູດດົມ 1 ເທື່ອ",
    my:"တစ်ကြိမ် ရှူပါ",                km:"ស្រូប 1 ដង",
    vi:"Hít 1 lần",                    "zh-CN":"吸入1喷",      "zh-TW":"吸入1噴",
    ja:"1回吸入",                       ko:"1회 흡입",
    ar:"استنشق بخّة واحدة",             hi:"1 बार साँस लें",
    id:"Hirup 1 semprotan",            ms:"Sedut 1 semburan",
    ru:"Сделать 1 ингаляцию",           fr:"Inhaler 1 bouffée",
    de:"1 Hub inhalieren",              es:"Inhalar 1 pulverización",
    pt:"Inalar 1 jato",                 tr:"1 puf çekin",
  },
  "inhale 2 puffs": {
    th:"สูดดม 2 ครั้ง",                lo:"ສູດດົມ 2 ເທື່ອ",
    my:"နှစ်ကြိမ် ရှူပါ",               km:"ស្រូប 2 ដង",
    vi:"Hít 2 lần",                    "zh-CN":"吸入2喷",      "zh-TW":"吸入2噴",
    ja:"2回吸入",                       ko:"2회 흡입",
    ar:"استنشق بختين",                  hi:"2 बार साँस लें",
    id:"Hirup 2 semprotan",            ms:"Sedut 2 semburan",
    ru:"Сделать 2 ингаляции",           fr:"Inhaler 2 bouffées",
    de:"2 Hübe inhalieren",             es:"Inhalar 2 pulverizaciones",
    pt:"Inalar 2 jatos",                tr:"2 puf çekin",
  },
  "rinse mouth after use": {
    th:"บ้วนปากหลังใช้",                lo:"ບ້ວນປາກຫຼັງໃຊ້",
    my:"အသုံးပြုပြီးနောက် ပါးစပ်ပလုပ်ပါ",km:"ល្បាងមាត់ក្រោយប្រើ",
    vi:"Súc miệng sau khi dùng",       "zh-CN":"使用后漱口",   "zh-TW":"使用後漱口",
    ja:"使用後うがいをする",             ko:"사용 후 입을 헹구세요",
    ar:"اشطف الفم بعد الاستعمال",      hi:"उपयोग के बाद कुल्ला करें",
    id:"Berkumur setelah pemakaian",   ms:"Berkumur selepas penggunaan",
    ru:"Прополоскать рот после использования",fr:"Rincer la bouche après usage",
    de:"Mund nach Gebrauch ausspülen", es:"Enjuagar la boca después de usar",
    pt:"Enxaguar a boca após o uso",   tr:"Kullanım sonrası ağzı çalkalayın",
  },
  "take with food": {
    th:"รับประทานพร้อมอาหาร",          lo:"ກິນພ້ອມອາຫານ",
    my:"အစာနှင့်အတူ သောက်ပါ",          km:"ញ៉ាំជាមួយអាហារ",
    vi:"Uống cùng thức ăn",            "zh-CN":"随餐服用",     "zh-TW":"隨餐服用",
    ja:"食事と一緒に服用",              ko:"식사와 함께 복용",
    ar:"يؤخذ مع الطعام",                hi:"भोजन के साथ लें",
    id:"Minum bersama makanan",        ms:"Ambil bersama makanan",
    ru:"Принимать с едой",              fr:"Prendre avec de la nourriture",
    de:"Mit Nahrung einnehmen",         es:"Tomar con comida",
    pt:"Tomar com alimentos",           tr:"Yiyecekle birlikte alın",
  },
  "take on empty stomach": {
    th:"รับประทานตอนท้องว่าง",          lo:"ກິນຕອນທ້ອງເປົ່າ",
    my:"အစာအိမ်ဗလာဖြင့် သောက်ပါ",      km:"ញ៉ាំពេលក្រពះទទេ",
    vi:"Uống lúc đói",                  "zh-CN":"空腹服用",     "zh-TW":"空腹服用",
    ja:"空腹時に服用",                  ko:"공복에 복용",
    ar:"يؤخذ على معدة فارغة",          hi:"खाली पेट लें",
    id:"Minum saat perut kosong",      ms:"Ambil semasa perut kosong",
    ru:"Принимать натощак",             fr:"Prendre à jeun",
    de:"Auf nüchternen Magen einnehmen",es:"Tomar con el estómago vacío",
    pt:"Tomar com o estômago vazio",   tr:"Aç karnına alın",
  },
  "complete the full course": {
    th:"รับประทานยาให้ครบตามแพทย์สั่ง",lo:"ກິນຢາໃຫ້ຄົບຕາມໝໍສັ່ງ",
    my:"ဆေးကုသမှု အပြီးအထိ သောက်ပါ",   km:"ញ៉ាំឱ្យអស់តាមការណែនាំ",
    vi:"Uống đủ liều theo chỉ định",   "zh-CN":"按医嘱完成全程","zh-TW":"按醫囑完成全程",
    ja:"処方の最後まで服用",              ko:"처방대로 모두 복용",
    ar:"أكمل العلاج كاملاً",             hi:"पूरी खुराक पूरी करें",
    id:"Habiskan sesuai resep",         ms:"Habiskan mengikut preskripsi",
    ru:"Завершить полный курс",         fr:"Terminer tout le traitement",
    de:"Behandlung vollständig abschließen",es:"Completar el tratamiento completo",
    pt:"Completar o tratamento todo",   tr:"Tedaviyi tamamlayın",
  },
  "for nasal use only": {
    th:"ใช้ทางจมูกเท่านั้น",            lo:"ໃຊ້ທາງດັງເທົ່ານັ້ນ",
    my:"နှာခေါင်းသုံးသာ",                km:"ប្រើតាមច្រមុះតែប៉ុណ្ណោះ",
    vi:"Chỉ dùng cho mũi",              "zh-CN":"仅供鼻用",      "zh-TW":"僅供鼻用",
    ja:"鼻腔用のみ",                    ko:"비강용으로만 사용",
    ar:"للاستعمال الأنفي فقط",          hi:"केवल नाक के लिए",
    id:"Hanya untuk hidung",            ms:"Untuk kegunaan hidung sahaja",
    ru:"Только для назального применения",fr:"Voie nasale uniquement",
    de:"Nur zur nasalen Anwendung",     es:"Sólo para uso nasal",
    pt:"Apenas para uso nasal",         tr:"Sadece burun için",
  },
  "for eye use only": {
    th:"ใช้หยอดตาเท่านั้น",             lo:"ໃຊ້ຢອດຕາເທົ່ານັ້ນ",
    my:"မျက်စိအတွက်သာ",                 km:"សម្រាប់ភ្នែកតែប៉ុណ្ណោះ",
    vi:"Chỉ dùng cho mắt",              "zh-CN":"仅供眼用",      "zh-TW":"僅供眼用",
    ja:"点眼用のみ",                    ko:"점안용으로만 사용",
    ar:"للاستعمال في العين فقط",        hi:"केवल आँख के लिए",
    id:"Hanya untuk mata",              ms:"Untuk kegunaan mata sahaja",
    ru:"Только для глаз",                fr:"Voie ophtalmique uniquement",
    de:"Nur zur Anwendung am Auge",     es:"Sólo para uso oftálmico",
    pt:"Apenas para uso oftálmico",     tr:"Sadece göz için",
  },
};

function matchAuxiliaryPhrase(text, lang) {
  const t = text.trim().toLowerCase().replace(/\.$/, "").replace(/\s+/g, " ");
  // Pharmacist-curated overrides (src/features/pattern-editor, persisted server-side
  // to data/rx/pattern-overrides.json) take priority — they let new phrases be added
  // without a code deploy, and can also correct a built-in AUXILIARY_PHRASES entry.
  // Entries with mode:"replace" are substring rules (see applyTextReplacements),
  // NOT whole-line matches, so they're skipped here.
  const overrideMap = (window.PATTERN_OVERRIDES || {})[t];
  if (overrideMap && overrideMap.mode !== "replace" && overrideMap[lang]) return overrideMap[lang];
  const map = AUXILIARY_PHRASES[t];
  if (!map) return null;
  return map[lang] || null;
}

/* Substring text-replacement pass (offline, curated). Entries in
 * PATTERN_OVERRIDES with mode:"replace" are applied as find→replace ANYWHERE in
 * the instruction/note text (case-insensitive, word-boundary where the key is
 * word-like), longest key first so a more specific phrase wins over its
 * sub-phrases. This lets pharmacists pre-translate arbitrary fragments (e.g.
 * "before breakfast" → "ก่อนอาหารเช้า") without a code deploy and with no
 * external API. Returns the text with all applicable replacements applied. */
function applyTextReplacements(text, lang) {
  const overrides = (typeof window !== "undefined" && window.PATTERN_OVERRIDES) || null;
  if (!overrides || !text) return text;
  const rules = Object.keys(overrides)
    .filter((k) => overrides[k] && overrides[k].mode === "replace" && overrides[k][lang])
    .sort((a, b) => b.length - a.length);   // longest first
  let out = text;
  for (const key of rules) {
    const to = overrides[key][lang];
    const k = String(key).trim();
    if (!k) continue;
    // Word-boundary match when the key starts/ends with a word char (so "cap"
    // doesn't match inside "capsule"); literal otherwise.
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const lead = /\w/.test(k[0]) ? "\\b" : "";
    const tail = /\w/.test(k[k.length - 1]) ? "\\b" : "";
    const re = new RegExp(lead + esc + tail, "gi");
    out = out.replace(re, to);
  }
  return out;
}
if (typeof window !== "undefined") window.applyTextReplacements = applyTextReplacements;
// Exposed so the Pattern Editor can display the built-in phrases as read-only
// rows (editing one writes a PATTERN_OVERRIDES entry that shadows it). This is
// a reference to the shipped defaults — the editor must NOT mutate it in place.
if (typeof window !== "undefined") window.AUXILIARY_PHRASES = AUXILIARY_PHRASES;

/* ═══════════════════════════════════════════════════════════════
 * INJECTION SUB-PATTERN
 *
 * Matches HIS injection rows like:
 *   "Inject 1200 mg IV every 8 hours"
 *   "Inject 500 mg Intravenously every dose"
 *   "Inject 100 units Subcutaneously twice daily"
 *
 * Output: per-language "Inject N <unit> via <route> [freq]"
 * ═══════════════════════════════════════════════════════════════ */
const INJECT_VERB = {
  th:"ฉีด",          lo:"ສັກ",          my:"ထိုးပါ",         km:"ចាក់",
  vi:"Tiêm",         "zh-CN":"注射",     "zh-TW":"注射",      ja:"注射",
  ko:"주사",          ar:"احقن",          hi:"इंजेक्ट करें",     id:"Suntikkan",
  ms:"Suntik",       ru:"Ввести",        fr:"Injecter",       de:"Injizieren",
  es:"Inyectar",     pt:"Injetar",       tr:"Enjekte edin",
};
const INJECT_ROUTE = {
  iv: {
    th:"เข้าหลอดเลือดดำ", lo:"ເຂົ້າເສັ້ນເລືອດດຳ", my:"သွေးကြောထဲ", km:"តាមសរសៃឈាម",
    vi:"tĩnh mạch",      "zh-CN":"静脉",          "zh-TW":"靜脈",         ja:"静脈内",
    ko:"정맥내",          ar:"وريدياً",            hi:"शिरा में",          id:"intravena",
    ms:"intravena",       ru:"внутривенно",        fr:"par voie IV",       de:"intravenös",
    es:"vía IV",          pt:"via IV",             tr:"damar yoluyla",
  },
  im: {
    th:"เข้ากล้ามเนื้อ",  lo:"ເຂົ້າກ້າມຊີ້ນ",      my:"ကြွက်သားထဲ",      km:"តាមសាច់ដុំ",
    vi:"bắp thịt",        "zh-CN":"肌肉",          "zh-TW":"肌肉",          ja:"筋肉内",
    ko:"근육내",           ar:"عضلياً",            hi:"मांसपेशी में",       id:"intramuskular",
    ms:"intramuskular",    ru:"внутримышечно",     fr:"par voie IM",       de:"intramuskulär",
    es:"vía IM",           pt:"via IM",            tr:"kas içine",
  },
  sc: {
    th:"ใต้ผิวหนัง",      lo:"ໃຕ້ຜິວໜັງ",          my:"အရေပြားအောက်",     km:"ក្រោមស្បែក",
    vi:"dưới da",         "zh-CN":"皮下",          "zh-TW":"皮下",         ja:"皮下",
    ko:"피하",            ar:"تحت الجلد",          hi:"त्वचा के नीचे",     id:"subkutan",
    ms:"subkutan",        ru:"подкожно",           fr:"par voie SC",       de:"subkutan",
    es:"vía SC",          pt:"via SC",             tr:"deri altına",
  },
};
const INJECT_RE = new RegExp([
  /^Inject\s+/,
  /(\d+(?:\.\d+)?)\s*/,                 // [1] dose number
  /(mg|g|mcg|units?|iu|ml|millilit(?:re|er))s?\s*/i,  // [2] dose unit
  /(?:(intravenous(?:ly)?|iv|intra-?venous|into\s+(?:the\s+)?vein|intramuscular(?:ly)?|im|intra-?muscular|subcutaneous(?:ly)?|sc|subq|subcutan|under\s+the\s+skin)\s*)?/i, // [3] route
  /(.*)$/i,                              // [4] remainder (frequency + timing)
].map(r => r.source).join(""), "i");

function _routeKey(routeRaw) {
  const r = (routeRaw || "").toLowerCase();
  if (/^iv$|intravenous|into\s+(?:the\s+)?vein/.test(r)) return "iv";
  if (/^im$|intramuscular/.test(r))                       return "im";
  if (/^sc$|subq|subcutan|under\s+the\s+skin/.test(r))    return "sc";
  return "";
}

function matchInjectionPattern(text, lang) {
  const m = text.trim().match(INJECT_RE);
  if (!m) return null;
  const dose       = m[1];
  const doseUnit   = (m[2] || "").toLowerCase().replace(/s$/, "");
  const routeKey   = _routeKey(m[3]);
  const remainder  = (m[4] || "").trim();

  const verb = INJECT_VERB[lang];
  if (!verb) return null;

  // Translate dose unit (mg/g/units/ml). Fall back to literal English.
  const DOSE_UNIT = {
    mg:    { th:"มก.", lo:"ມກ", "zh-CN":"毫克","zh-TW":"毫克",ja:"mg",ko:"mg" },
    g:     { th:"ก.",  lo:"ກຣາມ","zh-CN":"克",  "zh-TW":"克", ja:"g", ko:"g" },
    mcg:   { th:"มคก.",lo:"ມຄກ","zh-CN":"微克","zh-TW":"微克",ja:"mcg",ko:"mcg" },
    unit:  { th:"ยูนิต",lo:"ຢູນິດ","zh-CN":"单位","zh-TW":"單位",ja:"単位",ko:"단위" },
    iu:    { th:"IU",  lo:"IU",  "zh-CN":"国际单位","zh-TW":"國際單位",ja:"IU",ko:"IU" },
    ml:    { th:"มล.",  lo:"ມລ",  "zh-CN":"毫升","zh-TW":"毫升",ja:"ml",ko:"ml" },
  };
  const duKey = /^millilit/.test(doseUnit) ? "ml" : doseUnit;
  const duMap = DOSE_UNIT[duKey];
  const localDoseUnit = (duMap && duMap[lang]) || doseUnit;

  // Try to translate the remainder via _freq (covers "every 8 hours [when needed]")
  let freqStr = "";
  if (remainder) {
    const f = _freq(remainder, lang);
    if (f) freqStr = f;
  }

  const route = routeKey ? (INJECT_ROUTE[routeKey][lang] || "") : "";

  // Assemble per language. Thai/Lao native order: verb dose-amount route freq
  const parts = [verb, `${dose} ${localDoseUnit}`, route, freqStr].filter(Boolean);
  return parts.join(" ");
}

/* Public entry point used by translate-core.js.
 * opts.freqOverride — authoritative Thai frequency phrase (BKN frequency master)
 * that replaces the engine's own frequency translation in matchPattern. */
window.matchMedicalPattern = function(text, lang, opts = {}) {
  return (typeof window.matchChinesePatientInstruction === "function" && window.matchChinesePatientInstruction(text, lang))
      || (typeof window.matchJapanesePatientInstruction === "function" && window.matchJapanesePatientInstruction(text, lang))
      || (typeof window.matchLaoPatientInstruction === "function" && window.matchLaoPatientInstruction(text, lang))
      || matchAuxiliaryPhrase(text, lang)
      || matchInjectionPattern(text, lang)
      || matchPattern(text, lang, opts)
      || matchQtyPattern(text, lang)
      || null;
};

/* ═══════════════════════════════════════════════════════════════
 * WORD-LEVEL GLOSSARY (Layer 2 fallback)
 * Used by applyGlossary() in translate-core.js
 * ═══════════════════════════════════════════════════════════════ */

const BASE_EN = {
  "Take":"Take","Tablet":"Tablet","Tablets":"Tablets",
  "Capsule":"Capsule","Capsules":"Capsules",
  "Orally":"Orally","Once":"Once","Twice":"Twice",
  "Three Times":"Three Times","Daily":"Daily",
  "Before":"Before","After":"After",
  "Before meal":"Before meal","After meal":"After meal",
  "Morning":"Morning","Evening":"Evening","Night":"Night",
  "Spray":"Spray","Nasal":"Nasal","Nostril":"Nostril",
  "Drops":"Drops","Bottle":"Bottle","Apply":"Apply",
  "Inhale":"Inhale","For":"For","Days":"Days",
  "Hours":"Hours","Time":"Time","Every":"Every",
  "quarter tablet":"quarter tablet","half tablet":"half tablet",
  "three-quarter tablet":"three-quarter tablet"
};

const MEDICAL_GLOSSARY = {
  th:{...BASE_EN,
    "Take":"รับประทาน","Tablet":"เม็ด","Capsule":"แคปซูล",
    "Daily":"ทุกวัน","Morning":"ตอนเช้า","Evening":"ตอนเย็น","Night":"ตอนกลางคืน",
    "Spray":"พ่น","Nostril":"รูจมูก","Nasal":"ทางจมูก","Bottle":"ขวด",
    "Drops":"หยด","Apply":"ทา","Inhale":"สูดดม","Orally":"",
    "Before meal":"ก่อนอาหาร","After meal":"หลังอาหาร",
    "quarter tablet":"หนึ่งส่วนสี่เม็ด","half tablet":"ครึ่งเม็ด","three-quarter tablet":"สามส่วนสี่เม็ด"
  },
  lo:{...BASE_EN,
    "Take":"ກິນ","Tablet":"ເມັດ","Tablets":"ເມັດ",
    "Capsule":"ແຄັບຊູນ","Capsules":"ແຄັບຊູນ",
    "Daily":"ທຸກມື້","Once":"ຄັ້ງດຽວ","Twice":"ສອງເທື່ອ","Three Times":"ສາມເທື່ອ",
    "Morning":"ຕອນເຊົ້າ","Evening":"ຕອນແລງ","Night":"ຕອນກາງຄືນ",
    "Before":"ກ່ອນ","After":"ຫຼັງ",
    "Spray":"ພົ່ນ","Nostril":"ຮູດັງ","Nasal":"ທາງດັງ","Bottle":"ຂວດ",
    "Drops":"ຢອດ","Apply":"ທາ","Inhale":"ສູດດົມ","Orally":"",
    "Before meal":"ກ່ອນອາຫານ","After meal":"ຫຼັງອາຫານ",
    "For":"ເປັນເວລາ","Days":"ວັນ","Hours":"ຊົ່ວໂມງ","Time":"ເທື່ອ","Every":"ທຸກ",
    "quarter tablet":"ໜຶ່ງສ່ວນສີ່ເມັດ","half tablet":"ເຄິ່ງເມັດ","three-quarter tablet":"ສາມສ່ວນສີ່ເມັດ"
  },
  my:{...BASE_EN,
    "Take":"သောက်ပါ","Tablet":"ဆေးပြား","Capsule":"တောင့်",
    "Daily":"နေ့တိုင်း","Morning":"မနက်","Evening":"ညနေ","Night":"ည",
    "Orally":"ပါးစပ်မှ","Before meal":"ထမင်းမစားမီ","After meal":"ထမင်းစားပြီး"
  },
  km:{...BASE_EN,
    "Take":"ញ៉ាំ","Tablet":"គ្រាប់","Capsule":"កម្រៀប",
    "Daily":"រៀងរាល់ថ្ងៃ","Orally":"តាមមាត់",
    "Before meal":"មុនពេលញ៉ាំ","After meal":"ក្រោយពេលញ៉ាំ"
  },
  vi:{...BASE_EN,
    "Take":"Uống","Tablet":"Viên","Capsule":"Viên nang",
    "Daily":"Hàng ngày","Morning":"Buổi sáng","Evening":"Buổi tối",
    "Spray":"Xịt","Orally":"qua đường miệng",
    "Before meal":"trước bữa ăn","After meal":"sau bữa ăn"
  },
  id:{...BASE_EN,"Take":"Minum","Tablet":"tablet","Capsule":"kapsul","Daily":"setiap hari","Orally":"secara oral"},
  ms:{...BASE_EN,"Take":"Ambil","Tablet":"tablet","Capsule":"kapsul","Daily":"setiap hari","Orally":"secara oral"},
  tl:{...BASE_EN},
  "zh-CN":{...BASE_EN,"Take":"服用","Tablet":"片","Capsule":"粒","Daily":"每天","Morning":"早上","Evening":"晚上","Orally":"口服"},
  "zh-TW":{...BASE_EN,"Take":"服用","Tablet":"錠","Capsule":"粒","Daily":"每天","Morning":"早上","Evening":"晚上","Orally":"口服"},
  ja:{...BASE_EN,"Take":"服用","Tablet":"錠","Capsule":"カプセル","Daily":"毎日","Morning":"朝","Evening":"夕方","Orally":"経口"},
  ko:{...BASE_EN,"Take":"복용","Tablet":"정","Capsule":"캡슐","Daily":"매일","Morning":"아침","Evening":"저녁","Orally":"경구"},
  mn:{...BASE_EN},
  hi:{...BASE_EN,"Take":"लें","Tablet":"गोली","Capsule":"कैप्सूल","Daily":"प्रतिदिन","Morning":"सुबह","Evening":"शाम","Orally":"मुँह से"},
  bn:{...BASE_EN},ur:{...BASE_EN},ta:{...BASE_EN},te:{...BASE_EN},
  ml:{...BASE_EN},kn:{...BASE_EN},si:{...BASE_EN},ne:{...BASE_EN},
  ar:{...BASE_EN,"Take":"تناول","Tablet":"قرص","Capsule":"كبسولة","Daily":"يومياً","Morning":"صباحاً","Evening":"مساءً","Orally":"عن طريق الفم"},
  fa:{...BASE_EN},he:{...BASE_EN},
  tr:{...BASE_EN,"Take":"Alın","Tablet":"tablet","Capsule":"kapsül","Daily":"günlük","Morning":"sabah","Evening":"akşam","Orally":"ağız yoluyla"},
  en:{...BASE_EN},de:{...BASE_EN},fr:{...BASE_EN},es:{...BASE_EN},
  pt:{...BASE_EN},it:{...BASE_EN},nl:{...BASE_EN},pl:{...BASE_EN},
  cs:{...BASE_EN},sk:{...BASE_EN},hu:{...BASE_EN},ro:{...BASE_EN},
  bg:{...BASE_EN},el:{...BASE_EN},uk:{...BASE_EN},ru:{...BASE_EN},
  sv:{...BASE_EN},da:{...BASE_EN},fi:{...BASE_EN},no:{...BASE_EN},
  "pt-BR":{...BASE_EN},ht:{...BASE_EN}
};

window.MEDICAL_GLOSSARY = MEDICAL_GLOSSARY;

// BEGIN IMPORTED LAO PATIENT INSTRUCTIONS
// Source: reports/medicine_instructions_EN_LAO_COMPLETE.md; Check rows excluded.
const LAO_PATIENT_INSTRUCTIONS = {
  "unspecified item; verify the prescription before use.": "ລາຍການບໍ່ຊັດເຈນ; ກວດສອບໃບສັ່ງຢາກ່ອນໃຊ້",
  "dissolve as labeled in clean water; use for nasal rinsing only.": "ລະລາຍໃນນ້ຳສະອາດຕາມສະຫຼາກ; ໃຊ້ລ້າງດັງເທົ່ານັ້ນ",
  "use only by healthcare staff or exactly as professionally trained.": "ໃຫ້ບຸກຄະລາກອນທາງການແພດໃຊ້ ຫຼື ໃຊ້ຕາມທີ່ໄດ້ຮັບການຝຶກສອນຢ່າງຖືກຕ້ອງ",
  "external use only": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
  "internal-use item; not a medicine for patient self-use.": "ລາຍການສຳລັບໃຊ້ພາຍໃນໜ່ວຍງານ; ບໍ່ແມ່ນຢາສຳລັບໃຫ້ຜູ້ປ່ວຍໃຊ້ເອງ",
  "use only as directed; verify concentration and intended route.": "ໃຊ້ຕາມຄຳສັ່ງເທົ່ານັ້ນ; ກວດຄວາມເຂັ້ມຂຸ້ນ ແລະ ວິທີໃຫ້ຢາໃຫ້ຖືກຕ້ອງ",
  "shake well; separate from other oral medicines by at least 2 h.": "ສັ່ນຂວດກ່ອນໃຊ້; ໃຫ້ຫ່າງຈາກຢາກິນຊະນິດອື່ນຢ່າງໜ້ອຍ 2 ຊົ່ວໂມງ",
  "antispasmodic": "ຢາຫຼຸດອາການປວດເກັງ",
  "antireflux and antacids": "ຢາຫຼຸດອາການກົດໄຫຼຍ້ອນ ແລະ ຢາລົດກົດ",
  "(shake well befotre use) anti-flatulant": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາບັນເທົາອາການທ້ອງອືດ",
  "(for digestion-gastric pain)": "ຊ່ວຍຍ່ອຍອາຫານ ແລະ ບັນເທົາອາການປວດກະເພາະ",
  "swallow capsule whole; do not crush or chew. may take with or without food.": "ກືນແຄບຊູນທັງເມັດ; ຫ້າມບົດ ຫຼື ຄ້ຽວ; ກິນພ້ອມອາຫານ ຫຼື ບໍ່ພ້ອມກໍໄດ້",
  "use after meals and at bedtime as directed.": "ໃຊ້ຫຼັງອາຫານ ແລະ ກ່ອນນອນ ຕາມຄຳສັ່ງ",
  "(shake well before use) for stomach pain": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາບັນເທົາອາການປວດທ້ອງ",
  "(take half an hour before meal) gastroprokinetic drug": "ກິນກ່ອນອາຫານ 30 ນາທີ; ຢາຊ່ວຍໃຫ້ກະເພາະບີບຕົວ",
  "(take half an hour before meal) for nausea-vomiting": "ກິນກ່ອນອາຫານ 30 ນາທີ; ຢາແກ້ຄື່ນໄສ້ ແລະ ຮາກ",
  "take 15–30 min before meals as prescribed.": "ກິນກ່ອນອາຫານ 15–30 ນາທີ ຕາມໃບສັ່ງຢາ",
  "dissolve/mix as directed, then take as prescribed.": "ລະລາຍ ຫຼື ປະສົມຕາມຄຳແນະນຳ ແລ້ວກິນຕາມທີ່ສັ່ງ",
  "take with food and water; swallow capsule whole.": "ກິນພ້ອມອາຫານ ແລະ ນ້ຳ; ກືນແຄບຊູນທັງເມັດ",
  "use as prescribed; separate from other oral medicines by at least 2 h.": "ໃຊ້ຢາຕາມແພດສັ່ງ; ເວັ້ນຫ່າງຈາກຢາກິນຊະນິດອື່ນຢ່າງໜ້ອຍ 2 ຊົ່ວໂມງ",
  "1 pack mix in 50 ml of water,take after other drugs 1 hr.": "ປະສົມ 1 ຊອງໃນນ້ຳ 50 mL; ກິນຫຼັງຢາອື່ນ 1 ຊົ່ວໂມງ",
  "( take immediately after meals and drink plenty of water. take until finished)": "ກິນທັນທີຫຼັງອາຫານ ແລະ ດື່ມນ້ຳຫຼາຍ; ກິນຢາໃຫ້ຄົບຕາມທີ່ສັ່ງ",
  "for diarrhea (chew before swallow)": "ຢາແກ້ຖອກທ້ອງ (ຄ້ຽວກ່ອນກືນ)",
  "do not chew or crush for digestion": "ຫ້າມຄ້ຽວ ຫຼື ບົດ; ຢາຊ່ວຍຍ່ອຍອາຫານ",
  "for diabetes, may cause dizziness, headache": "ຢາຮັກສາເບົາຫວານ; ອາດເຮັດໃຫ້ວິນຫົວ ຫຼື ປວດຫົວ",
  "kept in a refrigerator (not freeze),after opened keep in room temperature not more than 30 days": "ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ; ຫຼັງເປີດໃຊ້ເກັບທີ່ອຸນຫະພູມຫ້ອງບໍ່ເກີນ 30 ມື້",
  "diabetes medication (may cause frequent urination or painful urination)": "ຢາຮັກສາເບົາຫວານ; ອາດປັດສະວະບ່ອຍ ຫຼື ເຈັບເວລາປັດສະວະ",
  "urination may increase; stay hydrated and report urinary/genital symptoms.": "ອາດປັດສະວະຫຼາຍຂຶ້ນ; ດື່ມນ້ຳໃຫ້ພຽງພໍ ແລະ ແຈ້ງແພດຖ້າມີອາການທາງປັດສະວະ ຫຼື ອະໄວຍະວະເພດ",
  "take fasting on waking with ≤120 ml water; wait ≥30 min before food/other meds.": "ກິນຕອນຕື່ນນອນຂະນະທ້ອງຫວ່າງ ກັບນ້ຳບໍ່ເກີນ 120 mL; ລໍຖ້າຢ່າງໜ້ອຍ 30 ນາທີຈຶ່ງກິນອາຫານ ຫຼື ຢາອື່ນ",
  "for dm type2": "ສຳລັບພະຍາດເບົາຫວານປະເພດ 2",
  "vitamin with mineral": "ວິຕາມິນ ແລະ ແຮ່ທາດ",
  "calcium/with vitamins": "ແຄລຊຽມ ພ້ອມວິຕາມິນ",
  "calcium ,(dissolve 1 tablet in a glass of water )": "ແຄລຊຽມ; ລະລາຍ 1 ເມັດໃນນ້ຳ 1 ຈອກ",
  "ห้ามใช้ในผู้ป่วยอายุต่ำกว่า 18 ปี": "ຫ້າມໃຊ້ໃນຜູ້ປ່ວຍອາຍຸຕ່ຳກວ່າ 18 ປີ",
  "bleeding/bruising may occur; seek care for persistent bleeding or black stools.": "ອາດເກີດເລືອດອອກ ຫຼື ຟົກຊ້ຳ; ພົບແພດຖ້າເລືອດອອກບໍ່ຢຸດ ຫຼື ອຸຈະລະດຳ",
  "(should inform doctor of side effect during the treatment)": "ແຈ້ງແພດຖ້າມີອາການຂ້າງຄຽງລະຫວ່າງການຮັກສາ",
  "drink plenty of water after take medicine, do not chew or crush": "ດື່ມນ້ຳຫຼາຍຫຼັງກິນຢາ; ຫ້າມຄ້ຽວ ຫຼື ບົດຢາ",
  "take with food; watch for unusual bleeding/bruising or black stools.": "ກິນພ້ອມອາຫານ; ລະວັງເລືອດອອກ ຫຼື ຟົກຊ້ຳຜິດປົກກະຕິ ຫຼື ອຸຈະລະດຳ",
  "swallow tablets whole; do not split, chew, or crush.": "ກືນຢາທັງເມັດ ຫ້າມແບ່ງ ຄ້ຽວ ຫຼື ບົດ",
  "stools may turn dark; seek care for tarry stools or visible blood.": "ອຸຈະລະອາດມີສີຄ້ຳ; ພົບແພດຖ້າອຸຈະລະດຳເໝືອນຢາງມະຕອຍ ຫຼື ມີເລືອດ",
  "black stool may occur, do not take with milk antacid calcium": "ອຸຈະລະອາດເປັນສີດຳ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ ຫຼື ແຄລຊຽມ",
  "black stool may occur, don't take with milk antacid calcium": "ອຸຈະລະອາດເປັນສີດຳ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ ຫຼື ແຄລຊຽມ",
  "vitamin b12": "ວິຕາມິນ ບີ 12",
  "for use in the management of increased intracranial pressure and cerebral edema": "ສຳລັບຮັກສາພາວະຄວາມດັນໃນກະໂຫຼກສູງ ແລະ ສະໝອງບວມ",
  "7.5%=3.75g/50ml= 44.6meq/50ml": "ຄວາມເຂັ້ມຂຸ້ນ 7.5% = 3.75 g/50 mL = 44.6 mEq/50 mL",
  "each ml contains phosphate 1 mmol, sodium 2 mmol": "ໃນ 1 mL ມີ phosphate 1 mmol ແລະ sodium 2 mmol",
  "for hyperlipidemia and hypertension, maybe have dizziness": "ຢາຮັກສາໄຂມັນໃນເລືອດສູງ ແລະ ຄວາມດັນສູງ; ອາດວິນຫົວ",
  "avoid excessive consumption of grapefruit juice": "ຫຼີກລ່ຽງການດື່ມນ້ຳໝາກກ້ຽງເກຣບຟຣຸດຫຼາຍເກີນໄປ",
  "diuretic": "ຢາຂັບຍ່ຽວ",
  "( keep in refrigerator) antihaemorrhoid": "ເກັບໃນຕູ້ເຢັນ; ຢາຮັກສາລິດສີດວງ",
  "apply a thin layer to the affected area; external use only.": "ທາຢາບາງໆ ບໍລິເວນທີ່ມີອາການ; ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
  "hypertension": "ຄວາມດັນເລືອດສູງ",
  "antihypertensive drug": "ຢາຫຼຸດຄວາມດັນເລືອດ",
  "antihyperlipidaemia": "ຢາຫຼຸດໄຂມັນໃນເລືອດ",
  "rhabdomyolysis": "ພາວະກ້າມຊີ້ນສະລາຍ (rhabdomyolysis)",
  "( antihyperlipidemia )": "ຢາຫຼຸດໄຂມັນໃນເລືອດ",
  "use on wounds as directed by a healthcare professional.": "ໃຊ້ກັບບາດແຜຕາມຄຳແນະນຳຂອງບຸກຄະລາກອນສາທາລະນະສຸກ",
  "for external use only": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
  "apply thinly on affected area ( for external use only )": "ທາຢາບາງໆ ບໍລິເວນທີ່ມີອາການ (ໃຊ້ພາຍນອກເທົ່ານັ້ນ)",
  "dilute exactly as directed; never apply crystals directly to skin.": "ເຈືອຈາງໃຫ້ຖືກຕ້ອງຕາມຄຳແນະນຳ; ຫ້າມທາຜລຶກຢາໂດຍກົງໃສ່ຜິວໜັງ",
  "use externally on wounds as directed by healthcare staff.": "ໃຊ້ທາພາຍນອກບໍລິເວນບາດແຜຕາມຄຳສັ່ງເຈົ້າໜ້າທີ່",
  "external use around the cast as labeled; avoid eyes and open wounds.": "ໃຊ້ພາຍນອກຮອບເຝືອກຕາມສະຫຼາກ; ຫຼີກລ່ຽງຕາ ແລະ ບາດແຜເປີດ",
  "apply only to the wart as prescribed; avoid normal skin and eyes.": "ທາສະເພາະຫູດຕາມຄຳສັ່ງ; ຫຼີກລ່ຽງຜິວປົກກະຕິ ແລະ ດວງຕາ",
  "keep in refrigerator": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "take once daily at the same time, following the pack order.": "ກິນມື້ລະ 1 ຄັ້ງ ເວລາດຽວກັນທຸກມື້ ຕາມລຳດັບໃນແຜງຢາ",
  "insertion and removal must be done by healthcare professionals.": "ການໃສ່ ແລະ ຖອນອຸປະກອນຕ້ອງເຮັດໂດຍບຸກຄະລາກອນທາງການແພດ",
  "ยายุติการตั้งครรภ์, อาจมีอาการคลื่นใส้ อาเจียน ปวดศรีษะ": "ຢາຍຸດຕິການຖືພາ; ອາດມີອາການຄື່ນໄສ້, ຮາກ ຫຼື ປວດຫົວ",
  "(mix 1 spoonful with 1 glass of water and drink a lot of water )(1spoon=2.5gm)": "ປະສົມ 1 ບ່ວງໃນນ້ຳ 1 ຈອກ ແລະ ດື່ມນ້ຳຫຼາຍ; 1 ບ່ວງ = 2.5 g",
  "(take half an hour before meal)": "ກິນຢາກ່ອນອາຫານ 30 ນາທີ",
  "for overactive bladder: urinary urgency, urinary frequency and urge incontinence.": "ສຳລັບພາວະກະເພາະປັດສະວະໄວເກີນ: ປວດຍ່ຽວກະທັນຫັນ ຍ່ຽວເລື້ອຍ ແລະ ກັ້ນຍ່ຽວບໍ່ຢູ່",
  "use exactly as prescribed; verify the intended route before use.": "ໃຊ້ຢາຕາມໃບສັ່ງຢາຢ່າງເຄັ່ງຄັດ; ກວດສອບວິທີໃຫ້ຢາກ່ອນໃຊ້",
  "(take until finished) , antibiotic": "ຢາຕ້ານເຊື້ອແບັກທີເຣຍ (ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ)",
  "(take until finished) antibiotic": "ຢາຕ້ານເຊື້ອແບັກທີເຣຍ (ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ)",
  "(take until finished)(store in the original package), antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ ແລະ ເກັບໃນບັນຈຸພັນເດີມ",
  "antibiotic, take until finished, after mixing can kept in refrigerator for 7 days": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນໄດ້ 7 ມື້",
  "antibiotic, take until finished, after mixing can kept in refrigerator for 10 days": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນໄດ້ 10 ມື້",
  "shake well; measure with a dosing device and take as prescribed.": "ສັ່ນຂວດກ່ອນໃຊ້; ຕວງຢາດ້ວຍອຸປະກອນຕວງ ແລະ ກິນຕາມໃບສັ່ງ",
  "(take until finished-drink a lot of water) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບຕາມສັ່ງ ແລະ ດື່ມນ້ຳຫຼາຍ",
  "(take with lot of water ,until finished) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນກັບນ້ຳຫຼາຍ ແລະ ກິນໃຫ້ຄົບຕາມສັ່ງ",
  "(take until finished) antibiotickept in refrigerator after mixing 7 days at temp 4-8 c": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນ 4–8°C ໄດ້ 7 ມື້",
  "(take till finished do not take with milk antacid calcium iron compound) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ ແລະ ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "(reddish coloured urine may occur)(take untill finished)(take 1 hour before meals or 2 hours after meals)": "ປັດສະວະອາດເປັນສີແດງ; ກິນຢາໃຫ້ຄົບ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "take on an empty stomach, at least 2 h before or after food.": "ກິນເວລາທ້ອງຫວ່າງ ຫ່າງຈາກອາຫານຢ່າງໜ້ອຍ 2 ຊົ່ວໂມງ",
  "take with food as prescribed.": "ກິນຢາພ້ອມອາຫານຕາມແພດສັ່ງ",
  "take at the same time daily, with or without food.": "ກິນຢາເວລາດຽວກັນທຸກມື້ ຈະກິນພ້ອມ ຫຼື ບໍ່ພ້ອມອາຫານກໍໄດ້",
  "take on an empty stomach, preferably at bedtime; swallow whole.": "ກິນເວລາທ້ອງຫວ່າງ ຄວນກິນກ່ອນນອນ; ກືນຢາທັງເມັດ",
  "take with a meal; swallow the tablet whole.": "ກິນພ້ອມອາຫານ; ກືນຢາທັງເມັດ",
  "swallow capsules whole; do not open, crush, or chew.": "ກືນແຄບຊູນທັງເມັດ; ຫ້າມແກະ, ບົດ ຫຼື ຄ້ຽວ",
  "swallow tablets whole; follow the prescribed dose pack.": "ກືນຢາທັງເມັດ; ກິນຕາມຊຸດຢາທີ່ສັ່ງ",
  "antivirus": "ຢາຕ້ານໄວຣັສ",
  "tdap, kept in a refrigerator (not freeze)": "ວັກຊີນ Tdap; ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ",
  "dtp+polio kept in a refrigerator (not freeze)": "ວັກຊີນ DTP+Polio; ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ",
  "dtap + ipv + hib": "ວັກຊີນ DTaP + IPV + Hib",
  "dtap + ipv": "ວັກຊີນ DTaP + IPV",
  "keep in a refrigerator": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "for cancer, the tablets must be taken with a glass of water": "ຢາຮັກສາມະເຮັງ; ກິນເມັດຢາກັບນ້ຳ 1 ຈອກ",
  "topical treatment of mild to moderate atopic dermatitis": "ຢາທາຮັກສາຜື່ນຜິວໜັງອັກເສບຈາກພູມແພ້ລະດັບເບົາຫາປານກາງ",
  "contraindicated in patients with known hypersensitivity to crisaborole": "ຫ້າມໃຊ້ໃນຜູ້ທີ່ເຄີຍແພ້ຢາ crisaborole",
  "refrigerator": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "take with food; swallow capsule whole; do not crush or chew.": "ກິນພ້ອມອາຫານ; ກືນແຄບຊູນທັງເມັດ ຫ້າມບົດ ຫຼື ຄ້ຽວ",
  "should take at the same time each day.": "ຄວນກິນເວລາດຽວກັນທຸກມື້",
  "take with food; swallow capsules whole.": "ກິນພ້ອມອາຫານ; ກືນແຄບຊູນທັງເມັດ",
  "take fasting: no food 2 h before/1 h after; swallow whole.": "ກິນຂະນະທ້ອງຫວ່າງ; ບໍ່ກິນອາຫານ 2 ຊົ່ວໂມງກ່ອນ ແລະ 1 ຊົ່ວໂມງຫຼັງກິນຢາ; ກືນທັງເມັດ",
  "for prostate cancer, may cause edema after take medication": "ຢາຮັກສາມະເຮັງຕ່ອມລູກໝາກ; ອາດມີອາການບວມຫຼັງກິນ",
  "for pain (anti-inflammatory-take after meal immediately)": "ຢາແກ້ປວດ ແລະ ຕ້ານອັກເສບ; ກິນທັນທີຫຼັງອາຫານ",
  "take after meal immediately) for pain-fever-inflammation": "ກິນທັນທີຫຼັງອາຫານ; ຢາແກ້ປວດ ຫຼຸດໄຂ້ ແລະ ຕ້ານອັກເສບ",
  "for moderate to severe pain": "ສຳລັບອາການປວດປານກາງເຖິງຮຸນແຮງ",
  "(for external use only)": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
  "(it may cause drowsiness) muscle relaxant, not take more than 6 tablets per day": "ຢາຄາຍກ້າມເນື້ອ; ອາດເຮັດໃຫ້ງ່ວງນອນ; ກິນບໍ່ເກີນ 6 ເມັດຕໍ່ມື້",
  "(it may cause drowsiness) muscle relaxant": "ຢາຄາຍກ້າມເນື້ອ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "( drink a lot of water) for treat gout": "ຢາຮັກສາເກົາທ໌; ດື່ມນ້ຳຫຼາຍ",
  "( drink a lot of water)": "ດື່ມນ້ຳຫຼາຍ",
  "take at least 30 min.before meal. do not lie down for at least 30 mins. after taking": "ກິນຢາກ່ອນອາຫານຢ່າງໜ້ອຍ 30 ນາທີ; ຫ້າມນອນລົງຢ່າງໜ້ອຍ 30 ນາທີຫຼັງກິນ",
  "for numbing dentistry that takes a long time": "ຢາຊາສຳລັບຫັດຖະການທັນຕະກຳທີ່ໃຊ້ເວລາດົນ",
  "kept in a refrigerator ,expired after opening for 3 days": "ເກັບໃນຕູ້ເຢັນ; ຫຼັງເປີດໃຊ້ມີອາຍຸ 3 ມື້",
  "kept in a refrigerator ,expired after opening for 7 days": "ເກັບໃນຕູ້ເຢັນ; ຫຼັງເປີດໃຊ້ມີອາຍຸ 7 ມື້",
  "(it may cause drowsiness and constipation), not take more than 10 tablets per day": "ອາດເຮັດໃຫ້ງ່ວງນອນ ແລະ ທ້ອງຜູກ; ຫ້າມກິນເກີນ 10 ເມັດຕໍ່ມື້",
  "for pain // not take more than 8 tablets per day": "ຢາແກ້ປວດ; ຫ້າມກິນເກີນ 8 ເມັດຕໍ່ມື້",
  "for pain-inflammation": "ຢາແກ້ປວດ ແລະ ຫຼຸດອັກເສບ",
  "do not use more than 5 days.": "ຫ້າມໃຊ້ຕິດຕໍ່ກັນເກີນ 5 ມື້",
  "ให้แกะจากขอบ แล้วเคาะเม็ดยาออกมา ห้ามดันแผงขึ้นมา": "ແກະແຜງຢາຈາກຂອບ ແລ້ວເຄາະເມັດຢາອອກ; ຫ້າມດັນເມັດຢາຜ່ານແຜງ",
  "take at consistent times; may take with or without food.": "ກິນຢາໃນເວລາສະໝ່ຳສະເໝີ; ກິນພ້ອມ ຫຼື ບໍ່ພ້ອມອາຫານກໍໄດ້",
  "swallow whole, do not chew or crush.": "ກືນຢາທັງເມັດ ຫ້າມຄ້ຽວ ຫຼື ບົດ",
  "ช่วยควบคุมการนอนหลับ (ไม่ควรขับรถหรือทำงานกับเครื่องจักรหลังรับประทาน)": "ຢາຊ່ວຍການນອນຫຼັບ; ຫຼັງກິນບໍ່ຄວນຂັບລົດ ຫຼື ເຮັດວຽກກັບເຄື່ອງຈັກ",
  "let dissolve on the tongue, then swallow; take as prescribed.": "ປ່ອຍໃຫ້ຢາລະລາຍເທິງລີ້ນແລ້ວກືນ; ໃຊ້ຕາມໃບສັ່ງ",
  "blow nose first; spray as prescribed and keep nozzle from touching the nose.": "ສັ່ງຂີ້ມູກກ່ອນ; ພົ່ນຢາຕາມສັ່ງ ແລະ ຫ້າມໃຫ້ປາຍຫົວພົ່ນແຕະພາຍໃນດັງ",
  "let dissolve slowly in the mouth; do not chew or swallow whole.": "ອົມໃຫ້ລະລາຍຊ້າໆໃນປາກ; ຫ້າມຄ້ຽວ ຫຼື ກືນທັງເມັດ",
  "(do not take more than 5 lozenges/day, do not take for more than 3 days)": "ອົມຢາບໍ່ເກີນ 5 ເມັດຕໍ່ມື້ ແລະ ໃຊ້ບໍ່ເກີນ 3 ມື້",
  "do not exceed 15 puffs per day": "ຫ້າມພົ່ນເກີນ 15 ຄັ້ງຕໍ່ມື້",
  "inhale using the correct device technique and prescribed number of puffs.": "ສູດດົມຢາດ້ວຍເຕັກນິກໃຊ້ອຸປະກອນທີ່ຖືກຕ້ອງ ຕາມຈຳນວນຄັ້ງທີ່ສັ່ງ",
  "inhale as instructed; rinse mouth with water and spit after each use.": "ສູດດົມຢາຕາມຄຳແນະນຳ; ບ້ວນປາກດ້ວຍນ້ຳ ແລ້ວຖົ່ມອອກຫຼັງໃຊ້ທຸກຄັ້ງ",
  "bronchodilator may cause palpitation, insomnia": "ຢາຂະຫຍາຍຫຼອດລົມ; ອາດເຮັດໃຫ້ໃຈສັ່ນ ຫຼື ນອນບໍ່ຫຼັບ",
  "shake if labeled; measure with a dosing device and use as directed.": "ສັ່ນຢາຖ້າສະຫຼາກລະບຸ; ຕວງດ້ວຍອຸປະກອນຕວງຢາ ແລະ ໃຊ້ຕາມຄຳແນະນຳ",
  "kept in a refrigerator do not freeze": "ເກັບໄວ້ໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ",
  "gargle with water after inhale, kept in a refrigerator (do not freeze), kept at room temperature for 2 months after opened.": "ບ້ວນປາກດ້ວຍນ້ຳຫຼັງສູດດົມ; ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ; ຫຼັງເປີດໃຊ້ເກັບອຸນຫະພູມຫ້ອງໄດ້ 2 ເດືອນ",
  "(shake well before use) for cough": "ສັ່ນຂວດໃຫ້ດີກ່ອນໃຊ້ (ຢາແກ້ໄອ)",
  "mucolytic": "ຢາລະລາຍຂີ້ກະເທີ່",
  "for cough": "ຢາແກ້ໄອ",
  "( it may cause drowsiness ) antihistamine-allergy-runny nose": "ຢາແກ້ແພ້ ແລະ ນ້ຳມູກໄຫຼ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "for allergy-running nose-itching, (take 1 hour before meals or 2 hours after meals)": "ຢາແກ້ແພ້, ນ້ຳມູກໄຫຼ ແລະ ຄັນ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "(shake well before use)(do not use after opening 1 month)": "ສັ່ນຂວດກ່ອນໃຊ້; ຫ້າມໃຊ້ຫຼັງເປີດແລ້ວເກີນ 1 ເດືອນ",
  "apply inside lower eyelid as prescribed; keep tube tip from touching the eye.": "ປ້າຍຢາໃນຂອບຕາລຸ່ມຕາມໃບສັ່ງ; ຫ້າມໃຫ້ປາຍຫຼອດຢາແຕະດວງຕາ",
  "kept in a refrigerator (for external use only),do not use after opening 4 weeks)": "ເກັບໃນຕູ້ເຢັນ; ໃຊ້ພາຍນອກ; ຫ້າມໃຊ້ຫຼັງເປີດເກີນ 4 ອາທິດ",
  "store in a refrigerator (2 °c - 8 °c). do not freeze": "ເກັບໃນຕູ້ເຢັນທີ່ 2–8°C; ຫ້າມແຊ່ແຂງ",
  "do not use after opening 1 month": "ຫ້າມໃຊ້ຫຼັງເປີດເກີນ 1 ເດືອນ",
  "apply to the eye as prescribed; keep tube tip from touching the eye.": "ປ້າຍຢາໃສ່ດວງຕາຕາມໃບສັ່ງ; ຫ້າມໃຫ້ປາຍຫຼອດຢາແຕະດວງຕາ",
  "use as prescribed; warm bottle in hand and keep dropper tip from touching ear.": "ໃຊ້ຕາມໃບສັ່ງ; ອຸ່ນຂວດຢາດ້ວຍຝາມື ແລະ ຢ່າໃຫ້ປາຍຫຼອດຢອດແຕະຫູ",
  "use in the ear as directed; let it sit briefly, then wipe excess.": "ຫຍອດຢາໃນຫູຕາມຄຳແນະນຳ; ປະໄວ້ຄາວໜຶ່ງ ແລ້ວເຊັດສ່ວນທີ່ເກີນ",
  "take at least 30 mins. before meal,mix a glass of water or orange juice, do not chew or swallow the tab": "ກິນກ່ອນອາຫານຢ່າງໜ້ອຍ 30 ນາທີ; ລະລາຍໃນນ້ຳ ຫຼື ນ້ຳໝາກກ້ຽງ 1 ຈອກ; ຫ້າມຄ້ຽວ ຫຼື ກືນເມັດຢາທັງເມັດ",
  "chew completely with or immediately after meals.": "ຄ້ຽວຢາໃຫ້ລະອຽດພ້ອມອາຫານ ຫຼື ທັນທີຫຼັງອາຫານ",
  "disslove 1 pack in a glass of water before use": "ລະລາຍຢາ 1 ຊອງໃນນ້ຳ 1 ຈອກກ່ອນໃຊ້",
  "1 dose = 0.1 ml": "1 ຄັ້ງ = 0.1 mL",
  "kept in a refrigerator, use within 24 hours after first opening": "ເກັບໃນຕູ້ເຢັນ; ໃຊ້ພາຍໃນ 24 ຊົ່ວໂມງຫຼັງເປີດຄັ້ງທຳອິດ",
  "for allergy testing by healthcare professionals only.": "ໃຊ້ສຳລັບການທົດສອບອາການແພ້ໂດຍບຸກຄະລາກອນທາງການແພດເທົ່ານັ້ນ",
  "do not swallow for 1 minute. do not eat or drink for at least 5 minutes.": "ຢ່າກືນໃນ 1 ນາທີທຳອິດ; ງົດອາຫານ ແລະ ນ້ຳຢ່າງໜ້ອຍ 5 ນາທີ",
  "1 scoop to each 30 cc. of water": "ຜົງ 1 ບ່ວງຕວງຕໍ່ນ້ຳ 30 mL",
  "as directed": "ໃຊ້ຕາມຄຳແນະນຳ",
  "ensure powder": "ນົມຜົງ Ensure",
  "(shake well before use)": "ສັ່ນຂວດໃຫ້ດີກ່ອນໃຊ້",
  "6 scoops to each 195 cc. of water": "ຜົງ 6 ບ່ວງຕວງຕໍ່ນ້ຳ 195 mL",
  "6 scoops to 210 cc. of water": "ຜົງ 6 ບ່ວງຕວງຕໍ່ນ້ຳ 210 mL",
  "take with meals; swallow whole as prescribed.": "ກິນພ້ອມອາຫານ; ກືນຢາທັງເມັດຕາມໃບສັ່ງ",
  "dissolve 1 sachet with 400 ml of water. after dissolved, use within 24 hours": "ລະລາຍ 1 ຊອງໃນນ້ຳ 400 mL; ຫຼັງລະລາຍໃຊ້ພາຍໃນ 24 ຊົ່ວໂມງ",
  "dietary supplements, store below 25°c, protect from light.": "ອາຫານເສີມ; ເກັບຕ່ຳກວ່າ 25°C ແລະ ປ້ອງກັນແສງ",
  "dietary supplement product": "ຜະລິດຕະພັນເສີມອາຫານ",
  "1 ซอง ละลายน้ำ 150 มิลลิลิตร": "ລະລາຍ 1 ຊອງໃນນ້ຳ 150 mL",
  "take as labeled or as advised by a dietitian.": "ກິນຕາມສະຫຼາກ ຫຼື ຄຳແນະນຳຂອງນັກກຳນົດອາຫານ",
  "use in the mouth as prescribed; wash hands before and after use.": "ໃຊ້ຢາໃນປາກຕາມໃບສັ່ງ; ລ້າງມືກ່ອນ ແລະ ຫຼັງໃຊ້",
  "(may cause drowsiness) (shake well before use), for running nose": "ສັ່ນຂວດກ່ອນໃຊ້; ແກ້ນ້ຳມູກໄຫຼ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "tablet-cutting device; split tablets only when advised.": "ອຸປະກອນຕັດເມັດຢາ; ແບ່ງເມັດຢາເມື່ອມີຄຳແນະນຳເທົ່ານັ້ນ",
  "antibiotic (take until finished)": "ຢາຕ້ານເຊື້ອແບັກທີເຣຍ (ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ)",
  "take with a full glass of water; stay upright 30 min; complete as prescribed.": "ກິນຢາກັບນ້ຳເຕັມ 1 ຈອກ; ຢູ່ທ່າຕັ້ງຕົວຢ່າງໜ້ອຍ 30 ນາທີ; ກິນໃຫ້ຄົບຕາມສັ່ງ",
  "(take until finished) antibiotic kept in refrigerator after mixing 14 days": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນໄດ້ 14 ມື້",
  "do not chew or crush (take until finished) antibiotic": "ຢາຕ້ານເຊື້ອ; ຫ້າມຄ້ຽວ ຫຼື ບົດ; ກິນໃຫ້ຄົບຕາມສັ່ງ",
  "(take until finished) antibiotic,after mixing: store in room temp.within 14 days": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບອຸນຫະພູມຫ້ອງໄດ້ 14 ມື້",
  "do not use after opening 1 month (for external use only)": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມໃຊ້ຫຼັງເປີດເກີນ 1 ເດືອນ",
  "(take till finished do not take with milk antacid calcium iron compound), antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "(take till finished do not take with milk antacid calcium iron compound) , antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "(take till finished do not take with milk-antacid-calcium-iron compound), antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "(take until finished), antibiotic": "ຢາຕ້ານເຊື້ອແບັກທີເຣຍ (ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ)",
  "(take until finished) antibiotickept in refrigerator after mixing 14 days at temp 4-8 c": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນ 4–8°C ໄດ້ 14 ມື້",
  "(take 1 hour before meal ,take until finished) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ແລະ ກິນໃຫ້ຄົບ",
  "(take 1 hour before meal take until finished) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ແລະ ກິນໃຫ້ຄົບ",
  "antibiotic (take 1 hour before meal and take until finished), kept in room temperature after mixing 10 days": "ຢາຕ້ານເຊື້ອ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ແລະ ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບອຸນຫະພູມຫ້ອງ 10 ມື້",
  "(take till finished don't take with milk antacid calcium iron compound) antibiotic": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫ້າມກິນພ້ອມນົມ, ຢາລົດກົດ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "take until finished antibiotic": "ຢາຕ້ານເຊື້ອແບັກທີເຣຍ ກິນໃຫ້ຄົບຕາມທີ່ສັ່ງ",
  "antibiotic, take until finished (put powder into mouth, or mix with water 5-10 ml and use immediately do not store the mix)": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ເທຜົງຢາໃສ່ປາກ ຫຼື ປະສົມນ້ຳ 5–10 mL ແລ້ວໃຊ້ທັນທີ; ຫ້າມເກັບຢາທີ່ປະສົມແລ້ວ",
  "(take until finished) antibiotic , kept in refrigerator after mixing 14 days": "ຢາຕ້ານເຊື້ອ; ກິນໃຫ້ຄົບ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນໄດ້ 14 ມື້",
  "antiamoebic (take until finished, do not take with alcohol)": "ຢາຮັກສາກາຝາກອາມີບາ; ກິນໃຫ້ຄົບ ແລະ ຫ້າມດື່ມເຫຼົ້າ",
  "(take until finished, do not drink alcoholic beverage during treatment period)antiamoebic": "ຢາຮັກສາກາຝາກອາມີບາ; ກິນໃຫ້ຄົບ ແລະ ຫ້າມດື່ມເຫຼົ້າລະຫວ່າງຮັກສາ",
  "complete as prescribed; avoid alcohol during treatment and for at least 3 days after.": "ກິນຢາໃຫ້ຄົບຕາມສັ່ງ; ຫຼີກລ່ຽງເຫຼົ້າລະຫວ່າງຮັກສາ ແລະ ຢ່າງໜ້ອຍ 3 ມື້ຫຼັງຢຸດຢາ",
  "(take after meal immediately, take until finished)antihelmintic": "ຢາຂ້າພະຍາດ; ກິນທັນທີຫຼັງອາຫານ ແລະ ກິນໃຫ້ຄົບ",
  "(take after meal immediately, do not chew) antihelmintic": "ຢາຂ້າພະຍາດ; ກິນທັນທີຫຼັງອາຫານ; ຫ້າມຄ້ຽວ",
  "take on an empty stomach with water as prescribed.": "ກິນຂະນະທ້ອງຫວ່າງກັບນ້ຳຕາມໃບສັ່ງ",
  "apply and leave for 24 hours, then rinse off.": "ທາຢາປະໄວ້ 24 ຊົ່ວໂມງ ແລ້ວລ້າງອອກ",
  "apply thinly to the affected area; external use only.": "ທາຢາບາງໆ ບໍລິເວນທີ່ມີອາການ; ໃຊ້ພາຍນອກເທົ່ານັ້ນ",
  "take just after a full meal; swallow capsules whole.": "ກິນທັນທີຫຼັງອາຫານມື້ໃຫຍ່; ກືນແຄບຊູນທັງເມັດ",
  "keep gel in the mouth as long as possible before swallowing.": "ອົມເຈວຢາໄວ້ໃນປາກໃຫ້ດົນທີ່ສຸດກ່ອນກືນ",
  "(shake well before use) anti-fungal": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາຕ້ານເຊື້ອຣາ",
  "take on an empty stomach, at least 1 h before or after food.": "ກິນຂະນະທ້ອງຫວ່າງ ຫ່າງຈາກອາຫານຢ່າງໜ້ອຍ 1 ຊົ່ວໂມງ",
  "(take until finished , take 1 hour before or after meals) antifungal": "ຢາຕ້ານເຊື້ອຣາ; ກິນໃຫ້ຄົບ; ກິນກ່ອນ ຫຼື ຫຼັງອາຫານ 1 ຊົ່ວໂມງ",
  "avoid contact of the lacquer with eyes, ears and mucous membranes (external use only)": "ຢາທາເລັບໃຊ້ພາຍນອກ; ຫຼີກລ່ຽງດວງຕາ, ຫູ ແລະ ເຍື່ອເມືອກ",
  "take with food or milk to reduce stomach upset.": "ກິນພ້ອມອາຫານ ຫຼື ນົມ ເພື່ອຫຼຸດອາການລະຄາຍກະເພາະ",
  "( monitor visual function before and during therapy )": "ກວດສອບການມອງເຫັນກ່ອນ ແລະ ລະຫວ່າງການຮັກສາ",
  "(take until finished)": "ກິນຢາໃຫ້ຄົບຕາມທີ່ສັ່ງ",
  "do not crush, cut, chew, or divide.": "ຫ້າມບົດ ຕັດ ຄ້ຽວ ຫຼື ແບ່ງຢາ",
  "antiviral": "ຢາຕ້ານໄວຣັສ",
  "(take until finished) antiviral": "ຢາຕ້ານໄວຣັສ; ກິນໃຫ້ຄົບຕາມສັ່ງ",
  "take until finish antiviral drug": "ຢາຕ້ານໄວຣັສ; ກິນໃຫ້ຄົບຕາມສັ່ງ",
  "(antiviral) after mixing: store in refrigerator 17 days at temp. 2-8 c, or 10 days in room temp.": "ຢາຕ້ານໄວຣັສ; ຫຼັງປະສົມເກັບໃນຕູ້ເຢັນ 2–8°C ໄດ້ 17 ມື້ ຫຼື ທີ່ອຸນຫະພູມຫ້ອງ 10 ມື້",
  "take untill finish": "ກິນຢາໃຫ້ຄົບຕາມທີ່ສັ່ງ",
  "measure with a dosing device; take with food as prescribed.": "ຕວງຢາດ້ວຍອຸປະກອນຕວງ; ກິນພ້ອມອາຫານຕາມສັ່ງ",
  "for professional compounding/clinical use only; never use undiluted.": "ສຳລັບການປຸງຢາ ຫຼື ການໃຊ້ທາງຄລິນິກໂດຍຜູ້ຊຳນານເທົ່ານັ້ນ; ຫ້າມໃຊ້ຢາເຂັ້ມຂຸ້ນໂດຍບໍ່ເຈືອຈາງ",
  "do not use longer than 60 days after first opening": "ຫ້າມໃຊ້ເກີນ 60 ມື້ຫຼັງເປີດຄັ້ງທຳອິດ",
  "gargle or rinse as directed; do not swallow.": "ໃຊ້ກັ້ວຄໍ ຫຼື ບ້ວນປາກຕາມຄຳແນະນຳ; ຫ້າມກືນ",
  "spray into the throat as directed; do not exceed the recommended dose.": "ພົ່ນຢາໃສ່ຄໍຕາມຄຳແນະນຳ; ຫ້າມໃຊ້ເກີນຂະໜາດທີ່ແນະນຳ",
  "(for external use only) (do not use after opening 30 days)": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມໃຊ້ເກີນ 30 ມື້ຫຼັງເປີດ",
  "external use only; do not swallow or get in eyes.": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມກືນ ຫຼື ໃຫ້ເຂົ້າຕາ",
  "for clinical/allergy-testing use by healthcare professionals.": "ສຳລັບການໃຊ້ທາງຄລິນິກ ຫຼື ການທົດສອບແພ້ໂດຍບຸກຄະລາກອນທາງການແພດ",
  "(for external use only) (do not use after opening 28 days)": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມໃຊ້ເກີນ 28 ມື້ຫຼັງເປີດ",
  "use at the prescribed site/dose; keep dropper tip from touching surfaces.": "ໃຊ້ໃນບໍລິເວນ ແລະ ຂະໜາດຕາມໃບສັ່ງ; ຫ້າມໃຫ້ປາຍຫຼອດຢອດແຕະພື້ນຜິວ",
  "use rectally as prescribed; wash hands before and after use.": "ໃຊ້ທາງຮູທະວານຕາມສັ່ງ; ລ້າງມືກ່ອນ ແລະ ຫຼັງໃຊ້",
  "use for eye rinsing as directed; keep container tip from touching the eye.": "ໃຊ້ລ້າງຕາຕາມຄຳແນະນຳ; ຫ້າມໃຫ້ປາຍພາຊະນະແຕະດວງຕາ",
  "spray into nose as directed; keep nozzle from touching the nose.": "ພົ່ນໃນດັງຕາມຄຳແນະນຳ; ຫ້າມໃຫ້ປາຍຫົວພົ່ນແຕະພາຍໃນດັງ",
  "use only as directed; verify the intended route before use.": "ໃຊ້ຕາມຄຳແນະນຳເທົ່ານັ້ນ; ກວດສອບວິທີໃຫ້ຢາກ່ອນໃຊ້",
  "cancer medications (may cause nausea, vomiting, diarrhea, hair loss)": "ຢາຮັກສາມະເຮັງ; ອາດມີຄື່ນໄສ້, ຮາກ, ຖອກທ້ອງ ແລະ ຜົມຫຼົ່ນ",
  "chemotherapy (cytotoxic)": "ຢາເຄມີບຳບັດ (ເປັນພິດຕໍ່ເຊວ)",
  "cytotoxic drug": "ຢາທີ່ເປັນພິດຕໍ່ເຊວ",
  "take within 30 min after food; report severe diarrhea or painful red hands/feet.": "ກິນພາຍໃນ 30 ນາທີຫຼັງອາຫານ; ແຈ້ງແພດຖ້າຖອກທ້ອງຮຸນແຮງ ຫຼື ຝາມືຝາຕີນແດງເຈັບ",
  "cytotoxic": "ຢາທີ່ເປັນພິດຕໍ່ເຊວ",
  "high alert medication": "ຢາຄວາມສ່ຽງສູງ",
  "take with food; swallow tablets whole.": "ກິນພ້ອມອາຫານ; ກືນຢາທັງເມັດ",
  "medications for prostate cancer, take medication strictly as prescribed by doctor": "ຢາຮັກສາມະເຮັງຕ່ອມລູກໝາກ; ກິນຢາຕາມໃບສັ່ງແພດຢ່າງເຄັ່ງຄັດ",
  "anti-androgenic drugs, may cause nausea after taking": "ຢາຕ້ານຮໍໂມນເພດຊາຍ; ອາດຄື່ນໄສ້ຫຼັງກິນ",
  "place under the tongue to dissolve; do not chew or swallow whole.": "ອົມໄວ້ໃຕ້ລີ້ນໃຫ້ລະລາຍ; ຫ້າມຄ້ຽວ ຫຼື ກືນທັງເມັດ",
  "(do not drink alcoholic beverage during treatment period,if take twice daily take the second tablet 7 hours after the first tablet)": "ຫ້າມດື່ມເຫຼົ້າລະຫວ່າງຮັກສາ; ຖ້າກິນມື້ລະ 2 ຄັ້ງ ໃຫ້ກິນເມັດທີສອງຫຼັງເມັດທຳອິດ 7 ຊົ່ວໂມງ",
  "(take 1 hour before meals or 2 hours after meals), (do not take with food contained high lipid)": "ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ; ຫຼີກລ່ຽງອາຫານໄຂມັນສູງ",
  "do not chew or crush": "ຫ້າມຄ້ຽວ ຫຼື ບົດຢາ",
  "for hypertension, may cause dizziness": "ຢາຮັກສາຄວາມດັນສູງ; ອາດເຮັດໃຫ້ວິນຫົວ",
  "hypertention": "ຄວາມດັນເລືອດສູງ",
  "ฺbradycardia and brochospasm": "ຫົວໃຈເຕັ້ນຊ້າ ແລະ ຫຼອດລົມຫົດເກັງ",
  "antihypertensive drugs": "ຢາຫຼຸດຄວາມດັນເລືອດ",
  "( do not store above 30 degree celcius ) , protect from moisture": "ເກັບຢາທີ່ອຸນຫະພູມບໍ່ເກີນ 30°C; ປ້ອງກັນຄວາມຊຸ່ມ",
  "(do not take with food contained high lipid)(do not drink alcoholic beverage during treatment period)": "ຫຼີກລ່ຽງອາຫານໄຂມັນສູງ ແລະ ຫ້າມດື່ມເຫຼົ້າລະຫວ່າງຮັກສາ",
  "(do not crush, cut, or chew)": "ຫ້າມບົດ, ຕັດ ຫຼື ຄ້ຽວເມັດຢາ",
  "1 pack mix 1 glass of water,take after other drugs 2 hr.": "ປະສົມ 1 ຊອງໃນນ້ຳ 1 ຈອກ; ກິນຫຼັງຢາອື່ນ 2 ຊົ່ວໂມງ",
  "take at bedtime after a low-fat snack; swallow whole.": "ກິນກ່ອນນອນຫຼັງອາຫານວ່າງໄຂມັນຕ່ຳ; ກືນຢາທັງເມັດ",
  "kept in a refrigerator do not freeze or shake. s.c or i.v": "ເກັບໃນຕູ້ເຢັນ; ຫ້າມແຊ່ແຂງ ຫຼື ສັ່ນ; ໃຫ້ຢາທາງ SC ຫຼື IV",
  "kept in a refrigerator do not freeze or shake.": "ເກັບໃນຕູ້ເຢັນ; ຫ້າມແຊ່ແຂງ ຫຼື ສັ່ນ",
  "mix nss50-100cc drip>10 mins": "ປະສົມໃນ NSS 50–100 mL; ໃຫ້ຢາຫຍອດ IV ເກີນ 10 ນາທີ",
  "take 30 min before or 2 h after meals.": "ກິນກ່ອນອາຫານ 30 ນາທີ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "kept in a refrigerator 2-8c (not freeze)": "ເກັບໃນຕູ້ເຢັນ 2–8°C; ຫ້າມແຊ່ແຂງ",
  "kept in refrigeration": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "for healthcare professional use only.": "ສຳລັບບຸກຄະລາກອນທາງການແພດໃຊ້ເທົ່ານັ້ນ",
  "take with meals; swallow whole.": "ກິນຢາພ້ອມອາຫານ ແລະ ກືນທັງເມັດ",
  "neuropathic pain, maybe have dizziness": "ຢາຮັກສາອາການປວດເສັ້ນປະສາດ; ອາດເຮັດໃຫ້ວິນຫົວ",
  "(may cause drowsiness, should inform doctor of side effect during the treatment)": "ອາດເຮັດໃຫ້ງ່ວງນອນ; ແຈ້ງແພດຖ້າມີອາການຂ້າງຄຽງລະຫວ່າງຮັກສາ",
  "maybe it causes angioedema": "ອາດມີອາການບວມໃບໜ້າ, ປາກ ຫຼື ລີ້ນຈາກອາການແພ້ຮຸນແຮງ (angioedema)",
  "maybe it causes dizziness or drowsiness": "ອາດເຮັດໃຫ້ວິນຫົວ ຫຼື ງ່ວງນອນ",
  "may cause drowsiness": "ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "antidepressants": "ຢາຕ້ານອາການຊຶມເສົ້າ",
  "helps restore chemical balance in the brain. avoid drinking alcohol while taking this medication.": "ຢາຊ່ວຍປັບສົມດຸນສານເຄມີໃນສະໝອງ; ຫຼີກລ່ຽງເຫຼົ້າຂະນະໃຊ້ຢາ",
  "take with food containing at least 350 calories.": "ກິນພ້ອມອາຫານທີ່ໃຫ້ພະລັງງານຢ່າງໜ້ອຍ 350 kcal",
  "for compounding/clinical use by healthcare professionals.": "ສຳລັບການປຸງຢາ ຫຼື ການໃຊ້ທາງຄລິນິກໂດຍບຸກຄະລາກອນທາງການແພດ",
  "( for insomnia ) (do not take with food contained high lipid)": "ຢາຮັກສາອາການນອນບໍ່ຫຼັບ; ຫຼີກລ່ຽງອາຫານໄຂມັນສູງ",
  "for allergy and runny nose": "ຢາແກ້ແພ້ ແລະ ນ້ຳມູກໄຫຼ",
  "- (do not take with food contained high lipid)": "ຫຼີກລ່ຽງອາຫານໄຂມັນສູງ",
  "for pain or fever": "ຢາແກ້ປວດ ຫຼື ຫຼຸດໄຂ້",
  "(shake well before use) for pain or fever": "ສັ່ນຂວດໃຫ້ດີກ່ອນໃຊ້ (ຢາແກ້ປວດ ຫຼື ຫຼຸດໄຂ້)",
  "for pain or fever // not take more than 6 tablets per day": "ຢາແກ້ປວດ ຫຼື ຫຼຸດໄຂ້; ກິນບໍ່ເກີນ 6 ເມັດຕໍ່ມື້",
  "for pain or fever, not take more than 9 tablets per day": "ຢາແກ້ປວດ ຫຼື ຫຼຸດໄຂ້; ກິນບໍ່ເກີນ 9 ເມັດຕໍ່ມື້",
  "(take after meal immediately)": "ກິນຢາທັນທີຫຼັງອາຫານ",
  "(take immediately affter meal )": "ກິນທັນທີຫຼັງອາຫານ",
  "(take after meal immediately) for pain-fever-inflammation": "ກິນທັນທີຫຼັງອາຫານ; ຢາແກ້ປວດ, ຫຼຸດໄຂ້ ແລະ ຕ້ານອັກເສບ",
  "(ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ": "ກິນທັນທີຫຼັງອາຫານ; ຢາແກ້ປວດ, ຫຼຸດໄຂ້ ແລະ ຕ້ານການອັກເສບຂໍ້ ແລະ ກ້າມເນື້ອ",
  "(for external use only) for pain (anti-inflammatory)": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຢາແກ້ປວດ ແລະ ຕ້ານອັກເສບ",
  "take with food; stop and seek care for black stools, vomiting blood, or severe pain.": "ກິນພ້ອມອາຫານ; ຢຸດຢາ ແລະ ພົບແພດຖ້າອຸຈະລະດຳ, ຮາກເປັນເລືອດ ຫຼື ປວດທ້ອງຮຸນແຮງ",
  "rinse/gargle as prescribed, then spit out; do not swallow.": "ບ້ວນປາກ ຫຼື ກັ້ວຄໍຕາມໃບສັ່ງ ແລ້ວຖົ່ມອອກ; ຫ້າມກືນ",
  "relieves oral inflammation, avoid contact with the eye": "ບັນເທົາອາການອັກເສບໃນປາກ; ຫຼີກລ່ຽງການສຳຜັດດວງຕາ",
  "relieves pain and inflammation in the mouth and throat": "ບັນເທົາອາການປວດ ແລະ ອັກເສບໃນປາກ ແລະ ຄໍ",
  "protect from light and keep in room temp below 30 c": "ປ້ອງກັນແສງ ແລະ ເກັບທີ່ອຸນຫະພູມຫ້ອງຕ່ຳກວ່າ 30°C",
  "after opening the cap ,should use within 12 hours": "ຫຼັງເປີດຝາໃຫ້ໃຊ້ພາຍໃນ 12 ຊົ່ວໂມງ",
  "dissolve the sachet in water and take as prescribed.": "ລະລາຍຜົງຢາໃນນ້ຳ ແລ້ວກິນຕາມໃບສັ່ງ",
  "relieves pain and inflammation (avoid alcoholic beverages while taking this medicine).": "ຢາບັນເທົາອາການປວດ ແລະ ອັກເສບ; ຫຼີກລ່ຽງເຫຼົ້າຂະນະໃຊ້",
  "(shake well before use)do not drink alcoholic beverage during treatment period": "ສັ່ນຂວດກ່ອນໃຊ້; ຫ້າມດື່ມເຫຼົ້າລະຫວ່າງຮັກສາ",
  "(for external use only) patch transdermal at dry and hairless ,area : chest, upper arm. do not cut.": "ແຜ່ນຢາຕິດຜິວໜັງ ໃຊ້ພາຍນອກ; ຕິດເທິງຜິວທີ່ແຫ້ງ ແລະ ບໍ່ມີຂົນ ບໍລິເວນໜ້າເອິກ ຫຼື ຕົ້ນແຂນ; ຫ້າມຕັດແຜ່ນຢາ",
  "ห้ามฉีดเข้าไขสันหลัง": "ຫ້າມສັກຢາເຂົ້າໃນຊ່ອງນ້ຳໄຂສັນຫຼັງ",
  "for pain // may cause nausea, vomiting, constipation.": "ຢາແກ້ປວດ; ອາດເຮັດໃຫ້ຄື່ນໄສ້, ຮາກ ຫຼື ທ້ອງຜູກ",
  "for pain": "ຢາແກ້ປວດ",
  "(may cause drowsiness)": "ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "( for severe pain )": "ຢາສຳລັບອາການປວດຮຸນແຮງ",
  "do not take with antacid milk calcium iron compound. (take half an hour before meal) dissolve with 25-50 ml. of water if need.": "ຫ້າມກິນພ້ອມຢາລົດກົດ, ນົມ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ; ກິນກ່ອນອາຫານ 30 ນາທີ; ຖ້າຈຳເປັນລະລາຍໃນນ້ຳ 25–50 mL",
  "swallow whole; do not crush or chew. take as prescribed.": "ກືນຢາທັງເມັດ; ຫ້າມບົດ ຫຼື ຄ້ຽວ; ກິນຕາມໃບສັ່ງ",
  "treatment of parkinson disease": "ສຳລັບຮັກສາພະຍາດພາກິນສັນ",
  "do not take with antacid milk calcium iron compound": "ຫ້າມກິນພ້ອມຢາລົດກົດ, ນົມ, ແຄລຊຽມ ຫຼື ທາດເຫຼັກ",
  "(may cause palpitation, insomnia)": "ອາດເຮັດໃຫ້ໃຈສັ່ນ ຫຼື ນອນບໍ່ຫຼັບ",
  "30 capsules per bot": "30 ແຄບຊູນຕໍ່ຂວດ",
  "use only as directed by healthcare staff; do not swallow.": "ໃຊ້ຕາມຄຳແນະນຳຂອງບຸກຄະລາກອນທາງການແພດເທົ່ານັ້ນ; ຫ້າມກືນ",
  "apply only to the directed area as prescribed; avoid eyes.": "ທາສະເພາະບໍລິເວນທີ່ແພດສັ່ງ; ຫຼີກລ່ຽງດວງຕາ",
  "use in the mouth as prescribed; avoid eating/drinking while numb.": "ໃຊ້ໃນປາກຕາມໃບສັ່ງ; ຫຼີກລ່ຽງການກິນ ຫຼື ດື່ມເມື່ອປາກຍັງຊາ",
  "มีอายุ 3 วันหลังเปิดใช้": "ມີອາຍຸໃຊ້ງານ 3 ມື້ຫຼັງເປີດ",
  "local anesthetics, external medications should not be taken orally.": "ຢາຊາສະເພາະທີ່ສຳລັບໃຊ້ພາຍນອກ; ຫ້າມກິນ",
  "general anesthesia": "ການດົມຢາສະຫຼົບ",
  "local anesthesia for the eyes (use only under the supervision of a physician)": "ຢາຊາສຳລັບດວງຕາ; ໃຊ້ພາຍໃຕ້ການຄວບຄຸມຂອງແພດເທົ່ານັ້ນ",
  "(take 1 hour before meals or 2 hours after meals)": "ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "exelon patch 5 (4.6 mg/ 24 hr)@": "ແຜ່ນຢາ Exelon Patch 5 (4.6 mg/24 ຊົ່ວໂມງ)",
  "keep in refrigerator,(do not use after opening 1 month)": "ເກັບໃນຕູ້ເຢັນ; ຫ້າມໃຊ້ຫຼັງເປີດເກີນ 1 ເດືອນ",
  "stuffy nose": "ອາການດັງຕັນ",
  "stuffy nose or as doctor directed may cause palpitation": "ສຳລັບດັງຕັນ ຫຼື ໃຊ້ຕາມແພດສັ່ງ; ອາດເຮັດໃຫ້ໃຈສັ່ນ",
  "do not use after opening 1 month)": "ຫ້າມໃຊ້ຫຼັງເປີດເກີນ 1 ເດືອນ",
  "do not crush or chew": "ຫ້າມບົດ ຫຼື ຄ້ຽວຢາ",
  "(it may cause drowsiness)": "ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "( kept in a refrigerator )": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "(kept in a refrigerator)": "ເກັບໄວ້ໃນຕູ້ເຢັນ",
  "inhale using the device correctly and the prescribed number of puffs.": "ສູດດົມຢາດ້ວຍອຸປະກອນຢ່າງຖືກວິທີ ຕາມຈຳນວນຄັ້ງທີ່ສັ່ງ",
  "chew before swallow": "ຄ້ຽວຢາກ່ອນກືນ",
  "asthma and allergy medications (inform your doctor if you have a history of mental health issues before using these medications).": "ຢາຮັກສາຫືດ ແລະ ພູມແພ້; ແຈ້ງແພດຖ້າເຄີຍມີບັນຫາສຸຂະພາບຈິດກ່ອນໃຊ້ຢາ",
  "dissolve 1 sachet in 5 ml of water": "ລະລາຍຢາ 1 ຊອງໃນນ້ຳ 5 mL",
  "spiriva (18 mcg)with handihaler set(box)": "Spiriva 18 mcg ພ້ອມຊຸດ HandiHaler (ກ່ອງ)",
  "inhale capsule using handihaler only; do not swallow the capsule.": "ສູດດົມຢາແຄບຊູນດ້ວຍ HandiHaler ເທົ່ານັ້ນ; ຫ້າມກືນແຄບຊູນ",
  "for allergy-runny nose-itching": "ຢາແກ້ແພ້ ນ້ຳມູກໄຫຼ ແລະ ຄັນ",
  "(it may cause drowsiness) for allergy-itching-runny nose": "ຢາແກ້ແພ້, ຄັນ ແລະ ນ້ຳມູກໄຫຼ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "-may cause drowsiness": "ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "for allergy runny nose": "ຢາແກ້ແພ້ ແລະ ນ້ຳມູກໄຫຼ",
  "for allergy-itching-runny nose (it may cause drowsiness)": "ຢາແກ້ແພ້, ຄັນ ແລະ ນ້ຳມູກໄຫຼ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "for allery,itching.runny nose it may cause drowsiness": "ຢາແກ້ແພ້, ຄັນ ແລະ ນ້ຳມູກໄຫຼ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "antihistamine $ antiallergics (may cause drowsiness)": "ຢາແກ້ແພ້; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "instill as prescribed; do not let the dropper tip touch eye or skin.": "ຫຍອດຢາຕາມໃບສັ່ງ; ຫ້າມໃຫ້ປາຍຫຼອດຢອດແຕະດວງຕາ ຫຼື ຜິວໜັງ",
  "(1 tablet dissolve 1/2 glass of water) mucolytic": "ລະລາຍ 1 ເມັດໃນນ້ຳເຄິ່ງຈອກ; ຢາລະລາຍເສມຫະ",
  "(1 pack mixed in 1 glass of water)": "ປະສົມ 1 ຊອງໃນນ້ຳ 1 ຈອກ",
  "inhale as prescribed; rinse mouth and spit after use.": "ສູດດົມຢາຕາມໃບສັ່ງ; ບ້ວນປາກແລ້ວຖົ່ມນ້ຳອອກຫຼັງໃຊ້",
  "(shake well before use) mucolytic": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາລະລາຍເສມຫະ",
  "( when stuffy nose ) external use only,do not use more than 5 days.": "ຢາສຳລັບດັງຕັນ; ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມໃຊ້ເກີນ 5 ມື້",
  "( when stuffy nose ) external use only, do not use more than 5 days.": "ຢາສຳລັບດັງຕັນ; ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ຫ້າມໃຊ້ເກີນ 5 ມື້",
  "the first time: spray in the air (away from you) 6 times ,(for external use only) shake well before use": "ໃຊ້ຄັ້ງທຳອິດ: ພົ່ນຢາອອກອາກາດໃຫ້ຫ່າງຈາກໂຕ 6 ຄັ້ງ; ໃຊ້ພາຍນອກ; ສັ່ນກ່ອນໃຊ້",
  "( shake well before use ) for constipation": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາແກ້ທ້ອງຜູກ",
  "(chew before swallow) antiflatulent": "ຄ້ຽວກ່ອນກືນ; ຢາບັນເທົາທ້ອງອືດ",
  "(shake well before use) antiflatulence": "ສັ່ນຂວດກ່ອນໃຊ້; ຢາບັນເທົາທ້ອງອືດ",
  "(shake well before use) laxative": "ສັ່ນຂວດໃຫ້ດີກ່ອນໃຊ້ (ຢາລະບາຍ)",
  "1 amp = 1 gram = 8.1 meq = 4 mmole": "1 ຫຼອດ = 1 g = 8.1 mEq = 4 mmol",
  "(1 pack mixed 1 glass of water then drink a lot of water)": "ປະສົມ 1 ຊອງໃນນ້ຳ 1 ຈອກ ແລ້ວດື່ມນ້ຳຫຼາຍ",
  "take as labeled or as advised by your clinician.": "ໃຊ້ຕາມສະຫຼາກ ຫຼື ຄຳແນະນຳຂອງແພດ",
  "pour directly into mouth, then follow with water 1-2 glass, before meal 15-30 min": "ເທຢາໃສ່ປາກໂດຍກົງ ແລ້ວດື່ມນ້ຳຕາມ 1–2 ຈອກ; ໃຊ້ກ່ອນອາຫານ 15–30 ນາທີ",
  "use as labeled or as advised by your clinician.": "ໃຊ້ຕາມສະຫຼາກ ຫຼື ຄຳແນະນຳຂອງແພດ",
  "for constipation": "ຢາແກ້ທ້ອງຜູກ",
  "laxative": "ຢາລະບາຍ",
  "(mix 1 pack a glass of water) laxative": "ປະສົມ 1 ຊອງໃນນ້ຳ 1 ຈອກ; ຢາລະບາຍ",
  "1 pack mix with 2 liter of water - take within 2 hours": "ປະສົມ 1 ຊອງໃນນ້ຳ 2 ລິດ; ດື່ມໃຫ້ໝົດພາຍໃນ 2 ຊົ່ວໂມງ",
  "(black stool may occur)": "ອຸຈະລະອາດເປັນສີດຳ",
  "mix with water or syrup ,do not mix with hot water": "ປະສົມກັບນ້ຳ ຫຼື ນ້ຳເຊື່ອມ; ຫ້າມປະສົມກັບນ້ຳຮ້ອນ",
  "treatment of stomach tightness, flatulence, indigestion. after taking, may have diarrhea.": "ຮັກສາອາການແໜ້ນທ້ອງ, ທ້ອງອືດ ແລະ ອາຫານບໍ່ຍ່ອຍ; ຫຼັງກິນອາດຖອກທ້ອງ",
  "take half an hour before meal) for nausea and vommiting": "ກິນກ່ອນອາຫານ 30 ນາທີ; ຢາແກ້ຄື່ນໄສ້ ແລະ ຮາກ",
  "for dizziness may cause drowsiness": "ຢາແກ້ວິນຫົວ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "(for motion sickness-vertigo)may cause drowsiness": "ຢາແກ້ເມົາລົດ ແລະ ວິນຫົວ; ອາດເຮັດໃຫ້ງ່ວງນອນ",
  "(to inhibit acid secretion) (take 1 hour before meals or 2 hours after meals) do not chew or crush": "ຢາຫຼຸດການຫຼັ່ງກົດ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ; ຫ້າມຄ້ຽວ ຫຼື ບົດ",
  "take as prescribed; swallow the capsule whole with water.": "ກິນຕາມໃບສັ່ງ; ກືນແຄບຊູນທັງເມັດກັບນ້ຳ",
  "to inhibit acid secretion (take 1 hour before meals or 2 hours after meals)": "ຢາຫຼຸດການຫຼັ່ງກົດ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "take before a meal; swallow capsule whole. do not crush or chew.": "ກິນກ່ອນອາຫານ; ກືນແຄບຊູນທັງເມັດ ຫ້າມບົດ ຫຼື ຄ້ຽວ",
  "to inhibit acid secretion, do not chew or crush (take 1 hour before meals or 2 hours after meals)": "ຢາຫຼຸດການຫຼັ່ງກົດ; ຫ້າມຄ້ຽວ ຫຼື ບົດ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "inhibit acid secretion (do not chew or crush) (take 1 hour before meals or 2 hours after meals)": "ຢາຫຼຸດການຫຼັ່ງກົດ; ຫ້າມຄ້ຽວ ຫຼື ບົດ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "inhibit acid secretion, do not chew or crush (take 1 hour before meals or 2 hours after meals)": "ຢາຫຼຸດການຫຼັ່ງກົດ; ຫ້າມຄ້ຽວ ຫຼື ບົດ; ກິນກ່ອນອາຫານ 1 ຊົ່ວໂມງ ຫຼື ຫຼັງອາຫານ 2 ຊົ່ວໂມງ",
  "for diarrhea ( don't take more than 4 tablets per day )": "ຢາແກ້ຖອກທ້ອງ; ກິນບໍ່ເກີນ 4 ເມັດຕໍ່ມື້",
  "antiulcerants": "ຢາຮັກສາແຜກະເພາະອາຫານ",
  "should not be crushed": "ຫ້າມບົດເມັດຢາ",
  "take with meals as prescribed.": "ກິນພ້ອມອາຫານຕາມໃບສັ່ງ",
  "(take 15 minutes before meal) antidiabetic": "ກິນກ່ອນອາຫານ 15 ນາທີ; ຢາຮັກສາເບົາຫວານ",
  "watch for low sugar: shaking, sweating, palpitations; carry fast-acting sugar.": "ສັງເກດອາການນ້ຳຕານຕ່ຳ: ມືສັ່ນ, ເຫື່ອອອກ, ໃຈສັ່ນ; ພົກນ້ຳຕານທີ່ດູດຊຶມໄວ",
  "antidiabetic take half an hour before meal": "ຢາຮັກສາເບົາຫວານ; ກິນກ່ອນອາຫານ 30 ນາທີ",
  "kept in a refrigerator (not freeze), after opened keep in room temperature not more than 4 weeks": "ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ; ຫຼັງເປີດໃຊ້ເກັບທີ່ອຸນຫະພູມຫ້ອງບໍ່ເກີນ 4 ອາທິດ",
  "(antidiabetic) (do not drink alcoholic beverage during treatment period)": "ຢາຮັກສາເບົາຫວານ; ຫ້າມດື່ມເຫຼົ້າລະຫວ່າງຮັກສາ",
  "take fasting 30–60 min before breakfast; separate iron/calcium by at least 4 h.": "ກິນເວລາທ້ອງຫວ່າງ 30–60 ນາທີກ່ອນອາຫານເຊົ້າ; ໃຫ້ຫ່າງຈາກທາດເຫຼັກ ຫຼື ແຄລຊຽມຢ່າງໜ້ອຍ 4 ຊົ່ວໂມງ",
  "take immediately after meals": "ກິນທັນທີຫຼັງອາຫານ",
  "take with food; do not stop suddenly after prolonged use unless advised.": "ກິນພ້ອມອາຫານ; ຫ້າມຢຸດຢາກະທັນຫັນຫຼັງໃຊ້ດົນ ເວັ້ນແຕ່ແພດແນະນຳ",
  "steroid medication (take the medication strictly as prescribed by your doctor).": "ຢາສະເຕຍຣອຍ; ກິນຢາຕາມໃບສັ່ງແພດຢ່າງເຄັ່ງຄັດ",
  "(antiinflammation, take after meal immediately )": "ຢາຕ້ານອັກເສບ; ກິນທັນທີຫຼັງອາຫານ",
  "apply thinly to scalp as prescribed; avoid face and eyes.": "ທາຢາບາງໆເທິງໜັງຫົວຕາມສັ່ງ; ຫຼີກລ່ຽງໃບໜ້າ ແລະ ດວງຕາ",
  "take as soon as possible after unprotected sex.": "ກິນໃຫ້ໄວທີ່ສຸດຫຼັງມີເພດສຳພັນໂດຍບໍ່ໄດ້ປ້ອງກັນ",
  "( for external use only ) keep in refrigerator": "ໃຊ້ພາຍນອກເທົ່ານັ້ນ; ເກັບໃນຕູ້ເຢັນ",
  "take 30 min after the same meal each day; swallow capsule whole.": "ກິນຫຼັງອາຫານມື້ເດີມທຸກມື້ 30 ນາທີ; ກືນແຄບຊູນທັງເມັດ",
  "antidiuretics": "ຢາຫຼຸດການຂັບປັດສະວະ",
  "kept in a refrigerator.": "ເກັບໃນຕູ້ເຢັນ",
  "20% w/v 100 ml = mannitol 20 g.": "ສານລະລາຍ 20% w/v 100 mL ມີ mannitol 20 g",
  "20% w/v 250 ml = mannitol 50 g.": "ສານລະລາຍ 20% w/v 250 mL ມີ mannitol 50 g",
  "diuretics": "ຢາຂັບປັດສະວະ",
  "dissolve/use in the dose and manner advised by your clinician.": "ລະລາຍ ແລະ ໃຊ້ຕາມຂະໜາດ ແລະ ວິທີທີ່ແພດແນະນຳ",
  "kabiven pl (1400 kcal) peripheral line (1920 ml)": "Kabiven PI 1,400 kcal ສຳລັບໃຫ້ຜ່ານຫຼອດເລືອດສ່ວນປາຍ (1,920 mL)",
  "( use with in 24 hours after opening )": "ໃຊ້ພາຍໃນ 24 ຊົ່ວໂມງຫຼັງເປີດ",
  "dilute before drinking; take with or after food as prescribed.": "ເຈືອຈາງກ່ອນດື່ມ; ກິນພ້ອມ ຫຼື ຫຼັງອາຫານຕາມໃບສັ່ງ",
  "measure the directed amount; use as advised by your dietitian.": "ຕວງຕາມປະລິມານທີ່ກຳນົດ; ໃຊ້ຕາມຄຳແນະນຳຂອງນັກກຳນົດອາຫານ",
  "use according to your personalized instructions.": "ໃຊ້ຕາມຄຳແນະນຳສະເພາະທີ່ໄດ້ຮັບ",
  "mix with water 150 ml": "ປະສົມກັບນ້ຳ 150 mL",
  "multi-vitamin": "ວິຕາມິນລວມ",
  "(protect from light and heat) vitamin c": "ວິຕາມິນ C; ປ້ອງກັນແສງ ແລະ ຄວາມຮ້ອນ",
  "drink a lot of water": "ດື່ມນ້ຳຫຼາຍ",
  "multivitamin (kept in a refrigerator )": "ວິຕາມິນລວມ; ເກັບໃນຕູ້ເຢັນ",
  "take before meal": "ກິນກ່ອນອາຫານ",
  "(protect from light and heat), do not mix with bicarbonate-containing solutions": "ປ້ອງກັນແສງ ແລະ ຄວາມຮ້ອນ; ຫ້າມປະສົມກັບສານລະລາຍທີ່ມີ bicarbonate",
  "do not mix with bicarbonate-containing solutions": "ຫ້າມປະສົມກັບສານລະລາຍທີ່ມີ bicarbonate",
  "mix 1 pack in a glass of water(150 ml) after dissolved, use within 24 hours (not more than 4 packs/day)": "ປະສົມ 1 ຊອງໃນນ້ຳ 150 mL; ໃຊ້ພາຍໃນ 24 ຊົ່ວໂມງຫຼັງລະລາຍ; ບໍ່ເກີນ 4 ຊອງຕໍ່ມື້",
  "take with/within 1 h after a fat-containing meal; skip if no fat.": "ກິນພ້ອມ ຫຼື ພາຍໃນ 1 ຊົ່ວໂມງຫຼັງອາຫານທີ່ມີໄຂມັນ; ຂ້າມຂະໜາດຢາຖ້າອາຫານບໍ່ມີໄຂມັນ",
  "take at the same time daily, consistently with respect to meals.": "ກິນເວລາດຽວກັນທຸກມື້ ໂດຍໃຫ້ຄົງທີ່ກ່ຽວກັບເວລາອາຫານ",
  "take fasting: 1 h before or 2 h after food; swallow whole.": "ກິນຂະນະທ້ອງຫວ່າງ: 1 ຊົ່ວໂມງກ່ອນ ຫຼື 2 ຊົ່ວໂມງຫຼັງອາຫານ; ກືນທັງເມັດ",
  "วัคซีนตับอักเสบบี kept in a refrigerator i.m only": "ວັກຊີນຕັບອັກເສບ B; ເກັບໃນຕູ້ເຢັນ; ສັກ IM ເທົ່ານັ້ນ",
  "เก็บไว้ในตู้เย็น วัคซีนตับอักเสบบี 0,1,6 mo": "ວັກຊີນຕັບອັກເສບ B; ເກັບໃນຕູ້ເຢັນ; ສັກໃນເດືອນ 0, 1, 6",
  "kept in a refrigerator. use immediately after reconstitute": "ເກັບໃນຕູ້ເຢັນ; ໃຊ້ທັນທີຫຼັງລະລາຍ",
  "mmr keep in a refrigerator": "ວັກຊີນ MMR; ເກັບໃນຕູ້ເຢັນ",
  "dpt kept in a refrigerator (not freeze)": "ວັກຊີນ DPT; ເກັບໃນຕູ້ເຢັນ ຫ້າມແຊ່ແຂງ",
  "วัคซีนไวรัสตับอักเสบ เอkept in a refrigerator": "ວັກຊີນຕັບອັກເສບ A; ເກັບໃນຕູ້ເຢັນ",
  "kept in a refrigerator. use within 2 hr after mixing": "ເກັບໃນຕູ້ເຢັນ; ໃຊ້ພາຍໃນ 2 ຊົ່ວໂມງຫຼັງປະສົມ",
  "( kept in a refrigerator ) i.m use only.": "ເກັບໃນຕູ້ເຢັນ; ສັກ IM ເທົ່ານັ້ນ",
  "( drink a lot of water )": "ດື່ມນ້ຳຫຼາຍ",
  "(take after meal immediately or drink a lot of water)": "ກິນທັນທີຫຼັງອາຫານ ຫຼື ດື່ມນ້ຳຫຼາຍ",
  "take on an empty stomach, 1 h before or 2 h after food.": "ກິນຂະນະທ້ອງຫວ່າງ 1 ຊົ່ວໂມງກ່ອນ ຫຼື 2 ຊົ່ວໂມງຫຼັງອາຫານ",
  "(take 2 hours after other drug)": "ກິນຫຼັງຢາຊະນິດອື່ນ 2 ຊົ່ວໂມງ",
  "mix with water and use only as directed by healthcare staff.": "ປະສົມກັບນ້ຳ ແລະ ໃຊ້ຕາມຄຳແນະນຳຂອງບຸກຄະລາກອນທາງການແພດເທົ່ານັ້ນ",
  "anti-inflammatory": "ຢາຕ້ານອັກເສບ",
  "smoking cessation pills,may change in appetite": "ຢາຊ່ວຍເຊົາສູບຢາ; ອາດມີການປ່ຽນແປງຄວາມຢາກອາຫານ",
  "chew slowly, then park between cheek and gum; repeat as directed.": "ຄ້ຽວຢາຊ້າໆ ແລ້ວພັກໄວ້ລະຫວ່າງແກ້ມ ແລະ ເຫງືອກ; ເຮັດຊ້ຳຕາມຄຳແນະນຳ",
  "never use with nitrates such as nitroglycerin/isosorbide; bp may fall dangerously.": "ຫ້າມໃຊ້ຮ່ວມກັບຢາ nitrate ເຊັ່ນ nitroglycerin ຫຼື isosorbide ເດັດຂາດ; ອາດເຮັດໃຫ້ຄວາມດັນຕ່ຳອັນຕະລາຍ",
  "for comedonal acne, avoid sunlight while using this medication": "ຢາຮັກສາສິວອຸດຕັນ; ຫຼີກລ່ຽງແສງແດດຂະນະໃຊ້",
  "avoid pregnancy for 3 years after stopping; avoid alcohol.": "ຫຼີກລ່ຽງການຖືພາເປັນເວລາ 3 ປີຫຼັງຢຸດຢາ; ຫຼີກລ່ຽງເຫຼົ້າ",
  "take with food; avoid pregnancy during treatment and for 1 month after.": "ກິນພ້ອມອາຫານ; ຫຼີກລ່ຽງການຖືພາລະຫວ່າງຮັກສາ ແລະ 1 ເດືອນຫຼັງຢຸດຢາ",
  "reduce estrogen levels (should take the medicine continuously)": "ຢາຫຼຸດລະດັບຮໍໂມນເອສໂຕຣເຈນ; ຄວນກິນຢາຕໍ່ເນື່ອງ",
  "oral spray": "ຢາພົ່ນທາງປາກ",
  "ยาสีฟันสูตรลดกลิ่นปาก": "ຢາຖູແຂ້ວສູດຫຼຸດກິ່ນປາກ",
  "remove contact lens before use-external use, avoid directly contact in the eyes": "ຖອດເລນສຳຜັດກ່ອນໃຊ້; ໃຊ້ພາຍນອກ; ຫຼີກລ່ຽງການສຳຜັດດວງຕາໂດຍກົງ",
  "apply to skin as labeled; avoid contact with eyes.": "ທາຢາໃສ່ຜິວໜັງຕາມສະຫຼາກ; ຫຼີກລ່ຽງດວງຕາ",
  "apply to fully closed scars as labeled; avoid open wounds.": "ທາຢາໃສ່ຮອຍແຜເປັນທີ່ປິດສະໜິດແລ້ວຕາມສະຫຼາກ; ຫຼີກລ່ຽງບາດແຜເປີດ",
  "use externally as labeled; apply sunscreen during the day.": "ໃຊ້ທາພາຍນອກຕາມສະຫຼາກ; ທາຄີມກັນແດດໃນຕອນກາງເວັນ",
  "for dry, irritated skin (external use only)": "ສຳລັບຜິວແຫ້ງ ແລະ ລະຄາຍເຄືອງ (ໃຊ້ພາຍນອກເທົ່ານັ້ນ)",
  "emollient": "ສານໃຫ້ຄວາມຊຸ່ມຊື່ນແກ່ຜິວ"
};
window.matchLaoPatientInstruction = function(text, lang) {
  if (lang !== 'lo') return null;
  const key = String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return Object.prototype.hasOwnProperty.call(LAO_PATIENT_INSTRUCTIONS, key)
    ? LAO_PATIENT_INSTRUCTIONS[key] : null;
};

// Exact Japanese patient labels; no partial phrase matching.
const JAPANESE_PATIENT_INSTRUCTIONS = {
  "for administration by healthcare professionals as prescribed.": "医師の指示に従い、医療従事者が投与してください。",
  "take as prescribed; swallow with water.": "医師の指示に従って服用し、水で飲み込んでください。",
  "for healthcare professional use/administration as prescribed.": "医師の指示に従い、医療従事者が使用または投与してください。",
  "apply a thin layer to the affected area as prescribed; external use only.": "医師の指示に従い、患部に薄く塗ってください。外用のみ。",
  "instill as prescribed; do not let the dropper tip touch the eye or skin.": "医師の指示に従って点眼してください。容器の先端が目や皮膚に触れないようにしてください。",
  "prepare exactly as labeled/dietitian advised using clean equipment.": "清潔な器具を用い、ラベルまたは栄養士の指示どおりに調製してください。",
  "prepare/use as directed on the label or by a dietitian.": "ラベルまたは栄養士の指示に従って調製・使用してください。",
  "( for external use only )": "外用のみ。",
  "iv use by healthcare professionals as prescribed.": "医師の指示に従い、医療従事者が静脈内投与してください。",
  "swallow whole; do not crush or chew.": "そのまま飲み込んでください。砕いたり、かんだりしないでください。",
  "kept in a refrigerator (not freeze)": "冷蔵庫で保管してください。凍結させないでください。",
  "(do not use after opening 1 month)": "開封後1か月を過ぎたら使用しないでください。",
  "report unexplained muscle pain/weakness, especially with dark urine.": "原因不明の筋肉痛や筋力低下、特に尿の色が濃くなった場合は医師に知らせてください。",
  "may cause drowsiness/dizziness; avoid driving, machinery, and alcohol.": "眠気やめまいが起こることがあります。運転、機械の操作、飲酒は避けてください。",
  "external use only as directed; do not swallow or get in eyes.": "指示に従って外用にのみ使用してください。飲み込んだり、目に入れたりしないでください。",
  "shake well before use; measure the prescribed dose accurately.": "使用前によく振り、処方された量を正確に量ってください。",
  "external use as labeled; avoid eyes and stop if irritation occurs.": "ラベルに従って外用してください。目を避け、刺激が生じたら使用を中止してください。",
  "inject as prescribed; rotate sites; watch for low sugar: shaking, sweating, palpitations.": "医師の指示に従って注射し、注射部位を変えてください。震え、発汗、動悸などの低血糖症状に注意してください。",
  "antidiabetic": "糖尿病治療薬。",
  "for healthcare professional use as prescribed.": "医師の指示に従い、医療従事者が使用してください。",
  "for compounding/clinical use only; follow professional instructions.": "調剤・医療用にのみ使用し、医療従事者の指示に従ってください。",
  "take exactly as prescribed and complete the prescribed course.": "医師の指示どおりに服用し、処方された期間の服用を完了してください。",
  "measure with a dosing device; take as prescribed.": "計量器具で量り、医師の指示に従って服用してください。",
  "apply to clean, dry skin as prescribed; rotate application sites.": "医師の指示に従い、清潔で乾いた皮膚に使用し、使用部位を変えてください。",
  "iv use by healthcare professionals only; do not self-administer.": "医療従事者による静脈内投与専用です。自己投与しないでください。",
  "for diagnostic administration by healthcare professionals.": "診断のため、医療従事者が投与してください。",
  "watch for unusual bleeding/bruising, blood in urine, or black stools.": "異常な出血やあざ、血尿、黒い便に注意してください。",
  "insert vaginally as prescribed; wash hands before and after use.": "医師の指示に従って膣内に挿入してください。使用前後に手を洗ってください。",
  "complete as prescribed; stop and seek care if tendon pain or swelling occurs.": "処方どおりに使用を完了してください。腱の痛みや腫れが生じた場合は使用を中止し、受診してください。",
  "kept in a refrigerator": "冷蔵庫で保管してください。",
  "place on the tongue to dissolve, then swallow as prescribed.": "舌の上で溶かしてから、医師の指示に従って飲み込んでください。",
  "( for external use only ) shake well before use": "外用のみ。使用前によく振ってください。",
  "use on the directed area as labeled; avoid contact with eyes.": "ラベルに記載された部位に使用し、目に触れないようにしてください。",
  "chew thoroughly before swallowing; take as prescribed.": "よくかんでから飲み込んでください。医師の指示に従って服用してください。",
  "shake well, measure accurately, and complete the prescribed course.": "よく振って正確に量り、処方された期間の使用を完了してください。",
  "high alert drug": "特に安全管理が必要な医薬品。",
  "use via nebulizer as prescribed; do not swallow.": "医師の指示に従い、ネブライザーで使用してください。飲み込まないでください。",
  "should gargle with water after inhale": "吸入後は水でうがいをしてください。",
  "use exactly as directed for the full prescribed duration.": "処方された期間中、指示どおりに使用してください。",
  "apply to scalp as directed, then rinse thoroughly.": "指示に従って頭皮に使用し、その後十分に洗い流してください。",
  "take with meals to reduce stomach upset.": "胃の不快感を軽減するため、食事と一緒に服用してください。",
  "inject under the skin as prescribed; rotate injection sites.": "医師の指示に従って皮下注射し、注射部位を変えてください。",
  "chemotherapy": "化学療法。",
  "insert rectally as prescribed; wash hands before and after use.": "医師の指示に従って直腸内に挿入してください。使用前後に手を洗ってください。",
  "for diarrhea": "下痢に対する薬。",
  "vitamin": "ビタミン。"
};
window.matchJapanesePatientInstruction = function(text, lang) {
  if (lang !== 'ja') return null;
  const key = String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return Object.prototype.hasOwnProperty.call(JAPANESE_PATIENT_INSTRUCTIONS, key) ? JAPANESE_PATIENT_INSTRUCTIONS[key] : null;
};

// Exact Simplified Chinese patient labels; no partial phrase matching.
const CHINESE_SIMPLIFIED_PATIENT_INSTRUCTIONS = {
  "for administration by healthcare professionals as prescribed.": "由医护人员按医嘱给药。",
  "take as prescribed; swallow with water.": "按医嘱服用，用水吞服。",
  "for healthcare professional use/administration as prescribed.": "由医护人员按医嘱使用或给药。",
  "apply a thin layer to the affected area as prescribed; external use only.": "按医嘱薄涂于患处；仅供外用。",
  "instill as prescribed; do not let the dropper tip touch the eye or skin.": "按医嘱滴入；勿让滴管尖端接触眼睛或皮肤。",
  "prepare exactly as labeled/dietitian advised using clean equipment.": "使用清洁的器具，严格按照标签或营养师的指导配制。",
  "prepare/use as directed on the label or by a dietitian.": "按照标签或营养师的指导配制或使用。",
  "( for external use only )": "仅供外用。",
  "iv use by healthcare professionals as prescribed.": "由医护人员按医嘱静脉给药。",
  "swallow whole; do not crush or chew.": "整粒吞服；不可压碎或咀嚼。",
  "kept in a refrigerator (not freeze)": "冷藏保存，不可冷冻。",
  "(do not use after opening 1 month)": "开封超过1个月后请勿使用。",
  "report unexplained muscle pain/weakness, especially with dark urine.": "如出现不明原因的肌肉疼痛或无力，尤其伴有深色尿液，请告知医生。",
  "may cause drowsiness/dizziness; avoid driving, machinery, and alcohol.": "可能引起嗜睡或头晕；避免驾驶、操作机器及饮酒。",
  "external use only as directed; do not swallow or get in eyes.": "按指导仅供外用；不可吞服，避免入眼。",
  "shake well before use; measure the prescribed dose accurately.": "使用前充分摇匀；准确量取处方剂量。",
  "external use as labeled; avoid eyes and stop if irritation occurs.": "按标签说明外用；避免入眼，如出现刺激请停止使用。",
  "inject as prescribed; rotate sites; watch for low sugar: shaking, sweating, palpitations.": "按医嘱注射，轮换注射部位；注意低血糖症状：发抖、出汗、心悸。",
  "antidiabetic": "降血糖药。",
  "for healthcare professional use as prescribed.": "由医护人员按医嘱使用。",
  "for compounding/clinical use only; follow professional instructions.": "仅用于药物配制或临床使用；遵循专业人员的指导。",
  "take exactly as prescribed and complete the prescribed course.": "严格按医嘱服用，并完成规定疗程。",
  "measure with a dosing device; take as prescribed.": "使用量药器具量取，按医嘱服用。",
  "apply to clean, dry skin as prescribed; rotate application sites.": "按医嘱用于清洁、干燥的皮肤，轮换使用部位。",
  "iv use by healthcare professionals only; do not self-administer.": "仅供医护人员静脉给药；不可自行给药。",
  "for diagnostic administration by healthcare professionals.": "由医护人员给药，用于诊断。",
  "watch for unusual bleeding/bruising, blood in urine, or black stools.": "注意异常出血、瘀青、血尿或黑便。",
  "insert vaginally as prescribed; wash hands before and after use.": "按医嘱置入阴道；使用前后洗手。",
  "complete as prescribed; stop and seek care if tendon pain or swelling occurs.": "按医嘱完成疗程；如出现肌腱疼痛或肿胀，请停药并就医。",
  "kept in a refrigerator": "冷藏保存。",
  "place on the tongue to dissolve, then swallow as prescribed.": "置于舌上溶解后，按医嘱吞服。",
  "( for external use only ) shake well before use": "仅供外用。使用前充分摇匀。",
  "use on the directed area as labeled; avoid contact with eyes.": "按标签说明用于指定部位；避免接触眼睛。",
  "chew thoroughly before swallowing; take as prescribed.": "充分咀嚼后再吞咽；按医嘱服用。",
  "shake well, measure accurately, and complete the prescribed course.": "充分摇匀，准确量取，并完成规定疗程。",
  "high alert drug": "高警示药品。",
  "use via nebulizer as prescribed; do not swallow.": "按医嘱通过雾化器使用；不可吞服。",
  "should gargle with water after inhale": "吸入后请用水漱口。",
  "use exactly as directed for the full prescribed duration.": "在整个规定疗程内严格按指导使用。",
  "apply to scalp as directed, then rinse thoroughly.": "按指导用于头皮，然后彻底冲洗。",
  "take with meals to reduce stomach upset.": "随餐服用，以减轻胃部不适。",
  "inject under the skin as prescribed; rotate injection sites.": "按医嘱皮下注射，轮换注射部位。",
  "chemotherapy": "化学治疗。",
  "insert rectally as prescribed; wash hands before and after use.": "按医嘱置入直肠；使用前后洗手。",
  "for diarrhea": "用于腹泻。",
  "vitamin": "维生素。"
};
window.matchChinesePatientInstruction = function(text, lang) {
  if (lang !== 'zh-CN') return null;
  const key = String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return Object.prototype.hasOwnProperty.call(CHINESE_SIMPLIFIED_PATIENT_INSTRUCTIONS, key) ? CHINESE_SIMPLIFIED_PATIENT_INSTRUCTIONS[key] : null;
};
