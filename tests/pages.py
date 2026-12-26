"""Checks the recipe reader against saved pages from real recipe sites.
Get the pages first:  git clone --depth 1 https://github.com/hhursev/recipe-scrapers
Then run:             python3 tests/pages.py path/to/recipe-scrapers/tests/test_data"""
import glob, json, os, sys
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); B = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
want = ok = pages = 0; missed = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox']); g = b.new_page(); g.set_content('<body></body>')
    for f in ('units.js', 'reader.js'): g.add_script_tag(path=os.path.join(HERE, '..', 'www', f))
    for h in sorted(glob.glob(B + '/**/*.testhtml', recursive=True)):
        j = h[:-9] + '.json'
        if not os.path.exists(j): continue
        e = json.load(open(j, encoding='utf-8')); pages += 1
        if not (e.get('ingredients') and (e.get('instructions_list') or e.get('instructions'))): continue
        want += 1; u = str(e.get('canonical_url') or ''); u = u if u.startswith('http') else 'https://example.com/'
        try: good = g.evaluate('([h,u])=>Reader.fromPage(h,u).ok', [open(h, encoding='utf-8', errors='replace').read(), u])
        except Exception: good = False
        ok += bool(good)
        if not good: missed.append(os.path.relpath(h, B))
    b.close()
print(f'{ok} of {want} recipe pages read in full ({100 * ok / max(want, 1):.0f}%)'); print('Missed:', ', '.join(missed))
