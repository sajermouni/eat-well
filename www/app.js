/* Eat Well: screens */
(function () {
'use strict';
const N = window.Android, {icon, doodle} = Art, $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- saved data ---------- */
const FRESH = {v: 1, seen: false, settings: {units: 'metric', name: '', face: '', awake: true, basics: true, lang: 'same', models: []},
  cats: [['Breakfast','egg'],['Lunch','bowl'],['Dinner','fish'],['Desserts','cake'],['Snacks','carrot']].map((c, i) => ({id: 'c' + (i + 1), name: c[0], icon: c[1]})), recipes: [], pantry: []};
let S = load();
function load() {
  let o = null; try { o = JSON.parse(N.load() || 'null'); } catch (e) {}
  return adopt(o);
}
function adopt(o) {
  const f = JSON.parse(JSON.stringify(FRESH)); if (!o || typeof o !== 'object') return f;
  // A backup can come from anywhere, so nothing is taken over without checking what it is.
  const list = (x, d) => Array.isArray(x) ? x : d, text = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', num = (x, m) => typeof x === 'number' && x > 0 && x <= m ? x : null;
  const id = x => typeof x === 'string' && /^[a-z0-9]{1,40}$/.test(x) ? x : '', pic = x => typeof x === 'string' && /^[a-z0-9]{1,40}\.jpg$/.test(x) ? x : '', texts = (x, n) => list(x, []).filter(y => typeof y === 'string').slice(0, 1000).map(y => y.slice(0, n));
  const s = o.settings && typeof o.settings === 'object' ? o.settings : {}, t = f.settings;
  if (['metric', 'us', 'uk'].includes(s.units)) t.units = s.units;
  if (['same', 'en', 'fr'].includes(s.lang)) t.lang = s.lang;
  for (const k of ['awake', 'basics']) if (typeof s[k] === 'boolean') t[k] = s[k];
  t.name = text(s.name, 24); t.face = pic(s.face); t.models = texts(s.models, 60);
  const cats = Array.isArray(o.cats) ? o.cats.filter(c => c && id(c.id) && typeof c.name === 'string').map(c => ({id: c.id, name: c.name.slice(0, 24), icon: Art.names.includes(c.icon) ? c.icon : 'bowl'})) : f.cats;
  const recipes = list(o.recipes, []).filter(r => r && id(r.id) && Array.isArray(r.ingredients) && Array.isArray(r.steps)).map(r => ({id: r.id, added: num(r.added, 9e15) || 0, title: text(r.title, 400) || 'Recipe', desc: text(r.desc, 4000), image: pic(r.image),
    servings: num(r.servings, 200), portion: num(r.portion, 200), unit: text(r.unit, 30) || 'servings', minutes: num(r.minutes, 1e5), kcal: num(r.kcal, 1e5), rating: num(r.rating, 5), cuisine: text(r.cuisine, 40), type: text(r.type, 60), url: /^https?:\/\//i.test(r.url) ? text(r.url, 2000) : '',
    src: text(r.src, 10), noAmount: texts(r.noAmount, 2000), cats: list(r.cats, []).filter(id), ingredients: texts(r.ingredients, 2000), steps: texts(r.steps, 8000)}));
  return {v: 1, seen: !!o.seen, settings: t, cats, pantry: texts(o.pantry, 40), recipes};
}
function save() { if (!N.save(JSON.stringify(S))) toast('Could not save. Is your phone storage full?'); }

/* ---------- phone calls that answer later ---------- */
const waiting = {};
const ask = (fn, ...a) => new Promise(ok => { const id = uid(); waiting[id] = ok; N[fn](id, ...a); });
function done(id) { const w = waiting[id]; delete waiting[id]; let o = {}; try { o = JSON.parse(N.take(id)); } catch (e) {} if (w) w(o); }

/* ---------- moving around ---------- */
let V = {name: 'home'}, past = [], F = {cat: '', q: ''}, job = 0;
const TABS = ['home', 'kitchen'];
function go(v, replace) {
  if (typeof v === 'string') v = {name: v};
  if (!replace) { V.y = window.scrollY; if (TABS.includes(v.name) && TABS.includes(V.name)) past = []; else past.push(V); }
  V = v; draw(); window.scrollTo(0, 0);
}
function home() { past = []; V = {name: 'home'}; draw(); window.scrollTo(0, 0); }
function back() {
  if (!$('#sheet').hidden) { closeSheet(); return true; }
  if (V.name === 'hello') { if (V.n) { V.n--; draw(); return true; } return false; }
  if (V.name === 'wait') job++;
  if (V.name === 'recipe' && V.draft) { leaveDraft(); return true; }
  if (V.name === 'edit' && V.isNew && !V.fromDraft) dropPic(V.r.image);
  if (past.length) { V = past.pop(); while (V.name === 'wait' && past.length) V = past.pop(); draw(); window.scrollTo(0, V.y || 0); return true; }
  if (V.name !== 'home') { home(); return true; }
  return false;
}
function leaveDraft() {
  sheet('<h2>Leave without saving?</h2><p>This recipe has not been saved yet.</p><div class="row"><button class="btn l" data-a="nosheet">Keep it open</button><button class="btn del" data-a="discard">Discard</button></div>');
}
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2800); }
function sheet(html) { $('#sheet').innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>'; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

/* ---------- small pieces ---------- */
const rec = id => S.recipes.find(r => r.id === id);
const cat = id => S.cats.find(c => c.id === id);
const catsOf = r => (r.cats || []).map(cat).filter(Boolean);
const art = r => { const c = catsOf(r)[0]; return doodle(c ? c.icon : 'bowl'); };
const dish = (r, cls) => '<div class="dish ' + (cls || '') + '">' + (r.image ? '<img alt="" src="img/' + esc(r.image) + '">' : art(r)) + '</div>';
const time = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '') : m + ' min';
const head = (t, extra) => '<div class="head"><button class="ib" data-a="back" aria-label="Back">' + icon('back') + '</button><h1>' + esc(t) + '</h1>' + (extra || '') + '</div>';
const from = r => ({instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', pinterest: 'Pinterest'}[Reader.kind(r.url || '')] || Reader.host(r.url || ''));
const dropPic = n => { if (n && !S.recipes.some(r => r.image === n) && S.settings.face !== n) N.dropPhoto(n); };
const count = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const SYS = {metric: ['Metric', 'Grams, millilitres, centimetres and °C'], us: ['US', 'Cups, ounces, pounds, inches and °F'], uk: ['Imperial (UK)', 'Ounces, pounds, fluid ounces, pints and °F']};

/* ---------- screens ---------- */
const X = {};
X.hello = () => {
  const P = ['<h2><em>Paste</em> a link, get the recipe.</h2><p>Websites, TikTok, Instagram and YouTube. The ingredients come first, then the steps.</p>',
             '<h2><em>Your</em> measures, <em>your</em> portions.</h2><p>Everything is converted to metric and scaled to the people at your table.</p>',
             '<h1><em>Save</em> it.<br><em>Find</em> it.<br><em>Cook</em> it.</h1>'], n = V.n || 0;
  return '<div class="hello"><div class="doodles">' + Art.field() + '</div><div class="say">' + P[n] + '</div><div class="foot"><div class="dots" aria-label="Page ' + (n + 1) + ' of 3">' + [0,1,2].map(i => '<i class="' + (i === n ? 'on' : '') + '"></i>').join('') + '</div><button class="go" data-a="hello" aria-label="' + (n < 2 ? 'Next' : 'Start') + '">' + icon('next') + '</button></div></div>';
};
function found() {
  const q = F.q.trim().toLowerCase();
  return S.recipes.filter(r => (!F.cat || (r.cats || []).includes(F.cat)) && (!q || q.split(/\s+/).every(w => (r.title + ' ' + r.ingredients.join(' ') + ' ' + catsOf(r).map(c => c.name).join(' ') + ' ' + (r.cuisine || '')).toLowerCase().includes(w))));
}
function cards() {
  const L = found();
  if (!S.recipes.length) return '<div class="none"><div class="dish">' + doodle('bowl') + '</div><h3>Your recipe box is empty</h3><p>Paste a link from a website, TikTok, Instagram or YouTube and it will show up here.</p><button class="btn" data-a="add">Add my first recipe</button></div>';
  if (!L.length) return '<div class="none"><h3>' + (F.q ? 'Nothing matches “' + esc(F.q) + '”' : 'No recipes in ' + esc((cat(F.cat) || {}).name) + ' yet') + '</h3><p>' + (F.q ? 'Try one ingredient or a word from the title.' : 'Open a recipe and tap its green label to put it here.') + '</p></div>';
  return '<div class="cards">' + L.map(r => {
    const c = catsOf(r)[0], n = r.ingredients.filter(i => !Units.isHead(i)).length;
    const f = r.kcal ? [icon('flame'), r.kcal + ' kcal'] : r.minutes ? [icon('clock'), time(r.minutes)] : null;
    return '<button class="card" data-a="open" data-v="' + r.id + '"><span class="tag">' + esc(c ? c.name : 'No category') + '</span>' + dish(r, 'ph') + '<h3>' + esc(r.title) + '</h3><div class="b"><p>' + esc(r.desc || count(n, 'ingredient') + (from(r) ? ' · ' + from(r) : '')) + '</p>' + (f ? '<span class="m">' + f[0] + f[1] + '</span>' : '') + '</div></button>';
  }).join('') + '</div>';
}
X.home = () => {
  const s = S.settings;
  return '<div class="page"><div class="top"><button class="face" data-a="go" data-v="settings" aria-label="Settings">' + (s.face ? '<img alt="" src="img/' + esc(s.face) + '">' : esc((s.name || 'E')[0].toUpperCase())) + '</button><h1>Hello' + esc(s.name ? ' ' + s.name : '') + ' 👋</h1><button class="ib" data-a="menu" aria-label="Menu">' + icon('menu') + '</button></div>' +
    '<div class="find"><input id="q" type="search" enterkeyhint="search" placeholder="Search my recipes" aria-label="Search my recipes" value="' + esc(F.q) + '"><button class="sq" data-a="search" aria-label="Search">' + icon('search') + '</button></div>' +
    '<div class="h"><h2>Food category</h2><button class="link" data-a="go" data-v="cats">Edit</button></div><div class="cats">' +
    S.cats.map(c => { const r = S.recipes.find(r => r.image && (r.cats || [])[0] === c.id); return '<button class="cat" data-a="cat" data-v="' + c.id + '" aria-pressed="' + (F.cat === c.id) + '"><span class="o">' + (r ? '<img alt="" src="img/' + esc(r.image) + '">' : doodle(c.icon)) + '</span><span>' + esc(c.name) + '</span></button>'; }).join('') +
    '<button class="cat" data-a="newcat"><span class="o" style="box-shadow:none;border:1.5px dashed #9AA79E;background:#fff">' + icon('plus') + '</span><span>New</span></button></div><div id="list">' + cards() + '</div></div>';
};

function outline(title) {
  const t = title.length > 34 ? title.slice(0, 34).replace(/\s+\S*$/, '') : title, w = Math.min(window.innerWidth, 640) - 28, long = Math.max(...t.split(/\s+/).map(x => x.length));
  const px = Math.max(22, Math.min(58, w / (long * .74), t.length <= 14 ? w / (t.length * .74) : 2 * w / ((t.length + 5) * .74)));
  return '<div class="out" aria-hidden="true" style="font-size:' + px.toFixed(1) + 'px;max-height:' + (px * 2.06).toFixed(1) + 'px">' + esc(t) + '</div>';
}
const base = r => r.servings || 4;
const portion = r => r.portion || base(r);
function body(r) {
  const k = portion(r) / base(r), sys = S.settings.units, on = V.on || (V.on = {}), foods = new Set(r.ingredients.flatMap(Units.food));
  const big = Units.frac(portion(r)) + ' ' + (portion(r) === 1 ? (r.unit || 'servings').replace(/s$/, '') : r.unit || 'servings');
  let h = '<div class="portion"><div class="r"><div><h2>Portions</h2><small>' + (r.servings ? 'Original recipe: ' + r.servings + ' ' + esc(r.unit || 'servings') : 'No number in the original') + '</small></div><div class="stepper"><button data-a="less" aria-label="Fewer"' + (portion(r) <= 1 ? ' disabled' : '') + '>' + icon('minus') + '</button><button data-a="more1" aria-label="More">' + icon('plus') + '</button></div></div>' +
    '<div style="margin-top:14px"><small>Cooking for</small><div class="big">' + esc(big) + '</div></div><div class="r three"><button class="ghost" data-a="mult" data-v=".5">Half</button><button class="ghost" data-a="mult" data-v="1">Reset</button><button class="ghost" data-a="mult" data-v="2">Double</button></div></div>';
  if (!r.servings) h += '<div class="note warn">The original does not say how many it serves, so this assumes 4. <button class="link" style="color:inherit" data-a="setbase">Set the real number</button></div>';
  if (r.src === 'caption' && V.draft) h += '<div class="note warn">' + (N.hasKey() ? 'The video could not be opened, so this comes from the caption.' : 'This comes from the caption. <button class="link" style="color:inherit" data-a="go" data-v="reader">Turn on the video reader</button> to use the video itself.') + '</div>';
  if ((r.noAmount || []).some(x => r.ingredients.includes(x))) h += '<div class="note warn">The video gives no amount for: ' + esc(r.noAmount.filter(x => r.ingredients.includes(x)).join(', ')) + '.</div>';
  if (V.draft && V.again) h += '<div class="note">An AI wrote this from the video and it can make mistakes. Check it before you cook, above all for allergens and cooking times. <button class="link" style="color:inherit" data-a="careful">Something missing? Watch again more carefully</button></div>';
  h += '<h2 class="sec">Ingredients <span>' + SYS[sys][0] + '</span></h2><ul class="ing">' + r.ingredients.map((raw, i) => {
    if (Units.isHead(raw)) return '<li class="sub">' + esc(raw.replace(/^#\s*/, '').replace(/[:：]\s*$/, '')) + '</li>';
    const x = Units.ingredient(raw, sys, k), nm = x.amount ? x.name : x.name.replace(/^./, c => c.toUpperCase());
    return '<li><button class="' + (x.amount ? '' : 'na') + '" data-a="tick" data-v="i' + i + '" aria-pressed="' + !!on['i' + i] + '"><span class="tick">' + icon('check') + '</span>' + (x.amount ? '<b>' + esc(x.amount) + '</b>' : '') + '<span>' + esc(nm) + '</span></button></li>'; }).join('') + '</ul>';
  if (k !== 1) h += '<div class="note">Cooking times and pan sizes stay as written. Check a little earlier for a smaller batch and later for a bigger one.</div>';
  let n = 0; const real = r.steps.filter(s => s[0] !== '#').length;
  h += '<h2 class="sec">Steps <span>' + (real ? count(real, 'step') : '') + '</span></h2>' + (real ? '' : '<p class="miss">No steps saved. Tap the menu and choose Edit to add them.</p>') + '<ol class="steps">' + r.steps.map((s, i) => s[0] === '#' ? '<li class="sub">' + esc(s.replace(/^#\s*/, '')) + '</li>' : '<li><button data-a="tick" data-v="s' + i + '" aria-pressed="' + !!on['s' + i] + '"><i>' + (++n) + '</i><span>' + esc(Units.step(s, sys, k, foods)) + '</span></button></li>').join('') + '</ol>';
  return h;
}
X.recipe = () => {
  const r = V.draft || rec(V.id); if (!r) return X.home();
  const c = catsOf(r), long = (r.desc || '').length > 120, src = from(r);
  return '<div class="rec"' + (V.draft ? ' style="padding-bottom:20px"' : '') + '><div class="nav"><button class="ib" data-a="back" aria-label="Back">' + icon('back') + '</button>' + (V.draft ? '<button class="ib" data-a="editdraft" aria-label="Edit">' + icon('edit') + '</button>' : '<button class="ib" data-a="recmenu" aria-label="Recipe options">' + icon('more') + '</button>') + '</div>' +
    '<div class="hero"><div class="k">' + esc(r.cuisine || (c[0] ? c[0].name : src) || 'Recipe') + '</div>' + outline(r.title) + dish(r) + '</div>' +
    '<div class="paper"><div class="tt"><h1>' + esc(r.title) + '</h1>' + (V.draft ? '' : '<button class="tag" data-a="pickcat">' + esc(c.length ? c[0].name + (c.length > 1 ? ' +' + (c.length - 1) : '') : 'Add category') + '</button>') + '</div>' +
    (r.desc ? '<p class="desc">' + esc(long && !V.all ? r.desc.slice(0, 110).replace(/\s+\S*$/, '') + '… ' : r.desc) + (long && !V.all ? '<button data-a="readmore">Read More</button>' : '') + '</p>' : '') +
    '<div class="facts">' + (r.rating ? '<span class="stars" aria-label="Rated ' + r.rating + ' out of 5 on the original page">' + [1,2,3,4,5].map(i => icon('star', i <= Math.round(r.rating) ? 'on' : '')).join('') + '<b>' + r.rating.toFixed(1) + '</b></span>' : '') + (r.minutes ? '<span class="m">' + icon('clock') + time(r.minutes) + '</span>' : '') + (r.kcal ? '<span class="m">' + icon('flame') + r.kcal + ' kcal</span>' : '') + '</div>' +
    '<div id="body">' + body(r) + '</div>' + (r.url ? '<button class="wide" data-a="orig"><span>Open on ' + esc(src) + '</span><span>' + icon('next') + '</span></button>' : '') + '</div></div>' +
    (V.draft ? '<div class="savebar"><div class="chips">' + catChips(r.cats) + '</div><button class="btn g w" data-a="savedraft">Save recipe</button></div>' : '');
};
const catChips = on => S.cats.map(c => '<button class="chip" data-a="chipcat" data-v="' + c.id + '" aria-pressed="' + (on || []).includes(c.id) + '">' + esc(c.name) + '</button>').join('') + '<button class="chip dash" data-a="newcat">' + icon('plus') + 'New</button>';

X.add = () => '<div class="page">' + head('Add a recipe') + '<label class="f" for="url" style="margin-top:0">Recipe link<small>From a website, TikTok, Instagram or YouTube</small></label><input class="in" id="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" enterkeyhint="go" placeholder="https://" value="' + esc(V.url || '') + '">' +
  '<div class="row" style="margin-top:14px"><button class="btn l" data-a="paste">' + icon('paste') + 'Paste</button><button class="btn" data-a="read">Read recipe</button></div>' + (V.err ? '<div class="note warn" role="alert">' + esc(V.err) + '</div>' : '') +
  '<div class="note"><b>Quicker:</b> in Instagram, TikTok, YouTube or Chrome, tap Share and choose Eat Well. The recipe opens here by itself.</div>' + (N.hasKey() ? '' : '<div class="note warn">To read the recipe from the video itself, <button class="link" style="color:inherit" data-a="go" data-v="reader">turn on the video reader</button></div>') +
  '<h2 class="sec">Other ways</h2><button class="act" data-a="pickvideo">' + icon('film') + 'Use a video saved on my phone</button><button class="act" data-a="go" data-v="text">' + icon('paste') + 'Paste the recipe text or a caption</button><button class="act" data-a="blank">' + icon('edit') + 'Type it in myself</button></div>';
X.wait = () => '<div class="page">' + head('') + '<div class="wait"><div class="dish">' + doodle('onion') + '</div><h2>Reading your recipe</h2><p id="say" aria-live="polite">' + esc(V.say || 'Opening the page…') + '</p></div></div>';
X.stuck = () => {
  const d = V.d, social = Reader.kind(d.url) !== 'web', b = (a, t, c) => '<button class="btn ' + (c || 'l') + ' w" data-a="' + a + '">' + t + '</button>';
  const why = d.error || (d.why === 'nokey' ? 'This recipe is in the video, not in the caption. The video reader can watch it for you, but it is not switched on yet.' : d.why === 'novideo' ? 'The video could not be opened from here. Open the page, play it for a few seconds, then press Get recipe. You can also save the video to your phone and use that.' : d.why === 'norecipe' ? 'The video was watched to the end, but it does not show a recipe.' :
    d.offline ? 'This page did not open. Check your internet connection, or open the page below.' : social ? 'There is no full recipe in this post.' : 'The page opened, but there was no full recipe to read. Some sites ask for a tap or a sign-in first.');
  const text = b('stucktext', d.text ? 'Use the caption text' : 'Paste the text instead'), keep = d.url ? b('stucksave', 'Save the photo and link for now') : '';
  const L = d.why === 'nokey' ? b('go" data-v="reader', 'Turn on the video reader', 'g') + b('gemapp', 'Use the free Gemini app') + text + keep :
    d.why === 'novideo' ? b('browse', 'Open the page and play it', 'g') + b('pickvideo', 'Use a video saved on my phone') + text + keep :
    d.again ? b('retry', 'Try again', 'g') + b('gemapp', 'Use the free Gemini app') + text + keep : (d.url ? b('browse', 'Open the page here and get it', 'g') : '') + text + keep;
  return '<div class="page">' + head('Not quite there') + (d.image || d.title ? '<div class="pic"><div class="dish">' + (d.image ? '<img alt="" src="img/' + esc(d.image) + '">' : doodle('bowl')) + '</div><h2 style="font-size:20px">' + esc(d.title || '') + '</h2></div>' : '') + '<div class="note warn">' + esc(why) + '</div><div style="display:grid;gap:12px;margin-top:22px">' + L + '</div></div>';
};
X.reader = () => { const on = N.hasKey(), s = S.settings;
  return '<div class="page">' + head('Video reader') + '<p class="desc" style="margin:0 0 6px">Google’s Gemini watches the video and listens to it, then writes the recipe: what is said, the text on screen and what goes in the pan.</p>' +
    (on ? '<div class="note"><b>The video reader is on.</b> TikTok, Instagram and YouTube links are now read from the video.</div><label class="f">Write the recipe in</label><div class="chips">' + [['same','Same as the video'],['en','English'],['fr','French']].map(x => '<button class="chip" data-a="lang" data-v="' + x[0] + '" aria-pressed="' + (s.lang === x[0]) + '">' + x[1] + '</button>').join('') + '</div><button class="btn del w" style="margin-top:30px" data-a="dropkey">Turn off and delete my key</button>' :
    '<ol class="how"><li><b>Open Google AI Studio</b> and sign in with your Google account.<button class="btn l" data-a="studio">Open AI Studio</button></li><li><b>Switch on billing.</b> Google asks for this in Europe. You top up at least 5 US dollars. A one-minute video costs roughly 1 US cent.</li><li><b>Create an API key</b> and copy it.</li><li><b>Paste it here.</b><input class="in" id="key" type="password" autocomplete="off" autocapitalize="off" aria-label="API key" placeholder="Your key"><div class="row" style="margin-top:12px"><button class="btn l" data-a="pastekey">' + icon('paste') + 'Paste</button><button class="btn g" data-a="savekey">Check and save</button></div></li></ol>' + (V.err ? '<div class="note warn" role="alert">' + esc(V.err) + '</div>' : '') +
    '<h2 class="sec">Without a key</h2><p class="miss">The Gemini app can do the same for free, by hand, for videos up to 5 minutes. Save the video to your phone, tap the button, add the video in Gemini and paste. Then copy the answer and come back here to paste it.</p><button class="btn l w" style="margin-top:14px" data-a="gemapp">Copy the question and open Gemini</button>') +
    '<p class="miss" style="margin-top:22px">When you use the video reader, the video and its caption go to Google. The key stays on this phone and is never part of a backup.</p></div>'; };
X.text = () => '<div class="page">' + head('Recipe text') + '<label class="f" for="txt" style="margin-top:0">Paste a caption, a comment or a whole recipe<small>It works best with the ingredients on separate lines</small></label><textarea class="in" id="txt" style="min-height:38vh" placeholder="Ingredients:&#10;200 g pasta&#10;2 cloves garlic&#10;&#10;Steps:&#10;Boil the pasta…">' + esc(V.text || '') + '</textarea>' + (V.err ? '<div class="note warn" role="alert">' + esc(V.err) + '</div>' : '') +
  '<div class="row" style="margin-top:14px"><button class="btn l" data-a="pastetext">' + icon('paste') + 'Paste</button><button class="btn" data-a="readtext">Read text</button></div>' +
  '<div class="note"><b>Messy text?</b> Send it to your Claude app to be tidied. Copy Claude’s answer, come back and tap Paste.<br><button class="chip on" style="margin-top:11px" data-a="claude">' + icon('share') + 'Tidy with Claude</button></div></div>';
X.edit = () => { const r = V.r;
  return '<div class="page">' + head(V.isNew ? 'New recipe' : 'Edit recipe') + '<div class="pic"><div class="dish" id="pic">' + (r.image ? '<img alt="" src="img/' + esc(r.image) + '">' : doodle('bowl')) + '</div><button class="btn l" data-a="pic">' + icon('cam') + (r.image ? 'Change photo' : 'Add photo') + '</button></div>' +
    '<label class="f" for="e1">Name</label><input class="in" id="e1" value="' + esc(r.title) + '"><div class="row"><div><label class="f" for="e2">Serves</label><input class="in" id="e2" type="number" inputmode="numeric" min="1" max="200" value="' + esc(r.servings || '') + '"></div><div><label class="f" for="e3">Minutes</label><input class="in" id="e3" type="number" inputmode="numeric" min="0" value="' + esc(r.minutes || '') + '"></div></div>' +
    '<label class="f">Categories</label><div class="chips">' + catChips(r.cats) + '</div>' +
    '<label class="f" for="e4">Ingredients<small>One per line. Keep the original amounts; the app converts them.</small></label><textarea class="in" id="e4">' + esc(r.ingredients.join('\n')) + '</textarea>' +
    '<label class="f" for="e5">Steps<small>One per line</small></label><textarea class="in" id="e5" style="min-height:260px">' + esc(r.steps.join('\n')) + '</textarea><button class="btn g w" style="margin-top:22px" data-a="saveedit">' + (V.fromDraft ? 'Done' : 'Save recipe') + '</button></div>'; };

const NICE = {soysauce:'soy sauce',coconutmilk:'coconut milk',tomatopaste:'tomato paste',creamcheese:'cream cheese',sweetpotato:'sweet potato',bakingpowder:'baking powder',bakingsoda:'baking soda',sourcream:'sour cream',peanutbutter:'peanut butter',blackpepper:'black pepper'};
function matches() {
  if (!S.pantry.length) return '';
  const L = S.recipes.map(r => ({r, m: Units.matchRecipe(r, S.pantry, S.settings.basics)})).filter(x => x.m.have.length).sort((a, b) => (a.m.missing.length === 0 ? 0 : 1) - (b.m.missing.length === 0 ? 0 : 1) || b.m.score - a.m.score || a.m.missing.length - b.m.missing.length);
  if (!L.length) return '<div class="none"><h3>No match yet</h3><p>' + (S.recipes.length ? 'None of your recipes use these ingredients.' : 'Save a few recipes first, then come back.') + '</p></div>';
  const row = x => '<button class="match" data-a="open" data-v="' + x.r.id + '">' + dish(x.r) + '<span><h3>' + esc(x.r.title) + '</h3>' + (x.m.missing.length ? '<span class="miss">You have ' + x.m.have.length + ' of ' + x.m.total + '</span><span class="meter" style="display:block"><i style="width:' + Math.round(x.m.score * 100) + '%"></i></span><span class="miss">Missing: ' + esc(short(x.m.missing)) + '</span>' : '<span class="miss">You have everything</span>') + '</span></button>';
  const A = L.filter(x => !x.m.missing.length), B = L.filter(x => x.m.missing.length);
  return (A.length ? '<h2 class="sec" style="margin-bottom:14px">Ready to cook</h2>' + A.map(row).join('') : '') + (B.length ? '<h2 class="sec" style="margin-bottom:14px">Almost there</h2>' + B.slice(0, 25).map(row).join('') : '');
}
const short = l => { const a = l.map(x => Units.ingredient(x, 'metric', 1).name.replace(/\([^)]*\)/g, '').split(/[,;]| - /)[0].trim()).filter(Boolean); return a.slice(0, 4).join(', ') + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : ''); };
X.kitchen = () => {
  const mine = new Set(S.pantry.flatMap(Units.tokens)), n = {};
  S.recipes.forEach(r => new Set(r.ingredients.filter(i => !Units.isHead(i)).map(i => Units.food(i)).filter(t => t.length === 1).map(t => t[0])).forEach(w => n[w] = (n[w] || 0) + 1));
  const ideas = Object.keys(n).filter(w => !mine.has(w) && !/^(salt|blackpepper|water|oil|ice)$/.test(w)).sort((a, b) => n[b] - n[a]).slice(0, 8);
  return '<div class="page"><div class="top"><h1 style="font-weight:600;font-size:26px">What can I cook?</h1></div><div class="find" style="margin-bottom:16px"><input id="ing" enterkeyhint="done" autocapitalize="off" placeholder="Eggs, rice, tomatoes" aria-label="Ingredients I have"><button class="sq" data-a="addfood" aria-label="Add ingredient">' + icon('plus') + '</button></div>' +
    (S.pantry.length ? '<div class="chips">' + S.pantry.map((p, i) => '<button class="chip on" data-a="rmfood" data-v="' + i + '" aria-label="Remove ' + esc(p) + '">' + esc(p) + icon('x') + '</button>').join('') + '</div><button class="link" data-a="clearfood">Clear all</button>' : '<p class="miss">Add what you have at home to see which of your recipes use it.</p>') +
    (ideas.length ? '<label class="f">From your recipes</label><div class="chips">' + ideas.map(w => '<button class="chip dash" data-a="idea" data-v="' + esc(NICE[w] || w) + '">' + icon('plus') + esc(NICE[w] || w) + '</button>').join('') + '</div>' : '') +
    '<button class="set" role="switch" aria-checked="' + S.settings.basics + '" data-a="flip" data-v="basics" style="margin-top:22px;background:#fff"><span hidden></span><span><b>I always have the basics</b><small>Salt, pepper, oil, sugar and water</small></span><span class="sw"></span></button><div id="matches">' + matches() + '</div></div>';
};
X.cats = () => '<div class="page">' + head('Categories') + S.cats.map((c, i) => '<div class="catrow"><span class="o">' + doodle(c.icon) + '</span><span class="n">' + esc(c.name) + '<small>' + count(S.recipes.filter(r => (r.cats || []).includes(c.id)).length, 'recipe') + '</small></span>' + (i ? '<button class="ib" data-a="upcat" data-v="' + c.id + '" aria-label="Move ' + esc(c.name) + ' up"><svg class="i" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>' : '') + '<button class="ib" data-a="editcat" data-v="' + c.id + '" aria-label="Edit ' + esc(c.name) + '">' + icon('edit') + '</button></div>').join('') + '<button class="btn g w" style="margin-top:24px" data-a="newcat">' + icon('plus') + 'New category</button></div>';
X.settings = () => { const s = S.settings;
  const sw = (k, t, d) => '<button class="set" role="switch" aria-checked="' + s[k] + '" data-a="flip" data-v="' + k + '" style="background:#fff"><span hidden></span><span><b>' + t + '</b><small>' + d + '</small></span><span class="sw"></span></button>';
  return '<div class="page">' + head('Settings') + '<h2 class="sec" style="margin:0 0 14px">Measuring system</h2><div role="radiogroup" aria-label="Measuring system">' + Object.keys(SYS).map(k => '<button class="set" role="radio" aria-checked="' + (s.units === k) + '" data-a="units" data-v="' + k + '"><span class="tick">' + icon('check') + '</span><span><b>' + SYS[k][0] + '</b><small>' + SYS[k][1] + '</small></span></button>').join('') + '</div><p class="miss">All your recipes switch at once. Teaspoons and small tablespoon amounts stay as spoons.</p>' +
    '<h2 class="sec" style="margin-bottom:14px">Video reader</h2><button class="set" data-a="go" data-v="reader" style="background:#fff"><span hidden></span><span><b>' + (N.hasKey() ? 'On' : 'Off') + '</b><small>Reads TikTok, Instagram and YouTube recipes from the video itself</small></span>' + icon('next') + '</button>' +
    '<h2 class="sec" style="margin-bottom:14px">You</h2><div class="pic"><button class="face" style="width:72px;height:72px;font-size:28px" data-a="face" aria-label="Change my photo">' + (s.face ? '<img alt="" src="img/' + esc(s.face) + '">' : esc((s.name || 'E')[0].toUpperCase())) + '</button><input class="in" id="name" aria-label="My name" placeholder="Your name" value="' + esc(s.name) + '"></div>' +
    '<h2 class="sec" style="margin-bottom:14px">While cooking</h2>' + sw('awake', 'Keep the screen on', 'While a recipe is open') +
    '<h2 class="sec" style="margin-bottom:6px">Privacy</h2><p class="miss" style="margin-bottom:14px">If you signed in to a site inside this app, you can remove that sign-in here.</p><button class="btn l w" data-a="signout">Sign out of all sites</button>' +
    '<h2 class="sec" style="margin-bottom:6px">Backup</h2><p class="miss" style="margin-bottom:14px">Your recipes live only on this phone. Deleting the app deletes them, so save a copy now and then.</p><div class="row"><button class="btn l" data-a="backup">Save a copy</button><button class="btn l" data-a="restore">Restore</button></div>' +
    '<h2 class="sec">About</h2><p class="miss">Eat Well 1.3. It goes online only to open the links you give it, and to Google when the video reader is on. Typeface: Figtree, SIL Open Font License.</p></div>'; };

function draw() {
  if (V.name === 'recipe' && !V.draft && !rec(V.id)) V = {name: 'home'};
  $('#app').innerHTML = X[V.name]();
  const b = $('#bar'); b.hidden = !TABS.includes(V.name) && V.name !== 'cats';
  if (!b.hidden) b.innerHTML = '<button data-a="tab" data-v="home"' + (V.name === 'home' ? ' aria-current="page"' : '') + '>' + icon('home') + 'Recipes</button><button class="plus" data-a="add" aria-label="Add a recipe">' + icon('plus') + '</button><button data-a="tab" data-v="kitchen"' + (V.name === 'kitchen' ? ' aria-current="page"' : '') + '>' + icon('pan') + 'My kitchen</button>';
  N.bars(V.name === 'hello'); N.awake(V.name === 'recipe' && S.settings.awake);
}
const redo = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };

/* ---------- reading a link ---------- */
const same = (a, b) => { const k = u => { try { const x = new URL(u); return x.hostname.replace(/^(www|m)\./, '') + x.pathname.replace(/\/$/, '') + (/youtube/.test(x.hostname) ? x.searchParams.get('v') : ''); } catch (e) { return u; } }; return !!a && !!b && k(a) === k(b); };
async function readLink(url, again, over) {
  const old = !again && S.recipes.find(r => same(r.url, url));
  if (old) { sheet('<h2>You already saved this</h2><p>' + esc(old.title) + '</p><div class="row"><button class="btn l" data-a="again" data-v="' + esc(url) + '">Read again</button><button class="btn g" data-a="openold" data-v="' + old.id + '">Open it</button></div>'); return; }
  const me = ++job, say = t => { if (me === job && V.name === 'wait') { V.say = t; const e = $('#say'); if (e) e.textContent = t; } };
  go({name: 'wait'}, V.name === 'wait');
  let out; try { out = await collect(url, say); } catch (e) { out = {url, offline: true}; }
  if (me !== job) { if (out.recipe) dropPic(out.recipe.image); return; }
  if (over) out.over = over;
  finish(out);
}
async function pic(src, ref, say) { if (!src) return ''; say('Saving the photo…'); return (await ask('photo', src, ref)).name || ''; }
async function collect(url, say, given) {
  const k = Reader.kind(url);
  if (k === 'web' || k === '') return web(url, say, given);
  const vid = ['tiktok', 'instagram', 'youtube', 'facebook'].includes(k);
  if (vid && N.hasKey()) return fromVideo(url, k, say, given);
  // Social posts: the recipe is in the caption
  let cap = '', img = '', title = '', sub = '', at = url, reached = false;
  const use = p => { if (!p || !p.body) return; reached = reached || p.status === 200; const x = Reader.social(p.body, p.url || at, k); if (x.caption.length > cap.length) cap = x.caption; img = img || x.image; title = title || x.title; sub = sub || x.transcriptUrl; };
  const enough = () => cap && Reader.good(Reader.fromText(cap));
  if (given) { use(given); at = given.url || url; }
  else if (k === 'instagram') {
    let code = Reader.igCode(url), first = null;
    if (!code) { first = await ask('fetch', url); code = Reader.igCode(first.url); }
    say('Reading the caption…');
    if (code) { at = 'https://www.instagram.com/p/' + code + '/'; use(await ask('fetch', at + 'embed/captioned/')); if (!enough() || !img) use(await ask('fetch', at)); } else use(first);
    if (!enough() && code) { say('Trying another way…'); use(await ask('render', at + 'embed/captioned/')); }
    if (!enough() && code) use(await ask('render', at));
  } else {
    const p = await ask('fetch', url); if (p.status === 200 && Reader.kind(p.url) === k) at = p.url; use(p);
    if (k === 'tiktok') { say('Reading the caption…'); try { const o = JSON.parse((await ask('fetch', 'https://www.tiktok.com/oembed?url=' + encodeURIComponent(at.split('?')[0]))).body); reached = true; if ((o.title || '').length > cap.length) cap = o.title; img = o.thumbnail_url || img; } catch (e) {} }
    if (k === 'pinterest') { const l = (String(p.body).match(/"link":\s*"(https?:[^"]+)"/g) || []).map(x => { try { return JSON.parse('{' + x + '}').link; } catch (e) { return ''; } }).find(x => Reader.kind(x) === 'web'); if (l) return web(l, say); }
    if (!enough()) { say('Trying another way…'); use(await ask('render', at)); }
  }
  let r = cap ? Reader.fromText(cap, {title: ''}) : null;
  if (!Reader.good(r)) { // many creators link to the written recipe
    const l = (cap.match(/https?:\/\/[^\s)]+/g) || []).filter(x => Reader.kind(x) === 'web' && !/linktr|beacons|amzn|amazon|bit\.ly|patreon|spotify|discord/i.test(x))[0];
    if (l) { const w = await web(l, say); if (w.recipe) { w.recipe.url = url; return w; } }
  }
  const image = await pic(img, at, say);
  if (Reader.good(r)) return {recipe: {...r, image, url, src: vid ? 'caption' : ''}};
  let text = cap; if (sub) { const t = Reader.transcript((await ask('fetch', sub)).body); if (t) text += '\n\nWhat is said in the video:\n' + t; }
  return {url, image, text, title: r ? r.title : '', part: r, offline: !reached, why: vid ? 'nokey' : ''};
}
/* The recipe from the video itself. The caption only helps with amounts the video leaves out. */
async function fromVideo(url, k, say, given) {
  let cap = '', img = '', title = '', media = [], photos = [], at = url, len = 0, src = null;
  const add = (a, b) => { (b || []).forEach(x => { if (!a.includes(x)) a.push(x); }); };
  const use = p => { if (!p) return; add(media, p.media); if (!p.body) return; const x = Reader.social(p.body, p.url || at, k); if (x.caption.length > cap.length) cap = x.caption; img = img || x.image; title = title || x.title; len = len || x.seconds; const m = media; media = x.media.slice(); add(media, m); add(photos, x.photos); };
  const oembed = async u => { try { const o = JSON.parse((await ask('fetch', u)).body); if ((o.title || '').length > cap.length && k === 'tiktok') cap = o.title; title = title || o.title || ''; img = o.thumbnail_url || img; } catch (e) {} };
  let files = [];
  if (k === 'youtube') {
    let id = Reader.ytId(url); const p = await ask('fetch', url); if (!id) id = Reader.ytId(p.url || ''); use(p);
    if (!id) return {url, title, offline: !p.body, text: cap};
    at = 'https://www.youtube.com/watch?v=' + id; if (!title || !img) await oembed('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(at));
    img = img || 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; src = {youtube: at};
    if (/\/shorts\//.test(url) && !len) len = 60;
  } else {
    const get = async (list, still) => { if (!list.length) return []; say(still ? 'Getting the pictures…' : 'Getting the video…'); return (await ask('video', JSON.stringify({urls: list.slice(0, 12), referer: at, photos: !!still}))).files || []; };
    if (given) { use(given); at = given.url || url; }
    else if (k === 'instagram') { let code = Reader.igCode(url); if (!code) { const f = await ask('fetch', url); code = Reader.igCode(f.url); use(f); } if (code) at = 'https://www.instagram.com/' + (/\/reels?\//.test(url) ? 'reel/' : 'p/') + code + '/'; if (code) use(await ask('fetch', 'https://www.instagram.com/p/' + code + '/embed/captioned/')); if (!media.length) use(await ask('fetch', at)); }
    else { const p = await ask('fetch', url); if (p.status === 200 && Reader.kind(p.url) === k) at = p.url.split('?')[0]; use(p); if (k === 'tiktok') await oembed('https://www.tiktok.com/oembed?url=' + encodeURIComponent(at.split('?')[0])); }
    files = await get(media);
    if (!files.length && !given && !(photos.length && !media.length)) { say('Opening the video…'); const n = media.length; use(await ask('render', at)); if (media.length > n || n) files = await get(media); }
    if (!files.length && photos.length) { files = await get(photos, true); if (files.length) src = {photos: true}; }
    if (files.length) { src = src || {}; len = len || Math.max(...files.map(f => f.seconds || 0)); }
  }
  const c = cap ? Reader.fromText(cap) : null, image = await pic(img, at, say), info = {url, image, title: (c && c.title !== 'New recipe' && c.title) || title, text: cap, part: c};
  if (!src) return Reader.good(c) ? {recipe: {...c, image, url, src: 'caption'}} : {...info, why: 'novideo'};
  src.caption = cap; src.high = !!src.photos || (len > 0 && len <= 180);
  return watchIt({src, files: files.map(f => f.name), info}, false, say);
}
async function watchIt(a, careful, say) {
  say(careful ? 'Watching the video again, slowly…' : a.src.photos ? 'Reading the pictures…' : 'Watching the video…');
  const w = await Video.watch({...a.src, lang: S.settings.lang}, S.settings.models, careful, (model, body) => ask('gemini', model, body, JSON.stringify(a.files)), ms => new Promise(ok => setTimeout(ok, ms)));
  if (w.error) return Reader.good(a.info.part) && w.error.code === 'video' ? {recipe: {...a.info.part, image: a.info.image, url: a.info.url, src: 'caption'}} : {...a.info, error: w.error.text, again: a};
  const r = Video.recipe(w.json); if (!r || !r.ingredients.length) return {...a.info, why: 'norecipe', again: a};
  let image = a.info.image; if (!image && a.files.length) image = N.frame(a.files[0], r.dishSecond || 1);
  delete r.dishSecond; if (r.title === '') r.title = a.info.title || 'Recipe from a video';
  return {recipe: {...r, image, url: a.info.url || '', src: 'video'}, again: {...a, info: {...a.info, image}}};
}
async function fromFile(name) {
  const me = ++job, say = t => { if (me === job && V.name === 'wait') { V.say = t; const e = $('#say'); if (e) e.textContent = t; } };
  const keep = V.name === 'stuck' ? V.d : {};
  if (!N.hasKey()) { V = {name: 'reader'}; draw(); toast('Turn on the video reader first'); return; }
  go({name: 'wait'}, V.name === 'wait' || V.name === 'stuck');
  const info = {url: keep.url || '', image: keep.image || '', title: keep.title || '', text: keep.text || '', part: null}, sec = N.seconds(name);
  let out; try { out = await watchIt({src: {caption: keep.text || '', high: sec > 0 && sec <= 180}, files: [name], info}, false, say); } catch (e) { out = {...info, error: 'The video could not be read. Try again.'}; }
  if (me === job) finish(out);
}

async function web(url, say, given) {
  let p = given || await ask('fetch', url), got = p.body ? Reader.fromPage(p.body, p.url || url) : {ok: false};
  if (!got.ok && !given) { say('Trying another way…'); const q = await ask('render', url); if (q.body && q.body.length > 500) { const g = Reader.fromPage(q.body, q.url || url); if (g.ok || !got.recipe) { got = g; p = q; } } }
  const r = got.recipe, image = await pic((r && r.image) || (got.bits && got.bits.image), p.url || url, say);
  if (got.ok) return {recipe: {...r, image, url}};
  return {url, image, title: (r && r.title) || (got.bits && got.bits.title) || '', part: r, text: '', offline: !p.body};
}
function finish(o) {
  if (o.recipe) {
    const r = o.recipe; delete r.raw; r.id = uid(); r.added = Date.now(); r.cats = guess(r);
    if (o.over && rec(o.over)) { r.over = o.over; r.cats = (rec(o.over).cats || []).slice(); }
    V = {name: 'recipe', draft: r, again: o.again}; draw(); window.scrollTo(0, 0);
  } else { V = {name: 'stuck', d: o}; draw(); window.scrollTo(0, 0); }
}
/* Pre-select a category when the page names one you also use. */
function guess(r) {
  const t = ((r.type || '') + ' ' + r.title).toLowerCase(), hit = S.cats.find(c => { const w = c.name.toLowerCase().replace(/s$/, ''); return w.length > 2 && t.includes(w); });
  if (hit) return [hit.id];
  return F.cat ? [F.cat] : [];
}
function blank(o) { return Object.assign({id: uid(), added: Date.now(), title: '', desc: '', image: '', servings: null, unit: 'servings', minutes: null, kcal: null, cuisine: '', ingredients: [], steps: [], cats: F.cat ? [F.cat] : [], url: ''}, o); }
function readText(t) {
  const r = Reader.fromText(t);
  if (!Reader.good(r)) { V.text = t; V.err = r.ingredients.length ? 'The ingredients are clear but the steps are missing. Add a line that says “Steps:” above them.' : 'No ingredients found. Put each one on its own line under “Ingredients:”.'; draw(); return; }
  delete r.raw; if (V.keep) { r.image = V.keep.image || ''; r.url = V.keep.url || ''; if (r.title === 'New recipe' && V.keep.title) r.title = V.keep.title; }
  const d = Object.assign(blank(), r, {image: r.image || '', url: r.url || ''}); d.cats = guess(d);
  go({name: 'recipe', draft: d}, true);
}
const PROMPT = 'Please turn the text below into a short recipe. Use only what is written; if an amount is missing, leave it out. Keep the steps brief. Answer with nothing but this format:\n\nTitle:\nServes:\n\nIngredients:\n- one per line, amount first\n\nSteps:\n1. one per line\n\nText:\n';

function pickPhoto(cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => { const f = i.files[0]; if (!f) return; const u = URL.createObjectURL(f), m = new Image();
    m.onload = () => { const k = Math.min(1, 1100 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); const n = N.photoData(c.toDataURL('image/jpeg', .88).split(',')[1]); n ? cb(n) : toast('Could not use that photo'); };
    m.onerror = () => toast('Could not open that photo'); m.src = u; };
  i.click();
}
function keepEdit() { if (V.name !== 'edit') return; const r = V.r, L = s => $(s).value.split('\n').map(x => x.trim()).filter(Boolean), n = parseInt($('#e2').value, 10); r.title = $('#e1').value.trim(); if (n !== r.servings) { r.servings = n > 0 ? Math.min(n, 200) : null; r.portion = null; } r.minutes = parseInt($('#e3').value, 10) || null; r.ingredients = L('#e4'); r.steps = L('#e5'); }
function catForm(c) {
  V.icon = c ? c.icon : 'bowl';
  sheet('<h2>' + (c ? 'Edit category' : 'New category') + '</h2><input class="in" id="cn" maxlength="24" placeholder="Name, for example Ramadan" aria-label="Category name" value="' + esc(c ? c.name : '') + '"><label class="f">Picture</label><div class="icons">' + Art.names.map(k => '<button data-a="icon" data-v="' + k + '" aria-label="' + k + '" aria-pressed="' + (k === V.icon) + '">' + doodle(k) + '</button>').join('') + '</div><div class="row" style="margin-top:24px">' + (c ? '<button class="btn del" data-a="delcat" data-v="' + c.id + '">Delete</button>' : '') + '<button class="btn g" data-a="savecat" data-v="' + (c ? c.id : '') + '">Save</button></div>');
  if (!c) $('#cn').focus();
}
function addFood(t) { t.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(x => { if (!S.pantry.some(p => p.toLowerCase() === x.toLowerCase())) S.pantry.push(x.slice(0, 40)); }); save(); redo(); }
const cur = () => V.draft || rec(V.id);
function setPortion(n) { const r = cur(); r.portion = Math.max(1, Math.min(200, Math.round(n * 2) / 2)); if (!V.draft) save(); $('#body').innerHTML = body(r); }

/* ---------- taps ---------- */
const A = {
  back, nosheet: closeSheet,
  hello() { if ((V.n || 0) < 2) { V.n = (V.n || 0) + 1; draw(); } else { S.seen = true; save(); home(); } },
  go: v => { closeSheet(); go(v); }, tab: v => { if (V.name !== v) go(v); }, add: () => go('add'),
  open: v => go({name: 'recipe', id: v}), openold: v => { closeSheet(); go({name: 'recipe', id: v}, V.name === 'wait'); }, again: v => { closeSheet(); const o = S.recipes.find(r => same(r.url, v)); readLink(v, true, o && o.id); },
  reread: () => { closeSheet(); const r = cur(); readLink(r.url, true, r.id); },
  cat: v => { F.cat = F.cat === v ? '' : v; redo(); }, search: () => $('#q').blur(),
  menu: () => sheet([['tag','cats','Categories'],['pan','kitchen','What can I cook?'],['gear','settings','Settings']].map(x => '<button class="act" data-a="go" data-v="' + x[1] + '">' + icon(x[0]) + x[2] + '</button>').join('')),
  paste() { const u = Reader.linkIn(N.clip()); if (!u) return toast('There is no link to paste yet. Copy one first.'); $('#url').value = u; readLink(u); },
  read() { const t = $('#url').value.trim(), u = Reader.linkIn(t) || (/^[\w-]+(\.[\w-]+)+/.test(t) ? 'https://' + t : ''); V.url = t; if (!u) { V.err = t ? 'That does not look like a link.' : 'Paste a link first.'; return draw(); } V.err = ''; readLink(u); },
  blank: () => go({name: 'edit', isNew: true, r: blank()}),
  pastetext() { const t = N.clip(); if (!t.trim()) return toast('Nothing to paste yet. Copy the text first.'); $('#txt').value = t; }, readtext() { const t = $('#txt').value; if (!t.trim()) return toast('Paste the text first'); readText(t); },
  claude() { const t = $('#txt').value.trim(); if (!t) return toast('Paste the text first'); V.text = t; N.sendText(PROMPT + t, true); },
  async browse() { const d = V.d, p = await ask('browse', d.url); if (p.cancelled || !p.body) return; go({name: 'wait'}, true); const me = ++job, k = Reader.kind(d.url); let o; try { o = await collect(k === 'web' ? (p.url || d.url) : d.url, () => {}, p); } catch (e) { o = d; } if (me !== job) return; if (o.recipe) { o.recipe.url = d.url; if (!o.recipe.image) o.recipe.image = d.image; else dropPic(d.image); } else { if (o !== d && o.image && d.image) dropPic(o.image); o = {...d, text: (o.text || '').length > (d.text || '').length ? o.text : d.text}; toast('Still no full recipe on that page'); } finish(o); },
  async careful() { const a = V.again, old = V.draft; go({name: 'wait'}, true); const me = ++job; let o; const say = t => { V.say = t; const e = $('#say'); if (e) e.textContent = t; }; try { o = await watchIt(a, true, say); } catch (e) { o = {error: 1}; } if (me !== job) return; if (!o.recipe) { V = {name: 'recipe', draft: old, again: a}; draw(); return toast('The second look did not work. This is still the first one.'); } const keep = old.cats; finish(o); V.draft.cats = keep; V.draft.over = old.over; draw(); },
  async retry() { const a = V.d.again, slow = V.d.why === 'norecipe'; go({name: 'wait'}, true); const me = ++job; let o; try { o = await watchIt(a, slow, t => { V.say = t; const e = $('#say'); if (e) e.textContent = t; }); } catch (e) { o = {...a.info, error: 'That did not work. Try again in a minute.', again: a}; } if (me === job) finish(o); },
  async pickvideo() { if (!N.hasKey()) { go('reader'); return toast('Turn on the video reader first'); } const r = await ask('pickVideo'); if (r.name) fromFile(r.name); else if (!r.cancelled) toast('That video could not be opened'); },
  gemapp() { const d = V.name === 'stuck' ? V.d : {}, u = d.url || ''; N.openGemini('Watch the ' + (Reader.kind(u) === 'youtube' ? 'video at ' + u : 'attached cooking video') + ' and write down the recipe. Use what is said, the text on screen and what is done. Never guess an amount: if none is given, write only the ingredient. Keep the steps short. Answer with nothing but this format:\n\nTitle:\nServes:\n\nIngredients:\n- one per line, amount first\n\nSteps:\n1. one per line'); go({name: 'text', text: '', keep: d.url ? d : null}, V.name === 'stuck'); },
  studio: () => N.openLink('https://aistudio.google.com/apikey'), pastekey() { const t = N.clip().trim(); if (!t || /\s/.test(t)) return toast('Copy your key first'); $('#key').value = t; },
  async savekey() { const t = $('#key').value.trim(); if (!t) return toast('Paste your key first'); toast('Checking with Google…'); const r = await ask('checkKey', t); if (r.status === 200) { S.settings.models = Video.modelNames(r.body); save(); V.err = ''; redo(); toast('The video reader is on'); } else { V.err = r.status === 0 ? 'No connection to Google. Check your internet and try again.' : r.status === 400 || r.status === 401 || r.status === 403 ? 'Google does not accept this key. Copy the whole key and try again.' : Video.problem(r.status, r.body).text; redo(); } },
  signout() { N.signOut(); toast('Signed out of all sites'); },
  dropkey() { N.dropKey(); redo(); toast('Key deleted'); }, lang(v) { S.settings.lang = v; save(); redo(); },
  stucktext: () => go({name: 'text', text: V.d.text || '', keep: V.d}),
  stucksave() { const d = V.d, p = d.part || {}; go({name: 'edit', isNew: true, r: blank({title: d.title || 'Recipe from ' + Reader.host(d.url), image: d.image || '', url: d.url, ingredients: p.ingredients || [], steps: p.steps || [], servings: p.servings || null})}, true); },
  tick(v, e) { V.on[v] = !V.on[v]; e.setAttribute('aria-pressed', V.on[v]); },
  less: () => { const n = portion(cur()); setPortion(n > 1 && n % 1 ? Math.floor(n) : n - 1); }, more1: () => setPortion(Math.floor(portion(cur())) + 1), mult: v => setPortion(base(cur()) * v),
  setbase: () => { sheet('<h2>How many does the original serve?</h2><input class="in" id="bn" type="number" inputmode="numeric" min="1" max="200" aria-label="Servings" value="' + base(cur()) + '"><button class="btn g w" style="margin-top:18px" data-a="savebase">Save</button>'); $('#bn').select(); },
  savebase() { const n = parseInt($('#bn').value, 10); if (!(n > 0)) return; const r = cur(); r.servings = Math.min(n, 200); r.portion = null; if (!V.draft) save(); closeSheet(); redo(); },
  readmore() { V.all = true; redo(); }, orig: () => N.openLink(cur().url),
  recmenu: () => sheet([['edit','editrec','Edit recipe']].concat(['tiktok','instagram','youtube','facebook'].includes(Reader.kind(cur().url || '')) ? [['film','reread','Read it again from the video']] : [], [['tag','pickcat','Change category'],['share','sharerec','Share as text'],['trash','askdel','Delete recipe']]).map(x => '<button class="act' + (x[1] === 'askdel' ? ' red' : '') + '" data-a="' + x[1] + '">' + icon(x[0]) + x[2] + '</button>').join('')),
  editrec() { closeSheet(); go({name: 'edit', r: JSON.parse(JSON.stringify(cur()))}); }, editdraft() { go({name: 'edit', isNew: true, fromDraft: true, r: V.draft}); },
  sharerec() { closeSheet(); const r = cur(), k = portion(r) / base(r), u = S.settings.units, foods = new Set(r.ingredients.flatMap(Units.food)); let n = 0; N.sendText(r.title + '\nServes ' + Units.frac(portion(r)) + '\n\nIngredients:\n' + r.ingredients.map(i => { if (Units.isHead(i)) return '\n' + i; const x = Units.ingredient(i, u, k); return '- ' + (x.amount + ' ' + x.name).trim(); }).join('\n') + '\n\nSteps:\n' + r.steps.map(s => s[0] === '#' ? '\n' + s.slice(1).trim() + ':' : (++n) + '. ' + Units.step(s, u, k, foods)).join('\n') + (r.url ? '\n\n' + r.url : ''), false); },
  askdel: () => sheet('<h2>Delete this recipe?</h2><p>' + esc(cur().title) + ' will be removed from your phone.</p><div class="row"><button class="btn l" data-a="nosheet">Keep it</button><button class="btn del" data-a="del">Delete</button></div>'),
  del() { const r = cur(); S.recipes = S.recipes.filter(x => x !== r); dropPic(r.image); save(); closeSheet(); V = past.pop() || {name: 'home'}; draw(); toast('Recipe deleted'); },
  discard() { const r = V.draft; closeSheet(); dropPic(r.image); N.tidy(); home(); },
  savedraft() { const r = V.draft, o = r.over && rec(r.over); delete r.over; N.tidy(); if (o) { S.recipes = S.recipes.filter(x => x !== o); if (o.image !== r.image) setTimeout(() => dropPic(o.image), 0); } S.recipes.unshift(r); save(); past = [{name: 'home'}]; F.cat = ''; F.q = ''; V = {name: 'recipe', id: r.id, on: V.on}; redo(); toast('Saved'); },
  pickcat: () => sheet('<h2>Categories</h2><div class="chips">' + catChips(cur().cats) + '</div><button class="btn g w" style="margin-top:24px" data-a="catsdone">Done</button>'), catsdone() { closeSheet(); redo(); },
  chipcat(v, e) { const r = V.name === 'edit' ? V.r : cur(); r.cats = r.cats || []; const on = r.cats.includes(v); r.cats = on ? r.cats.filter(x => x !== v) : r.cats.concat(v); e.setAttribute('aria-pressed', !on); if (V.name === 'recipe' && !V.draft) save(); },
  newcat: () => { keepEdit(); catForm(null); }, editcat: v => catForm(cat(v)), icon(v, e) { V.icon = v; e.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e)); },
  savecat(v) { const n = $('#cn').value.trim(); if (!n) return toast('Give it a name'); if (S.cats.some(c => c.id !== v && c.name.toLowerCase() === n.toLowerCase())) return toast('You already have ' + n); if (v) Object.assign(cat(v), {name: n, icon: V.icon}); else { const c = {id: 'c' + uid(), name: n, icon: V.icon}; S.cats.push(c); const r = V.name === 'edit' ? V.r : V.name === 'recipe' ? cur() : null; if (r) r.cats = (r.cats || []).concat(c.id); } save(); closeSheet(); redo(); },
  delcat(v) { S.cats = S.cats.filter(c => c.id !== v); S.recipes.forEach(r => r.cats = (r.cats || []).filter(x => x !== v)); if (F.cat === v) F.cat = ''; save(); closeSheet(); redo(); toast('Category deleted. Its recipes are still here.'); },
  upcat(v) { const i = S.cats.findIndex(c => c.id === v); if (i > 0) { S.cats.splice(i - 1, 0, S.cats.splice(i, 1)[0]); save(); redo(); } },
  pic: () => pickPhoto(n => { keepEdit(); const o = V.r.image; V.r.image = n; V.old = (V.old || []).concat(o || []); redo(); }),
  saveedit() { keepEdit(); const r = V.r; if (!r.title) return toast('Give the recipe a name'); if (V.fromDraft) { V = past.pop(); V.draft = r; draw(); window.scrollTo(0, 0); return; }
    const old = V.old || []; if (V.isNew) { S.recipes.unshift(r); past = [{name: 'home'}]; } else { S.recipes[S.recipes.findIndex(x => x.id === r.id)] = r; past.pop(); } save(); old.forEach(dropPic); V = {name: 'recipe', id: r.id}; draw(); window.scrollTo(0, 0); toast('Saved'); },
  addfood() { const v = $('#ing').value; if (v.trim()) addFood(v); $('#ing').focus(); }, idea: v => addFood(v), rmfood: v => { S.pantry.splice(+v, 1); save(); redo(); }, clearfood() { S.pantry = []; save(); redo(); },
  flip(v) { S.settings[v] = !S.settings[v]; save(); redo(); }, units(v) { S.settings.units = v; save(); redo(); },
  face: () => pickPhoto(n => { const o = S.settings.face; S.settings.face = n; save(); dropPic(o); redo(); }),
  async backup() { const r = await ask('backup', JSON.stringify(S)); if (!r.cancelled) toast(r.ok ? 'Copy saved' : 'The copy could not be saved'); },
  async restore() {
    const r = await ask('restore'); if (r.cancelled) return; let o = null; try { o = JSON.parse(r.json); } catch (e) {}
    if (!r.ok || !o || !Array.isArray(o.recipes)) return toast('That is not an Eat Well backup');
    const n = adopt(o), have = new Set(S.recipes.map(x => x.id)), map = {}; // merge: nothing already here is replaced
    n.cats.forEach(c => { const m = S.cats.find(x => x.name.toLowerCase() === c.name.toLowerCase()); if (m) map[c.id] = m.id; else { const id = cat(c.id) ? 'c' + uid() : c.id; map[c.id] = id; S.cats.push({...c, id}); } });
    const add = n.recipes.filter(x => !have.has(x.id)).map(x => ({...x, cats: (x.cats || []).map(c => map[c]).filter(Boolean)})); S.recipes = S.recipes.concat(add).sort((a, b) => (b.added || 0) - (a.added || 0)); save(); draw(); toast(count(add.length, 'recipe') + ' restored');
  }
};
document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { F.q = e.target.value; $('#list').innerHTML = cards(); } if (e.target.id === 'name') { S.settings.name = e.target.value.trim().slice(0, 24); save(); } });
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const id = e.target.id; if (id === 'url') { e.preventDefault(); A.read(); } if (id === 'ing') { e.preventDefault(); A.addfood(); } if (id === 'q') e.target.blur(); if (id === 'cn') { const b = $('#sheet [data-a=savecat]'); A.savecat(b.dataset.v); } });

function shared() {
  const f = N.takeVideo(), t = f || N.takeShared(); if (!t) return false; closeSheet();
  if (V.name === 'recipe' && V.draft) { S.recipes.unshift(V.draft); save(); toast('Your open recipe was saved first'); }
  if (!S.seen) { S.seen = true; save(); }
  past = [{name: 'home'}]; if (f) { V = {name: 'add'}; fromFile(f); return true; }
  const u = Reader.linkIn(t);
  if (u) { V = {name: 'add', url: u}; readLink(u); } else { V = {name: 'text', text: t}; draw(); }
  return true;
}
// Hide the bottom bar while the keyboard is up
let tall = window.innerHeight, wideAt = window.innerWidth;
window.addEventListener('resize', () => { if (window.innerWidth !== wideAt) { wideAt = window.innerWidth; tall = window.innerHeight; } tall = Math.max(tall, window.innerHeight); document.body.classList.toggle('kb', window.innerHeight < tall * .78); });
window.App = {done, back, shared, toast};
if (!shared()) { if (!S.seen) V = {name: 'hello', n: 0}; draw(); }
})();
