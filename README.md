# Ritim İzi

Tarayıcıda çalışan gitar pratiği ve koçluk uygulaması. Mikrofon veya ses kartıyla çalarken tahmini tempo, ritim tutarlılığı ve son duyulan nota görünür. Seans raporu sonraki çalışmayı seçmene yardımcı olur.

## Başlat

Node.js 22 veya üzeriyle proje klasöründe `npm ci` ve `npm start` çalıştır. [Ritim İzi’ni aç](http://127.0.0.1:3002/). Windows’ta `start.ps1` proje sunucusunu başlatabilir. Mikrofon ve canlı analiz için localhost veya HTTPS ve AudioWorklet destekleyen güncel bir tarayıcı kullan.

## Çalışma seansı

- **Serbest ritim** için hedef BPM’yi ve vuruş başına nota sayısını seç. Eşit aralıklarla en az beş nota çal. Puan, tempo hedeften farklı olsa bile vuruş aralıklarının ne kadar düzenli olduğunu gösterir.
- **Tek tel ısınması** sekiz notalık bir egzersizdir. Sıradaki hedef nota, tel ve perde ekranda ilerler.
- **Parça çalışması** için Guitar Pro, MusicXML veya Ritim İzi JSON dosyanı seç. Guitar Pro ve MusicXML için gitar partisini ve ölçü aralığını seçip **Bölümü kullan** düğmesine bas. Varsa önceki yerel taslak da referans olarak açılabilir. Dört vuruşluk sayım bittikten sonra ilk vuruşa gir ve referanstaki susları say. Referans bölümünün sonunda seans otomatik biter. Daha erken bitirirsen çalınmamış referans notaları eksik sayılır.
- **Koç raporu** tahmini tempoyu, aralık dalgalanmasını ve algılanan vuruşları gösterir. Referanslı seanslarda doğru, farklı, belirsiz, eksik ve fazla notaları ve yaklaşık erken/geç girişleri ayrıca gösterir. Hataların zamanını ve referans konumlarını raporda açabilirsin. Haftalık planda 1., 3. ve 5. gün için ölçümlere göre üç egzersiz önerilir. Tamamladığın günleri işaretleyebilirsin.

**Ses girişi ve akort** bölümünden cihazı ve kanalı seç, seviyeyi kontrol et ve gitarını akort et. Kayıt süresi en fazla üç dakikadır. Kayıt bittiğinde dinleyebilir ve indirebilirsin. **Mevcut ses kaydını analiz et** bölümünde 3 saniye–3 dakika arası ve en fazla 30 MB bir kaydı serbest ritim ölçümüne alabilirsin. Ses ve referans dosyaları tarayıcıda işlenir. Son haftalık plan ve işaretli günler tarayıcıda saklanır. Ses kaydını saklamak için indir.

## Nota kalibrasyonu

**Koç raporu → Nota kalibrasyonu** bölümünde seanstaki tüm algılanan vuruşları, belirsiz notaları ve referansla eşleşmeyen vuruşları incele. **Buradan dinle** ile ilgili ana git. Yanlış algılanan bir vuruşun zamanını, telini ve perdesini düzelt veya o anda vuruş olmadığını işaretle. Referansta işaretlenmeyen bir vuruşu **Eksik vuruş ekle** ile elle ekleyebilirsin. Düzeltme, sistemin duyduğu notadan ve referanstan ayrı saklanır.

**Düzeltmeyi uygula** ile doğruladığın nota bu tarayıcıdaki sonraki seanslara ve dosya analizlerine örnek olur. **JSON indir** ile kalibrasyonu kaydet. **JSON aç** ile daha önce düzelttiğin notaları da öğretebilirsin. Aynı seansın dosyasını tekrar açarsan o seansın örnekleri dosyadaki sürümle yenilenir. JSON ses içermez. Sonradan vuruşları dinlemek için kaydı da indir ve yeniden açtığında **Seans kaydını ekle** ile ilişkilendir.

Öğrenme, aynı akortta algılanan nota, cent sapması ve tını benzerliğine bakar. Eski dosyalarda tını verisi yoksa daha dar bir cent aralığı kullanılır. Çelişen örneklerde ve referansla zaten eşleşen vuruşlarda ilk ölçüm korunur. Elle eklenen, perdesi belirsiz, vuruş olmadığı işaretlenen veya zamanı 120 ms’den fazla taşınan notalar örnek sayılmaz. Raporun asıl ölçümü ve öğrenilmiş sonuç ayrı tutulur.

Tarayıcı en son 4.096 örneği saklar. Bir düzeltmeyi kaldırarak örneğini geri alabilirsin. **Öğrenilen notaları sıfırla** ile bu tarayıcıdaki örnekleri temizleyebilirsin. Güncel bir dosyayı yeniden açmak o dosyadaki düzeltmeleri tekrar öğretir.

## Ölçüm sınırları

Temiz ve ayrı vurulmuş tek gitar notaları kullan. Akorlar, arka plan müziği, yoğun efektler ve çok yakın vuruşlar ölçümü bozabilir. Referans karşılaştırması yaklaşık 65–1.200 Hz arasındaki tek sesli notaları ve en az 120 ms aralığı destekler. Parça tanıma, akor/teknik doğrulama ve eş sesli tel-perde konumlarının ayrıştırılması desteklenmez. Arayüz duyulan notanın olası konumlarını, referans varsa beklenen konumu gösterir. Parça temposu eşleşen en az dört vuruştan hesaplanır. Erken veya geç etiketi için eşleşen vuruş yaklaşık 55 ms’den fazla sapmalıdır.

## Kontroller

```sh
npm test
npm run format:check
```

Canlı ve dosyadan ölçüm kodu `dist/practice-session.js` ile `dist/rhythm.js` dosyalarında. `dist/session-input-worklet.js` seçili mono girişin PCM verisini ses saatiyle aktarır. `dist/score-import-worker.js` Guitar Pro ve MusicXML okumak için [alphaTab 1.9.0](https://github.com/CoderLine/alphaTab/tree/v1.9.0) kullanır. Lisans bilgileri `dist/vendor/alphatab/` içindedir.

## English

Ritim İzi estimates tempo and rhythmic consistency while you play through a microphone or audio interface. Use Free rhythm for evenly spaced notes, Single-string warm-up for a guided exercise, or Song practice to check a monophonic reference from Guitar Pro, MusicXML, or a Ritim İzi JSON file. The report lists note and timing issues and builds three weekly drills. Audio processing happens locally, and the weekly plan is saved in your browser.
