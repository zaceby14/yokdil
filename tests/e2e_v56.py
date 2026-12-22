# v56: ters ipucu (ilk/son harf); kelimeyi listeden çıkar + Ayarlar'dan geri al; son cevapta "Devam" kalmaz
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v56'; os.makedirs(SH, exist_ok=True)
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

    # Ters ipucu: ilk harf + harf sayısı görünür, "?" ye dokununca son harf açılır
    ev("""import('./js/store.js').then(m => m.put('cards', { id: 'rh', word: 'mitigate', tr: 'hafifletmek', state: 'review', interval: 4, ease: 2.5, reps: 1, due: Date.now() - 1000, hist: ['g'] }))""")
    pg.goto(BASE + '#/kartlar/calis'); pg.wait_for_timeout(700)
    hint = pg.locator('.rev-hint')
    check(hint.count() == 1 and 'harf' in hint.inner_text() and hint.locator('b').inner_text() == 'm', f'ters ipucu: ilk harf + uzunluk ({hint.inner_text() if hint.count() else "-"})')
    pg.locator('.rev-last').click(); pg.wait_for_timeout(100)
    check(pg.locator('.rev-last.shown').inner_text() == 'e', 'ters ipucu: dokununca son harf (e)')
    pg.screenshot(path=f'{SH}/ipucu.png')

    # Listeden çıkar: yalnız obsolete due olsun; onay diyaloğunu kabul et
    pg.on('dialog', lambda d: d.accept())
    ev("""import('./js/store.js').then(m => { for (const c of m.all('cards')) m.del('cards', c.id); m.setSetting('reverse', false);
      m.put('cards', { id: 'sk', word: 'obsolete', tr: 'eski, modası geçmiş', state: 'review', interval: 2, ease: 2.5, reps: 2, due: Date.now() - 1000, hist: ['g','g'] }); })""")
    pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(250)
    pg.goto(BASE + '#/kartlar/calis'); pg.wait_for_timeout(700)
    check(pg.locator('.fword').count() and pg.locator('.fword').first.inner_text().startswith('obsolete') and pg.locator('.skip-card').count() == 1, 'kartta "bu kelimeyi çıkar" butonu var')
    pg.screenshot(path=f'{SH}/cikar.png')
    pg.locator('.skip-card').click(); pg.wait_for_timeout(300)
    st = ev("import('./js/store.js').then(m => (m.all('cards').find(c => c.word === 'obsolete')||{}).state)")
    check(st == 'skip', f'çıkarılan kelime state=skip ({st})')
    pg.goto(BASE + '#/ayarlar'); pg.wait_for_timeout(500)
    sb = pg.locator('.set-skip')
    check(sb.count() == 1 and 'obsolete' in sb.text_content(), 'Ayarlar: çıkarılan kelime listede')
    pg.locator('.set-skip').evaluate("d => d.open = true"); pg.wait_for_timeout(100)
    pg.locator('.skip-row button:has-text("Geri al")').first.click(); pg.wait_for_timeout(300)
    st2 = ev("import('./js/store.js').then(m => (m.all('cards').find(c => c.word === 'obsolete')||{}).state)")
    check(st2 == 'new', f'geri al → state=new ({st2})')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
