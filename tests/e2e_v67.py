# v67: Boşluk doldurma aynı kartı üst üste sormasın (son sorulanlar geriye atılır)
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/')
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},service_workers='block')
    c.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    pg=c.new_page(); pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(BASE+'#/bugun'); pg.wait_for_selector('.hero',timeout=15000); pg.wait_for_timeout(400)
    pg.evaluate("""import('./js/store.js').then(m=>{ for(const x of m.all('cards')) m.del('cards',x.id); for(const r of m.all('gapseen')) m.del('gapseen',r.id);
      const ws=['capitulate','mitigate','deplete','enhance','abundant','reluctant','arbitrary','penetrate','fluctuate','deterrent','obsolete','prevail','scarce','robust','viable','feasible','concise','prone','ample','curb','hamper','foster','discard','retain','yield'];
      ws.forEach((w,i)=>m.put('cards',{id:'g'+i,word:w,tr:'x'+i,state:'review',interval:3+i%5,ease:2.5,reps:3,due:Date.now(),ctx:'The team had to '+w+' quickly.'}));})""")
    pg.wait_for_timeout(200)
    res=pg.evaluate("""import('./js/views/gap.js').then(async g=>{const a=(await g.buildItems(10)).map(i=>i.cardId);const b=(await g.buildItems(10)).map(i=>i.cardId);
      return {n1:a.length,n2:b.length,ortak:a.filter(v=>b.includes(v)).length};})""")
    check(res['n1']==10 and res['n2']==10, '10 soru üretiliyor')
    check(res['ortak']==0, f'ardışık iki tur aynı kartı sormaz (ortak {res["ortak"]}/10)')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
