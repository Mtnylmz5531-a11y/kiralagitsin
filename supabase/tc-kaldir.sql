-- Kirala Gitsin – T.C. kimlik numarasını tamamen kaldırır.
-- DİKKAT: Kayıtlı numaralar kalıcı olarak silinir, geri alınamaz.
-- Sitenin yeni sürümü yayına alındıktan hemen sonra bir kez çalıştırın. Hata olursa hiçbir şey değişmez.
begin;

create or replace function public.telefon_tam(t text) returns boolean
language sql immutable as $$ select char_length(regexp_replace(coalesce(t, ''), '\D', '', 'g')) >= 10; $$;

-- SABLON BASLA (bu bölümü elle değiştirmeyin: node tools/sablon.js www/sozlesme.js'den üretir)
create or replace function public.sozlesme_surumu() returns text language sql immutable as $sablon$ select '2026-12-3'::text $sablon$;
create or replace function public.sozlesme_sablonu() returns text language sql immutable as $sablon$ select $metin$KİRALAMA SÖZLEŞMESİ (TAŞINIR MAL KİRASI)
Sözleşme no: {{TALEP_NO}}

MADDE 1 – TARAFLAR
Kiraya veren: {{SAHIP_AD}}
Adres: {{SAHIP_ADRES}}
Telefon: {{SAHIP_TEL}}

Kiracı: {{KIRACI_AD}}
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
5.1. Taraflar Ürünü teslim sırasında birlikte kontrol eder ve fotoğraflar. Her taraf, teslimden önce diğerinden kimlik belgesini göstermesini isteyebilir; belgedeki ad bu sözleşmedeki adla aynı olmalıdır.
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
    if not public.telefon_tam(k.telefon) or char_length(trim(k.adres)) < 10 then
      raise exception 'Sözleşme için profilinde telefonun ve adresin eksik';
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
    if not public.telefon_tam(s.telefon) or char_length(trim(s.adres)) < 10 then
      raise exception 'Sözleşme için profilinde telefonun ve adresin eksik';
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
      'SAHIP_AD', s.ad, 'SAHIP_ADRES', s.adres, 'SAHIP_TEL', s.telefon,
      'KIRACI_AD', k.ad, 'KIRACI_ADRES', k.adres, 'KIRACI_TEL', k.telefon,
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
-- T.C. kimlik numarası artık tutulmaz (eski kurulumlardan kaldırılır)
alter table public.profiles drop constraint if exists profiles_tc_check;
alter table public.profiles drop column if exists tc_kimlik;
drop function if exists public.tc_gecerli(text);

-- Eski sözleşmelerdeki numaraları maskele (sözleşmenin geri kalanı aynı kalır, kimseye bildirim gitmez)
alter table public.talepler disable trigger user;
update public.talepler set sozlesme = regexp_replace(sozlesme, '^T\.C\. kimlik no: .*$', 'T.C. kimlik no: (silindi)', 'gn')
 where sozlesme ~ '(^|\n)T\.C\. kimlik no: ';
alter table public.talepler enable trigger user;

commit;

-- Kontrol: ikisi de 0 olmalı
select
  (select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'tc_kimlik') as kalan_sutun,
  (select count(*) from public.talepler where sozlesme ~ 'T\.C\. kimlik no: [0-9]') as numarali_sozlesme;
