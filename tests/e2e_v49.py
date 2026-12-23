# v49: gün sınırı 04:00 (00:30 önceki güne sayılır, 04:30 yeni gün) · günlük sette 5 tip sorusu (9 soru) · sınav uzunluğunda sorular
import os, datetime, json, re
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v49'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block', timezone_id='Europe/Istanbul')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    c.clock.install(time=datetime.datetime(2026, 11, 30, 20, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=3))))
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    ev = pg.evaluate
    # 1) Pazartesi akşamı: günlük set 9 soru, 5'i soru tipi
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000)
    ev("import('./js/store.js').then(m => m.setSetting('warmup', false))")
    pg.goto(BASE + '#/gramer/gunluk'); pg.wait_for_selector('.opt', timeout=15000); pg.wait_for_timeout(500)
    r = ev("""Promise.all([import('./js/plan.js'), import('./js/store.js')]).then(([P, m]) => { const d = P.dayRec(); const s = m.all('sessions').find(x => String(x.id).startsWith('gunluk:'));
      return { day: d.id, tset: (d.tset || []).length, total: s ? s.total : 0 }; })""")
    check(r['tset'] == 5 and r['total'] == 9, f"günlük set: 9 soru, 5 tip sorusu ({r})")
    pg.goto(BASE + '#/bugun')
    pg.wait_for_timeout(800)
    check('9 soru' in pg.inner_text('li[data-task="gramer"]') and re.search(r'12 (dk|dakika)', pg.inner_text('li[data-task="gramer"]')), 'Bugün: gramer 9 soru · ~12 dk')
    # 2) 00:30 → hâlâ 30 Kasım (önceki gün); kart 'İyi' → vadesi 1 Aralık 04:00
    ev("import('./js/plan.js').then(P => P.tick('gramer'))")
    c.clock.set_system_time(datetime.datetime(2026, 12, 1, 0, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=3))))
    pg.goto(BASE + '#/kartlar'); pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(1000)
    k = ev("import('./js/util.js').then(U => U.dayKey())")
    check(k == '2026-11-30', f'00:30 çalışma günü önceki gün ({k})')
    check('done' in (pg.locator('li[data-task="gramer"]').get_attribute('class') or ''), '00:30: akşamki gramer ✓ duruyor')
    due = ev("""Promise.all([import('./js/store.js'), import('./js/srs.js')]).then(([m, S]) => { const c0 = m.put('cards', { id: 'gb1', word: 'deplete', tr: 'tüketmek', state: 'new', createdAt: Date.now() });
      return S.review(c0, 'good').due; })""")
    exp = int(datetime.datetime(2026, 12, 1, 4, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=3))).timestamp() * 1000)
    check(due == exp, f'00:30 "İyi" → vade 1 Aralık 04:00 ({due} / {exp})')
    pg.screenshot(path=f'{SH}/gece-0030.png', full_page=True)
    # 3) 04:30 → yeni gün: görevler sıfır, dünkü kart bugün vadeli
    c.clock.set_system_time(datetime.datetime(2026, 12, 1, 4, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=3))))
    pg.goto(BASE + '#/kartlar'); pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(1000)
    k2 = ev("import('./js/util.js').then(U => U.dayKey())")
    check(k2 == '2026-12-01', f'04:30 yeni gün ({k2})')
    check('done' not in (pg.locator('li[data-task="gramer"]').get_attribute('class') or ''), '04:30: gramer görevi yeni gün için açık')
    dn = ev("import('./js/srs.js').then(S => S.dueCards().some(c => c.id === 'gb1'))")
    check(dn, '04:30: gece "İyi" denen kart bugün tekrar listesinde')
    st = ev("import('./js/plan.js').then(P => P.streakInfo().n)")
    check(st >= 1, f'seri gece yarısında kırılmadı ({st})')
    c.close()
    # 4) Sınav uzunluğunda sorular: en zor seviye (3) boşluk sorusu ~25 kelime
    c2 = b.new_context(service_workers='block'); c2.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    p2 = c2.new_page(); p2.goto(BASE + '#/bugun'); p2.wait_for_timeout(800)
    L = p2.evaluate("fetch('data/grammar.json').then(r => r.json()).then(G => { const xs = G.filter(q => q.level === 3); return [xs.length, xs.reduce((a, q) => a + q.q.split(/\\s+/).length, 0) / xs.length]; })")
    check(L[0] >= 220 and L[1] >= 22, f'seviye 3 boşluk: {L[0]} soru, ortalama {L[1]:.1f} kelime')
    c2.close()
    b.close()
print('errors:', errors)
if errors: fails.append('sayfa hatası')
print('FAILS:', len(fails))
raise SystemExit(1 if fails else 0)
