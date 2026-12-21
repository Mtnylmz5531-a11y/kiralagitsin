-- Kirala Gitsin – telefon ve soyadı gizleme
-- Supabase → SQL Editor'e tamamını yapıştır ve Run'a bas. Birden çok kez çalıştırmak zararsızdır.
begin;

-- 1) Telefonlar herkese açık ilan tablosundan silinir; onaylanan kiracının gördüğü gizli tabloda kalır
insert into public.ilan_adres (ilan, telefon)
  select id, telefon from public.ilanlar where telefon <> ''
  on conflict (ilan) do update set telefon = excluded.telefon where ilan_adres.telefon = '';
create or replace function public.ilan_telefon_gizle() returns trigger
language plpgsql set search_path = public as $$
begin new.telefon := ''; new.telefon_goster := false; return new; end $$;
drop trigger if exists ilan_telefon_gizle on public.ilanlar;
create trigger ilan_telefon_gizle before insert or update on public.ilanlar
  for each row execute function public.ilan_telefon_gizle();
update public.ilanlar set telefon = '', telefon_goster = false where telefon <> '' or telefon_goster;

-- 2) Başkaları adı "Ayşe K." biçiminde görür; tam ad yalnızca sözleşmede ve kendi profilinde
create or replace function public.kisa_ad(p text) returns text
language sql immutable as $$
  select case when btrim(coalesce(p, '')) !~ '\s' then btrim(coalesce(p, ''))
    else regexp_replace(btrim(p), '\s+\S+$', '') || ' ' || upper(translate(left(regexp_replace(btrim(p), '^.*\s', ''), 1), 'iı', 'İI')) || '.' end;
$$;
alter table public.profiles add column if not exists gorunen_ad text generated always as (public.kisa_ad(ad)) stored;
revoke execute on function public.kisa_ad(text) from public, anon;
grant execute on function public.kisa_ad(text) to authenticated, service_role;
revoke select on public.profiles from anon, authenticated;
grant select (id, gorunen_ad, sehir, created_at) on public.profiles to anon, authenticated;

-- 3) Bildirimlerde de kısa ad kullanılır
create or replace function public.mesaj_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
declare ad text;
begin
  if new.metin like '📅%' then return null; end if;  -- talep mesajı: talep bildirimi zaten gidiyor
  select p.gorunen_ad into ad from profiles p where p.id = new.gonderen;
  perform bildirim_ekle(new.alici, coalesce(nullif(ad, ''), 'Yeni mesaj'), new.metin,
    jsonb_build_object('git', 'sohbet', 'ilan', new.ilan, 'karsi', new.gonderen));
  return null;
end $$;

create or replace function public.talep_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
declare baslik text; kiraci_ad text; tarih text;
begin
  select i.baslik into baslik from ilanlar i where i.id = new.ilan;
  baslik := '“' || coalesce(baslik, 'İlan') || '”';
  tarih := to_char(new.baslangic, 'DD.MM.YYYY') || ' – ' || to_char(new.bitis, 'DD.MM.YYYY');
  if tg_op = 'INSERT' then
    select p.gorunen_ad into kiraci_ad from profiles p where p.id = new.kiraci;
    perform bildirim_ekle(new.sahip, 'Yeni kiralama talebi',
      coalesce(nullif(kiraci_ad, ''), 'Bir kullanıcı') || ', ' || baslik || ' için ' || tarih || ' kiralamak istiyor.',
      jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
  elsif new.durum is distinct from old.durum then
    case new.durum
      when 'onaylandi' then perform bildirim_ekle(new.kiraci, 'Talebin onaylandı 🎉',
        baslik || ' kiralaman onaylandı (' || tarih || '). Sözleşmen hazır.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      when 'reddedildi' then perform bildirim_ekle(new.kiraci, 'Talebin kabul edilmedi',
        baslik || ' için ' || tarih || ' talebin kabul edilmedi. Benzer ilanlara göz at.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      when 'iptal' then
        if auth.uid() = new.kiraci or (public.yonetici_mi() and auth.uid() is distinct from new.sahip) then
          perform bildirim_ekle(new.sahip, 'Kiralama iptal edildi', baslik || ' için ' || tarih || ' kiralaması kiracı tarafından iptal edildi.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
        else
          perform bildirim_ekle(new.kiraci, 'Kiralama iptal edildi', baslik || ' için ' || tarih || ' kiralaması ilan sahibi tarafından iptal edildi.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
        end if;
      when 'teslim_edildi' then perform bildirim_ekle(new.sahip, 'Ürün teslim alındı',
        baslik || ' kiracıya teslim edildi. İade tarihi: ' || to_char(new.bitis, 'DD.MM.YYYY') || '.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
      when 'tamamlandi' then perform bildirim_ekle(new.kiraci, 'Kiralama tamamlandı',
        baslik || ' iadesi onaylandı. Deneyimini değerlendirmeyi unutma.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      else null;
    end case;
  end if;
  return null;
end $$;

notify pgrst, 'reload schema';
commit;
