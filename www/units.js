/* Eat Well: quantities, unit conversion, portion scaling, ingredient matching */
(function (root) {
'use strict';

/* ---------- numbers ---------- */
const VULGAR = {'½':.5,'⅓':1/3,'⅔':2/3,'¼':.25,'¾':.75,'⅕':.2,'⅖':.4,'⅗':.6,'⅘':.8,'⅙':1/6,'⅚':5/6,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
const VC = Object.keys(VULGAR).join('');
const NUM = '(?:\\d+\\s*[-\\s]\\s*\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[' + VC + ']|[' + VC + ']|\\d+(?:[.,]\\d+)*)';
const SEP = '(?:\\s*[-–—]\\s*|\\s+(?:to|or|à|a|do|ou|lub)\\s+)';
const RANGE = NUM + '(?:' + SEP + NUM + ')?';

function num(s) {
  s = String(s).trim();
  let m;
  if ((m = s.match(/^(\d+)\s*[-\s]\s*(\d+)\s*[/⁄]\s*(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = s.match(/^(\d+)\s*[/⁄]\s*(\d+)$/))) return m[1] / m[2];
  if ((m = s.match(new RegExp('^(\\d+)\\s*([' + VC + '])$')))) return +m[1] + VULGAR[m[2]];
  if (VULGAR[s] != null) return VULGAR[s];
  if (/^\d{1,3}(,\d{3})+$/.test(s)) return +s.replace(/,/g, '');
  return parseFloat(s.replace(',', '.'));
}
function range(s) {
  s = String(s).trim();
  const one = new RegExp('^' + NUM + '$');
  if (one.test(s)) return [num(s), null];
  const m = s.match(new RegExp('^(' + NUM + ')' + SEP + '(' + NUM + ')$'));
  if (m) { const a = num(m[1]), b = num(m[2]); return b > a ? [a, b] : [a, null]; }
  return [num(s), null];
}

/* ---------- units ---------- */
// t: v = volume (ml), w = weight (g), c = countable word that is never converted
const U = {
  tsp: {t:'v', f:5, s:'tsp'}, tbsp: {t:'v', f:15, s:'tbsp'},
  floz: {t:'v', f:29.57, s:'fl oz'}, cup: {t:'v', f:240, s:'cup', p:'cups'},
  glass: {t:'v', f:250, s:'glass (250 ml)', p:'glasses (250 ml)'},
  pint: {t:'v', f:473, s:'pint', p:'pints'}, quart: {t:'v', f:946, s:'quart', p:'quarts'}, gallon: {t:'v', f:3785, s:'gallon', p:'gallons'},
  ml: {t:'v', f:1, s:'ml', m:1}, cl: {t:'v', f:10, s:'cl', m:1}, dl: {t:'v', f:100, s:'dl', m:1}, l: {t:'v', f:1000, s:'l', m:1},
  g: {t:'w', f:1, s:'g', m:1}, dag: {t:'w', f:10, s:'dag', m:1}, kg: {t:'w', f:1000, s:'kg', m:1},
  oz: {t:'w', f:28.35, s:'oz'}, lb: {t:'w', f:453.6, s:'lb'}, stick: {t:'w', f:113, s:'stick', p:'sticks'}
};
const NAMES = [
  ['tsp', 'teaspoons?|tsps?\\.?|c\\.?\\s?(?:à|a)\\.?\\s?c(?:af[ée]s?)?\\.?|cuill[èe]res?\\s+(?:à|a)\\s+(?:caf[ée]|th[ée])|cc|càc|cac|tl|teelöffel|theelepels?|cucharaditas?|cucchiain[io]|łyżecz(?:ka|ki|ek|kę)|lyzecz(?:ka|ki|ek)'],
  ['tbsp', 'tablespoons?|tbsps?\\.?|tbs\\.?|tbls?p?s?\\.?|c\\.?\\s?(?:à|a)\\.?\\s?s(?:oupe)?\\.?|cuill[èe]res?\\s+(?:à|a)\\s+soupe|cs|càs|cas|el|esslöffel|eetlepels?|cucharadas?|cucchia(?:io|i)|łyż(?:ka|ki|ek|kę)|lyz(?:ka|ki|ek)'],
  ['floz', 'fluid\\s+ounces?|fl\\.?\\s?oz\\.?'],
  ['cup', 'cups?|tasses?'],
  ['glass', 'szklan(?:ka|ki|ek|kę)|szkl\\.?'],
  ['pint', 'pints?|pts?\\.'], ['quart', 'quarts?|qts?\\.?'], ['gallon', 'gallons?|gal\\.?'],
  ['ml', 'milli(?:liters?|litres?)|mls?|mL|cc\\.'], ['cl', 'centi(?:liters?|litres?)|cl'], ['dl', 'deci(?:liters?|litres?)|dl'],
  ['kg', 'kilo(?:gram(?:me)?s?|s)?|kgs?'], ['dag', 'dag|dkg|deko'],
  ['g', 'gram(?:me)?s?|gr?s?\\.?|gramów|gramy'],
  ['l', 'lit(?:er|re)s?|l|litr(?:y|ów|a)?'],
  ['oz', 'ounces?|ozs?\\.?'], ['lb', 'pounds?|lbs?\\.?'], ['stick', 'sticks?(?=\\s+(?:of\\s+)?(?:\\w+\\s+){0,2}(?:butter|margarine)|\\s*\\()']
];
const UNIT = '(?:' + NAMES.map(n => n[1]).join('|') + ')';
const END = '(?![\\wàâçéèêëîïôûùüłżźćńóśąę])';
const UNIT_RX = NAMES.map(n => [n[0], new RegExp('^(?:' + n[1] + ')$', 'i')]);
function unitKey(s) {
  s = s.trim();
  if (/^T$|^Tbsp?\.?$/.test(s)) return 'tbsp';
  if (/^sticks?$/i.test(s)) return 'stick';
  for (const [k, rx] of UNIT_RX) if (rx.test(s)) return k;
  return null;
}

/* ---------- grams per 240 ml cup ---------- */
const LIQ = 0;
const DENS = {
  'water':LIQ,'eau':LIQ,'woda':LIQ,'wody':LIQ,'milk':LIQ,'lait':LIQ,'mleko':LIQ,'mleka':LIQ,'buttermilk':LIQ,'cream':LIQ,'half and half':LIQ,'half-and-half':LIQ,'broth':LIQ,'stock':LIQ,'bouillon':LIQ,'juice':LIQ,'oil':LIQ,'olej':LIQ,'oleju':LIQ,'huile':LIQ,'vinegar':LIQ,'soy sauce':LIQ,'sauce':LIQ,'syrup':LIQ,'coffee':LIQ,'espresso':LIQ,'tea':LIQ,'passata':LIQ,'marinara':LIQ,'coconut cream':LIQ,'lemonade':LIQ,'kefir':LIQ,'extract':LIQ,'puree':245,
  'flour':125,'farine':125,'mąka':125,'mąki':125,'maka':125,'maki':125,'whole wheat flour':120,'almond flour':96,'almond meal':96,'ground almonds':96,'coconut flour':112,'rice flour':150,'oat flour':95,'cornstarch':125,'corn starch':125,'cornflour':125,'potato starch':160,'cocoa':85,'cocoa powder':85,'cacao powder':85,
  'sugar':200,'cukier':200,'cukru':200,'sucre':200,'brown sugar':205,'powdered sugar':120,'icing sugar':120,'confectioners sugar':120,"confectioners' sugar":120,'coconut sugar':155,
  'butter':227,'beurre':227,'masło':227,'masła':227,'margarine':227,'ghee':215,'shortening':190,'coconut oil':LIQ,
  'oats':90,'rolled oats':90,'rice':190,'riz':190,'ryż':190,'ryżu':190,'cooked rice':185,'arborio':200,'quinoa':175,'couscous':175,'bulgur':170,'bulgur wheat':170,'farro':180,'barley':190,'lentils':195,'lentil':195,'chickpeas':165,'chick peas':165,'garbanzo beans':165,'beans':175,'split peas':200,
  'breadcrumbs':110,'bread crumbs':110,'panko':60,'panko breadcrumbs':60,'panko bread crumbs':60,'semolina':170,'polenta':150,'cornmeal':150,'pasta':100,'macaroni':110,'orzo':170,'noodles':75,
  'cheese':110,'cheddar':110,'mozzarella':110,'parmesan':90,'parmesan cheese':90,'parmigiano':90,'pecorino':90,'romano':90,'gruyere':110,'feta':140,'feta cheese':140,'ricotta':245,'ricotta cheese':245,'cottage cheese':225,'cream cheese':230,'mascarpone':230,'yogurt':245,'yoghurt':245,'sour cream':230,'creme fraiche':230,'crème fraîche':230,
  'honey':340,'miód':340,'peanut butter':255,'almond butter':255,'nut butter':255,'tahini':240,'jam':320,'nutella':300,'mayonnaise':225,'mayo':225,'ketchup':245,'tomato paste':260,'pesto':230,'hummus':245,'salsa':245,'applesauce':245,'molasses':330,
  'chocolate chips':170,'chocolate':170,'almonds':140,'walnuts':115,'pecans':110,'cashews':135,'peanuts':145,'pistachios':125,'hazelnuts':135,'nuts':125,'pine nuts':135,'sesame seeds':140,'chia seeds':165,'flaxseed':150,'sunflower seeds':140,'pumpkin seeds':130,'pepitas':130,
  'raisins':150,'dates':150,'dried cranberries':120,'cranberries':100,'coconut':85,'shredded coconut':85,'desiccated coconut':85,'coconut flakes':60,
  'spinach':30,'kale':60,'lettuce':50,'arugula':20,'rocket':20,'cabbage':90,'parsley':40,'cilantro':40,'coriander':40,'basil':25,'mint':30,'dill':30,'onion':150,'onions':150,'shallots':150,'green onions':60,'scallions':60,'leeks':90,'carrots':125,'carrot':125,'celery':100,'peppers':150,'pepper':150,'bell pepper':150,'mushrooms':75,'tomatoes':180,'cherry tomatoes':150,'broccoli':90,'broccoli florets':90,'cauliflower':100,'cauliflower florets':100,'zucchini':125,'courgette':125,'cucumber':130,'corn':160,'corn kernels':160,'peas':145,'green peas':145,'potatoes':150,'sweet potato':135,'sweet potatoes':135,'eggplant':85,'pumpkin':245,'pumpkin puree':245,'butternut squash':140,'olives':140,'green beans':110,'edamame':155,
  'blueberries':150,'strawberries':150,'raspberries':125,'blackberries':145,'berries':140,'mango':165,'banana':150,'bananas':225,'apple':125,'apples':125,'pineapple':165,'grapes':150,'pomegranate seeds':175,'pomegranate arils':175,
  'chicken':140,'ground beef':225,'beef':150,'tuna':150,'shrimp':150,'prawns':150,'salt':290,'ice':140
};
const DK = Object.keys(DENS).map(k => [k, new RegExp('(^|[^\\p{L}])' + k.replace(/[-']/g, '.') + '(?![\\p{L}])', 'giu')]);
function density(name) {
  let s = ' ' + String(name || '').toLowerCase().replace(/\([^)]*\)/g, ' ');
  s = s.split(/,|;|\bplus\b|\bfor\b|\bfrom\b|\bor\b|\bto taste\b|\bcut\b| – | - /)[0];
  let best = null;
  for (const [k, rx] of DK) {
    rx.lastIndex = 0; let m;
    while ((m = rx.exec(s))) {
      const end = m.index + m[0].length;
      if (!best || end > best.end || (end === best.end && k.length > best.k.length)) best = {end, k};
    }
  }
  return best ? DENS[best.k] : null; // null = unknown, 0 = liquid
}

/* ---------- printing ---------- */
const FR = [[0,''],[.125,'⅛'],[.25,'¼'],[1/3,'⅓'],[.5,'½'],[2/3,'⅔'],[.75,'¾'],[1,'']];
function frac(x) {
  if (x >= 20) return String(Math.round(x));
  let w = Math.floor(x + 1e-9), r = x - w, b = FR[0];
  const list = x >= 8 ? FR.filter(f => [0,.5,1].includes(f[0])) : FR;
  for (const f of list) if (Math.abs(f[0] - r) < Math.abs(b[0] - r)) b = f;
  if (b[0] === 1) { w++; b = FR[0]; }
  if (!w && !b[1]) return x < .1 ? 'a little' : '⅛';
  return w ? (b[1] ? w + b[1] : String(w)) : b[1];
}
function dec(x, d) { return String(+x.toFixed(d)); }
function nice(x) {
  if (x < 10) return Math.max(.5, Math.round(x * 2) / 2);
  if (x < 50) return Math.round(x);
  for (const k of [[397,400],[425.3,425],[453.6,450],[907.2,900]]) if (Math.abs(x - k[0]) < 2) return k[1]; // usual tin and pack sizes
  if (x < 300) return Math.round(x / 5) * 5;
  return Math.round(x / 10) * 10;
}
const two = (a, b, f) => b != null && f(a) !== f(b) ? f(a) + '–' + f(b) : f(a);
function big(a, b, small, large) {
  const top = b != null ? b : a;
  if (nice(top) >= 1000) return two(a, b, x => dec(Math.round(x / 50) / 20, 2)) + ' ' + large;
  return two(a, b, x => dec(nice(x), 1)) + ' ' + small;
}
const plural = (u, x) => (x > 1 && frac(x) !== '1' && U[u].p) ? U[u].p : U[u].s;
const inUnit = (a, b, u) => two(a / U[u].f, b != null ? b / U[u].f : null, frac) + ' ' + plural(u, (b != null ? b : a) / U[u].f);

/* Turn an amount into the chosen measuring system. sys: metric | us | uk */
function convert(a, b, unit, name, sys, factor) {
  const u = U[unit]; factor = factor || 1;
  const A = a * factor, B = b != null ? b * factor : null, top = B != null ? B : A;
  const base = A * u.f, base2 = B != null ? B * u.f : null, tbase = top * u.f;
  const d = density(name);

  if (sys === 'metric') {
    if (u.m) {
      if (factor === 1) return two(A, B, x => dec(x, 2)) + ' ' + u.s;
      return u.t === 'w' ? big(base, base2, 'g', 'kg') : big(base, base2, 'ml', 'l');
    }
    if (u.t === 'w') return big(base, base2, 'g', 'kg');
    if (unit === 'tsp' || unit === 'tbsp') {
      if (tbase <= 60) return spoons(base, base2, unit);
      if (d) return big(base / 240 * d, base2 != null ? base2 / 240 * d : null, 'g', 'kg');
      return big(base, base2, 'ml', 'l');
    }
    if (d) return big(base / 240 * d, base2 != null ? base2 / 240 * d : null, 'g', 'kg');
    if (tbase < 45) return spoons(base, base2, 'tbsp');
    return big(base, base2, 'ml', 'l');
  }

  if (sys === 'us') {
    if (u.t === 'v') return usVol(base, base2);
    if (unit === 'stick') return inUnit(base, base2, 'stick');
    if (u.m && d && base >= 25 && base / d * 240 >= 58 && USCUP.test(String(name || ''))) return usVol(base / d * 240, base2 != null ? base2 / d * 240 : null);
    return imperialW(base, base2);
  }

  // UK imperial
  if (u.t === 'w') return imperialW(base, base2);
  if (unit === 'tsp' || unit === 'tbsp') { if (tbase <= 60) return spoons(base, base2, unit); }
  if (d && !u.m) return imperialW(base / 240 * d, base2 != null ? base2 / 240 * d : null);
  if (tbase < 45) return spoons(base, base2, tbase < 15 ? 'tsp' : 'tbsp');
  if (tbase >= 568) return two(base / 568, base2 != null ? base2 / 568 : null, frac) + ' ' + (tbase / 568 > 1.05 ? 'pints' : 'pint');
  return two(base / 28.41, base2 != null ? base2 / 28.41 : null, x => String(Math.max(1, Math.round(x)))) + ' fl oz';
}
const USCUP = /flour|farine|m[aą]k|sugar|sucre|cuk[ri]|oats|rice|riz|ryż|cocoa|chips|quinoa|couscous|lentil|breadcrumb|nuts|almond|raisin|yogh?urt|honey|berries|spinach|peas|corn/i;
function spoons(a, b, unit) {
  const top = b != null ? b : a;
  if (unit === 'tsp' && top >= 15) unit = 'tbsp';
  if (unit === 'tbsp' && a < 7.4) unit = 'tsp';
  return inUnit(a, b, unit);
}
function usVol(a, b) {
  const top = b != null ? b : a;
  if (top < 14.5) return inUnit(a, b, 'tsp');
  if (top < 58) return inUnit(a, b, 'tbsp');
  if (top <= 1450) return inUnit(a, b, 'cup');
  return inUnit(a, b, 'quart');
}
function imperialW(a, b) {
  const top = b != null ? b : a;
  if (top >= 440) return two(a / 453.6, b != null ? b / 453.6 : null, frac) + ' lb';
  const z = x => x < 1 ? frac(x) : x < 5 ? frac(Math.round(x * 4) / 4) : x < 10 ? frac(Math.round(x * 2) / 2) : String(Math.round(x));
  return two(a / 28.35, b != null ? b / 28.35 : null, z) + ' oz';
}

/* ---------- temperature and length inside text ---------- */
const OVEN = {250:120,275:135,300:150,325:165,350:175,375:190,400:200,425:220,450:230,475:245,500:260};
const degC = f => { if (OVEN[f]) return OVEN[f]; const c = (f - 32) * 5 / 9; return f >= 212 ? Math.round(c / 5) * 5 : Math.round(c); };
const degF = c => { const f = c * 9 / 5 + 32; return c >= 100 ? Math.round(f / 25) * 25 : Math.round(f); };
const T = '(\\d{2,3})(?:\\s*(?:[-–—]|to|or)\\s*(\\d{2,3}))?\\s*(?:°|º|˚|degrees?\\s*|deg\\.?\\s*)?\\s*';
const FA = '(?:F(?:ahrenheit)?)(?![\\w])', CE = '(?:C(?:elsius|entigrade)?)(?![\\w])';
const FAN = '(?:\\s*\\(?\\s*(?:fan|convection)\\s*\\)?)?';
const RX_FC = new RegExp(T + FA + FAN + '\\s*(?:[/|,]|\\(|\\bor\\b|–|-)?\\s*' + T + CE + '(' + FAN + ')\\s*\\)?', 'gi');
const RX_CF = new RegExp(T + CE + '(' + FAN + ')\\s*(?:[/|,]|\\(|\\bor\\b|–|-)?\\s*' + T + FA + '\\s*\\)?', 'gi');
const RX_F = new RegExp(T + FA, 'gi'), RX_C = new RegExp(T + CE, 'gi');
function temps(s, sys) {
  const keep = [], wantC = sys === 'metric';
  const put = (a, b, u) => { keep.push(a + (b ? '–' + b : '') + '°' + u); return '\u0001' + (keep.length - 1) + '\u0002'; };
  const near = (f, c) => Math.abs((f - 32) * 5 / 9 - c) < 12;
  s = s.replace(RX_FC, (m, f1, f2, c1, c2, fan) => near(+f1, +c1) ? (wantC ? put(c1, c2, 'C') + (/\)/.test(m) && !/\(/.test(m) ? ')' : '') : put(f1, f2, 'F')) : m);
  s = s.replace(RX_CF, (m, c1, c2, fan, f1, f2) => near(+f1, +c1) ? (wantC ? put(c1, c2, 'C') : put(f1, f2, 'F')) : m);
  s = s.replace(RX_F, (m, a, b) => wantC ? put(degC(+a), b && degC(+b), 'C') : put(a, b, 'F'));
  s = s.replace(RX_C, (m, a, b) => wantC ? put(a, b, 'C') : put(degF(+a), b && degF(+b), 'F'));
  s = s.replace(/(\d{3})\s*(?:°|º|˚|degrees\b)(?!\s*[CF]\b)/gi, (m, a) => +a >= 275 && wantC ? put(degC(+a), null, 'C') : m);
  return s.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[i]);
}
function lengths(s, sys) {
  if (sys === 'metric') {
    const cm = x => { const c = x * 2.54; return c < 2 ? dec(Math.max(.3, c), 1) : c < 5 ? dec(Math.round(c * 2) / 2, 1) : String(Math.round(c)); };
    s = s.replace(new RegExp('(' + NUM + ')\\s*(?:"|”|-?inch(?:es)?)?\\s*[x×]\\s*(' + NUM + ')(\\s*[x×]\\s*(' + NUM + '))?\\s*-?\\s*(?:inch(?:es)?\\b|"|”)', 'gi'),
      (m, a, b, c, d) => cm(num(a)) + ' × ' + cm(num(b)) + (d ? ' × ' + cm(num(d)) : '') + ' cm');
    s = s.replace(new RegExp('(' + NUM + ')(?:' + SEP + '(' + NUM + '))?\\s*-?\\s*(?:inch(?:es)?\\b|”|"(?=[\\s,.;)]|$))(?:\\s*\\(\\s*[\\d.,]+\\s*cm\\s*\\))?', 'gi'),
      (m, a, b) => cm(num(a)) + (b ? '–' + cm(num(b)) : '') + ' cm');
  } else {
    s = s.replace(new RegExp('(' + NUM + ')(?:' + SEP + '(' + NUM + '))?\\s*-?\\s*cm\\b', 'gi'),
      (m, a, b) => { const f = x => frac(num(x) / 2.54); return f(a) + (b ? '–' + f(b) : '') + ' in'; });
  }
  return s;
}

/* ---------- ingredient lines ---------- */
const WORDN = {a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,half:.5,un:1,une:1,deux:2,trois:3,quatre:4,jeden:1,jedna:1,dwa:2,dwie:2,trzy:3};
const RX_LEAD = new RegExp('^\\s*(' + RANGE + ')\\s*(?:-\\s*)?(' + UNIT + END + '|T(?=\\s))?\\.?\\s*', 'i');
const RX_ANY = new RegExp('(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END, 'gi');
const RX_TRAIL = new RegExp('^(.*?[\\p{L})])(?:\\s*[:\\-–—]\\s*|\\s+)(' + RANGE + ')\\s*(' + UNIT + END + ')?\\.?\\s*$', 'iu');

function clean(s) { return String(s || '').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/\s+/g, ' ').trim(); }

/* {amount, name}. Amount and name are ready to show. */
function ingredient(raw, sys, factor) {
  factor = factor || 1;
  let s = clean(raw).replace(/^[-•·▪▢☐*–—✅➡️🔸🔹▫️◦‣]+\s*/u, '');
  if (!s) return {amount: '', name: ''};
  let m = s.match(RX_LEAD), a, b, unit = null, rest;

  if (!m) {
    const w = s.match(/^(a|an|one|two|three|four|five|six|half|une?|deux|trois|quatre|jeden|jedna|dwa|dwie|trzy)\s+(?=\S)/i);
    if (w && !/^a (few|little|bit|pinch|dash|handful|splash|drizzle|knob)/i.test(s)) {
      a = WORDN[w[1].toLowerCase()]; b = null; rest = s.slice(w[0].length).replace(/^(a|of)\s+/i, '');
      const um = rest.match(new RegExp('^(' + UNIT + ')' + END + '\\.?\\s*', 'i'));
      if (um) { unit = unitKey(um[1]); rest = rest.slice(um[0].length); }
    } else {
      const t = s.match(RX_TRAIL);
      if (t && !/\d\s*%/.test(s) && t[1].length < 60) {
        [a, b] = range(t[2]); unit = t[3] ? unitKey(t[3]) : null; rest = t[1].replace(/[:\-–—\s]+$/, '');
      } else return {amount: '', name: inline(s, sys, factor, true)};
    }
  } else {
    [a, b] = range(m[1]); rest = s.slice(m[0].length);
    if (/^%|^\s*(?:inch|cm\b|")/.test(rest) && !m[2]) return {amount: '', name: inline(s, sys, factor, false)};
    if (m[2]) unit = m[2] === 'T' ? 'tbsp' : unitKey(m[2]);
    // "2 x 400g tins": keep the pack size, scale the count
    const x = !unit && rest.match(/^[x×]\s*/i);
    if (x) return {amount: two(a * factor, b != null ? b * factor : null, frac) + ' ×', name: inline(rest.slice(x[0].length), sys, 1, true)};
  }
  if (!isFinite(a)) return {amount: '', name: s};

  rest = rest.replace(/^\(s\)\s*/i, '');
  if (unit) {
    // "1 cup plus 2 tablespoons", "1 tbsp + 1 tsp"
    const more = rest.match(new RegExp('^(?:plus|\\+|and|&)\\s*(' + NUM + ')\\s*(' + UNIT + ')' + END + '\\.?\\s*', 'i'));
    if (more && b == null) {
      const u2 = unitKey(more[2]);
      if (u2 && U[u2].t === U[unit].t) { a = (a * U[unit].f + num(more[1]) * U[u2].f) / U[unit].f; rest = rest.slice(more[0].length); }
    }
    // An amount the author already gives in another system: "1 cup (125 g) flour", "200g/7oz flour"
    const alt = rest.match(new RegExp('^(?:[/|]\\s*|\\(\\s*(?:about|approx\\.?|around|~|or)?\\s*)(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END + '\\.?\\s*([^)]*?)(?:\\)|(?=\\s))\\s*', 'i'));
    if (alt) {
      const u2 = unitKey(alt[2]), junk = (alt[3] || '').trim(), par = /^\(/.test(alt[0]);
      if (u2 && !/each|per/i.test(junk)) {
        rest = rest.slice(alt[0].length);
        const metricNow = !!U[unit].m, metricAlt = !!U[u2].m;
        const small = (unit === 'tsp' || unit === 'tbsp') && (b || a) * U[unit].f * factor <= 60; // spoons stay spoons
        if (small) ; else if (sys === 'metric' ? (metricAlt && !metricNow) : (metricNow && !metricAlt)) { [a, b] = range(alt[1]); unit = u2; }
        if (par && junk && !/^[/;,]/.test(junk) && !/\d/.test(junk)) rest = rest + ' (' + junk + ')';
      }
    }
  }
  rest = rest.replace(/^(?:of|de|d['’]|du|des)\s*(?=\S)/i, m => /^(of|du|des|de)\s/i.test(m) || /['’]/.test(m) ? '' : m).trim();
  const sizes = inline(rest, sys, 1, true, rest); // sizes such as "(14-ounce) can" are converted, never scaled
  if (unit) return {amount: convert(a, b, unit, rest, sys, factor), name: sizes};
  return {amount: two(a * factor, b != null ? b * factor : null, frac), name: sizes};
}

/* Convert every measured amount that appears inside running text. */
function inline(s, sys, factor, scaleBare, whole) {
  s = lengths(temps(s, sys), sys);
  // "8 oz (225 g)" inside text: keep only the wanted one
  s = s.replace(new RegExp('(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END + '\\.?\\s*(?:/\\s*|\\(\\s*)(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END + '\\.?\\s*(\\))?', 'gi'),
    (m, n1, u1, n2, u2, p) => {
      const k1 = unitKey(u1), k2 = unitKey(u2);
      if (!k1 || !k2 || !!U[k1].m === !!U[k2].m) return m;
      const first = sys === 'metric' ? !!U[k1].m : !U[k1].m;
      return first ? n1 + ' ' + u1 + (p ? '' : ' ') : n2 + ' ' + u2 + (p ? '' : ' ');
    });
  let hit = false;
  s = s.replace(RX_ANY, (m, n, u, off, all) => {
    if (/[\d.,/⁄]$/.test(all.slice(0, off))) return m;
    const k = unitKey(u); if (!k || (k === 'cup' && TIN.test(all.slice(off + m.length)))) return m;
    const [a, b] = range(n); if (!isFinite(a)) return m;
    hit = true;
    const after = all.slice(off + m.length, off + m.length + 45);
    const nm = nearFood(after);
    return convert(a, b, k, density(nm) == null && whole ? whole : nm, sys, factor);
  });
  if (!hit && scaleBare && factor !== 1) {
    s = s.replace(new RegExp('^((?:zest|juice|rind|peel|jus|sok|zeste)\\b.*?)(' + RANGE + ')(?=\\s)', 'i'), (m, p, n) => { const [a, b] = range(n); return p + two(a * factor, b != null ? b * factor : null, frac); });
  }
  return s;
}

const TIN = /^\W*(?:(?:of|in)\s+)?(?:(?:an?|the|your)\s+)?(?:[\w-]+\s+){0,2}(?:muffin|cupcake|popover)\b/i; // a 12-cup muffin tin is not a volume
const nearFood = t => t.replace(/^\.?\s*(of\s+)?(the\s+)?/i, '').split(/[.,;:()]|\b(?:and|with|to|into|in|then|over|until|et|dans|avec|oraz|z|i)\b/i)[0].split(/\s+/).slice(0, 5).join(' ');
/* A cooking step: convert units; scale an amount only when it clearly belongs to a listed ingredient. */
function step(text, sys, factor, foods) {
  factor = factor || 1;
  let s = lengths(temps(clean(text), sys), sys);
  s = s.replace(new RegExp('(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END + '\\.?\\s*\\(\\s*(' + RANGE + ')\\s*-?\\s*(' + UNIT + ')' + END + '\\.?\\s*\\)', 'gi'),
    (m, n1, u1, n2, u2) => {
      const k1 = unitKey(u1), k2 = unitKey(u2);
      if (!k1 || !k2 || !!U[k1].m === !!U[k2].m) return m;
      return (sys === 'metric' ? !!U[k1].m : !U[k1].m) ? n1 + ' ' + u1 : n2 + ' ' + u2;
    });
  return s.replace(RX_ANY, (m, n, u, off, all) => {
    if (/[\d.,/⁄]$/.test(all.slice(0, off))) return m;
    const k = unitKey(u); if (!k || (k === 'cup' && TIN.test(all.slice(off + m.length)))) return m;
    const [a, b] = range(n); if (!isFinite(a)) return m;
    const near = nearFood(all.slice(off + m.length));
    const each = /\b(each|per|apiece|portions?|balls?|pieces?)\b/i.test(near);
    let f = 1;
    if (factor !== 1 && !each) { const w = tokens(near); if (w.some(x => foods && foods.has(x))) f = factor; }
    return convert(a, b, k, near, sys, f);
  });
}

/* ---------- ingredient matching ---------- */
const SYN = [
  ['stock','broth','bouillon','bulion','bulionu'],  ['chicken','poulet','kurczak','kurczaka'],['beef','boeuf','bœuf','wołowina','wołowiny','wołowe'],['lamb','agneau','jagnięcina','mutton'],['turkey','dinde','indyk','indyka'],['fish','poisson','ryba'],['salmon','saumon','łosoś','łososia'],['tuna','thon','tuńczyk','tuńczyka'],['shrimp','prawn','crevette','krewetki','krewetka','krewetek'],['cod','cabillaud','dorsz','dorsza'],
  ['egg','oeuf','œuf','jajko','jajka','jajo','jaja','jajek'],['milk','lait','mleko','mleka'],['butter','beurre','masło','masła'],['cream','crème','creme','śmietana','śmietany','śmietanka','śmietanki'],['cheese','fromage','ser','sera'],['yogurt','yoghurt','yaourt','jogurt','jogurtu'],['parmesan','parmigiano','parmezan','parmezanu'],
  ['onion','oignon','cebula','cebuli','cebule'],['garlic','ail','czosnek','czosnku'],['tomato','tomate','pomidor','pomidory','pomidorów','pomidora'],['potato','pommeterre','ziemniak','ziemniaki','ziemniaków'],['carrot','carotte','marchew','marchewka','marchewki','marchwi'],['zucchini','courgette','cukinia','cukinii','cukinie'],['eggplant','aubergine','bakłażan','bakłażana'],['cucumber','concombre','ogórek','ogórka','ogórki'],['pepper','poivron','papryka','papryki','capsicum'],['spinach','épinard','epinard','szpinak','szpinaku'],['mushroom','champignon','pieczarka','pieczarki','pieczarek'],['cabbage','chou','kapusta','kapusty'],['broccoli','brocoli','brokuł','brokuły','brokuła'],['cauliflower','choufleur','kalafior','kalafiora'],['leek','poireau','por','pora'],['celery','céleri','seler','selera'],['lettuce','laitue','sałata','sałaty'],['arugula','rocket','roquette','rukola','rukoli'],['pumpkin','citrouille','potiron','dynia','dyni'],['beet','beetroot','betterave','burak','buraki','buraków'],['corn','maïs','mais','kukurydza','kukurydzy','sweetcorn'],['pea','petitpois','groszek','groszku'],
  ['chickpea','garbanzo','poischiche','ciecierzyca','ciecierzycy'],['lentil','lentille','soczewica','soczewicy'],['bean','haricot','fasola','fasoli'],['rice','riz','ryż','ryżu'],['pasta','spaghetti','penne','fusilli','macaroni','linguine','fettuccine','rigatoni','tagliatelle','pâte','makaron','makaronu','farfalle','orecchiette','conchiglie'],['flour','farine','mąka','mąki'],['bread','pain','chleb','chleba'],['oat','avoine','owsiane','owsianych'],['couscous','kuskus'],['semolina','semoule','semolino','kaszamanna'],
  ['sugar','sucre','cukier','cukru'],['honey','miel','miód','miodu'],['salt','sel','sól','soli'],['oil','huile','olej','oleju','oliwa','oliwy'],['vinegar','vinaigre','ocet','octu'],['water','eau','woda','wody'],['yeast','levure','drożdże','drożdży'],
  ['lemon','citron','cytryna','cytryny'],['lime','limonka','limonki'],['orange','pomarańcza','pomarańczy'],['apple','pomme','jabłko','jabłka','jabłek'],['banana','banane','banan','banany','banana'],['strawberry','fraise','truskawka','truskawki','truskawek'],['raisin','rodzynki','rodzynek'],['date','datte','daktyle','daktyli'],['almond','amande','migdał','migdały','migdałów'],['walnut','noix','orzechwłoski','orzechy','orzechów'],['avocado','avocat','awokado'],['olive','oliwki','oliwek'],
  ['cilantro','coriander','coriandre','kolendra','kolendry'],['parsley','persil','pietruszka','pietruszki','natka','natki'],['mint','menthe','mięta','mięty'],['basil','basilic','bazylia','bazylii'],['cumin','kmin','kminu'],['cinnamon','cannelle','cynamon','cynamonu'],['ginger','gingembre','imbir','imbiru'],['turmeric','curcuma','kurkuma','kurkumy'],['paprika'],['chocolate','chocolat','czekolada','czekolady'],['cocoa','cacao','kakao'],['scallion','springonion','greenonion','szczypiorek','szczypiorku']
];
const SMAP = {}; SYN.forEach(g => g.forEach(w => { SMAP[w] = g[0]; }));
const PHRASE = [[/spring onions?|green onions?/g,'scallion'],[/pommes? de terre/g,'potato'],[/pois chiches?/g,'chickpea'],[/petits? pois/g,'pea'],[/choux?[- ]fleurs?/g,'cauliflower'],[/chick peas?/g,'chickpea'],[/kasza manna/g,'semolina'],[/peanut butter/g,'peanutbutter'],[/coconut milk/g,'coconutmilk'],[/lait de coco/g,'coconutmilk'],[/mlek\w+ kokosow\w+/g,'coconutmilk'],[/(chicken|beef|vegetable|veggie|fish) (stock|broth|bouillon)/g,'stock'],[/bouillon de \S+/g,'stock'],[/black pepper|white pepper|ground pepper|peppercorns?|poivre|pieprz\w*/g,'blackpepper'],[/salt (?:and|&) pepper/g,'salt blackpepper'],[/cream cheese/g,'creamcheese'],[/sweet potato(?:es)?/g,'sweetpotato'],[/tomato (paste|puree|concentrate)/g,'tomatopaste'],[/soy sauce/g,'soysauce'],[/baking powder|levure chimique|proszk\w+ do pieczenia/g,'bakingpowder'],[/baking soda|bicarbonate of soda/g,'bakingsoda'],[/corn ?starch|corn ?flour|ma[iï]zena/g,'cornstarch'],[/olive oil|huile d.olive|oliw[ay] z oliwek/g,'oil'],[/sour cream/g,'sourcream'],[/bread ?crumbs?/g,'breadcrumb'],[/buttermilk/g,'buttermilk'],[/butternut( squash)?/g,'butternut']];
const STOP = new Set('a an the of and or with without in for to at into from plus more about each per such as if you like your on optional taste needed garnish serving serve room temperature fresh freshly dried dry ground grated chopped finely roughly coarsely thinly thickly sliced diced minced crushed peeled seeded cored halved quartered cubed cut pieces piece packed melted softened cold warm hot boiling cooked uncooked raw large medium small big extra virgin light dark low high full fat free sodium reduced unsalted salted plain all purpose allpurpose self raising rising whole organic good quality store bought homemade boneless skinless skin bone lean clove cloves can cans tin tins jar pack package packet bunch handful pinch dash sprig sprigs stalk stalks stick sticks slice slices head heads leaf leaves cup cups tbsp tsp tablespoon tablespoons teaspoon teaspoons oz ounce ounces lb lbs pound pounds gram grams kg ml l g cl dl de du des la le les un une et ou au aux en pour frais fraîche haché hachée i z ze na do lub świeży świeża świeże posiekana posiekany drobno łyżka łyżki łyżeczka łyżeczki szklanka szklanki ząbek ząbki sztuka sztuki drained rinsed divided thawed frozen shredded beaten zest juice powder seeds seed white red green yellow black brown baby young ripe virginolive kosher sea fine coarse granulated caster heaped level approx approximately lightly toasted roasted pitted stoned trimmed removed washed'.split(' '));
function stem(w) {
  if (SMAP[w]) return SMAP[w];
  let t = w;
  if (/ies$/.test(w) && w.length > 4) t = w.slice(0, -3) + 'y';
  else if (/(oes|shes|ches|sses|xes)$/.test(w)) t = w.slice(0, -2);
  else if (/s$/.test(w) && !/ss$|us$|is$/.test(w) && w.length > 3) t = w.slice(0, -1);
  return SMAP[t] || t;
}
function tokens(s) {
  s = ' ' + String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/['’]/g, ' ');
  for (const [rx, to] of PHRASE) s = s.replace(rx, ' ' + to + ' ');
  return [...new Set(s.split(/[^\p{L}]+/u).filter(w => w.length > 1 && !STOP.has(w)).map(stem).filter(w => !STOP.has(w)))];
}
const STAPLE = new Set(['salt','blackpepper','water','oil','sugar','ice']);
const isHead = s => /[:：]\s*$/.test(s) && !/\d/.test(s) || /^#/.test(s);
/* Words that identify the food on an ingredient line (the text before the first comma). */
function food(raw) {
  const n = ingredient(raw, 'metric', 1).name;
  const t = tokens(n.split(/[,;]| - | – /)[0]);
  if (t.length) return t;
  const u = tokens(n); return u.length ? u : tokens(n.replace(/[()]/g, ' '));
}
const DERIV = new Set('oil vinegar stock sauce soysauce milk flour butter syrup extract paste starch broth cream noodle wine jam cracker chip tortilla'.split(' '));
function matchLine(raw, pantry) { // pantry: [[tokens], ...]
  const t = food(raw); if (!t.length) return null;
  const last = t[t.length - 1]; if (DERIV.has(last)) pantry = pantry.filter(p => p.includes(last)); // rice is not rice vinegar
  const opts = /\bor\b|\bou\b|\blub\b/i.test(raw) ? 1 : 0;
  return pantry.some(p => p.length && (p.every(w => t.includes(w)) || (opts && p.some(w => t.includes(w))))) ;
}
function matchRecipe(rec, pantryNames, basics) {
  const pantry = pantryNames.map(tokens).filter(p => p.length), have = [], missing = []; let staples = 0;
  for (const raw of rec.ingredients) {
    if (isHead(raw)) continue;
    const t = food(raw); if (!t.length) continue;
    const opt = /optional|facultatif|opcjonalnie|to serve|for garnish/i.test(raw);
    if (matchLine(raw, pantry)) have.push(raw);
    else if (basics && t.every(w => STAPLE.has(w))) staples++;
    else if (!opt) missing.push(raw);
  }
  const total = have.length + missing.length;
  return {have, missing, total, score: total ? have.length / total : 0};
}

root.Units = {num, range, ingredient, step, convert, density, tokens, food, matchRecipe, isHead, clean, frac, temps, unitKey, RX: {NUM, RANGE, UNIT, END}};
})(typeof window !== 'undefined' ? window : globalThis);
