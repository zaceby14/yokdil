#!/usr/bin/env python3
"""Kelime yıldızı (v2): kelimeyi öğrenmenin sınava getirisine göre 1–5 yıldız.

Yöntem (her sinyal ayrı sınav sayısıyla — belge sıklığı — sayılır, tekrar sayısıyla değil):
  1. Sınanma: kısa şıklı boşluk/cloze sorusunda (kelime, phrasal, edat, bağlaç) doğru şık W_A, çeldirici W_D.
     Şıkların çoğunda ortak olan kelime (zaman/fiilimsi sorusunun çerçevesi) ve kalıbın içindeki tek kelime sayılmaz.
  2. Bağlam: uzun şıkta (tamamlama/çeviri) ya da metin/kökte geçme, log ölçekte ve az ağırlıkla.
  3. Genelleme: ailesi (forms.json) ya da eş anlamlısı (syn) sınanmışsa pay; aynı türden kelimelerin ÖSYM'de
     sınanma oranı; tools/osym_klasik.txt (ÖSYM'nin tipik kelime sorusu kelimeleri).
  Dağıtım: 5★ ≈ N5 kelime (önce ÖSYM'de şıkta olanlar), sonra puan dilimleri; ÖSYM'de şıkta olan en az 4★, iki sınavda olan 5★.
  Ağırlıklar 2017–2025 geriye dönük testle seçildi (önceki yıllardan puanla, sonraki yılın şıklarını ne kadar yakaladığına bak).
  tools/basic_words.txt (A1–B1 temel kelime) ÖSYM'de doğru şık olmadıkça en çok 3★.

Kullanım:
  python3 tools/build_stars.py PAKET.json [EK_PAKET.json ...] [--out data/stars.json] [--missing R.json] [--debug D.json]

Paket yalnızca yol argümanıyla okunur; repoya (data/stars.json) SADECE kelime → yıldız yazılır,
soru metni / sayım / sınav adı yazılmaz. --missing ve --debug çıktıları repo dışına yazılmalıdır.
"""
import argparse, json, math, re, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OFFICIAL = {'yds', 'yokdil-fen'}
W_KIND = {'yds': 1.0, 'yokdil-fen': 1.0, 'yayinevi': 0.5}  # sınav başına ağırlık
TEST_TYPES = {'bosluk', 'cloze'}
W_A, W_D = 10.0, 10.0    # doğru şık = çeldirici (geriye dönük test: önceki çeldirici sonraki sınavda doğru şık kadar sık geliyor)
W_C, H_P = 1.0, 0.5      # bağlam: W_C·log2(1 + uzun şıkta geçtiği sınav + H_P·yalnız metinde/kökte geçtiği sınav)
F_FAM, F_SYN = 0.5, 0.3  # aile üyesi / eş anlamlısı sınanmışsa onun sınanma puanından pay
GEN_MAX = 6.0            # bu paydan en çok (bir doğru şık kadar)
P_KLASIK = 7.0           # tools/osym_klasik.txt: ÖSYM'nin tipik kelime sorusu kelimeleri
W_FUT = 20.0             # gelecek sınav önceliği: aynı türden (tür, AWL, yayınevi listesi) kelimelerin ÖSYM'de sınanma oranı × bu
N5 = 300                 # 5★ sayısı: yalnız ÖSYM'de sınanmış (ya da ailesi doğru şık olmuş) ya da yayınevinde çok sınanmış olanlar
Q4, Q3, Q2 = 0.16, 0.24, 0.27  # 4★/3★/2★ payı (çekirdek listeye oranla); kalan 1★
AMBIG = {'found', 'means', 'lead', 'present', 'object', 'content', 'bear', 'last', 'mean'}  # başka kelimenin çekimiyle / başka anlamla karışan yüzey: en çok 4★
SEP = {'out', 'up', 'off', 'down', 'away', 'back', 'over', 'about'}  # araya nesne girebilen parçacıklar
SEP_GAP = 3
CORR_GAP = 12        # "either ... or" gibi ikili bağlaçlarda en fazla ara
TR_CHARS = re.compile(r'[çğıöşüÇĞİÖŞÜ]')
TOK = re.compile(r"[a-z]+(?:[-'’][a-z]+)*|[^\sa-z]")
VOW = set('aeiou')

# Rapor için: akademik olmayan sık kelimeler
COMMON = set('''the a an and or but if of to in on at by for from with into onto over under about against among between through during
is are was were be been being am has have had do does did will would can could may might must shall should not no it its this that these those
which who whom whose what where when why how there here than then as so i you he she we they them their his her our your one ones any some all
each every up down out off very too also only just more most less least much many few little other others such same own both either neither
new old good bad big small high low long short first last next many well even still yet now often never always sometimes however although
because while since until though whether like make made get got take took use used say said see seen know known go went come came give given
find found think thought way time year years people thing things part number day days world life man men woman women child children
two three four five six seven eight nine ten hundred thousand million billion second third percent per cent mr mrs dr
passage paragraph sentence author following statement question questions answer text according true false mentioned stated
implied understood inferred concluded best completes complete completing closest meaning choose blank which'''.split())
# Akademik sayılacak: uzun kelime ya da Latince türev eki (rapor için kaba süzgeç)
ACAD = re.compile(r'(tion|sion|ment|ity|ous|ive|ance|ence|ant|ent|ate|ise|ize|ify|ical|ic|al|ism|ist|logy|ure|ory|ary|able|ible)$')


def tokens(text):
    return TOK.findall(text.lower().replace('’', "'"))


def is_word(t):
    return t[0].isalpha()


def infl(w):
    """Tek kelimenin çekim halleri (-s/-es/-ies/-ed/-ied/-ing; çift ünsüz). Fazladan biçim zararsız (metinde geçmez)."""
    out = {w}
    if not w.isalpha() or len(w) < 2:
        return out
    cy = len(w) > 2 and w[-1] == 'y' and w[-2] not in VOW
    out |= {w + 's'}
    if re.search(r'(s|x|z|ch|sh|o)$', w):
        out.add(w + 'es')
    if cy:
        out |= {w[:-1] + 'ies', w[:-1] + 'ied'}
    if w.endswith('e'):
        out |= {w + 'd', w[:-1] + 'ing'}
    else:
        out |= {w + 'ed', w + 'ing'}
    if w.endswith('ie'):
        out.add(w[:-2] + 'ying')
    if len(w) >= 3 and w[-1] not in VOW and w[-1] not in 'wxy' and w[-2] in VOW and w[-3] not in VOW:
        out |= {w + w[-1] + 'ed', w + w[-1] + 'ing'}
    if w.endswith('c'):
        out |= {w + 'ked', w + 'king'}
    return out


def ly(w):
    if not w.isalpha():
        return set()
    out = {w + 'ly'}
    if w.endswith('le'):
        out.add(w[:-1] + 'y')
    if w.endswith('y'):
        out.add(w[:-1] + 'ily')
    if w.endswith('ic'):
        out.add(w + 'ally')
    return out


def load_core():
    words = json.load(open(ROOT / 'data/words.json', encoding='utf-8'))
    forms = json.load(open(ROOT / 'data/forms.json', encoding='utf-8'))
    seed = json.load(open(ROOT / 'data/seed-user.json', encoding='utf-8'))
    core = {}
    def add(w):
        w = re.sub(r'\s+', ' ', str(w or '').strip().lower().replace('’', "'"))
        if w and w not in core:
            core[w] = set()
    for x in words: add(x.get('word'))
    for c in seed.get('cards', []): add(c.get('word'))
    for k, v in forms.items():
        add(k)
        for m in v.get('family', []) or []: add(m.get('w'))
    # forms.json "V1 – V2 – V3" satırları
    verb = {}
    for k, v in forms.items():
        if v.get('verb'):
            # "was/were composed of" → ikisi de ayrı satır
            fixed = set()
            for p in re.split(r'\s+[–-]\s+', v['verb'].lower()):
                ws = p.split()
                if ws and '/' in ws[0]:
                    for a in ws[0].split('/'): fixed.add(' '.join([a] + ws[1:]))
                else: fixed.add(p.strip())
            verb[k.lower()] = fixed
    return core, verb


def patterns(core, verb):
    """lemma → [(kind, data)]: kind 'seq' (tam dizi), 'sep' (fiil + ≤3 kelime + parçacık), 'corr' (X ... Y)."""
    singles = {k for k in core if ' ' not in k and '...' not in k}
    pats = defaultdict(list)
    surf = defaultdict(set)   # tek kelime yüzey → lemmalar
    for lem in core:
        if '...' in lem:
            a, b = [s.strip() for s in lem.split('...', 1)]
            pats[lem].append(('corr', (tuple(tokens(a)), tuple(tokens(b)))))
            continue
        ws = lem.split()
        if len(ws) == 1:
            w = ws[0]
            for s in infl(w) | {x for x in verb.get(w, ()) if ' ' not in x}:
                surf[s].add(lem)
            for s in ly(w):
                if s not in singles:  # aile üyesi kendi kelimesi sayılır
                    surf[s].add(lem)
            continue
        body = ws[1:] if ws[0] == 'be' and len(ws) > 1 else ws
        seqs = set()
        for f in infl(body[0]) | ({x.split()[0] for x in verb.get(lem, ()) if x.split()[1:] == body[1:]} if body is ws else set()):
            seqs.add(tuple(tokens(' '.join([f] + body[1:]))))
        for x in verb.get(lem, ()):
            t = x.split()
            if t and t[0] in ('was', 'were', 'been', 'be'): t = t[1:]
            if t: seqs.add(tuple(tokens(' '.join(t))))
        for s in seqs:
            pats[lem].append(('seq', s))
        if len(body) == 2 and body[1] in SEP:
            heads = {s[0] for s in seqs if len(s) == 2}
            pats[lem].append(('sep', (heads, body[1])))
    return surf, pats


def hits(text, surf, pats):
    """Metinde geçen çekirdek lemmalar (küme). Türkçe metin atlanır."""
    if not text or TR_CHARS.search(text):
        return set()
    toks = tokens(text)
    found = set()
    for t in toks:
        if is_word(t):
            found |= surf.get(t, set())
    n = len(toks)
    first = defaultdict(list)
    for i, t in enumerate(toks): first[t].append(i)
    for lem, ps in pats.items():
        if lem in found: continue
        for kind, d in ps:
            ok = False
            if kind == 'seq':
                L = len(d)
                ok = any(tuple(toks[i:i + L]) == d for i in first.get(d[0], ()))
            elif kind == 'sep':
                heads, part = d
                for h in heads:
                    for i in first.get(h, ()):
                        for g in range(1, SEP_GAP + 1):  # g=0 zaten 'seq'
                            j = i + 1 + g
                            if j >= n or not all(is_word(x) for x in toks[i + 1:j]): break
                            if toks[j] == part: ok = True; break
                        if ok: break
                    if ok: break
            else:
                a, b = d
                for i in first.get(a[0], ()):
                    if tuple(toks[i:i + len(a)]) != a: continue
                    rest = toks[i + len(a): i + len(a) + CORR_GAP + len(b)]
                    if any(tuple(rest[k:k + len(b)]) == b for k in range(len(rest))): ok = True; break
            if ok:
                found.add(lem); break
    return found


def longest(hs):
    """Şıkta kalıp eşleştiyse içindeki tek kelimeler sınanmış sayılmaz ("in case" → case, "provided that" → provide sayılmaz)."""
    inner = {t for m in hs if ' ' in m or '...' in m for t in m.replace('...', ' ').split()}
    return {m for m in hs if ' ' in m or '...' in m or not ((infl(m) | ly(m)) & inner)}


def is_test_q(q):
    """Boşluk/cloze sorusu, şıklar kısa (≤4 kelime): şıklar doğrudan sınanan kelime/kalıptır."""
    opts = [o for o in (q.get('options') or []) if o]
    if q.get('type') not in TEST_TYPES or len(opts) < 4:
        return False
    return all(sum(1 for t in tokens(o) if is_word(t)) <= 4 for o in opts)


def evidence(packs, surf, pats):
    """Her lemma için sinyal başına ağırlıklı belge sıklığı (kaç ayrı sınavda)."""
    ev = defaultdict(lambda: defaultdict(float))  # lem → sinyal → Σ ağırlık
    raw = defaultdict(float); caps = defaultdict(lambda: [0, 0])
    seen_ids = set()
    for pack in packs:
        for ex in pack.get('exams', []):
            if ex.get('id') in seen_ids: continue
            seen_ids.add(ex.get('id'))
            kind = ex.get('kind')
            w = W_KIND.get(kind, W_KIND['yayinevi'])
            off = kind in OFFICIAL
            S = {s: set() for s in ('A', 'D', 'K', 'P')}
            texts = [(g.get('text') or '') for g in ex.get('groups', []) or []]
            for t in texts: S['P'] |= hits(t, surf, pats)
            for q in ex.get('questions', []):
                opts = q.get('options') or []
                texts += [q.get('q') or ''] + [o or '' for o in opts]
                S['P'] |= hits(q.get('q'), surf, pats)
                if is_test_q(q):
                    a = q.get('answer')
                    oh = [longest(hits(o, surf, pats)) for o in opts]
                    # Şıkların çoğunda ortak olan kelime sorunun çerçevesidir (zaman/fiilimsi sorusu), sınanan o değil
                    frame = {m for m in set().union(*oh) if sum(m in h for h in oh) >= 3} if oh else set()
                    for k, hs in enumerate(oh):
                        S['A' if k == a else 'D'] |= hs - frame
                        S['K'] |= hs & frame
                else:
                    for o in opts: S['K'] |= hits(o, surf, pats)
            S['D'] -= S['A']; S['K'] -= S['A'] | S['D']; S['P'] -= S['A'] | S['D'] | S['K']
            for s, ls in S.items():
                for lem in ls:
                    ev[lem][s] += w
                    if off and s == 'A': ev[lem]['A_off'] += 1
                    if off and s in 'AD': ev[lem]['T_off'] += 1
            for t in texts:
                if not t or TR_CHARS.search(t): continue
                for m in re.finditer(r"(^|[.?!]\s+|\S\s+)([A-Za-z][a-z]+)", t):
                    lw = m.group(2).lower()
                    caps[lw][0] += 1
                    if m.group(2)[0].isupper() and m.group(1).strip() not in ('', '.', '?', '!') and not m.group(1).strip().endswith(('.', '?', '!')): caps[lw][1] += 1
                    raw[lw] += w
    return ev, raw, caps


def load_meta():
    """lemma → (etiketler, tür), komşular: aile (forms.json) ve eş anlam (words.json / seed syn)."""
    norm = lambda s: re.sub(r'\s+', ' ', str(s or '').strip().lower().replace('’', "'"))
    words = json.load(open(ROOT / 'data/words.json', encoding='utf-8'))
    forms = json.load(open(ROOT / 'data/forms.json', encoding='utf-8'))
    seed = json.load(open(ROOT / 'data/seed-user.json', encoding='utf-8'))
    meta = {}
    fam, syn = defaultdict(set), defaultdict(set)
    for x in words:
        k = norm(x.get('word'))
        meta[k] = (set(x.get('tags') or []), x.get('pos') or '')
        for s in x.get('syn') or []:
            s = norm(s)
            if s and s != k: syn[k].add(s); syn[s].add(k)
    for c in seed.get('cards', []):
        k = norm(c.get('word'))
        for s in c.get('syn') or []:
            s = norm(s)
            if s and s != k: syn[k].add(s); syn[s].add(k)
    for k, v in forms.items():
        grp = {norm(k)} | {norm(m.get('w')) for m in v.get('family', []) or [] if m.get('w')}
        for a in grp:
            fam[a] |= grp - {a}
    return meta, fam, syn


def load_list(name):
    p = ROOT / 'tools' / name
    if not p.exists(): return set()
    return {l.strip().lower() for l in p.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')}


def pos_of(k, meta):
    tags, pos = meta.get(k, (set(), ''))
    if pos: return {'conj': 'bag', 'prep': 'bag', 'phr': 'phr'}.get(pos, pos)
    if ' ' in k: return 'phr'
    for suf, p in (('ly', 'adv'), ('tion', 'n'), ('sion', 'n'), ('ment', 'n'), ('ity', 'n'), ('ness', 'n'), ('ance', 'n'), ('ence', 'n'),
                   ('ive', 'adj'), ('ous', 'adj'), ('able', 'adj'), ('ible', 'adj'), ('al', 'adj'), ('ic', 'adj'), ('ant', 'adj'), ('ent', 'adj'),
                   ('ate', 'v'), ('ize', 'v'), ('ise', 'v'), ('ify', 'v'), ('en', 'v')):
        if k.endswith(suf) and len(k) > len(suf) + 3: return p
    return 'x'


def cell_of(k, meta):
    tags = meta.get(k, (set(), ''))[0]
    return (pos_of(k, meta), 'awl' in tags, bool(tags & {'remzi', 'zafer'}))


def future_rates(core, ev, meta, basic, a=10.0):
    """Hücre (tür, AWL, yayınevi listesi) başına ÖSYM'de sınanma oranı (düzleştirilmiş): görülmemiş kelimenin gelecek şansı."""
    n, t = defaultdict(int), defaultdict(int)
    for k in core:
        if k in basic: continue
        c = cell_of(k, meta); n[c] += 1; t[c] += bool(ev.get(k, {}).get('T_off'))
    base = sum(t.values()) / max(1, sum(n.values()))
    return {c: (t[c] + a * base) / (n[c] + a) for c in n}


def scores(core, ev, meta, fam, syn, basic, klasik):
    log2 = lambda x: math.log2(1 + x)
    fut = future_rates(core, ev, meta, basic)
    test = {k: W_A * ev[k]['A'] + W_D * ev[k]['D'] for k in core if k in ev}
    out, parts = {}, {}
    for k in core:
        e = ev.get(k, {})
        t = test.get(k, 0.0)
        ctx = W_C * log2(e.get('K', 0) + H_P * e.get('P', 0))
        nb_f = max((test.get(m, 0) for m in fam.get(k, ())), default=0)
        nb_s = max((test.get(m, 0) for m in syn.get(k, ())), default=0)
        gen = min(GEN_MAX, max(F_FAM * nb_f, F_SYN * nb_s))
        tags, pos = meta.get(k, (set(), ''))
        pri = (W_FUT * fut.get(cell_of(k, meta), 0) + (P_KLASIK if k in klasik else 0)) if k not in basic else 0
        out[k] = t + ctx + gen + pri
        parts[k] = (round(t, 1), round(ctx, 1), round(gen, 1), round(pri, 1))
    return out, parts, test


def stars_of(core, sc, ev, test, fam, syn, basic):
    """Sırayla dağıt: 5★ = N5 kelime (önce ÖSYM'de doğru şık olanlar, sonra ÖSYM'de çeldirici olanlardan en yüksek puanlılar);
    4★/3★/2★ = puana göre sonraki dilimler; kalan 1★. Temel kelime (doğru şık olmadıkça) en çok 3★, çok anlamlı yüzey en çok 4★."""
    n = len(core)
    quota = {5: N5, 4: round(Q4 * n), 3: round(Q3 * n), 2: round(Q2 * n)}
    def cap(k):
        e = ev.get(k, {})
        if k in basic and not e.get('A_off'): return 3
        if k in AMBIG: return 4
        return 5 if e.get('T_off') or test.get(k, 0) >= W_A else 4
    # ÖSYM'de doğru şık olmuş kelimeler 5★ sırasında öne geçer; sonra puan
    order = sorted(core, key=lambda k: (-sc[k], k))
    order = [k for k in order if ev.get(k, {}).get('T_off')] + [k for k in order if not ev.get(k, {}).get('T_off')]
    out = {}
    left = list(order)
    for s in (5, 4, 3, 2):
        if s == 4: left.sort(key=lambda k: (-sc[k], k))
        nxt, got = [], 0
        for k in left:
            if got < quota[s] and cap(k) >= s and sc[k] > 0:
                out[k] = s; got += 1
            else:
                nxt.append(k)
        left = nxt
    for k in left: out[k] = 1
    # Taban: ÖSYM'de şıkta olmuş (doğru ya da çeldirici) → en az 4★; iki ayrı sınavda → 5★ (temel kelime hariç)
    for k in core:
        e = ev.get(k, {}); t = e.get('T_off', 0)
        if t and not (k in basic and not e.get('A_off')):
            out[k] = max(out[k], 4)
            if t >= 2 and k not in AMBIG: out[k] = 5
    return out


def base_of(w, known):
    if len(w) < 6: return w
    for re_, rep in [(r'ies$', 'y'), (r'ied$', 'y'), (r'es$', ''), (r's$', ''), (r'ed$', 'e'), (r'ed$', ''), (r'ing$', 'e'), (r'ing$', ''), (r'ly$', '')]:
        if re.search(re_, w):
            b = re.sub(re_, rep, w)
            if len(b) >= 4 and b in known: return b
    return w


METHOD = ('Kelimenin sınava getirisi: çıkmış YDS/YÖKDİL kelime, kalıp ve bağlaç sorularında şıkta olmak (doğru ya da yanlış şık, eşit) en çok sayılır; '
          'ÖSYM\'de şıkta çıkmış kelime en az 4, iki sınavda çıkmış 5 yıldız. Ailesi/eş anlamlısı sorulanlar da puan alır; okuma parçasında geçmek az etkiler; '
          'soil, water gibi temel kelimeler en çok 3 yıldız. Ağırlıklar 2017–2025 sınavlarıyla geriye dönük test edildi.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('packs', nargs='+', help='paket.json (ve varsa ek özel paketler)')
    ap.add_argument('--out', default=str(ROOT / 'data/stars.json'))
    ap.add_argument('--missing')
    ap.add_argument('--debug', help='lemma başına sinyal dökümü (repo DIŞINA yazın)')
    a = ap.parse_args()
    core, verb = load_core()
    surf, pats = patterns(core, verb)
    packs = [json.load(open(p, encoding='utf-8')) for p in a.packs]
    ev, raw, caps = evidence(packs, surf, pats)
    meta, fam, syn = load_meta()
    basic = load_list('basic_words.txt')
    klasik = load_list('osym_klasik.txt')
    sc, parts, test = scores(core, ev, meta, fam, syn, basic, klasik)
    stars = stars_of(core, sc, ev, test, fam, syn, basic)
    dist = {s: sum(1 for v in stars.values() if v == s) for s in range(1, 6)}
    Path(a.out).write_text(json.dumps({'v': 2, 'method': METHOD, 'words': dict(sorted(stars.items()))}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print('dağılım', dist, 'alt puan', {x: round(min(sc[k] for k in core if stars[k] == x), 1) for x in range(1, 6)})
    if a.debug:
        rows = {k: {'s': stars[k], 'puan': round(sc[k], 1), 'parca': parts[k], 'ev': {s: round(v, 2) for s, v in ev.get(k, {}).items()},
                    'temel': k in basic} for k in core}
        Path(a.debug).write_text(json.dumps(rows, ensure_ascii=False), encoding='utf-8')
    if a.missing:
        # Çekirdek dışı sık kelimeler: çekirdekteki herhangi bir lemmanın yüzey biçimi değil, özel isim değil
        t4 = sorted(raw.values())[int(0.97 * len(raw))] if raw else 0
        known_surf = set(surf)
        grp = defaultdict(float)
        for w, v in raw.items():
            if w in core or w in known_surf or w in COMMON or len(w) < 4: continue
            n, capd = caps[w]
            if n and capd / n > 0.5: continue
            b = base_of(w, raw)
            if b in core or b in COMMON or not (len(b) >= 8 or (len(b) >= 6 and ACAD.search(b))): continue
            grp[b] += v
        miss = sorted(((w, v) for w, v in grp.items() if v >= t4 and w not in core and w not in known_surf), key=lambda x: -x[1])
        rep = {'not': 'Kaba süzgeç (uzun ya da Latince ekli, özel isim değil). Çekirdek listede olmayan, korpusta en sık %3 içinde geçen kelimeler. Sayım = ağırlıklı geçme.',
               'kelimeler': [{'w': w, 'puan': round(v, 1)} for w, v in miss]}
        Path(a.missing).write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')
        print('eksik rapor:', len(miss), 'kelime →', a.missing)
    return 0


if __name__ == '__main__':
    sys.exit(main())
