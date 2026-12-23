# v83: öğretme akışı (günün dersi, örnekleri tamamla), ilk açılış, sade Durumum
import os, sys, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/').split('#')[0]
fails = 0
def check(ok, m):
    global fails
    print(('ok   ' if ok else 'FAIL ') + m); fails += 0 if ok else 1
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
    c.add_init_script("""const _D = Date, off = new _D('2026-12-23T10:00:00+03:00') - new _D(); window.Date = class extends _D { constructor(...a) { a.length ? super(...a) : super(_D.now() + off); } static now() { return _D.now() + off; } };""")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    go = lambda r: (pg.goto(BASE + '#/' + r), pg.wait_for_timeout(1000))
    ev = pg.evaluate
    go('bugun')
    check(pg.locator('.intro').count() == 1 and pg.locator('.key-line').count() == 0, 'ilk açılış: "Nasıl çalışır?" kartı, anahtar uyarısı yok')
    pg.click('.intro-ok'); pg.wait_for_timeout(400)
    check(pg.locator('.intro').count() == 0, 'Tamam → kart gider')
    check(pg.locator('ul.tasks.path li').first.get_attribute('data-task') == 'ders', 'günün ilk işi: haftanın dersi')
    pg.click('.start-btn'); pg.wait_for_timeout(900)
    check('#/dersler/' in pg.url, 'Başla → ders')
    heads = []
    for _ in range(12):
        heads += pg.locator('.lstep h3').all_inner_texts()
        if pg.locator('.exqs').count() and pg.locator('.exq.open').count() == 0:
            q = pg.locator('.exq').first
            hid = q.locator('.exb').first.evaluate('e => getComputedStyle(e).color')
            q.click(); pg.wait_for_timeout(350)
            check(hid in ('rgba(0, 0, 0, 0)', 'transparent') and q.locator('.exb').first.evaluate('e => getComputedStyle(e).color') != hid, 'örnek: kelime gizli, dokununca açılıyor')
        if not pg.locator('.lnext').count(): break
        pg.click('.lnext'); pg.wait_for_timeout(120)
    ix = lambda k: next((i for i, t in enumerate(heads) if k in t), -1)
    check(0 <= ix('Kısaca') < ix('Örnekler') < ix('Sık yapılan hata') < ix('soruyla dene'), f'sıra: kısaca → örnek → hata → test {heads}')
    pg.click('button:has-text("Teste başla")'); pg.wait_for_selector('.opt')
    check(not pg.locator('.lhead').is_visible() and not pg.locator('.lesson-part').first.is_visible(), 'testte yalnız soru: yan bilgiler gizli')
    for _ in range(9):
        if not pg.locator('.opt').count(): break
        pg.locator('.opt').first.click(); pg.wait_for_timeout(200)
        pg.click('#view .actbar .btn'); pg.wait_for_timeout(300)
    pg.wait_for_timeout(500)
    check(pg.locator('.lesson-end .formula').count() == 1 and pg.locator('.lesson-end .next-task').count() == 1, 'test sonu: "Aklında kalsın" + sıradaki iş')
    check(pg.locator('.read-btn').count() == 0, 'test bitince "sonra çözerim" düğmesi yok')
    if pg.locator('.again-rule').count():
        pg.click('.again-rule'); pg.wait_for_timeout(300); check(pg.locator('.lnext').is_visible() and 'Kısaca' in pg.inner_text('.lstep'), 'az doğru → "Kuralı bir daha oku" dersi baştan açar')
    go('bugun')
    check('done' in (pg.locator('li[data-task="ders"]').get_attribute('class') or ''), 'Bugün: ders ✓ (aynı gün ikinci ders istenmez)')
    ev("import('./js/store.js').then(m => { m.del('progress', 'ders:edat-esdizim'); const d = m.get('days', '2026-12-23'); m.put('days', { ...d, dersId: null, tasks: {} }); })"); pg.wait_for_timeout(200)
    go('calis'); go('bugun'); pg.click('.start-btn'); pg.wait_for_timeout(700); pg.click('.lskip'); pg.click('.read-btn'); pg.wait_for_timeout(600)
    check(pg.url.endswith('#/bugun') and 'done' in (pg.locator('li[data-task="ders"]').get_attribute('class') or ''), '"Testi sonra çözerim" → Bugün\'e döner')
    r = ev("""async () => { const D = await (await fetch('data/lessons.json')).json(), L = Array.isArray(D) ? D : D.lessons, ids = L.map(l => l.id).filter(i => i.includes('-')), bad = [];
      for (const l of L) for (const b of l.blocks) { const t = b.md.replace(/\\]\\(#[^)]*\\)/g, ''); for (const i of ids) if (new RegExp('(^|[^\\w/-])' + i + '($|[^\\w-])').test(t)) bad.push(l.id + ':' + i);
        if (b.h === 'Örnekler') for (const x of b.md.split('\\n').filter(x => x.startsWith('- '))) if (!/\\*\\*.+\\*\\*/.test(x) || !x.includes(' → ')) bad.push(l.id + ' örnek: ' + x); }
      return bad; }""")
    check(r == [], f'derslerde iç kod yok, her örnek boşluklu ve çevirili {r[:3]}')
    ev("""import('./js/store.js').then(m => { const T = ['relative','passive','modal','participle','inversion','referans','quantifier','noun-clause','karsilastirma','kosul-wish'];
      T.forEach((t, j) => { for (let i = 0; i < (j ? 6 : 1); i++) m.put('grammarLog', { id: 'z' + j + '-' + i, q: 'zz' + j + '-' + i, correct: i % 2 === 0 && j > 0, at: Date.now() - i * 1000, day: '2026-12-23', kind: 'gramer', topic: t, dtype: 'bosluk' }); }); })"""); pg.wait_for_timeout(300)
    go('eksikler'); ev("document.querySelector('details.more-detail').open = true"); pg.wait_for_timeout(200)
    ks = pg.locator('.more-detail section.card').first.locator('.arow').evaluate_all("x => x.map(e => e.dataset.key)")
    check(len(ks) >= 10 and ks.index('relative') >= len(ks) - 2 and pg.locator('.arows-rest').count() >= 1, f'en zayıf 6 konu önde, az sorulu konu sonda {ks}')
    check('net kelime' not in pg.inner_text('#view') and 'Sağlam' not in pg.inner_text('#view'), 'tek terim: "bildiğin kelime"')
    a = ev("import('./js/readpick.js').then(R => R.nextReading()).then(n => n.href)"); go('okuma')
    check(pg.locator('.suggest').get_attribute('href') == a, 'Okuma önerisi Bugün ile aynı parça')
    check(ev("document.documentElement.scrollWidth <= innerWidth") and not errs, f'taşma/hata yok {errs[:2]}')
    b.close()
print('FAILS:', fails); sys.exit(1 if fails else 0)
