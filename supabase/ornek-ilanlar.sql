-- Kirala Gitsin – örnek ilanlar
-- Keşfet sayfası boş görünmesin diye, "Örnek ilan" etiketiyle görünen ama kiralanamayan ve mesaj alamayan ilanlar ekler.
-- Önce canli-guncelleme.sql (ya da schema.sql) çalışmış olmalı. Supabase → SQL Editor'e yapıştır → Run.
-- Birden çok kez çalıştırılırsa önce eski örnekleri siler, aynılarını yeniden ekler.
-- Gerçek ilanlar gelince hepsini kaldırmak için:  delete from public.ilanlar where ornek;

do $$
declare
  sahip uuid := '5239135b-43a8-486f-bcd9-296083c9800e';  -- örnekler bu hesaba (yönetici) bağlı görünür
begin
  if not exists (select 1 from public.profiles where id = sahip) then
    raise exception 'Örnek ilanların bağlanacağı hesap bulunamadı';
  end if;
  delete from public.ilanlar where ornek;
  insert into public.ilanlar (sahip, ornek, baslik, kategori, aciklama, marka, durum, gunluk, haftalik, aylik, depozito, urun_degeri,
                              il, ilce, mahalle, telefon, telefon_goster, ozellikler, created_at)
  values
  (sahip, true, 'Aynasız fotoğraf makinesi + 28-70 mm lens', 'kamera',
   'İki batarya, şarj aleti ve 64 GB hafıza kartıyla. Düğün, tatil ve kısa film çekimleri için ideal.', 'Sony A7 III', 'cok-iyi',
   450, 2400, 7500, 5000, 45000, 'İstanbul', 'Kadıköy', 'Moda', '', false, '{}', now() - interval '30 days'),
  (sahip, true, 'Kırmızı saten abiye elbise', 'giyim',
   'Bir kez giyildi, kuru temizlemesi yapıldı. Boy 1.65–1.72 için uygun.', '', 'yeni',
   400, null, null, 1000, 6000, 'İzmir', 'Bornova', 'Kazımdirik', '', false, '{"tur":"Abiye","beden":"38","cinsiyet":"Kadın"}', now() - interval '30 days' - interval '1 hour'),
  (sahip, true, 'Darbeli matkap seti (uç takımıyla)', 'alet',
   'Ev tadilatı, raf ve perde montajı için. Uç seti ve taşıma çantası dahil.', 'Bosch PSB 1800', 'cok-iyi',
   120, 600, 1500, 500, 4500, 'Ankara', 'Çankaya', 'Bahçelievler', '', false, '{}', now() - interval '30 days' - interval '2 hours'),
  (sahip, true, 'Lacivert damatlık takım (ceket + pantolon + yelek)', 'giyim',
   'Slim fit. Papyon ve kol düğmesi dahil. Kuru temizleme kiracıya ait değildir.', '', 'cok-iyi',
   650, 3000, null, 1500, 12000, 'İstanbul', 'Beşiktaş', 'Levent', '', false, '{"tur":"Damatlık","beden":"50","cinsiyet":"Erkek"}', now() - interval '30 days' - interval '3 hours'),
  (sahip, true, '4 kişilik kamp çadırı + 2 uyku tulumu', 'kamp',
   'Su geçirmez, 2 dakikada kurulur. Kamp lambası ve mat da verilebilir.', 'Quechua', 'iyi',
   200, 1000, 2800, 750, 8000, 'Muğla', 'Fethiye', 'Ölüdeniz', '', false, '{}', now() - interval '30 days' - interval '4 hours'),
  (sahip, true, 'Oyun konsolu + 2 kol + 3 oyun', 'oyun',
   'Hafta sonu misafirleriniz ya da doğum günü için. Oyunlar: futbol, yarış, parti oyunu.', 'PlayStation 5', 'cok-iyi',
   300, 1500, 4500, 3000, 25000, 'Bursa', 'Nilüfer', 'Görükle', '', false, '{}', now() - interval '30 days' - interval '5 hours'),
  (sahip, true, 'Kına gecesi bindallı (el işlemeli)', 'giyim',
   'Bordo kadife, el işlemesi. Duvak ve kemer dahil.', '', 'cok-iyi',
   350, 1500, null, 800, 9000, 'Kocaeli', 'İzmit', 'Yenişehir', '', false, '{"tur":"Kına kıyafeti / bindallı","beden":"38","cinsiyet":"Kadın"}', now() - interval '30 days' - interval '6 hours'),
  (sahip, true, 'Elektrikli scooter (kask dahil)', 'ulasim',
   '45 km menzil. Şarj aleti ve kask dahil. Kullanım öncesi kısa bilgilendirme yapılır.', 'Xiaomi 4 Pro', 'iyi',
   250, 1300, 3800, 2000, 18000, 'Antalya', 'Muratpaşa', 'Lara', '', false, '{}', now() - interval '30 days' - interval '7 hours'),
  (sahip, true, 'Travel sistem bebek arabası', 'bebek',
   'Ana kucağı ve oto koltuğu dahil. Tatil ve misafirlik için.', 'Chicco', 'cok-iyi',
   100, 500, 1400, 800, 9500, 'Ankara', 'Yenimahalle', 'Batıkent', '', false, '{}', now() - interval '30 days' - interval '8 hours'),
  (sahip, true, 'Projeksiyon cihazı + 120" perde', 'elektronik',
   'Full HD, 3000 lümen. Doğum günü, maç ve sunumlar için. HDMI kablosu dahil.', 'Epson', 'cok-iyi',
   220, 1100, 3200, 1500, 14000, 'Eskişehir', 'Tepebaşı', 'Hoşnudiye', '', false, '{}', now() - interval '30 days' - interval '9 hours'),
  (sahip, true, 'Akustik gitar (kılıf ve akort aleti)', 'muzik',
   'Başlangıç ve orta seviye için. Yedek tel takımı dahil.', 'Yamaha F310', 'iyi',
   80, 400, 1200, 500, 6000, 'İzmir', 'Karşıyaka', 'Bostanlı', '', false, '{}', now() - interval '30 days' - interval '10 hours'),
  (sahip, true, 'Çocuk astronot kostümü', 'giyim',
   'Kask ve eldiven dahil. 23 Nisan ve doğum günü partileri için.', '', 'iyi',
   90, 400, null, 200, 1200, 'Kocaeli', 'Gebze', 'Güzeller', '', false, '{"tur":"Kostüm","beden":"Çocuk 3-6 yaş","cinsiyet":"Çocuk"}', now() - interval '30 days' - interval '11 hours');
end $$;

select count(*) as ornek_ilan_sayisi from public.ilanlar where ornek;
