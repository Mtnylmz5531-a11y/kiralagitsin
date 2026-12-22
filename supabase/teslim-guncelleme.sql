-- ESKİ DOSYA – YENİDEN ÇALIŞTIRMAYIN: T.C. kimlik numarası alanını veya kuralını geri getirir. Güncel şema: schema.sql
-- Kirala Gitsin – iki taraflı teslim ve iade onayı (bir kez çalıştırın; tekrar çalıştırmak zarar vermez)
alter table public.talepler add column if not exists teslim_beyan_at timestamptz;
alter table public.talepler add column if not exists iade_beyan_at timestamptz;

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
-- Şu an kirada olan ilanlar (ana ekrandaki "Kiralandı" etiketi; kimin kiraladığı gösterilmez)
create or replace function public.kiradakiler(p_idler uuid[])
returns table (ilan uuid, bitis date)
language sql security definer set search_path = public stable as $$
  select t.ilan, max(t.bitis) from talepler t
   where t.ilan = any(p_idler[1:200]) and (t.durum = 'teslim_edildi'
      or (t.durum = 'onaylandi' and (now() at time zone 'Europe/Istanbul')::date between t.baslangic and t.bitis))
   group by t.ilan;
$$;
revoke execute on function public.kiradakiler(uuid[]) from public;
grant execute on function public.kiradakiler(uuid[]) to anon, authenticated;

select 'Hazır: iki taraflı onay ve Kiralandı etiketi' as sonuc;
