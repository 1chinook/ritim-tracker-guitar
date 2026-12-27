# ritim-izi-gitar · Bilinen hatalar

| Kimlik | Tür | Öncelik | Durum | Bulgu | Kapanış ölçütü | Kaynak |
| --- | --- | --- | --- | --- | --- | --- |
| BUG-001 | Canlı ölçüm | P2 | Kapatıldı | Chrome sentetik girişinde aynı sekiz notalık örnek için 7 ve 6 doğru eşleşme gözlendi. | Pena gürültülü sentetik örnekte başlangıç kaymasıyla 4–7/8 gözlendi. IS-028 sonrası 24 Chrome denemesinde 8/8. Özgün kayıt ve gerçek donanım kapsam dışı kaldı. | ../dist/practice-session.js |
| BUG-002 | Araç geçişi | P2 | Kapatıldı | Araç değişince durmuş giriş testi açık görünüyordu. | Chrome’da girişten analize geçince düğmenin ve mesajın durduğunu doğrula. | ../dist/input-controls.js |
| BUG-003 | Oynatma | P2 | Kapatıldı | Kalibrasyonda dinlenen son seans panel kapanınca sürüyordu. | Chrome’da panel kapatıldığında rapor sesinin durakladığını doğrula. | ../dist/app.js |
| BUG-004 | Tam ekran | P2 | Kapatıldı | Seans bitince odak kayıt düğmesinde kalıyor ve tam ekran etiketi dil değişimini izlemiyordu. | Seans sonunda rapor odağını ve çıkış sonrası İngilizce ve Türkçe etiketleri doğrula. | ../dist/practice-view.js |
| BUG-005 | Stüdyo | P2 | Kapatıldı | Stüdyo oynatıcı oluşturulmadan başlatıldığında sayfa açılışı kesiliyordu. | Chrome açılışında hata olmadığını ve kayıt sonrasında dalga formu üzerinden oynatıcıya erişildiğini doğrula. | ../dist/app.js |
| BUG-006 | Nota ölçümü | P2 | Kapatıldı | Baskın ikinci harmonikte YIN yarım periyodu seçerek üst oktavı bildiriyordu. | 44,1 ve 48 kHz sentetik girişlerde Pitchy ile 96/96 doğru sonuç ve Chrome A2 doğrulandı. | ../dist/pitch.js |
| BUG-007 | TAPE COACH | P2 | Kapatıldı | Gemini pena için 80 BPM ve 3 dk önerdi. Plan 70 BPM ve 4 dk hesapladı. | 80 BPM hedef, 74 ritim, 6 BPM hata ve 15 dk ile Chrome’da canlı plan, sohbet ve pena kartı 70 BPM ve 4 dk gösterdi. | ../scripts/coach-api.mjs |
| BUG-008 | Entegrasyon testi | P2 | Kapatıldı | Test, Midnight Studio panellerini açmadan gizli ton ve yeni şarkı kontrollerini bekliyordu. | Şarkı yüklendikten sonra doğru paneli açan test iki kez geçti. | ../scripts/song-smoke.mjs |
| BUG-009 | Adaptive Practice Studio | P2 | Kapatıldı | Yeni kayıt başlarken eski tur sonucu görünüyordu. | Kayıt sırasında önceki sonuç gizlendi. Ardışık sentetik kayıtlarla Chrome testi geçti. | ../scripts/song-smoke.mjs |
| BUG-010 | Guitar Academy | P2 | Kapatıldı | TAB kapalıyken Alt+L gizli döngüyü değiştiriyordu. | Chrome’da hata tekrarlandı. Üst öğelerin görünürlüğü denetlendikten sonra kısayol ve sanal MIDI testleri geçti. | ../scripts/song-smoke.mjs |
| BUG-011 | Sahne | P1 | Kapatıldı | Sahne modundan sonra TAB gizlenirken odak sınıfı tekrar tekrar kaldırılıyor ve şarkı değişimi kilitleniyordu. | Odak sınıfı yalnızca varsa kaldırılıyor. Chrome’da sahneden çıkıp yeni şarkı hazırlama testi geçti. | ../dist/academy-remote.js |
| BUG-012 | Kayıt inceleme | P1 | Kapatıldı | Ölçü ve karşılaştırma seçeneklerinin değerleri tarayıcıya aktarılmıyordu. | Seçenek değerleri düzeltildi. Chrome’da ölçü 5 seçimi, ısı haritası ve filtreyi temizleme doğrulandı. | ../dist/perf-inspector.js |
| BUG-013 | Kayıt karşılaştırması | P2 | Kapatıldı | Elle durdurulan kayıtlar kişisel rekora girebiliyordu. | Yeni yarım kayıtlar etiketleniyor ve rekor, Ghost Track ve haftalık koçtan çıkarılıyor. Birim testleri geçti. | ../test/performance.test.js |
