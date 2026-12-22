# v48 (genel denetim 2): kelime yuvası + sarmal günlük sette kalır, yeni kelimede takılınanlar için kart görevi yeniden açılır,
# günde en çok 8 yazma, birikmiş tekrar freni, program başlangıcı değişince hafta tarihleri, son 14 gün hafta içi = deneme günü, sınav günü görev yok
import os, datetime
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v48'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

def ctx(b, when=None, mobile=True):
    c = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1366, 'height': 768}, is_mobile=mobile, has_touch=mobile, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    if when: c.clock.install(time=when)
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    return c, pg

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # 1) Günlük gramer: 2 sarmal + 1 kelime sorusu kısaltmada kalır (Pazartesi, hafta 3)
    c, pg = ctx(b, datetime.datetime(2026, 11, 30, 20, 0))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000)
    ev = pg.evaluate
    ev("import('./js/store.js').then(m => { m.setSetting('warmup', false); })")
    pg.goto(BASE + '#/gramer/gunluk'); pg.wait_for_selector('.opt', timeout=15000); pg.wait_for_timeout(500)
    r = ev("""Promise.all([import('./js/plan.js'), fetch('data/grammar.json').then(r => r.json())]).then(([P, G]) => { const d = P.dayRec(); const t = new Map(G.map(q => [q.id, q.topic]));
      return { keep: d.gkeep || [], gset: d.gset || [], kel: (d.gkeep || []).filter(id => t.get(id) === 'kelime').length }; })""")
    check(len(r['keep']) == 2 and r['kel'] == 1 and all(k in r['gset'] for k in r['keep']), f"günlük set: 1 sarmal + 1 kelime, kısaltmada kalır ({r['keep']})")
    sess = ev("import('./js/store.js').then(m => m.all('sessions').find(s => String(s.id).startsWith('gunluk:')) || null)")
    pg.screenshot(path=f'{SH}/gunluk.png')
    # Konu listesi: gerçek sınav sayıları (5 tam sınav)
    pg.goto(BASE + '#/gramer'); pg.wait_for_timeout(1200)
    txt = pg.inner_text('#view')
    check('~13,8/sınav' in txt and '~8,4/sınav' in txt and '~6,8/sınav' not in txt, 'gramer listesi: konu başına gerçek soru sayısı (zıtlık ~13,8, kelime ~8,4)')
    # 2) Yeni kelimede takılınan kelime: kart tekrarı bitmiş olsa da görev yeniden açılır
    ev("""Promise.all([import('./js/store.js'), import('./js/plan.js'), import('./js/util.js')]).then(([m, P, U]) => { const now = Date.now();
      P.updateDay({ tasks: { kart: true }, kartAt: now - 3600000 });
      m.put('cards', { id: 'nf1', word: 'deplete', tr: 'tüketmek', state: 'learning', ladder: 0, interval: 0, due: now + 600000, lastReview: now - 60000, intro: U.dayKey(), reps: 1 }); })""")
    pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(1200)
    li = pg.locator('li[data-task="kart"]')
    check(li.count() == 1 and 'done' not in (li.get_attribute('class') or '') and 'yeni kelime bir kez daha' in li.inner_text(), 'kart görevi yeniden açık: "1 yeni kelime bir kez daha"')
    pg.screenshot(path=f'{SH}/kart-yeniden.png', full_page=True)
    # kart oturumu bitince kapanır
    ev("import('./js/plan.js').then(P => P.updateDay({ kartAt: Date.now() + 1000 }))")
    pg.goto(BASE + '#/kartlar'); pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(1000)
    check('done' in (pg.locator('li[data-task="kart"]').get_attribute('class') or ''), 'kart oturumundan sonra görev yine ✓')
    # 3) Günde en çok 8 kelime yazdırılır
    n = ev("""Promise.all([import('./js/store.js'), import('./js/srs.js'), import('./js/util.js')]).then(([m, S, U]) => { const t = U.dayKey(), y = U.addDays(t, -2);
      let ok = 0; for (let i = 0; i < 11; i++) { const c = m.put('cards', { id: 'w' + i, word: 'word' + i, tr: 'x', state: 'relearn', ladder: 0, due: Date.now() - 1000, agDays: [y, U.addDays(t, -1)] }); if (S.useWrite(c)) ok++; }
      return [ok, S.useWrite(m.get('cards', 'w0'))]; })""")
    check(n[0] == 8 and n[1] is True, f'günde en çok 8 kelime yazma ({n[0]}), bugün yazılan yine yazılı')
    pg.goto(BASE + '#/kartlar'); pg.wait_for_timeout(1000)
    check('günde 8' in pg.inner_text('#view'), 'kartlar: "… günde 8" notu')
    c.close()
    # 4) Birikmiş tekrar freni: dünden kalan 70 tekrar → bugün en fazla 5 yeni
    c, pg = ctx(b, datetime.datetime(2026, 12, 2, 20, 0))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000)
    lim = pg.evaluate("""Promise.all([import('./js/store.js'), import('./js/plan.js')]).then(async ([m, P]) => {
      for (let i = 0; i < 70; i++) m.put('cards', { id: 'b' + i, word: 'bk' + i, tr: 'x', state: 'review', interval: 3, due: Date.now() - 2 * 864e5 });
      P.updateDay({ bklog: null }); // gün başı sayımı (ilk açılışta 0 sabitlenmişti)
      return P.newLimit(); })""")
    check(lim == 5, f'birikmiş 70 tekrar → yeni kelime 5 ({lim})')
    pg.goto(BASE + '#/kartlar'); pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(1000)
    check('birikmiş tekrar' in pg.locator('li[data-task="yeni"]').inner_text(), 'yeni kelime görevinde neden yazıyor')
    c.close()
    # 5) Program başlangıcı değişince hafta tarihleri ondan hesaplanır; geçen haftaki kısa deneme bu haftayı ✓ yapmaz
    c, pg = ctx(b, datetime.datetime(2026, 12, 20, 20, 0))  # Pazar
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000)
    pg.evaluate("import('./js/store.js').then(m => m.setSetting('progStart', '2026-12-07'))")
    pg.wait_for_timeout(400); pg.reload(); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(500)
    r = pg.evaluate("""Promise.all([import('./js/store.js'), import('./js/plan.js'), import('./js/tasks.js')]).then(async ([m, P, T]) => {
      m.put('mocks', { id: 'mk1', date: '2026-12-13', kind: 'kisa', size: 'mini', src: 'kisa', score: 50 });
      const w = await P.week(); return { n: w.n, dates: w.dates, done: T.kisaDoneThisWeek(w, 'mini') }; })""")
    check(r['n'] == 2 and r['dates'] == ['2026-12-14', '2026-12-20'] and r['done'] is False, f"hafta tarihleri başlangıçtan ({r})")
    c.close()
    # 6) Son 14 gün hafta içi: mini deneme + kart ana liste, gerisi isteğe bağlı
    c, pg = ctx(b, datetime.datetime(2027, 2, 16, 20, 0))  # Salı, 12 gün kala
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(800)
    main = pg.locator('ul.tasks:not(.extra) > li[data-task]').evaluate_all("els => els.filter(e => !e.closest('details')).map(e => e.dataset.task)")
    opt = pg.locator('div.optional-tasks li[data-task]').evaluate_all('els => els.map(e => e.dataset.task)')
    check(main[:1] == ['deneme'] and 'kart' in main and 'gramer' in opt and 'gramer' not in main, f'son 14 gün hafta içi: ana {main} · isteğe bağlı {opt}')
    pg.screenshot(path=f'{SH}/son14-hafta-ici.png', full_page=True)
    c.close()
    # 7) Son 14 gün Pazar (programda deneme yok): boş "Deneme" görevi yok
    c, pg = ctx(b, datetime.datetime(2027, 2, 21, 20, 0))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(800)
    check(pg.locator('li[data-task="deneme"]').count() == 0, 'son 14 gün Pazar: boş deneme görevi yok')
    c.close()
    # 8) Sınav günü: görev yok, sınav bandı var
    c, pg = ctx(b, datetime.datetime(2027, 2, 28, 7, 0))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(800)
    check(pg.locator('li[data-task]').count() == 0 and 'Bugün sınav' in pg.inner_text('#view'), 'sınav günü: görev listesi boş, "Bugün sınav."')
    pg.screenshot(path=f'{SH}/sinav-gunu.png', full_page=True)
    c.close()
    b.close()
print('errors:', errors)
if errors: fails.append('sayfa hatası')
print('FAILS:', len(fails))
raise SystemExit(1 if fails else 0)
