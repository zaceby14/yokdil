# v55: ters mod varsayılan açık; yeni kelimede her zaman soru-şeklinde tanışma; elenmiş şıkka dokunmak seçmez
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v55'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); ev = pg.evaluate
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(500)

    # 1) Ters mod varsayılan açık: tek (tek sayılı) tekrarlı review kartı Türkçe yüzle gelir
    ev("""import('./js/store.js').then(m => { const now = Date.now();
      m.put('cards', { id: 'rv1', word: 'mitigate', tr: 'hafifletmek, azaltmak', state: 'review', interval: 4, ease: 2.5, reps: 1, due: now - 1000, hist: ['g'] }); })""")
    pg.goto(BASE + '#/kartlar/calis'); pg.wait_for_timeout(700)
    fword = pg.locator('.fword').inner_text() if pg.locator('.fword').count() else ''
    check('hafiflet' in fword.lower(), f'ters mod varsayılan açık: ön yüz Türkçe ({fword})')
    pg.click('button:has-text("Göster")'); pg.wait_for_timeout(300)
    check(pg.locator('.back .ftr').count() and 'mitigate' in pg.inner_text('.back'), 'ters: arka yüzde İngilizce kelime')
    pg.screenshot(path=f'{SH}/ters.png')

    # 2) Ayardan kapatılabilir
    pg.goto(BASE + '#/ayarlar'); pg.wait_for_timeout(500)
    rc = ev("import('./js/store.js').then(m => m.settings().reverse !== false)")
    check(rc, 'ayar: ters mod varsayılan açık görünür')

    # 3) Yeni kelimede ilk adım soru-şeklinde (şıklar var)
    ev("import('./js/store.js').then(m => m.setSetting('reverse', false))")
    pg.goto(BASE + '#/kartlar/yeni'); pg.wait_for_timeout(1200)
    head = pg.locator('.nf-head b').inner_text() if pg.locator('.nf-head b').count() else ''
    opts = pg.locator('.opts .opt').count()
    check(head == 'Tanış' and opts >= 4, f'yeni kelime: soru-şeklinde tanışma ({head}, {opts} şık)')
    pg.screenshot(path=f'{SH}/tanis.png')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
