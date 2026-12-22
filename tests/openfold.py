# Testlerde katlı kutular (v78 menüleri) kendiliğinden açılsın: metin/düğme denetimleri görünür olanı arar
from playwright.sync_api import Browser
JS = """new MutationObserver(() => document.querySelectorAll('details.mfold:not(.lgroup):not([data-o]), details.form-more:not([data-o]), details.set-key:not([data-o]), details.read-how:not([data-o]), details.list-filter:not([data-o])').forEach(d => { d.open = true; d.dataset.o = 1; })).observe(document, { childList: true, subtree: true });"""
_old = Browser.new_context
def _new(self, *a, **k):
    c = _old(self, *a, **k); c.add_init_script(JS); return c
Browser.new_context = _new
# v80: Not / Kronometre / Kalem artık "Araçlar" menüsünde: test tıklamadan önce menüyü açar. Ders adımları için yardımcı.
from playwright.sync_api import Page
_click = Page.click
def _c(self, sel, *a, **k):
    if any(x in sel for x in ('#swTop', '#noteTop', '#penFab')) and self.locator('#toolsMenu.hidden').count():
        _click(self, '#toolsBtn'); self.wait_for_timeout(80)
    if sel == 'button:has-text("Teste başla")' or sel == 'button:has-text("Okudum")': lesson_end(self)
    return _click(self, sel, *a, **k)
Page.click = _c
def lesson_end(pg):
    pg.evaluate("for (let i = 0; i < 12; i++) document.querySelector('.lnext')?.click()"); pg.wait_for_timeout(80)

def lesson_all(pg):
    """Dersin bütün adımları: (metin, html)"""
    return pg.evaluate("""() => { const T = [], H = []; for (let i = 0; i < 14; i++) { const v = document.querySelector('.lstep'); v.querySelectorAll('details').forEach(d => d.open = true); T.push(v.innerText); H.push(v.innerHTML); const n = document.querySelector('.lnext'); if (!n) break; n.click(); } return [T.join('\\n'), H.join('')]; }""")
