# Ritim İzi

Tarayıcıda çalışan gitar pratiği ve koçluk uygulaması. Mikrofon veya ses kartıyla çalarken tahmini tempo, ritim tutarlılığı ve son duyulan nota görünür. Seans raporu sonraki çalışmayı seçmene yardımcı olur.

## Başlat

Node.js 22 veya üzeriyle proje klasöründe `npm ci` ve `npm start` çalıştır. [Ritim İzi’ni aç](http://127.0.0.1:3002/). Windows’ta `start.ps1` proje sunucusunu başlatabilir. Mikrofon ve canlı analiz için localhost veya HTTPS ve AudioWorklet destekleyen güncel bir tarayıcı kullan.

## Smart Practice & Personalization · v0.9.3

Ana paneldeki dört kısayol Stüdyo + araçlarını açar. Paneller ilk açılışta yüklenir.

- **Günlük plan · XP** müzik tarzına, tekniğe, süreye, tempo hedefine ve son seanslara göre üç aşamalı bir çalışma önerir. Hedefi aktardığında TAPE COACH aynı teknik, dakika ve BPM ile kendi planını hazırlar. Yerel öneri Gemini çağrısı yapmaz. Görevler, rozetler, beceriler, rekorlar ve takvim son 30 seansa ve en fazla 366 etkin günün nota ve ritim sayaçlarına dayanır. Geçmiş değiştiğinde XP yeniden hesaplanır.
- **Klavye atölyesi** açık tellerle birlikte 22 perdeyi, solak görünümünü, farklı akortları ve nota bulma oyununu içerir. Parmak numaralı beş minör pentatonik kutu ve CAGED majör kalıpları standart akort içindir.
- **Ritim laboratuvarı** vurguları, alt bölümleri, swing, shuffle, poliritim, sessiz ölçüler, hız artışı, tıklama sesi ve dokunarak tempo ayarını birleştirir. Sayaç, duyulan tamamlanmış ölçüleri sayar. Gitar performansını puanlamaz.
- **Motor testi** sentetik sinyal veya yerel ses dosyasıyla (10 MB ve 30 sn sınırı) çalışır. JSON raporuna dosya adı ve ses girmez. Hesaplama payı, kare gecikmeleri ve destekleniyorsa JS belleği gösterilir. Ses kartı gecikmesi ve toplam CPU kullanımı fiziksel test gerektirir. Varsayılan 110 Hz, 100 BPM, 44,1 kHz sinyalinde referans, 9fb4455 sürümündeki iki analiz modülünün Chrome 159’da aynı testte üç çalıştırmasının medyanıdır. Cihazlar arası hız karşılaştırması için kullanma.

Kasetlere kapak rengi, etiket, liste ve not ekleyebilir, son çalınanları ve favorileri süzebilirsin. Song Studio’da gitar profiliyle şarkının tonunu eşleştirip JSON indirebilirsin. Auto Guitar Tone bağlantısı mevcut şarkı ve ton kimliğini kullanır. Tam profil aktarımı elle yapılır.

TAB odak görünümünde büyük tempo ve sıradaki perdeyi izle. Klavye ve MIDI CC denetimlerini kumanda bölümünde düzenle. Stüdyo + görünüm ayarlarında Classic Tape, Midnight, Vintage Cream, Studio Black ve Neon 80s seçenekleriyle parlaklık, doku, makara hareketi ve düşük güç ayarları bulunur.

## Studio Experience & Diagnostics · v0.9.2

Stüdyo + panelinde rehberi, gitar profilini, gelişim raporunu ve retro görünüm seçeneklerini bulabilirsin. Alt + Shift ile G rehberi, D tanıyı, P gelişimi, B yedekleri açar. Esc paneli kapatır.

- Araçlar’da girişini seç. Tanı açıldığında mikrofonu başlatmadan sistemi kontrol eder. **8 sn Canlı Test** sırasında ilk 2 saniye sessiz kal, kalan 6 saniye gitar çal. Tarayıcının bildirdiği gecikme tahminidir. Gerçek giriş-çıkış süresini Araçlar’da ölç. Tanı JSON dosyasına ses ve cihaz adları eklenmez.
- Mooer MSC11 Pro profili 22 perde ve HSS ile başlar. Auto Guitar Tone için ekipman bilgilerini JSON olarak dışa aktarabilirsin. Bu işlem canlı bağlantı kurmaz.
- Yedekler son 30 seansı ve en fazla 12 yerel ses kaydını (150 MB) .rizi dosyasına alır. Dosya kişisel ses içerebilir. Gitar profilleri ve API anahtarları yedeğe dahil değildir. **Yedeği aç** ile mevcut kayıtları koruyarak birleştir. Geri yükleme tamamlandığında sayfayı yenile.

## Retro Studio Redesign · v0.9.1

Üst sıradaki tuşlarla Çalışma, Araçlar, Tape Coach ve Geçmiş arasında geçiş yap. Araçlar doğrudan ses girişi ve akortla açılır. Rapor ve haftalık plan hazır olduklarında kendi tuşları görünür. Kayıt sürerken çalışma ekranı açık kalır.

Parça modunda TAB konsolun tamamına yayılır. Academy klavyesinde ahşap doku ve aydınlatılmış notalar bulunur. Sağ üstten açık veya koyu temayı seçebilirsin. Sistem hareket azaltma tercihi kaset geçişini de kapatır.

## Studio Polish & Reliability · v0.9

Çalışma türünü kaset tuşlarından seç. Rapor üzerinden çalışmaya dönebilir, son kaydı inceleyebilir veya serbest kayıt ve ses dosyalarında altı teli kontrol edebilirsin.

**Altı tel kontrolü** için standart akortta her boş tele kalından inceye bir kez vur (E2, A2, D3, G3, B3, E4). Her sesi susturup sonraki tele geç. Serbest kaydı bitir veya dosyayı analiz et. Raporda **Altı tel kontrolü → Telleri kontrol et** seç. Aynı denemeyi mikrofon ve ses kartıyla ayrı ayrı yap. Sonuç, beklenen altı notayla eşleşmeleri ve fazla vuruşları gösterir. İlk 60 vuruş hizalanır, devamı fazla sayılır. Bu kısa kontrol, genel analiz doğruluğunu veya gecikmeyi ölçmez.

Cihaza kayıt kapalıysa veya depolama başarısız olursa kaydı yeni denemeden ya da sayfayı kapatmadan önce indir. Yavaş depolamada aynı denemenin bekleyen ara kayıtları birleştirilir. Tamamlanan kayıtlar sırayla yazılır.

## Performance Studio · v0.8

- Şarkını hazırla, TAB dosyasını ve tempoyu seç. **STAGE** tam ekranda bölüm adını, ölçüyü, TAB’ı, gitar klavyesini ve kaset göstergelerini bir araya getirir. Kayıtta doğruluk ve son vuruş farkı görünür. Eksi erken, artı geç demektir. Akorlu TAB izlenebilir. Kayıt için en az iki ayrı vuruşlu tek sesli bölüm seç.
- **Live + REC** seçilen tonu uygulamadan önce Auto Guitar Tone üzerinden Live kanalını kontrol eder ve izin ister. Onaydan sonra ton uygulanır ve geri sayım başlar. Adlandırılmış bölümlere karşılık gelen tonlar oturum içinde değişir. Live olmadan normal kayıt kullanılabilir.
- Gecikme ve gürültü ayarları tarayıcıda giriş ve kanal başına tutulur. Gecikmeyi ölçebilir veya 0–350 ms arasında elle girebilirsin. Varsayılan girişin bağlı olduğu fiziksel cihaz değişirse yeniden ölç. MIDI denetiminde pedal mesajlarını komut çalıştırmadan dene.
- **Ghost Track** aynı şarkı, TAB bölümü ve BPM için tamamlanmış en iyi kaydı kulaklıkta dinletir. Ses seviyesini düşük tut. Canlı fark, o ana kadarki doğruluk farkını puan olarak gösterir. Oturumlar arasında karşılaştırmak için cihazda saklamayı aç.
- **Tape Inspector** kayıt incelemesinde ölçü doğruluğunu, hedef tel ve perdeyi, zamanlama farkını ve kişisel rekoru gösterir. Hata haritasındaki vuruşa dokunarak kısa kesiti dinle. Eski kayıtlarda zamanlama bilgisi bulunmayabilir.
- **TAPE COACH** saklanan tamamlanmış kayıtlarla son iki yedi günlük dönemi karşılaştırır. Parça başına tekrarlanan sorunlara göre yedi günlük plan önerir. Hesaplama yereldir ve ek Gemini isteği göndermez. Geçmiş, cihazdaki kayıtlarla sınırlıdır.

## Guitar Academy · v0.7

- **Klavye** açıldığında açık tel ve 22 perde görünür. 24 perde, solak görünümü, kapo, Drop D, DADGAD, gamlar ve akor şekilleri seçilebilir. Sarı işaretler tabı takip eder. Yön tuşları konumu seçer, Enter örnek sesi çalar. Parmak numaraları öneridir. Klavye ayarları ses analizinin referansını değiştirmez.
- **Egzersiz üret** son denemenin sorununa göre sekiz notalık bir çalışma açar. Kayıt yoksa tabdaki akorlardan arpej veya temel ritim çalışması üretir. **Şarkıya dön** ile önceki bölüme dön. Analiz tek seslidir.
- **Backing Track Studio** için eşliği aç, kendi ses dosyanı yükle, dosyanın BPM değerini ve başlangıç kaymasını gir. Davul, bas, metronom ve dosyanın seviyeleri ayrıdır. Hazır ritimler dört vuruşludur. Kayıtta kulaklık kullan.
- **Tape Review** son kaydı bellekte tutar. Cihazda saklamayı açarsan tarayıcı en son 12 kaydı toplam 150 MB sınırında tutar. Yaklaşık ilk saniyeden itibaren beş saniye arayla ara kayıt alınır. Kurtarma, tarayıcının eksik ses dosyasını okuyabilmesine bağlıdır. Saklamayı kapatmak eski kayıtları silmez. Silmek için kaydı seçip iki kez onayla. Kayıt ve sentezlenen referans arasında geçiş yap, hatalı notaya tıkla, ölçüyü çalış veya WAV indir. En iyi kayıt aynı tab, bölüm ve BPM için seçilir.
- **Tape Coach 3.0** bu parçanın son yedi günlük hedefini, seviyeye göre planı, eğilimi ve benzer denemeler arasındaki farkı yerel hesaplar. Yeni işlevler Gemini isteği göndermez. Kaset üzerindeki ◩ kapak rengini değiştirir.
- **Alt+R/P/B/L/F** sırasıyla kayıt, oynatma, başa dönüş, döngü ve odak modudur. Esc odaktan çıkar. Web MIDI izninden sonra CC 64–67 veya nota 60–63 ilk dört işlemi tetikler.

## Adaptive Practice Studio · v0.6

1. Şarkı hazırla ve kendi tabını aç. **%50 → %100** yarı hızdan başlatır. **Adaptif tempo** açıkken en az iki hedefli temiz turda özgün tempoya kadar 5 BPM eklenir. Ustalık 70’in altına düşerse yarı hıza kadar 5 BPM çıkarılır. Alt sınır 30 BPM’dir. Yarım kalan turlar hızı ve ustalığı değiştirmez.
2. **Guitar Highway** ekranında turuncu hedefi ve sıradaki tel–perde çiftini izle. Yeşil çerçeve duyulan notanın olası konumlarını gösterir. ✓ doğru, ← erken, → geç, ! yanlış, × eksik ve ? belirsizdir. Ustalık, ±55 ms içinde doğru çalınan notaların hedef ve fazla vuruş toplamına oranıdır. Ölçü renkleri yalnızca o ölçünün hedeflerini gösterir. **Akıllı döngü** zor ölçüyü tekrar oynatır. Yeni kaydı REC ile başlat.
3. Tabı kaydedince kaset rafı son aralığı, konumu, tempoyu, en yüksek temiz BPM’yi, toplam süreyi ve son 200 tamamlanmış turun özetini tarayıcıda saklar. Yeni bölüm işaretlerini ayrıca kaydet. TAPE COACH son 20 turdaki yaygın hataya göre egzersiz önerir ve son yedi günü önceki yedi günle karşılaştırır. 15, 30 veya 60 dakikalık şarkı planı yerel çalışır ve Gemini isteği yapmaz.
4. Giriş, Kıta, Nakarat ve Solo gibi bölümleri Auto Guitar Tone’daki adlarla işaretle. Tonun amfi ve cihazlarını önizle. **Live durumunu kontrol et** ile kanalı gör. **Oturumda ton geçişi** onaylandığında oynatma ve kayıtta eşleşen bölümün parametreleri uygulanır. Çakışmada en son eşleşen işaret kullanılır. Aynı adda birden çok ton varsa geçiş atlanır. Onay en fazla bir saat sürer. Geçişi kapatmak son uygulanmış ayarları korur. Kanal, model veya cihaz sırası uyumsuzsa ya da 64’ten fazla değişiklik gerekiyorsa otomatik geçiş durur. Zinciri Auto Guitar Tone’da elle hazırla.

## Song Studio · v0.5

Auto Guitar Tone’u kendi `BASLAT.bat` dosyasıyla aç. Ritim İzi’nin yerel sunucusu varsayılan olarak `127.0.0.1:4176` adresinde kayıtlı tonları arar. Farklı bir port kullanıyorsan Ritim İzi’ni aynı `TONE_PORT` değeriyle başlat.

1. Şarkı adını yazıp **Şarkıyı hazırla** düğmesine bas. Aynı adla kayıtlı bölümlerden birini seç. **Tonu aç** ile Auto Guitar Tone’a geç. **Tonlar** panelinde kanalı kontrol et ve **Live’da aç** düğmesini kullan. Yeni ton için **Referans** panelinden kendi ses dosyanı açıp aynı adla kaydet.
2. Ritim İzi’nde kendi Guitar Pro, MusicXML veya Ritim İzi JSON dosyanı seç. Gerekirse gitar partisini ve ölçü aralığını belirle. Şarkı görünümü altı telli, sabit tempolu en fazla 4.096 adım gösterir. Canlı puanlama için kısa ve tek sesli bir bölüm seç.
3. Dörder ölçülük hazır bölümlerden birini seç veya A ve B alanlarına ilk ve son ölçüyü gir. İki ölçü de aralığa dahildir. **Bölümü işaretle** ile en fazla 64 bölüm adlandırabilirsin. Örneğin “Solo”yu seçtiğinde aynı adlı kayıtlı ton da seçilir. Live’a uygulamayı sen onaylarsın.
4. **Hız** sürgüsü özgün temponun %50–100 aralığını kullanır. Alt sınır 30 BPM’dir. **Tabı izle** mikrofonu açmadan tel ve perde numaralarını kaydırır. **Döngü** açıkken B bitince A’ya döner.
5. Kayıt seçili aralığı bir kez değerlendirir. Rapordan en çok hata yaptığın ölçüye dönüp döngüde çalışabilirsin. **Temiz turda +5 BPM** açıkken en az iki notalı tam turda tüm notalar doğru, zaman farkları en fazla 55 ms ve fazladan vuruş yoksa tempo özgün hıza kadar artar. Nota aralığı 120 ms altına düşecekse hız korunur.
6. **Tabı ve BPM’i kaydet** tabı, bölüm işaretlerini ve çalışma hızını bu tarayıcıda şarkı adına bağlar. **Kaydı unut** yalnızca bu yerel eşleşmeyi siler.

Şarkı adı Gemini’ye gönderilmez. İnternetten tab indirilmez. Ton sunucusu kapalıyken tab kullanılabilir. İki proje aynı üst klasördeyse `npm run smoke:song` ile geçici tonları ve tarayıcı akışını denetleyebilirsin.

## TAPE COACH

Profilini, günlük süreni ve hedef temponu seç. ▶ tuşu sayacı başlatır ve stüdyo temposunu ayarlar. Kaydı ayrıca başlatabilirsin. Bitirdiğin egzersizleri işaretle. Süre hedefi bu işaretlere dayanır. Profil, günlük plan ve değerlendirmeler tarayıcıda tutulur. 7 ve 30 günlük özetler en son 30 seansla sınırlıdır. Ritim yanındaki değişim, ölçülebilen skorların ilk ve son yarılarının ortalama farkıdır. Δ BPM hedefle ölçülen tempo arasındaki ortalama mutlak farktır.

İsteğe bağlı Gemini desteği için proje kökündeki `.env` dosyasına `GEMINI_API_KEY=...` ekle ve sunucuyu yeniden başlat. Anahtarı `dist` içine koyma. Yalnızca yerel Node sunucusuyla kullan. Ücretsiz kullanım için AI Studio projesinin [kotası ve ücretlendirmesini](https://ai.google.dev/gemini-api/docs/pricing) kontrol et. Yerel sınır ücret garantisi vermez.

Gemini tuşları profil, dil ve sayısal özeti Google’a gönderir. Sohbette ayrıca en fazla 280 karakterlik soru ve önceki konuşmadan en fazla 180 karakter gönderilir. Kişisel veri yazma. Ses, dosya adı ve nota dizisi aktarılmaz. Sohbet sekme belleğindedir. Koç belleğini sıfırlamak seans geçmişini ve sunucudaki kullanım sayacını korur.

`gemini-3.5-flash-lite` için minimum düşünme düzeyi, 256 çıktı tokeni sınırı ve otomatik tekrarsız tek istek kullanılır. Aynı günlük plan ve değişmeyen özetler önbellekten gelir. Sunucu günlük 12 denemeden sonra UTC gece yarısına kadar durur. Başarısız denemeler sayılır. `.coach-usage.json` yalnızca UTC tarihini, çağrı sayısını ve sağlayıcının bildirdiği toplam token sayısını tutar. Anahtar, bağlantı veya kota yoksa yerel plan ve öneriler kullanılabilir.

## Çalışma seansı

**Tam ekran** canlı göstergeleri büyütür. Esc veya **Ekranı küçült** ile dön. Tarayıcı tam ekranı desteklemiyorsa çalışma alanı sekmeyi kaplar. Mobilde **Çalışma ayarları** başlığı ayarları açıp kapatır.

**Vuruş çizgisi** üzerinde çizgiler hedef zamanları, turuncu noktalar çaldığın vuruşları gösterir. Son vuruşun en yakın hedefe uzaklığı milisaniye cinsindendir. Serbest ritimde ilk vuruşun, hedef tempo ve nota yoğunluğu başlangıç çizelgesini belirler. Referanslı çalışmada parçanın nota başlangıçları kullanılır.

**Gitar klavyesi** üzerinde bir perde seç veya ok tuşlarıyla dolaş. Yeşil alanlar duyulan notanın olası konumlarını, turuncu çerçeve sıradaki hedefi, alt çizgi seçimini gösterir. 0 açık teldir.

**Geçmiş** vuruş içeren son 30 seansın ve dosya analizinin sayısal özetlerini bu tarayıcıda saklar. Grafikte en yeni sonuç sağdadır. Çizgi ölçümün hesaplanamadığını gösterir. **Seans ayrıntıları** altında özetleri silebilirsin. Bu işlem haftalık planı ve nota kalibrasyonunu etkilemez.

- **Serbest ritim** için hedef BPM’yi ve vuruş başına nota sayısını seç. Eşit aralıklarla en az beş nota çal. Puan, tempo hedeften farklı olsa bile vuruş aralıklarının ne kadar düzenli olduğunu gösterir.
- **Tek tel ısınması** sekiz notalık bir egzersizdir. Sıradaki hedef nota, tel ve perde ekranda ilerler.
- **Parça çalışması** için Guitar Pro, MusicXML veya Ritim İzi JSON dosyanı seç. Guitar Pro ve MusicXML için gitar partisini ve ölçü aralığını seçip **Bölümü kullan** düğmesine bas. Varsa önceki yerel taslak da referans olarak açılabilir. Dört vuruşluk sayım bittikten sonra ilk vuruşa gir ve referanstaki susları say. Referans bölümünün sonunda seans otomatik biter. Daha erken bitirirsen çalınmamış referans notaları eksik sayılır.
- **Koç raporu** tahmini tempoyu, aralık dalgalanmasını ve algılanan vuruşları gösterir. Referanslı seanslarda doğru, farklı, belirsiz, eksik ve fazla notaları ve yaklaşık erken/geç girişleri ayrıca gösterir. Hataların zamanını ve referans konumlarını raporda açabilirsin. Haftalık planda 1., 3. ve 5. gün için ölçümlere göre üç egzersiz önerilir. Tamamladığın günleri işaretleyebilirsin.

**Ses girişi ve akort** bölümünden cihazı ve kanalı seç, seviyeyi kontrol et ve gitarını akort et. Kayıt süresi en fazla üç dakikadır. Kayıt bittiğinde dinleyebilir ve indirebilirsin. **Mevcut ses kaydını analiz et** bölümünde 3 saniye–3 dakika arası ve en fazla 30 MB bir kaydı serbest ritim ölçümüne alabilirsin. Ses ve referans dosyaları tarayıcıda işlenir. Son haftalık plan ve işaretli günler tarayıcıda saklanır. Ses kaydını saklamak için indir.

## Stüdyo ve ses kontrolü · v0.3 / v0.4

- Giriş panelinde cihaz ve kanalı seç. Telleri susturup **Ortamı ölç** ile yaklaşık iki saniye bekle. Geçerli ölçüm akort ve kayıt için algılama eşiğini ayarlar.
- **Gecikmeyi ölç** hoparlörden üç kısa test sesi verir. Mikrofonun duyduğu toplam gidiş dönüş süresini referansla karşılaştırmada kullanır. Kayıt dosyası değişmez. Kulaklıkta veya doğrudan gitar girişinde dönüş duyulmayabilir. Tutarlı dönüş yoksa düzeltme uygulanmaz.
- Yeniden ölçmek ilgili değeri temizler. **Sıfırla**, cihaz veya kanal değişimi ve sayfa yenileme iki ölçümü de siler. Ses çıkışını değiştirirsen yeniden ölç.
- VU kadranı giriş seviyesini, 14 bantlı ekran frekans dağılımını gösterir. Nota güveni sesin ne kadar düzenli tekrarlandığına dayalı bir göstergedir. Doğru çalma olasılığı değildir.
- Kasetlerden çalışma modunu seç. **Stüdyo görünümü** altında klasik kasa ile 70’ler, 80’ler ve 90’lar seçenekleri bulunur. Mekanik tuş sesleri başlangıçta kapalıdır. Kasa ve ses tercihleri bu tarayıcıda saklanır.
- Raporda dalga formuna dokunarak veya odaklayıp ok tuşlarıyla kayıtta gez. Turuncu çizgiler referanslı seansta nota ve zamanlama sorunlarını, serbest çalışmada belirsiz notaları işaretler.

### Gerçek gitarla kabul · IS-020

Mikrofon ve ses kartıyla ayrı ayrı giriş seviyesini ve sessizlikte yanlış algılamayı kontrol et. Akort cihazında açık telleri, ardından bilinen tempoda tek sesli bir pasajı dene. Canlı nota ve tempo ile raporu karşılaştır. Kaydı dinle, indir ve dosya analizinde yeniden aç. Cihaz, kanal, örnekleme hızı, kalibrasyon ve sapmaları kaydet. Sentetik kontroller bu kabulü kapsamıyor.

## Nota kalibrasyonu

**Koç raporu → Nota kalibrasyonu** bölümünde seanstaki tüm algılanan vuruşları, belirsiz notaları ve referansla eşleşmeyen vuruşları incele. **Buradan dinle** ile ilgili ana git. Yanlış algılanan bir vuruşun zamanını, telini ve perdesini düzelt veya o anda vuruş olmadığını işaretle. Referansta işaretlenmeyen bir vuruşu **Eksik vuruş ekle** ile elle ekleyebilirsin. Düzeltme, sistemin duyduğu notadan ve referanstan ayrı saklanır.

**Düzeltmeyi uygula** ile doğruladığın nota bu tarayıcıdaki sonraki seanslara ve dosya analizlerine örnek olur. **JSON indir** ile kalibrasyonu kaydet. **JSON aç** ile daha önce düzelttiğin notaları da öğretebilirsin. Aynı seansın dosyasını tekrar açarsan o seansın örnekleri dosyadaki sürümle yenilenir. JSON ses içermez. Sonradan vuruşları dinlemek için kaydı da indir ve yeniden açtığında **Seans kaydını ekle** ile ilişkilendir.

Öğrenme, aynı akortta algılanan nota, cent sapması ve tını benzerliğine bakar. Eski dosyalarda tını verisi yoksa daha dar bir cent aralığı kullanılır. Çelişen örneklerde ve referansla zaten eşleşen vuruşlarda ilk ölçüm korunur. Elle eklenen, perdesi belirsiz, vuruş olmadığı işaretlenen veya zamanı 120 ms’den fazla taşınan notalar örnek sayılmaz. Raporun asıl ölçümü ve öğrenilmiş sonuç ayrı tutulur.

Tarayıcı en son 4.096 örneği saklar. Bir düzeltmeyi kaldırarak örneğini geri alabilirsin. **Öğrenilen notaları sıfırla** ile bu tarayıcıdaki örnekleri temizleyebilirsin. Güncel bir dosyayı yeniden açmak o dosyadaki düzeltmeleri tekrar öğretir.

## Ölçüm sınırları

Akort ve tek sesli nota analizinde YIN ilk frekans adayını bulur. İkinci harmonik baskınsa ve iki kat uzun periyot daha iyi eşleşiyorsa [Pitchy 4.1.0](https://github.com/ianprime0509/pitchy) McLeod yöntemiyle oktavı kontrol eder. Yalnızca net ve bir oktav aşağıdaki ölçümler düzeltme için kabul edilir. Akor ayrıştırma yapılmaz.

Akort göstergesi 60 ms aralıklarla güncellenir. Canlı kayıtta 40 ms sonunda güveni yüksek ve nota sınırından uzak sesler önizlenebilir. Kesin rapor ve öğrenme için 80 ms analiz penceresi korunur. Akort analizi Web Worker içinde çalışır. Worker kullanılamazsa ana iş parçacığı, WebAssembly SIMD kullanılamazsa JavaScript devreye girer.

`npm run bench:pitch` 96 sentetik örneği doğrular ve 15 tekrarın ortanca toplam süresini milisaniye cinsinden verir. Mikrofon ve ekran gecikmesi bu süreye dahil değildir. `scripts/yin.wat` değişirse `npm run build:yin` ile tarayıcı modülünü yeniden üret.

Pitchy ve [fft.js 4.0.4](https://github.com/indutny/fft.js) tarayıcıda yerel olarak çalışır. MIT lisansları `dist/vendor/pitchy/LICENSE.txt` içinde. Paket kilidinden tarayıcı modüllerini yeniden üretmek için `npm ci` ardından `npm run vendor:pitchy` çalıştır.

Temiz ve ayrı vurulmuş tek gitar notaları kullan. Akorlar, arka plan müziği, yoğun efektler ve çok yakın vuruşlar ölçümü bozabilir. Referans karşılaştırması yaklaşık 65–1.200 Hz arasındaki tek sesli notaları ve en az 120 ms aralığı destekler. Parça tanıma, akor/teknik doğrulama ve eş sesli tel-perde konumlarının ayrıştırılması desteklenmez. Arayüz duyulan notanın olası konumlarını, referans varsa beklenen konumu gösterir. Parça temposu eşleşen en az dört vuruştan hesaplanır. Erken veya geç etiketi için eşleşen vuruş yaklaşık 55 ms’den fazla sapmalıdır.

## Kontroller

```sh
npm test
npm run format:check
```

Canlı ve dosyadan ölçüm kodu `dist/practice-session.js` ile `dist/rhythm.js` dosyalarında. `dist/session-input-worklet.js` seçili mono girişin PCM verisini ses saatiyle aktarır. `dist/score-import-worker.js` Guitar Pro ve MusicXML okumak için [alphaTab 1.9.0](https://github.com/CoderLine/alphaTab/tree/v1.9.0) kullanır. Lisans bilgileri `dist/vendor/alphatab/` içindedir.

## English

Ritim İzi estimates tempo and rhythmic consistency while you play through a microphone or audio interface. Use Free rhythm for evenly spaced notes, Single-string warm-up for a guided exercise, or Song practice to check a monophonic reference from Guitar Pro, MusicXML, or a Ritim İzi JSON file. The report lists note and timing issues and builds three weekly drills. Audio processing happens locally, and the weekly plan is saved in your browser.
