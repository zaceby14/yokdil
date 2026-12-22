# v58: 6 derse "ÖSYM tipi örnek" bloğu + telefon sadeleştirme (Kural notlarım / Alıştırmalar katlanır)
import os, sys
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v58'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

# ders id -> (doğru cevap metni, çeldirici anahtar sözcüğü)
OSYM = {
    'baglac-zitlik':     'Although',
    'edat-esdizim':      'on',
    'phrasal-verbs':     'run out of',
    'baglac-neden-amac': 'so that',
    'relative':          'which',
    'zaman-uyumu':       'has fallen',
}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(400)

    # 1) Her derste "ÖSYM tipi örnek" bloğu var, markdown render oluyor (seçenek listesi + cevap)
    for lid, ans in OSYM.items():
        pg.goto(BASE + '#/dersler/' + lid); pg.wait_for_timeout(500)
        view = pg.locator('#view')
        txt = view.inner_text()
        ok_h = 'ÖSYM tipi örnek' in txt
        # md.js listesi: A)..E) beş madde + doğru cevap satırı + çeldirici satırı
        osym_card = pg.locator('section.lesson:has-text("ÖSYM tipi örnek")').first
        has_card = osym_card.count() >= 1
        lis = osym_card.locator('ul li').count() if has_card else 0
        html = osym_card.inner_html() if has_card else ''
        check(ok_h and has_card, f'{lid}: "ÖSYM tipi örnek" bloğu var')
        check(lis >= 5, f'{lid}: en az 5 şık (A-E) liste olarak render ({lis})')
        check('Cevap:' in txt and ans in txt, f'{lid}: doğru cevap işaretli ({ans})')
        check('Çeldirici' in txt, f'{lid}: çeldirici açıklaması var')
        check('<b>' in html, f'{lid}: **kalın** markdown render oldu')
    pg.goto(BASE + '#/dersler/relative'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{SH}/osym-ornek-relative.png', full_page=True)

    # 2) Ana ekranlar sadeleştirmeden sonra da ana eylemleriyle açılıyor
    # Bugün
    pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(500)
    check(pg.locator('.hero').count() == 1 and pg.locator('ul.tasks').count() >= 1, 'Bugün: hero + görev listesi')
    # Kartlar: Çalış/Liste/Ekle seg + Kelime tara + katlanır Alıştırmalar
    pg.goto(BASE + '#/kartlar'); pg.wait_for_timeout(500)
    kt = pg.locator('#view').inner_text()
    check(pg.locator('.seg a').count() >= 3 and pg.locator('a[href="#/kartlar/tara"]').count() == 1, 'Kartlar: sekmeler + Kelime tara')
    check(pg.locator('details.pract-more').count() == 1 and 'Alıştırmalar' in kt, 'Kartlar: Alıştırmalar tek katlanır başlıkta')
    check(pg.locator('details.pract-more .btn.wide').count() == 4, 'Kartlar: 4 alıştırma girişi katlanır grupta duruyor')
    # Sorular: sekmeler + Günün soruları + katlanır Kural notlarım
    pg.goto(BASE + '#/gramer'); pg.wait_for_timeout(500)
    st = pg.locator('#view').inner_text()
    check(pg.locator('a.sec-back[href="#/sorular"]').count() == 1, 'Gramer: geri Sorular')
    nw = pg.locator('details.notes-wrap')
    check(nw.count() == 1 and 'Kural notlarım' in st, 'Sorular: Kural notlarım tek katlanır başlıkta')
    check(nw.evaluate('e => e.open') == False, 'Sorular: Kural notlarım varsayılan kapalı')
    # açılınca ekleme kutusu görünür
    pg.evaluate("document.querySelector('.notes-wrap')?.setAttribute('open','')"); pg.wait_for_timeout(150)
    check(pg.locator('.notes-wrap textarea').is_visible() and pg.locator('.notes-wrap button:has-text("Not ekle")').count() == 1, 'Sorular: açılınca not ekleme formu gelir')
    pg.screenshot(path=f'{SH}/sorular-sade.png', full_page=True)
    # Dersler: Defter rehberi + ders listesi
    pg.goto(BASE + '#/dersler'); pg.wait_for_timeout(400)
    check(pg.locator('.defter-link').count() == 1 and pg.locator('.lgroup').count() >= 1, 'Dersler: Defter rehberi + ders grupları')
    # Ayarlar
    pg.goto(BASE + '#/ayarlar'); pg.wait_for_timeout(400)
    at = pg.locator('#view').inner_text()
    check('GitHub' in at and 'Hedef puan' in at, 'Ayarlar: anahtar + temel ayarlar')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
sys.exit(1 if fails or errors else 0)
