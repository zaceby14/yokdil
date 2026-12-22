# Testlerde katlı kutular (v78 menüleri) kendiliğinden açılsın: metin/düğme denetimleri görünür olanı arar
from playwright.sync_api import Browser
JS = """new MutationObserver(() => document.querySelectorAll('details.mfold:not([data-o])').forEach(d => { d.open = true; d.dataset.o = 1; })).observe(document, { childList: true, subtree: true });"""
_old = Browser.new_context
def _new(self, *a, **k):
    c = _old(self, *a, **k); c.add_init_script(JS); return c
Browser.new_context = _new
