# v34: gramer notu → gramer kartı; günlük gramer başında sorulur; yanlış kelime kartı geri alınır
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v34'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '#/bugun'); pg.wait_for_selector('.hero', timeout=15000); pg.wait_for_timeout(600)
    ev = pg.evaluate
    ev("""import('./js/store.js').then(m => { m.setSetting('warmup', false);
      m.put('notes', { id: 'qN1', kind: 'quick', createdAt: Date.now() - 5000, text: 'so + sıfat + that\\nsuch + (a) + isim + that = o kadar ... ki', ctx: { type: 'ders', label: 'Ders · so...that', route: '#/dersler/so-such-too-enough' } });
      m.put('cards', { id: 'cBad', word: 'such', tr: 'isim', source: 'Not', state: 'new', createdAt: Date.now() }); })""")
    pg.goto(BASE + '#/notlar'); pg.wait_for_timeout(800)
    check(pg.locator('button:has-text("Kelime kartlarını sil")').count() == 1, 'nottan eklenmiş kelime kartı gösterildi (geri al)')
    pg.click('button:has-text("Kelime kartlarını sil")'); pg.wait_for_timeout(300)
    check(ev("import('./js/store.js').then(m => !m.get('cards', 'cBad'))"), 'yanlış kelime kartı silindi')
    pg.click('button:has-text("Karta çevir")'); pg.wait_for_timeout(200)
    check(pg.locator('.picker .btn.primary:has-text("Gramer kartı")').count() == 1, 'ders notunda varsayılan: Gramer kartı')
    pg.screenshot(path=f'{SH}/secim.png', full_page=True)
    pg.click('.picker button:has-text("Gramer kartı")'); pg.wait_for_timeout(300)
    check(pg.locator('button:has-text("✓ Gramer kartı")').count() == 1, 'not gramer kartı oldu')
    pg.goto(BASE + '#/gramer/gunluk'); pg.wait_for_timeout(1500)
    check(pg.locator('.gnote-card').count() == 1 and 'so + sıfat + that' in pg.inner_text('.gnote-front'), 'günlük gramer başında gramer notu soruldu')
    pg.click('button:has-text("Notu göster")'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SH}/gnot.png', full_page=True)
    pg.click('button:has-text("Hatırladım")'); pg.wait_for_timeout(800)
    check(pg.locator('.gnote-card').count() == 0 and pg.locator('.opt').count() >= 4, 'sonra sorular başladı')
    due = ev("import('./js/store.js').then(m => m.get('notes', 'qN1').gcard.due)")
    T = ev("import('./js/util.js').then(u => u.dayKey())")
    check(due > T, f'sonraki tekrar ileri tarihte ({due})')
    # Okuma: zorlandığın kelime işaretli, iyi bildiğin işaretsiz
    pg.goto(BASE + '#/okuma/p/p001'); pg.wait_for_timeout(1500)
    ws = pg.evaluate("[...document.querySelectorAll('.reader .w')].map(e => e.textContent.toLowerCase()).filter(w => /^[a-z]{5,}$/.test(w))")
    a, k = ws[3], ws[8]
    ev(f"""import('./js/store.js').then(m => {{ m.put('cards', {{ id: 'wk1', word: '{a}', tr: 'x', state: 'relearn', lapses: 2, interval: 1, reps: 4 }});
      m.put('cards', {{ id: 'kn1', word: '{k}', tr: 'y', state: 'known' }}); }})""")
    pg.goto(BASE + '#/bugun'); pg.goto(BASE + '#/okuma/p/p001'); pg.wait_for_timeout(1500)
    wa = pg.evaluate(f"[...document.querySelectorAll('.reader .w')].filter(e => e.textContent.toLowerCase() === '{a}').map(e => e.className)")
    wk = pg.evaluate(f"[...document.querySelectorAll('.reader .w')].filter(e => e.textContent.toLowerCase() === '{k}').map(e => e.className)")
    check(wa and all('weak' in c for c in wa) and wk and not any('weak' in c or 'saved' in c for c in wk), f'okumada zorlandığın kelime işaretli ({a}: {wa[:1]}), bildiğin işaretsiz ({k}: {wk[:1]})')
    pg.screenshot(path=f'{SH}/okuma-zayif.png')
    # Davet bağlantısı: salt-okur anahtar kaydedilir, senkron kapalı, adres temizlenir
    c2 = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c2.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    p2 = c2.new_page(); p2.on('pageerror', lambda e: errors.append(str(e)))
    p2.goto(BASE + '#/davet/github_pat_TEST123'); p2.wait_for_timeout(1800)
    st = p2.evaluate("[localStorage.getItem('yokdil.token'), localStorage.getItem('yokdil.packOnly'), location.hash]")
    check(st == ['github_pat_TEST123', '1', '#/bugun'], f'davet: anahtar kaydedildi, yalnız soru modu, adres temiz ({st[1:]})')
    p2.goto(BASE + '#/ayarlar'); p2.wait_for_timeout(1000)
    check(p2.locator('.packonly').count() == 1 and p2.locator('.set-share').count() == 0, 'davetli cihaz: "senkron kapalı" notu, paylaş kutusu yok')
    c2.close()
    ev("localStorage.setItem('yokdil.token', 'own_full_token')")
    pg.goto(BASE + '#/bugun'); pg.goto(BASE + '#/ayarlar'); pg.wait_for_timeout(1000)
    check(pg.locator('.set-share').count() == 1, 'kendi anahtarınla: "Arkadaşına gönder" kutusu')
    pg.click('.set-share summary'); pg.fill('.set-share input', 'github_pat_RO'); pg.click('.set-share button:has-text("Bağlantı oluştur")'); pg.wait_for_timeout(200)
    check(pg.locator('.set-share button:has-text("Bağlantıyı kopyala")').count() == 1, 'davet bağlantısı oluşturuldu')
    pg.screenshot(path=f'{SH}/paylas.png', full_page=True)
    pg.goto(BASE + '#/davet/github_pat_X'); pg.wait_for_timeout(1500)
    check(ev("localStorage.getItem('yokdil.token')") == 'own_full_token', 'kendi anahtarın varken davet bağlantısı onu ezmez')
    ev("localStorage.removeItem('yokdil.token')")
    # Karıştırılan çift: ikisi de görülmüşse arka yüzde fark; yazmada eşi yazınca uyarı
    ev("""import('./js/store.js').then(m => { const now = Date.now(), d = 86400000;
      m.put('cards', { id: 'cc1', word: 'cause', tr: 'neden olmak', state: 'review', interval: 3, due: now - 1000, reps: 3, lapses: 1, agDays: [] });
      m.put('cards', { id: 'cc2', word: 'cease', tr: 'durmak, son vermek', state: 'review', interval: 3, due: now + 9 * d, reps: 3 }); })""")
    pg.wait_for_timeout(300)
    r = ev("""Promise.all([import('./js/views/cards.js'), import('./js/data.js').then(d => d.confusables()), import('./js/store.js')]).then(([c, conf, m]) =>
      [c.confPartners(m.get('cards', 'cc1'), m.all('cards'), conf), c.confPartners({ word: 'cause' }, [{ word: 'cease', state: 'new' }], conf)])""")
    check(r[0] == [{'word': 'cease', 'tr': 'durmak, son vermek'}] and r[1] == [], f'karıştırma kutusu: eşi görülmüşse göster, yeni ise gösterme ({r})')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
