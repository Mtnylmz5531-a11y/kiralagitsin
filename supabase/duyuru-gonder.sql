-- Bildirimleri açık olan üyelere (yöneticiler hariç) duyuruyu telefon bildirimi olarak gönderir.
-- DİKKAT: Her çalıştırmada yeniden gönderir; yalnızca BİR KEZ çalıştırın. Gönderilen bildirim geri alınamaz.
select count(*) as bildirim_giden_kisi from (
  select p.id, public.bildirim_ekle(p.id, 'Kirala Gitsin''e kısa bir ara veriyoruz',
    'Yasal hazırlıklarımızı tamamlamak için kısa bir ara veriyoruz. Üyelikler ve veriler 29 Aralık 2026 Salı gününden sonra silinecek. Kopyanı istersen o güne kadar Profil → Verilerimi indir ile al. Açılınca haber vermemizi istersen mtnylmz5531@gmail.com adresine yaz.', '{"git":"profil"}'::jsonb)
  from public.profiles p
  where not exists (select 1 from public.yoneticiler y where y.kullanici = p.id)
    and exists (select 1 from public.cihazlar c where c.kullanici = p.id)
  offset 0) x;
