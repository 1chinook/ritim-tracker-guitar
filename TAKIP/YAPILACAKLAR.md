# ritim-izi-gitar · Yapılacaklar

Öncelik P1, P2 veya P3. Durum için Bekliyor, Çalışılıyor, Engelli, Doğrulanacak veya Tamamlandı kullan.

| Kimlik | Öncelik | Durum | İş | Kabul ölçütü | Kaynak |
| --- | --- | --- | --- | --- | --- |
| IS-019 | P2 | Tamamlandı | Tek sesli kayıtla tabı karşılaştır | Doğru, yanlış, eksik ve fazla vuruşlar sentetik sesle test edilir. | ../test/score-comparison.test.js |
| IS-020 | P1 | Bekliyor | Gerçek gitarla mikrofon ve ses kartı kabulü yap | İki girişle canlı tempo ve nota ölçümü, kayıt dinleme/indirme, dosya analizi ve tek sesli parça raporu denenir. | ../README.md |
| IS-021 | P1 | Tamamlandı | Tab editörünü kaldır ve canlı çalışma seansına dön | Editör adresi 404 döner. Seans canlı BPM, tutarlılık ve nota gösterir. İzin reddinden sonra yeni seans açılabilir. | ../test/pages.test.js |
| IS-022 | P1 | Tamamlandı | Tek sesli parça değerlendirmesi ve haftalık koç planı ekle | Referans yüklenir, yanlış/eksik/fazla vuruşlar ayrılır. Rapor üç egzersiz gösterir ve işaretler yenilemeden sonra korunur. | ../test/practice-session.test.js |
| IS-023 | P1 | Tamamlandı | Rapor oynatıcısını tasarıma uyarla | Oynatma, duraklatma, konum seçme ve indirme çalışır. Boş grafik gizlidir. | ../dist/recording-player.js |
| IS-024 | P1 | Tamamlandı | Kalibrasyon kaydı ve dosya aktarımı ekle | Vuruşlar, hedef ve düzeltmeler ayrı saklanır. Eksik vuruş eklenir ve indirilen JSON tekrar açılır. | ../test/calibration.test.js |
| IS-025 | P1 | Tamamlandı | Kalibrasyondaki doğrulanmış notaları sonraki seanslara uygula | Aynı tını ve akortta düzeltme uygulanır. JSON tekrarında örnekler çoğalmaz, çelişkide ilk ölçüm korunur ve düzeltme geri alınabilir. | ../test/practice-session.test.js |
| IS-026 | P2 | Tamamlandı | Çalışma ekranına retro kayıt cihazı görünümü ver | Etiket ve kadran hedef tempoyu takip eder. Kayıtta makaralar döner. Mobil ve masaüstünde kayıt ile rapor kullanılabilir. | ../dist/deck.css |
| IS-027 | P2 | Tamamlandı | Alt araçları kasetçalar tuşlarına ve planı çalışma föyüne dönüştür | Tek araç açık kalır, veri yokken rapor ve plan gizlenir. İşaretler ve sayaç yenilemede korunur. | ../dist/deck.css |
| IS-028 | P2 | Tamamlandı | BUG-001 için pena gürültüsüne duyarlılığı azalt | İki örnekleme hızında 10 başlangıç konumunda sekiz nota doğru kalır, tek başına gürültü nota sayılmaz. | ../test/practice-session.test.js |
| IS-029 | P2 | Tamamlandı | Retro çalışma ekranını mobil ve tam ekran kullanıma uyarla | Canlı göstergeler, vuruş çizgisi, klavyeyle perde seçimi ve son 30 özetin grafiği kullanılabilir. | ../dist/practice-view.js |
| IS-030 | P1 | Tamamlandı | v0.3 ortam ve gecikme ölçümü ile nota güvenini ekle | Gürültü eşiği ve üç test sesinin tutarlı dönüşü uygulanır. Sentetik ölçümler doğrulanır. Fiziksel kabul IS-020 kapsamındadır. | ../dist/sound-check.js |
| IS-031 | P2 | Tamamlandı | v0.4 retro stüdyo ve kayıt incelemesini geliştir | Analog VU ve akort, spektrum, mod kasetleri, dört kasa, isteğe bağlı tuş sesleri ve işaretli dalga formu kullanılabilir. | ../dist/studio-instruments.js |
| IS-032 | P2 | Tamamlandı | Pitchy ve fft.js ile şüpheli oktavları doğrula | İki örnekleme hızında 96 sentetik sinyal ve 24 saf üst nota kontrolü geçer. | ../test/pitch.test.js |
| IS-033 | P2 | Tamamlandı | Canlı ses analizini ve akort yanıtını hızlandır | 96/96 doğruluğu koruyarak ortanca analiz süresi en az %20 azalır. JS yedeği ve kesin rapor doğrulanır. | ../scripts/bench-pitch.mjs |
| IS-034 | P2 | Tamamlandı | Retro TAPE COACH ve Gemini bağlantısını uygula | Yerel plan, süre, TR/EN, önbellek ve sınırlı istekler tarayıcı ve sahte sağlayıcıyla doğrulanır. | ../dist/tape-coach.js |
| IS-035 | P2 | Tamamlandı | Gemini ile canlı koçluk denemesi | Anahtar tanımlanınca plan, Türkçe yanıt ve gerçek token tüketimi doğrulanır. | ../scripts/coach-api.mjs |
| IS-036 | P2 | Tamamlandı | BUG-007 için koç metniyle planı eşleştir | Canlı plan ve sohbet üç kartla eşleşti. Sıra değişimi ve çelişkili model yanıtı test edildi. | ../scripts/coach-api.mjs |
| IS-037 | P2 | Tamamlandı | Şarkı adına göre Auto Guitar Tone bağlantısı, 4096 adımlık sabit BPM tab takibi ve tarayıcıda saklama | 109/109 Node, biçim, altı genişlik ve iki sunuculu Chrome testi geçti. 160 adım, çevrimdışı yükleme ve iki bölüm doğrulandı. | ../scripts/song-smoke.mjs |
| IS-038 | P1 | Tamamlandı | Song Studio v0.5 ile bölüm ve ton eşleştirme, A–B takibi, hız ayarı ve ölçüye göre tekrar | Yerel kayıt, çevrimdışı tab, bölüm tonu, döngü ve sentetik performansla tempo artışı Chrome’da doğrulandı. | ../scripts/song-smoke.mjs |
| IS-039 | P1 | Tamamlandı | Adaptive Practice Studio v0.6 | Adaptif tempo, zor ölçü döngüsü, Highway, koç planları, kaset rafı ve simüle Live kanalında izinli ton değişimi doğrulandı. | ../scripts/song-smoke.mjs |
| IS-040 | P1 | Bekliyor | Gerçek Ableton Live kanalında bölüm geçişini doğrula | İzin öncesi kanal değişmemeli, izinle Solo tonu uygulanmalı ve kanal değişince işlem durmalı. | ../scripts/stage.mjs |
| IS-041 | P1 | Tamamlandı | Guitar Academy v0.7 | Retro görünüm ve ses analizi korundu. 22 perde varsayılanı, egzersizler, kayıt, eşlik, koç ve MIDI akışları Chrome’da sınandı. | ../scripts/song-smoke.mjs |
| IS-042 | P2 | Bekliyor | Fiziksel MIDI pedalı ve cihaz kesintisiyle prova | Pedal komutlarını, kulaklıkla eşlik zamanlamasını ve kesintiden sonra ara kaydın çalınmasını gerçek donanımla doğrula. | ../dist/academy.js |
| IS-043 | P1 | Tamamlandı | Performance Studio v0.8 | Sahne, ton geçişi, kayıt karşılaştırması, haftalık koç ve kalibrasyon eklendi. Son incelemede BUG-012 ve BUG-013 giderildi. Sanal cihazlarla Chrome testleri geçti. | ../scripts/song-smoke.mjs |
| IS-044 | P1 | Tamamlandı | Studio Polish & Reliability v0.9 | Kaset tuşları, rapor kısayolları, altı tel kontrolü ve yavaş depolama sınandı. BUG-017 giderildi. Gerçek gitar kabulü IS-020 kapsamında. | ../scripts/ui-smoke.mjs |
| IS-045 | P1 | Tamamlandı | Retro Studio Redesign v0.9.1 | RS–91 konsolu, kaset, klavye, TAB, Tape Coach ve bölüm geçişleri Chrome’da sınandı. BUG-015 ve BUG-016 için kaydırma ve geçiş kontrolleri eklendi. | ../dist/retro.css |
| IS-046 | P2 | Tamamlandı | Polar beyaz Mooer MSC11 Pro | 22 perdeli Blender modeli, mobil görünüm ve hata önizlemesi sınandı (BUG-018). | ../dist/msc11/guitar.js |
| IS-047 | P1 | Tamamlandı | Studio Experience & Diagnostics v0.9.2 | Stüdyo + akışları, sanal ses tanısı, yerel koç önerisi ve yedek birleştirme doğrulandı. Auto Guitar Tone için profil JSON dışa aktarımı eklendi. Antigravity son incelemesi tamamlandı ve BUG-019 giderildi. Fiziksel test IS-020 kapsamında. | ../dist/experience.js |
| IS-048 | P1 | Tamamlandı | Smart Practice & Personalization v0.9.3 | Yerel günlük plan ve XP, klavye ve ritim atölyeleri, motor testi, kasetler, odak ve MIDI ayarları, görünümler ve ton eşleştirme eklendi. Chrome ve sanal giriş kontrolleri geçti. Son kontrolde BUG-020–023 giderildi. Fiziksel doğrulama IS-020, IS-040 ve IS-042 kapsamında. | ../dist/experience.js |
