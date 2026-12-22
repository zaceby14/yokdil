# v51: Sorular sınav bölümlerine göre (Kelime & Gramer · Cümle · Paragraf · Çıkmış · Deneme) · "Günün soruları" · soru etiketi (tip · bölüm) · Ek çalış
import os, re, datetime
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH = '/home/claude/shots/v51'; os.makedirs(SH, exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

SEC = r' · (Kelime & Gramer|Cümle|Paragraf)$'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block', timezone_id='Europe/Istanbul')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    c.clock.install(time=datetime.datetime(2026, 11, 30, 20, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=3))))
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    ev = pg.evaluate
    def go(r, ms=900): pg.goto(BASE + '#/' + r); pg.wait_for_timeout(ms)
    def ow(): return ev("document.documentElement.scrollWidth > innerWidth + 1")
    go('bugun', 1500)
    ev("import('./js/store.js').then(m => m.setSetting('warmup', false))")

    # 1) Sekmeler
    go('gramer')
    check(pg.locator('a.sec-back[href="#/sorular"]').count() == 1, 'bölüm ekranı → geri Sorular')
    check(pg.inner_text('#topTitle') == 'Kelime ve gramer' and pg.locator('.tabs a.active span').inner_text() == 'Çalış' and pg.inner_text('#backBtn').strip() == '‹ Soru', 'başlık, alt menü Çalış, geri Soru')
    go('sorular')
    rows = pg.locator('.sec-menu a').evaluate_all("as => as.map(a => a.getAttribute('href'))")
    check(rows == ['#/gramer', '#/cumle', '#/paragraf'], f'Sorular: 3 bölüm ({rows})')
    go('calis'); rows = pg.locator('.study a').evaluate_all("as => as.map(a => a.getAttribute('href'))")
    check(rows == ['#/kartlar', '#/sorular', '#/okuma', '#/dersler', '#/cikmis', '#/deneme'], f'Çalış: 6 giriş ({rows})'); go('sorular')
    check(pg.locator('main a[href="#/ek"]').count() == 1 and pg.locator('.gobtn').count() == 1, 'Sorular: tek büyük düğme + Ek çalış')
    go('gramer')

    # 2) Sınıflama
    types = lambda: pg.locator('main ul.type-list li').evaluate_all("ls => ls.map(l => l.dataset.type)")
    t_kg = types()
    topics = pg.locator('main ul.topic-list li').evaluate_all("ls => ls.map(l => l.dataset.topic)")
    check(t_kg == ['bosluk', 'cloze'], f'Kelime & Gramer tipleri: {t_kg}')
    check('cumle-tamamlama-kurallari' not in topics and 'kelime' in topics and 'baglac-zitlik' in topics, f'Kelime & Gramer konuları: gramer + kelime, cümle tamamlama yok ({len(topics)})')
    lists = ' '.join(pg.locator('main ul.type-list, main ul.topic-list').all_inner_texts())
    check(not re.search(r'İlgisiz|Çeviri|Cümle tamamlama|Paragraf|Yakın anlam', lists), 'Kelime & Gramer: gramer dışı tip/konu yok')
    check('sınavda 20 soru' in lists and 'sınavda 10 soru' in lists and '~13,8/sınav' in lists, 'sınavda N soru etiketleri')
    pg.screenshot(path=f'{SH}/m-kelime-gramer.png')
    check(not ow(), 'telefon: Kelime & Gramer taşma yok')
    go('cumle')
    t_c = types()
    check(t_c == ['cumle-tamamlama', 'ceviri-en-tr', 'ceviri-tr-en', 'yakin-anlam'], f'Cümle tipleri (yakın anlam sonda): {t_c}')
    check("YDS ek · YÖKDİL'de yok" in pg.inner_text('li[data-type="yakin-anlam"]'), 'yakın anlam: YDS ek işareti')
    check(pg.locator('li[data-topic="cumle-tamamlama-kurallari"]').count() == 1, 'cümle tamamlama kuralları Cümle altında')
    check('sınavda 11 soru' in pg.inner_text('li[data-type="cumle-tamamlama"]'), 'cümle tamamlama: sınavda 11 soru')
    pg.screenshot(path=f'{SH}/m-cumle.png'); check(not ow(), 'telefon: Cümle taşma yok')
    go('paragraf')
    t_p = types()
    check(t_p == ['paragraf', 'paragraf-tamamlama', 'ilgisiz'], f'Paragraf tipleri: {t_p}')
    check('anlam bütünlüğünü bozan' in pg.inner_text('li[data-type="ilgisiz"]') and 'sınavda 6 soru' in pg.inner_text('li[data-type="ilgisiz"]'), 'ilgisiz cümle Paragraf altında, sınavda 6 soru')
    check(pg.locator('a.okuma-link[href="#/okuma"]').count() == 1, 'Paragraf: Okuma ekranı bağlantısı')
    pg.screenshot(path=f'{SH}/m-paragraf.png'); check(not ow(), 'telefon: Paragraf taşma yok')
    # 3) Eski rotalar
    go('alistirma', 800); check(pg.url.endswith('#/sorular'), f'#/alistirma → Sorular ({pg.url})')
    go('sorular', 800); check(pg.url.endswith('#/sorular'), '#/sorular kendi ekranı')
    go('alistirma/ilgisiz', 1200)
    check(pg.locator('.opt').count() >= 4 and pg.locator('a.sec-back[href="#/paragraf"]').count() == 1, 'eski #/alistirma/ilgisiz çalışır, geri → Paragraf')
    tg = pg.locator('.qlabel').first.inner_text()
    check(tg.endswith('· Paragraf'), f'tip oturumu etiketi ({tg})')
    go('alistirma/ceviri-en-tr', 1000); check(pg.locator('a.sec-back[href="#/cumle"]').count() == 1, 'çeviri oturumu → Cümle')
    gid = ev("fetch('data/grammar.json').then(r => r.json()).then(G => G.filter(q => (q.type || 'bosluk') === 'bosluk').slice(0, 3).map(q => q.id))")
    ev(f"import('./js/store.js').then(m => m.put('sessions', {{ id: 'alistirma:bosluk', name: 'Cümlede boşluk', route: '#/alistirma/bosluk', i: 1, right: 1, picks: {{ 0: 0 }}, total: 3, keys: {gid}, done: false, at: Date.now() }}))")
    go('bugun', 900)
    check(pg.locator('a.banner.resume[href="#/alistirma/bosluk"]').count() == 1, 'yarım kalan eski oturum Bugün\'de')
    pg.click('a.banner.resume[href="#/alistirma/bosluk"]'); pg.wait_for_timeout(900)
    check(pg.locator('.card.resume').count() == 1, 'eski oturum: kaldığın yerden devam')
    pg.click('.card.resume button.primary'); pg.wait_for_timeout(700)
    check('2/3' in pg.inner_text('.qhead') or '2 / 3' in pg.inner_text('.qhead'), f"devam: 2. soru ({pg.inner_text('.qhead')[:40]})")
    go('gramer/konu/cumle-tamamlama-kurallari', 1000)
    check(pg.locator('a.btn.small[href="#/cumle"]').count() == 1, 'cümle tamamlama kuralları konusu → geri Cümle')

    # 4) Görev adı
    go('bugun', 1000)
    lt = pg.inner_text('li[data-task="gramer"]')
    check('Günün soruları' in lt and 'Gramer' not in lt, f'Bugün görevi: Günün soruları ({lt.strip()[:40]})')
    check(pg.locator('a.ek-link[href="#/ek"]').count() == 1, 'Bugün: Ek çalış girişi')

    # 5) Ek çalış: görevi işaretlemez
    go('gramer/gunluk', 1500)  # günlük set bugün oluşsun (ek set onunla çakışmamalı)
    go('bugun', 900)
    d0 = ev("import('./js/plan.js').then(P => P.dayRec())")
    check(len(d0.get('gset') or []) > 0, 'günlük set oluştu')
    pg.click('a.ek-link'); pg.wait_for_timeout(900)
    ks = pg.locator('ul.ek-list li').evaluate_all("ls => ls.map(l => l.dataset.ek)")
    check(ks == ['kart', 'yeni', 'karisik', 'hata', 'kg', 'cumle', 'paragraf', 'okuma', 'kisa', 'cikmis'], f'Ek çalış satırları: {ks}')
    check(pg.inner_text('#topTitle') == 'Ek çalış', 'Ek çalış başlığı')
    pg.screenshot(path=f'{SH}/m-ek.png', full_page=True); check(not ow(), 'telefon: Ek çalış taşma yok')
    hrefs = pg.locator('ul.ek-list li a').evaluate_all("as => as.map(a => a.getAttribute('href'))")
    for hr in hrefs:
        pg.goto(BASE + hr); pg.wait_for_timeout(900)
        if 'Hata:' in pg.inner_text('#view') or pg.locator('#view h2, #view .opt, #view .nf-head, #view .card, #view .gobtn').count() == 0: check(False, f'Ek: {hr} açılmadı')
    check(len(hrefs) >= 8, f'Ek çalış bağlantıları açılıyor ({len(hrefs)})')
    # Ek karışık set: 3 bölümden, etiketli; bitince görev işaretlenmez
    go('gramer/ek', 1500)
    tags, n = [], 0
    while pg.locator('.opt').count() and n < 20:
        tags.append(pg.locator('.qlabel').first.inner_text())
        pg.locator('.opt').first.click(); pg.wait_for_timeout(150)
        pg.click('button:has-text("Sonraki"), button:has-text("Bitir")'); pg.wait_for_timeout(250); n += 1
    secs = {re.search(SEC, t).group(1) for t in tags if re.search(SEC, t)}
    check(len(tags) >= 8 and len(secs) == 3, f'Ek set: {len(tags)} soru, 3 bölüm ({secs})')
    check(pg.locator('button.ek-again').count() == 1, 'Ek set sonu: Bir set daha')
    d1 = ev("import('./js/plan.js').then(P => P.dayRec())")
    check(not (d1.get('tasks') or {}).get('gramer') and d1.get('gset') == d0.get('gset'), 'Ek set günlük görevi işaretlemedi, günlük set aynı')
    gs = set(d0.get('gset') or []) | set(d0.get('tset') or [])
    lg = ev("import('./js/store.js').then(m => m.all('grammarLog').map(l => l.q))")
    check(not any(q in gs for q in lg), 'Ek set bugünkü günlük set sorularını kullanmadı')
    # Ek hata: doğru cevap takvimi öne almaz, hata görevi değişmez
    g0 = ev("fetch('data/grammar.json').then(r => r.json()).then(G => G.find(q => q.id === 'g0001'))")
    ev("import('./js/store.js').then(m => m.put('mistakes', { id: 'g0001', kind: 'gramer', topic: '" + g0['topic'] + "', dtype: 'bosluk', stage: 1, streak: 0, due: '2026-12-09', wrongs: 1 }))")
    go('ek', 800)
    check(pg.locator('li[data-ek="hata"] a[href="#/gramer/yanlis/hepsi"]').count() == 1, 'Ek: hata tekrarı açık (bekleyen yanlış)')
    go('gramer/yanlis/hepsi', 1200)
    pg.locator('.opt').nth(g0['answer']).click(); pg.wait_for_timeout(200)
    m = ev("import('./js/store.js').then(m => m.get('mistakes', 'g0001'))")
    check(m['due'] == '2026-12-09' and not m.get('solved'), f"ek hata doğru: tekrar günü aynı ({m['due']})")
    # Ek yeni kelime: günlük sayı ve görev değişmez
    r = ev("""Promise.all([import('./js/srs.js'), import('./js/plan.js')]).then(async ([S, P]) => {
      const dq = await S.newQueue(), xq = await S.extraQueue();
      const id = q => q.card ? q.card.id : 'w:' + q.word.id;
      const ds = new Set(dq.map(id)); const before = P.dayRec().newDone || 0;
      const card = xq[0].card || S.cardFromWord(xq[0].word); S.introduce(card, true, true);
      return { n: xq.length, overlap: xq.some(q => ds.has(id(q))), before, after: P.dayRec().newDone || 0, yeni: !!(P.dayRec().tasks || {}).yeni, extra: P.dayRec().newExtra || 0 }; })""")
    check(r['n'] == 5 and not r['overlap'] and r['before'] == r['after'] and not r['yeni'] and r['extra'] == 1, f'ek yeni kelime: günlük kuyruktan ayrı, görev/sayı değişmez ({r})')
    go('kartlar/yeni/ek', 1500)
    check(pg.locator('.nf-head').count() == 1, 'ek yeni kelime akışı açılıyor')
    d2 = ev("import('./js/plan.js').then(P => P.dayRec().tasks || {})")
    check(not d2.get('gramer') and not d2.get('yeni') and not d2.get('hata'), f'Ek çalış sonrası görevler açık ({d2})')

    # 6) Günün soruları: her soruda tip · bölüm etiketi, kural adı yok
    go('gramer/gunluk', 1500)
    pg.screenshot(path=f'{SH}/m-gunun-sorulari.png')
    tags, n = [], 0
    while pg.locator('.opt').count() and n < 20:
        tags.append(pg.locator('.qlabel').first.inner_text())
        pg.locator('.opt').first.click(); pg.wait_for_timeout(150)
        pg.click('button:has-text("Sonraki"), button:has-text("Bitir")'); pg.wait_for_timeout(250); n += 1
    bad = [t for t in tags if not re.search(SEC, t) or ':' in t]
    check(len(tags) >= 9 and not bad, f'günün soruları: {len(tags)} soruda bölüm etiketi ({bad[:3]})')
    check(any('Paragraf' in t for t in tags) and any('Cümle' in t for t in tags) and any('Kelime & Gramer' in t for t in tags), 'günün soruları 3 bölümden')
    check((ev("import('./js/plan.js').then(P => P.dayRec().tasks || {})") or {}).get('gramer'), 'günün soruları bitince görev ✓')
    s = ev("import('./js/ctx.js').then(C => C.pageName('#/gramer/gunluk'))")
    check(s == 'Günün soruları', 'not bağlamı: Günün soruları')
    c.close()

    # 7) PC 1366×768
    c2 = b.new_context(viewport={'width': 1366, 'height': 768}, service_workers='block'); c2.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    p2 = c2.new_page(); p2.on('pageerror', lambda e: errors.append(str(e))); p2.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    p2.goto(BASE + '#/bugun'); p2.wait_for_timeout(1200)
    for r in ['gramer', 'cumle', 'paragraf', 'ek']:
        p2.goto(BASE + '#/' + r); p2.wait_for_timeout(900)
        check(not p2.evaluate("document.documentElement.scrollWidth > innerWidth + 1"), f'PC: {r} taşma yok')
        p2.screenshot(path=f'{SH}/pc-{r}.png')
    c2.close()
    b.close()
print('errors:', errors)
if errors: fails.append('sayfa hatası')
print('FAILS:', len(fails))
raise SystemExit(1 if fails else 0)
