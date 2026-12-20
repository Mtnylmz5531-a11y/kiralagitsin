-- Kirala Gitsin: telefon bildirimleri kurulumu. Supabase SQL Editor'de bir kez çalıştır (tekrar çalıştırmak zararsız).

-- ---------- BİLDİRİMLER (telefon ve web bildirimi)
-- Yeni mesaj, kiralama talebi ve talep durum değişikliklerinde karşı tarafa bildirim gider.
-- Gönderimi "bildirim" adlı Edge Function yapar (supabase/functions/bildirim/index.ts).
-- Tetikleyici, fonksiyonun adresini gizli_ayarlar tablosundaki 'bildirim_url' satırından okur;
-- satır yoksa bildirim kuyruğa yazılır ama gönderilmez (uygulama yine çalışır).
create extension if not exists pg_net;

create table if not exists public.cihazlar (
  id uuid primary key default gen_random_uuid(),
  kullanici uuid not null references public.profiles(id) on delete cascade,
  tur text not null check (tur in ('web','ios','android')),
  token text not null unique check (char_length(token) between 10 and 4000), -- web: abonelik JSON'u, ios/android: cihaz anahtarı
  created_at timestamptz not null default now()
);
create index if not exists cihazlar_kullanici on public.cihazlar (kullanici);
alter table public.cihazlar enable row level security;
drop policy if exists "cihaz oku" on public.cihazlar;
create policy "cihaz oku" on public.cihazlar for select to authenticated using (kullanici = auth.uid());

-- Sunucunun gizli ayarları (VAPID anahtarları, fonksiyon adresi). Uygulamadan okunamaz.
create table if not exists public.gizli_ayarlar (anahtar text primary key, deger text not null);
alter table public.gizli_ayarlar enable row level security;

-- Gönderilecek bildirimler kuyruğu. Uygulamadan okunamaz; yalnızca Edge Function kullanır.
create table if not exists public.bildirimler (
  id uuid primary key default gen_random_uuid(),
  alici uuid not null references public.profiles(id) on delete cascade,
  baslik text not null,
  metin text not null,
  hedef jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  gonderildi timestamptz
);
create index if not exists bildirimler_tarih on public.bildirimler (created_at);
alter table public.bildirimler enable row level security;

-- Cihazı bu kullanıcıya bağla (aynı telefonda başka hesap açılırsa cihaz yeni hesaba geçer)
create or replace function public.cihaz_kaydet(p_tur text, p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın.'; end if;
  if p_tur not in ('web','ios','android') then raise exception 'Geçersiz cihaz türü.'; end if;
  insert into cihazlar (kullanici, tur, token) values (auth.uid(), p_tur, p_token)
  on conflict (token) do update set kullanici = excluded.kullanici, tur = excluded.tur, created_at = now();
  -- bir kullanıcının en fazla 10 cihazı olsun
  delete from cihazlar where kullanici = auth.uid() and id not in
    (select id from cihazlar where kullanici = auth.uid() order by created_at desc limit 10);
end $$;
create or replace function public.cihaz_sil(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from cihazlar where token = p_token and kullanici = auth.uid();
$$;

create or replace function public.bildirim_ekle(p_alici uuid, p_baslik text, p_metin text, p_hedef jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare yeni uuid; adres text;
begin
  if p_alici is null then return; end if;
  if not exists (select 1 from cihazlar where kullanici = p_alici) then return; end if;
  insert into bildirimler (alici, baslik, metin, hedef)
  values (p_alici, left(p_baslik, 120), left(p_metin, 300), coalesce(p_hedef, '{}'::jsonb))
  returning id into yeni;
  select deger into adres from gizli_ayarlar where anahtar = 'bildirim_url';
  if coalesce(adres, '') = '' then return; end if;
  begin
    perform net.http_post(url := adres, body := jsonb_build_object('id', yeni),
      headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 5000);
  exception when others then null;  -- bildirim gönderilemese de asıl işlem bozulmasın
  end;
end $$;

-- Kullanıcının kendine deneme bildirimi (dakikada en fazla bir kez)
create or replace function public.bildirim_dene() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın.'; end if;
  if not exists (select 1 from cihazlar where kullanici = auth.uid()) then raise exception 'Bu hesapta bildirimi açık bir cihaz yok.'; end if;
  if exists (select 1 from bildirimler where alici = auth.uid() and hedef ? 'deneme' and created_at > now() - interval '1 minute') then
    raise exception 'Bir dakika sonra tekrar dene.';
  end if;
  perform bildirim_ekle(auth.uid(), 'Kirala Gitsin', 'Bildirimler çalışıyor 🎉 Yeni mesaj ve kiralama taleplerinde haber vereceğiz.', '{"deneme": true}'::jsonb);
end $$;

create or replace function public.mesaj_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
declare ad text;
begin
  if new.metin like '📅%' then return null; end if;  -- talep mesajı: talep bildirimi zaten gidiyor
  select p.ad into ad from profiles p where p.id = new.gonderen;
  perform bildirim_ekle(new.alici, coalesce(nullif(ad, ''), 'Yeni mesaj'), new.metin,
    jsonb_build_object('git', 'sohbet', 'ilan', new.ilan, 'karsi', new.gonderen));
  return null;
end $$;
drop trigger if exists mesaj_bildirim on public.mesajlar;
create trigger mesaj_bildirim after insert on public.mesajlar
  for each row execute function public.mesaj_bildirim();

create or replace function public.talep_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
declare baslik text; kiraci_ad text; tarih text;
begin
  select i.baslik into baslik from ilanlar i where i.id = new.ilan;
  baslik := '“' || coalesce(baslik, 'İlan') || '”';
  tarih := to_char(new.baslangic, 'DD.MM.YYYY') || ' – ' || to_char(new.bitis, 'DD.MM.YYYY');
  if tg_op = 'INSERT' then
    select p.ad into kiraci_ad from profiles p where p.id = new.kiraci;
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
        if auth.uid() = new.kiraci then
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
drop trigger if exists talep_bildirim on public.talepler;
create trigger talep_bildirim after insert or update on public.talepler
  for each row execute function public.talep_bildirim();

-- İzinler
grant select on public.cihazlar to authenticated;
revoke all on public.gizli_ayarlar, public.bildirimler from anon, authenticated;
revoke insert, update, delete on public.cihazlar from anon, authenticated;
revoke all on public.cihazlar from anon;
grant all on public.cihazlar, public.gizli_ayarlar, public.bildirimler to service_role;
revoke execute on function public.bildirim_ekle(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.cihaz_kaydet(text, text), public.cihaz_sil(text), public.bildirim_dene() from public, anon;
grant execute on function public.cihaz_kaydet(text, text), public.cihaz_sil(text), public.bildirim_dene() to authenticated;

-- Bildirim fonksiyonunun adresi (bu proje için)
insert into public.gizli_ayarlar (anahtar, deger) values ('bildirim_url', 'https://djobtgboravpiyglgzqj.supabase.co/functions/v1/bildirim')
on conflict (anahtar) do update set deger = excluded.deger;
