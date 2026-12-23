# v82: baştan sona inceleme düzeltmeleri
import os, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/').split('#')[0]
fails = 0
def check(ok, m):
    global fails
    print(('ok   ' if ok else 'FAIL ') + m); fails += 0 if ok else 1
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    go = lambda r: (pg.goto(BASE + '#/' + r), pg.wait_for_timeout(1100))
    ev = pg.evaluate
    go('bugun')
    check(pg.locator('li[data-task="kart"]').count() == 0, 'ilk gün: bekleyen kart yokken boş "Kart tekrarı" görevi yok')
    a = pg.inner_text('li[data-task="yeni"]'); go('kartlar'); k = pg.inner_text('.go-new')
    import re
    m1, m2 = re.search(r'(\d+) d', a.split('kart')[-1]), re.search(r'~(\d+) dk', k)
    check(m1 and m2 and m1.group(1) == m2.group(1), f'yeni kelime süresi iki ekranda aynı ({m1 and m1.group(1)} / {m2 and m2.group(1)})')
    r = ev("""async () => { const T = await import('./js/tappable.js');
      const f = t => [...T.tappable(t).el.querySelectorAll('.blank')].map(b => [b.dataset.b, b.classList.contains('own')]);
      return { ex: f('It is (17) ---- and (18) ---- too.'), one: f('The ---- is red.'), two: f('A ---- b ---- c.'),
        q: [T.askedBlank('(3)'), T.askedBlank('Parçadaki (20) numaralı boşluk?'), T.askedBlank('Cümle (2020) yılında')] } }""")
    check(r['ex'] == [['17', True], ['18', True]], f'sınav parçası: boşluk numarası metindeki numara {r["ex"]}')
    check(r['one'] == [['1', True]] and [x[1] for x in r['two']] == [False, False], 'tek boşlukta numara yok, iki boşlukta var')
    check(r['q'] == ['3', '20', None], f'sorulan boşluk numarası {r["q"]}')
    ask = ev("import('./js/quiz.js').then(Q => [Q.isAsk('Cümleyi en uygun şekilde tamamlayan ifadeyi seçin.'), Q.isAsk('(4)'), Q.isAsk('What is the passage about?')])")
    check(ask == [True, True, False], 'bitiş listesi: yönerge yerine metin')
    for rt, t in (('kartlar/liste', 'Kelime listem'), ('kartlar/ekle', 'Kelime ekle'), ('notlar', 'Notlarım')):
        go(rt); check(pg.inner_text('#topTitle') == t, f'başlık: {t}')
    check(pg.locator('h2.dup').count() == 1 and 'Araçlar' in pg.inner_text('#view'), 'Notlarım: başlık bir kez, "Araçlar › Not al" tarifi')
    go('gramer/hata'); check(pg.locator('.endnext a').count() == 1 and 'bugün 0' not in pg.inner_text('#view'), 'boş hata tekrarı: sıradaki iş düğmesi')
    go('cikmis'); bx = pg.locator('.card.empty .btn').bounding_box(); check(bx and bx['height'] < 60, 'Çıkmış boş ekran: düğme tek satır')
    go('gramer/gunluk')
    y = ev("[document.querySelector('.qhead')?.getBoundingClientRect().top, document.querySelector('details.why')?.getBoundingClientRect().top]")
    check(y[0] is not None and y[1] is not None and y[0] < y[1] and y[0] < 140, f'günün soruları: soru başta, "neden böyle" altta {y}')
    check(ev("document.documentElement.scrollWidth <= innerWidth"), 'taşma yok')
    check(not errs, f'hata yok {errs[:2]}')
    b.close()
print('FAILS:', fails); sys.exit(1 if fails else 0)
