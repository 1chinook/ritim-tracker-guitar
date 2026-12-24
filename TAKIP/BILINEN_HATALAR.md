# ritim-izi-gitar · Bilinen hatalar

| Kimlik | Tür | Öncelik | Durum | Bulgu | Kapanış ölçütü | Kaynak |
| --- | --- | --- | --- | --- | --- | --- |
| BUG-001 | Canlı ölçüm | P2 | Doğrulanacak | Chrome sentetik girişinde aynı sekiz notalık örnek için 7 ve 6 doğru eşleşme gözlendi. | Ses giriş zamanlamasını ve belirsiz vuruşları tekrarlı deneylerle incele. | ../dist/practice-session.js |
| BUG-002 | Araç geçişi | P2 | Kapatıldı | Araç değişince durmuş giriş testi açık görünüyordu. | Chrome’da girişten analize geçince düğmenin ve mesajın durduğunu doğrula. | ../dist/input-controls.js |
| BUG-003 | Oynatma | P2 | Kapatıldı | Kalibrasyonda dinlenen son seans panel kapanınca sürüyordu. | Chrome’da panel kapatıldığında rapor sesinin durakladığını doğrula. | ../dist/app.js |
