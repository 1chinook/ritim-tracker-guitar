# ritim-izi-gitar · Proje durumu

| Alan | Değer |
| --- | --- |
| Aşama | Adaptive Practice Studio v0.6.0 · yerel prototip |
| Son doğrulama | 119/119 test, biçim, altı genişlikte Chrome ve iki sunuculu Song Studio testi geçti. Sentetik kayıt ve Live simülasyonu kullanıldı. |
| Sıradaki kilometre taşı | Gerçek gitarla mikrofon ve ses kartı kabulü (IS-020) |
| Kaynak | ../README.md |

## Çalışma günlüğü

| Tarih | Yapılan iş | Doğrulama | Kalan |
| --- | --- | --- | --- |
| 2026-11-27 | Tek sesli kayıtla tabı karşılaştır | Doğru, yanlış, eksik ve fazla vuruşlar sentetik sesle test edilir. | Mikrofon ve ses kartıyla gerçek kayıt kabulü |
| 2026-11-27 | Projeye özel takip kaydı ve yol haritası oluşturuldu. | Proje notları, ajan talimatları ve Excel oluşturma akışı kontrol edildi. | Mikrofon ve ses kartıyla gerçek kayıt kabulü |
| 2026-12-05 | Kopya `.agents/skills` kaldırıldı, `.agents/skills.json` eklendi. | 124/124 test ve `format:check` geçti. | IS-020. |
| 2026-12-07 | Bellek sızıntısı giderildi (`dist/preferences.js` bağlı olmayan DOM düğümleri `bindings` haritasından budandı) ve `/temizle` uygulandı (test dosyalarında kullanılmayan importlar temizlendi). | `npm test` 124/124 geçti. | IS-020. |
| 2026-12-19 | Tab editörü ve oynatma varlıkları çıkarıldı. Canlı ritim oturumu, tek sesli referans karşılaştırması, seans hataları ve üç günlük haftalık egzersiz planı eklendi. | `npm test` 85/85, `npm run format:check` ve `git diff --check` geçti. Chrome sentetik girişte izin reddi, 80 BPM/A2 ölçümü, 7/8 nota eşleşmesi, kayıt bağlantısı, kalıcı plan, dil değişimi, mobil taşma ve kaldırılan editör rotası doğrulandı. | IS-020. |
| 2026-12-22 | IS-023 ve IS-024 kapsamında oynatıcı rapora taşındı, boş grafik gizlendi. Kalibrasyon, düzeltme ve JSON aktarımı eklendi. | 88 test, biçim ve diff kontrolü geçti. Chrome’da 18 vuruşlu WAV, 1 düzeltme ve 1 ekleme sonrası indirilen 19 satır tekrar açıldı. Ses bağlama, vuruştan dinleme, bozuk dosya ve mobil görünüm kontrol edildi. | IS-020 ve BUG-001. |
| 2026-12-22 | IS-025 ile tarayıcıda doğrulanmış nota örneklerinden öğrenme eklendi. | 90 test, biçim ve diff kontrolü geçti. Chrome’da sentetik WAV için A2 → C3 düzeltmesi yenilemeden sonra uygulandı. Sıfırlama, JSON ile yeniden öğrenme ve geri alma geçti. | IS-020 ve BUG-001. |
| 2026-12-22 | Canlı koç, kalibrasyon, proje takibi ve çalışma ağacındaki diğer değişiklikler ana dala gönderim için gözden geçirildi. | 90/90 test, biçim ve diff kontrolü geçti. | IS-020 ve BUG-001. |
| 2026-12-22 | IS-026 ile çalışma ekranı retro kayıt cihazı olarak tasarlandı. Kaset, kayıt durumu, tempo kadranı ve mobil tuşlar eklendi. | 90/90 test, biçim ve diff kontrolü geçti. Chrome’da altı genişlik, açık/koyu görünüm, kadran sürükleme, izin reddi, sentetik kayıt, WAV, kalibrasyon ve JSON akışı kontrol edildi. | IS-020 ve BUG-001. |
| 2026-12-23 | IS-027 ile üç kasetçalar tuşu, koşullu rapor ve işaretlenebilir haftalık föy tamamlandı. BUG-002 ve BUG-003 düzeltildi. | 90/90 test, biçim ve diff kontrolü. Chrome 320–1280 px, iki tema ve dil, klavye, geçersiz dosya, sentetik WAV ve kayıt, JSON indirme ve plan kalıcılığı doğrulandı. | IS-020 ve BUG-001. |
| 2026-12-23 | Token optimizasyonu: `.rgignore` eklendi, `.agents/skills.json` düzeltildi ve ekran görüntüsüz metin tabanlı `npm run smoke:ui` betiği (`scripts/ui-smoke.mjs`) eklendi. | `npm test` 90/90, `npm run format:check` ve `npm run smoke:ui` (6 genişlik, iki tema/dil) geçti. | IS-020 ve BUG-001. |
| 2026-12-24 | BUG-001 ve IS-028 kapsamında düşük güvenli ölçüm son 60 ms ile yeniden sınandı. | 92/92 test, biçim kontrolü, Chrome 44,1 ve 48 kHz sentetik girişte 20 çevrimdışı ve 4 gerçek zamanlı koşuda 8/8. | IS-020. Özgün kayıt olmadan eski sapmanın aynı nedenden kaynaklandığı kesinleşmedi. |
| 2026-12-24 | IS-029 kapsamında retro çalışma ekranı, vuruş çizgisi, etkileşimli gitar klavyesi ve yerel geçmiş eklendi. BUG-004 düzeltildi. | 95/95 test, biçim kontrolü, Chrome’da altı genişlik ve simüle seans sonunda rapor odağı doğrulandı. | Gerçek gitarla IS-020. |
| 2026-12-25 | IS-030 ve IS-031 ile ortam ve gecikme kalibrasyonu, nota güveni, analog göstergeler, kasetler, kasa seçenekleri, tuş sesleri ve etkileşimli kayıt raporu eklendi. BUG-005 düzeltildi. | 100/100 test, biçim ve Chrome kontrolleri geçti. 320 pikselde dört kasa, ölçüm iptali, 96 ms sentetik dönüş, A2 ve klavyeyle kayıt konumu sınandı. | Fiziksel girişlerle IS-020 bekliyor. |
| 2026-12-25 | IS-032 ve BUG-006 için Pitchy ile fft.js yerel olarak eklendi. | 101/101 test, biçim, altı ekran genişliği ve Chrome sentetik A2 geçti. Seçili 96 sinyalde doğru sonuç 24’ten 96’ya, 15 tekrarın ortanca toplam süresi 38,34 ms’den 50,73 ms’ye çıktı. | IS-020. |
| 2026-12-25 | v0.4.0 için 32 dosyanın GitHub gönderimi öncesi son incelemesi yapıldı. | 101/101 test, biçim, altı genişlikte Chrome ve Git fark kontrolü geçti. Pitchy dosyaları aynı içerikle yeniden üretildi. | IS-020. |
| 2026-12-25 | IS-033 kapsamında YIN, SIMD, tamponlar, akort işçisi ve canlı önizleme iyileştirildi. | 104/104 test, biçim, yeniden üretim ve altı genişlikte Chrome geçti. 12e2126 ile dönüşümlü 15 tekrarda 96/96 doğru, ortanca 53,22 → 21,65 ms. 1.000 sentetik girdide sonuçlar aynı. Chrome sentetik A2 ile 7 tekrarda akort 134,6 → 69,8 ms, ilk güven 181,4 → 98,9 ms. | IS-020 fiziksel ölçüm. |
| 2026-12-25 | IS-033 için GitHub gönderimi öncesinde 19 dosya incelendi. | 104/104 test, biçim, altı genişlikte Chrome ve SIMD modülünün yeniden üretimi geçti. 96/96 doğru, ortanca 21,93 ms. 1.000 sentetik girdide 12e2126 ile fark yok. | IS-020. |
| 2026-12-25 | IS-034 TAPE COACH için iki dilli retro panel, yerel plan, sayaç, seans özetleri, sohbet ve Gemini 3.5 Flash-Lite bağlantısı eklendi. | 109/109 test, biçim ve altı genişlikte Chrome geçti. Yerel sunucu anahtarsız çalıştı. Sahte sağlayıcıyla istek sınırı, doğrulama ve kullanım sayacı denendi. | IS-035 canlı API denemesi, IS-020. |
| 2026-12-25 | IS-035 Chrome ve yerel sunucuyla canlı Gemini 3.5 Flash-Lite denendi. | İlk istek HTTP 503. Türkçe plan 113+89, sohbet 139+68 token. İki tekrar önbellekten. Sunucu 3/12 deneme ve 409 token. | BUG-007, IS-036. |
| 2026-12-25 | IS-037 Şarkı adına göre Auto Guitar Tone bağlantısı, 4096 adımlık sabit BPM tab takibi ve tarayıcıda saklama. | 109/109 Node, biçim, altı genişlik ve iki sunuculu Chrome testi geçti. 160 adım, çevrimdışı yükleme ve iki bölüm doğrulandı. | Gerçek Ableton Live kanalı ve gitarla kabul. |
| 2026-12-27 | IS-034–035 ve IS-037 gönderim kontrolü. Tonlar ve Referans panelleri için yönlendirme ve test güncellendi. | 109/109 test, biçim ve altı genişlikte Chrome geçti. İki sunuculu şarkı testi düzeltmeden sonra iki kez geçti. | BUG-007 ve IS-020. |
| 2026-12-27 | IS-036 / BUG-007 için plan ve sohbet kartların tempo ve süre hesabını kullanıyor. Önbellek seans verisini ve sohbette kart sırasını izliyor. | 111/111 test, biçim ve altı genişlikte Chrome geçti. İki 502 sonrası sentetik seansla canlı Gemini planı ve sohbeti HTTP 200, 163+191 token. Üç kart toplam 15 dk, pena 70 BPM ve 4 dk. İki tekrar önbellekten. | IS-020. |
| 2026-12-27 | IS-036 / BUG-007 gönderim kontrolünde 650 karakter sınırı aşılırsa üç egzersiz satırının korunması sağlandı. | Uzun yanıt senaryosu dahil 111/111 test, biçim ve altı genişlikte Chrome geçti. | IS-020. |
| 2026-12-27 | IS-038 Song Studio v0.5.0 ile isimli bölümler, ton seçimi, A–B takibi, zor ölçüye dönüş ve isteğe bağlı hız artışı eklendi. | 115/115 test, biçim, altı genişlik ve iki sunuculu Chrome geçti. Sentetik sesle 5. ölçü ve 100 → 105 BPM doğrulandı. | IS-020 ve gerçek Live kanalında ton kontrolü. |
| 2026-12-27 | IS-038 v0.5.0 gönderim öncesi son kontrol yapıldı. | 115/115 test, biçim, altı genişlikte arayüz, çevrimdışı tab ve iki sunuculu Song Studio testi yeniden geçti. | IS-020 ve gerçek Live kanalında ton kontrolü. |
| 2026-12-27 | IS-039 ve BUG-009 · Adaptif tempo, ölçü döngüsü, Guitar Highway, yerel koç planı, kaset rafı ve onaylı ton geçişi eklendi. | 119/119 test, biçim ve Chrome geçti. Sentetik kayıtta 100 → 105 → 100 BPM, 15/30/60 dk planlar, kayıt geri yükleme ve simüle Live kanalına Solo parametresi doğrulandı. | IS-020 ve IS-040. |
| 2026-12-27 | IS-039 v0.6.0 gönderim öncesi son kontrol yapıldı. | 119/119 test, biçim, altı genişlikte Chrome, çevrimdışı tab ve iki sunuculu Song Studio testi yeniden geçti. | IS-020 ve IS-040. |

Her teslimde günlüğün sonuna bir satır ekle. Durum ve kilometre taşı değiştiğinde üst tablodaki ilgili satırı güncelle. Excel bu kayıtlardan üretilir.
