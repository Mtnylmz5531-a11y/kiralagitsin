// Supabase projenin bilgilerini buraya yaz (Supabase → Project Settings → API).
// İkisi de boşsa uygulama demo modunda çalışır: örnek ilanlar, veriler yalnızca bu cihazda.
// "anon" anahtarı herkese açık olabilir; güvenliği supabase/schema.sql içindeki kurallar sağlar.
window.KIRAZ_CONFIG = {
  SUPABASE_URL: 'https://djobtgboravpiyglgzqj.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Or7y5QGtODkW0QW1WOb0sQ_8GBgdbtP',
  DESTEK_EPOSTA: 'mtnylmz5531@gmail.com',   // isteğe bağlı destek e-postası; boşsa uygulamadaki ve web'deki destek formu kullanılır
  KAYIT_ACIK: false,   // false: yeni üyelik kapalı (sunucuda da kayit-durdur.sql ile kapatılır); açmak için true yap ve kayit-ac.sql çalıştır
  DUYURU: 'Yasal hazırlıklarımızı tamamlamak için kısa bir ara veriyoruz. Tarih öne alındı: üyelikler ve veriler bugün, 22 Aralık 2026 saat 20.00’den sonra silinecek. Kopyanı istersen o saate kadar Profil → Verilerimi indir ile al. Açılınca haber vermemizi istersen mtnylmz5531@gmail.com adresine yaz.', // giriş yapmış kullanıcılara gösterilir; kaldırmak için '' yap
  VERI_SORUMLUSU: 'Metin Yılmaz',   // gizlilik metninde görünen ad soyad (KVKK m. 10 gereği zorunlu, yayından önce doldur)
  BILDIRIM_FONKSIYON: 'dynamic-endpoint', // Supabase'deki bildirim Edge Function'ının adresindeki adı
  ANDROID_BILDIRIM: false, // Firebase kurulup android/app/google-services.json eklenince true yap
  WEB_ADRESI: 'https://kiralagitsin.tr/', // web sayfalarının (destek, gizlilik) adresi, / ile biter
  SIFRE_YENILE_URL: 'https://kiralagitsin.tr/sifre-yenile.html', // yasal/sifre-yenile.html sayfasını yayınladığın adres (ör. https://siten.com/sifre-yenile.html)
};

// Web'de açıldıysa (telefon uygulaması değilse) adresleri sitenin kendi adresinden al:
// alan adı değişince (ör. kiralagitsin.tr) burada bir şey değiştirmek gerekmez.
(function (c) {
  if (/^https:$/.test(location.protocol) && !/localhost$/.test(location.hostname)) {
    const kok = location.origin + location.pathname.replace(/[^/]*$/, '');
    c.WEB_ADRESI = kok;
    c.SIFRE_YENILE_URL = kok + 'sifre-yenile.html';
  }
})(window.KIRAZ_CONFIG);
