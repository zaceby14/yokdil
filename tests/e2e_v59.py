# v59: 25 dk odak modu kronometre panelinde — geri sayım, üst çubukta gösterim
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v59'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(400)
    pg.click('#swTop'); pg.wait_for_timeout(300)
    check(pg.locator('.foc-block').count() == 1 and '25:00' in pg.locator('.foc-big').inner_text(), 'panelde Odak · 25 dk var')
    pg.screenshot(path=f'{SH}/panel.png')
    pg.click('.foc-go'); pg.wait_for_timeout(1600)
    t = pg.locator('.foc-big').inner_text()
    check(t.startswith('24:'), f'odak geri sayıyor ({t})')
    check('focusing' in (pg.locator('#swTop').get_attribute('class') or '') and pg.locator('#toolsBtn .tools-time').inner_text().startswith('24:'), 'üst çubukta odak geri sayımı')
    # Duraklat kalanı korur
    pg.click('.foc-go'); pg.wait_for_timeout(300)
    paused = pg.locator('.foc-big').inner_text()
    pg.wait_for_timeout(1200)
    check(pg.locator('.foc-big').inner_text() == paused, 'duraklatınca durur')
    check(pg.locator('.foc-go').inner_text() == 'Devam', 'duraklatınca "Devam"')
    # Sıfırla
    pg.click('.foc-reset'); pg.wait_for_timeout(200)
    check(pg.locator('.foc-big').inner_text() == '25:00', 'sıfırla → 25:00')
    # Eski günün "Günün soruları" oturumu + bugünkü (görev bitti) → "Devam" banner'ı çıkmaz
    ev = pg.evaluate
    ev("""Promise.all([import('./js/store.js'), import('./js/util.js')]).then(([m, u]) => { const t = u.dayKey();
      m.put('sessions', { id: 'gunluk:2020-01-01', name: 'Günün soruları', route: '#/sorular/gramer', i: 9, picks: {0:0}, total: 12, done: false, at: Date.now() - 9e8 });
      m.put('sessions', { id: 'gunluk:' + t, name: 'Günün soruları', route: '#/sorular/gramer', i: 1, picks: {0:0}, total: 9, done: false, at: Date.now() });
      m.put('days', { ...(m.get('days', t) || { id: t }), id: t, tasks: { ...(m.get('days', t)?.tasks || {}), gramer: true } }); })""")
    pg.goto(BASE + '#/okuma'); pg.wait_for_timeout(200); pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(700)
    banners = pg.locator('.resume').all_inner_texts()
    check(not any('Günün soruları' in x for x in banners), f'eski/biten "Günün soruları" Devam banner\'ı yok ({banners})')
    left = ev("import('./js/store.js').then(m => !m.get('sessions','gunluk:2020-01-01'))")
    check(left, 'eski günün günlük oturumu silindi')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
