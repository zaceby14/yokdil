# v60: cevap geri bildiriminde "Şıkların nedenleri" katlanır listesi (her yanlış şık için gerekçe)
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v60'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    # Cümle tamamlama oturumu
    pg.goto(BASE + '#/alistirma/cumle-tamamlama'); pg.wait_for_selector('.opt', timeout=15000); pg.wait_for_timeout(300)
    check(pg.locator('.opt').count() == 5, 'cümle-tamamlama: 5 şık açıldı')
    # Cevapla (0. şık) → geri bildirim
    pg.locator('.opt').nth(0).click(); pg.wait_for_timeout(400)
    check(pg.locator('.opt.done').count() == 5 and pg.locator('.opt.right').count() == 1, 'cevaplama çalışıyor: şıklar kilitlendi, doğru işaretli')
    check(pg.locator('.actbar button').is_visible(), 'Sonraki/Bitir butonu çıktı')
    # "Şıkların nedenleri" katlanır: varsayılanda kapalı, tek dokunuşla açılır
    det = pg.locator('details.ex-more')
    check(det.count() == 1, '"Şıkların nedenleri" katlanır bloğu var')
    check('Diğer şıklar ve kural' in det.locator('summary').inner_text(), 'etiket "Diğer şıklar ve kural"')
    check(not det.locator('.reason-list li').first.is_visible(), 'varsayılanda kapalı (liste görünmez)')
    det.locator('summary').click(); pg.wait_for_timeout(300)
    n = det.locator('.reason-list li').count()
    check(n >= 2, f'açınca birden fazla yanlış şık gerekçesi listelenir ({n})')
    letters = [x.strip() for x in det.locator('.reason-list li .rl').all_inner_texts()]
    check(all(l[0] in 'ABCDE' for l in letters if l), f'şıklar harfli listelenir ({letters})')
    txt = det.locator('.reason-list li').first.inner_text()
    check(len(txt) > 3, 'her satırda gerekçe metni var')
    pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SH}/siklar-nedenleri.png', full_page=True)
    # Sonraki soruya geçiş hâlâ çalışıyor
    pg.locator('.actbar button').first.click(); pg.wait_for_timeout(400)
    check(pg.locator('.opt').count() >= 2, 'Sonraki ile yeni soru/bitiş geldi')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
