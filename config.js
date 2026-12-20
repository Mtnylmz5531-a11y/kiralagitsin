// Supabase projenin bilgilerini buraya yaz (Supabase → Project Settings → API).
// İkisi de boşsa uygulama demo modunda çalışır: örnek ilanlar, veriler yalnızca bu cihazda.
// "anon" anahtarı herkese açık olabilir; güvenliği supabase/schema.sql içindeki kurallar sağlar.
window.KIRAZ_CONFIG = {
  SUPABASE_URL: 'https://djobtgboravpiyglgzqj.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Or7y5QGtODkW0QW1WOb0sQ_8GBgdbtP',
  DESTEK_EPOSTA: '',   // isteğe bağlı destek e-postası; boşsa uygulamadaki ve web'deki destek formu kullanılır
  BILDIRIM_FONKSIYON: 'dynamic-endpoint', // Supabase'deki bildirim Edge Function'ının adresindeki adı
  ANDROID_BILDIRIM: false, // Firebase kurulup android/app/google-services.json eklenince true yap
  WEB_ADRESI: 'https://mtnylmz5531-a11y.github.io/kiraz-web/', // web sayfalarının (destek, gizlilik) adresi, / ile biter
  SIFRE_YENILE_URL: 'https://mtnylmz5531-a11y.github.io/kiraz-web/sifre-yenile.html', // yasal/sifre-yenile.html sayfasını yayınladığın adres (ör. https://siten.com/sifre-yenile.html)
};
