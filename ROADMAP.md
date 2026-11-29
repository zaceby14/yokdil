# Yol haritası

## v15'te yapılanlar (kurul kalanları + sade arayüz dili)
- [x] Yeni kartta Zor ≠ İyi (O3): Zor → "bugün + 1 g" (oturumda bir kez daha, yarın), İyi → "1 g"; düğme altında aralık
- [x] Deneme sonucu (O10, O11): puanın altında tek büyük "Yanlışlarımı çöz (n)" (tüm bölümler, `…/yanlis/<id>/hepsi`); analiz "Sonra ne yapayım?" ilk 3 madde + "Tümü ▸" (aids.json 6 madde kalır); neden çipleri Kelime · Gramer · Süre + "Diğer ▸" (Dikkat · İki şık · Metin), kimlikler aynı
- [x] Başlık (O14, D11): dar ekranda logo "YÖKDİL", odak sayacı küçük (yalnız süre); senkron sorunu → kırmızı çip "Senkron yok – dokun" (dokununca yeniden dener), sorunsuz → küçük yeşil nokta, anahtar yok → gizli
- [x] Ayarlar Temel / Gelişmiş ▸ (D2): Temel = GitHub anahtarı, hedef puan, tema ("Otomatik"), günde yeni kelime; gerisi kapalı "Gelişmiş ▸" (Kelime · Sorular · Okuma · Deneme · Odak · Yedek)
- [x] Okuma (D3, D4): tek satır "Kelimeye dokun → anlamı. Birkaç kelime için Öbek." + işaret açıklaması; "+ Ana fikir yaz" kapalı düğme, "Ana fikri kaydet"
- [x] Deneme sonucu bildirimi altta (D6, `toast(msg, { bottom: true })`); joker yazısı yalnız kullanıldığı gün (D7, `streakCalc().jokerNow`)
- [x] Çıkmış listesi (D8): tam sınavlar önce; tam olmayanlar "Örnek sorular (8)" etiketiyle sonda; çözülene ✓ + "En iyi: 6/8" ya da "En iyi: 62,5 puan"; örnek sorular sonucu puan değil doğru % (`sample`, `pct`), "Son tam deneme" satırına girmez
- [x] Tanı denemesi (D9): program.json `mock.note` (yoksa "Tanı" başlıklıda varsayılan) → Bugün görevinde, haftalık kartta ve sınav ekranında tek satır
- [x] Kelime tara (D10): 50'şer, "1–2★ kelimeleri atla" (Ayarlar'da hatırlanır), ara ekranda ana düğme "Devam"
- [x] Eksikler: üstte 1 şey · En zayıf 3 alan · Kelimeler · Deneme sonuçları; gerisi "Ayrıntı ▸" altında (kapalı). Kural kartı etkisi: iki tarafta ≥5 soru varsa "Kural kartı: öncesi %X → sonrası %Y"
- [x] "5 soru çöz": gizli paketten aynı konunun / tipin çıkmış soruları da (en fazla 2; özgün az ise çıkmışla dolar; diyalog yok; "Çıkmış · …" etiketli) — `mixPractice` (warm.js)
- [x] Kısa deneme: isteğe bağlı gizli okuma (≥3 çoktan seçmeli soru; ilk 3 soru; fen dışı hariç) okuma biriminin yarısına (Mini: 1 parça) — Ayarlar → Gelişmiş → Deneme ya da başlangıç onay ekranındaki anahtar (`kisaGizli`); anahtar `r:<id>:<n>`, metin senkrona girmez
- [x] Çıkmış çeviri sorularında "Parçala": içerikte `parts` yoksa basit otomatik parçalama (virgül, bağlaçlar, edat öbekleri; Tr→İng'de Türkçe bağlaçlar) — renkli bloklar, rol etiketi yok, yalnız cevaptan önce (`js/autoparts.js`, birim testli)
- [x] Sınav modunda İpucu yok — **bilinçli** (sınav koşulu); İpucu yalnız alıştırma/gramer/5 soru/çıkmış tip ekranlarında
- [x] İçerik notu: kural/bağlaç kartı örneklerinde "İngilizce → Türkçe" ayrı gösterilir (sol lang="en", sağ küçük gri); ısınma kartında dersin "Kısaca" bloğu "Kısaca ▸" (başlıkla bulunur, sabit indeks yok)
- [x] Arayüz dili: jargon temizliği (merdiven/SRS/aralık/olgun/çekirdek/özgün/hata kutusu/hedef net/token/Cloze test…), ekran başlarında tek satır "ne işe yarar"; liste: `kurul/metin-degisiklik.md`
- [x] SW v15; testler: `tests/e2e_v15.py` (ekran görüntüleri `/home/claude/shots/v15/`), birim testler `merge.test.mjs` (+9)

## v15 sonrası fikirler
- İçerik metinlerinde kalan iç terimler: aids.json mockAnalysis ("hata kutusuna düştü", neden listesi 6 ad), lessons.json deneme analizi dersi ("hata kutusuna") — içerik ajanı düzeltmeli
- Otomatik parçalamayı uzun Türkçe cümlelerde ("-dığı için", "-ken" ekleri) iyileştirme; içerikte `parts` gelince o kullanılır
- Isınma kartını kısa denemede bölüm başlarken de (ipucu yok kuralına dikkat)
- Gizli okumalarda seviye ölçeği farklıysa (ör. B1/B2) sayıya çevirme

## v14'te yapılanlar (kural kartı önce, Eksikler'den eyleme)
- [x] Isınma: günlük gramer seti ve Alıştırma (tip seçince) başlamadan önce, setteki zayıf konulardan (son 14 günde doğruluk < %70 [≥3 soru] · hata kutusunda o konudan ≥2 açık soru · kişisel kural konusunda son 14 günde yanlış) en fazla 2 kural kartı: ders formülü + kişisel kural (✗ → ✓) + varsa tek bağlaç kartı / kopya kağıdı. Tek ekran (390×844'te kaydırmasız), "Anladım, sorulara geç", "Dersi aç" (yan panel), "Bir hafta gösterme". Aynı konu aynı gün bir kez; yarım oturuma dönerken çıkmaz. Ayarlar → "Sorulardan önce ısınma" (varsayılan açık)
- [x] Konu anahtarı: gramer konusu, yoksa soru tipi (alıştırmalardaki "biyoloji" gibi alan adları değil) — `js/warm.js` (saf, birim testli)
- [x] Oturum içi: aynı konudan 2. yanlışta sonraki sorunun üstünde küçük, kapatılabilir hatırlatma (oturumda tek sefer; günlük, hata tekrarı, konu, alıştırma, 5 soru, Yanlışlarım)
- [x] Görülme kaydı `progress/kkart:<konu>` (firstAt, lastAt, lastDay, views, snoozeUntil; senkrona girer); Eksikler satırında "Kural kartından sonra: %X (n soru)"
- [x] Eksikler: en üstte "Bugün en çok kazandıracak 1 şey" (en zayıf konu → kural kartı + 5 soru)
- [x] Eksikler satırları (gramer konu, soru tipi, en zayıf 3 alan, son denemenin zayıf bölümleri): zayıfsa (< %70) "Kuralı oku" (yan panel: kart + dersin tamamı) + "5 soru çöz"; ⋯ menüsü: Yanlışlarım (n), Dersi tam ekran
- [x] `#/gramer/pratik/<konu|tip>[/kural]`: 5 soru (önce açık hatalar, sonra önceki yanlışlar, sonra seviyeye uygun yeniler); `#/gramer/yanlis/<konu|tip>`: hata kutusundaki o konunun soruları (tüm kaynaklar)
- [x] Hata nedenleri: en sık nedene tek bağlantı (kelime → kelime çalış, gramer → en zayıf konunun kuralı, süre → Süre planı, iki şık / dikkat → Şık eleme, metin → Okuma)
- [x] En çok unutulan: seçim kutuları + "Bu kelimeleri çalış" (`#/kartlar/sec/<id,id>`; vadesi gelmemiş kartın takvimi yalnız "Tekrar" denirse değişir)
- [x] Kurul (orta seviye B1 kullanıcı, `kurul/orta-seviye.md`) düzeltmeleri:
  - Kartta iç terim yok ("merdiven" etiketi kalktı; "X kart pekiştiriliyor"); "Claude tarafından eklendi" notu arka yüzde tek kısa gri satır ("ⓘ anlam otomatik eklendi")
  - Kısa / yarım deneme sonucu: "14/20 doğru (%70)"; tahmini YÖKDİL puanı yalnız tam denemede; yarımda ×2 yok, okuma yoksa "Okuma bölümü yok" (kayıt `score` = doğru %, `pct: true`)
  - Yarım (çıkmış) denemede bölüm hedef süreleri soru sayısına oranlı (`scalePlan`)
  - Okuma sonu çipleri: "Kartında olmayan X kelime"; anlam önce sözlükçeden, çok anlamlı sözlük anlamı çipte gösterilmez; found/left gibi çekimler çekirdekle eşleşmez; kelime + anlam arası boşluk, kelime bölünmez; sözlükçe anlamı karta da yazılır
  - Deneme günü (programdaki çıkmış deneme ya da kısa deneme): ana liste deneme + kart tekrarı, gerisi "İsteğe bağlı" (kapalı), toplam süre yalnız ana liste
  - Eksikler → Kelimeler: "çalıştığın kelime" + "Sağlam: X · hedef 2000", çizgi = bugünün ara hedefi (programa göre), yetişmiyorsa "günde N yeni ya da Kelime tara"
  - Deneme grafiği: hedef puan çizgisi (Ayarlar → Hedef puan, yoksa 70), "null" yazısı düzeldi; Bugün'de "Son tam deneme 56 · hedef 70 · fark 11 soru"
  - Akşam ipucu altta, kısa metin, 6 sn; sınav/deneme ekranında ve cevaptan önce kartındaki kelime vurgusu yok
  - Gramer yanlışında "Senin kuralın" yalnız konu + anahtar sözcük eşleşirse (soru tipi kuralında konu yeter); %100 konuda "zayıf" yok (zayıf: < %60 ve ≥ 5 soru; tohum konu 20 soruya kadar)
  - Bugün: en fazla 1 kural kartı ("bu hafta zorlandığın kural", sayı yok); okuma süresi = kelime / hız + soru + çeviri; okunan parçanın adı görevde kalır; seviye 1 + sorusuz + çevirisiz gizli metin önerilmez; ▶ odak varsayılan kapalı (Ayarlar'dan açılır); "Hafta 2/15"
  - Kısa deneme Bugün'den açılınca tek onay ("Başla"); deneme yanlış listesinde ▸ + soru kökü + senin/doğru şık yazısı; süre tablosunda "Net" → "Doğru"
  - Yazarak hatırla: kartın eş anlamlısı "Yakın: X da olur. Kart Y istiyordu." olarak kabul
  - Kart bitişi: farklı kart sayısı ("15 yeni kelime çalışıldı · 13 tekrar gösterim"); Ayarlar sekmeleri bölünmüyor
- [x] SW v14; testler: `tests/e2e_v14.py` (ekran görüntüleri `/home/claude/shots/v14/`), birim testler `merge.test.mjs`

## v14 sonrası fikirler
- [x] Kurul (orta seviye) raporundan kalanlar (O3, O10, O11, O14, D2, D3, D4, D6, D7, D8, D9, D10, D11, Eksikler "Ayrıntı ▸") — v15'te yapıldı
- [ ] Isınma kartını kısa denemede bölüm başlarken de — bilinçli olarak açık (sınav modunda ipucu yok)
- [x] "5 soru çöz"de çıkmış (gizli paket) sorulardan da katma — v15
- [x] Kural kartından önceki / sonraki doğruluk yan yana — v15

## v11'de yapılanlar (kısa deneme + gizli okumalar)
- [x] Kısa deneme (`#/deneme`, Sorular → Deneme): Mini 20 soru · 45 dk (5 boşluk ≥1 çift, 1 cloze metni, 3 cümle tamamlama, 1+1 çeviri, 1 paragraf, 1 ilgisiz, 1 okuma parçası) / Yarım 40 · 90 dk (iki katı)
- [x] Seçim (`js/kisa.js`, saf): önce hiç görülmemiş, sonra en eski görülen; seviye 1/2/3 ≈ %30/45/25; son 3 kısa denemedeki birimler tekrar etmez (tanım `progress/kisadef:<id>`, yalnız kimlik)
- [x] Motor çıkmış deneme ekranı (sanal sınav nesnesi): sayaç, optik, işaretle, bölüm şeridi/sonu, bölüm süresi (timePlan soru sayısına oranlı), ipucu yok; sonuç: bölüm D/Y/B, süre tablosu, neden çipleri, bölüm yanlışlarını tekrar çöz, zayıf bölüm dersi
- [x] Sonuç `mocks` → `kind:"kisa"`, puan doğru/soru×100; Eksikler grafiğinde ayrı renk + etiket; Hedef net yalnız tam denemeyi esas alır; yanlışlar hata kutusuna mevcut kimliklerle (g…, d…#i, p…#k)
- [x] program.json: hafta 1, 3, 4, 5 Pazar mini, 7–8 yarım (`week.kisa`); son 14 günde hafta içi "Deneme" görevi = mini kısa deneme; Bugün'de "Yarım kaldı" bandı
- [x] Gizli okumalar: paket `readings` IndexedDB'de (bozuk okuma/soru atlanır, tf'de şık yoksa Doğru/Yanlış); Okuma → "Kaynaklarım (gizli)" kaynağa göre, "Diğer (genel)" en altta kapalı; çeviri paragraf paragraf (önce kendi çevirin → notlar); sorular mc/tf, yanlış → `r:<id>:<n>` (n 1'den); metin/çeviri/soru senkrona ve oturum kaydına girmez
- [x] Bugün okuma önerisi: özgün ↔ gizli dönüşümlü, seviye/hıza göre; fen dışı ("diğer") önerilmez
- [x] SW v11

## v11 sonrası fikirler
- [x] Kısa denemede okuma bölümüne gizli okumalardan parça katma seçeneği — v15
- [x] Yarım (çıkmış) denemede bölüm hedef sürelerini oranlama — v14 (`scalePlan`)
- [ ] Gizli okumalarda seviye ölçeği farklıysa (ör. B1/B2) sayıya çevirme — v15 sonrasına taşındı

## v8'de yapılanlar (kelime yıldızı)
- [x] `data/stars.json` (yalnız kelime → 1–5 yıldız; soru metni yok), `tools/build_stars.py PAKET.json` ile üretilir: ÖSYM YDS ağırlık 1, YÖKDİL Fen 0,8, yayınevi 0,3; şık +1, kelime sorusunun doğru şıkkı +3; geçenler içinde yüzdelik (%90+ → 5, %70 → 4, %40 → 3, gerisi 2), hiç geçmeyen 1
- [x] Yıldız: kart ön yüzü, Yeni kelime, kart listesi, okuma kelime paneli, kelime tarama; dokununca kısa açıklama; yıldızı olmayan kelimede gösterilmez
- [x] Liste: "★ çok çıkan önce" sıralaması + "4★ ve üstü" filtresi; Eksikler'de "5★ kelimeler: X/Y biliyor"
- [x] Ayarlar → "Yeni kelimelerde çok çıkanları öne al" (varsayılan kapalı; kendi kelimelerin yine en önde)
- [x] `stars.json` yoksa özellik gizli; SW v8 dosyayı önbelleğe alır
- [x] Yıldız v2: sınanma (kısa şıklı soruda doğru şık/çeldirici, sınav sayısıyla) ağır basar; metin sıklığı log ölçekte az; aile/eş anlam + `tools/osym_klasik.txt` genelleme; `tools/basic_words.txt` temel kelime en çok 3★; 5★ ≈ 300 (yukarıdaki v1 yönteminin yerine geçti)

## v7'de yapılanlar (sınav stratejisi + QA)
- [x] Araçlar: Süre planı, Hedef net (Ayarlar → Hedef puan), Sınav günü (tiklenebilir), Kaynaklar
- [x] Deneme: bölüm bazlı süre kaydı (`secTime`), "Bu bölüm: x/y dk" göstergesi (aşınca kırmızı, kapatılabilir); sonuçta net / dk / hedef / sn-soru
- [x] Deneme analizi: her yanlış/boş için neden çipi (`reasons` koleksiyonu, senkrona girer), dağılım + en sık nedenin tavsiyesi, 20 dk analiz listesi; Eksikler'de birikimli; alıştırma/gramer yanlışında da çip
- [x] Yarım deneme: ilk 40 soru / 90 dk (`#/cikmis/sinav/<id>/yarim`), ayrı kayıt, puan 80 soruya oranlı; programdaki yarım denemeler buna bağlı
- [x] Son 14 gün modu: yeni kelime ≤5 (son 3 gün 0), görevler kart + hata (12'ye kadar) + deneme + gramer, sınav günü bandı; Ayarlar'dan kapatılır
- [x] Başvuru bandı: 14 gün kala → açık (son gün sayacı) → geç başvuru
- [x] Çeviri: "Parçala" (rol renkli bloklar; cevaptan sonra karşılık + kontrol maddeleri)
- [x] Bağlamdan tahmin alıştırması; Eksikler'de "Çekirdek liste: X/1500 görüldü"
- [x] Aynı kişisel kuraldan 2 yanlış → Bugün'e kural kartı görevi ("Okudum" ile kapanır)
- [x] Okuma hızı haftalık grafiği + hedef hız çizgisi (Ayarlar → Okuma hızı hedefi, varsayılan 120)
- [x] Dersler: 8 katlanır grup + arama; yeni konu adları (Strateji, Kelime tahmini)
- [x] QA: klavye odak halkası; ham anahtarlar Türkçe ada çevrildi (okuma konusu, soru tipi); deneme grafiğinde kesilen etiket; kısa set/yarım denemede olmayan bölüm %0 sayılmıyor

## Kullanıcının istediği
- [x] Kelimelere YDS'de çıkma ihtimaline göre 5 üzerinden yıldız (çıkmış YDS/YÖKDİL sıklığına göre) — v8'de yapıldı

## v7 sonrası fikirler
- [x] Sınav modunda İpucu: **bilinçli olarak YOK** (sınav koşulu); İpucu alıştırma/gramer/5 soru/çıkmış tip ekranlarında
- [x] Çıkmış çeviri sorularında Parçala — v15 (içerik yoksa otomatik parçalama)
- [x] Yarım deneme bölüm hedef süreleri oranlı — v14
- [x] Neden çiplerine göre yönlendirme — v14 (Eksikler'de en sık nedene tek bağlantı)

## v6'da yapılanlar (kurul raporu: öğrenci, gramer öğretmeni, sınav uzmanı)
- [x] Soru/sınav ekranlarında ana düğme hep erişilebilir: Not telefonda üst çubukta, bildirim üstte ve tıklamayı engellemez, Sonraki/Kontrol yapışkan alt çubukta (e2e: elementFromPoint)
- [x] Okurken/elle/nottan eklenen kelimeler (mine) yeni kuyruğun önünde; dünden kalanlar limit dolsa da gelir (en fazla +10)
- [x] Yanlıştan otomatik kart: bağlaç/edat/işlev kelimesi yok, kök (eat ← eating), anlamı yoksa kart yok, aynı kökten ikinci kart yok; boşluk oyununda aynı kökten iki şık yok; göç: eski bozuk Hata kartları silinir (SRS geçmişi olanlar kalır)
- [x] Hata tekrarı: günde en fazla 8 (en eski / en çok yanlış; tüm kaynaklar), Bugün'de ayrı görev "Hata tekrarı (n/8)"
- [x] Seri: görev / ≥10 dk odak / deneme günü sayar; haftada 1 joker
- [x] Kart tekrarı ve yeni kelime ayrı oturum; dakikalar gerçek sayıdan (kart ≈ 8 sn)
- [x] Bitiş ekranları: yanlış listesi (dokun → açıklama), "Yanlışları tekrar çöz", "Sıradaki: … ›"
- [x] Hafıza turu: en fazla 8 kelime, seçmeli (eş anlam / aile / anlam), Bugün'deki sayı = soru sayısı; okuma ✓ için < 400 kelime/dk ve ≥ 1 doğru
- [x] Çıkmış: bölüm bölüm çözme (bölüm şeridi, bölüm sonu ara sonuç + kilit), optikte bölüm başlıkları, Bugün'de yarım deneme bandı, sonuç bölüm bölüm katlanır, "Bu bölümün yanlışlarını tekrar çöz", zayıf bölüm dersi; tipe göre ÖSYM/Yayınevi/Hepsi; "Cevap: X" satırı gizli
- [x] Ders düğmesi: konu dersi → soru tipi taktik dersi → liste
- [x] Not → karta çevir Türkçe kelimeleri bölmüyor; dokunma hedefleri ≥ 44 px; dar ekranda tablolar kart görünümü
- [x] Araçlar (aids.json): karar ağacı, bağlaç kutup kartları, zaman tablosu, kopya kağıtları, şık eleme, kişisel kurallar (yanlışta otomatik)
- [x] İpucu (cevaptan önce; hint → ders formülü), ipucuyla doğru Eksikler'de ayrı; ders formül kutusu; çift boşluk (iki boşluk, "x / y")
- [x] Günlük gramer: konu ağırlığı (bağlaç/edat/çift boşluk/relative/zaman), az çıkan 7 konudan en fazla 1, seviye L1 → L2 → L3 (konu bazında %70)
- [x] program.json: az çıkan 7 konu 9. haftada; çift boşluk / bağlaç master / edat / relative / zaman ifadeleri haftaları; yakın anlam çıktı; 3 yarım (h2, h6, h9) + 5 tam ÖSYM (h10–14); faz 2'de kart 15 dk
- [x] Okuma paneli: çevrimdışı uyarısı, çoğul → kök

## v4'te yapılanlar
- [x] Çıkmış sorular gizli repodan (zaceby14/yokdil-ozel/paket.json) anahtarla otomatik: açılışta günde 1, "Soruları güncelle", ETag/304; manuel dosya yükleme duruyor
- [x] Tek anahtar rehberi (gist + repo); anahtarsız Çıkmış ekranında tek satır + düğme
- [x] Boş veri mesajı (Gramer / Alıştırma / Dersler / Okuma); SW v4: "Yeni sürüm hazır — Yenile" bandı, skipWaiting
- [x] Dersler ana menüde (mobil alt çubuk 5 öğe; Eksikler üst ikon + Bugün + yan menü)
- [x] Ders yan paneli: soru oturumundan ayrılmadan (masaüstü sağ panel, mobil tam ekran; geri tuşu kapatır)
- [x] Oturum kaydı (sessions): günlük gramer, hata kutusu, konu, alıştırma, ders testi, okuma soruları, çıkmış tip, boşluk, hafıza; "Kaldığın yerden devam et" + Bugün'de "Yarım kaldı"
- [x] Deneme sınavında kalan süre yalnızca ekran açıkken akar
- [x] Kullanım hataları: çift dokunuşta çift kayıt (kart notu, kart ekle), klavye açıkken alt çubuk gizli, uzun metin taşması, uzun basma sonrası yanlış şık seçimi
- [x] Hızlı not (her ekranda "Not"): bağlam otomatik; Notlar ekranı (ara, düzenle, sil, Tamamlandı, Karta çevir — tek tek ya da "kelime - anlam" satırları toplu)
- [x] Tüm soru ekranlarında kelimeye dokun → kelime paneli (şık: satıra dokun = seç, kelimeye uzun bas = panel; cevaptan sonra dokunmak yeter, bağlam boşluk doldurulmuş cümle)
- [x] SRS merdiveni: Tekrar → 10 dk, sonra 1-3-7-14 gün kesin; Zor (yeni) → yarın + oturumda bir kez daha
- [x] Alıştırmalar: Yazarak hatırla, Eş anlam, Kelime ailesi, Hafıza turu (Bugün görevi); telaffuz düğmesi
- [x] Odak oturumu (25/5, ayarlanabilir), mola ekranı, dakikalar ısı haritasına; aktif okuma "ana fikir" kutuları; 17:00 sonrası uyku ipucu
- [x] İçerik güncelleme: sözlük düzeltmeleri, elle düzenlenmemiş kartlara (userEdited yok) yansır; SRS alanlarına dokunulmaz

## v3'te yapılanlar
- "Biliyorum, gösterme" (yeni kartta), Bildiklerim filtresi + geri al
- Hızlı kelime tarama (#/kartlar/tara): 20'şer, Biliyorum / Bilmiyorum, kaydırma, geri al
- Mezuniyet: aralık ≥ 45 g + son 3 tekrarda unutma yok → "Öğrenildi"; haftada en fazla 5 kontrol
- Eksikler: bildiğin kelime (biliyorum + öğrenildi + olgun), hedef çizgisi, günlük gereken sayı
- Yanlış cevaptan otomatik kart (kelime ağırlıklı sorular), "anlam eksik" rozeti, ayardan kapatılır
- Okumada bilinmeyen çekirdek kelime vurgusu + parça sonu "yeni kelimeler" ekranı
- Boşluk doldurma oyunu (#/kartlar/bosluk), yanlış → kart bugüne

## Seçilen serbest özellikler
- Okuma hızı (kelime/dk) + doğruluk kaydı, sıradaki parçanın seviyesini buna göre önerme
- Tek elle kart akışı: karta dokun = göster, sağa = İyi, sola = Tekrar; klavye (boşluk, 1–4, K)
- Faz geçişi bildirimi (yeni fazın ilk 3 günü Bugün ekranında)

## Sonraki fikirler
- Günlük gramer setini Eksikler'deki soru tipi doğruluğuna göre de ağırlıklandır
- Tarama listesine kendi notlarındaki kelimeleri de katma seçeneği
- Boşluk oyununda kelimenin çekimli halleri (forms.json family) ile şık üretme
- Otomatik kartlarda çevrimdışı eklenen boş anlamları çevrimiçi olunca toplu doldurma
- Hata kutusuna kelime sorusu yanlışlarında ilgili kartı bağlama
- Odak bitince arka planda bildirim (Notification API)
- Otomatik kartta gramer işlev kelimelerini (either, both…) eleme
- Kart oturumunda "bugün çalışılan" sayacını oturumlar arasında koruma
