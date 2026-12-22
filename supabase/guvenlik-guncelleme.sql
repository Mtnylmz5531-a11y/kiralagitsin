-- ESKİ DOSYA – YENİDEN ÇALIŞTIRMAYIN: T.C. kimlik numarası alanını veya kuralını geri getirir. Güncel şema: schema.sql
-- Kirala Gitsin – güvenlik güncellemesi
-- Supabase → SQL Editor'e tamamını yapıştır ve Run'a bas. Birden çok kez çalıştırmak zararsızdır; ilanlar ve hesaplar silinmez.
begin;
alter table public.talepler add column if not exists sart jsonb;
insert into public.gizli_ayarlar (anahtar, deger) values ('proje_adresi', 'https://djobtgboravpiyglgzqj.supabase.co')
on conflict (anahtar) do update set deger = excluded.deger;

create or replace function public.sozlesme_doldur(v jsonb) returns text
language plpgsql immutable as $$
declare s text := public.sozlesme_sablonu(); k text; x text;
begin
  for k, x in select * from jsonb_each_text(v) loop
    -- Kullanıcı metni tek satır yazılır: sözleşmeye sahte madde ya da şablon alanı eklenemesin
    s := replace(s, '{{' || k || '}}', btrim(regexp_replace(translate(coalesce(x, ''), '{}', '()'), '[[:space:][:cntrl:]]+', ' ', 'g')));
  end loop;
  return s;
end $$;

create or replace function public.sozlesme_gizle(s text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(s, '^(T\.C\. kimlik no|Adres|Telefon): .*$', '\1: (iptal nedeniyle gizlendi)', 'gn'),
    '(aynı adreste iade edilir): .*$', '\1: (iptal nedeniyle gizlendi)', 'gn');
$$;

create or replace function public.talep_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ilanlar; k profiles; s profiles; a text; zaman text := to_char(now() at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
begin
  if tg_op = 'INSERT' then
    select * into i from ilanlar where id = new.ilan;
    if i.id is null or not i.aktif then raise exception 'Bu ilan artık yayında değil'; end if;
    if i.ornek then raise exception 'Bu bir örnek ilandır, kiralanamaz.'; end if;
    if public.askida_mi() then raise exception 'Hesabın kurallara aykırılık nedeniyle askıya alındı. Destek için bize yaz.'; end if;
    new.kiraci := auth.uid();
    new.sahip := i.sahip;
    if new.kiraci = new.sahip then raise exception 'Kendi ilanını kiralayamazsın'; end if;
    if public.engelli_mi(i.sahip, new.kiraci) then raise exception 'Bu ilana talep gönderemezsin'; end if;
    if new.baslangic < current_date then raise exception 'Başlangıç tarihi geçmiş olamaz'; end if;
    if new.bitis - new.baslangic + 1 > 365 then raise exception 'En fazla 365 günlük talep gönderebilirsin'; end if;
    if i.urun_degeri is null then raise exception 'İlan sahibi ürün değerini girmediği için sözleşme hazırlanamıyor'; end if;
    select * into k from profiles where id = new.kiraci;
    if not public.tc_gecerli(k.tc_kimlik) or char_length(trim(k.adres)) < 10 then
      raise exception 'Sözleşme için profilinde T.C. kimlik numaran ve adresin eksik';
    end if;
    new.tutar := public.kira_tutari(i.gunluk, i.haftalik, i.aylik, new.bitis - new.baslangic + 1);
    if new.tutar is null then raise exception 'Bu süre için fiyat yok'; end if;
    if exists (select 1 from talepler t where t.ilan = new.ilan and t.durum in ('onaylandi','teslim_edildi')
               and daterange(t.baslangic, t.bitis, '[]') && daterange(new.baslangic, new.bitis, '[]')) then
      raise exception 'Seçtiğin tarihlerde ürün dolu';
    end if;
    if exists (select 1 from talepler t where t.ilan = new.ilan and t.kiraci = new.kiraci and t.durum = 'beklemede'
               and daterange(t.baslangic, t.bitis, '[]') && daterange(new.baslangic, new.bitis, '[]')) then
      raise exception 'Bu tarihler için zaten bekleyen bir talebin var';
    end if;
    new.durum := 'beklemede';
    new.kiraci_onay := now();
    new.sozlesme_surum := public.sozlesme_surumu();
    new.created_at := now();
    new.sart := jsonb_build_object('urun', public.urun_adi(i), 'marka', i.marka, 'durum', i.durum, 'depozito', i.depozito,
      'urun_degeri', i.urun_degeri, 'gecikme', round(i.gunluk_esdeger * 1.5));
    new.sahip_onay := null; new.teslim_at := null; new.iade_at := null; new.sozlesme := null;
    return new;
  end if;

  -- UPDATE: bilgiler değişmez (yalnızca hesap/ilan silinince boşalabilir)
  if (new.ilan is distinct from old.ilan and new.ilan is not null)
     or (new.kiraci is distinct from old.kiraci and new.kiraci is not null)
     or (new.sahip is distinct from old.sahip and new.sahip is not null)
     or new.baslangic <> old.baslangic or new.bitis <> old.bitis or new.tutar <> old.tutar
     or new.notu <> old.notu or new.created_at <> old.created_at then
    raise exception 'Talep bilgileri değiştirilemez';
  end if;
  new.kiraci_onay := old.kiraci_onay; new.sahip_onay := old.sahip_onay; new.teslim_at := old.teslim_at;
  new.iade_at := old.iade_at; new.sozlesme := old.sozlesme; new.sozlesme_surum := old.sozlesme_surum; new.sart := old.sart;
  if new.durum = old.durum then return new; end if;

  if auth.uid() = old.sahip and old.durum = 'beklemede' and new.durum = 'reddedildi' then null;
  elsif auth.uid() = old.sahip and old.durum = 'beklemede' and new.durum = 'onaylandi' then
    if old.baslangic < current_date then raise exception 'Başlangıç tarihi geçmiş bir talep onaylanamaz'; end if;
    -- Aynı ilanda iki onay aynı anda yapılamasın
    perform pg_advisory_xact_lock(hashtextextended(old.ilan::text, 0));
    if exists (select 1 from talepler t where t.ilan = old.ilan and t.id <> old.id and t.durum in ('onaylandi','teslim_edildi')
               and daterange(t.baslangic, t.bitis, '[]') && daterange(old.baslangic, old.bitis, '[]')) then
      raise exception 'Bu tarihler başka bir kiralamayla çakışıyor';
    end if;
    select * into i from ilanlar where id = old.ilan;
    select * into s from profiles where id = old.sahip;
    select * into k from profiles where id = old.kiraci;
    if i.id is null or k.id is null then raise exception 'İlan veya kiracı artık mevcut değil'; end if;
    if not public.tc_gecerli(s.tc_kimlik) or char_length(trim(s.adres)) < 10 then
      raise exception 'Sözleşme için profilinde T.C. kimlik numaran ve adresin eksik';
    end if;
    if i.urun_degeri is null then raise exception 'Onaylamadan önce ilanına ürün değerini ekle'; end if;
    select acik_adres into a from ilan_adres where ilan = i.id;
    if old.sart is not null then
      i.baslik := old.sart->>'urun'; i.kategori := ''; i.marka := old.sart->>'marka'; i.durum := old.sart->>'durum';
      i.depozito := (old.sart->>'depozito')::numeric; i.urun_degeri := (old.sart->>'urun_degeri')::numeric;
    end if;
    new.sahip_onay := now();
    new.sozlesme := public.sozlesme_doldur(jsonb_build_object(
      'TALEP_NO', upper(left(old.id::text, 8)), 'SURUM', old.sozlesme_surum,
      'SAHIP_AD', s.ad, 'SAHIP_TC', s.tc_kimlik, 'SAHIP_ADRES', s.adres, 'SAHIP_TEL', s.telefon,
      'KIRACI_AD', k.ad, 'KIRACI_TC', k.tc_kimlik, 'KIRACI_ADRES', k.adres, 'KIRACI_TEL', k.telefon,
      'URUN', public.urun_adi(i), 'MARKA', coalesce(nullif(i.marka, ''), 'Belirtilmemiş'),
      'URUN_DURUM', case i.durum when 'yeni' then 'Yeni gibi' when 'cok-iyi' then 'Çok iyi' when 'iyi' then 'İyi' when 'kullanilmis' then 'Kullanılmış' else i.durum end,
      'DEGER', public.tl(i.urun_degeri), 'BASLANGIC', to_char(old.baslangic, 'DD.MM.YYYY'), 'BITIS', to_char(old.bitis, 'DD.MM.YYYY'),
      'GUN', (old.bitis - old.baslangic + 1)::text, 'TUTAR', public.tl(old.tutar), 'DEPOZITO', public.tl(i.depozito),
      'GECIKME', public.tl(coalesce((old.sart->>'gecikme')::numeric, round(i.gunluk_esdeger * 1.5))),
      'TESLIM_YERI', concat_ws(', ', nullif(trim(coalesce(a, '')), ''), nullif(i.mahalle, ''), i.ilce, i.il),
      'KIRACI_ONAY', to_char(old.kiraci_onay at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI'), 'SAHIP_ONAY', zaman));
  elsif auth.uid() = old.sahip and old.durum = 'onaylandi' and new.durum = 'iptal' then null;
  elsif auth.uid() = old.kiraci and old.durum in ('beklemede','onaylandi') and new.durum = 'iptal' then null;
  elsif auth.uid() = old.kiraci and old.durum = 'onaylandi' and new.durum = 'teslim_edildi' then new.teslim_at := now();
  elsif auth.uid() = old.sahip and old.durum = 'teslim_edildi' and new.durum = 'tamamlandi' then new.iade_at := now();
  elsif public.yonetici_mi() and old.durum = 'beklemede' and new.durum in ('reddedildi','iptal') then null;
  else raise exception 'Bu durum değişikliğine izin yok';
  end if;
  -- Teslimden önce iptal edilen kiralamada tarafların kimlik, adres ve telefonu sözleşmeden silinir
  if new.durum = 'iptal' and old.durum = 'onaylandi' then new.sozlesme := public.sozlesme_gizle(old.sozlesme); end if;
  return new;
end $$;

create or replace function public.profil_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.yonetici_mi() then new.askida := old.askida; new.askida_neden := old.askida_neden; end if;
  new.created_at := old.created_at; -- üyelik tarihi değiştirilemez
  return new;
end $$;

create or replace function public.ilan_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.yonetici_mi() then
    if tg_op = 'INSERT' then
      if public.askida_mi() then raise exception 'Hesabın kurallara aykırılık nedeniyle askıya alındı. Destek için bize yaz.'; end if;
      new.kaldirildi := false; new.kaldirma_nedeni := ''; new.ornek := false; new.created_at := now();
    else
      new.kaldirildi := old.kaldirildi; new.kaldirma_nedeni := old.kaldirma_nedeni; new.ornek := old.ornek; new.created_at := old.created_at;
      if new.aktif and not old.aktif and public.askida_mi() then
        raise exception 'Hesabın askıya alındığı için ilanı yayına alamazsın.';
      end if;
      if new.aktif and new.kaldirildi then
        raise exception 'Bu ilan kurallara aykırı bulunduğu için kaldırıldı ve yeniden yayına alınamaz.';
      end if;
    end if;
  end if;
  if new.kaldirildi then new.aktif := false; end if;
  return new;
end $$;

create or replace function public.mesaj_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare sahip uuid; ornek boolean;
begin
  new.gonderen := auth.uid();
  new.created_at := now(); -- tarih istemciden alınmaz (delil ve hız sınırı için)
  new.metin := trim(new.metin);
  select i.sahip, i.ornek into sahip, ornek from ilanlar i where i.id = new.ilan;
  if sahip is null then raise exception 'İlan bulunamadı'; end if;
  if ornek then raise exception 'Bu bir örnek ilandır; ilan sahibine mesaj gönderilemez.'; end if;
  if new.alici = sahip then return new; end if;
  if new.gonderen = sahip and (
       exists (select 1 from mesajlar m where m.ilan = new.ilan and m.gonderen = new.alici and m.alici = new.gonderen)
    or exists (select 1 from talepler t where t.ilan = new.ilan and t.kiraci = new.alici)) then
    return new;
  end if;
  raise exception 'Bu kişiye bu ilan hakkında mesaj gönderemezsin';
end $$;

create or replace function public.sikayet_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ilanlar;
begin
  new.sikayet_eden := auth.uid(); new.created_at := now();
  new.durum := 'acik'; new.karar := ''; new.karar_veren := null; new.karar_at := null;
  new.neden := left(coalesce(new.neden, ''), 60); new.aciklama := left(coalesce(new.aciklama, ''), 1000);
  if new.ilan is null and new.kullanici is null then raise exception 'Şikâyet edilen ilan ya da kullanıcı yok'; end if;
  if new.ilan is not null then
    select * into i from ilanlar where id = new.ilan;
    if i.id is null then raise exception 'İlan bulunamadı'; end if;
    new.ilan_baslik := i.baslik;
    new.kullanici := coalesce(new.kullanici, i.sahip);
  end if;
  if new.kullanici = auth.uid() then raise exception 'Kendini şikâyet edemezsin'; end if;
  if (select count(*) from sikayetler where sikayet_eden = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Bugün çok fazla şikâyet gönderdin. Yarın tekrar dene.';
  end if;
  return new;
end $$;

create or replace function public.sikayet_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
declare y uuid; hedef text;
begin
  hedef := coalesce(nullif(new.ilan_baslik, ''), (select gorunen_ad from profiles where id = new.kullanici), 'bir kullanıcı');
  for y in select kullanici from yoneticiler loop
    perform bildirim_ekle(y, 'Yeni şikâyet: ' || new.neden, '“' || hedef || '” şikâyet edildi. 24 saat içinde incele.', jsonb_build_object('git', 'yonetim'));
  end loop;
  return null;
end $$;

create or replace function public.cihaz_kaydet(p_tur text, p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın.'; end if;
  if p_tur not in ('web','ios','android') then raise exception 'Geçersiz cihaz türü.'; end if;
  -- Web bildirimi yalnızca bilinen tarayıcı servislerine gider (sunucu başka adreslere istek atmasın)
  if p_tur = 'web' then
    begin
      if coalesce(p_token::jsonb->>'endpoint', '') !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' then
        raise exception 'gecersiz';
      end if;
    exception when others then raise exception 'Geçersiz bildirim aboneliği.';
    end;
  elsif p_token !~ '^[A-Za-z0-9:_-]+$' then raise exception 'Geçersiz cihaz anahtarı.';
  end if;
  insert into cihazlar (kullanici, tur, token) values (auth.uid(), p_tur, p_token)
  on conflict (token) do update set kullanici = excluded.kullanici, tur = excluded.tur, created_at = now();
  -- bir kullanıcının en fazla 10 cihazı olsun
  delete from cihazlar where kullanici = auth.uid() and id not in
    (select id from cihazlar where kullanici = auth.uid() order by created_at desc limit 10);
end $$;

create or replace function public.ilan_foto_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text; kok text := coalesce((select rtrim(deger, '/') from gizli_ayarlar where anahtar = 'proje_adresi'), '');
begin
  foreach u in array coalesce(new.fotolar, '{}') loop
    -- Örnek ilanların fotoğrafları uygulamanın içinde gelir (ornek/...jpg); bunları yalnızca SQL Editor ya da yönetici kullanabilir.
    continue when u ~ '^ornek/[a-z0-9-]{1,40}\.jpg$' and (auth.uid() is null or public.yonetici_mi());
    if u !~ ('^https://[a-z0-9.-]+/storage/v1/object/public/ilan-fotolari/' || new.sahip::text || '/[A-Za-z0-9._-]+$')
       or (kok <> '' and position(kok || '/' in u) <> 1) or char_length(u) > 500 then
      raise exception 'Fotoğraflar yalnızca uygulamadan yüklenebilir';
    end if;
  end loop;
  return new;
end $$;

-- Açık adres ve telefon yalnızca kiralama sürerken görünür (bitince kapanır; sözleşme iki tarafta kalır)
drop policy if exists "adres oku" on public.ilan_adres;
create policy "adres oku" on public.ilan_adres for select using (
  exists (select 1 from ilanlar i where i.id = ilan and i.sahip = auth.uid())
  or exists (select 1 from talepler t where t.ilan = ilan_adres.ilan and t.kiraci = auth.uid() and t.durum in ('onaylandi','teslim_edildi')));

-- Daha önce iptal edilmiş kiralamaların sözleşmelerindeki kişisel bilgileri gizle
alter table public.talepler disable trigger user;
update public.talepler set sozlesme = public.sozlesme_gizle(sozlesme) where durum = 'iptal' and sozlesme is not null;
alter table public.talepler enable trigger user;

revoke execute on function public.sozlesme_gizle(text) from public, anon;
revoke execute on function public.cihaz_kaydet(text, text) from public, anon;
grant execute on function public.cihaz_kaydet(text, text) to authenticated;
notify pgrst, 'reload schema';
commit;
