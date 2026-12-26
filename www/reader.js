/* Eat Well: turns a web page or a social-media caption into a recipe */
(function (root) {
'use strict';
const {RANGE, UNIT, END} = Units.RX;

/* ---------- text helpers ---------- */
const box = document.createElement('textarea');
function decode(s) { s = String(s); for (let i = 0; i < 2 && /&[#\w]+;/.test(s); i++) { box.innerHTML = s.replace(/</g, '&lt;'); s = box.value; } return s; }
function plain(s) {
  if (s == null) return '';
  if (Array.isArray(s)) s = s[0];
  if (typeof s === 'object') s = s['@value'] || s.text || s.name || '';
  return Units.clean(decode(decode(String(s)).replace(/<br\s*\/?>/gi, ' ').replace(/<[a-z/!][^>]*>/gi, ' '))).replace(/\s+([,.;:!?])(?=\s|$)/g, '$1');
}
function lines(s) {
  return decode(decode(String(s || '')).replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, '\n').replace(/<[a-z/!][^>]*>/gi, ' '))
    .split(/\n+/).map(Units.clean).filter(Boolean);
}
const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];

/* ---------- shared shaping ---------- */
function servings(y) {
  const list = arr(y).map(plain).filter(Boolean).sort((a, b) => b.length - a.length);
  for (const s of list) {
    const m = s.match(/(\d+)(?:\s*(?:-|–|to|à|do)\s*(\d+))?/);
    if (!m) continue;
    const n = +m[1]; if (!n || n > 200) continue;
    let label = 'servings';
    const w = s.replace(/^.*?\d+(?:\s*(?:-|–|to|à|do)\s*\d+)?\s*/, '').toLowerCase().match(/^(?:(?:large|small|medium|mini|big|thick|thin)\s+)?(cookies?|muffins?|pancakes?|slices?|pieces?|cupcakes?|rolls?|buns?|loaf|loaves|bars?|balls?|waffles?|crepes?|crêpes?|tacos?|burgers?|scones?|brownies?|biscuits?|patties|wraps?|jars?|pizzas?|doughnuts?|donuts?|sztuk\w*|pi[eè]ces?|parts?)\b/);
    if (w) { label = w[1]; if (n === 1 && /^(loaf|pizza|jar)/.test(label)) return {n: 1, label}; if (n > 1 && !/s$|ves$|ies$|sztuk/.test(label)) label += 's'; }
    else if (/\b(cm|inch|ml|cups?|g|kg|lb|oz)\b/i.test(s)) continue;
    return {n, label};
  }
  return null;
}
function minutes(d) {
  d = plain(d); if (!d) return null;
  let m = d.match(/P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?)?/i);
  if (m && (m[1] || m[2] || m[3])) return Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) || null;
  m = d.match(/(?:(\d+)\s*h\w*)?\s*(?:(\d+)\s*m)?/i);
  return m && (m[1] || m[2]) ? (+m[1] || 0) * 60 + (+m[2] || 0) : null;
}
const FLUFF = /\b(subscribe|follow (me|us|for|@)|link in (my |the )?bio|affiliate|sponsored|leave a (comment|review|rating)|let me know in the|tag (me|us)|newsletter|save this (post|recipe|reel|video)|share this|comment below|see (the )?video|watch the video|click here|jump to|pin (this|it) for|rate this recipe|did you make this)\b/i;
const FILLER = /^(enjoy|bon app[ée]tit|serve and enjoy|smacznego|that'?s it|and you'?re done|yum+|voil[àa]|happy cooking)[\s!.♥️❤️😋🤤]*$/iu;
const splitSent = s => (s.match(/[^.!?]+(?:[.!?]+(?=\s+[\p{Lu}\d"“(])|[.!?]*$)|[^.!?]+[.!?]+/gu) || [s]).reduce((o, x) => {
  // do not split inside "approx. 5" or "3.5"
  if (o.length && /(?:\d|\b(?:approx|tbsp|tsp|oz|min|mins|no|vs|e\.g|i\.e|env|ok|lb))\.$/i.test(o[o.length - 1]) && !/^\s+\p{Lu}/u.test(x)) o[o.length - 1] += x; else o.push(x); return o; }, []).map(s => s.trim()).filter(Boolean);

/* Short, readable steps: numbering, chatter and promotion removed; long paragraphs split. */
function tidySteps(steps) {
  const out = [];
  if (steps.length === 1 && splitSent(steps[0]).length > 2) steps = splitSent(steps[0]);
  for (let s of steps) {
    s = Units.clean(s);
    if (/^#/.test(s)) { out.push(s); continue; }
    s = s.replace(/^(?:step|étape|etape|krok)\s*\d+\s*[:.)\-–]?\s*/i, '').replace(/^\(?\d{1,2}\s*[.):\-–]\s*(?=\D)/, '').replace(/^\d{1,2}️⃣\s*/u, '').replace(/^[•▪▢☐*–—\-✅👉➡️]+\s*/u, '')
         .replace(/\s*\((?:see|as (?:shown|seen)|refer)[^)]*\)/gi, '').replace(/\s*\((?:note|notes|tip)\s*\d*\)/gi, '').replace(/\[[^\]]{0,3}\]/g, '').trim();
    if (!s || FILLER.test(s)) continue;
    let parts = splitSent(s).filter(p => !FLUFF.test(p) && !FILLER.test(p));
    if (!parts.length) continue;
    if (parts.join(' ').length <= 230) { out.push(parts.join(' ')); continue; }
    let cur = '';
    for (const p of parts) { if (cur && (cur + ' ' + p).length > 190) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; }
    if (cur) out.push(cur);
  }
  return out.filter((x, i) => x !== out[i - 1] && !(x[0] === '#' && (i === out.length - 1 || (out[i + 1] || '')[0] === '#')));
}
function tidyIngredients(list) {
  const out = [];
  for (let s of list) {
    s = Units.clean(s).replace(/^[-•·▪▢☐*–—✅👉➡️🔸🔹▫️◦‣]+\s*/u, '').replace(/\s*\(\s*(?:note|see note)[^)]*\)/gi, '').replace(/\(\s*,\s*/g, '(').replace(/\(\s*\)/g, '').replace(/\s+,/g, ',').replace(/\({2,}/g, '(').replace(/\){2,}/g, ')').replace(/\(([^()]*)\(([^()]*)\)?,?([^()]*)\)/g, '($1$2$3)').replace(/[*†]+$/g, '').replace(/,\s*$/, '').trim();
    if (!s || s.length > 260 || (FLUFF.test(s) && !/\d/.test(s))) continue;
    out.push(s);
  }
  return out;
}
function shape(r) {
  const calm = t => t.length > 5 && t === t.toUpperCase() && /\p{Lu}{3}/u.test(t) ? t[0] + t.slice(1).toLowerCase() : t;
  const o = {title: calm(plain(r.title)).replace(/\s*[|–-]\s*(recipe|recette|przepis)\s*$/i, '').slice(0, 120), desc: plain(r.desc).slice(0, 400), image: r.image || '', servings: r.servings ? r.servings.n : null, unit: r.servings ? r.servings.label : 'servings',
    minutes: r.minutes || null, kcal: r.kcal || null, cuisine: plain(r.cuisine).split(/[,/]/)[0].slice(0, 24), type: plain(r.type).slice(0, 40), rating: r.rating || null,
    ingredients: tidyIngredients(r.ingredients || []), steps: tidySteps(r.steps || []), raw: r.raw || ''};
  return o;
}
const good = r => r && r.ingredients.length >= 2 && r.steps.length >= 1;

/* ---------- 1. structured data ---------- */
function looseJSON(t) {
  t = t.trim().replace(/^<!--|-->$/g, '').replace(/^\s*\/\/\s*<!\[CDATA\[|\/\/\s*\]\]>\s*$/g, '').replace(/^\s*\/\*.*?\*\/|\/\*.*?\*\/\s*$/g, '').replace(/;\s*$/, '');
  const tries = [t, t.replace(/[\u0000-\u001f]+/g, ' '), t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1'), t.replace(/[\u0000-\u001f]+/g, ' ').replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/,\s*([}\]])/g, '$1')];
  for (const x of tries) { try { return JSON.parse(x); } catch (e) {} }
  return null;
}
const isType = (o, rx) => arr(o['@type']).some(t => rx.test(String(t)));
function findRecipes(o, out, depth) {
  if (!o || typeof o !== 'object' || depth > 9) return out;
  if (Array.isArray(o)) { o.forEach(x => findRecipes(x, out, depth + 1)); return out; }
  if (isType(o, /(^|\/|:)Recipe$/i)) out.push(o);
  for (const k in o) if (typeof o[k] === 'object') findRecipes(o[k], out, depth + 1);
  return out;
}
function stepsOf(x, depth) {
  if (x == null || depth > 6) return [];
  if (typeof x === 'string') {
    let l = lines(x);
    if (l.length === 1) {
      const n = l[0].split(/\s+(?=(?:step\s*)?\d{1,2}\s*[.)]\s+\p{Lu})/iu);
      if (n.length > 2) l = n;
    }
    return l;
  }
  if (Array.isArray(x)) return x.flatMap(y => stepsOf(y, depth + 1));
  if (isType(x, /HowToSection/i) || (x.itemListElement && !x.text)) {
    const inner = stepsOf(x.itemListElement || x.steps, depth + 1), h = plain(x.name);
    return (h && inner.length && isType(x, /HowToSection/i) && h.length < 60 ? ['# ' + h.replace(/[:\s]+$/, '')] : []).concat(inner);
  }
  const t = x.text || x.description || x.name || '';
  return t ? stepsOf(typeof t === 'string' ? t : plain(t), depth + 1) : [];
}
function imageOf(x, base) {
  for (const i of arr(x)) {
    const u = typeof i === 'string' ? i : i && (i.url || i.contentUrl || i['@id'] || i.thumbnailUrl);
    const s = Array.isArray(u) ? u[0] : u;
    if (s && typeof s === 'string' && !/^data:/.test(s)) { try { return new URL(decode(s), base).href; } catch (e) {} }
  }
  return '';
}
function fromLD(o, base) {
  const ings = arr(o.recipeIngredient || o.ingredients).flatMap(x => typeof x === 'string' ? (arr(o.recipeIngredient || o.ingredients).length === 1 ? lines(x) : [plain(x)]) : Array.isArray(x) ? x.map(plain) : [plain(x)]).filter(Boolean);
  const cal = o.nutrition && plain(o.nutrition.calories).replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kj)?/i);
  const rt = o.aggregateRating && parseFloat(plain(o.aggregateRating.ratingValue).replace(',', '.'));
  return shape({title: o.name || o.headline, desc: o.description, image: imageOf(o.image, base) || imageOf(o.thumbnailUrl, base), servings: servings(o.recipeYield || o.yield),
    minutes: minutes(o.totalTime) || ((minutes(o.prepTime) || 0) + (minutes(o.cookTime) || 0)) || null, kcal: cal && !cal[2] && +cal[1] > 0 ? Math.round(+cal[1]) : null,
    cuisine: o.recipeCuisine, type: arr(o.recipeCategory).map(plain).join(', '), rating: rt > 0 && rt <= 5 ? Math.round(rt * 10) / 10 : null, ingredients: ings, steps: stepsOf(o.recipeInstructions, 0)});
}

/* ---------- 2. page markup ---------- */
const txt = e => plain(e.textContent);
const meta = (doc, ...names) => { for (const n of names) { const e = doc.querySelector('meta[property="' + n + '"],meta[name="' + n + '"]'); const c = e && e.getAttribute('content'); if (c && c.trim()) return decode(c).trim(); } return ''; };
function pageBits(doc, base) {
  const h1 = doc.querySelector('h1');
  return {title: (h1 && txt(h1)) || meta(doc, 'og:title', 'twitter:title') || plain(doc.title), desc: meta(doc, 'og:description', 'description'), image: imageOf(meta(doc, 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'), base)};
}
function fromMicrodata(doc, base) {
  const q = (n) => [...doc.querySelectorAll('[itemprop~="' + n + '"]')];
  const val = e => e ? (e.getAttribute('content') || e.getAttribute('datetime') || e.textContent) : '';
  const ing = q('recipeIngredient').concat(q('ingredients')).map(txt).filter(Boolean);
  const st = q('recipeInstructions').filter(e => !e.parentElement.closest('[itemprop~="recipeInstructions"]')).flatMap(e => { const li = [...e.querySelectorAll('li,p')].filter(x => !x.querySelector('li,p')); return li.length ? li.map(txt) : lines(e.innerHTML); });
  if (ing.length < 2 || !st.length) return null;
  const b = pageBits(doc, base);
  return shape({...b, servings: servings(val(q('recipeYield')[0])), minutes: minutes(val(q('totalTime')[0])), ingredients: uniq(ing), steps: st});
}
const CLS = [['.wprm-recipe-ingredient', '.wprm-recipe-instruction-text'], ['.tasty-recipes-ingredients li', '.tasty-recipes-instructions li'], ['.mv-create-ingredients li', '.mv-create-instructions li'], ['.mv-create-ingredients li', '.mv-create-hands li'], ['.easyrecipe .ingredient', '.easyrecipe .instruction'], ['.recipe-ingredients li', '.recipe-instructions li'], ['.ingredients li', '.instructions li'], ['.ingredients li', '.directions li'], ['.ingredients li', '.method li'], ['[class*="ingredient" i] li', '[class*="instruction" i] li'], ['[class*="ingredient" i] li', '[class*="direction" i] li'], ['[class*="ingredient" i] li', '[class*="method" i] li'], ['[class*="ingredient" i] li', '[class*="preparation" i] li'], ['[class*="ingredient" i] li', '[class*="step" i] p'], ['[class*="skladnik" i] li', '[class*="przygotowan" i] li']];
function fromClasses(doc, base) {
  for (const [a, b] of CLS) {
    const get = s => { const l = [...doc.querySelectorAll(s)]; return uniq(l.filter(e => !l.some(o => o !== e && e.contains(o))).map(txt).filter(x => x && x.length > 1)); };
    const i = get(a), s = get(b);
    if (i.length >= 2 && i.length < 80 && s.length && s.length < 60) return shape({...pageBits(doc, base), servings: servings((doc.querySelector('.wprm-recipe-servings,[class*="serving" i],[class*="yield" i]') || {}).textContent), ingredients: i, steps: s});
  }
  return null;
}
const H_ING = /^[^\p{L}]*(?:(?:the|les|main|recipe|lista|składniki na .{1,20})\s+)?(?:ingredients?(?:\s+list)?|ingr[ée]dients?|składniki|skladniki|zutaten|ingredientes|ingredienti|what you(?:['’]ll)? need|you(?:['’]ll| will)? need|المكونات|المقادير|مقادير|مكونات)(?=[^\p{L}]|$)/iu;
const H_STEP = /^[^\p{L}]*(?:(?:the|cooking|recipe|les)\s+)?(?:instructions?|directions?|method|preparation|pr[ée]paration|[ée]tapes|steps?|how to(?: make(?: it)?)?|recette|r[ée]alisation|przygotowanie|wykonanie|sposób (?:przygotowania|wykonania)|procedure|zubereitung|preparación|elaboración|preparazione|procedimento|طريقة(?: التحضير| العمل)?|التحضير|الطريقة)(?=[^\p{L}]|$)/iu;
const H_STOP = /^[^\p{L}]*(?:notes?|tips?|nutrition\w*|nutritional .*|macros?|storage|video|comments?|related|you may also|more recipes|faq|frequently|equipment|astuces?|conseils|wskazówki|valeurs|wartości|calories|per serving|did you make)(?=[^\p{L}]|$)/iu;
function fromHeadings(doc, base) {
  const root = doc.querySelector('article,main,[role=main]') || doc.body; if (!root) return null;
  const nodes = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,strong,b,dt,td')].filter(e => !e.closest('nav,footer,header,aside,form,script,style'));
  let mode = 0; const ing = [], st = [];
  for (const e of nodes) {
    const t = txt(e); if (!t) continue;
    const head = /^H\d$/.test(e.tagName) || (t.length < 45 && /^(STRONG|B|P|DT)$/.test(e.tagName));
    if (head && t.length < 60) {
      if (H_ING.test(t)) { if (ing.length > 2) { if (st.length) break; } mode = 1; continue; }
      if (H_STEP.test(t) && ing.length) { mode = 2; continue; }
      if (mode && (H_STOP.test(t) || (/^H[1-3]$/.test(e.tagName) && mode === 2 && st.length))) { if (st.length) break; mode = 0; continue; }
    }
    if (/^(STRONG|B|H\d)$/.test(e.tagName)) continue;
    if (e.querySelector('li,p')) continue;
    if (mode === 1 && (e.tagName === 'LI' || e.tagName === 'TD' || (e.tagName === 'P' && t.length < 160))) e.tagName === 'P' ? ing.push(...lines(e.innerHTML)) : ing.push(t);
    if (mode === 2 && (e.tagName === 'LI' || e.tagName === 'P') && t.length > 8) st.push(...(e.tagName === 'P' ? lines(e.innerHTML) : [t]));
  }
  if (ing.length < 2 || !st.length || ing.length > 70) return null;
  return shape({...pageBits(doc, base), ingredients: uniq(ing), steps: st});
}

/* Last resort: the list that looks most like amounts, then the cooking sentences after it. */
function fromGuess(doc, base) {
  const all = [...(doc.body || doc).querySelectorAll('ul,ol,p,div,table,section')].filter(e => !e.closest('nav,footer,aside,form'));
  let best = null;
  for (const e of all) {
    let l;
    if (/^(UL|OL)$/.test(e.tagName)) l = [...e.children].map(txt); else if (e.tagName === 'TABLE') l = [...e.querySelectorAll('tr')].map(txt);
    else if (e.tagName === 'P') { if (!e.querySelector('br')) continue; l = lines(e.innerHTML); }
    else { const k = [...e.children]; if (k.length < 3 || k.length > 60) continue; l = k.map(txt); if (k.filter(x => x.querySelector('ul,ol')).length > 1) continue; }
    l = l.filter(x => x && x.length < 160); if (l.length < 3 || l.length > 60) continue;
    const hits = l.filter(x => RX_AMT.test(x) && !/^\d+\s*(minutes?|mins?|hours?|comments?|reviews?|\/)/i.test(x)).length;
    if (hits < 3 || hits / l.length < .5) continue;
    if (!best || hits > best.hits) best = {e, l, hits};
  }
  if (!best) return null;
  const ing = [...best.l]; let last = best.e; const st = [];
  for (const e of [...(doc.body || doc).querySelectorAll('ul,ol,p,li,h2,h3,h4')]) {
    if (!(best.e.compareDocumentPosition(e) & 4) || best.e.contains(e) || e.closest('footer,aside,form,nav')) continue;
    const t = txt(e); if (!t) continue;
    if (/^H\d$/.test(e.tagName)) { if (st.length > 1 && !H_STEP.test(t) && !/step|for the/i.test(t)) break; continue; }
    if (/^(UL|OL)$/.test(e.tagName)) { const l = [...e.children].map(txt); if (!st.length && l.length > 1 && l.filter(x => RX_AMT.test(x)).length / l.length > .6 && l.length < 40) ing.push(...l); continue; }
    if (e.querySelector('p,li')) continue;
    if (ing.includes(t)) continue;
    const parts = e.tagName === 'P' ? lines(e.innerHTML) : [t];
    for (const x of parts) { const b = x.replace(/^\(?\d{1,2}\s*[.):]\s*/, ''); if (b.length > 18 && (VERB.test(b) || (e.tagName === 'LI' && e.parentElement.tagName === 'OL') || (st.length && b.length > 60))) st.push(x); }
    if (st.length > 30) break;
  }
  return st.length ? shape({...pageBits(doc, base), ingredients: uniq(ing), steps: uniq(st)}) : null;
}

/* ---------- 3. captions and pasted text ---------- */
const EMO = /[\p{Extended_Pictographic}\u{FE0F}\u{20E3}\u{1F3FB}-\u{1F3FF}\u200d]+/gu;
const VERB = /^(?:then\s+|next,?\s+|now\s+|finally,?\s+|first,?\s+|once\s|when\s|in an?\s|meanwhile|while\s|after\s|to (?:make|serve)|dans\s|faites|faire|ajoute[rz]|m[ée]lange[rz]|coupe[rz]|verse[rz]|laisse[rz]|enfourne[rz]|pr[ée]chauffe[rz]|dodaj|wymieszaj|pokr[oó]j|piecz|gotuj|smaż|zalej|podawaj|rozgrzej|add|bake|beat|blend|boil|bring|brown|brush|chop|coat|combine|cook|cover|cream|cut|divide|drain|drizzle|fill|flip|fold|form|fry|garnish|grate|grease|grill|heat|knead|layer|leave|let|line|lower|make|marinate|mash|melt|mince|mix|peel|place|pop|pour|preheat|prepare|press|put|reduce|refrigerate|remove|repeat|rest|return|rinse|roast|roll|saut[ée]|scoop|sear|season|serve|set|shape|simmer|slice|soak|spoon|spread|sprinkle|squeeze|steam|stir|strain|stuff|take|toast|top|toss|transfer|turn|use|wash|whisk|wrap)\b/i;
const RX_AMT = new RegExp('^\\s*[-•·*▪️✅👉🔸🔹]*\\s*(?:' + RANGE + '\\s*(?:x\\s*)?(?:' + UNIT + END + '|[\\p{L}(])|(?:a|an|one|two|half|une?|a few|some|handful|pinch|bunch|splash|drizzle)\\s+\\p{L})', 'iu');
const RX_INAMT = new RegExp(RANGE + '\\s*(?:' + UNIT + ')' + END, 'i');

function fromText(text, extra) {
  extra = extra || {};
  let s = decode(String(text || '')).replace(/\r/g, '\n').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/[\u00a0\u2009\u202f]/g, ' ');
  const raw = s.trim();
  s = s.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, '$1').replace(/https?:\/\/\S+/g, ' ');
  if ((s.match(/\n/g) || []).length < 4) { // captions often arrive on a single line
    s = s.replace(/([^\n\p{L}])((?:you(?:['’]ll)? (?:will )?need|what you need|ingr[ée]dients?|składniki|instructions?|directions?|method|pr[ée]paration|przygotowanie|wykonanie|steps|[ée]tapes|المقادير|المكونات|الطريقة|طريقة التحضير)\s*[:：\-–(])/giu, '$1\n$2\n')
         .replace(/\s+[•▪▢☐✅👉🔸🔹▫◦‣·]\uFE0F?\s*/gu, '\n').replace(/\s+[-–—]\s+(?=(?:\d|[½¼¾⅓⅔]|\p{L}))/gu, '\n')
         .replace(/\s+(?=\d{1,2}\s*[.)]\s+\p{L})/gu, '\n').replace(/\s*(\d)\uFE0F?\u20E3\s*/gu, '\n$1. ').replace(/\s+(?=step\s*\d+\b)/gi, '\n')
         .replace(/\s+(?=(?:notes?|tips?|nutrition|macros)\s*[:：])/gi, '\n');
  }
  let L = s.split('\n').map(x => Units.clean(x.replace(/^(\s*)(\d)\uFE0F?\u20E3/u, '$1$2. ').replace(EMO, ' '))).filter(x => /[\p{L}\p{N}]/u.test(x));
  let mode = 0, title = '', desc = '', srv = null, mins = null, seenI = false, seenS = false; const ing = [], st = [], un = [];
  const hasI = L.some(l => H_ING.test(l) && l.length < 200), hasS = L.some(l => H_STEP.test(l));
  for (let l of L) {
    let m;
    if (!srv && l.length < 90 && (m = l.match(/(?:serves?|servings?|makes|yields?|portions?|personnes?|pour|porcj\w*|dla)\s*[:\-–]?\s*(?:about\s*)?(\d{1,2})\b|\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*(?:servings?|portions?|people|personnes?|porcj\w*|osób|osoby)/i))) {
      srv = {n: +(m[1] || m[2]), label: 'servings'};
      const w = l.match(/makes\s*(?:about\s*)?\d+\s+(\p{L}+s)\b/iu); if (w && !/servings|portions|people/i.test(w[1])) srv.label = w[1].toLowerCase();
      if (l.replace(m[0], '').replace(/[^\p{L}]/gu, '').length < 8) continue;
    }
    if (!mins && l.length < 70 && (m = l.match(/(?:total|cook(?:ing)?|prep|ready in|temps|czas)[^\d]{0,20}(\d+)\s*(h|hours?|min\w*)/i))) { mins = /^h/i.test(m[2]) ? m[1] * 60 : +m[1]; if (l.length < 40 && mode !== 2) continue; }
    if ((m = l.match(/^title\s*:\s*(.+)/i))) { title = m[1]; continue; }
    if (H_ING.test(l)) { mode = 1; seenI = true; let r = l.replace(H_ING, '').replace(/^[^\p{L}\p{N}½¼¾⅓⅔(]+/u, '');
      const run = (r.match(/,/g) || []).length > 1 && r.match(/^(.*?[\p{L})])\.\s+(\p{Lu}.*)$/u); if (run) { r = run[1]; st.push(...splitSent(run[2])); mode = 2; }
      if (r.length > 25 && /,/.test(r)) ing.push(...r.split(/,\s*(?![^(]*\))/)); else if (/\d/.test(r) && RX_AMT.test(r)) ing.push(r); continue; }
    if (H_STEP.test(l) && (l.length < 40 || /^[^:]{0,30}[:：]/.test(l)) && (seenI || ing.length || !hasI)) { mode = 2; seenS = true; const r = l.replace(H_STEP, '').replace(/^[^\p{L}\p{N}]+/u, ''); if (r.length > 12 && !/^(?:it|this|make)\b.{0,20}$/i.test(r)) st.push(...splitSent(r)); continue; }
    if (H_STOP.test(l) && mode) { mode = 3; continue; }
    if (mode === 3) continue;
    const numbered = /^\(?\d{1,2}\s*[.)]\s*\p{L}/u.test(l) || /^step\s*\d/i.test(l);
    if (mode === 1) {
      const run = (l.match(/,/g) || []).length > 1 && l.length > 60 && l.match(/^(.*?[\p{L})])[.!]\s+(\p{Lu}.*)$/u);
      if (run && run[1].split(',').length > 2) { ing.push(...run[1].split(/,\s*(?![^(]*\))/)); st.push(...splitSent(run[2])); mode = 2; continue; }
      if (!hasS && (numbered && !RX_AMT.test(l.replace(/^\(?\d{1,2}\s*[.)]\s*/, '')) && l.length > 20 || (VERB.test(l) && l.length > 28))) { mode = 2; st.push(l); continue; }
      if (l.length > 130 && !/^\d/.test(l) && !hasS) { mode = 2; st.push(...splitSent(l)); continue; }
      const parts = l.split(/\s*[,;]\s*(?=(?:\d|[½¼¾⅓⅔]))/); ing.push(...(parts.length > 2 ? parts : [l])); continue;
    }
    if (mode === 2) { if (FLUFF.test(l)) continue; st.push(...(numbered ? [l] : l.length > 200 ? splitSent(l) : [l])); continue; }
    un.push(l);
  }
  // No headings: decide line by line
  if (!ing.length || !st.length) {
    const rest = [];
    for (const l of un) {
      const numbered = /^\(?\d{1,2}\s*[.)]\s*\p{L}/u.test(l), body = l.replace(/^\(?\d{1,2}\s*[.)]\s*/, '');
      if (!ing.length || !seenI) if (!numbered && !VERB.test(l) && l.length < 95 && RX_AMT.test(l) && !/\b(minutes?|mins?|hours?|ingredients?|ways|recipes?|days?)\b/i.test(l)) { ing.push(l); continue; }
      if (!seenS && ((numbered && l.length > 14) || (VERB.test(body) && l.length > 18))) { st.push(...(l.length > 200 ? splitSent(l) : [l])); continue; }
      rest.push(l);
    }
    un.length = 0; un.push(...rest);
  }
  if (!title) {
    const c = un.find(l => l.replace(/[^\p{L}]/gu, '').length > 3 && !FLUFF.test(l)) || extra.title || '';
    title = splitSent(c)[0] || c;
    title = title.replace(/^(?:recipe|recette|przepis)\s*[:\-–]\s*/i, '').replace(/\s*(?:recipe|recette|przepis)\s*[:!.]*$/i, '').replace(/[\s:!.–-]+$/, '');
    if (title.length > 72) title = title.slice(0, 72).replace(/\s+\S*$/, '') + '…';
  }
  desc = un.filter(l => !l.startsWith(title.replace('…', '')) && !FLUFF.test(l) && l.length > 15).slice(0, 2).join(' ');
  return shape({title: title || extra.title || 'New recipe', desc, image: extra.image, servings: srv, minutes: mins, ingredients: ing, steps: st, raw});
}

/* ---------- links ---------- */
function linkIn(s) { const m = String(s || '').match(/https?:\/\/[^\s<>"']+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|fr|pl|co|uk|io|ma|be|es|it|de|ca|tv|me|blog|recipes|food|kitchen)\/[^\s<>"']+/i); if (!m) return ''; let u = m[0].replace(/[).,;!]+$/, ''); if (!/^https?:/i.test(u)) u = 'https://' + u; return u.replace(/^http:/i, 'https:'); }
function kind(u) {
  let h = ''; try { h = new URL(u).hostname.replace(/^(www|m|vm|vt)\./, ''); } catch (e) { return ''; }
  if (/(^|\.)instagram\.com$|^instagr\.am$/.test(h)) return 'instagram';
  if (/(^|\.)tiktok\.com$/.test(h)) return 'tiktok';
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return 'youtube';
  if (/(^|\.)(facebook\.com|fb\.watch)$/.test(h)) return 'facebook';
  if (/(^|\.)pinterest\.|^pin\.it$/.test(h)) return 'pinterest';
  return 'web';
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const igCode = u => (String(u).match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)/i) || [])[1] || '';

/* ---------- social pages ---------- */
function unesc(s) { try { return JSON.parse('"' + s.replace(/\n/g, '\\n') + '"'); } catch (e) { return ''; } }
function jsonStrings(html, rx) { // every JSON string value that follows a key pattern, escaped once or twice
  const out = []; let m; const v = '"((?:[^"\\\\]|\\\\.)*)"';
  const a = new RegExp(rx + '\\s*' + v, 'g'); while ((m = a.exec(html))) out.push(unesc(m[1]));
  if (html.includes('\\"')) { const b = new RegExp(rx.replace(/"/g, '\\\\"') + '\\s*\\\\"((?:(?!\\\\")[^]|\\\\\\\\\\\\")*?)\\\\"', 'g'); while ((m = b.exec(html))) out.push(unesc(unesc(m[1]) || '')); }
  return out.filter(Boolean);
}
const longest = a => a.filter(Boolean).sort((x, y) => y.length - x.length)[0] || '';
const links = l => uniq(l.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)).map(u => u.replace(/^http:/, 'https:')));
/* TikTok lists several qualities. Plain H.264 first, and the lightest one that still shows on-screen text. */
function ttMedia(v) {
  const b = arr(v.bitrateInfo).filter(x => x && x.PlayAddr).map(x => ({u: arr(x.PlayAddr.UrlList), old: !/h265|bytevc|hevc/i.test(x.CodecType || ''), h: Math.min(+x.PlayAddr.Width || 9e3, +x.PlayAddr.Height || 9e3), z: +x.PlayAddr.DataSize || 9e9}))
    .sort((x, y) => (y.old - x.old) || ((y.h >= 540) - (x.h >= 540)) || x.z - y.z);
  return b.flatMap(x => x.u.slice(0, 2)).concat(arr(v.playAddr).map(x => x && x.src || x), v.downloadAddr);
}
function ytId(u) { return (String(u).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/) || [])[1] || ''; }
function social(html, url, k) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); let cap = [], img = '', sub = '', media = [], photos = [], seconds = 0;
  if (k === 'instagram') {
    const c = doc.querySelector('.Caption');
    if (c) { c.querySelectorAll('.CaptionUsername,.CaptionComments,script,style').forEach(e => e.remove()); cap.push(lines(c.innerHTML).join('\n')); }
    cap.push(...jsonStrings(html, '"edge_media_to_caption":\\s*\\{\\s*"edges":\\s*\\[\\s*\\{\\s*"node":\\s*\\{[^{}]*?"text":'), ...jsonStrings(html, '"caption":\\s*\\{[^{}]*?"text":'));
    const od = meta(doc, 'og:description', 'description'), ot = meta(doc, 'og:title');
    for (const t of [od, ot]) { const m = t.match(/:\s*[“"]([^]*)[”"]\s*\.?\s*$/); if (m) cap.push(m[1]); }
    const i = doc.querySelector('img.EmbeddedMediaImage,.EmbeddedMedia img');
    img = (i && i.getAttribute('src')) || longest(jsonStrings(html, '"display_url":').slice(0, 1)) || meta(doc, 'og:image');
    media.push(...jsonStrings(html, '"video_versions":\\s*\\[\\s*\\{[^{}]*?"url":'), ...jsonStrings(html, '"video_url":'), meta(doc, 'og:video', 'og:video:secure_url'));
    if (/"carousel_media"|edge_sidecar_to_children/.test(html)) photos.push(...jsonStrings(html, '"image_versions2":\\s*\\{\\s*"candidates":\\s*\\[\\s*\\{[^{}]*?"url":'), ...jsonStrings(html, '"display_url":'));
  } else if (k === 'tiktok') {
    const s = doc.querySelector('#__UNIVERSAL_DATA_FOR_REHYDRATION__,#SIGI_STATE'); let d = null;
    if (s) d = looseJSON(s.textContent);
    if (d) {
      const walk = (o, n) => { if (!o || typeof o !== 'object' || n > 9) return; if (typeof o.desc === 'string' && (o.video || o.imagePost || o.author)) { cap.push(o.desc); if (Array.isArray(o.contents)) cap.push(o.contents.map(c => c.desc || '').join('\n')); if (o.video) { img = img || o.video.originCover || o.video.cover || ''; seconds = seconds || +o.video.duration || 0; media.push(...ttMedia(o.video)); if (o.imagePost) photos.push(...arr(o.imagePost.images).map(x => x && x.imageURL && arr(x.imageURL.urlList)[0]));  const l = arr(o.video.subtitleInfos).filter(x => x.Url && /vtt/i.test(x.Format || 'vtt')); const e = l.find(x => x.Source === 'ASR') || l[0]; if (e) sub = e.Url; } } for (const key in o) walk(o[key], n + 1); };
      walk(d, 0);
    }
    img = img || meta(doc, 'og:image'); cap.push(meta(doc, 'og:description', 'description'));
  } else if (k === 'youtube') {
    cap.push(...jsonStrings(html, '"shortDescription":'), meta(doc, 'og:description')); seconds = +jsonStrings(html, '"lengthSeconds":')[0] || 0; img = meta(doc, 'og:image');
  } else { cap.push(meta(doc, 'og:description', 'description')); img = meta(doc, 'og:image'); }
  return {caption: longest(cap), image: img ? imageOf(img, url) : '', title: meta(doc, 'og:title'), transcriptUrl: sub, media: links(media), photos: links(photos).slice(0, 12), seconds};
}
function transcript(vtt) { return uniq(String(vtt || '').split(/\n/).map(x => x.trim()).filter(x => x && !/^WEBVTT|-->|^\d+$|^NOTE/.test(x))).join(' '); }

/* ---------- whole page ---------- */
function fromPage(html, url) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const bits = pageBits(doc, url), found = [];
  doc.querySelectorAll('script[type*="ld+json" i]').forEach(s => { const j = looseJSON(s.textContent); if (j) findRecipes(j, [], 0).forEach(o => found.push(fromLD(o, url))); });
  found.sort((a, b) => (good(b) - good(a)) || (b.ingredients.length + b.steps.length) - (a.ingredients.length + a.steps.length));
  let r = found[0];
  if (!good(r)) for (const f of [fromMicrodata, fromClasses, fromHeadings, fromGuess]) {
    let x = null; try { x = f(doc, url); } catch (e) {}
    if (good(x)) { r = r ? {...r, ingredients: r.ingredients.length >= 2 ? r.ingredients : x.ingredients, steps: r.steps.length ? r.steps : x.steps, servings: r.servings || x.servings, title: r.title || x.title, image: r.image || x.image} : x; break; }
  }
  if (r) { r.title = r.title || bits.title; r.image = r.image || bits.image; if (!r.desc) r.desc = bits.desc.slice(0, 400); }
  return {recipe: r || null, ok: good(r), bits};
}

root.Reader = {fromPage, fromText, fromLD, social, transcript, linkIn, kind, host, igCode, ytId, good, shape, servings, minutes, tidySteps, tidyIngredients, looseJSON};
})(window);
