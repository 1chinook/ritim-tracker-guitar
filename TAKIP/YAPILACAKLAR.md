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
