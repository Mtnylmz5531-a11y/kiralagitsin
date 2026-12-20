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
alter table public.talepler add column if not exists sozlesme text;
alter table public.talepler add column if not exists sozlesme_surum text;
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
    s := replace(s, '{{' || k || '}}', coalesce(x, ''));
  end loop;
  return s;
end $$;

create or replace function public.urun_adi(i public.ilanlar) returns text
language sql immutable as $$
  select i.baslik || case when i.kategori = 'giyim' and coalesce(i.ozellikler->>'beden', '') <> ''
    then ' (' || concat_ws(', ', nullif(i.ozellikler->>'tur', ''), 'beden ' || (i.ozellikler->>'beden')) || ')' else '' end;
$$;

-- Talep kuralları: fiyat sunucuda hesaplanır, durum geçişleri ve sözleşme burada denetlenir
create or replace function public.talep_denetle() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ilanlar; k profiles; s profiles; a text; zaman text := to_char(now() at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
begin
  if tg_op = 'INSERT' then
    select * into i from ilanlar where id = new.ilan;
    if i.id is null or not i.aktif then raise exception 'Bu ilan artık yayında değil'; end if;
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
  new.iade_at := old.iade_at; new.sozlesme := old.sozlesme; new.sozlesme_surum := old.sozlesme_surum;
  if new.durum = old.durum then return new; end if;

  if auth.uid() = old.sahip and old.durum = 'beklemede' and new.durum = 'reddedildi' then null;
  elsif auth.uid() = old.sahip and old.durum = 'beklemede' and new.durum = 'onaylandi' then
    if old.baslangic < current_date then raise exception 'Başlangıç tarihi geçmiş bir talep onaylanamaz'; end if;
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
    new.sahip_onay := now();
    new.sozlesme := public.sozlesme_doldur(jsonb_build_object(
      'TALEP_NO', upper(left(old.id::text, 8)), 'SURUM', old.sozlesme_surum,
      'SAHIP_AD', s.ad, 'SAHIP_TC', s.tc_kimlik, 'SAHIP_ADRES', s.adres, 'SAHIP_TEL', s.telefon,
      'KIRACI_AD', k.ad, 'KIRACI_TC', k.tc_kimlik, 'KIRACI_ADRES', k.adres, 'KIRACI_TEL', k.telefon,
      'URUN', public.urun_adi(i), 'MARKA', coalesce(nullif(i.marka, ''), 'Belirtilmemiş'),
      'URUN_DURUM', case i.durum when 'yeni' then 'Yeni gibi' when 'cok-iyi' then 'Çok iyi' when 'iyi' then 'İyi' when 'kullanilmis' then 'Kullanılmış' else i.durum end,
      'DEGER', public.tl(i.urun_degeri), 'BASLANGIC', to_char(old.baslangic, 'DD.MM.YYYY'), 'BITIS', to_char(old.bitis, 'DD.MM.YYYY'),
      'GUN', (old.bitis - old.baslangic + 1)::text, 'TUTAR', public.tl(old.tutar), 'DEPOZITO', public.tl(i.depozito),
      'GECIKME', public.tl(round(i.gunluk_esdeger * 1.5)),
      'TESLIM_YERI', concat_ws(', ', nullif(trim(coalesce(a, '')), ''), nullif(i.mahalle, ''), i.ilce, i.il),
      'KIRACI_ONAY', to_char(old.kiraci_onay at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI'), 'SAHIP_ONAY', zaman));
  elsif auth.uid() = old.sahip and old.durum = 'onaylandi' and new.durum = 'iptal' then null;
  elsif auth.uid() = old.kiraci and old.durum in ('beklemede','onaylandi') and new.durum = 'iptal' then null;
  elsif auth.uid() = old.kiraci and old.durum = 'onaylandi' and new.durum = 'teslim_edildi' then new.teslim_at := now();
  elsif auth.uid() = old.sahip and old.durum = 'teslim_edildi' and new.durum = 'tamamlandi' then new.iade_at := now();
  else raise exception 'Bu durum değişikliğine izin yok';
  end if;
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
grant select (id, ad, sehir, created_at) on public.profiles to anon, authenticated;
create or replace function public.benim_profilim() returns setof public.profiles
language sql security definer set search_path = public stable as $$
  select * from profiles where id = auth.uid();
$$;
drop policy if exists "profil guncelle" on public.profiles;
create policy "profil guncelle" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "ilan oku" on public.ilanlar;
create policy "ilan oku" on public.ilanlar for select using (aktif or sahip = auth.uid());
drop policy if exists "ilan ekle" on public.ilanlar;
create policy "ilan ekle" on public.ilanlar for insert with check (sahip = auth.uid());
drop policy if exists "ilan guncelle" on public.ilanlar;
create policy "ilan guncelle" on public.ilanlar for update using (sahip = auth.uid()) with check (sahip = auth.uid());
drop policy if exists "ilan sil" on public.ilanlar;
create policy "ilan sil" on public.ilanlar for delete using (sahip = auth.uid());

drop policy if exists "adres oku" on public.ilan_adres;
create policy "adres oku" on public.ilan_adres for select using (
  exists (select 1 from ilanlar i where i.id = ilan and i.sahip = auth.uid())
  or exists (select 1 from talepler t where t.ilan = ilan_adres.ilan and t.kiraci = auth.uid() and t.durum in ('onaylandi','teslim_edildi','tamamlandi')));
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
  select exists (select 1 from engeller where engelleyen = p_engelleyen and engellenen = p_engellenen);
$$;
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

-- ---------- HESAP SİLME (App Store zorunluluğu)
drop function if exists public.hesabimi_sil();
create or replace function public.hesabimi_sil() returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from talepler where auth.uid() in (kiraci, sahip) and durum in ('onaylandi','teslim_edildi')) then
    raise exception 'Devam eden bir kiralaman var. Hesabını silmeden önce ürün iade edilmeli ya da kiralama iptal edilmeli.';
  end if;
  delete from talepler where auth.uid() in (kiraci, sahip) and durum in ('beklemede','reddedildi','iptal');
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

-- ---------- FONKSİYON İZİNLERİ
grant execute on all functions in schema public to anon, authenticated;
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
