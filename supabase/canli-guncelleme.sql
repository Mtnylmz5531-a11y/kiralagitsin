-- ESKİ DOSYA – YENİDEN ÇALIŞTIRMAYIN: T.C. kimlik numarası alanını veya kuralını geri getirir. Güncel şema: schema.sql
-- Kirala Gitsin – canlı veritabanı güncellemesi (örnek ilanlar, değerlendirmeler, yönetim, destek, güvenlik)
-- Supabase → SQL Editor'e tamamını yapıştır ve Run'a bas. Birden çok kez çalıştırmak zararsızdır; mevcut veriler korunur.

-- Kirala Gitsin – Supabase veritabanı şeması
-- Supabase panelinde: SQL Editor → New query → bu dosyanın tamamını yapıştır → Run.
-- Tekrar çalıştırılabilir (var olanları atlar).

create extension if not exists pgcrypto;

-- ---------- PROFİLLER
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  ad text not null default '',
  telefon text not null default '',
  sehir text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists tc_kimlik text not null default '';
alter table public.profiles add column if not exists adres text not null default '' check (char_length(adres) <= 300);
-- Yönetici kararıyla askıya alınan hesap: ilan veremez, mesaj ve talep gönderemez
alter table public.profiles add column if not exists askida boolean not null default false;
alter table public.profiles add column if not exists askida_neden text not null default '';

-- Başkalarına görünen ad: soyadın yalnızca baş harfi ("Ayşe K.")
create or replace function public.kisa_ad(p text) returns text
language sql immutable as $$
  select case when btrim(coalesce(p, '')) !~ '\s' then btrim(coalesce(p, ''))
    else regexp_replace(btrim(p), '\s+\S+$', '') || ' ' || upper(translate(left(regexp_replace(btrim(p), '^.*\s', ''), 1), 'iı', 'İI')) || '.' end;
$$;
alter table public.profiles add column if not exists gorunen_ad text generated always as (public.kisa_ad(ad)) stored;

-- ---------- YÖNETİCİLER (şikâyetleri inceleyenler). Yalnızca SQL Editor'den eklenir:
--   insert into public.yoneticiler (kullanici) values ('<kullanıcı id>');
create table if not exists public.yoneticiler (
  kullanici uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.yoneticiler enable row level security;
create or replace function public.yonetici_mi() returns boolean
language sql security definer set search_path = public stable as $$
  select auth.uid() is not null and exists (select 1 from yoneticiler where kullanici = auth.uid());
$$;
create or replace function public.askida_mi() returns boolean
language sql security definer set search_path = public stable as $$
  select coalesce((select askida from profiles where id = auth.uid()), false);
$$;
-- Kullanıcı kendi askı durumunu değiştiremez
create or replace function public.profil_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.yonetici_mi() then new.askida := old.askida; new.askida_neden := old.askida_neden; end if;
  new.created_at := old.created_at; -- üyelik tarihi değiştirilemez
  return new;
end $$;
drop trigger if exists profil_koru on public.profiles;
create trigger profil_koru before update on public.profiles
  for each row execute function public.profil_koru();
-- Askıdaki hesap yeni içerik oluşturamaz
create or replace function public.askida_engelle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.askida_mi() then
    raise exception 'Hesabın kurallara aykırılık nedeniyle askıya alındı. Destek için bize yaz.';
  end if;
  return new;
end $$;

-- Yeni kullanıcı kaydolunca profilini otomatik oluştur
create or replace function public.yeni_kullanici() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, ad, telefon, sehir)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'ad', ''),
          coalesce(new.raw_user_meta_data->>'telefon', ''),
          coalesce(new.raw_user_meta_data->>'sehir', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.yeni_kullanici();

-- ---------- İLANLAR
create table if not exists public.ilanlar (
  id uuid primary key default gen_random_uuid(),
  sahip uuid not null references public.profiles(id) on delete cascade,
  baslik text not null check (char_length(baslik) between 3 and 80),
  kategori text not null,
  aciklama text not null default '' check (char_length(aciklama) <= 3000),
  marka text not null default '',
  durum text not null default 'iyi',
  gunluk numeric(10,2) check (gunluk is null or gunluk >= 0),
  haftalik numeric(10,2) check (haftalik is null or haftalik >= 0),
  aylik numeric(10,2) check (aylik is null or aylik >= 0),
  depozito numeric(10,2) not null default 0 check (depozito >= 0),
  il text not null,
  ilce text not null,
  mahalle text not null default '',
  telefon text not null default '',
  telefon_goster boolean not null default true,
  fotolar text[] not null default '{}' check (cardinality(fotolar) <= 10),
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  check (gunluk is not null or haftalik is not null or aylik is not null)
);
create index if not exists ilanlar_liste on public.ilanlar (aktif, created_at desc);
-- Sonradan eklenen sütunlar (eski kurulumlar da güncellenir)
alter table public.ilanlar add column if not exists urun_degeri numeric(12,2) check (urun_degeri is null or urun_degeri > 0);
alter table public.ilanlar add column if not exists ozellikler jsonb not null default '{}'::jsonb;
alter table public.ilanlar add column if not exists gunluk_esdeger numeric(12,2)
  generated always as (coalesce(gunluk, round(haftalik / 7, 2), round(aylik / 30, 2))) stored;
create index if not exists ilanlar_fiyat on public.ilanlar (aktif, gunluk_esdeger);
create index if not exists ilanlar_beden on public.ilanlar ((ozellikler->>'beden')) where kategori = 'giyim';
-- Yönetici kararıyla yayından kaldırılan ilan (sahibi yeniden yayına alamaz)
alter table public.ilanlar add column if not exists kaldirildi boolean not null default false;
alter table public.ilanlar add column if not exists kaldirma_nedeni text not null default '';

-- Örnek ilanlar: herkes görür ama kiralanamaz. Yalnızca yönetici ya da SQL Editor ekleyebilir.
alter table public.ilanlar add column if not exists ornek boolean not null default false;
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
drop trigger if exists ilan_koru on public.ilanlar;
create trigger ilan_koru before insert or update on public.ilanlar
  for each row execute function public.ilan_koru();

-- Devam eden kiralaması olan ilan silinemez (sözleşme kaydı korunur)
create or replace function public.ilan_sil_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from talepler where ilan = old.id and durum in ('onaylandi','teslim_edildi')) then
    raise exception 'Devam eden kiralaması olan ilan silinemez';
  end if;
  -- Sözleşmesi olmayan talepler ilanla birlikte silinir; tamamlananlar (sözleşme kaydı) kalır
  delete from talepler where ilan = old.id and durum in ('beklemede','reddedildi','iptal');
  return old;
end $$;

-- Açık adres ayrı tabloda: yalnızca ilan sahibi ve onaylanmış kiracı görebilir.
-- Telefon da burada saklanır; ilanlar.telefon yalnızca "ilanda göster" açıksa doldurulur.
create table if not exists public.ilan_adres (
  ilan uuid primary key references public.ilanlar(id) on delete cascade,
  acik_adres text not null default '',
  telefon text not null default ''
);
alter table public.ilan_adres add column if not exists telefon text not null default '';
-- Telefon ilanda hiçbir zaman herkese açık olmaz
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

-- ---------- KİRALAMA TALEPLERİ
create table if not exists public.talepler (
  id uuid primary key default gen_random_uuid(),
  ilan uuid not null references public.ilanlar(id) on delete cascade,
  kiraci uuid not null references public.profiles(id) on delete cascade,
  sahip uuid not null references public.profiles(id) on delete cascade,
  baslangic date not null,
  bitis date not null,
  tutar numeric(10,2) not null default 0,
  notu text not null default '' check (char_length(notu) <= 500),
  durum text not null default 'beklemede'
    check (durum in ('beklemede','onaylandi','reddedildi','iptal','tamamlandi')),
  created_at timestamptz not null default now(),
  check (bitis >= baslangic),
  check (kiraci <> sahip)
);
alter table public.talepler add column if not exists kiraci_onay timestamptz;
alter table public.talepler add column if not exists sahip_onay timestamptz;
alter table public.talepler add column if not exists teslim_at timestamptz;
alter table public.talepler add column if not exists iade_at timestamptz;
-- Karşı tarafın beyanı: ilan sahibi "teslim ettim", kiracı "iade ettim" (durumu değiştirmez, ürünü alan taraf onaylar)
alter table public.talepler add column if not exists teslim_beyan_at timestamptz;
alter table public.talepler add column if not exists iade_beyan_at timestamptz;
alter table public.talepler add column if not exists sozlesme text;
alter table public.talepler add column if not exists sozlesme_surum text;
-- Kiracının talep anında kabul ettiği şartlar: ilan sahibi sonradan değiştirse de sözleşme bunlarla kurulur
alter table public.talepler add column if not exists sart jsonb;
alter table public.talepler drop constraint if exists talepler_durum_check;
alter table public.talepler add constraint talepler_durum_check
  check (durum in ('beklemede','onaylandi','teslim_edildi','reddedildi','iptal','tamamlandi'));
-- Hesap veya ilan silinse de karşı tarafın sözleşme kaydı kalsın
alter table public.talepler alter column ilan drop not null;
alter table public.talepler alter column kiraci drop not null;
alter table public.talepler alter column sahip drop not null;
alter table public.talepler drop constraint if exists talepler_ilan_fkey;
alter table public.talepler add constraint talepler_ilan_fkey foreign key (ilan) references public.ilanlar(id) on delete set null;
alter table public.talepler drop constraint if exists talepler_kiraci_fkey;
alter table public.talepler add constraint talepler_kiraci_fkey foreign key (kiraci) references public.profiles(id) on delete set null;
alter table public.talepler drop constraint if exists talepler_sahip_fkey;
alter table public.talepler add constraint talepler_sahip_fkey foreign key (sahip) references public.profiles(id) on delete set null;
create index if not exists talepler_ilan on public.talepler (ilan, durum);

drop trigger if exists ilan_sil_denetle on public.ilanlar;
create trigger ilan_sil_denetle before delete on public.ilanlar
  for each row execute function public.ilan_sil_denetle();

-- Yardımcılar: T.C. kimlik denetimi, para ve tarih biçimi, kira bedeli
create or replace function public.tc_gecerli(tc text) returns boolean
language plpgsql immutable as $$
declare d int[]; i int;
begin
  if tc !~ '^[1-9][0-9]{10}$' then return false; end if;
  d := array(select substr(tc, g, 1)::int from generate_series(1, 11) g);
  if (((d[1]+d[3]+d[5]+d[7]+d[9]) * 7 - (d[2]+d[4]+d[6]+d[8])) % 10 + 10) % 10 <> d[10] then return false; end if;
  return (d[1]+d[2]+d[3]+d[4]+d[5]+d[6]+d[7]+d[8]+d[9]+d[10]) % 10 = d[11];
end $$;

alter table public.profiles drop constraint if exists profiles_tc_check;
alter table public.profiles add constraint profiles_tc_check check (tc_kimlik = '' or public.tc_gecerli(tc_kimlik));

create or replace function public.tl(x numeric) returns text
language sql immutable as $$
  select regexp_replace(translate(to_char(coalesce(x, 0), 'FM999,999,999,990.00'), ',.', '.,'), ',00$', '') || ' ₺';
$$;

-- Gün, hafta ve ay fiyatlarının en ucuz bileşimi (uygulamadaki hesapla() ile aynı)
create or replace function public.kira_tutari(p_gunluk numeric, p_haftalik numeric, p_aylik numeric, p_gun int) returns numeric
language plpgsql immutable as $$
declare en numeric; m int; w int; k1 int; d int; t numeric;
begin
  for m in 0..ceil(p_gun / 30.0)::int loop
    exit when m > 0 and p_aylik is null;
    k1 := greatest(0, p_gun - m * 30);
    for w in 0..ceil(k1 / 7.0)::int loop
      exit when w > 0 and p_haftalik is null;
      d := greatest(0, k1 - w * 7);
      continue when d > 0 and p_gunluk is null;
      t := m * coalesce(p_aylik, 0) + w * coalesce(p_haftalik, 0) + d * coalesce(p_gunluk, 0);
      if en is null or t < en then en := t; end if;
    end loop;
  end loop;
  return en;
end $$;

-- SABLON BASLA (bu bölümü elle değiştirmeyin: node tools/sablon.js www/sozlesme.js'den üretir)
create or replace function public.sozlesme_surumu() returns text language sql immutable as $sablon$ select '2026-12-2'::text $sablon$;
create or replace function public.sozlesme_sablonu() returns text language sql immutable as $sablon$ select $metin$KİRALAMA SÖZLEŞMESİ (TAŞINIR MAL KİRASI)
Sözleşme no: {{TALEP_NO}}

MADDE 1 – TARAFLAR
Kiraya veren: {{SAHIP_AD}}
T.C. kimlik no: {{SAHIP_TC}}
Adres: {{SAHIP_ADRES}}
Telefon: {{SAHIP_TEL}}

Kiracı: {{KIRACI_AD}}
T.C. kimlik no: {{KIRACI_TC}}
Adres: {{KIRACI_ADRES}}
Telefon: {{KIRACI_TEL}}

Kirala Gitsin uygulaması ("Platform") tarafları buluşturan bir aracı hizmettir; bu sözleşmenin tarafı değildir.

MADDE 2 – KONU
Bu sözleşme, aşağıda belirtilen taşınır malın ("Ürün") kira bedeli karşılığında Kiracının kullanımına bırakılmasına ilişkindir ve 6098 sayılı Türk Borçlar Kanunu'nun (TBK) kira sözleşmesine ilişkin hükümlerine (m. 299 vd.) tabidir.
Ürün: {{URUN}}
Marka / model: {{MARKA}}
İlanda belirtilen durumu: {{URUN_DURUM}}
Tarafların birlikte kabul ettiği ürün değeri: {{DEGER}}

MADDE 3 – SÜRE, TESLİM VE İADE YERİ
Kira süresi {{BASLANGIC}} tarihinde başlar, {{BITIS}} tarihinde sona erer ({{GUN}} gün). Taraflar uygulama mesajıyla başka bir yer kararlaştırmadıkça Ürün şu adreste teslim edilir ve aynı adreste iade edilir: {{TESLIM_YERI}}

MADDE 4 – KİRA BEDELİ VE GÜVENCE BEDELİ (DEPOZİTO)
4.1. Toplam kira bedeli {{TUTAR}}'dir. Ödemenin zamanını ve şeklini taraflar belirler; Platform ödemeye aracılık etmez.
4.2. Kiracı, Ürünü teslim alırken {{DEPOZITO}} güvence bedeli verir. Ürün eksiksiz ve hasarsız iade edildiğinde güvence bedeli en geç 3 gün içinde Kiracıya geri ödenir.
4.3. Kiraya veren, bu sözleşmeden doğan alacaklarını güvence bedelinden mahsup edebilir; mahsup edilen tutarı ve nedenini Kiracıya yazılı olarak bildirir.

MADDE 5 – TESLİM
5.1. Taraflar Ürünü teslim sırasında birlikte kontrol eder ve fotoğraflar.
5.2. Kiracının uygulamadaki "Teslim aldım" onayı, Ürünü çalışır, eksiksiz ve bu sözleşmeye uygun durumda teslim aldığına ilişkin beyanıdır. Teslimde fark edilen eksik veya kusur, bu onaydan önce uygulama mesajıyla bildirilir.
5.3. Kiraya veren, Ürünü kullanıma elverişli ve ayıptan arî olarak teslim etmekle yükümlüdür (TBK m. 301). Kullanım sırasında Kiracıdan kaynaklanmayan bir arıza çıkarsa Kiracı bunu derhal Kiraya verene bildirir.

MADDE 6 – KİRACININ YÜKÜMLÜLÜKLERİ
6.1. Ürünü özenle ve amacına uygun kullanmak (TBK m. 316).
6.2. Kiraya verenin yazılı izni olmadan Ürünü başkasına kiralamamak, ödünç vermemek, devretmemek, satmamak, rehin vermemek veya teminat göstermemek.
6.3. Kiraya verenin yazılı izni olmadan Ürünü yurt dışına çıkarmamak.
6.4. Ürünün kaybolması, çalınması veya hasar görmesi halinde en geç 24 saat içinde Kiraya verene bildirmek; hırsızlık halinde resmi makamlara başvurup tutanağın bir örneğini Kiraya verene vermek.
6.5. Ürün kıyafet, ayakkabı veya aksesuar ise Kiraya verenin yazılı izni olmadan ürünü tadil ettirmemek, kısaltmamak, boyatmamak ve yıkamamak. Temizliği kimin yapacağı ve bedeli teslimden önce uygulama mesajıyla kararlaştırılır; kararlaştırılmamışsa Ürün teslim alındığı temizlikte iade edilir.

MADDE 7 – İADE BORCU VE GECİKME
7.1. Kiracı, kira süresi sona erdiğinde Ürünü, olağan kullanımdan doğan yıpranma dışında teslim aldığı durumda ve tüm parçalarıyla birlikte geri vermekle yükümlüdür (TBK m. 334).
7.2. Ürün süresinde iade edilmezse Kiracı, kira bedeline ek olarak geciken her gün için {{GECIKME}} gecikme bedeli (cezai şart, TBK m. 179) öder. Gecikme bedelinin toplamı ürün değerini aşamaz. Kiraya verenin bu tutarı aşan zararını ispat ederek isteme hakkı saklıdır.
7.3. Gecikme halinde Kiraya veren, Kiracıya uygulama mesajı, SMS veya e-posta ile yazılı olarak iade çağrısında bulunabilir.

MADDE 8 – İADE ETMEME, KAYIP VE HASAR
8.1. Ürün, kira süresinin bitiminden başlayarak 7 gün içinde ve 7.3. maddedeki çağrıya rağmen iade edilmezse Kiraya veren; ürün değeri olan {{DEGER}}, işlemiş kira bedeli ve gecikme bedelinin ödenmesini isteyebilir. Bu tutarlar önce güvence bedelinden mahsup edilir; kalan alacak için icra takibi ve dava yoluna gidilebilir. Ürün değerinin ödenmesi, Ürünün iadesini isteme hakkını ortadan kaldırmaz; Ürün sonradan iade edilirse ödenen değer, hasar ve gecikme bedeli düşülerek geri verilir.
8.2. Ürün kaybolur veya onarılamayacak şekilde hasar görürse Kiracı ürün değerini, onarılabilir hasarda makul onarım bedelini öder. Kiracı, hasarın kendi kusurundan kaynaklanmadığını ispat ederse sorumlu olmaz.
8.3. Kiracıya güvenilerek teslim edilen Ürünün iade edilmemesi, satılması, rehnedilmesi veya inkâr edilmesi 5237 sayılı Türk Ceza Kanunu m. 155 kapsamında güveni kötüye kullanma suçunu oluşturabilir. Kiraya verenin şikâyet ve dava hakları saklıdır.

MADDE 9 – SÖZLEŞMENİN SONA ERMESİ
9.1. Ürün teslim edilmeden önce her iki taraf da talebi uygulama üzerinden iptal edebilir.
9.2. Kiracı bu sözleşmeye aykırı davranırsa Kiraya veren yazılı bildirimle sözleşmeyi feshedebilir ve Ürünün derhal iadesini isteyebilir.

MADDE 10 – DELİLLER VE BİLDİRİMLER
10.1. Taraflar; bu sözleşmenin uygulamada kayıtlı metninin, onay, teslim ve iade zaman kayıtlarının, uygulama içi mesajların ve fotoğrafların uyuşmazlıklarda delil olarak kullanılabileceğini kabul eder (6100 sayılı HMK m. 199).
10.2. Bu sözleşmedeki telefon numarasına veya uygulama hesabına gönderilen yazılı bildirimler, ilgili tarafa ulaşmış sayılır.

MADDE 11 – KİŞİSEL VERİLER
Taraflar, karşı tarafın bu sözleşmedeki kişisel verilerini yalnızca sözleşmenin kurulması, ifası ve olası hukuki süreçler için kullanır; başka amaçla işlemez ve üçüncü kişilerle paylaşmaz (6698 sayılı KVKK).

MADDE 12 – YÜRÜRLÜK
Bu sözleşme 12 maddeden oluşur. Kiracı {{KIRACI_ONAY}} tarihinde kiralama talebini gönderirken, Kiraya veren {{SAHIP_ONAY}} tarihinde talebi onaylarken sözleşmeyi elektronik ortamda okuyup kabul etmiştir. Uyuşmazlıklarda Türk hukuku uygulanır.
Sözleşme sürümü: {{SURUM}}$metin$::text $sablon$;
-- SABLON BITIS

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

create or replace function public.urun_adi(i public.ilanlar) returns text
language sql immutable as $$
  select i.baslik || case when i.kategori = 'giyim' and coalesce(i.ozellikler->>'beden', '') <> ''
    then ' (' || concat_ws(', ', nullif(i.ozellikler->>'tur', ''), 'beden ' || (i.ozellikler->>'beden')) || ')' else '' end;
$$;

-- Talep kuralları: fiyat sunucuda hesaplanır, durum geçişleri ve sözleşme burada denetlenir
create or replace function public.talep_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ilanlar; k profiles; s profiles; a text; zaman text := to_char(now() at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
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
    new.teslim_beyan_at := null; new.iade_beyan_at := null;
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
  -- Beyanlar bir kez, yalnızca ilgili tarafça ve doğru aşamada yapılır; zamanı sunucu yazar
  if new.durum = old.durum and new.teslim_beyan_at is not null and old.teslim_beyan_at is null then
    if auth.uid() is distinct from old.sahip or old.durum <> 'onaylandi' then raise exception 'Bu işleme izin yok'; end if;
    if old.baslangic > bugun + 1 then raise exception 'Teslim en erken başlangıçtan bir gün önce kaydedilebilir'; end if;
    new.teslim_beyan_at := now();
  else new.teslim_beyan_at := old.teslim_beyan_at;
  end if;
  if new.durum = old.durum and new.iade_beyan_at is not null and old.iade_beyan_at is null then
    if auth.uid() is distinct from old.kiraci or old.durum <> 'teslim_edildi' then raise exception 'Bu işleme izin yok'; end if;
    new.iade_beyan_at := now();
  else new.iade_beyan_at := old.iade_beyan_at;
  end if;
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
  elsif auth.uid() = old.kiraci and old.durum in ('beklemede','onaylandi') and new.durum = 'iptal' then
    if old.teslim_beyan_at is not null then raise exception 'İlan sahibi ürünü teslim ettiğini bildirdi. Ürünü almadıysan ona yaz; kiralamayı o iptal edebilir.'; end if;
  elsif auth.uid() = old.kiraci and old.durum = 'onaylandi' and new.durum = 'teslim_edildi' then
    if old.baslangic > bugun + 1 then raise exception 'Teslim en erken başlangıçtan bir gün önce kaydedilebilir'; end if;
    new.teslim_at := now();
  elsif auth.uid() = old.sahip and old.durum = 'teslim_edildi' and new.durum = 'tamamlandi' then new.iade_at := now();
  elsif public.yonetici_mi() and old.durum = 'beklemede' and new.durum in ('reddedildi','iptal') then null;
  else raise exception 'Bu durum değişikliğine izin yok';
  end if;
  -- Teslimden önce iptal edilen kiralamada tarafların kimlik, adres ve telefonu sözleşmeden silinir
  if new.durum = 'iptal' and old.durum = 'onaylandi' then new.sozlesme := public.sozlesme_gizle(old.sozlesme); end if;
  return new;
end $$;
drop trigger if exists talep_denetle on public.talepler;
create trigger talep_denetle before insert or update on public.talepler
  for each row execute function public.talep_denetle();

-- Bir talep onaylanınca aynı tarihlerdeki bekleyen talepler otomatik reddedilir
create or replace function public.talep_sonra() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.durum = 'onaylandi' and old.durum = 'beklemede' then
    update talepler set durum = 'reddedildi'
     where ilan = new.ilan and id <> new.id and durum = 'beklemede'
       and daterange(baslangic, bitis, '[]') && daterange(new.baslangic, new.bitis, '[]');
  end if;
  return null;
end $$;
drop trigger if exists talep_sonra on public.talepler;
create trigger talep_sonra after update on public.talepler
  for each row execute function public.talep_sonra();

-- İlanın dolu günleri (kimin kiraladığını göstermeden)
-- Şu an kirada olan ilanlar (ana ekrandaki "Kiralandı" etiketi; kimin kiraladığı gösterilmez)
create or replace function public.kiradakiler(p_idler uuid[])
returns table (ilan uuid, bitis date)
language sql security definer set search_path = public stable as $$
  select t.ilan, max(t.bitis) from talepler t
   where t.ilan = any(p_idler[1:200]) and (t.durum = 'teslim_edildi'
      or (t.durum = 'onaylandi' and (now() at time zone 'Europe/Istanbul')::date between t.baslangic and t.bitis))
   group by t.ilan;
$$;

-- Dolu günler
create or replace function public.dolu_tarihler(p_ilan uuid)
returns table (baslangic date, bitis date)
language sql security definer set search_path = public stable as $$
  select baslangic, bitis from talepler where ilan = p_ilan and durum in ('onaylandi','teslim_edildi') and bitis >= current_date order by baslangic;
$$;

-- ---------- MESAJLAR
create table if not exists public.mesajlar (
  id uuid primary key default gen_random_uuid(),
  ilan uuid not null references public.ilanlar(id) on delete cascade,
  gonderen uuid not null references public.profiles(id) on delete cascade,
  alici uuid not null references public.profiles(id) on delete cascade,
  metin text not null check (char_length(metin) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (gonderen <> alici)
);
create index if not exists mesajlar_kisi on public.mesajlar (gonderen, alici, created_at);

-- ---------- FAVORİ, ŞİKÂYET, ENGEL
create table if not exists public.favoriler (
  kullanici uuid not null references public.profiles(id) on delete cascade,
  ilan uuid not null references public.ilanlar(id) on delete cascade,
  primary key (kullanici, ilan)
);
create table if not exists public.sikayetler (
  id uuid primary key default gen_random_uuid(),
  sikayet_eden uuid not null references public.profiles(id) on delete cascade,
  ilan uuid references public.ilanlar(id) on delete set null,
  kullanici uuid references public.profiles(id) on delete set null,
  neden text not null,
  aciklama text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.engeller (
  engelleyen uuid not null references public.profiles(id) on delete cascade,
  engellenen uuid not null references public.profiles(id) on delete cascade,
  primary key (engelleyen, engellenen)
);

-- ---------- DEĞERLENDİRMELER (kiralama tamamlanınca iki taraf birbirini puanlar)
create table if not exists public.degerlendirmeler (
  talep uuid not null references public.talepler(id) on delete cascade,
  yazan uuid not null references public.profiles(id) on delete cascade,
  hedef uuid not null references public.profiles(id) on delete cascade,
  ilan uuid references public.ilanlar(id) on delete set null,
  rol text not null check (rol in ('kiraci','sahip')),  -- yazanın rolü
  puan int not null check (puan between 1 and 5),
  yorum text not null default '' check (char_length(yorum) <= 500),
  created_at timestamptz not null default now(),
  primary key (talep, yazan)
);
create index if not exists degerlendirmeler_hedef on public.degerlendirmeler (hedef, created_at desc);
-- Açık değerlendirme: ürüne ayrı puan (yalnızca kiracı verir) ve değerlendirilenin herkese açık yanıtı
alter table public.degerlendirmeler add column if not exists urun_puan int check (urun_puan between 1 and 5);
alter table public.degerlendirmeler add column if not exists yanit text not null default '' check (char_length(yanit) <= 500);
alter table public.degerlendirmeler add column if not exists yanit_at timestamptz;
create index if not exists degerlendirmeler_ilan on public.degerlendirmeler (ilan, created_at desc);
do $$ begin
  alter table public.degerlendirmeler add constraint degerlendirmeler_urun_puan_rol check (rol = 'kiraci' or urun_puan is null);
exception when duplicate_object then null; end $$;

-- ---------- GÜVENLİK KURALLARI (RLS)
alter table public.profiles   enable row level security;
alter table public.ilanlar    enable row level security;
alter table public.ilan_adres enable row level security;
alter table public.talepler   enable row level security;
alter table public.mesajlar   enable row level security;
alter table public.favoriler  enable row level security;
alter table public.sikayetler enable row level security;
alter table public.engeller   enable row level security;
alter table public.degerlendirmeler enable row level security;

-- ---------- ERİŞİM İZİNLERİ
-- Supabase'de "Grant API access to new tables automatically" kapalı olsa da uygulama çalışsın.
-- Kimin hangi satırı görüp değiştirebileceğini aşağıdaki RLS kuralları belirler.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.ilanlar, public.degerlendirmeler to anon;

drop policy if exists "profil oku" on public.profiles;
create policy "profil oku" on public.profiles for select using (true);
-- Telefon numarası herkese açık olmasın: yalnızca ad ve il okunabilir, kendi profilini RPC ile alırsın.
revoke select on public.profiles from anon, authenticated;
grant select (id, gorunen_ad, sehir, created_at) on public.profiles to anon, authenticated;
create or replace function public.benim_profilim() returns setof public.profiles
language sql security definer set search_path = public stable as $$
  select * from profiles where id = auth.uid();
$$;
drop policy if exists "profil guncelle" on public.profiles;
create policy "profil guncelle" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "ilan oku" on public.ilanlar;
create policy "ilan oku" on public.ilanlar for select using (aktif or sahip = auth.uid() or public.yonetici_mi());
drop policy if exists "ilan ekle" on public.ilanlar;
create policy "ilan ekle" on public.ilanlar for insert with check (sahip = auth.uid());
drop policy if exists "ilan guncelle" on public.ilanlar;
create policy "ilan guncelle" on public.ilanlar for update using (sahip = auth.uid()) with check (sahip = auth.uid());
drop policy if exists "ilan sil" on public.ilanlar;
create policy "ilan sil" on public.ilanlar for delete using (sahip = auth.uid());

drop policy if exists "adres oku" on public.ilan_adres;
create policy "adres oku" on public.ilan_adres for select using (
  exists (select 1 from ilanlar i where i.id = ilan and i.sahip = auth.uid())
  or exists (select 1 from talepler t where t.ilan = ilan_adres.ilan and t.kiraci = auth.uid() and t.durum in ('onaylandi','teslim_edildi')));
drop policy if exists "adres yaz" on public.ilan_adres;
create policy "adres yaz" on public.ilan_adres for all
  using (exists (select 1 from ilanlar i where i.id = ilan and i.sahip = auth.uid()))
  with check (exists (select 1 from ilanlar i where i.id = ilan and i.sahip = auth.uid()));

drop policy if exists "talep oku" on public.talepler;
create policy "talep oku" on public.talepler for select using (auth.uid() in (kiraci, sahip));
drop policy if exists "talep ekle" on public.talepler;
create policy "talep ekle" on public.talepler for insert with check (kiraci = auth.uid());
drop policy if exists "talep guncelle" on public.talepler;
create policy "talep guncelle" on public.talepler for update using (auth.uid() in (kiraci, sahip));

drop policy if exists "mesaj oku" on public.mesajlar;
create policy "mesaj oku" on public.mesajlar for select using (auth.uid() in (gonderen, alici));
drop policy if exists "mesaj ekle" on public.mesajlar;
create or replace function public.engelli_mi(p_engelleyen uuid, p_engellenen uuid) returns boolean
language sql security definer set search_path = public stable as $$
  -- Yalnızca taraflardan biri sorabilir; başkalarının engel listesi sorgulanamaz
  select auth.uid() in (p_engelleyen, p_engellenen)
     and exists (select 1 from engeller where engelleyen = p_engelleyen and engellenen = p_engellenen);
$$;
revoke execute on function public.engelli_mi(uuid, uuid) from public, anon;
grant execute on function public.engelli_mi(uuid, uuid) to authenticated;
create policy "mesaj ekle" on public.mesajlar for insert with check (
  gonderen = auth.uid() and not public.engelli_mi(alici, auth.uid()));

drop policy if exists "favori" on public.favoriler;
create policy "favori" on public.favoriler for all using (kullanici = auth.uid()) with check (kullanici = auth.uid());
drop policy if exists "sikayet ekle" on public.sikayetler;
create policy "sikayet ekle" on public.sikayetler for insert with check (sikayet_eden = auth.uid());
drop policy if exists "engel" on public.engeller;
create policy "engel" on public.engeller for all using (engelleyen = auth.uid()) with check (engelleyen = auth.uid());

drop policy if exists "degerlendirme oku" on public.degerlendirmeler;
create policy "degerlendirme oku" on public.degerlendirmeler for select using (true);
drop policy if exists "degerlendirme ekle" on public.degerlendirmeler;
create policy "degerlendirme ekle" on public.degerlendirmeler for insert with check (
  yazan = auth.uid() and exists (
    select 1 from talepler t where t.id = talep and t.durum = 'tamamlandi' and t.ilan is not distinct from degerlendirmeler.ilan
      and ((rol = 'kiraci' and t.kiraci = auth.uid() and t.sahip = hedef)
        or (rol = 'sahip' and t.sahip = auth.uid() and t.kiraci = hedef))));

-- Değerlendirme eklenirken tarih ve yanıt istemciden alınmaz
create or replace function public.degerlendirme_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now(); new.yanit := ''; new.yanit_at := null;
  new.yorum := btrim(coalesce(new.yorum, ''));
  if new.rol = 'sahip' then new.urun_puan := null; end if;
  return new;
end $$;
drop trigger if exists degerlendirme_denetle on public.degerlendirmeler;
create trigger degerlendirme_denetle before insert on public.degerlendirmeler for each row execute function public.degerlendirme_denetle();

create or replace function public.degerlendirme_bildirim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.bildirim_ekle(new.hedef, 'Hakkında yeni değerlendirme', repeat('★', new.puan) ||
    case when new.yorum <> '' then ' – ' || left(new.yorum, 100) else '' end, '{"git":"profil","yorumlar":true}'::jsonb);
  return null;
end $$;
drop trigger if exists degerlendirme_bildirim on public.degerlendirmeler;
create trigger degerlendirme_bildirim after insert on public.degerlendirmeler for each row execute function public.degerlendirme_bildirim();

-- Değerlendirilen kişi yoruma bir kez herkese açık yanıt yazabilir (sonra düzeltebilir)
create or replace function public.degerlendirme_yanitla(p_talep uuid, p_yazan uuid, p_yanit text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := btrim(coalesce(p_yanit, ''));
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın.'; end if;
  if public.askida_mi() then raise exception 'Hesabın kurallara aykırılık nedeniyle askıya alındı. Destek için bize yaz.'; end if;
  if char_length(v) < 2 or char_length(v) > 500 then raise exception 'Yanıt 2–500 karakter olmalı'; end if;
  update degerlendirmeler set yanit = v, yanit_at = now()
   where talep = p_talep and yazan = p_yazan and hedef = auth.uid();
  if not found then raise exception 'Yalnızca hakkındaki değerlendirmeye yanıt verebilirsin'; end if;
end $$;

-- Yönetici kurallara aykırı bir değerlendirmeyi kaldırır
create or replace function public.yonetim_degerlendirme_sil(p_talep uuid, p_yazan uuid, p_neden text) returns void
language plpgsql security definer set search_path = public as $$
declare d degerlendirmeler;
begin
  perform public.yonetici_sart();
  if char_length(btrim(coalesce(p_neden, ''))) < 5 then raise exception 'Kaldırma nedenini yaz'; end if;
  delete from degerlendirmeler where talep = p_talep and yazan = p_yazan returning * into d;
  if d is null then raise exception 'Değerlendirme bulunamadı'; end if;
  perform public.bildirim_ekle(d.yazan, 'Değerlendirmen kaldırıldı', 'Neden: ' || left(btrim(p_neden), 150), '{"git":"profil"}'::jsonb);
end $$;

-- Ürün puanları (kartlarda ve ilan sayfasında gösterilir)
drop view if exists public.ilan_puanlari;
create view public.ilan_puanlari with (security_invoker = true) as
  select ilan, round(avg(coalesce(urun_puan, puan))::numeric, 1) as ort, count(*)::int as sayi
  from public.degerlendirmeler where rol = 'kiraci' and ilan is not null group by ilan;
grant select on public.ilan_puanlari to anon, authenticated;

-- ---------- HESAP SİLME (App Store zorunluluğu)
drop function if exists public.hesabimi_sil();
create or replace function public.hesabimi_sil() returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from talepler where auth.uid() in (kiraci, sahip) and durum in ('onaylandi','teslim_edildi')) then
    raise exception 'Devam eden bir kiralaman var. Hesabını silmeden önce ürün iade edilmeli ya da kiralama iptal edilmeli.';
  end if;
  delete from talepler where auth.uid() in (kiraci, sahip) and durum in ('beklemede','reddedildi','iptal');
  delete from destek where kullanici = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.hesabimi_sil() from public, anon;
grant execute on function public.hesabimi_sil() to authenticated;

-- ---------- FOTOĞRAF DEPOSU
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ilan-fotolari', 'ilan-fotolari', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "foto yukle" on storage.objects;
create policy "foto yukle" on storage.objects for insert to authenticated
  with check (bucket_id = 'ilan-fotolari' and (storage.foldername(name))[1] = auth.uid()::text);
-- Kendi klasörünü listeleyebilmek (fotoğraf silme ve hesap silmede gerekli). Herkese açık okuma, kova herkese açık olduğu için URL ile olur.
drop policy if exists "foto listele" on storage.objects;
create policy "foto listele" on storage.objects for select to authenticated
  using (bucket_id = 'ilan-fotolari' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "foto sil" on storage.objects;
create policy "foto sil" on storage.objects for delete to authenticated
  using (bucket_id = 'ilan-fotolari' and (storage.foldername(name))[1] = auth.uid()::text);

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
  select p.gorunen_ad into ad from profiles p where p.id = new.gonderen;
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
  elsif new.teslim_beyan_at is not null and old.teslim_beyan_at is null then
    perform bildirim_ekle(new.kiraci, 'Ürünü teslim aldın mı?', 'İlan sahibi ' || baslik || ' ürününü teslim ettiğini bildirdi. Aldıysan “Ürünü teslim aldım”a bas.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
  elsif new.iade_beyan_at is not null and old.iade_beyan_at is null then
    perform bildirim_ekle(new.sahip, 'Ürünü geri aldın mı?', 'Kiracı ' || baslik || ' ürününü iade ettiğini bildirdi. Kontrol edip “Ürünü geri aldım”a bas.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
  end if;
  return null;
end $$;
drop trigger if exists talep_bildirim on public.talepler;
create trigger talep_bildirim after insert or update on public.talepler
  for each row execute function public.talep_bildirim();

-- ---------- YÖNETİM (şikâyet inceleme)
alter table public.sikayetler add column if not exists durum text not null default 'acik';
alter table public.sikayetler drop constraint if exists sikayetler_durum_check;
alter table public.sikayetler add constraint sikayetler_durum_check check (durum in ('acik','cozuldu','gecersiz'));
alter table public.sikayetler add column if not exists karar text not null default '';
alter table public.sikayetler add column if not exists karar_veren uuid references public.profiles(id) on delete set null;
alter table public.sikayetler add column if not exists karar_at timestamptz;
alter table public.sikayetler add column if not exists ilan_baslik text not null default '';  -- ilan silinse de görünsün
create index if not exists sikayetler_durum on public.sikayetler (durum, created_at desc);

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
drop trigger if exists sikayet_denetle on public.sikayetler;
create trigger sikayet_denetle before insert on public.sikayetler
  for each row execute function public.sikayet_denetle();

-- Yeni şikâyette yöneticilere bildirim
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
drop trigger if exists sikayet_bildirim on public.sikayetler;
create trigger sikayet_bildirim after insert on public.sikayetler
  for each row execute function public.sikayet_bildirim();

-- Askıdaki hesap mesaj ve değerlendirme gönderemez
drop trigger if exists mesaj_askida on public.mesajlar;
create trigger mesaj_askida before insert on public.mesajlar for each row execute function public.askida_engelle();
drop trigger if exists degerlendirme_askida on public.degerlendirmeler;
create trigger degerlendirme_askida before insert on public.degerlendirmeler for each row execute function public.askida_engelle();

-- Uygulamanın kendi hesabı hakkında bildiği: yönetici mi, askıda mı, kaç açık şikâyet var
create or replace function public.hesap_durumu() returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  return (select jsonb_build_object(
    'yonetici', public.yonetici_mi(),
    'askida', coalesce(p.askida, false), 'askida_neden', coalesce(p.askida_neden, ''),
    'acik_sikayet', case when public.yonetici_mi() then (select count(*) from sikayetler where durum = 'acik') else 0 end,
    'acik_destek', case when public.yonetici_mi() then (select count(*) from destek where durum = 'acik') else 0 end)
  from (select 1) x left join profiles p on p.id = auth.uid());
end $$;

create or replace function public.yonetici_sart() returns void
language plpgsql security definer set search_path = public stable as $$
begin
  if not public.yonetici_mi() then raise exception 'Bu işlem yalnızca yöneticiler içindir.'; end if;
end $$;

drop function if exists public.yonetim_sikayetler(boolean);
create or replace function public.yonetim_sikayetler(p_acik boolean)
returns table (id uuid, created_at timestamptz, neden text, aciklama text, durum text, karar text, karar_at timestamptz,
  karar_veren_ad text, sikayet_eden uuid, sikayet_eden_ad text, ilan uuid, ilan_baslik text, ilan_foto text,
  ilan_aktif boolean, ilan_kaldirildi boolean, kullanici uuid, kullanici_ad text, kullanici_askida boolean,
  hedef_sikayet integer)
language plpgsql security definer set search_path = public stable as $$
begin
  perform public.yonetici_sart();
  return query
  select s.id, s.created_at, s.neden, s.aciklama, s.durum, s.karar, s.karar_at, kv.ad,
    s.sikayet_eden, se.ad, s.ilan, coalesce(i.baslik, nullif(s.ilan_baslik, '')), i.fotolar[1],
    coalesce(i.aktif, false), coalesce(i.kaldirildi, false), s.kullanici, k.ad, coalesce(k.askida, false),
    (select count(*)::int from sikayetler x where (s.ilan is not null and x.ilan = s.ilan) or (s.kullanici is not null and x.kullanici = s.kullanici))
  from sikayetler s
  left join ilanlar i on i.id = s.ilan
  left join profiles k on k.id = s.kullanici
  left join profiles se on se.id = s.sikayet_eden
  left join profiles kv on kv.id = s.karar_veren
  where (s.durum = 'acik') = p_acik
  order by case when p_acik then s.created_at end asc, s.karar_at desc nulls last, s.created_at desc
  limit 200;
end $$;

-- Karar: şikâyeti kapat; istenirse ilanı kaldır ve/veya kullanıcıyı askıya al
create or replace function public.yonetim_karar(p_sikayet uuid, p_gecerli boolean, p_karar text,
  p_ilan_kaldir boolean default false, p_askiya_al boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare s sikayetler; i ilanlar; hedef uuid; not_ text := left(trim(coalesce(p_karar, '')), 500);
begin
  perform public.yonetici_sart();
  select * into s from sikayetler where id = p_sikayet;
  if s.id is null then raise exception 'Şikâyet bulunamadı'; end if;
  if (p_ilan_kaldir or p_askiya_al) and not p_gecerli then raise exception 'Geçersiz sayılan şikâyette işlem yapılamaz'; end if;
  if (p_ilan_kaldir or p_askiya_al) and char_length(not_) < 5 then raise exception 'Kaldırma ve askıya almada kullanıcıya gösterilecek nedeni yaz'; end if;
  if s.ilan is not null then select * into i from ilanlar where id = s.ilan; end if;
  hedef := coalesce(s.kullanici, i.sahip);
  if hedef is not null and exists (select 1 from yoneticiler where kullanici = hedef) and p_askiya_al then
    raise exception 'Yönetici hesabı askıya alınamaz';
  end if;

  if p_ilan_kaldir then
    if i.id is null then raise exception 'Bu şikâyette kaldırılacak ilan yok'; end if;
    update ilanlar set kaldirildi = true, aktif = false, kaldirma_nedeni = not_ where id = i.id;
    update talepler set durum = 'reddedildi' where ilan = i.id and durum = 'beklemede';
    perform bildirim_ekle(i.sahip, 'İlanın yayından kaldırıldı', '“' || i.baslik || '”: ' || not_, jsonb_build_object('git', 'profil'));
  end if;
  if p_askiya_al then
    if hedef is null then raise exception 'Askıya alınacak kullanıcı yok'; end if;
    update profiles set askida = true, askida_neden = not_ where id = hedef;
    update ilanlar set aktif = false where sahip = hedef and aktif;
    update talepler set durum = 'reddedildi' where sahip = hedef and durum = 'beklemede';
    update talepler set durum = 'iptal' where kiraci = hedef and durum = 'beklemede';
    perform bildirim_ekle(hedef, 'Hesabın askıya alındı', not_, jsonb_build_object('git', 'profil'));
  end if;

  -- Bu şikâyeti ve (işlem yapıldıysa) aynı hedefe ait diğer açık şikâyetleri kapat
  update sikayetler set durum = case when p_gecerli then 'cozuldu' else 'gecersiz' end,
    karar = coalesce(nullif(not_, ''), case when p_gecerli then 'İncelendi' else 'Kural ihlali bulunmadı' end),
    karar_veren = auth.uid(), karar_at = now()
  where id = s.id
     or (durum = 'acik' and p_ilan_kaldir and ilan = s.ilan)
     or (durum = 'acik' and p_askiya_al and kullanici = hedef);
end $$;

create or replace function public.yonetim_askidan_al(p_kullanici uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.yonetici_sart();
  update profiles set askida = false, askida_neden = '' where id = p_kullanici;
  perform bildirim_ekle(p_kullanici, 'Hesabın yeniden açıldı', 'Hesabındaki kısıtlama kaldırıldı. İlanlarını Profil → İlanlarım bölümünden yeniden yayına alabilirsin.', jsonb_build_object('git', 'profil'));
end $$;

create or replace function public.yonetim_ilan_geri_al(p_ilan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i ilanlar;
begin
  perform public.yonetici_sart();
  update ilanlar set kaldirildi = false, kaldirma_nedeni = '' where id = p_ilan returning * into i;
  if i.id is not null then
    perform bildirim_ekle(i.sahip, 'İlanın yeniden yayınlanabilir', '“' || i.baslik || '” incelendi. Profil → İlanlarım bölümünden yayına alabilirsin.', jsonb_build_object('git', 'profil'));
  end if;
end $$;

-- ---------- DESTEK (uygulama içi "Bize yaz" ve web destek sayfası)
create table if not exists public.destek (
  id uuid primary key default gen_random_uuid(),
  kullanici uuid references public.profiles(id) on delete set null,
  eposta text not null default '' check (char_length(eposta) <= 200),
  konu text not null check (char_length(konu) between 2 and 120),
  mesaj text not null check (char_length(mesaj) between 5 and 3000),
  durum text not null default 'acik' check (durum in ('acik','yanitlandi')),
  yanit text not null default '' check (char_length(yanit) <= 3000),
  yanitlayan uuid references public.profiles(id) on delete set null,
  yanit_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists destek_durum on public.destek (durum, created_at desc);
alter table public.destek enable row level security;
drop policy if exists "destek oku" on public.destek;
create policy "destek oku" on public.destek for select to authenticated using (kullanici = auth.uid());

create or replace function public.destek_gonder(p_konu text, p_mesaj text, p_eposta text default '') returns void
language plpgsql security definer set search_path = public as $$
declare yeni destek; y uuid; ep text := lower(trim(coalesce(p_eposta, '')));
begin
  if char_length(trim(coalesce(p_konu, ''))) < 2 then raise exception 'Konu yaz'; end if;
  if char_length(trim(coalesce(p_mesaj, ''))) < 5 then raise exception 'Mesajını biraz daha ayrıntılı yaz'; end if;
  if ep <> '' and ep !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-posta adresi geçersiz'; end if;
  if auth.uid() is null then
    if ep = '' then raise exception 'Sana dönebilmemiz için e-posta adresini yaz'; end if;
    if (select count(*) from destek where kullanici is null and created_at > now() - interval '1 hour') >= 30 then
      raise exception 'Şu anda çok fazla mesaj var. Lütfen biraz sonra tekrar dene.';
    end if;
  elsif (select count(*) from destek where kullanici = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Bugün en fazla 5 destek mesajı gönderebilirsin.';
  end if;
  insert into destek (kullanici, eposta, konu, mesaj) values (auth.uid(), ep, left(trim(p_konu), 120), left(trim(p_mesaj), 3000))
  returning * into yeni;
  for y in select kullanici from yoneticiler loop
    perform bildirim_ekle(y, 'Destek: ' || yeni.konu, left(yeni.mesaj, 140), jsonb_build_object('git', 'yonetim', 'sekme', 'destek'));
  end loop;
end $$;

drop function if exists public.yonetim_destek(boolean);
create or replace function public.yonetim_destek(p_acik boolean)
returns table (id uuid, created_at timestamptz, konu text, mesaj text, eposta text, durum text, yanit text, yanit_at timestamptz,
  kullanici uuid, kullanici_ad text, yanitlayan_ad text)
language plpgsql security definer set search_path = public stable as $$
begin
  perform public.yonetici_sart();
  return query
  select d.id, d.created_at, d.konu, d.mesaj, d.eposta, d.durum, d.yanit, d.yanit_at, d.kullanici, k.ad, y.ad
  from destek d left join profiles k on k.id = d.kullanici left join profiles y on y.id = d.yanitlayan
  where (d.durum = 'acik') = p_acik
  order by case when p_acik then d.created_at end asc, d.yanit_at desc nulls last
  limit 200;
end $$;

create or replace function public.yonetim_destek_yanit(p_id uuid, p_yanit text) returns void
language plpgsql security definer set search_path = public as $$
declare d destek;
begin
  perform public.yonetici_sart();
  if char_length(trim(coalesce(p_yanit, ''))) < 2 then raise exception 'Yanıtı yaz'; end if;
  update destek set yanit = left(trim(coalesce(p_yanit, '')), 3000), durum = 'yanitlandi', yanitlayan = auth.uid(), yanit_at = now()
  where id = p_id returning * into d;
  if d.id is null then raise exception 'Destek mesajı bulunamadı'; end if;
  if d.kullanici is not null and d.yanit <> '' then
    perform bildirim_ekle(d.kullanici, 'Destek yanıtı: ' || d.konu, left(d.yanit, 200), jsonb_build_object('git', 'destek'));
  end if;
end $$;

-- ---------- HATIRLATMALAR (her sabah 09:00 Türkiye saati)
create or replace function public.hatirlatmalar() returns integer
language plpgsql security definer set search_path = public as $$
declare t record; bugun date := (now() at time zone 'Europe/Istanbul')::date; n integer := 0;
begin
  for t in select x.*, coalesce(i.baslik, 'İlan') as baslik from talepler x left join ilanlar i on i.id = x.ilan
           where (x.durum = 'onaylandi' and (x.baslangic = bugun + 1 or (x.teslim_beyan_at at time zone 'Europe/Istanbul')::date = bugun - 1))
              or (x.durum = 'teslim_edildi' and (x.iade_beyan_at at time zone 'Europe/Istanbul')::date = bugun - 1)
              or (x.durum = 'teslim_edildi' and x.bitis in (bugun + 1, bugun - 1))
              or (x.durum = 'beklemede' and x.baslangic = bugun + 1) loop
    if t.durum = 'onaylandi' and t.teslim_beyan_at is not null then
      perform bildirim_ekle(t.kiraci, 'Teslim onayın bekleniyor', 'İlan sahibi “' || t.baslik || '” ürününü teslim ettiğini bildirdi. Aldıysan “Ürünü teslim aldım”a bas.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
    elsif t.durum = 'teslim_edildi' and t.iade_beyan_at is not null then
      perform bildirim_ekle(t.sahip, 'İade onayın bekleniyor', 'Kiracı “' || t.baslik || '” ürününü iade ettiğini bildirdi. Aldıysan “Ürünü geri aldım”a bas; almadıysan kiracıya yaz.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
    elsif t.durum = 'onaylandi' then
      perform bildirim_ekle(t.kiraci, 'Yarın teslim günü', '“' || t.baslik || '” ürününü yarın (' || to_char(t.baslangic, 'DD.MM.YYYY') || ') teslim alacaksın. Teslimde ürünü birlikte kontrol edin.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      perform bildirim_ekle(t.sahip, 'Yarın teslim günü', '“' || t.baslik || '” ürününü yarın (' || to_char(t.baslangic, 'DD.MM.YYYY') || ') kiracıya teslim etmen gerekiyor.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
    elsif t.durum = 'teslim_edildi' and t.bitis = bugun + 1 then
      perform bildirim_ekle(t.kiraci, 'Yarın iade günü', '“' || t.baslik || '” ürününü yarın (' || to_char(t.bitis, 'DD.MM.YYYY') || ') iade etmen gerekiyor. Yer ve saati ilan sahibiyle kararlaştır.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      perform bildirim_ekle(t.sahip, 'Ürünün yarın iade edilecek', '“' || t.baslik || '” yarın (' || to_char(t.bitis, 'DD.MM.YYYY') || ') sana iade edilecek. Teslim alınca “Ürünü geri aldım”a bas.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
    elsif t.durum = 'teslim_edildi' then
      perform bildirim_ekle(t.kiraci, 'İade tarihi geçti', '“' || t.baslik || '” dün iade edilmeliydi. Gecikme bedeli işliyor; ürünü hemen iade et.', jsonb_build_object('git', 'talepler', 'sekme', 'giden'));
      perform bildirim_ekle(t.sahip, 'Ürün iade edilmedi mi?', '“' || t.baslik || '” iade tarihi geçti. Ürünü aldıysan “Ürünü geri aldım”a bas; almadıysan ne yapacağını Kiralamalar’da adım adım gösteriyoruz.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
    else
      perform bildirim_ekle(t.sahip, 'Talep yanıt bekliyor', '“' || t.baslik || '” için yarın başlayan bir kiralama talebi var. Onayla ya da reddet.', jsonb_build_object('git', 'talepler', 'sekme', 'gelen'));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('kirala-gitsin-hatirlatma', '0 6 * * *', 'select public.hatirlatmalar()');
exception when others then raise notice 'pg_cron kullanılamadı, hatırlatmalar zamanlanmadı: %', sqlerrm;
end $$;

-- ---------- KÖTÜYE KULLANIMA KARŞI SINIRLAR
create index if not exists mesajlar_gonderen on public.mesajlar (gonderen, created_at desc);
create index if not exists ilanlar_sahip on public.ilanlar (sahip, created_at desc);
create index if not exists talepler_kiraci on public.talepler (kiraci, created_at desc);
create or replace function public.hiz_siniri() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.yonetici_mi() then return new; end if;
  if tg_table_name = 'mesajlar' then
    if (select count(*) from mesajlar where gonderen = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
      raise exception 'Çok hızlı mesaj gönderiyorsun. Biraz bekleyip tekrar dene.'; end if;
    if (select count(*) from mesajlar where gonderen = auth.uid() and created_at > now() - interval '1 day') >= 500 then
      raise exception 'Bugünlük mesaj sınırına ulaştın.'; end if;
  elsif tg_table_name = 'ilanlar' then
    if (select count(*) from ilanlar where sahip = auth.uid() and created_at > now() - interval '1 day') >= 20 then
      raise exception 'Bugün en fazla 20 ilan verebilirsin.'; end if;
  elsif tg_table_name = 'talepler' then
    if (select count(*) from talepler where kiraci = auth.uid() and created_at > now() - interval '1 day') >= 30 then
      raise exception 'Bugün en fazla 30 kiralama talebi gönderebilirsin.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists mesaj_hiz on public.mesajlar;
create trigger mesaj_hiz before insert on public.mesajlar for each row execute function public.hiz_siniri();
drop trigger if exists ilan_hiz on public.ilanlar;
create trigger ilan_hiz before insert on public.ilanlar for each row execute function public.hiz_siniri();
drop trigger if exists talep_hiz on public.talepler;
create trigger talep_hiz before insert on public.talepler for each row execute function public.hiz_siniri();

-- Mesaj yalnızca ilan sahibine yazılır; ilan sahibi de yalnızca kendisine yazmış ya da talep göndermiş kişiye yazar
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
drop trigger if exists mesaj_denetle on public.mesajlar;
create trigger mesaj_denetle before insert on public.mesajlar for each row execute function public.mesaj_denetle();

-- Alan uzunlukları ve fotoğraf adresleri (yalnızca kendi depo klasöründen)
alter table public.profiles drop constraint if exists profiles_uzunluk;
alter table public.profiles add constraint profiles_uzunluk check (char_length(ad) <= 80 and char_length(telefon) <= 30 and char_length(sehir) <= 60) not valid;
alter table public.ilanlar drop constraint if exists ilanlar_uzunluk;
alter table public.ilanlar add constraint ilanlar_uzunluk check (char_length(marka) <= 80 and char_length(il) <= 60 and char_length(ilce) <= 60
  and char_length(mahalle) <= 120 and char_length(telefon) <= 30 and char_length(durum) <= 20 and char_length(kategori) <= 40
  and pg_column_size(ozellikler) <= 2000) not valid;
create or replace function public.ilan_foto_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text; kok text := coalesce((select rtrim(deger, '/') from gizli_ayarlar where anahtar = 'proje_adresi'), '');
begin
  foreach u in array coalesce(new.fotolar, '{}') loop
    if u !~ ('^https://[a-z0-9.-]+/storage/v1/object/public/ilan-fotolari/' || new.sahip::text || '/[A-Za-z0-9._-]+$')
       or (kok <> '' and position(kok || '/' in u) <> 1) or char_length(u) > 500 then
      raise exception 'Fotoğraflar yalnızca uygulamadan yüklenebilir';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists ilan_foto_denetle on public.ilanlar;
create trigger ilan_foto_denetle before insert or update of fotolar on public.ilanlar for each row execute function public.ilan_foto_denetle();

-- ---------- FONKSİYON İZİNLERİ
-- Giriş yapmış kullanıcılar uygulamanın fonksiyonlarını çağırabilir (içeride ayrıca yetki denetlenir; iç fonksiyonlar aşağıda kapatılır).
-- Giriş yapmamış ziyaretçiler (anon) yalnızca izin listesindekileri çağırabilir.
grant execute on all functions in schema public to authenticated;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as imza, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')  -- eklenti fonksiyonlarına dokunma
  loop
    execute format('revoke execute on function %s from public, anon', f.imza);
    if f.proname in ('dolu_tarihler', 'kiradakiler', 'destek_gonder', 'yonetici_mi') then
      execute format('grant execute on function %s to anon', f.imza);
    end if;
  end loop;
end $$;
revoke execute on function public.hesabimi_sil() from public, anon;
-- Bildirim tabloları ve iç fonksiyonlar yalnızca sunucu tarafında kullanılır
revoke all on public.gizli_ayarlar, public.bildirimler from anon, authenticated;
revoke insert, update, delete on public.cihazlar from anon, authenticated;
revoke all on public.cihazlar from anon;
revoke execute on function public.bildirim_ekle(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.cihaz_kaydet(text, text) from public, anon;
revoke execute on function public.cihaz_sil(text) from public, anon;
revoke execute on function public.bildirim_dene() from public, anon;
grant all on public.cihazlar, public.gizli_ayarlar, public.bildirimler to service_role;
-- Yönetim: tablo ve fonksiyonlar uygulamadan doğrudan kullanılamaz (fonksiyonlar içeride yetki denetler)
revoke all on public.yoneticiler from anon, authenticated;
grant all on public.yoneticiler to service_role;
revoke execute on function public.yonetim_sikayetler(boolean), public.yonetim_karar(uuid, boolean, text, boolean, boolean),
  public.yonetim_askidan_al(uuid), public.yonetim_ilan_geri_al(uuid), public.hesap_durumu(), public.yonetici_sart() from public, anon;
revoke all on public.destek from anon;
revoke insert, update, delete on public.destek from authenticated;
grant select on public.destek to authenticated;
grant all on public.destek to service_role;
revoke execute on function public.yonetim_destek(boolean), public.yonetim_destek_yanit(uuid, text) from public, anon;
revoke execute on function public.degerlendirme_denetle(), public.degerlendirme_bildirim() from public, anon, authenticated;
revoke execute on function public.degerlendirme_yanitla(uuid, uuid, text), public.yonetim_degerlendirme_sil(uuid, uuid, text) from public, anon;
grant execute on function public.degerlendirme_yanitla(uuid, uuid, text), public.yonetim_degerlendirme_sil(uuid, uuid, text) to authenticated;
grant execute on function public.destek_gonder(text, text, text) to anon, authenticated;
revoke execute on function public.hatirlatmalar() from public, anon, authenticated;

-- ---------- Bu projeye özel: uygulamanın sahibi yönetici olsun
insert into public.yoneticiler (kullanici) values ('5239135b-43a8-486f-bcd9-296083c9800e') on conflict do nothing;
