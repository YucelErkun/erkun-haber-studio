# Erkun Haber Studio

Konsept seçin, kaynakları tarayın, haberleri işaretleyin; kare slaytlar, PDF ve ZIP olarak inin.

## Açma

1. Bilgisayarda Node.js 18 ya da üstü kurulu olmalı (https://nodejs.org, LTS sürümü). Başka kurulum yok.
2. Windows: `Baslat.bat` dosyasına çift tıklayın.
   macOS / Linux: klasörde `sh Baslat.command` komutunu çalıştırın.
3. Tarayıcıda http://localhost:4173 açılır. Pencereyi kapatınca Studio durur.

`public/index.html` dosyasını doğrudan açmak yetmez: tarayıcılar haber sitelerinden doğrudan veri
çekmeye izin vermez, bu işi küçük yerel sunucu yapar.

## Kullanım

- Konsept seçin → **Kaynakları tara**.
- Haberleri işaretleyin ya da **İlk N haberi seç** → **Slayt üret**.
- Bültenlerde **Bülteni hazırla** taramayı, seçimi ve üretimi tek adımda yapar.
- Beş adım: Konu → Haberler (fotoğraflı kartlar) → Tasarım (hazır görünümler, kapak galerisi, görünüm, filigran, paket) → Düzenle → İndir (PNG, PDF, ZIP, paylaşım metni).
- Düzenle ekranı: fotoğraf masası (haber sayfalarındaki fotoğraflar ve kendi fotoğraflarınız), fotoğrafı sayfaya sürükleme, sayfa üzerinde kaydırma ve yakınlaştırma, parlaklık ve siyah-beyaz, başlık metni, boyutu, konumu ve rengi, sayfa sırası, geri al ve yinele.
- Boyutlar: kare (1080×1080), dikey 4:5 (1080×1350), hikâye 9:16 (1080×1920).
- Haber fotoğrafları yayıncının RSS akışından ve haber sayfasından alınır, her fotoğrafın altına kaynağı yazılır. Kullanmadan önce kullanım hakkınızı kontrol edin; dilediğinizi kaldırabilir ya da kendi görselinizi koyabilirsiniz.
- Slaytlarda uygulamanın adı yer almaz; isterseniz kendi imzanızı ya da filigranınızı eklersiniz.
- Her paketin sonunda kaynakça sayfaları bulunur. Kapanış sayfası isteğe bağlıdır ve varsayılan olarak kapalıdır.
- Üretilen paketler **Arşiv** düğmesinden yeniden açılır. Görülen haberler 14 gün saklanır (tarih filtresi).

## ZIP içeriği

`01-kapak.png`, sayfa görselleri, kaynakça ve kapanış sayfaları, paket PDF'i, `sources.txt`, `metadata.json`, `not.txt`.
Ayrı paket modunda her haber kendi klasöründedir.

## Nasıl çalışır (yapay zekâ yok)

| Katman | Klasör |
|---|---|
| Haber çekme (RSS/Atom, sayfa metni) | `server/fetch` |
| İlgililik, benzer haber birleştirme, puanlama, arşiv | `server/pipeline` |
| Kaynak ve konsept listeleri | `server/config` |
| Slayt üretimi | `public/js/slides` |
| PNG / PDF / ZIP | `public/js/export` |
| Arayüz | `public/js/ui`, `public/js/main.js` |

Popülerlik puanı: yaygınlık %40, görünürlük %20, büyük kaynak %15, güncellik %15, konsept ilgisi %10.
Haber siteleri paylaşım sayısı yayımlamadığı için "çok paylaşılan" ölçülemez; görünürlük puanı
manşette ve akışın başında yer alma ile tekrar sayısından hesaplanır.

Slayt metinleri yeniden yazılmaz: kaynak metinden kurallarla cümle seçilir. Detaylı modda uzun haberin
yaklaşık üçte ikisi alınır (en çok 460 kelime; Özel Dosya'da 700). Sayfa sayısı metne göre değişir.

## Kaynakları kontrol etme ve değiştirme

    npm run kontrol    # her akışın bu bilgisayardan yanıt verip vermediğini listeler
    npm test           # toplama hattı testleri (internet gerekmez)

Yanıt vermeyen ya da eskimiş akışları `server/config/sources.js` içinden düzeltin; her kaynak tek satırdır.

## Yayın hakkı

Haber metinleri yayıncılarına aittir. Slaytları herkese açık ya da ticari olarak paylaşmadan önce ilgili
yayıncının kullanım koşullarını kontrol edin ve kaynak satırlarını kaldırmayın.

## Telefonda kullanmak

1. Studio'yu `Baslat` yerine **`Telefon-Baslat`** dosyasıyla açın. Windows güvenlik duvarı sorarsa **Özel ağlar** için izin verin.
2. Siyah Studio penceresinde telefondan açılacak adres (ör. `http://192.168.1.20:4173`) ve **giriş kodu** yazar.
3. Telefon aynı Wi-Fi ağındayken bu adresi Chrome'da açın ve kodu yazın.
4. Chrome menüsünden **Ana ekrana ekle** seçin.

Bu bilgisayardan açılan Studio kod istemez; başka cihazlar ister. Kod `data/erisim.json` dosyasında saklanır; dosyayı silerseniz yeni kod üretilir ve telefonlar yeniden giriş yapar.

## Bilgisayar kapalıyken de çalışsın: Render'a kurmak (ücretsiz)

1. GitHub'da yeni, **özel (private)** bir depo açın ve bu klasördeki dosyaları içine yükleyin.
2. render.com'da **New → Blueprint** seçin ve depoyu bağlayın. Render `render.yaml` dosyasını okur.
3. Sorulduğunda `EHS_PASSWORD` için güçlü bir parola yazın. Giriş ekranında bu parola istenir.
4. Kurulum bitince Render size `https://...onrender.com` adresi verir. Telefonda bu adresi Chrome'da açın, parolayı girin ve menüden **Uygulamayı yükle** seçin.

Ücretsiz planda Studio 15 dakika kullanılmazsa uyur; sonraki ilk açılış yarım dakika ile bir dakika sürebilir. Haber arşivi yeniden başlatmalarda sıfırlanır; hazırladığınız paketler tarayıcınızda saklandığı için kaybolmaz.

Başka bir servise kurmak için klasörde bir `Dockerfile` da var.

## Haber fotoğrafları hakkında

Fotoğraflar yayıncıların RSS akışlarından ve haber sayfalarından alınır, her birinin üzerine kaynak adı yazılır. Fotoğrafların hakları ajanslara ya da fotoğrafçılara aittir; kaynak yazmak her durumda izin yerine geçmez. Paylaşmadan önce kullanım hakkınızı kontrol edin.
