# v61: basit kalem — okuma/sorularda görünür, çizer, temizler, kapanır; başka ekranda gizli
import os
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import openfold
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8765/'); SH='/home/claude/shots/v61'; os.makedirs(SH,exist_ok=True)
fails, errors = [], []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
VIS = "(()=>{const m=document.getElementById('toolsMenu');const h=m.classList.contains('hidden');m.classList.remove('hidden');const r=getComputedStyle(document.getElementById('penFab')).display!=='none';if(h)m.classList.add('hidden');return r})()"
PIX = "(()=>{const c=document.getElementById('penCanvas');const x=c.getContext('2d');const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n})()"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block').new_page()
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(BASE+'#/okuma/p/p001'); pg.wait_for_timeout(900)
    check(pg.evaluate(VIS), 'okuma: kalem düğmesi görünür')
    pg.goto(BASE+'#/bugun'); pg.wait_for_timeout(500)
    check(not pg.evaluate(VIS), 'Bugün: kalem gizli')
    pg.goto(BASE+'#/okuma/p/p001'); pg.wait_for_timeout(700)
    pg.click('#penFab'); pg.wait_for_timeout(150)
    check(pg.locator('.pen-bar').is_visible() and 'on' in (pg.locator('#penCanvas').get_attribute('class') or ''), 'kalem açılır (çizim modu)')
    box=pg.locator('#penCanvas').bounding_box()
    pg.mouse.move(box['x']+70,box['y']+220); pg.mouse.down(); pg.mouse.move(box['x']+240,box['y']+280,steps=6); pg.mouse.up()
    check(pg.evaluate(PIX)>0, 'çizim yapılıyor')
    pg.click('.pen-tool:has-text("Temizle")'); pg.wait_for_timeout(100)
    check(pg.evaluate(PIX)==0, 'Temizle siler')
    # yeniden çiz; kalemi kapat (soru cevaplamak için), okuma→sorular çizimi SİLMEZ
    pg.mouse.move(box['x']+70,box['y']+220); pg.mouse.down(); pg.mouse.move(box['x']+240,box['y']+280,steps=6); pg.mouse.up()
    pg.click('.pen-close'); pg.wait_for_timeout(100)
    pg.goto(BASE+'#/alistirma/ilgisiz'); pg.wait_for_timeout(1000)
    check(pg.evaluate(PIX)>0, 'işaretlenen ekranlar arası geçişte çizim kalır')
    check(pg.evaluate(VIS), 'soru çözerken kalem görünür')
    pg.goto(BASE+'#/sorular'); pg.wait_for_timeout(500); check(not pg.evaluate(VIS), 'listede kalem yok')
    # işaretlenmeyen ekrana (Bugün) geçince temizlenir
    pg.goto(BASE+'#/bugun'); pg.wait_for_timeout(400)
    check(pg.evaluate(PIX)==0, 'Bugün gibi ekrana geçince çizim temizlenir')
    pg.goto(BASE+'#/okuma/p/p001'); pg.wait_for_timeout(500)
    pg.click('#penFab'); pg.click('.pen-close'); pg.wait_for_timeout(100)
    check(pg.evaluate(VIS) and 'on' not in (pg.locator('#penCanvas').get_attribute('class') or ''), 'kapat → düğme geri, çizim modu kapalı')
    b.close()
print('\nKonsol hataları:', len(errors), errors[:3]); print('Başarısız:', len(fails))
