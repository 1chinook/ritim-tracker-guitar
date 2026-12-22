# ritim-izi-gitar · Proje durumu

| Alan | Değer |
| --- | --- |
| Aşama | Canlı gitar koçu · yerel prototip |
| Son doğrulama | 90 test, biçim ve diff kontrolleri geçti. Chrome’da kalibrasyondan öğrenme, JSON ile geri yükleme ve sıfırlama doğrulandı. |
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

Her teslimde günlüğün sonuna bir satır ekle. Durum ve kilometre taşı değiştiğinde üst tablodaki ilgili satırı güncelle. Excel bu kayıtlardan üretilir.
