# v57: derste çeldirici + 📓 Deftere blokları; Defter rehberi ekranı; yazma oturumu bitiş skoru
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v57'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); ev = pg.evaluate
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(400)

    # 1) Ders: çeldirici + 📓 Deftere blokları görünür
    pg.goto(BASE + '#/dersler/baglac-zitlik'); pg.wait_for_timeout(500)
    txt = pg.locator('#view').inner_text()
    check('Çeldirici / sık hata' in txt, 'derste "Çeldirici / sık hata" bloğu var')
    check('📓 Deftere' in txt and 'Deftere başlık' in txt, 'derste "📓 Deftere" bloğu + başlık önerisi var')
    check("ÖSYM'de nasıl çıkar" in txt, 'derste "ÖSYM\'de nasıl çıkar" notu var')
    pg.screenshot(path=f'{SH}/ders-zengin.png', full_page=True)

    # 2) Defter rehberi ekranı: Dersler listesinden link + açılış
    pg.goto(BASE + '#/dersler'); pg.wait_for_timeout(400)
    check(pg.locator('.defter-link').count() == 1, 'Dersler sayfasında Defter rehberi linki var')
    pg.goto(BASE + '#/dersler/defter'); pg.wait_for_timeout(400)
    gt = pg.locator('#view').inner_text()
    check('Defter rehberi' in gt and 'Yazma defteri' in gt and 'konuya böl' in gt, 'Defter rehberi ekranı açıldı')
    check(pg.locator('.defter-ornek pre').count() == 1, 'Örnek sayfa düzeni (pre) görünür')
    pg.screenshot(path=f'{SH}/defter-rehberi.png', full_page=True)

    # 3) Yazma oturumu: tek yazma kartı → doğru yaz → bitişte skor
    ev("""import('./js/util.js').then(u => import('./js/store.js').then(m => {
      for (const c of m.all('cards')) m.del('cards', c.id);
      m.setSetting('reverse', false);
      const t1 = u.addDays(u.dayKey(), -1), t2 = u.addDays(u.dayKey(), -2);
      m.put('cards', { id: 'wr1', word: 'mitigate', tr: 'hafifletmek', ex: 'The coating helps ---- roll wear.',
        state: 'review', interval: 4, ease: 2.5, reps: 2, due: Date.now() - 1000, hist: ['g','g'],
        agDays: [t2, t1], wr: { ok: 0, day: '' } });
    }))""")
    pg.goto(BASE + '#/bugun'); pg.wait_for_timeout(250)
    pg.goto(BASE + '#/kartlar/calis'); pg.wait_for_timeout(800)
    wi = pg.locator('.write-in')
    check(wi.count() == 1, 'yazma kartı giriş kutusu açıldı')
    pg.screenshot(path=f'{SH}/yazma-kart.png')
    wi.fill('mitigate'); pg.locator('.write-btns button:has-text("Kontrol")').click(); pg.wait_for_timeout(400)
    check(pg.locator('.write-msg.ok').count() == 1, 'doğru yazınca "Doğru" geri bildirimi')
    # notlar açıldı → kartı derecelendir (İyi) ve oturumu bitir
    pg.wait_for_selector('.grades:not(.hidden)', timeout=4000)
    pg.locator('.g-good').click(); pg.wait_for_timeout(500)
    ws = pg.locator('.write-score')
    check(ws.count() == 1 and '1/1' in ws.inner_text(), f'bitiş kartında yazma skoru ({ws.inner_text() if ws.count() else "-"})')
    # günlük kayıt da yazıldı mı
    day = ev("import('./js/plan.js').then(m => m.dayRec())")
    check(day.get('wrote') == 1 and day.get('wrOk') == 1, f'günlük yazma sayacı ({day.get("wrote")}/{day.get("wrOk")})')
    pg.screenshot(path=f'{SH}/yazma-skor.png', full_page=True)
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
