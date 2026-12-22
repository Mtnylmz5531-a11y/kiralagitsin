-- Kirala Gitsin – yeni üyeliği durdurur. HİÇBİR ŞEY SİLMEZ. Açmak için: kayit-ac.sql
create or replace function public.kayit_kapali() returns trigger
language plpgsql security definer set search_path = public as $$
begin raise exception 'Yeni üyelik alımına ara verildi.'; end $$;
revoke execute on function public.kayit_kapali() from public, anon, authenticated;
drop trigger if exists kayit_kapali on auth.users;
create trigger kayit_kapali before insert on auth.users for each row execute function public.kayit_kapali();

-- Özet: silmeden önce neyin etkileneceğini gösterir (kişisel bilgi içermez)
select
  (select count(*) from auth.users) as toplam_hesap,
  (select count(*) from public.yoneticiler) as yonetici,
  (select count(*) from public.ilanlar where not ornek) as gercek_ilan,
  (select count(*) from public.talepler where durum in ('onaylandi', 'teslim_edildi')) as suren_kiralama,
  (select count(*) from public.talepler where durum = 'tamamlandi') as biten_kiralama,
  (select count(*) from public.talepler where durum = 'beklemede') as bekleyen_talep;
