// Kirala Gitsin veri katmanı.
// config.js içinde SUPABASE_URL ve SUPABASE_ANON_KEY doluysa Supabase kullanılır,
// boşsa her şey bu cihazda saklanan örnek verilerle çalışır (demo modu).
// Demo, sunucudaki kuralların (supabase/schema.sql) aynısını uygular.
window.Api = (() => {
const C = window.KIRAZ_CONFIG || {};
const S = window.SOZLESME;
// Başkalarına soyadın yalnızca baş harfi görünür: "Ayşe Kaya" → "Ayşe K."
const kisaAd = ad => {
  const p = String(ad || '').trim().split(/\s+/).filter(Boolean);
  return p.length < 2 ? p.join('') : p.slice(0, -1).join(' ') + ' ' + [...p.at(-1)][0].toLocaleUpperCase('tr') + '.';
};
const SAYFA = 24;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const isoGun = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const bugun = () => isoGun(new Date());
const gunEkle = (s, n) => { const [y, m, d] = s.split('-').map(Number); return isoGun(new Date(y, m - 1, d + n)); };
const gunSay = (a, b) => { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5) + 1; };
const cakisir = (a, b) => a.baslangic <= b.bitis && b.baslangic <= a.bitis;
const AKTIF_KIRA = ['onaylandi', 'teslim_edildi'];
const UUID = /^[0-9a-f-]{36}$/i;

// Gün, hafta ve ay fiyatlarının en ucuz bileşimi (sunucudaki kira_tutari() ile aynı)
function hesapla(i, bas, bit) {
  const g = gunSay(bas, bit);
  if (!(g > 0)) return null;
  let en = null;
  for (let m = 0; m <= Math.ceil(g / 30); m++) {
    if (m && i.aylik == null) break;
    const k1 = Math.max(0, g - m * 30);
    for (let w = 0; w <= Math.ceil(k1 / 7); w++) {
      if (w && i.haftalik == null) break;
      const d = Math.max(0, k1 - w * 7);
      if (d && i.gunluk == null) continue;
      const t = m * (+i.aylik || 0) + w * (+i.haftalik || 0) + d * (+i.gunluk || 0);
      if (!en || t < en.tutar) en = {tutar: t, m, w, d};
    }
  }
  if (!en) return null;
  const p = [en.m && `${en.m} ay`, en.w && `${en.w} hafta`, en.d && `${en.d} gün`].filter(Boolean).join(' + ');
  return {...en, g, kirilim: p};
}
const urunAdi = i => i.baslik + (i.kategori === 'giyim' && i.ozellikler?.beden ? ` (${[i.ozellikler.tur, 'beden ' + i.ozellikler.beden].filter(Boolean).join(', ')})` : '');
const zamanYaz = d => { const p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const profilTamam = p => S.tcGecerli(p?.tc_kimlik) && (p?.adres || '').trim().length >= 10;

// Fotoğrafı yüklemeden önce küçült (en fazla 1600 px, JPEG)
async function kucult(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bu dosya bir fotoğraf olarak açılamadı')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
    if (!b) throw new Error('Fotoğraf işlenemedi');
    return b;
  } finally { URL.revokeObjectURL(url); }
}
// Bir sayfa sonuç + "daha var mı"
const sayfala = (r, sayfa) => ({liste: r.slice(sayfa * SAYFA, (sayfa + 1) * SAYFA), dahaVar: r.length > (sayfa + 1) * SAYFA});

// ======================================================= DEMO
function demo() {
  const KEY = 'kiraz_demo_v2';
  let D;
  const kaydet = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* kota dolu olabilir */ } };
  function tohum() {
    const u = [
      {id: 'u-ayse', ad: 'Ayşe K.', telefon: '0532 000 00 01', sehir: 'İstanbul', tc_kimlik: '10000000146', adres: 'Moda Cad. No 1, Kadıköy, İstanbul (örnek)', created_at: '2025-03-01T10:00:00Z'},
      {id: 'u-mehmet', ad: 'Mehmet T.', telefon: '0533 000 00 02', sehir: 'Ankara', tc_kimlik: '12345678950', adres: 'Atatürk Blv. No 2, Çankaya, Ankara (örnek)', created_at: '2025-06-12T10:00:00Z'},
      {id: 'u-zeynep', ad: 'Zeynep A.', telefon: '0534 000 00 03', sehir: 'İzmir', tc_kimlik: '23456789138', adres: 'Kıbrıs Şehitleri Cad. No 3, Alsancak, İzmir (örnek)', created_at: '2024-11-20T10:00:00Z'},
    ];
    const t = (i, sahip, baslik, kategori, gunluk, haftalik, aylik, depozito, deger, il, ilce, mahalle, marka, aciklama, gun, ozellikler = {}) => ({
      id: 'i-' + i, sahip, baslik, kategori, gunluk, haftalik, aylik, depozito, urun_degeri: deger, il, ilce, mahalle, marka, aciklama, ozellikler,
      durum: 'cok-iyi', telefon: '', telefon_goster: false, fotolar: [], aktif: true,
      created_at: new Date(Date.now() - gun * 864e5).toISOString()});
    const gecmis = (g) => isoGun(new Date(Date.now() - g * 864e5));
    return {
      users: u, oturum: null, sifre: {},
      ilanlar: [
        t(1, 'u-ayse', 'Aynasız fotoğraf makinesi + 28-70 mm lens', 'kamera', 450, 2400, 7500, 5000, 45000, 'İstanbul', 'Kadıköy', 'Moda', '', 'İki batarya, şarj aleti ve 64 GB kart dahil. Düğün ve seyahat çekimleri için ideal. Kutusuyla teslim edilir.', 1),
        t(2, 'u-zeynep', 'Kırmızı saten abiye elbise', 'giyim', 400, null, null, 1000, 6000, 'İzmir', 'Bornova', 'Kazımdirik', '', 'Bir kez giyildi, kuru temizlemesi yapılmış halde teslim. Boy 165-172 cm için uygun.', 2, {tur: 'Abiye', beden: '38', cinsiyet: 'Kadın'}),
        t(3, 'u-mehmet', 'Darbeli matkap seti', 'alet', 120, 600, 1500, 500, 4500, 'Ankara', 'Çankaya', 'Bahçelievler', '', 'Uç seti ve çantasıyla birlikte. Ev tadilatı için birebir.', 3),
        t(4, 'u-ayse', 'Lacivert damatlık takım (ceket + pantolon + yelek)', 'giyim', 650, 3000, null, 1500, 12000, 'İstanbul', 'Beşiktaş', 'Levent', 'Kiğılı', 'Slim fit. Papyon ve kol düğmesi dahil. Söz, nişan ve düğün için.', 4, {tur: 'Damatlık', beden: '50', cinsiyet: 'Erkek'}),
        t(5, 'u-zeynep', '4 kişilik kamp çadırı ve 2 uyku tulumu', 'kamp', 200, 1000, 2800, 750, 8000, 'İzmir', 'Karşıyaka', 'Bostanlı', 'Quechua', 'Su geçirmez, 2 dakikada kurulan çadır. Tulumlar 0 °C konfor.', 5),
        t(6, 'u-ayse', 'Oyun konsolu + 2 kol + 3 oyun', 'oyun', 300, 1500, 4500, 3000, 25000, 'İstanbul', 'Beşiktaş', 'Levent', '', 'Hafta sonu misafirleriniz için. Oyunlar: futbol, yarış, macera.', 6),
        t(7, 'u-zeynep', 'Kına gecesi bindallı (işlemeli)', 'giyim', 350, 1500, null, 800, 9000, 'İzmir', 'Konak', 'Alsancak', '', 'Bordo kadife, el işlemesi. Duvak ve kemer dahil.', 7, {tur: 'Kına kıyafeti / bindallı', beden: '36', cinsiyet: 'Kadın'}),
        t(8, 'u-mehmet', 'Elektrikli scooter', 'ulasim', 250, 1300, 3800, 2000, 18000, 'Ankara', 'Yenimahalle', 'Batıkent', 'Xiaomi 4 Pro', '45 km menzil, kask dahil.', 8),
        t(9, 'u-ayse', 'Bebek arabası (travel sistem)', 'bebek', 100, 500, 1400, 800, 9500, 'İstanbul', 'Ataşehir', 'Atatürk', 'Chicco', 'Ana kucağı ve oto koltuğu dahil. Seyahatte yanınıza almanıza gerek yok.', 9),
        t(10, 'u-mehmet', 'Projeksiyon cihazı + perde', 'elektronik', 220, 1100, 3200, 1500, 14000, 'Ankara', 'Çankaya', 'Kızılay', 'Epson', 'Full HD, 3000 lümen. Doğum günü ve maç gecesi için.', 10),
        t(11, 'u-mehmet', 'Çocuk astronot kostümü', 'giyim', 90, 400, null, 200, 1200, 'Ankara', 'Etimesgut', 'Elvankent', '', 'Kask ve eldiven dahil. 23 Nisan ve doğum günü partileri için.', 11, {tur: 'Kostüm', beden: 'Çocuk 7-10 yaş', cinsiyet: 'Çocuk'}),
      ],
      ilan_adres: {},
      // Örnek geçmiş kiralamalar ve değerlendirmeler (puanlar boş görünmesin)
      talepler: [
        {id: 't-o1', ilan: 'i-1', kiraci: 'u-zeynep', sahip: 'u-ayse', baslangic: gecmis(40), bitis: gecmis(38), tutar: 1350, notu: '', durum: 'tamamlandi', created_at: new Date(Date.now() - 45 * 864e5).toISOString()},
        {id: 't-o2', ilan: 'i-2', kiraci: 'u-ayse', sahip: 'u-zeynep', baslangic: gecmis(30), bitis: gecmis(29), tutar: 800, notu: '', durum: 'tamamlandi', created_at: new Date(Date.now() - 35 * 864e5).toISOString()},
      ],
      degerlendirmeler: [
        {talep: 't-o1', yazan: 'u-zeynep', hedef: 'u-ayse', ilan: 'i-1', rol: 'kiraci', puan: 5, urun_puan: 5, yorum: 'Makine tertemizdi, her şeyi anlattı. Teşekkürler!', created_at: new Date(Date.now() - 37 * 864e5).toISOString()},
        {talep: 't-o1', yazan: 'u-ayse', hedef: 'u-zeynep', ilan: 'i-1', rol: 'sahip', puan: 5, yorum: 'Zamanında ve eksiksiz iade etti.', created_at: new Date(Date.now() - 37 * 864e5).toISOString()},
        {talep: 't-o2', yazan: 'u-ayse', hedef: 'u-zeynep', ilan: 'i-2', rol: 'kiraci', puan: 5, urun_puan: 4, yorum: 'Elbise fotoğraftaki gibiydi.', yanit: 'Teşekkürler, yine bekleriz!', created_at: new Date(Date.now() - 28 * 864e5).toISOString()},
      ],
      mesajlar: [], favoriler: [], sikayetler: [], engeller: []};
  }
  try { D = JSON.parse(localStorage.getItem(KEY)) || tohum(); } catch { D = tohum(); }
  const ben = () => D.oturum;
  const sart = () => { if (!ben()) throw new Error('Önce giriş yapmalısın'); return ben(); };
  const kisi = id => D.users.find(u => u.id === id);
  const engelli = (a, b) => D.engeller.some(e => e.engelleyen === a && e.engellenen === b);

  function sozlesmeUret(t) {
    const i = D.ilanlar.find(x => x.id === t.ilan), s = kisi(t.sahip), k = kisi(t.kiraci), a = D.ilan_adres[t.ilan];
    return S.doldur({
      TALEP_NO: t.id.replace(/-/g, '').slice(0, 8).toUpperCase(), SURUM: t.sozlesme_surum,
      SAHIP_AD: s.ad, SAHIP_TC: s.tc_kimlik, SAHIP_ADRES: s.adres, SAHIP_TEL: s.telefon,
      KIRACI_AD: k.ad, KIRACI_TC: k.tc_kimlik, KIRACI_ADRES: k.adres, KIRACI_TEL: k.telefon,
      URUN: urunAdi(i), MARKA: i.marka || 'Belirtilmemiş', URUN_DURUM: (DURUMLAR.find(d => d.id === i.durum) || {}).ad || i.durum,
      DEGER: S.tl(i.urun_degeri), BASLANGIC: S.trTarih(t.baslangic), BITIS: S.trTarih(t.bitis), GUN: String(gunSay(t.baslangic, t.bitis)),
      TUTAR: S.tl(t.tutar), DEPOZITO: S.tl(i.depozito), GECIKME: S.tl(S.gecikme(i)),
      TESLIM_YERI: [a?.acik_adres?.trim(), i.mahalle, i.ilce, i.il].filter(Boolean).join(', '),
      KIRACI_ONAY: zamanYaz(new Date(t.kiraci_onay)), SAHIP_ONAY: zamanYaz(new Date(t.sahip_onay)),
    });
  }
  // Sunucudaki talep_denetle() ile aynı kurallar
  function durumDegistir(t, durum, kim) {
    const gec = (k, eski, yeni) => kim === t[k] && [].concat(eski).includes(t.durum) && durum === yeni;
    if (gec('sahip', 'beklemede', 'reddedildi')) {}
    else if (gec('sahip', 'beklemede', 'onaylandi')) {
      if (t.baslangic < bugun()) throw new Error('Başlangıç tarihi geçmiş bir talep onaylanamaz');
      if (D.talepler.some(x => x.id !== t.id && x.ilan === t.ilan && AKTIF_KIRA.includes(x.durum) && cakisir(x, t))) throw new Error('Bu tarihler başka bir kiralamayla çakışıyor');
      if (!profilTamam(kisi(t.sahip))) throw new Error('Sözleşme için profilinde T.C. kimlik numaran ve adresin eksik');
      const i = D.ilanlar.find(x => x.id === t.ilan);
      if (!i) throw new Error('İlan artık mevcut değil');
      if (i.urun_degeri == null) throw new Error('Onaylamadan önce ilanına ürün değerini ekle');
      t.sahip_onay = new Date().toISOString(); t.sozlesme = sozlesmeUret(t);
      D.talepler.forEach(x => { if (x.id !== t.id && x.ilan === t.ilan && x.durum === 'beklemede' && cakisir(x, t)) x.durum = 'reddedildi'; });
    }
    else if (t.teslim_beyan_at && gec('kiraci', 'onaylandi', 'iptal')) throw new Error('İlan sahibi ürünü teslim ettiğini bildirdi. Ürünü almadıysan ona yaz; kiralamayı o iptal edebilir.');
    else if (gec('sahip', 'onaylandi', 'iptal') || gec('kiraci', ['beklemede', 'onaylandi'], 'iptal')) {}
    else if (gec('kiraci', 'onaylandi', 'teslim_edildi') && t.baslangic > gunEkle(bugun(), 1)) throw new Error('Teslim en erken başlangıçtan bir gün önce kaydedilebilir');
    else if (gec('kiraci', 'onaylandi', 'teslim_edildi')) t.teslim_at = new Date().toISOString();
    else if (gec('sahip', 'teslim_edildi', 'tamamlandi')) t.iade_at = new Date().toISOString();
    else throw new Error('Bu durum değişikliğine izin yok');
    t.durum = durum;
  }

  // Demo deneyimi: yeni kullanıcının ilanına örnek bir talep gelsin; örnek kişiler mesajlara cevap versin, talepleri onaylasın
  function ornekTalep(ilan) {
    if (D.talepler.some(t => t.sahip === ilan.sahip) || ilan.urun_degeri == null) return;
    const a = gunEkle(bugun(), 3), b = gunEkle(bugun(), 5), h = hesapla(ilan, a, b);
    D.talepler.push({id: uid(), ilan: ilan.id, kiraci: 'u-zeynep', sahip: ilan.sahip, baslangic: a, bitis: b, tutar: h?.tutar || 0,
      notu: 'Merhaba, hafta sonu için kiralamak isterim.', durum: 'beklemede', created_at: new Date().toISOString(),
      kiraci_onay: new Date().toISOString(), sozlesme_surum: S.SURUM});
    D.mesajlar.push({id: uid(), ilan: ilan.id, gonderen: 'u-zeynep', alici: ilan.sahip, metin: 'Merhaba! İlanınızla ilgili bir kiralama talebi gönderdim.', created_at: new Date().toISOString()});
  }
  const gecikmeli = f => setTimeout(() => { try { f(); kaydet(); } catch (e) { console.warn(e); } }, 1500);

  function ilanFiltre({q, kategori, il, sahip, idler, beden, tur, cinsiyet, sirala} = {}) {
    let r = D.ilanlar.filter(i => idler || sahip ? (i.aktif || i.sahip === ben()) : i.aktif);
    if (sahip) r = r.filter(i => i.sahip === sahip);
    if (idler) r = r.filter(i => idler.includes(i.id));
    if (kategori) r = r.filter(i => i.kategori === kategori);
    if (il) r = r.filter(i => i.il === il);
    if (beden) r = r.filter(i => i.ozellikler?.beden === beden);
    if (tur) r = r.filter(i => i.ozellikler?.tur === tur);
    if (cinsiyet) r = r.filter(i => i.ozellikler?.cinsiyet === cinsiyet);
    if (q) { const s = q.toLocaleLowerCase('tr'); r = r.filter(i => (i.baslik + ' ' + i.marka + ' ' + (i.ozellikler?.tur || '')).toLocaleLowerCase('tr').includes(s)); }
    const f = i => S.gunEsdeger(i);
    if (sirala === 'ucuz') return r.slice().sort((a, b) => f(a) - f(b));
    if (sirala === 'pahali') return r.slice().sort((a, b) => f(b) - f(a));
    return r.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  return {
    demo: true,
    async oturum() { return ben() ? {id: ben()} : null; },
    async kayit({email, sifre, ad, telefon, sehir}) {
      const e = email.trim().toLowerCase();
      if (D.users.some(x => x.email === e)) throw new Error('Bu e-posta ile zaten hesap var');
      const id = uid();
      D.users.push({id, email: e, ad, telefon, sehir, tc_kimlik: '', adres: '', created_at: new Date().toISOString()}); D.sifre[e] = sifre; D.oturum = id; kaydet();
      return {id};
    },
    async giris({email, sifre}) {
      const e = email.trim().toLowerCase(), x = D.users.find(u => u.email === e);
      if (!x || D.sifre[e] !== sifre) throw new Error('E-posta veya şifre hatalı');
      D.oturum = x.id; kaydet(); return {id: x.id};
    },
    async sifreSifirla() { /* demo: işlem yok */ },
    async cikis() { D.oturum = null; kaydet(); },
    // Demo modunda sunucu yok: bildirim gönderilemez
    bildirimVar: false,
    async vapidAnahtar() { throw new Error('Demo modunda bildirim yok.'); },
    async cihazKaydet() {}, async cihazSil() {}, async bildirimDene() {},
    async hesapDurumu() { return {yonetici: false, askida: false, askida_neden: '', acik_sikayet: 0, acik_destek: 0}; },
    async yonetimSikayetler() { return []; }, async yonetimKarar() {}, async yonetimAskidanAl() {}, async yonetimIlanGeriAl() {},
    async yonetimDestek() { return []; }, async yonetimDestekYanit() {},
    async destekGonder(d) {
      if (String(d.konu || '').trim().length < 2) throw new Error('Konu yaz');
      if (String(d.mesaj || '').trim().length < 10) throw new Error('Mesajını biraz daha ayrıntılı yaz');
      (D.destek ||= []).unshift({id: uid(), kullanici: ben(), konu: d.konu.trim(), mesaj: d.mesaj.trim(), eposta: d.eposta || '', durum: 'acik', yanit: '', created_at: new Date().toISOString()}); kaydet();
    },
    async desteklerim() { return (D.destek || []).filter(x => x.kullanici === ben()); },
    async sifreDegistir() { sart(); },
    async verilerim() {
      const me = sart();
      return {hazirlanma: new Date().toISOString(), hesap: {id: me}, profil: kisi(me) || null,
        ilanlar: D.ilanlar.filter(i => i.sahip === me), talepler: D.talepler.filter(t => t.kiraci === me || t.sahip === me),
        mesajlar: D.mesajlar.filter(m => m.gonderen === me || m.alici === me), favoriler: D.favoriler.filter(f => f.kullanici === me)};
    },
    async hesapSil() {
      const me = sart();
      if (D.talepler.some(t => (t.kiraci === me || t.sahip === me) && AKTIF_KIRA.includes(t.durum)))
        throw new Error('Devam eden bir kiralaman var. Hesabını silmeden önce ürün iade edilmeli ya da kiralama iptal edilmeli.');
      const ilanIds = D.ilanlar.filter(i => i.sahip === me).map(i => i.id);
      D.ilanlar = D.ilanlar.filter(i => i.sahip !== me);
      ilanIds.forEach(i => delete D.ilan_adres[i]);
      // Sözleşmesi olmayan talepler silinir; tamamlananlar karşı taraf için kalır
      D.talepler = D.talepler.filter(t => !((t.kiraci === me || t.sahip === me || ilanIds.includes(t.ilan)) && ['beklemede', 'reddedildi', 'iptal'].includes(t.durum)))
        .map(t => ({...t, kiraci: t.kiraci === me ? null : t.kiraci, sahip: t.sahip === me ? null : t.sahip, ilan: ilanIds.includes(t.ilan) ? null : t.ilan}));
      D.mesajlar = D.mesajlar.filter(m => m.gonderen !== me && m.alici !== me && !ilanIds.includes(m.ilan));
      D.favoriler = D.favoriler.filter(f => f.kullanici !== me && !ilanIds.includes(f.ilan));
      D.engeller = D.engeller.filter(f => f.engelleyen !== me && f.engellenen !== me);
      D.degerlendirmeler = D.degerlendirmeler.filter(d => d.yazan !== me && d.hedef !== me);
      const u = kisi(me); if (u?.email) delete D.sifre[u.email];
      D.users = D.users.filter(x => x.id !== me); D.oturum = null; kaydet();
    },
    async profiller(ids) {
      return D.users.filter(u => ids.includes(u.id)).map(({id, ad, telefon, sehir, tc_kimlik, adres, created_at}) =>
        id === ben() ? {id, ad, sehir, created_at, telefon, tc_kimlik, adres} : {id, ad: kisaAd(ad), sehir, created_at});
    },
    async profilGuncelle(p) {
      if (p.tc_kimlik && !S.tcGecerli(p.tc_kimlik)) throw new Error('T.C. kimlik numarası geçersiz');
      Object.assign(kisi(sart()), p); kaydet();
    },
    async ilanlar(f = {}, sayfa = 0) { const r = ilanFiltre(f); return f.idler || f.sahip ? {liste: r.slice(0, 200), dahaVar: false} : sayfala(r, sayfa); },
    async ilan(id) { return D.ilanlar.find(i => i.id === id && (i.aktif || i.sahip === ben())) || null; },
    async adres(id) {
      const me = ben(), i = D.ilanlar.find(x => x.id === id);
      const izin = i && (i.sahip === me || D.talepler.some(t => t.ilan === id && t.kiraci === me && AKTIF_KIRA.includes(t.durum)));
      if (!izin) return null;
      const a = D.ilan_adres[id];
      return typeof a === 'object' && a ? a : {acik_adres: a ?? '', telefon: ''};
    },
    async ilanKaydet(ilan, gizli) {
      const me = sart();
      ilan = {...ilan, telefon: '', telefon_goster: false};
      let i = ilan.id && D.ilanlar.find(x => x.id === ilan.id);
      if (i) { if (i.sahip !== me) throw new Error('Yetkin yok'); const {id, sahip, created_at, ...alan} = ilan; Object.assign(i, alan); }
      else { i = {...ilan, id: uid(), sahip: me, aktif: true, created_at: new Date().toISOString()}; D.ilanlar.push(i); D.ilan_adres[i.id] = gizli; ornekTalep(i); }
      D.ilan_adres[i.id] = {acik_adres: gizli.acik_adres, telefon: gizli.telefon}; kaydet(); return i;
    },
    async ilanSil(id) {
      const me = sart(), i = D.ilanlar.find(x => x.id === id && x.sahip === me);
      if (!i) throw new Error('İlan bulunamadı');
      if (D.talepler.some(t => t.ilan === id && AKTIF_KIRA.includes(t.durum))) throw new Error('Devam eden kiralaması olan ilan silinemez');
      D.ilanlar = D.ilanlar.filter(x => x !== i); delete D.ilan_adres[id];
      D.talepler = D.talepler.filter(t => !(t.ilan === id && ['beklemede', 'reddedildi', 'iptal'].includes(t.durum))).map(t => t.ilan === id ? {...t, ilan: null} : t);
      D.mesajlar = D.mesajlar.filter(m => m.ilan !== id); D.favoriler = D.favoriler.filter(f => f.ilan !== id);
      kaydet();
    },
    async fotoYukle(file) {
      const b = await kucult(file, 900);
      return await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
    },
    async fotoSil() { /* demo: fotoğraflar ilanın içinde saklanır */ },
    async dolu(ilan) { return D.talepler.filter(t => t.ilan === ilan && AKTIF_KIRA.includes(t.durum) && t.bitis >= bugun()).map(({baslangic, bitis}) => ({baslangic, bitis})).sort((a, b) => a.baslangic.localeCompare(b.baslangic)); },
    async talepOlustur(t) {
      const me = sart(), i = D.ilanlar.find(x => x.id === t.ilan);
      if (!i || !i.aktif) throw new Error('Bu ilan artık yayında değil');
      if (i.sahip === me) throw new Error('Kendi ilanını kiralayamazsın');
      if (engelli(i.sahip, me)) throw new Error('Bu ilana talep gönderemezsin');
      if (t.baslangic < bugun()) throw new Error('Başlangıç tarihi geçmiş olamaz');
      if (gunSay(t.baslangic, t.bitis) > 365) throw new Error('En fazla 365 günlük talep gönderebilirsin');
      if (i.urun_degeri == null) throw new Error('İlan sahibi ürün değerini girmediği için sözleşme hazırlanamıyor');
      if (!profilTamam(kisi(me))) throw new Error('Sözleşme için profilinde T.C. kimlik numaran ve adresin eksik');
      const h = hesapla(i, t.baslangic, t.bitis);
      if (!h) throw new Error('Bu süre için fiyat yok');
      if (D.talepler.some(x => x.ilan === i.id && AKTIF_KIRA.includes(x.durum) && cakisir(x, t))) throw new Error('Seçtiğin tarihlerde ürün dolu');
      if (D.talepler.some(x => x.ilan === i.id && x.kiraci === me && x.durum === 'beklemede' && cakisir(x, t))) throw new Error('Bu tarihler için zaten bekleyen bir talebin var');
      const yeni = {ilan: i.id, baslangic: t.baslangic, bitis: t.bitis, notu: t.notu || '', tutar: h.tutar, id: uid(), kiraci: me, sahip: i.sahip, durum: 'beklemede',
        created_at: new Date().toISOString(), kiraci_onay: new Date().toISOString(), sozlesme_surum: S.SURUM};
      D.talepler.push(yeni); kaydet();
      // Demo: örnek ilan sahibi talebi kısa süre sonra onaylar, sözleşme oluşur
      if (i.sahip.startsWith('u-')) gecikmeli(() => { if (yeni.durum === 'beklemede') durumDegistir(yeni, 'onaylandi', yeni.sahip); });
      return yeni;
    },
    async talepler() { const me = sart(); return D.talepler.filter(t => t.kiraci === me || t.sahip === me).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async talepDurum(id, durum) {
      const me = sart(), t = D.talepler.find(x => x.id === id && (x.kiraci === me || x.sahip === me));
      if (!t) throw new Error('Talep bulunamadı');
      durumDegistir(t, durum, me); kaydet();
    },
    async talepBeyan(id, tur) {
      const me = sart(), t = D.talepler.find(x => x.id === id), teslim = tur === 'teslim_beyan';
      if (!t || t[teslim ? 'sahip' : 'kiraci'] !== me || t.durum !== (teslim ? 'onaylandi' : 'teslim_edildi')) throw new Error('Bu işleme izin yok');
      if (teslim && t.baslangic > gunEkle(bugun(), 1)) throw new Error('Teslim en erken başlangıçtan bir gün önce kaydedilebilir');
      t[tur + '_at'] ||= new Date().toISOString(); kaydet();
      // Demo: örnek kişi karşı onayı verir
      if (teslim && t.kiraci?.startsWith('u-')) gecikmeli(() => { if (t.durum === 'onaylandi') durumDegistir(t, 'teslim_edildi', t.kiraci); });
      if (!teslim && t.sahip?.startsWith('u-')) gecikmeli(() => { if (t.durum === 'teslim_edildi') durumDegistir(t, 'tamamlandi', t.sahip); });
    },
    async mesajlar(ilan, karsi) {
      const me = sart();
      return D.mesajlar.filter(m => m.ilan === ilan && ((m.gonderen === me && m.alici === karsi) || (m.gonderen === karsi && m.alici === me)))
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
    async tumMesajlar() { const me = sart(); return D.mesajlar.filter(m => m.gonderen === me || m.alici === me).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async mesajGonder({ilan, alici, metin}) {
      const me = sart();
      if (engelli(alici, me)) throw new Error('Bu kullanıcıya mesaj gönderemezsin');
      D.mesajlar.push({id: uid(), ilan, gonderen: me, alici, metin, created_at: new Date().toISOString()}); kaydet();
      if (alici.startsWith('u-') && !metin.startsWith('📅') && !D.mesajlar.some(m => m.gonderen === alici && m.alici === me && m.ilan === ilan))
        gecikmeli(() => D.mesajlar.push({id: uid(), ilan, gonderen: alici, alici: me, metin: 'Merhaba! Ürün müsait. Hangi tarihler için düşünüyorsunuz? (Bu otomatik bir demo cevabıdır.)', created_at: new Date().toISOString()}));
    },
    async favoriler() { const me = ben(); return me ? D.favoriler.filter(f => f.kullanici === me).map(f => f.ilan) : []; },
    async favoriDegistir(ilan, ekle) {
      const me = sart(); D.favoriler = D.favoriler.filter(f => !(f.kullanici === me && f.ilan === ilan));
      if (ekle) D.favoriler.push({kullanici: me, ilan}); kaydet();
    },
    async sikayet(s) { D.sikayetler.push({...s, id: uid(), sikayet_eden: sart(), created_at: new Date().toISOString()}); kaydet(); },
    async engelle(k) { const me = sart(); if (!engelli(me, k)) D.engeller.push({engelleyen: me, engellenen: k}); kaydet(); },
    async engelKaldir(k) { const me = sart(); D.engeller = D.engeller.filter(e => !(e.engelleyen === me && e.engellenen === k)); kaydet(); },
    async engellenenler() { const me = ben(); return me ? D.engeller.filter(e => e.engelleyen === me).map(e => e.engellenen) : []; },
    async degerlendirmeler(hedef) { return D.degerlendirmeler.filter(d => d.hedef === hedef).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async yazdiklarim() { const me = ben(); return me ? D.degerlendirmeler.filter(d => d.yazan === me).map(d => d.talep) : []; },
    async degerlendir(d) {
      const me = sart(), t = D.talepler.find(x => x.id === d.talep);
      const rol = t?.kiraci === me ? 'kiraci' : t?.sahip === me ? 'sahip' : null;
      if (!t || t.durum !== 'tamamlandi' || !rol) throw new Error('Yalnızca tamamlanan kiralamalar değerlendirilebilir');
      if (D.degerlendirmeler.some(x => x.talep === t.id && x.yazan === me)) throw new Error('Bu kiralamayı zaten değerlendirdin');
      D.degerlendirmeler.push({talep: t.id, yazan: me, hedef: rol === 'kiraci' ? t.sahip : t.kiraci, ilan: t.ilan, rol, puan: d.puan, urun_puan: rol === 'kiraci' ? d.urunPuan || null : null, yorum: (d.yorum || '').trim(), yanit: '', created_at: new Date().toISOString()});
      kaydet();
    },
    async ilanDegerlendirmeleri(ilan) { return D.degerlendirmeler.filter(d => d.ilan === ilan && d.rol === 'kiraci').sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async kiradakiler(idler) { const b = bugun(); return Object.fromEntries(D.talepler.filter(t => idler.includes(t.ilan) && (t.durum === 'teslim_edildi' || (t.durum === 'onaylandi' && t.baslangic <= b && t.bitis >= b))).map(t => [t.ilan, t.bitis])); },
    async ilanPuanlari(idler) {
      const r = {};
      for (const d of D.degerlendirmeler) if (d.rol === 'kiraci' && idler.includes(d.ilan)) { const x = r[d.ilan] ||= {t: 0, sayi: 0}; x.t += d.urun_puan || d.puan; x.sayi++; }
      for (const k in r) r[k] = {ort: Math.round(r[k].t / r[k].sayi * 10) / 10, sayi: r[k].sayi};
      return r;
    },
    async degerlendirmeYanitla(y, yanit) {
      const me = sart(), v = String(yanit || '').trim();
      if (v.length < 2 || v.length > 500) throw new Error('Yanıt 2–500 karakter olmalı');
      const d = D.degerlendirmeler.find(x => x.talep === y.talep && x.yazan === y.yazan && x.hedef === me);
      if (!d) throw new Error('Yalnızca hakkındaki değerlendirmeye yanıt verebilirsin');
      d.yanit = v; d.yanit_at = new Date().toISOString(); kaydet();
    },
    async yonetimDegerlendirmeSil() { throw new Error('Bu işlem yalnızca yöneticiler içindir.'); },
  };
}

// ======================================================= SUPABASE
function supa() {
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}});
  const KOVA = 'ilan-fotolari';
  let me = null;
  const cevir = m => ({
    'Invalid login credentials': 'E-posta veya şifre hatalı',
    'User already registered': 'Bu e-posta ile zaten hesap var',
    'Email not confirmed': 'E-postanı henüz onaylamadın. Gelen kutunu kontrol et.',
    'Failed to fetch': 'İnternet bağlantını kontrol et',
    'new row violates row-level security policy for table "degerlendirmeler"': 'Yalnızca tamamlanan kiralamalar değerlendirilebilir',
    'duplicate key value violates unique constraint "degerlendirmeler_pkey"': 'Bu kiralamayı zaten değerlendirdin',
    'new row for relation "profiles" violates check constraint "profiles_tc_check"': 'T.C. kimlik numarası geçersiz',
  })[m] || m;
  const hata = e => { if (e) throw new Error(cevir(e.message)); };
  const sart = () => { if (!me) throw new Error('Önce giriş yapmalısın'); return me; };
  // Herkese açık URL'den depodaki dosya yolunu çıkar (yalnızca kendi klasörümüz)
  const yol = url => { const p = String(url).split(`/object/public/${KOVA}/`)[1]; return p && me && p.startsWith(me + '/') ? decodeURIComponent(p.split('?')[0]) : null; };
  const temizle = q => q.replace(/[%,()"'\\*:.]/g, ' ').replace(/\s+/g, ' ').trim();
  return {
    demo: false,
    async oturum() { const {data} = await sb.auth.getSession(); me = data.session?.user?.id || null; return me ? {id: me} : null; },
    async kayit({email, sifre, ad, telefon, sehir}) {
      const {data, error} = await sb.auth.signUp({email: email.trim(), password: sifre, options: {data: {ad, telefon, sehir}}});
      hata(error);
      me = data.session?.user?.id || null;
      return me ? {id: me} : {onayBekliyor: true};
    },
    async giris({email, sifre}) { const {data, error} = await sb.auth.signInWithPassword({email: email.trim(), password: sifre}); hata(error); me = data.user.id; return {id: me}; },
    async sifreSifirla(email) {
      const {error} = await sb.auth.resetPasswordForEmail(email.trim(), C.SIFRE_YENILE_URL ? {redirectTo: C.SIFRE_YENILE_URL} : undefined); hata(error);
    },
    async cikis() { await sb.auth.signOut(); me = null; },
    bildirimVar: true,
    async vapidAnahtar() {
      const r = await fetch(`${C.SUPABASE_URL}/functions/v1/${C.BILDIRIM_FONKSIYON || 'bildirim'}?vapid=1`).catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) : null;
      if (!j?.anahtar) throw new Error('Bildirim servisi henüz kurulmamış.');
      return j.anahtar;
    },
    async cihazKaydet(tur, token) { sart(); const {error} = await sb.rpc('cihaz_kaydet', {p_tur: tur, p_token: token}); hata(error); },
    async cihazSil(token) { if (!me || !token) return; try { await sb.rpc('cihaz_sil', {p_token: token}); } catch {} },
    async bildirimDene() { sart(); const {error} = await sb.rpc('bildirim_dene'); hata(error); },
    // Hesap durumu, yönetim ve destek
    async hesapDurumu() {
      if (!me) return {yonetici: false, askida: false, askida_neden: '', acik_sikayet: 0, acik_destek: 0};
      const {data, error} = await sb.rpc('hesap_durumu'); hata(error); return data;
    },
    async yonetimSikayetler(acik) { const {data, error} = await sb.rpc('yonetim_sikayetler', {p_acik: acik}); hata(error); return data || []; },
    async yonetimKarar(k) {
      const {error} = await sb.rpc('yonetim_karar', {p_sikayet: k.id, p_gecerli: k.gecerli, p_karar: k.karar || '', p_ilan_kaldir: !!k.ilanKaldir, p_askiya_al: !!k.askiyaAl});
      hata(error);
    },
    async yonetimAskidanAl(k) { const {error} = await sb.rpc('yonetim_askidan_al', {p_kullanici: k}); hata(error); },
    async yonetimIlanGeriAl(i) { const {error} = await sb.rpc('yonetim_ilan_geri_al', {p_ilan: i}); hata(error); },
    async destekGonder({konu, mesaj, eposta}) { const {error} = await sb.rpc('destek_gonder', {p_konu: konu, p_mesaj: mesaj, p_eposta: eposta || ''}); hata(error); },
    async desteklerim() { if (!me) return []; const {data, error} = await sb.from('destek').select('*').eq('kullanici', me).order('created_at', {ascending: false}).limit(50); hata(error); return data; },
    async yonetimDestek(acik) { const {data, error} = await sb.rpc('yonetim_destek', {p_acik: acik}); hata(error); return data || []; },
    async yonetimDestekYanit(id, yanit) { const {error} = await sb.rpc('yonetim_destek_yanit', {p_id: id, p_yanit: yanit}); hata(error); },
    async sifreDegistir(sifre) { sart(); const {error} = await sb.auth.updateUser({password: sifre}); hata(error); },
    async verilerim() {
      sart();
      const al = async (t, q) => { const {data} = await q(sb.from(t).select('*')); return data || []; };
      const [profil, ilanlar, talepler, mesajlar, favoriler, degerlendirmeler, engeller, destek, sikayetler] = await Promise.all([
        sb.rpc('benim_profilim').then(r => r.data || []), al('ilanlar', q => q.eq('sahip', me)), al('talepler', q => q.or(`kiraci.eq.${me},sahip.eq.${me}`)),
        al('mesajlar', q => q.or(`gonderen.eq.${me},alici.eq.${me}`).limit(5000)), al('favoriler', q => q.eq('kullanici', me)),
        al('degerlendirmeler', q => q.or(`yazan.eq.${me},hedef.eq.${me}`)), al('engeller', q => q.eq('engelleyen', me)),
        al('destek', q => q.eq('kullanici', me)), al('sikayetler', q => q.eq('sikayet_eden', me))]);
      const {data: u} = await sb.auth.getUser();
      return {hazirlanma: new Date().toISOString(), hesap: {id: me, eposta: u?.user?.email || ''}, profil: profil[0] || null, ilanlar, talepler, mesajlar, favoriler, degerlendirmeler, engeller, destek, sikayetler};
    },
    async hesapSil() {
      sart();
      const {data: aktif} = await sb.from('talepler').select('id').in('durum', AKTIF_KIRA).limit(1);
      if (aktif?.length) throw new Error('Devam eden bir kiralaman var. Hesabını silmeden önce ürün iade edilmeli ya da kiralama iptal edilmeli.');
      // Fotoğrafları sil (sayfa sayfa), sonra hesabı
      for (;;) {
        const {data: dosyalar} = await sb.storage.from(KOVA).list(me, {limit: 1000});
        if (!dosyalar?.length) break;
        const {error} = await sb.storage.from(KOVA).remove(dosyalar.map(f => `${me}/${f.name}`));
        if (error || dosyalar.length < 1000) break;
      }
      const {error} = await sb.rpc('hesabimi_sil'); hata(error);
      await sb.auth.signOut(); me = null;
    },
    async profiller(ids) {
      ids = ids.filter(x => x && UUID.test(x));
      if (!ids.length) return [];
      let {data, error} = await sb.from('profiles').select('id,ad:gorunen_ad,sehir,created_at').in('id', ids);
      // supabase/gizlilik-guncelleme.sql henüz çalıştırılmadıysa adı burada kısalt
      if (error?.code === '42703') {
        ({data, error} = await sb.from('profiles').select('id,ad,sehir,created_at').in('id', ids));
        data = data?.map(p => ({...p, ad: kisaAd(p.ad)}));
      }
      hata(error);
      if (me && ids.includes(me)) { const {data: b} = await sb.rpc('benim_profilim'); if (b?.[0]) return data.map(p => p.id === me ? b[0] : p); }
      return data;
    },
    async profilGuncelle(p) {
      if (p.tc_kimlik && !S.tcGecerli(p.tc_kimlik)) throw new Error('T.C. kimlik numarası geçersiz');
      const {error} = await sb.from('profiles').update(p).eq('id', sart()); hata(error);
    },
    async ilanlar({q, kategori, il, sahip, idler, beden, tur, cinsiyet, sirala} = {}, sayfa = 0) {
      let r = sb.from('ilanlar').select('*');
      if (sirala === 'ucuz') r = r.order('gunluk_esdeger', {ascending: true}).order('created_at', {ascending: false});
      else if (sirala === 'pahali') r = r.order('gunluk_esdeger', {ascending: false}).order('created_at', {ascending: false});
      else r = r.order('created_at', {ascending: false});
      // İlan sahibi kendi yayında olmayan ilanlarını da görür (güvenlik kuralı sunucuda)
      if (!sahip && !idler) r = r.eq('aktif', true);
      if (sahip) r = r.eq('sahip', sahip);
      if (idler) { idler = idler.filter(x => x && UUID.test(x)); if (!idler.length) return {liste: [], dahaVar: false}; r = r.in('id', idler); }
      if (kategori) r = r.eq('kategori', kategori);
      if (il) r = r.eq('il', il);
      if (beden) r = r.eq('ozellikler->>beden', beden);
      if (tur) r = r.eq('ozellikler->>tur', tur);
      if (cinsiyet) r = r.eq('ozellikler->>cinsiyet', cinsiyet);
      if (q) { const s = temizle(q); if (s) r = r.or(`baslik.ilike."*${s}*",marka.ilike."*${s}*"`); }
      // Belirli ilanlar veya bir kişinin ilanları tek seferde, keşfet sayfa sayfa gelir
      const boyut = idler || sahip ? 200 : SAYFA, bas = sayfa * boyut;
      const {data, error} = await r.range(bas, bas + boyut); hata(error);
      return {liste: data.slice(0, boyut), dahaVar: data.length > boyut};
    },
    async ilan(id) { if (!UUID.test(id || '')) return null; const {data, error} = await sb.from('ilanlar').select('*').eq('id', id).maybeSingle(); hata(error); return data; },
    async adres(id) { if (!me) return null; const {data} = await sb.from('ilan_adres').select('acik_adres,telefon').eq('ilan', id).maybeSingle(); return data || null; },
    async ilanKaydet(ilan, gizli) {
      sart();
      const {id, sahip, created_at, gunluk_esdeger, ...alan} = ilan;
      alan.telefon = ''; alan.telefon_goster = false; // numara yalnızca ilan_adres'te durur
      let sonuc;
      if (id) { const {data, error} = await sb.from('ilanlar').update(alan).eq('id', id).select().single(); hata(error); sonuc = data; }
      else { const {data, error} = await sb.from('ilanlar').insert({...alan, sahip: me}).select().single(); hata(error); sonuc = data; }
      const {error} = await sb.from('ilan_adres').upsert({ilan: sonuc.id, acik_adres: gizli.acik_adres, telefon: gizli.telefon}); hata(error);
      return sonuc;
    },
    async ilanSil(id) {
      sart();
      const i = await this.ilan(id);
      const {error} = await sb.from('ilanlar').delete().eq('id', id); hata(error);
      await this.fotoSil(i?.fotolar || []);
    },
    async fotoYukle(file) {
      sart();
      const b = await kucult(file), p = `${me}/${uid()}.jpg`;
      const {error} = await sb.storage.from(KOVA).upload(p, b, {contentType: 'image/jpeg', cacheControl: '31536000'});
      hata(error);
      return sb.storage.from(KOVA).getPublicUrl(p).data.publicUrl;
    },
    async fotoSil(urller) { const p = urller.map(yol).filter(Boolean); if (p.length) await sb.storage.from(KOVA).remove(p).catch(() => {}); },
    async dolu(ilan) { const {data, error} = await sb.rpc('dolu_tarihler', {p_ilan: ilan}); hata(error); return data; },
    async talepOlustur(t) {
      sart();
      // kiracı, ilan sahibi ve tutar sunucuda belirlenir
      const {data, error} = await sb.from('talepler').insert({ilan: t.ilan, baslangic: t.baslangic, bitis: t.bitis, notu: t.notu || '', tutar: t.tutar || 0, kiraci: me}).select().single();
      hata(error); return data;
    },
    async talepler() { sart(); const {data, error} = await sb.from('talepler').select('*').order('created_at', {ascending: false}).limit(300); hata(error); return data; },
    async talepDurum(id, durum) { const {error} = await sb.from('talepler').update({durum}).eq('id', id); hata(error); },
    // Zamanı sunucu yazar (talep_denetle); gönderilen değer yalnızca işarettir
    async talepBeyan(id, tur) { const {error} = await sb.from('talepler').update({[tur + '_at']: new Date().toISOString()}).eq('id', id); hata(error); },
    async mesajlar(ilan, karsi) {
      sart();
      if (!UUID.test(karsi || '') || !UUID.test(ilan || '')) return [];
      const {data, error} = await sb.from('mesajlar').select('*').eq('ilan', ilan)
        .or(`and(gonderen.eq.${me},alici.eq.${karsi}),and(gonderen.eq.${karsi},alici.eq.${me})`).order('created_at').limit(1000);
      hata(error); return data;
    },
    async tumMesajlar() { sart(); const {data, error} = await sb.from('mesajlar').select('*').order('created_at', {ascending: false}).limit(500); hata(error); return data; },
    async mesajGonder({ilan, alici, metin}) {
      const {error} = await sb.from('mesajlar').insert({ilan, alici, metin, gonderen: sart()});
      if (error?.code === '42501') throw new Error('Bu kullanıcıya mesaj gönderemezsin'); hata(error);
    },
    async favoriler() { if (!me) return []; const {data} = await sb.from('favoriler').select('ilan'); return (data || []).map(f => f.ilan); },
    async favoriDegistir(ilan, ekle) {
      sart();
      const {error} = ekle ? await sb.from('favoriler').upsert({kullanici: me, ilan}) : await sb.from('favoriler').delete().eq('ilan', ilan).eq('kullanici', me);
      hata(error);
    },
    async sikayet(s) { const {error} = await sb.from('sikayetler').insert({...s, sikayet_eden: sart()}); hata(error); },
    async engelle(k) { const {error} = await sb.from('engeller').upsert({engelleyen: sart(), engellenen: k}); hata(error); },
    async engelKaldir(k) { const {error} = await sb.from('engeller').delete().eq('engelleyen', sart()).eq('engellenen', k); hata(error); },
    async engellenenler() { if (!me) return []; const {data} = await sb.from('engeller').select('engellenen'); return (data || []).map(e => e.engellenen); },
    async degerlendirmeler(hedef) {
      if (!UUID.test(hedef || '')) return [];
      const {data, error} = await sb.from('degerlendirmeler').select('*').eq('hedef', hedef).order('created_at', {ascending: false}).limit(100); hata(error); return data;
    },
    async yazdiklarim() { if (!me) return []; const {data} = await sb.from('degerlendirmeler').select('talep').eq('yazan', me); return (data || []).map(d => d.talep); },
    async degerlendir(d) {
      sart();
      const {data: t} = await sb.from('talepler').select('*').eq('id', d.talep).maybeSingle();
      const rol = t?.kiraci === me ? 'kiraci' : t?.sahip === me ? 'sahip' : null;
      if (!t || !rol) throw new Error('Talep bulunamadı');
      const {error} = await sb.from('degerlendirmeler').insert({talep: t.id, yazan: me, hedef: rol === 'kiraci' ? t.sahip : t.kiraci, ilan: t.ilan, rol, puan: d.puan, urun_puan: rol === 'kiraci' ? d.urunPuan || null : null, yorum: d.yorum || ''});
      hata(error);
    },
    async ilanDegerlendirmeleri(ilan) {
      if (!UUID.test(ilan || '')) return [];
      const {data, error} = await sb.from('degerlendirmeler').select('*').eq('ilan', ilan).eq('rol', 'kiraci').order('created_at', {ascending: false}).limit(100); hata(error); return data;
    },
    async kiradakiler(idler) { if (!idler.length) return {}; const {data, error} = await sb.rpc('kiradakiler', {p_idler: idler}); hata(error); return Object.fromEntries(data.map(x => [x.ilan, x.bitis])); },
    async ilanPuanlari(idler) {
      const ids = [...new Set(idler)].filter(x => UUID.test(x)); if (!ids.length) return {};
      const {data} = await sb.from('ilan_puanlari').select('*').in('ilan', ids);
      return Object.fromEntries((data || []).map(p => [p.ilan, {ort: +p.ort, sayi: p.sayi}]));
    },
    async degerlendirmeYanitla(y, yanit) { const {error} = await sb.rpc('degerlendirme_yanitla', {p_talep: y.talep, p_yazan: y.yazan, p_yanit: yanit}); hata(error); },
    async yonetimDegerlendirmeSil(y, neden) { const {error} = await sb.rpc('yonetim_degerlendirme_sil', {p_talep: y.talep, p_yazan: y.yazan, p_neden: neden}); hata(error); },
  };
}

const api = C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase ? supa() : demo();
Object.assign(api, {bugun, gunEkle, gunSay, cakisir, hesapla, urunAdi, profilTamam, SAYFA});
return api;
})();
