// Supabase projenin bilgilerini buraya yaz (Supabase → Project Settings → API).
// İkisi de boşsa uygulama demo modunda çalışır: örnek ilanlar, veriler yalnızca bu cihazda.
// "anon" anahtarı herkese açık olabilir; güvenliği supabase/schema.sql içindeki kurallar sağlar.
window.KIRAZ_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  DESTEK_EPOSTA: '',   // kullanıcıların şikâyet ve destek için yazacağı adres (App Store zorunlu)
  SIFRE_YENILE_URL: '', // yasal/sifre-yenile.html sayfasını yayınladığın adres (ör. https://siten.com/sifre-yenile.html)
};
