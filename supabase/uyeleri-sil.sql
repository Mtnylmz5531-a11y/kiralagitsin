-- Kirala Gitsin – yöneticiler dışındaki tüm üyeleri ve verilerini KALICI olarak siler. GERİ ALINAMAZ.
-- 22 Aralık 2026 saat 20:00'den önce çalışmaz (duyuruda üyelere o saate kadar süre verildi).
-- Süren veya tamamlanmış kiralama varsa hiçbir şey silmeden durur.
begin;
do $$
declare n int;
begin
  if now() < timestamptz '2026-12-22 20:00:00+03' then
    raise exception 'Henüz erken: duyuruda üyelere bugün saat 20:00''ye kadar süre verildi. Hiçbir şey silinmedi.';
  end if;
  if not exists (select 1 from public.yoneticiler) then
    raise exception 'Yönetici hesabı bulunamadı. Hiçbir şey silinmedi.';
  end if;
  select count(*) into n from public.talepler where durum in ('onaylandi', 'teslim_edildi');
  if n > 0 then raise exception 'Süren % kiralama var. Hiçbir şey silinmedi.', n; end if;
  select count(*) into n from public.talepler where durum = 'tamamlandi';
  if n > 0 then raise exception 'Tamamlanmış % kiralama var; sözleşmelerin saklanıp saklanmayacağını önce avukata sor. Hiçbir şey silinmedi.', n; end if;
end $$;

create temp table silinecek on commit drop as
  select u.id from auth.users u
   where not exists (select 1 from public.yoneticiler y where y.kullanici = u.id)
     and not exists (select 1 from public.ilanlar i where i.sahip = u.id and i.ornek);
delete from public.talepler where kiraci in (select id from silinecek) or sahip in (select id from silinecek);
delete from public.destek where kullanici in (select id from silinecek);
delete from auth.users where id in (select id from silinecek);
commit;

-- Sonuç: kalan hesaplar ve elle silinecek fotoğraf klasörleri
select (select count(*) from auth.users) as kalan_hesap,
       (select count(*) from public.yoneticiler) as yonetici,
       (select string_agg(distinct (storage.foldername(o.name))[1], ', ') from storage.objects o
         where o.bucket_id = 'ilan-fotolari' and not exists (select 1 from auth.users u where u.id::text = (storage.foldername(o.name))[1])) as silinecek_foto_klasorleri;
