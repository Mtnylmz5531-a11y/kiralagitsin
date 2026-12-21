# Kirala Gitsin – eşya kiralama uygulaması

İnsanların kendi eşyalarını **günlük, haftalık veya aylık** kiraya verdiği uygulama.
Tek kod tabanından **iPhone (App Store)** ve **Android (Google Play)** uygulaması çıkar (HTML/JS + [Capacitor](https://capacitorjs.com)).
Sunucu tarafı [Supabase](https://supabase.com): giriş, veritabanı, fotoğraf deposu.

## Özellikler

| Bölüm | Neler var |
|---|---|
| Keşfet | Arama, 81 ile göre filtre, 14 kategori, **sıralama** (en yeni / en ucuz / en pahalı), **sayfa sayfa yükleme**, favoriler |
| Kıyafet | "Kıyafet ve aksesuar" kategorisinde **tür** (abiye, gelinlik, damatlık, bindallı, kostüm…), **beden** ve **kimin için** alanları; keşfette bu üçüne göre filtre, kartlarda beden etiketi |
| İlan ver | **En fazla 10 fotoğraf** (kapak seçimi, otomatik küçültme), başlık, **kategori**, marka/model, ürün durumu, açıklama, **günlük / haftalık / aylık fiyat**, depozito, **ürün değeri**, **il, ilçe, mahalle, açık adres**, **telefon** (ilanda görünmez) |
| İlan detayı | Kaydırmalı ve **tam ekran** foto galerisi, fiyat tablosu, dolu tarihler, ilan sahibinin **puanı ve kiracı yorumları**, sözleşme önizlemesi |
| Kiralama sözleşmesi | Kiracı talep gönderirken, ilan sahibi onaylarken sözleşmeyi kabul eder. Onayda iki tarafın ad, T.C. kimlik no, adres ve telefonuyla **sunucuda oluşturulur ve değiştirilemez**. Paylaş / kopyala. |
| Kiralama akışı | Talep → onay (çakışan bekleyen talepler otomatik reddedilir) → kiracı **"Ürünü teslim aldım"** → ilan sahibi **"Ürünü geri aldım"** → iki taraf birbirini **puanlar**. Teslim ve iade zamanları kayıt altına alınır. |
| İade edilmezse | Gecikme uyarısı, biriken gecikme bedeli, ilan sahibine adım adım yol haritası ve tek dokunuşla **yazılı iade çağrısı** |
| Mesajlar | İlan bazında birebir sohbet, sohbet bazında okunmamış sayısı; kiralama talebi sohbete de düşer |
| Profil | Herkese açık profil (puan, yorumlar, ilanlar), ilanlarım, favoriler, profil ve sözleşme bilgileri, engellenenler, yardım, şartlar, KVKK, **hesabı sil** |
| Güvenlik | Şikâyet et, kullanıcı engelle (engellenen mesaj ve talep gönderemez), 18 yaş ve şartlar onayı |

**Gizlilik kuralı:** Herkes yalnızca il, ilçe ve mahalleyi görür. Açık adresi, ilan sahibi talebi onayladıktan sonra
yalnızca o kiracı görür. Telefon da aynı kurala uyar ve hiçbir zaman ilanda görünmez. Başkaları adı "Ayşe K." biçiminde görür. T.C. kimlik numarası ve
kullanıcı adresi hiçbir listede görünmez; yalnızca onaylanan kiralamanın sözleşmesinde karşı tarafa gösterilir.
Bu kurallar sunucuda (`supabase/schema.sql`) uygulanır; uygulama kodu değiştirilse bile aşılamaz.

**Sunucuda denetlenenler:** Kira tutarı sunucuda yeniden hesaplanır (kiracı sahte tutar gönderemez). Geçmiş tarihe,
365 günden uzun, dolu tarihe veya aynı tarihlere ikinci kez talep gönderilemez. Durum geçişleri yalnızca doğru kişi
tarafından yapılabilir (ör. "teslim aldım"ı yalnızca kiracı, "geri aldım"ı yalnızca ilan sahibi). Devam eden kiralaması
olan ilan veya hesap silinemez; tamamlanan kiralamaların sözleşmesi, hesap silinse bile karşı tarafta kalır.

**Ödeme:** Bu sürümde uygulama içi ödeme yok. Ödeme ve depozito taraflar arasında yapılır. Fiziksel eşya ve
hizmet kiralamasında Apple ve Google kendi ödeme sistemlerini zorunlu tutmaz; ileride iyzico veya Stripe eklenebilir.

## Kiralama sözleşmesi – önemli

Sözleşme metni `www/sozlesme.js` dosyasındadır. 6098 sayılı Türk Borçlar Kanunu'nun kira hükümlerine (m. 299 vd.)
göre hazırlandı ve şunları içerir: taraflar ve kimlik bilgileri, ürün ve **taraflarca kabul edilen ürün değeri**, süre,
teslim/iade yeri, kira bedeli ve güvence bedeli (mahsup hakkı), teslim beyanı, kiracının özen ve devretmeme
yükümlülükleri, kıyafetler için tadil/temizlik maddesi, **iade borcu (TBK m. 334)**, **günlük gecikme bedeli**
(cezai şart, TBK m. 179; toplamı ürün değerini aşamaz), **7 gün içinde iade edilmezse ürün değerinin istenmesi**,
güveni kötüye kullanma suçu hatırlatması (TCK m. 155), elektronik kayıtların delil olması (HMK m. 199), KVKK.

- Kira sözleşmesi Türk hukukunda şekle bağlı değildir; uygulamada elektronik olarak kabul edilmesi geçerlidir.
  Islak veya e-imza taşımadığı için "senet" değil, delil niteliğindedir; uyuşmazlıkta mahkeme kayıtları birlikte değerlendirir.
- Yetki sözleşmesi (HMK m. 17) yalnızca tacirler arasında geçerli olduğu için sözleşmeye mahkeme yeri maddesi konmadı.
- **Yayına almadan önce metni mutlaka bir avukata kontrol ettir.** Bu metin genel bir şablondur, hukuki danışmanlık değildir.
- Metni değiştirirsen `www/sozlesme.js` içindeki `SURUM` değerini artır, sonra `node tools/sablon.js` çalıştır:
  aynı metin `supabase/schema.sql` içine kopyalanır. Ardından şemayı Supabase'de yeniden çalıştır.
  Önceden oluşmuş sözleşmeler değişmez.

## Klasörler

| Yol | İçerik |
|---|---|
| `www/` | Uygulamanın kendisi: `app.js` (ekranlar), `api.js` (veri katmanı), `sozlesme.js` (sözleşme metni), `veri.js` (kategoriler, kıyafet türleri ve bedenleri, iller), `config.js` (ayarlar) |
| `supabase/schema.sql` | Veritabanı tabloları, güvenlik kuralları, sözleşme üretimi, fotoğraf deposu, hesap silme fonksiyonu |
| `tools/sablon.js` | Sözleşme metnini `www/sozlesme.js`'ten şemaya kopyalar |
| `ios/`, `android/` | Xcode ve Android Studio projeleri |
| `yasal/hesap-silme.html` | Google Play'in istediği hesap silme sayfası (bir web adresinde yayınla) |
| `yasal/sifre-yenile.html` | "Şifremi unuttum" e-postasındaki bağlantının açtığı sayfa (bir web adresinde yayınla) |
| `assets/` | 1024 px App Store ikonu, 512 px Google Play ikonu |

## 1. Hemen dene (demo modu)

`www/config.js` boşken uygulama örnek ilanlarla **demo modunda** çalışır; veriler yalnızca o cihazda saklanır.

```bash
npm run serve     # http://localhost:8080
```

## 2. Supabase'i bağla (gerçek kullanım için zorunlu)

1. <https://supabase.com> → ücretsiz hesap → **New project**. Bölge olarak **Frankfurt (eu-central-1)** seç; Türkiye'ye en yakın bölge bu.
2. **SQL Editor → New query** → `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**.
   Daha önce eski sürümü kurduysan aynı dosyayı yeniden çalıştırman yeterli; var olan verilere dokunmadan yeni
   sütunları, sözleşme kurallarını ve tabloları ekler.
3. **Project Settings → API** sayfasından *Project URL* ve *anon public* anahtarını kopyala, `www/config.js` içine yaz.
   `DESTEK_EPOSTA` alanına da destek adresini yaz.
4. **Authentication → Providers → Email** açık olsun. "Confirm email" açıksa kullanıcı kaydolunca onay e-postası alır.
   **Authentication → URL Configuration** bölümünde site adresini gir.
   `yasal/sifre-yenile.html` sayfasını yayınla (içindeki iki Supabase değerini doldur), adresini hem `config.js` →
   `SIFRE_YENILE_URL` alanına hem de *Redirect URLs* listesine ekle. Bu olmadan "Şifremi unuttum" bağlantısı çalışmaz.
5. **Authentication → Emails → SMTP Settings**: Supabase'in yerleşik e-posta servisi saatte birkaç e-postayla sınırlı.
   Yayına çıkmadan önce kendi SMTP sağlayıcını bağla (ör. Resend, Brevo).

> `anon` anahtarının uygulamada görünmesi normaldir. Güvenliği şemadaki satır düzeyi kurallar (RLS) sağlar.
> `service_role` anahtarını **asla** uygulamaya koyma.

**Şema test edildi:** Yerel PostgreSQL 16 üzerinde Supabase taklidiyle denendi; hem sıfırdan kurulum hem eski
sürümden güncelleme çalıştı. Denenenler: başkası adına ilan açılamıyor; 10'dan fazla fotoğraf eklenemiyor; geçersiz
T.C. kimlik numarası kaydedilemiyor; kimlik bilgisi eksik kullanıcı talep gönderemiyor; T.C. kimlik numarası başkası
tarafından okunamıyor; sahte tutar sunucuda düzeltiliyor; aynı tarihe ikinci talep, geçmiş tarih ve engellenmiş
kullanıcının talebi reddediliyor; onayda sözleşme iki tarafın bilgileriyle oluşuyor ve değiştirilemiyor; çakışan
bekleyen talepler otomatik reddediliyor; teslim ve iade yalnızca doğru tarafça işaretlenebiliyor; değerlendirme
yalnızca tamamlanan kiralamada ve bir kez yapılabiliyor; devam eden kiralamada ilan ve hesap silinemiyor; hesap
silinince karşı tarafın sözleşmesi kalıyor; açık adres ve gizli telefon yalnızca onaylanan kiracıya görünüyor;
engellenen kullanıcı mesaj atamıyor.

## Bildirimler (telefon bildirimi)

Yeni mesaj, kiralama talebi, onay/red, teslim, iade ve iptal adımlarında karşı tarafa bildirim gider.

| Kanal | Nerede çalışır | Gerekenler |
|---|---|---|
| Web Push | Ana ekrana eklenmiş site (iPhone iOS 16.4+, Android, bilgisayar) | Yalnızca aşağıdaki iki adım; anahtarlar kendiliğinden üretilir |
| APNs | App Store uygulaması | Apple Developer hesabı, Xcode'da Push Notifications özelliği, APNs anahtarı |
| FCM | Google Play uygulaması | Firebase projesi, `google-services.json`, servis hesabı |

**Kurulum (bir kez):**
1. Supabase SQL Editor'de `supabase/bildirim-kurulum.sql` dosyasını çalıştır. Dosyanın sonundaki adresi kendi projeninkiyle değiştir. Tam `schema.sql` de bildirim kısmını içerir.
2. Supabase → **Edge Functions → Deploy a new function → Via Editor**. Adını `bildirim` koy, `supabase/functions/bildirim/index.ts` içeriğini yapıştır ve **Deploy**'a bas. Fonksiyonun ayarlarında **Verify JWT / Enforce JWT verification** kapalı olmalı.
3. Uygulamada **Profil → Bildirimler → Bildirimleri aç**, sonra **Deneme bildirimi gönder** ile dene.

**iPhone uygulaması (APNs):**
- Xcode → **Signing & Capabilities → + Capability → Push Notifications**. Ücretsiz Apple hesabında bu özellik yoktur.
- developer.apple.com → **Keys** bölümünden "Apple Push Notifications service" anahtarı oluştur ve `.p8` dosyasını indir.
- Supabase → **Edge Functions → Secrets** bölümüne şu değerleri ekle:
  - `APNS_KEY`: `.p8` dosyasının tüm içeriği
  - `APNS_KEY_ID`
  - `APNS_TEAM_ID`
  - İsteğe bağlı `APNS_BUNDLE_ID` (varsayılan `com.kiralagitsin.app`)
  - Xcode'dan doğrudan telefona kurulan geliştirme sürümü için `APNS_SANDBOX=1`

**Android uygulaması (FCM):**
- Firebase'de proje aç ve `com.kiralagitsin.app` Android uygulamasını ekle. `google-services.json` dosyasını `android/app/` klasörüne koy.
- `www/config.js` içinde `ANDROID_BILDIRIM: true` yap. Dosya yokken bu değer `true` olursa uygulama çöker.
- Firebase → **Proje ayarları → Hizmet hesapları → Yeni özel anahtar oluştur**. İnen JSON'un tamamını Supabase secret olarak `FCM_SERVICE_ACCOUNT` adıyla ekle.

Anahtarı girilmemiş kanal sessizce atlanır; web bildirimleri yine çalışır.

## 3. Uygulamayı derle

Gerekenler: Node.js 24+. iOS için Mac + Xcode 16+. Android için Android Studio.

```bash
npm install
npx cap sync          # www/ değişikliklerini iOS ve Android'e kopyalar
npm run ios           # Xcode açılır
npm run android       # Android Studio açılır
```

İlk iş: `capacitor.config.json` içindeki `com.kiralagitsin.app` kimliği alan adına göre seçildi; istersen kendi kimliğinle değiştir, sonra `npx cap sync`.
Android'de bu kimliği ayrıca `android/app/build.gradle` içindeki **`applicationId`** alanında da değiştir (`namespace` aynı kalabilir; o yalnızca kod klasörünün adıdır).

- **iOS:** Xcode → *Signing & Capabilities* → Team seç → *Product → Archive* → *Distribute App*.
- **Android:** Android Studio → *Build → Generate Signed App Bundle* → `.aab` dosyasını Play Console'a yükle. İmza anahtarını kaybetme.

## 4. Mağaza kontrol listesi

### Her iki mağaza
- [ ] Supabase bağlı, `config.js` dolu, demo yazısı görünmüyor.
- [x] Web sayfaları (`node tools/sayfalar.js` ile `www/metinler.js`'ten üretilir, sitede yayında):
      gizlilik `https://mtnylmz5531-a11y.github.io/kiralagitsin/gizlilik.html`, şartlar `https://mtnylmz5531-a11y.github.io/kiralagitsin/kullanim-sartlari.html`,
      destek `https://mtnylmz5531-a11y.github.io/kiralagitsin/destek.html` (destek formu), hesap silme `https://mtnylmz5531-a11y.github.io/kiralagitsin/hesap-silme.html`.
      Mağaza formlarında **Gizlilik politikası URL'si** ve **Destek URL'si** olarak bunları gir. Alan adını alınca adresleri güncelle.
- [ ] **İçerik denetimi:** Şikâyetler ve destek mesajları uygulamada **Profil → Yönetim** ekranına düşer, yöneticiye bildirim gelir.
      **24 saat içinde** karar ver: ilanı kaldır, kullanıcıyı askıya al ya da geçersiz say. Uygunsuz değerlendirmeleri yorumun altındaki
      **Kaldır** ile sil. (Apple 1.2 ve Google UGC politikası bunu şart koşar.) Yönetici eklemek için Supabase SQL Editor'de:
      `insert into public.yoneticiler (kullanici) values ('<kullanıcı id>');`
- [ ] İnceleme ekibi için bir **test hesabı** oluştur (e-posta ve şifre). Hesapta birkaç ilan olsun; giriş bilgilerini inceleme notuna yaz.
      İnceleme ekibi kiralama talebi denemek isterse T.C. kimlik numarası ister: inceleme notuna test için geçerli
      biçimde bir numara yaz (ör. `10000000146`) ve bunun bir test numarası olduğunu belirt.
- [ ] Sözleşme metni bir avukata kontrol ettirildi.
- [x] `yasal/sifre-yenile.html` yayında (Supabase bilgilerini aynı klasördeki `config.js`ten okur), `SIFRE_YENILE_URL` dolu.

### App Store (Apple)
| Kural | Durum |
|---|---|
| 1.2 Kullanıcı içeriği | Şikâyet, engelleme, şartlar onayı ("tolerans yok" maddesi) ve iletişim bilgisi var |
| 5.1.1(v) Hesap silme | Profil → Hesabımı sil (sunucudan kalıcı siler) |
| 5.1.1 Gizlilik | Kamera ve fotoğraf izin metinleri Türkçe; giriş yapmadan ilanlar gezilebiliyor |
| 4.2 Asgari işlevsellik | Tam bir uygulama: hesap, ilan, mesaj, talep akışı |
| 3.1.3(e) Fiziksel ürün/hizmet | Uygulama içi satın alma gerekmiyor |
| Cihaz | Sadece iPhone (iPad ekran görüntüsü gerekmez). Şifreleme sorusu Info.plist'te yanıtlandı. |

App Privacy formu, toplanan veri türleri: *İletişim bilgileri* (ad, e-posta, telefon, **fiziksel adres**), *Kullanıcı içeriği*
(fotoğraflar, mesajlar, değerlendirmeler, destek mesajları, diğer içerik), *Konum (kaba)*: il/ilçe, *Tanımlayıcılar*: kullanıcı kimliği,
*Diğer veriler*: T.C. kimlik numarası (sözleşme için).
Hepsi **uygulama işlevi** amaçlı, kimliğe bağlı, **izleme için kullanılmıyor**.

### Google Play
| Şart | Durum |
|---|---|
| Hesap silme | Uygulamada var. Ayrıca `yasal/hesap-silme.html` sayfasını yayınla ve linkini Play Console → *Uygulama içeriği → Veri güvenliği* bölümüne gir. Sayfa silme talebi için web destek formuna yönlendiriyor. |
| Kullanıcı içeriği (UGC) | Şikâyet, engelleme ve şartlar onayı var |
| Android geri tuşu | Ekranlar arasında geri gider, ana ekranda uygulamadan çıkar |
| Hedef API | `targetSdkVersion = 37` (Capacitor 9 varsayılanı) |
| İzinler | İnternet ve kamera (isteğe bağlı) |
| Kapalı test | Yeni kişisel geliştirici hesaplarında üretime çıkmadan önce **en az 12 test kullanıcısıyla 14 gün kapalı test** zorunlu |

**Veri güvenliği formu:** Toplanan veriler: ad, e-posta, telefon, adres, *Diğer bilgiler* (T.C. kimlik numarası),
fotoğraflar, mesajlar, yaklaşık konum (il/ilçe), kullanıcı kimlikleri. Amaç: *Uygulama işlevi* ve *Hesap yönetimi*. Üçüncü taraflarla **paylaşılmıyor**.
Aktarımda **şifreleniyor** (HTTPS). Kullanıcı **silme talebinde bulunabiliyor**.

**İçerik derecelendirmesi:** Kullanıcılar arası iletişim ve kullanıcı içeriği paylaşımı var: anketteki ilgili sorulara "Evet" de.

Mağaza sayfası için hazır açıklama, anahtar kelimeler ve inceleme notu: `MAGAZA.md`.

## Alan adına geçiş (kiralagitsin.com)
Her şey hazır: sitenin `alan-adi` dalında (branch) kiralagitsin.com'a göre ayarlanmış sürüm bekliyor
(`node tools/alan-adi.js kiralagitsin.com` ile üretildi: CNAME, paylaşım etiketleri, robots.txt, sitemap.xml).
Alan adını aldıktan sonra sırasıyla:

1. **DNS kayıtları** (Cloudflare → alan adı → DNS → Records → Add record). Hepsinde *Proxy status* = **DNS only** (gri bulut):
   | Tür | Ad | Değer |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | CNAME | www | mtnylmz5531-a11y.github.io |
2. **Siteyi yeni sürüme geçir:** GitHub'da `alan-adi` dalını `main`'e birleştir (Pull request → Merge).
   GitHub → Settings → Pages'te *Custom domain* `kiralagitsin.com` görünür; DNS oturunca (birkaç dakika–birkaç saat)
   **Enforce HTTPS** kutusunu işaretle. Eski github.io adresi yeni adrese kendiliğinden yönlenir.
3. **Supabase → Authentication → URL Configuration:** *Site URL* = `https://kiralagitsin.com`,
   *Redirect URLs* listesine `https://kiralagitsin.com/sifre-yenile.html` ekle.
4. Ana ekrandaki eski simgeyi silip `https://kiralagitsin.com`'u yeniden ekle; Profil → Bildirimler'den bildirimi yeniden aç.
5. Mağaza formlarındaki gizlilik ve destek adreslerini `MAGAZA.md`'deki yeni adreslerle güncelle.

## Sonraki adımlar (isteğe bağlı)
- Uygulama içi ödeme ve depozito tutma (iyzico / Stripe Connect)
- Kimlik doğrulama (ör. e-Devlet / NFC kimlik okuma hizmeti) ile "doğrulanmış kullanıcı" rozeti
- Teslim ve iadede uygulama içinden fotoğraflı tutanak
- Haritada ilan gösterme

## Lisanslar
Supabase JS istemcisi MIT lisanslıdır (`www/vendor/supabase-LICENSE`).
