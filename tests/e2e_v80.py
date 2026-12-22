# v80: 3 sekme, Bugün yolu, Kapat geldiği yere döner, Araçlar menüsü, ders adımları
import os
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('dialog', lambda d: d.accept()); pg.set_default_timeout(6000)
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.path'); pg.wait_for_timeout(500)
    check(pg.locator('nav.tabs a:visible').count() == 3, '3 sekme')
    check(pg.locator('.start-btn').count() == 1 and pg.locator('.today-more[open]').count() == 0, 'Bugün: tek Başla, Diğer kapalı')
    pg.click('.start-btn'); pg.wait_for_timeout(1200)
    check(not pg.locator('nav.tabs').is_visible() and pg.inner_text('#backBtn') == 'Kapat', 'çalışırken sekme yok, Kapat var')
    pg.click('#backBtn'); pg.wait_for_timeout(600); check(pg.url.endswith('#/bugun'), 'Kapat → Bugün')
    for t, r in (('calis', 'Çalış'), ('eksikler', 'Durumum')):
        pg.click(f'nav.tabs a[href="#/{t}"]'); pg.wait_for_timeout(600); check(pg.inner_text('#topTitle') == r, f'sekme: {r}')
    check(pg.locator('main a[href="#/ayarlar"]').count() == 1 and pg.locator('main a[href="#/notlar"]').count() == 1, 'Durumum: Notlarım + Ayarlar')
    for href, title in (('kartlar', 'Kelime'), ('sorular', 'Soru'), ('okuma', 'Okuma'), ('dersler', 'Ders'), ('cikmis', 'Çıkmış sınavlar'), ('deneme', 'Kısa deneme')):
        pg.goto(BASE + '#/calis'); pg.wait_for_timeout(400); pg.click(f'.study a[href="#/{href}"]'); pg.wait_for_timeout(700)
        ok = pg.inner_text('#topTitle') == title and pg.inner_text('#backBtn').strip() == '‹ Çalış'
        pg.click('#backBtn'); pg.wait_for_timeout(400); check(ok and pg.url.endswith('#/calis'), f'Çalış → {title} → geri')
    pg.goto(BASE + '#/dersler'); pg.wait_for_timeout(500); pg.click('.next-lesson'); pg.wait_for_timeout(600)
    check(pg.locator('.lstep .card.lesson').count() == 2, 'Kısaca + kural tek ekranda')
    pg.click('.lskip'); pg.wait_for_timeout(200); check(pg.locator('button:has-text("Teste başla")').count() == 1 and not pg.locator('.lskip').is_visible(), 'Teste geç → son ekran')
    while pg.locator('.lprev').is_visible(): pg.click('.lprev')
    n = 0
    while pg.locator('.lnext').count(): pg.click('.lnext'); pg.wait_for_timeout(80); n += 1
    check(n >= 2 and pg.locator('button:has-text("Teste başla")').count() == 1, f'ders {n} adım + test')
    pg.click('.lprev'); check(pg.locator('.lnext').count() == 1, 'Önceki çalışıyor'); pg.click('.lnext')
    pg.click('button:has-text("Teste başla")'); pg.wait_for_selector('.opt'); check(pg.locator('.opt').count() == 5, 'ders testi açıldı')
    pg.click('#backBtn'); pg.wait_for_timeout(500); check(pg.url.endswith('#/dersler'), 'Kapat → Dersler')
    pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(400); pg.click('#toolsBtn'); check(pg.locator('#noteTop').is_visible() and pg.locator('#swTop').is_visible() and not pg.locator('#penFab').is_visible(), 'Araçlar: not + kronometre; listede kalem yok')
    pg.click('#swTop'); pg.wait_for_timeout(200); check(pg.locator('#swPanel:not(.hidden)').count() == 1, 'kronometre açılıyor')
    for r in ('bugun', 'calis', 'eksikler', 'sorular', 'dersler', 'dersler/baglac-zitlik', 'kartlar', 'okuma/p/p001', 'gramer/gunluk', 'ayarlar'):
        pg.goto(BASE + '#/' + r); pg.wait_for_timeout(500)
        if pg.evaluate('document.documentElement.scrollWidth') > 392: check(False, r + ' taşıyor')
    b.close()
print('Konsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails)); raise SystemExit(1 if fails or errors else 0)
