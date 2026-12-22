{
// ============================================================ yardımcılar
const $ = s => document.querySelector(s);
const V = $('#view');
const C = window.KIRAZ_CONFIG || {};
const S = window.SOZLESME;
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const para = n => n == null || n === '' ? '' : Number(n).toLocaleString('tr-TR', {maximumFractionDigits: 2}) + ' ₺';
const kat = id => KATEGORILER.find(k => k.id === id) || KATEGORILER[KATEGORILER.length - 1];
const durumAd = id => (DURUMLAR.find(d => d.id === id) || {}).ad || '';
const ic = (d, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  geri: 'M15 5l-7 7 7 7', kalp: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  menu: 'M5 12h.01M12 12h.01M19 12h.01', tel: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  mesaj: 'M4 5h16v11H9l-5 4z', gonder: 'M4 12l16-8-6 16-3-7z', konum: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  foto: 'M4 7h3l2-3h6l2 3h3v12H4zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', kapat: 'M6 6l12 12M18 6L6 18',
  belge: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', kalkan: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
};
const gun = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const tarih = s => gun(s).toLocaleDateString('tr-TR', {day: 'numeric', month: 'short', year: 'numeric'});
const tamSaat = iso => new Date(iso).toLocaleString('tr-TR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
const saat = iso => { const d = new Date(iso), b = new Date(); return d.toDateString() === b.toDateString() ? d.toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'}) : d.toLocaleDateString('tr-TR', {day: 'numeric', month: 'short'}); };
const ph = k => { const c = kat(k); return `<div class="ph" style="background:linear-gradient(135deg,${c.renk},color-mix(in srgb,${c.renk} 60%,#000))">${ic(c.i)}</div>`; };
const kapak = i => i.fotolar?.length ? `<img src="${e(i.fotolar[0])}" alt="" loading="lazy">` : ph(i.kategori);
const basHarf = ad => e((ad || '?').trim().charAt(0).toLocaleUpperCase('tr'));
const yildiz = (ort, n) => n ? `<span class="puan">★ ${ort.toLocaleString('tr-TR', {maximumFractionDigits: 1})} <small>(${n})</small></span>` : '<span class="puan yok">Henüz değerlendirme yok</span>';
const ortalama = d => d.length ? d.reduce((a, x) => a + x.puan, 0) / d.length : 0;
const uyeSince = iso => iso ? new Date(iso).toLocaleDateString('tr-TR', {month: 'long', year: 'numeric'}) + ' tarihinden beri üye' : '';
function enUcuz(i) {
  if (i.gunluk != null) return `${para(i.gunluk)} <span>/ gün</span>`;
  if (i.haftalik != null) return `${para(i.haftalik)} <span>/ hafta</span>`;
  return `${para(i.aylik)} <span>/ ay</span>`;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.z); toast.z = setTimeout(() => t.classList.remove('on'), 3000); }
async function dene(f, btn) {
  if (btn) btn.disabled = true;
  try { return await f(); } catch (err) { toast(err.message || 'Bir hata oluştu'); console.error(err); } finally { if (btn) btn.disabled = false; }
}
const sayiOku = v => { const t = String(v).trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return t === '' ? null : Number(t); };

// ============================================================ native (Capacitor)
const Cap = window.Capacitor;
const NATIVE = !!Cap?.isNativePlatform?.();

// ============================================================ alt sayfa (sheet), belge ve tam ekran galeri
const sheet = $('#sheet'), belge = $('#belge'), tam = $('#tam');
function ac(html) { $('#sheetIc').innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; return $('#sheetIc'); }
// Herhangi bir pencere açıkken arka sayfayı kilitle
const kilitGuncelle = () => document.documentElement.classList.toggle('kilitli', sheet.open || belge.open || tam.open);
[sheet, belge, tam].forEach(d => new MutationObserver(kilitGuncelle).observe(d, {attributes: true, attributeFilter: ['open']}));
function kapat() { if (sheet.open) sheet.close(); }
[sheet, belge].forEach(d => d.addEventListener('click', ev => { if (ev.target === d) d.close(); }));
function onayla(baslik, metin, dugme, f) {
  const s = ac(`<h2>${e(baslik)}</h2><p>${e(metin)}</p><div class="row"><button class="btn" data-x>Vazgeç</button><button class="btn ana" data-ok>${e(dugme)}</button></div>`);
  s.querySelector('[data-x]').onclick = kapat;
  s.querySelector('[data-ok]').onclick = async ev => { const b = ev.currentTarget; let ok = false; await dene(async () => { await f(); ok = true; }, b); if (ok) kapat(); };
}
// Sözleşme metnini ayrı bir pencerede göster (alt sayfanın üstünde açılabilir)
function sozlesmeGoster(metin, baslik = 'Kiralama sözleşmesi', taslak = false) {
  $('#belgeIc').innerHTML = `<div class="bar"><h2>${e(baslik)}</h2><button class="ib" data-kapat aria-label="Kapat">${ic(I.kapat)}</button></div>
    ${taslak ? '<p class="not">Bu bir önizlemedir. Kesin metin, ilan sahibi talebi onayladığında iki tarafın bilgileriyle oluşturulur ve değiştirilemez.</p>' : ''}
    <pre class="sozlesme" tabindex="0">${e(metin)}</pre>
    <div class="row"><button class="btn" id="bKopya">Kopyala</button>${navigator.share ? '<button class="btn" id="bPaylas">Paylaş / kaydet</button>' : ''}<button class="btn ana" data-kapat>Kapat</button></div>`;
  $('#belgeIc').querySelectorAll('[data-kapat]').forEach(b => b.onclick = () => belge.close());
  $('#bKopya').onclick = () => navigator.clipboard?.writeText(metin).then(() => toast('Sözleşme kopyalandı'), () => toast('Kopyalanamadı'));
  const p = $('#bPaylas'); if (p) p.onclick = () => navigator.share({title: baslik, text: metin}).catch(() => {});
  if (!belge.open) belge.showModal();
}
function galeriAc(fotolar, k) {
  $('#tamIc').innerHTML = `<button class="ib kapat" aria-label="Kapat">${ic(I.kapat)}</button><div class="kaydir" id="tamK">${fotolar.map((f, n) => `<img src="${e(f)}" alt="Fotoğraf ${n + 1}">`).join('')}</div><span class="sayac" id="tamS">${k + 1} / ${fotolar.length}</span>`;
  $('#tamIc .kapat').onclick = () => tam.close();
  tam.showModal();
  const kk = $('#tamK'); kk.scrollLeft = k * kk.clientWidth;
  kk.addEventListener('scroll', () => { $('#tamS').textContent = `${Math.round(kk.scrollLeft / kk.clientWidth) + 1} / ${fotolar.length}`; }, {passive: true});
}

// ============================================================ durum
let ME = null, PROFIL = null, FAV = new Set(), ENGEL = new Set(), HESAP = {};
const PUAN = {}; // ilan id -> {ort, sayi}
const YORUM = new Map(); // 'talep|yazan' -> değerlendirme
const KIRADA = {}; // ilan id -> kiranın bitiş günü
async function puanYukle(liste) {
  const idler = liste.map(i => i.id);
  await Promise.all([
    Api.ilanPuanlari(idler).then(r => Object.assign(PUAN, r)).catch(() => {}),
    Api.kiradakiler(idler).then(r => { idler.forEach(k => delete KIRADA[k]); Object.assign(KIRADA, r); }).catch(() => {}),
  ]);
}
let yigin = [{v: 'kesfet', p: {}}];
let filtre = {q: '', kategori: '', il: '', sirala: 'yeni', tur: '', beden: '', cinsiyet: ''};
let zaman = null;
let CIZ = 0;
let ayrilis = null; // form ekranından çıkarken çalışacak temizlik
// Ekran açılırken başka bir ekrana geçilirse eski ekran sonucu çizilmesin
const canli = () => { const n = CIZ; return () => n === CIZ; };

const OKUNDU = 'kiraz_okundu2';
const okundu = () => { try { return JSON.parse(localStorage.getItem(OKUNDU)) || {}; } catch { return {}; } };
const sohbetKey = (ilan, karsi) => `${ME}|${ilan}|${karsi}`;
function okunduYaz(k, iso) { const o = okundu(); if (!o[k] || o[k] < iso) { o[k] = iso; try { localStorage.setItem(OKUNDU, JSON.stringify(o)); } catch {} } }
const yeniMi = (m, o) => m.alici === ME && !ENGEL.has(m.gonderen) && m.created_at > (o[sohbetKey(m.ilan, m.gonderen)] || '');

async function oturumYukle() {
  const o = await Api.oturum();
  ME = o?.id || null;
  PROFIL = ME ? (await Api.profiller([ME]))[0] || {id: ME, ad: '', telefon: '', sehir: '', adres: ''} : null;
  FAV = new Set(await Api.favoriler());
  ENGEL = new Set(await Api.engellenenler());
  try { HESAP = await Api.hesapDurumu() || {}; } catch { HESAP = {}; }
  rozetler();
  bildirimYenile();
}
async function rozetler() {
  $('#profilDot').hidden = !(ME && HESAP.yonetici && (HESAP.acik_sikayet || HESAP.acik_destek));
  if (!ME) { $('#talepDot').hidden = $('#mesajDot').hidden = true; return; }
  try {
    const [t, m] = await Promise.all([Api.talepler(), Api.tumMesajlar()]);
    const b = Api.bugun();
    $('#talepDot').hidden = !t.some(x => (x.sahip === ME && x.durum === 'beklemede' && x.baslangic >= b) || (x.durum === 'teslim_edildi' && (x.iade_beyan_at ? x.sahip === ME : x.bitis < b)) || (x.durum === 'onaylandi' && x.teslim_beyan_at && x.kiraci === ME));
    const o = okundu();
    $('#mesajDot').hidden = !m.some(x => yeniMi(x, o));
  } catch {}
}

// ============================================================ yönlendirme
// Ekran değişirken yön: ileri sağdan, geri soldan kayar; sekmeler yumuşakça belirir
let yon = '', donusY = 0, uiGeri = false;
const TARIHCE = !NATIVE && window.top === window.self;
let tarihNo = Date.now(); // ekran yığını baştan kurulunca değişir; eski geçmiş kayıtları karışmasın
const tarihYaz = () => { if (TARIHCE) try { history.pushState({n: tarihNo, d: yigin.length}, ''); } catch {} };
function yiginKur(y) { yigin = y; tarihNo++; }
function git(v, p = {}) {
  const u = yigin[yigin.length - 1];
  if (u.v === v && JSON.stringify(u.p) === JSON.stringify(p)) return; // çift dokunuşta aynı ekran iki kez açılmasın
  u.y = window.scrollY; yigin.push({v, p}); tarihYaz(); yon = 'ileri'; ciz();
}
function geriCiz(y = 'geri') { if (yigin.length < 2) return; yigin.pop(); donusY = yigin[yigin.length - 1].y || 0; yon = y; ciz(); }
function geri() {
  if (yigin.length < 2) return;
  let h; try { h = history.state; } catch {}
  if (TARIHCE && h?.n === tarihNo && h.d === yigin.length) { uiGeri = true; history.back(); } else geriCiz();
}
function sekme(v) {
  if (yigin.length === 1 && yigin[0].v === v && v === 'kesfet' && window.scrollY > 0) return window.scrollTo({top: 0, behavior: 'smooth'});
  yiginKur([{v, p: {}}]); yon = 'sekme'; ciz();
}
// Tarayıcının geri düğmesi ve iPhone'da kenardan kaydırma: önce açık pencereyi kapat, sonra bir önceki ekrana dön
if (TARIHCE) window.addEventListener('popstate', ev => {
  const ui = uiGeri; uiGeri = false;
  if (yigin.length < 2 || (ev.state?.n === tarihNo && ev.state.d >= yigin.length)) return;
  if (tam.open || belge.open || sheet.open) { [tam, belge, sheet].find(x => x.open).close(); return tarihYaz(); }
  geriCiz(ui ? 'geri' : 'sekme');
});
const iskelet = () => `<div class="iskelet"><div class="sk bas"></div><div class="grid">${'<div><div class="sk kare"></div><div class="sk satir"></div><div class="sk satir kisa"></div></div>'.repeat(4)}</div></div>`;
async function ciz() {
  clearInterval(zaman);
  try { ayrilis?.(); } catch {} finally { ayrilis = null; }
  CIZ++;
  const {v, p} = yigin[yigin.length - 1];
  const kok = yigin[0].v;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === kok ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  V.dataset.yon = yon || 'yok'; yon = '';
  const y = donusY; donusY = 0;
  V.innerHTML = iskelet();
  window.scrollTo(0, 0);
  const ok = canli();
  try { await (G[v] || G.kesfet)(p); if (y && ok()) window.scrollTo(0, y); }
  catch (err) {
    console.error(err);
    if (ok()) { V.innerHTML = ust('Kirala Gitsin') + `<div class="bos"><b>Bir sorun oluştu</b>${e(err.message)}<p><button class="btn" id="tekrar">Tekrar dene</button></p></div>`; $('#tekrar').onclick = ciz; }
  }
  if (ok()) setTimeout(() => { if (ok()) V.dataset.yon = 'yok'; }, 350);
  try { window.claude?.hot?.snapshot?.(() => ({yigin, filtre})); } catch {}
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => sekme(b.dataset.tab));
function ust(baslik, sag = '') {
  return `<header class="top line"><div class="bar">${yigin.length > 1 ? `<button class="ib" data-geri aria-label="Geri">${ic(I.geri)}</button>` : ''}<h2>${baslik}</h2>${sag}</div></header>`;
}
V.addEventListener('click', ev => { if (ev.target.closest('[data-geri]')) geri(); });
function girisGerek(neden) {
  V.innerHTML = ust(e(neden)) + `<div class="bos"><b>Önce giriş yap</b>Bu bölümü kullanmak için bir hesaba ihtiyacın var.<p><button class="btn ana" id="gir">${C.KAYIT_ACIK === false ? 'Giriş yap' : 'Giriş yap veya kaydol'}</button></p></div>`;
  $('#gir').onclick = () => git('giris');
}

// ============================================================ ekranlar
const duyuru = () => ME && C.DUYURU ? `<div class="not uyari duyuru" role="status"><b>Duyuru.</b> ${e(C.DUYURU)}</div>` : '';
const G = {};

// ---------- KEŞFET
G.kesfet = async () => {
  const k = filtre.kategori === 'giyim';
  const sec = (id, ad, liste, deger) => `<select id="${id}" aria-label="${ad}"><option value="">${ad}</option>${liste.map(x => `<option ${x === deger ? 'selected' : ''}>${e(x)}</option>`).join('')}</select>`;
  V.innerHTML = `
  <header class="top">
    <div class="bar"><div class="logo"><img src="ikon-192.png" alt="">Kirala Gitsin</div><button class="ib" id="favBtn" aria-label="Favorilerim">${ic(I.kalp)}</button></div>
    <form class="search" id="ara" role="search">
      <input id="q" type="search" placeholder="Ne kiralamak istersin?" value="${e(filtre.q)}" enterkeyhint="search" aria-label="Ara">
      <select id="il" aria-label="İl"><option value="">Tüm Türkiye</option>${ILLER.map(x => `<option ${x === filtre.il ? 'selected' : ''}>${x}</option>`).join('')}</select>
    </form>
  </header>
  ${Api.demo ? '<p class="demo">Demo modu: örnek ilanlar gösteriliyor, verilerin yalnızca bu cihazda saklanıyor.</p>' : ''}
  ${duyuru()}
  <div class="chips" id="katlar">
    <button class="chip" data-k="" aria-pressed="${!filtre.kategori}">Tümü</button>
    ${KATEGORILER.map(x => `<button class="chip" data-k="${x.id}" aria-pressed="${filtre.kategori === x.id}">${ic(x.i)}${x.ad}</button>`).join('')}
  </div>
  ${k ? `<div class="filtreler">${sec('fTur', 'Tür', KIYAFET.turler, filtre.tur)}${sec('fBeden', 'Beden', KIYAFET.bedenler, filtre.beden)}${sec('fCins', 'Kimin için', KIYAFET.cinsiyetler, filtre.cinsiyet)}</div>` : ''}
  ${!filtre.q && !filtre.kategori && !filtre.il ? `<div class="hero"><div style="flex:1"><h2>Eşyan dursun, kazandırsın</h2><p>Kullanmadığın eşyaları ve kıyafetleri günlük, haftalık ya da aylık kirala. Her kiralama sözleşmeyle güvencede.</p></div><button id="heroIlan">İlan ver</button></div>` : ''}
  <div class="sirala"><p class="sayi" id="sayi"></p>
    <select id="sirala" aria-label="Sırala"><option value="yeni">En yeni</option><option value="ucuz">Fiyat: düşükten yükseğe</option><option value="pahali">Fiyat: yüksekten düşüğe</option></select></div>
  <div class="grid" id="sonuc"></div>
  <p style="text-align:center"><button class="btn cizgi" id="daha" hidden>Daha fazla göster</button></p>`;
  $('#sirala').value = filtre.sirala || 'yeni';
  $('#heroIlan')?.addEventListener('click', () => sekme('ilanver'));
  $('#favBtn').onclick = () => ME ? git('favoriler') : git('giris');
  let z;
  $('#q').oninput = ev => { clearTimeout(z); z = setTimeout(() => { filtre.q = ev.target.value; liste(); }, 300); };
  $('#ara').onsubmit = ev => { ev.preventDefault(); clearTimeout(z); filtre.q = $('#q').value; $('#q').blur(); liste(); };
  $('#il').onchange = ev => { filtre.il = ev.target.value; liste(); };
  $('#sirala').onchange = ev => { filtre.sirala = ev.target.value; liste(); };
  if (k) {
    $('#fTur').onchange = ev => { filtre.tur = ev.target.value; liste(); };
    $('#fBeden').onchange = ev => { filtre.beden = ev.target.value; liste(); };
    $('#fCins').onchange = ev => { filtre.cinsiyet = ev.target.value; liste(); };
  }
  $('#katlar').onclick = ev => {
    const b = ev.target.closest('[data-k]'); if (!b) return;
    const once = filtre.kategori;
    filtre.kategori = b.dataset.k;
    if (filtre.kategori !== 'giyim') filtre.tur = filtre.beden = filtre.cinsiyet = '';
    if ((once === 'giyim') !== (filtre.kategori === 'giyim')) return ciz();
    document.querySelectorAll('#katlar .chip').forEach(c => c.setAttribute('aria-pressed', c === b));
    liste();
  };
  $('#daha').onclick = ev => dene(() => liste(true), ev.currentTarget);
  await liste();
};
let listeNo = 0, listeSayfa = 0;
async function liste(devam = false) {
  const n = ++listeNo;
  listeSayfa = devam ? listeSayfa + 1 : 0;
  const f = {...filtre, kategori: filtre.kategori || undefined};
  const {liste: r, dahaVar} = await Api.ilanlar(f, listeSayfa);
  if (n !== listeNo || !$('#sonuc')) return;
  const g = r.filter(i => !ENGEL.has(i.sahip));
  await puanYukle(g);
  if (n !== listeNo || !$('#sonuc')) return;
  const ek = [filtre.il, filtre.kategori && kat(filtre.kategori).ad, filtre.tur, filtre.beden && 'beden ' + filtre.beden, filtre.cinsiyet].filter(Boolean).join(' · ');
  if (devam) $('#sonuc').insertAdjacentHTML('beforeend', g.map(kart).join(''));
  else $('#sonuc').innerHTML = g.length ? g.map(kart).join('') : `<div class="bos" style="grid-column:1/-1"><b>Sonuç bulunamadı</b>Farklı bir kelime, kategori, beden ya da il dene.</div>`;
  const adet = $('#sonuc').querySelectorAll('.kart').length;
  $('#sayi').textContent = (adet ? `${adet}${dahaVar ? '+' : ''} ilan` : '') + (ek ? (adet ? ' · ' : '') + ek : '');
  $('#daha').hidden = !dahaVar;
}
function kart(i) {
  const o = i.ozellikler || {};
  return `<div class="kart" role="link" tabindex="0" data-ilan="${e(i.id)}">
    <div class="foto">${kapak(i)}</div>
    ${i.sahip !== ME ? `<button class="fav ${FAV.has(i.id) ? 'on' : ''}" data-fav="${e(i.id)}" aria-label="${FAV.has(i.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}">${ic(I.kalp)}</button>` : ''}
    ${i.ornek ? '<span class="ornek-rozet">Örnek ilan</span>' : ''}
    ${i.aktif ? (i.kategori === 'giyim' && o.beden ? `<span class="beden">${e(o.beden)}</span>` : '') : `<span class="pasif">${i.kaldirildi ? 'Kaldırıldı' : 'Yayında değil'}</span>`}
    ${KIRADA[i.id] && i.aktif ? '<span class="kirada">Kiralandı</span>' : ''}
    <b>${e(i.baslik)}</b><span class="fiyat">${enUcuz(i)}</span><small>${e(i.ilce)}, ${e(i.il)}${PUAN[i.id] ? ` · <span class="kpuan">★ ${PUAN[i.id].ort.toLocaleString('tr-TR')} (${PUAN[i.id].sayi})</span>` : ''}</small></div>`;
}
V.addEventListener('click', ev => {
  const yk = ev.target.closest('[data-kisi]');
  if (yk) { ev.stopPropagation(); return git('kullanici', {id: yk.dataset.kisi}); }
  const ya = ev.target.closest('[data-yanitla]');
  if (ya) return yanitSayfa(YORUM.get(ya.dataset.yanitla));
  const yb = ev.target.closest('[data-ybildir]');
  if (yb) { const y = YORUM.get(yb.dataset.ybildir); return sikayetSayfa({ilan: y.ilan, kullanici: y.yazan, yorum: y}); }
  const yr = ev.target.closest('[data-ykaldir]');
  if (yr) return yorumKaldirSayfa(YORUM.get(yr.dataset.ykaldir));
  const f = ev.target.closest('[data-fav]');
  if (f) { ev.stopPropagation(); return favori(f.dataset.fav, f); }
  const k = ev.target.closest('[data-ilan]');
  if (k) git('detay', {id: k.dataset.ilan});
});
V.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches('.kart[data-ilan]')) git('detay', {id: ev.target.dataset.ilan}); });
async function favori(id, el) {
  if (!ME) return git('giris');
  const ekle = !FAV.has(id);
  await dene(async () => {
    await Api.favoriDegistir(id, ekle);
    ekle ? FAV.add(id) : FAV.delete(id);
    el?.classList.toggle('on', ekle);
    toast(ekle ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
  });
}

// ---------- İLAN DETAYI
G.detay = async ({id}) => {
  const ok = canli();
  const i = await Api.ilan(id);
  if (!ok()) return;
  if (!i) { V.innerHTML = ust('İlan') + '<div class="bos"><b>İlan bulunamadı</b>Kaldırılmış ya da yayından çekilmiş olabilir.</div>'; return; }
  const [[sahip], adres, dolu, yorumlar, ilanYorum] = await Promise.all([Api.profiller([i.sahip]), ME ? Api.adres(i.id) : null, Api.dolu(i.id), Api.degerlendirmeler(i.sahip), Api.ilanDegerlendirmeleri(i.id)]);
  const yAd = await yorumAdlari(ilanYorum);
  if (!ok()) return;
  const benim = i.sahip === ME, b0 = Api.bugun(), kirada = dolu.find(d => d.baslangic <= b0 && d.bitis >= b0);
  const fotolar = i.fotolar?.length ? i.fotolar : [null];
  const tel = i.ornek || benim ? '' : adres?.telefon || ''; // adres yalnızca onaylanan kiracıya gelir
  const c = kat(i.kategori), o = i.ozellikler || {};
  V.innerHTML = `
  <div class="galeri">
    <div class="kaydir" id="kaydir" tabindex="0" aria-label="Fotoğraflar">${fotolar.map((f, n) => f ? `<img src="${e(f)}" alt="${e(i.baslik)} – fotoğraf ${n + 1}" data-tam="${n}">` : ph(i.kategori)).join('')}</div>
    <div class="ust"><button class="ib" data-geri aria-label="Geri">${ic(I.geri)}</button><span></span>
      ${!benim ? `<button class="ib ${FAV.has(i.id) ? 'on' : ''}" id="dFav" aria-label="Favori">${ic(I.kalp)}</button><button class="ib" id="dMenu" aria-label="Diğer">${ic(I.menu)}</button>` : ''}</div>
    ${fotolar.length > 1 ? `<span class="sayac" id="sayac">1 / ${fotolar.length}</span>` : ''}
  </div>
  <div class="icerik">
    ${i.ornek ? '<div class="not ornek-not"><b>Bu bir örnek ilandır.</b> Uygulamanın nasıl göründüğünü göstermek için eklendi; kiralanamaz ve ilan sahibine mesaj gönderilemez. Sen de kendi eşyan için gerçek bir ilan verebilirsin.</div>' : ''}
    <div><span class="etiket">${e(c.ad)}</span>${i.aktif ? '' : ` <span class="etiket">${i.kaldirildi ? 'Kaldırıldı' : 'Yayında değil'}</span>`}<h1 style="margin-top:8px">${e(i.baslik)}</h1>
      ${ilanYorum.length ? `<button class="link puan-ozet" id="dPuanGit">${yildiz(urunOrt(ilanYorum), ilanYorum.length)}</button>` : ''}
      <p class="konum">${ic(I.konum)}${e([i.mahalle, i.ilce, i.il].filter(Boolean).join(', '))}</p></div>
    <div class="fiyatlar">
      ${i.gunluk != null ? `<div><small>Günlük</small><b>${para(i.gunluk)}</b></div>` : ''}
      ${i.haftalik != null ? `<div><small>Haftalık</small><b>${para(i.haftalik)}</b></div>` : ''}
      ${i.aylik != null ? `<div><small>Aylık</small><b>${para(i.aylik)}</b></div>` : ''}
    </div>
    <dl class="bilgi">
      ${i.kategori === 'giyim' && o.tur ? `<dt>Kıyafet türü</dt><dd>${e(o.tur)}</dd>` : ''}
      ${i.kategori === 'giyim' && o.beden ? `<dt>Beden</dt><dd>${e(o.beden)}</dd>` : ''}
      ${i.kategori === 'giyim' && o.cinsiyet ? `<dt>Kimin için</dt><dd>${e(o.cinsiyet)}</dd>` : ''}
      <dt>Depozito</dt><dd>${+i.depozito ? para(i.depozito) : 'Yok'}</dd>
      ${i.urun_degeri != null ? `<dt>Ürün değeri</dt><dd>${para(i.urun_degeri)} <small>(sözleşmede kullanılır)</small></dd>` : ''}
      ${i.marka ? `<dt>Marka / model</dt><dd>${e(i.marka)}</dd>` : ''}
      <dt>Ürün durumu</dt><dd>${e(durumAd(i.durum))}</dd>
    </dl>
    ${i.aciklama ? `<div><h2 style="margin-bottom:6px">Açıklama</h2><p class="aciklama">${e(i.aciklama)}</p></div>` : ''}
    ${kirada && !benim ? `<div class="not"><b>Bu ürün şu an kirada (${tarih(kirada.bitis)} gününe kadar).</b> Boş olan sonraki tarihler için talep gönderebilirsin.</div>` : ''}
    ${dolu.length ? `<div class="not"><b>Dolu tarihler:</b> ${dolu.map(d => `${tarih(d.baslangic)} – ${tarih(d.bitis)}`).join(', ')}</div>` : ''}
    ${adres ? `<div class="not"><b>Açık adres${benim ? ' (yalnızca onaylanan kiracılar görür)' : ''}:</b><br>${e(adres.acik_adres || 'Girilmemiş')}${benim ? `<br><b>Telefon:</b> ${e(adres.telefon)} (yalnızca onaylanan kiracılar görür)` : ''}</div>` : !benim ? '<div class="not">Açık adres ve telefon, kiralama talebin onaylandığında burada görünür.</div>' : ''}
    <div class="guven">${ic(I.kalkan)}<div><b>Sözleşmeli kiralama</b>Talep onaylanınca iki tarafın ad, adres ve telefon bilgileriyle bir kiralama sözleşmesi oluşur. Teslim ve iade uygulamada kayıt altına alınır. <button class="link" id="dOnizle">Sözleşmeyi önizle</button></div></div>
    ${benim && i.kaldirildi ? `<div class="not uyari"><b>Bu ilan kurallara aykırı bulunduğu için kaldırıldı.</b>${i.kaldirma_nedeni ? `<br>Neden: ${e(i.kaldirma_nedeni)}` : ''}<br>Yanlışlık olduğunu düşünüyorsan Profil → Bize yaz bölümünden bildir.</div>` : ''}
    ${benim && i.urun_degeri == null ? '<div class="not uyari"><b>Ürün değeri eksik.</b> Kiralama talebi alabilmek için ilanı düzenleyip ürün değerini gir.</div>' : ''}
    <div class="kutu">
      <button class="kisi satir" id="dSahip" style="padding:0"><span class="avatar">${basHarf(sahip?.ad)}</span><div><b>${e(sahip?.ad || 'Kullanıcı')}</b><small>${benim ? 'Senin ilanın' : 'İlan sahibi'}${sahip?.sehir ? ' · ' + e(sahip.sehir) : ''}</small>${yildiz(ortalama(yorumlar), yorumlar.length)}</div></button>
      ${!benim ? `<div class="row">
        ${i.ornek ? '' : `<button class="btn cizgi" id="dMesaj">${ic(I.mesaj)}Mesaj</button>`}
        ${tel ? `<a class="btn cizgi" href="tel:${e(tel.replace(/[^\d+]/g, ''))}">${ic(I.tel)}${e(tel)}</a>` : ''}
      </div>` : `<div class="row">
        <button class="btn" id="dDuzenle">Düzenle</button>
        <button class="btn" id="dAktif" ${i.kaldirildi ? 'disabled' : ''}>${i.aktif ? 'Yayından kaldır' : 'Yayına al'}</button>
        <button class="btn kirmizi" id="dSil">Sil</button></div>`}
    </div>
<div id="dYorumlar"><h2 style="margin-bottom:8px">Ürün değerlendirmeleri</h2>${ilanYorum.length ? puanDagilim(ilanYorum) + `<div id="dYListe">${ilanYorum.slice(0, 5).map(y => yorumKart(y, {adlar: yAd})).join('')}</div>${ilanYorum.length > 5 ? `<button class="link" id="dTumYorum">Tüm değerlendirmeleri gör (${ilanYorum.length})</button>` : ''}` : '<p class="soluk">Bu ürün henüz değerlendirilmedi. Kiralayan herkes, kiralama tamamlanınca ürünü ve ilan sahibini puanlayabilir; yorumlar herkese açıktır.</p>'}</div>
    ${!benim && i.urun_degeri == null ? '<div class="not">İlan sahibi sözleşme için gereken ürün değerini henüz girmediği için bu ilana şu an kiralama talebi gönderilemiyor. Mesajla sorabilirsin.</div>' : ''}
    <div class="linkler">${!benim ? '<button id="dSikayet">Bu ilanı şikâyet et</button>' : ''}</div>
  </div>
  ${!benim ? `<div class="alt"><div><b class="fiyat">${enUcuz(i)}</b><small>${+i.depozito ? 'Depozito ' + para(i.depozito) : 'Depozito yok'}</small></div><button class="btn ana" id="dKirala" ${i.aktif && i.urun_degeri != null && !i.ornek ? '' : 'disabled'}>${i.ornek ? 'Örnek ilan · kiralanamaz' : 'Kiralama talebi gönder'}</button></div>` : ''}`;

  const k = $('#kaydir');
  k.addEventListener('scroll', () => { const s = $('#sayac'); if (s) s.textContent = `${Math.round(k.scrollLeft / k.clientWidth) + 1} / ${fotolar.length}`; }, {passive: true});
  k.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') k.scrollBy({left: (ev.key === 'ArrowRight' ? 1 : -1) * k.clientWidth, behavior: 'smooth'}); });
  k.addEventListener('click', ev => { const im = ev.target.closest('[data-tam]'); if (im) galeriAc(i.fotolar, +im.dataset.tam); });
  $('#dSahip').onclick = () => git('kullanici', {id: i.sahip});
  $('#dTumYorum')?.addEventListener('click', ev => { $('#dYListe').innerHTML = ilanYorum.map(y => yorumKart(y, {adlar: yAd})).join(''); ev.currentTarget.remove(); });
  $('#dPuanGit')?.addEventListener('click', () => $('#dYorumlar').scrollIntoView({behavior: 'smooth'}));
  $('#dOnizle').onclick = () => sozlesmeGoster(S.onizle({ilan: i, adres, kiraci: benim ? null : PROFIL, sahip: benim ? PROFIL : null}), 'Sözleşme önizlemesi', true);
  if (benim) {
    $('#dDuzenle').onclick = () => git('ilanver', {id: i.id});
    $('#dAktif').onclick = ev => dene(async () => { await Api.ilanKaydet({...i, aktif: !i.aktif}, adres || {acik_adres: '', telefon: ''}); toast(i.aktif ? 'İlan yayından kaldırıldı' : 'İlan yayında'); ciz(); }, ev.currentTarget);
    $('#dSil').onclick = () => onayla('İlan silinsin mi?', 'İlan, fotoğrafları ve bekleyen talepleri kalıcı olarak silinir. Tamamlanan kiralamaların sözleşmeleri saklanır. Devam eden bir kiralama varsa ilan silinemez.', 'Sil', async () => { await Api.ilanSil(i.id); toast('İlan silindi'); geri(); });
    return;
  }
  $('#dFav').onclick = ev => favori(i.id, ev.currentTarget);
  $('#dMesaj')?.addEventListener('click', () => ME ? git('sohbet', {ilan: i.id, karsi: i.sahip}) : git('giris'));
  $('#dKirala').onclick = () => ME ? kiralaSayfa(i, dolu, adres) : git('giris');
  $('#dSikayet').onclick = () => ME ? sikayetSayfa({ilan: i.id, kullanici: i.sahip}) : git('giris');
  $('#dMenu').onclick = () => {
    const s = ac(`<h2>${e(sahip?.ad || 'Kullanıcı')}</h2><ul class="menu" style="padding:0">
      <li><button id="mS">İlanı şikâyet et</button></li><li><button id="mE" class="kirmizi">Kullanıcıyı engelle</button></li></ul>`);
    s.querySelector('#mS').onclick = () => ME ? sikayetSayfa({ilan: i.id, kullanici: i.sahip}) : (kapat(), git('giris'));
    s.querySelector('#mE').onclick = () => ME ? engelleSor(i.sahip, sahip?.ad, () => sekme('kesfet')) : (kapat(), git('giris'));
  };
};
const urunOrt = d => d.length ? d.reduce((a, x) => a + (x.urun_puan || x.puan), 0) / d.length : 0;
const yildizlar = n => `<b class="yy" aria-label="${n} / 5">${'★'.repeat(n)}<span class="bos-y">${'★'.repeat(5 - n)}</span></b>`;
async function yorumAdlari(liste) {
  const ids = [...new Set(liste.map(y => y.yazan))];
  if (!ids.length) return new Map();
  try { return new Map((await Api.profiller(ids)).map(p => [p.id, p.ad])); } catch { return new Map(); }
}
function puanDagilim(d) {
  const say = [5, 4, 3, 2, 1].map(n => [n, d.filter(y => (y.urun_puan || y.puan) === n).length]);
  return `<div class="dagilim"><div class="buyuk"><b>${urunOrt(d).toLocaleString('tr-TR', {maximumFractionDigits: 1})}</b>${yildizlar(Math.round(urunOrt(d)))}<small>${d.length} değerlendirme</small></div>
    <div class="cubuklar">${say.map(([n, k]) => `<div><span>${n}★</span><i><em style="width:${Math.round(k / d.length * 100)}%"></em></i><span>${k}</span></div>`).join('')}</div></div>`;
}
// Herkese açık değerlendirme kartı: kim yazdı, hangi kiralama için, ürün ve kişi puanı, değerlendirilenin yanıtı
function yorumKart(y, {adlar = new Map(), ilanAd = null} = {}) {
  const k = y.talep + '|' + y.yazan; YORUM.set(k, y);
  const ad = adlar.get(y.yazan);
  return `<div class="yorum">
    <div><button class="link yazar" data-kisi="${e(y.yazan)}">${e(ad || 'Silinmiş kullanıcı')}</button><small>${y.rol === 'kiraci' ? 'Kiracı' : 'İlan sahibi'} · ${saat(y.created_at)}</small></div>
    ${ilanAd && y.ilan ? `<small class="hangi">${e(ilanAd.get(y.ilan) || 'Kaldırılmış ilan')}</small>` : ''}
    <div class="puanlar">${y.rol === 'kiraci' && y.urun_puan ? `<span>Ürün ${yildizlar(y.urun_puan)}</span>` : ''}<span>${y.rol === 'kiraci' ? 'İlan sahibi' : 'Kiracı'} ${yildizlar(y.puan)}</span></div>
    ${y.yorum ? `<p>${e(y.yorum)}</p>` : ''}
    ${y.yanit ? `<div class="yanit"><b>${y.rol === 'kiraci' ? 'İlan sahibinin yanıtı' : 'Kiracının yanıtı'}</b><p>${e(y.yanit)}</p></div>` : ''}
    ${ME ? `<div class="yorum-eylem">
      ${y.hedef === ME ? `<button class="link" data-yanitla="${e(k)}">${y.yanit ? 'Yanıtı düzenle' : 'Yanıtla'}</button>` : ''}
      ${y.yazan !== ME ? `<button class="link soluk" data-ybildir="${e(k)}">Bildir</button>` : ''}
      ${HESAP.yonetici ? `<button class="link kirmizi" data-ykaldir="${e(k)}">Kaldır</button>` : ''}</div>` : ''}
  </div>`;
}

// Sözleşme için kimlik bilgileri (eksikse) + sözleşme onayı alanları
function kimlikAlanlari() {
  if (Api.profilTamam(PROFIL)) return '';
  return `<fieldset class="kimlik"><legend>Sözleşme bilgilerin</legend>
    <small>Kiralama sözleşmesi için gerekli. Yalnızca kiralama onaylandığında sözleşmede karşı tarafa görünür, ilanlarda gösterilmez.</small>
    <label>Telefonun<input id="kTel" type="tel" autocomplete="tel" maxlength="20" value="${e(PROFIL?.telefon)}"></label>
    <label>Adresin<textarea id="kAdres" maxlength="300" style="min-height:70px" autocomplete="street-address" placeholder="Mahalle, cadde/sokak, no, ilçe, il">${e(PROFIL?.adres)}</textarea></label>
  </fieldset>`;
}
async function kimlikKaydet(s, hataYaz) {
  if (Api.profilTamam(PROFIL)) return true;
  const telefon = s.querySelector('#kTel').value.trim(), adres = s.querySelector('#kAdres').value.trim();
  if (telefon.replace(/\D/g, '').length < 10) { hataYaz('Geçerli bir telefon numarası yaz.'); return false; }
  if (adres.length < 10) { hataYaz('Adresini açık olarak yaz (en az 10 karakter).'); return false; }
  await Api.profilGuncelle({telefon, adres});
  PROFIL = (await Api.profiller([ME]))[0];
  return true;
}

function kiralaSayfa(i, dolu, adres) {
  const b = Api.bugun(), sinir = Api.gunEkle(b, 365);
  const s = ac(`<h2>Kiralama talebi</h2>
    <form id="kf" novalidate>
      <div class="iki"><label>Başlangıç<input type="date" id="kb" min="${b}" max="${sinir}" required></label><label>Bitiş<input type="date" id="ke" min="${b}" max="${sinir}" required></label></div>
      ${dolu.length ? `<div class="not"><b>Dolu:</b> ${dolu.map(d => `${tarih(d.baslangic)} – ${tarih(d.bitis)}`).join(', ')}</div>` : ''}
      <div class="not" id="ozet">Tarih seç, tutarı hesaplayalım.</div>
      <label>İlan sahibine not <small>(isteğe bağlı)</small><textarea id="kn" maxlength="500" placeholder="Ör. teslim saati, kullanım amacı"></textarea></label>
      ${kimlikAlanlari()}
      <label class="onay"><input type="checkbox" id="kSoz"><span><button type="button" class="link" id="kOnizle">Kiralama sözleşmesini</button> okudum ve kabul ediyorum. Ürünü süresinde ve teslim aldığım durumda iade edeceğimi, aksi halde sözleşmedeki gecikme bedeli ve ürün değerinden sorumlu olacağımı biliyorum.</span></label>
      <p class="hata" id="kh" role="alert"></p>
      <button class="btn ana" id="kg">Talebi gönder</button>
      <p class="kucuk">Ödeme ve teslimatı ilan sahibiyle kendiniz ayarlarsınız. Talep onaylanınca açık adres görünür ve sözleşme iki tarafın bilgileriyle kesinleşir.</p>
    </form>`);
  let h = null;
  const hy = m => { s.querySelector('#kh').textContent = m; };
  const guncelle = () => {
    const a = s.querySelector('#kb').value, z = s.querySelector('#ke').value;
    s.querySelector('#ke').min = a || b;
    h = null; hy('');
    s.querySelector('#ozet').textContent = 'Tarih seç, tutarı hesaplayalım.';
    if (!a || !z) return;
    if (a < b) return hy('Başlangıç tarihi bugünden önce olamaz.');
    if (z < a) return hy('Bitiş, başlangıçtan önce olamaz.');
    if (Api.gunSay(a, z) > 365) return hy('En fazla 365 günlük talep gönderebilirsin.');
    if (dolu.some(d => Api.cakisir(d, {baslangic: a, bitis: z}))) return hy('Seçtiğin tarihlerde ürün dolu.');
    h = Api.hesapla(i, a, z);
    s.querySelector('#ozet').innerHTML = h ? `<b>${h.g} gün · ${para(h.tutar)}</b><br>${e(h.kirilim)}${+i.depozito ? ` · Depozito ${para(i.depozito)} (iade edilir)` : ''}` : 'Bu süre için fiyat yok.';
  };
  s.querySelector('#kb').onchange = guncelle; s.querySelector('#ke').onchange = guncelle;
  s.querySelector('#kOnizle').onclick = () => {
    const a = s.querySelector('#kb').value, z = s.querySelector('#ke').value;
    const tel = s.querySelector('#kTel')?.value.trim(), ad = s.querySelector('#kAdres')?.value.trim();
    sozlesmeGoster(S.onizle({ilan: i, adres, kiraci: {...PROFIL, ...(tel ? {telefon: tel} : {}), ...(ad ? {adres: ad} : {})}, baslangic: h ? a : null, bitis: h ? z : null, gun: h?.g, tutar: h?.tutar}), 'Sözleşme önizlemesi', true);
  };
  s.querySelector('#kf').onsubmit = ev => {
    ev.preventDefault();
    if (!h) { if (!s.querySelector('#kh').textContent) hy('Geçerli bir tarih aralığı seç.'); return; }
    if (!s.querySelector('#kSoz').checked) return hy('Devam etmek için kiralama sözleşmesini kabul etmelisin.');
    dene(async () => {
      if (!await kimlikKaydet(s, hy)) return;
      const a = s.querySelector('#kb').value, z = s.querySelector('#ke').value, notu = s.querySelector('#kn').value.trim();
      const t = await Api.talepOlustur({ilan: i.id, baslangic: a, bitis: z, tutar: h.tutar, notu});
      // Büyük uygulamalardaki gibi talep, sohbete de düşsün
      Api.mesajGonder({ilan: i.id, alici: i.sahip, metin: `📅 Kiralama talebi: ${tarih(a)} – ${tarih(z)} (${h.g} gün · ${para(t?.tutar ?? h.tutar)})${notu ? '\n' + notu : ''}`}).catch(() => {});
      kapat(); toast('Talebin gönderildi'); yiginKur([{v: 'talepler', p: {sekme: 'giden'}}]); yon = 'ileri'; ciz();
    }, s.querySelector('#kg'));
  };
}

function sikayetSayfa({ilan, kullanici, yorum}) {
  const nedenler = yorum ? ['Hakaret veya taciz içeren değerlendirme', 'Gerçek dışı değerlendirme', 'Kişisel bilgi paylaşımı', 'Diğer'] : ['Sahte veya yanıltıcı ilan', 'Uygunsuz içerik', 'Dolandırıcılık şüphesi', 'Ürün iade edilmedi', 'Yasaklı ürün', 'Taciz veya hakaret', 'Diğer'];
  const s = ac(`<h2>${yorum ? 'Değerlendirmeyi bildir' : 'Şikâyet et'}</h2>${yorum ? `<div class="not">${yildizlar(yorum.puan)} ${e(yorum.yorum || '(yorumsuz)')}</div>` : ''}<form id="sf">
    <fieldset>${nedenler.map((n, k) => `<label class="onay"><input type="radio" name="n" value="${e(n)}" ${k ? '' : 'checked'}>${e(n)}</label>`).join('')}</fieldset>
    <label>Açıklama <small>(isteğe bağlı)</small><textarea id="sa" maxlength="1000"></textarea></label>
    <button class="btn ana" id="sg">Gönder</button>
    <p class="kucuk">Şikâyetleri 24 saat içinde inceleriz. Kurallara aykırı içerik kaldırılır ve hesap kapatılabilir.</p></form>`);
  s.querySelector('#sf').onsubmit = ev => {
    ev.preventDefault();
    dene(async () => {
      const ac2 = s.querySelector('#sa').value.trim();
      await Api.sikayet({ilan: ilan || null, kullanici: kullanici || null, neden: s.querySelector('input[name=n]:checked').value,
        aciklama: (yorum ? `[Değerlendirme ${yorum.talep}] "${(yorum.yorum || '').slice(0, 300)}"\n` : '') + ac2});
      kapat(); toast('Şikâyetin alındı. Teşekkürler.');
    }, s.querySelector('#sg'));
  };
}
function yanitSayfa(y) {
  if (!y) return;
  const s = ac(`<h2>Değerlendirmeye yanıt ver</h2><div class="not">${yildizlar(y.puan)} ${e(y.yorum || '(yorumsuz)')}</div>
    <form id="yf" novalidate><label>Yanıtın <small>(herkese açık, en fazla 500 karakter)</small><textarea id="yt" maxlength="500" required>${e(y.yanit || '')}</textarea></label>
    <p class="kucuk">Yanıtın yorumun altında herkese görünür. Kişisel bilgi, telefon ya da hakaret içermemeli.</p>
    <p class="hata" id="yh" role="alert"></p><button class="btn ana" id="yg">Yanıtı yayınla</button></form>`);
  s.querySelector('#yf').onsubmit = ev => {
    ev.preventDefault();
    const v = s.querySelector('#yt').value.trim();
    if (v.length < 2) { s.querySelector('#yh').textContent = 'Yanıtını yaz.'; return; }
    dene(async () => { await Api.degerlendirmeYanitla(y, v); kapat(); toast('Yanıtın yayınlandı'); ciz(); }, s.querySelector('#yg'));
  };
}
function yorumKaldirSayfa(y) {
  if (!y) return;
  const s = ac(`<h2>Değerlendirmeyi kaldır</h2><div class="not">${yildizlar(y.puan)} ${e(y.yorum || '(yorumsuz)')}</div>
    <form id="kf" novalidate><label>Neden <small>(yazana bildirim olarak gider)</small><input id="kn" maxlength="150" placeholder="Örn. Hakaret içeriyor"></label>
    <p class="hata" id="kh" role="alert"></p><button class="btn kirmizi tam" id="kg">Kaldır</button></form>`);
  s.querySelector('#kf').onsubmit = ev => {
    ev.preventDefault();
    const v = s.querySelector('#kn').value.trim();
    if (v.length < 5) { s.querySelector('#kh').textContent = 'Nedeni yaz (en az 5 karakter).'; return; }
    dene(async () => { await Api.yonetimDegerlendirmeSil(y, v); kapat(); toast('Değerlendirme kaldırıldı'); ciz(); }, s.querySelector('#kg'));
  };
}
function engelleSor(k, ad, sonra) {
  onayla(`${ad || 'Kullanıcı'} engellensin mi?`, 'Bu kişinin ilanlarını ve mesajlarını görmezsin, sana mesaj ve kiralama talebi gönderemez. İstediğin zaman Profil → Engellenen kullanıcılar bölümünden kaldırabilirsin.', 'Engelle', async () => {
    await Api.engelle(k); ENGEL.add(k); toast('Kullanıcı engellendi'); sonra?.();
  });
}

// ---------- İLAN VER / DÜZENLE
G.ilanver = async ({id} = {}) => {
  if (!ME) return girisGerek('İlan ver');
  const ok = canli();
  const i = id ? await Api.ilan(id) : null;
  if (!ok()) return;
  if (id && (!i || i.sahip !== ME)) { V.innerHTML = ust('İlan') + '<div class="bos"><b>İlan bulunamadı</b>Bu ilanı düzenleme yetkin yok.</div>'; return; }
  const gizli = (id ? await Api.adres(id) : null) || {acik_adres: '', telefon: PROFIL?.telefon || ''};
  if (!ok()) return;
  const d = i || {baslik: '', kategori: '', aciklama: '', marka: '', durum: 'cok-iyi', gunluk: null, haftalik: null, aylik: null, depozito: 0, urun_degeri: null, ozellikler: {}, il: PROFIL?.sehir || '', ilce: '', mahalle: '', telefon: PROFIL?.telefon || '', telefon_goster: true, fotolar: [], aktif: true};
  const ilk = [...(d.fotolar || [])];
  let fotolar = [...ilk], yuklenen = 0, kaydedildi = false;
  const yeniYuklenen = new Set();
  const v = x => x == null ? '' : x;
  const o = d.ozellikler || {};
  const sec = (idx, liste, deger) => `<select id="${idx}"><option value="">Seç</option>${liste.map(x => `<option ${x === deger ? 'selected' : ''}>${e(x)}</option>`).join('')}</select>`;
  V.innerHTML = ust(i ? 'İlanı düzenle' : 'Yeni ilan') + `
  <form id="f" novalidate>
    <fieldset><legend>Fotoğraflar</legend>
      <div class="fotolar" id="fl"></div>
      <small class="kucuk">En fazla 10 fotoğraf. İlk fotoğraf kapak olur. Ürünü farklı açılardan, aydınlık ortamda çek; kıyafetlerde üzerinde ya da askıda tam boy fotoğraf ekle.</small>
    </fieldset>
    <fieldset><legend>Ürün bilgileri</legend>
      <label>İlan başlığı<input id="baslik" maxlength="80" required value="${e(d.baslik)}" placeholder="Ör. Aynasız fotoğraf makinesi"></label>
      <label>Kategori<select id="kategori" required><option value="">Seç</option>${KATEGORILER.map(k => `<option value="${k.id}" ${k.id === d.kategori ? 'selected' : ''}>${k.ad}</option>`).join('')}</select></label>
      <div class="iki" id="kiyafet" ${d.kategori === 'giyim' ? '' : 'hidden'}>
        <label>Kıyafet türü${sec('tur', KIYAFET.turler, o.tur)}</label>
        <label>Beden${sec('beden', KIYAFET.bedenler, o.beden)}</label>
        <label>Kimin için${sec('cinsiyet', KIYAFET.cinsiyetler, o.cinsiyet)}</label>
      </div>
      <div class="iki">
        <label>Marka / model <small>(isteğe bağlı)</small><input id="marka" maxlength="60" value="${e(d.marka)}"></label>
        <label>Ürün durumu<select id="durum">${DURUMLAR.map(x => `<option value="${x.id}" ${x.id === d.durum ? 'selected' : ''}>${x.ad}</option>`).join('')}</select></label>
      </div>
      <label>Açıklama<textarea id="aciklama" maxlength="3000" placeholder="Ürünün özellikleri, kutu içeriği, kullanım koşulları">${e(d.aciklama)}</textarea></label>
    </fieldset>
    <fieldset><legend>Fiyat</legend>
      <small class="kucuk">En az bir kira fiyatı gir. Boş bıraktığın süre için kiralama yapılmaz; kiracıya en uygun bileşim otomatik hesaplanır.</small>
      <div class="uc">
        <label class="para">Günlük<input id="gunluk" inputmode="decimal" value="${v(d.gunluk)}"></label>
        <label class="para">Haftalık<input id="haftalik" inputmode="decimal" value="${v(d.haftalik)}"></label>
        <label class="para">Aylık<input id="aylik" inputmode="decimal" value="${v(d.aylik)}"></label>
      </div>
      <label class="para">Depozito <small>(kiralama bitince iade edilir, yoksa 0)</small><input id="depozito" inputmode="decimal" value="${v(d.depozito)}"></label>
      <label class="para">Ürün değeri <small>(kayıp veya iade edilmemesi halinde sözleşmede istenecek tutar; güncel piyasa değerini yaz)</small><input id="urun_degeri" inputmode="decimal" required value="${v(d.urun_degeri)}"></label>
    </fieldset>
    <fieldset><legend>Adres</legend>
      <div class="iki">
        <label>İl<select id="ilS" required><option value="">Seç</option>${ILLER.map(x => `<option ${x === d.il ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>İlçe<input id="ilce" maxlength="40" required value="${e(d.ilce)}"></label>
      </div>
      <label>Mahalle<input id="mahalle" maxlength="60" value="${e(d.mahalle)}"></label>
      <label>Açık adres <small>(teslim adresi; yalnızca talebi onaylanan kiracı görür ve sözleşmeye yazılır)</small><textarea id="acik" maxlength="300" style="min-height:80px">${e(gizli.acik_adres)}</textarea></label>
    </fieldset>
    <fieldset><legend>İletişim</legend>
      <label>Telefon <small>(ilanda görünmez; yalnızca talebini onayladığın kiracı görür)</small><input id="telefon" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required value="${e(gizli.telefon || d.telefon)}" placeholder="05xx xxx xx xx"></label>
    </fieldset>
    <p class="hata" id="hata" role="alert"></p>
    <button class="btn ana" id="kaydet">${i ? 'Değişiklikleri kaydet' : 'İlanı yayınla'}</button>
    <p class="kucuk">İlan vererek <button type="button" class="link" id="sartlar">Kullanım Şartları</button>'nı kabul etmiş olursun. Yasaklı, çalıntı veya tehlikeli ürünler ilan edilemez.</p>
  </form>`;
  $('#sartlar').onclick = () => metinSayfa('sartlar');
  $('#kategori').onchange = ev => { $('#kiyafet').hidden = ev.target.value !== 'giyim'; };
  const fotoCiz = () => {
    $('#fl').innerHTML = fotolar.map((f, k) => `<div><img src="${e(f)}" alt="Fotoğraf ${k + 1}"><button type="button" class="x" data-sil="${k}" aria-label="Fotoğraf ${k + 1}'i kaldır">✕</button>${k ? `<button type="button" class="yap" data-kapak="${k}">Kapak yap</button>` : '<span class="kapak">Kapak</span>'}</div>`).join('')
      + Array.from({length: yuklenen}, () => '<div class="ekle"><span class="donen" aria-label="Yükleniyor"></span></div>').join('')
      + (fotolar.length + yuklenen < 10 ? `<label class="ekle">${ic(I.foto)}<span>${fotolar.length + yuklenen}/10</span><input type="file" id="dosya" accept="image/*" multiple aria-label="Fotoğraf ekle"></label>` : '');
    const inp = $('#dosya');
    if (inp) inp.onchange = async ev => {
      const dosyalar = [...ev.target.files].slice(0, 10 - fotolar.length - yuklenen);
      if (ev.target.files.length > dosyalar.length) toast('En fazla 10 fotoğraf ekleyebilirsin');
      yuklenen += dosyalar.length; fotoCiz();
      for (const f of dosyalar) {
        try { const u = await Api.fotoYukle(f); fotolar.push(u); yeniYuklenen.add(u); } catch (err) { toast('Fotoğraf yüklenemedi: ' + err.message); }
        yuklenen--; if ($('#fl')) fotoCiz();
      }
    };
  };
  $('#fl').onclick = ev => {
    const s = ev.target.closest('[data-sil]'), k = ev.target.closest('[data-kapak]');
    if (s) { const [x] = fotolar.splice(+s.dataset.sil, 1); if (yeniYuklenen.delete(x)) Api.fotoSil([x]); fotoCiz(); }
    if (k) { const [x] = fotolar.splice(+k.dataset.kapak, 1); fotolar.unshift(x); fotoCiz(); }
  };
  fotoCiz();
  // Kaydedilmeden çıkılırsa yeni yüklenen fotoğraflar depoda yetim kalmasın
  const ayrilinca = () => { if (!kaydedildi && yeniYuklenen.size) Api.fotoSil([...yeniYuklenen]); };
  const sayi = idx => sayiOku($('#' + idx).value);
  $('#f').onsubmit = ev => {
    ev.preventDefault();
    const h = m => { $('#hata').textContent = m; return false; };
    const giyim = $('#kategori').value === 'giyim';
    const r = {
      baslik: $('#baslik').value.trim(), kategori: $('#kategori').value, marka: $('#marka').value.trim(), durum: $('#durum').value,
      aciklama: $('#aciklama').value.trim(), gunluk: sayi('gunluk'), haftalik: sayi('haftalik'), aylik: sayi('aylik'), depozito: sayi('depozito') ?? 0,
      urun_degeri: sayi('urun_degeri'),
      ozellikler: giyim ? {tur: $('#tur').value, beden: $('#beden').value, cinsiyet: $('#cinsiyet').value} : {},
      il: $('#ilS').value, ilce: $('#ilce').value.trim(), mahalle: $('#mahalle').value.trim(),
      telefon: $('#telefon').value.trim(), telefon_goster: false, fotolar,
    };
    if (yuklenen) return h('Fotoğraflar yükleniyor, biraz bekle.');
    if (!fotolar.length) return h('En az bir fotoğraf ekle.');
    if (r.baslik.length < 3) return h('İlan başlığı en az 3 karakter olmalı.');
    if (telIceriyor(r.baslik) || telIceriyor(r.aciklama)) return h('İlan metnine telefon numarası yazma. Numaran, talebini onayladığın kiracıya otomatik görünür.');
    if (!r.kategori) return h('Kategori seç.');
    if (giyim && (!r.ozellikler.tur || !r.ozellikler.beden)) return h('Kıyafet türünü ve bedeni seç.');
    if ([r.gunluk, r.haftalik, r.aylik].some(x => x != null && (isNaN(x) || x <= 0))) return h('Kira fiyatlarını sıfırdan büyük bir sayı olarak gir.');
    if (isNaN(r.depozito) || r.depozito < 0) return h('Depozitoyu sayı olarak gir.');
    if (r.gunluk == null && r.haftalik == null && r.aylik == null) return h('En az bir kira fiyatı (günlük, haftalık veya aylık) gir.');
    if (r.urun_degeri == null || isNaN(r.urun_degeri) || r.urun_degeri <= 0) return h('Ürün değerini gir. Sözleşmede kayıp ve iade edilmeme durumu için kullanılır.');
    if (!r.il || !r.ilce) return h('İl ve ilçe gir.');
    if (r.telefon.replace(/\D/g, '').length < 10) return h('Geçerli bir telefon numarası gir.');
    h('');
    dene(async () => {
      const k = await Api.ilanKaydet(i ? {...i, ...r} : r, {acik_adres: $('#acik').value.trim(), telefon: r.telefon});
      kaydedildi = true;
      const atilan = ilk.filter(u => !fotolar.includes(u));
      if (atilan.length) Api.fotoSil(atilan);
      toast(i ? 'İlan güncellendi' : 'İlanın yayında!'); rozetler();
      yiginKur([{v: 'kesfet', p: {}}, {v: 'detay', p: {id: k.id}}]); yon = 'ileri'; ciz();
    }, $('#kaydet'));
  };
  ayrilis = ayrilinca;
};

// ---------- MESAJLAR
G.mesajlar = async () => {
  if (!ME) return girisGerek('Mesajlar');
  const ok = canli();
  const m = (await Api.tumMesajlar()).filter(x => !ENGEL.has(x.gonderen) && !ENGEL.has(x.alici));
  const o = okundu();
  const gruplar = new Map();
  for (const x of m) {
    const karsi = x.gonderen === ME ? x.alici : x.gonderen, k = x.ilan + '|' + karsi;
    if (!gruplar.has(k)) gruplar.set(k, {ilan: x.ilan, karsi, son: x, yeni: 0});
    if (yeniMi(x, o)) gruplar.get(k).yeni++;
  }
  const g = [...gruplar.values()];
  const [{liste: ilanlar}, kisiler] = await Promise.all([Api.ilanlar({idler: [...new Set(g.map(x => x.ilan))]}), Api.profiller([...new Set(g.map(x => x.karsi))])]);
  if (!ok()) return;
  V.innerHTML = ust('Mesajlar') + (g.length ? `<ul class="liste">${g.map(x => {
    const i = ilanlar.find(y => y.id === x.ilan), p = kisiler.find(y => y.id === x.karsi);
    return `<li><button class="satir" data-sohbet="${e(x.ilan)}|${e(x.karsi)}">
      <span class="mini">${i ? kapak(i) : ''}</span>
      <div><b>${e(p?.ad || 'Kullanıcı')}${x.yeni ? ` <span class="rozet">${x.yeni}</span>` : ''}</b><small>${e(i?.baslik || 'İlan kaldırılmış')}</small><small class="${x.yeni ? 'kalin' : ''}">${x.son.gonderen === ME ? 'Sen: ' : ''}${e(x.son.metin)}</small></div>
      <time>${saat(x.son.created_at)}</time></button></li>`;
  }).join('')}</ul>` : '<div class="bos"><b>Henüz mesajın yok</b>Bir ilana göz at ve ilan sahibine yaz.</div>');
  V.querySelectorAll('[data-sohbet]').forEach(b => b.onclick = () => { const [ilan, karsi] = b.dataset.sohbet.split('|'); git('sohbet', {ilan, karsi}); });
  rozetler();
};

G.sohbet = async ({ilan, karsi}) => {
  if (!ME) return girisGerek('Mesajlar');
  const ok = canli();
  const [[p], i] = await Promise.all([Api.profiller([karsi]), Api.ilan(ilan)]);
  if (!ok()) return;
  const engelli = ENGEL.has(karsi);
  V.innerHTML = `<header class="top line"><div class="bar"><button class="ib" data-geri aria-label="Geri">${ic(I.geri)}</button>
    <button class="satir" id="sIlan" style="padding:0;flex:1"><span class="mini" style="width:44px;height:44px">${i ? kapak(i) : ''}</span><div><b>${e(p?.ad || 'Kullanıcı')}</b><small>${e(i?.baslik || 'İlan kaldırılmış')}</small></div></button>
    <button class="ib" id="sMenu" aria-label="Diğer">${ic(I.menu)}</button></div></header>
    <div class="not" style="margin:10px 16px 0">Güvenliğin için ödemeyi ürünü görmeden yapma ve anlaşmaları burada yazılı tut; mesajlar sözleşmede delil olarak kabul edilir.</div>
    <div class="sohbet" id="liste"></div>
    ${engelli ? '<div class="not" style="margin:0 16px">Bu kullanıcıyı engelledin. Mesaj göndermek için engeli kaldır.</div>' : `<form class="yaz" id="yaz"><textarea id="metin" rows="1" maxlength="2000" placeholder="Mesaj yaz" aria-label="Mesaj"></textarea><button aria-label="Gönder">${ic(I.gonder)}</button></form>`}`;
  $('#sIlan').onclick = () => i ? git('detay', {id: ilan}) : git('kullanici', {id: karsi});
  $('#sMenu').onclick = () => {
    const s = ac(`<h2>${e(p?.ad || 'Kullanıcı')}</h2><ul class="menu" style="padding:0"><li><button id="mP">Profili gör</button></li><li><button id="mS">Kullanıcıyı şikâyet et</button></li><li><button id="mE" class="kirmizi">Kullanıcıyı engelle</button></li></ul>`);
    s.querySelector('#mP').onclick = () => { kapat(); git('kullanici', {id: karsi}); };
    s.querySelector('#mS').onclick = () => sikayetSayfa({ilan, kullanici: karsi});
    s.querySelector('#mE').onclick = () => engelleSor(karsi, p?.ad, () => sekme('mesajlar'));
  };
  let imza = '';
  const yukle = async () => {
    const m = await Api.mesajlar(ilan, karsi);
    if (!ok() || !$('#liste')) return;
    const yeni = m.length + '|' + (m[m.length - 1]?.id || '');
    if (yeni === imza) return;
    const altta = innerHeight + scrollY >= document.body.scrollHeight - 80 || !imza;
    imza = yeni;
    $('#liste').innerHTML = m.length ? m.map(x => `<div class="balon ${x.gonderen === ME ? 'ben' : ''}">${e(x.metin)}<time>${saat(x.created_at)}</time></div>`).join('')
      : `<div class="bos" style="padding:24px"><b>Sohbeti başlat</b>Müsaitlik, teslim yeri ve saatini sorabilirsin.</div>`;
    if (altta) window.scrollTo(0, document.body.scrollHeight);
    const son = m[m.length - 1];
    if (son) okunduYaz(sohbetKey(ilan, karsi), son.created_at);
  };
  await yukle();
  zaman = setInterval(() => { if (!document.hidden) yukle().catch(() => {}); }, 4000);
  if (engelli) return;
  const mt = $('#metin');
  mt.oninput = () => { mt.style.height = 'auto'; mt.style.height = Math.min(mt.scrollHeight, 120) + 'px'; };
  $('#yaz').onsubmit = ev => {
    ev.preventDefault();
    const metin = mt.value.trim(); if (!metin) return;
    dene(async () => { await Api.mesajGonder({ilan, alici: karsi, metin}); mt.value = ''; mt.style.height = ''; imza = ''; await yukle(); }, ev.submitter);
  };
};

// ---------- TALEPLER
const DURUM = {beklemede: 'Onay bekliyor', onaylandi: 'Onaylandı', teslim_edildi: 'Kiracıda', reddedildi: 'Reddedildi', iptal: 'İptal edildi', tamamlandi: 'Tamamlandı', gecti: 'Süresi geçti', gecikti: 'İade gecikti', teslim_beyan: 'Teslim onayı', iade_beyan: 'İade onayı'};
G.talepler = async ({sekme: s = 'gelen'} = {}) => {
  if (!ME) return girisGerek('Kiralamalar');
  const ok = canli();
  const t = await Api.talepler();
  const [{liste: ilanlar}, kisiler, yazdim] = await Promise.all([Api.ilanlar({idler: [...new Set(t.map(x => x.ilan).filter(Boolean))]}), Api.profiller([...new Set(t.flatMap(x => [x.kiraci, x.sahip]).filter(Boolean))]), Api.yazdiklarim()]);
  if (!ok()) return;
  const b = Api.bugun();
  const gelen = t.filter(x => x.sahip === ME), giden = t.filter(x => x.kiraci === ME);
  const liste = s === 'gelen' ? gelen : giden;
  const bekleyen = gelen.filter(x => x.durum === 'beklemede' && x.baslangic >= b).length;
  V.innerHTML = ust('Kiralamalar') + `
    <div class="seg" role="group"><button data-s="gelen" aria-pressed="${s === 'gelen'}">İlanlarıma gelen${bekleyen ? ` <span class="rozet">${bekleyen}</span>` : ''}</button><button data-s="giden" aria-pressed="${s === 'giden'}">Kiraladıklarım (${giden.length})</button></div>
    ${liste.length ? liste.map(x => talepKart(x, s, ilanlar.find(y => y.id === x.ilan), kisiler.find(y => y.id === (s === 'gelen' ? x.kiraci : x.sahip)), yazdim)).join('') : `<div class="bos"><b>${s === 'gelen' ? 'Henüz talep gelmedi' : 'Henüz talep göndermedin'}</b>${s === 'gelen' ? 'İlan verdiğinde kiralama talepleri burada görünür.' : 'Beğendiğin bir ilandan tarih seçip talep gönderebilirsin.'}</div>`}`;
  V.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { yigin[yigin.length - 1].p = {sekme: x.dataset.s}; ciz(); });
  V.querySelectorAll('[data-msj]').forEach(x => x.onclick = ev => { ev.stopPropagation(); const [ilan, karsi] = x.dataset.msj.split('|'); git('sohbet', {ilan, karsi}); });
  const bul = idx => t.find(x => x.id === idx);
  V.querySelectorAll('[data-soz]').forEach(x => x.onclick = () => sozlesmeGoster(bul(x.dataset.soz).sozlesme, 'Kiralama sözleşmesi'));
  V.querySelectorAll('[data-puan]').forEach(x => x.onclick = () => puanSayfa(bul(x.dataset.puan), kisiler.find(y => y.id === x.dataset.hedef)));
  V.querySelectorAll('[data-gecikme]').forEach(x => x.onclick = () => gecikmeSayfa(bul(x.dataset.gecikme), ilanlar.find(y => y.id === bul(x.dataset.gecikme).ilan), s));
  V.querySelectorAll('[data-t]').forEach(x => x.onclick = () => talepIslem(bul(x.dataset.t), x.dataset.d, ilanlar.find(y => y.id === bul(x.dataset.t).ilan), kisiler.find(y => y.id === bul(x.dataset.t).kiraci), x));
};
// Telefon yalnızca onaylanan kiralamada görünür; numara iki tarafın sözleşmesinden okunur
function karsiTel(x, s) {
  if (!x.sozlesme || !['onaylandi', 'teslim_edildi'].includes(x.durum)) return '';
  const tel = [...x.sozlesme.matchAll(/^Telefon: (.+)$/gm)].map(m => m[1].trim())[s === 'gelen' ? 1 : 0] || '';
  return tel.replace(/\D/g, '').length >= 10 ? tel : '';
}
// İlan metnine yazılan telefon numarasını yakala (05xx xxx xx xx, +90 5xx…)
const telIceriyor = m => /(?<!\d)(?:\+?90|0)?[\s().-]*5\d{2}[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/.test(m);
// Kiracının talep anında kabul ettiği şartlar (ilan sonradan değişse de geçerli olan bunlar)
const sartli = (x, i) => i && x?.sart ? {...i, depozito: x.sart.depozito, urun_degeri: x.sart.urun_degeri, marka: x.sart.marka ?? i.marka, durum: x.sart.durum ?? i.durum, sartGecikme: x.sart.gecikme} : i;
const gecikmeBedeli = i => i.sartGecikme ?? S.gecikme(i);
function talepKart(x, s, i, karsi, yazdim) {
  i = sartli(x, i);
  const tel = karsiTel(x, s);
  const b = Api.bugun();
  const gecti = x.durum === 'beklemede' && x.baslangic < b;
  // İki taraflı kayıt: veren taraf beyan eder, alan taraf onaylar (durumu yalnızca alan tarafın onayı değiştirir)
  const iki = Api.demo || 'teslim_beyan_at' in x;
  const teslimB = x.durum === 'onaylandi' && x.teslim_beyan_at, iadeB = x.durum === 'teslim_edildi' && x.iade_beyan_at;
  const acik = !iki || x.baslangic <= Api.gunEkle(b, 1);
  const gecikti = x.durum === 'teslim_edildi' && x.bitis < b && !iadeB;
  const d = gecti ? 'gecti' : gecikti ? 'gecikti' : teslimB ? 'teslim_beyan' : iadeB ? 'iade_beyan' : x.durum;
  const btn = [];
  if (s === 'gelen' && x.durum === 'beklemede' && !gecti) btn.push(`<button class="btn" data-d="reddedildi" data-t="${x.id}">Reddet</button>`, `<button class="btn ana" data-d="onaylandi" data-t="${x.id}">Onayla</button>`);
  if (s === 'gelen' && x.durum === 'onaylandi') btn.push(`<button class="btn kirmizi" data-d="iptal" data-t="${x.id}">İptal et</button>`);
  if (s === 'gelen' && x.durum === 'onaylandi' && iki && acik && !teslimB) btn.push(`<button class="btn ana" data-d="teslim_beyan" data-t="${x.id}">Ürünü teslim ettim</button>`);
  if (s === 'gelen' && x.durum === 'teslim_edildi') btn.push(`<button class="btn ana" data-d="tamamlandi" data-t="${x.id}">Ürünü geri aldım</button>`);
  if (s === 'giden' && ['beklemede', 'onaylandi'].includes(x.durum) && !teslimB) btn.push(`<button class="btn kirmizi" data-d="iptal" data-t="${x.id}">İptal et</button>`);
  if (s === 'giden' && x.durum === 'onaylandi' && acik) btn.push(`<button class="btn ana" data-d="teslim_edildi" data-t="${x.id}">Ürünü teslim aldım</button>`);
  if (s === 'giden' && x.durum === 'teslim_edildi' && iki && !iadeB) btn.push(`<button class="btn ana" data-d="iade_beyan" data-t="${x.id}">Ürünü iade ettim</button>`);
  if (x.durum === 'tamamlandi' && karsi && !yazdim.includes(x.id)) btn.push(`<button class="btn ana" data-puan="${x.id}" data-hedef="${e(karsi.id)}">★ Değerlendir</button>`);
  const kalan = x.durum === 'teslim_edildi' && !gecikti && !iadeB ? Api.gunSay(b, x.bitis) - 1 : null;
  const gecGun = gecikti ? Api.gunSay(x.bitis, b) - 1 : 0;
  let bilgi = '';
  if (x.durum === 'onaylandi') bilgi = s === 'gelen'
    ? `Ürünü verirken birlikte kontrol edin. ${iki ? 'Sen <b>“Ürünü teslim ettim”</b>e bas, kiracı' : 'Kiracı'} da <b>“Ürünü teslim aldım”</b> desin; sözleşmedeki teslim kaydı kiracının onayıyla kesinleşir.`
    : 'Ürünü teslim alırken birlikte kontrol edin ve fotoğraflayın. Eksik veya kusur varsa önce mesajla bildir, sonra <b>“Ürünü teslim aldım”</b>a bas.';
  if (x.durum === 'onaylandi' && !acik) bilgi = `Teslim düğmesi <b>${tarih(Api.gunEkle(x.baslangic, -1))}</b> günü açılır.`;
  if (teslimB) bilgi = s === 'gelen'
    ? '<b>Kiracının onayı bekleniyor.</b> Teslim ettiğini bildirdin; kiracı “Ürünü teslim aldım”a basınca kesinleşir.'
    : '<b>İlan sahibi ürünü teslim ettiğini bildirdi.</b> Ürünü kontrol ettiysen “Ürünü teslim aldım”a bas. Almadıysan ilan sahibine yaz.';
  if (iadeB) bilgi = s === 'gelen'
    ? `<b>Kiracı ürünü iade ettiğini bildirdi.</b> Ürünü kontrol edip “Ürünü geri aldım”a bas. Almadıysan kiracıya yaz.${x.bitis < b ? ` <button class="link" data-gecikme="${x.id}">Almadım, ne yapmalıyım?</button>` : ''}`
    : '<b>İlan sahibinin onayı bekleniyor.</b> İade ettiğini bildirdin; ilan sahibi “Ürünü geri aldım”a basınca kiralama tamamlanır.';
  const kayit = [x.teslim_beyan_at && `Teslim ettim (ilan sahibi): ${tamSaat(x.teslim_beyan_at)}`, x.teslim_at && `Teslim aldım (kiracı): ${tamSaat(x.teslim_at)}`,
    x.iade_beyan_at && `İade ettim (kiracı): ${tamSaat(x.iade_beyan_at)}`, x.iade_at && `Geri aldım (ilan sahibi): ${tamSaat(x.iade_at)}`].filter(Boolean);
  if (kalan === 0) bilgi = '<b>İade günü bugün.</b>';
  else if (kalan === 1) bilgi = '<b>İade günü yarın.</b>';
  if (gecikti) bilgi = `<b>İade ${gecGun} gün gecikti.</b> ${i ? `Sözleşmeye göre geciken her gün için ${para(gecikmeBedeli(i))} gecikme bedeli işler.` : ''} <button class="link" data-gecikme="${x.id}">${s === 'gelen' ? 'Ne yapmalıyım?' : 'Ayrıntılar'}</button>`;
  return `<div class="talep ${gecikti ? 'kirmizi-cerceve' : ''}">
    <button class="satir" ${i ? `data-ilan="${e(x.ilan)}"` : ''} style="padding:0"><span class="mini">${i ? kapak(i) : ''}</span><div><b>${e(i?.baslik || 'İlan kaldırılmış')}</b><small>${tarih(x.baslangic)} – ${tarih(x.bitis)} · ${Api.gunSay(x.baslangic, x.bitis)} gün</small><small>${para(x.tutar)}${i && +i.depozito ? ' + depozito ' + para(i.depozito) : ''}</small></div><span class="durum d-${d}">${DURUM[d]}</span></button>
    <div class="kisi"><span class="avatar" style="width:36px;height:36px;font-size:15px">${basHarf(karsi?.ad)}</span><div><b>${e(karsi?.ad || 'Silinmiş kullanıcı')}</b><small>${s === 'gelen' ? 'Kiracı' : 'İlan sahibi'}</small></div>
      ${karsi && x.ilan ? `<button class="btn cizgi" data-msj="${e(x.ilan)}|${e(karsi.id)}" style="min-height:40px">${ic(I.mesaj)}Mesaj</button>` : ''}</div>
    ${tel ? `<a class="btn cizgi" href="tel:${e(tel.replace(/[^\d+]/g, ''))}">${ic(I.tel)}${e(tel)}</a>` : ''}
    ${x.notu ? `<div class="not">“${e(x.notu)}”</div>` : ''}
    ${bilgi ? `<div class="not ${gecikti ? 'uyari' : ''}">${bilgi}</div>` : ''}
    ${x.sozlesme ? `<button class="sozlesme-btn" data-soz="${x.id}">${ic(I.belge)}<span><b>Kiralama sözleşmesi</b><small>No ${e(x.id.replace(/-/g, '').slice(0, 8).toUpperCase())}</small></span></button>` : ''}
    ${kayit.length ? `<p class="kucuk">${kayit.join('<br>')}</p>` : ''}
    ${btn.length ? `<div class="row">${btn.join('')}</div>` : ''}
  </div>`;
}
function talepIslem(t, d, i, kiraci, btn) {
  i = sartli(t, i);
  const bitti = async () => { await (d === 'teslim_beyan' || d === 'iade_beyan' ? Api.talepBeyan(t.id, d) : Api.talepDurum(t.id, d)); toast({teslim_beyan: 'Kiracıya bildirildi', iade_beyan: 'İlan sahibine bildirildi'}[d] || DURUM[d]); rozetler(); ciz(); };
  if (d === 'onaylandi') {
    if (i && i.urun_degeri == null) return onayla('Ürün değeri eksik', 'Sözleşme hazırlanabilmesi için önce ilanına ürün değerini eklemelisin.', 'İlanı düzenle', async () => git('ilanver', {id: i.id}));
    const s = ac(`<h2>Talebi onayla</h2>
      <p>Onayladığında kiracı açık adresini ve telefonunu görür, bu tarihler başka taleplere kapanır ve iki tarafın bilgileriyle kiralama sözleşmesi oluşur. Aynı tarihlerdeki diğer bekleyen talepler otomatik reddedilir.</p>
      <form id="of" novalidate>${kimlikAlanlari()}
      <label class="onay"><input type="checkbox" id="oSoz"><span><button type="button" class="link" id="oOnizle">Kiralama sözleşmesini</button> okudum ve kiraya veren olarak kabul ediyorum.</span></label>
      <p class="hata" id="oh" role="alert"></p>
      <div class="row"><button type="button" class="btn" id="oVaz">Vazgeç</button><button class="btn ana" id="oOk">Onayla</button></div></form>`);
    const hy = m => { s.querySelector('#oh').textContent = m; };
    s.querySelector('#oVaz').onclick = kapat;
    s.querySelector('#oOnizle').onclick = () => {
      const tel = s.querySelector('#kTel')?.value.trim(), ad = s.querySelector('#kAdres')?.value.trim();
      if (!i) return toast('İlan artık mevcut değil');
      sozlesmeGoster(S.onizle({ilan: i, adres: null, sahip: {...PROFIL, ...(tel ? {telefon: tel} : {}), ...(ad ? {adres: ad} : {})}, kiraci: kiraci ? {ad: kiraci.ad} : null, baslangic: t.baslangic, bitis: t.bitis, gun: Api.gunSay(t.baslangic, t.bitis), tutar: t.tutar}), 'Sözleşme önizlemesi', true);
    };
    s.querySelector('#of').onsubmit = ev => {
      ev.preventDefault();
      if (!s.querySelector('#oSoz').checked) return hy('Onaylamak için sözleşmeyi kabul etmelisin.');
      dene(async () => { if (!await kimlikKaydet(s, hy)) return; await bitti(); kapat(); }, s.querySelector('#oOk'));
    };
    return;
  }
  if (d === 'teslim_beyan') return onayla('Ürünü teslim ettin mi?', 'Ürünü kiracıya verdiğini bildiriyorsun. Kiracıya haber gider; teslim, kiracı “Ürünü teslim aldım” deyince kesinleşir. Ürünün o anki halini fotoğraflamayı unutma.', 'Evet, teslim ettim', bitti);
  if (d === 'iade_beyan') return onayla('Ürünü iade ettin mi?', 'Ürünü ilan sahibine geri verdiğini bildiriyorsun. İlan sahibine haber gider; kiralama, o “Ürünü geri aldım” deyince tamamlanır. Ürünün o anki halini fotoğraflamayı unutma.', 'Evet, iade ettim', bitti);
  if (d === 'teslim_edildi') return onayla('Ürünü teslim aldın mı?', 'Ürünü çalışır, eksiksiz ve ilandaki durumda teslim aldığını onaylıyorsun (sözleşme madde 5.2). Eksik veya kusur varsa önce mesajla bildir. İade tarihi: ' + tarih(t.bitis) + '.', 'Evet, teslim aldım', bitti);
  if (d === 'tamamlandi') return onayla('Ürünü geri aldın mı?', 'Ürünün eksiksiz iade edildiğini onaylıyorsun; kiralama tamamlanır. Güvence bedelini (depozito) kiracıya iade etmeyi unutma. Bir hasar varsa onaylamadan önce kiracıya mesajla yazılı olarak bildir.', 'Evet, geri aldım', bitti);
  if (d === 'iptal') return onayla('Kiralama iptal edilsin mi?', t.durum === 'onaylandi' ? 'Onaylanmış kiralamayı iptal ediyorsun. Karşı tarafa mesajla nedenini bildir.' : 'Talebin geri çekilecek.', 'İptal et', bitti);
  dene(bitti, btn);
}
function gecikmeSayfa(t, i, s) {
  i = sartli(t, i);
  const gecGun = Api.gunSay(t.bitis, Api.bugun()) - 1, gb = i ? gecikmeBedeli(i) : null;
  const ozet = `<div class="not uyari"><b>İade ${gecGun} gün gecikti.</b>${gb ? ` Biriken gecikme bedeli: ${para(Math.min(gb * gecGun, +i.urun_degeri || Infinity))} (${para(gb)} / gün, en fazla ürün değeri kadar).` : ''}</div>`;
  if (s === 'giden') {
    const x = ac(`<h2>İade gecikti</h2>${ozet}<p>Ürünü bir an önce ilan sahibine iade et. Sözleşmeye göre geciken her gün için gecikme bedeli işler; 7 gün içinde iade edilmeyen ürün için ürün değeri istenebilir ve yasal yollara başvurulabilir.</p>
      <div class="row"><button class="btn" id="gS">Sözleşmeyi gör</button><button class="btn ana" id="gM">İlan sahibine yaz</button></div>`);
    x.querySelector('#gS').onclick = () => sozlesmeGoster(t.sozlesme);
    x.querySelector('#gM').onclick = () => { kapat(); git('sohbet', {ilan: t.ilan, karsi: t.sahip}); };
    return;
  }
  const x = ac(`<h2>Ürün iade edilmedi</h2>${ozet}
    <ol class="adimlar">
      <li><b>Yazılı iade çağrısı yap.</b> Aşağıdaki düğme kiracıya sözleşmeye dayanan bir iade çağrısı gönderir (madde 7.3). Telefonla da ulaş.</li>
      <li><b>Kayıtları sakla.</b> Sözleşmeyi paylaş/kaydet; mesajlar, teslim zamanı ve fotoğraflar delil olarak kullanılabilir.</li>
      <li><b>7 gün içinde iade edilmezse</b> ürün değeri (${i ? para(i.urun_degeri) : 'sözleşmedeki tutar'}), işlemiş kira ve gecikme bedelini isteyebilir, önce depozitodan mahsup edebilirsin.</li>
      <li><b>Yasal yollar.</b> Ürünün iade edilmemesi güveni kötüye kullanma suçu (TCK 155) olabilir: sözleşmeyle birlikte en yakın karakola veya Cumhuriyet Başsavcılığına şikâyette bulunabilirsin. Alacağın için bir avukattan destek alarak icra takibi başlatabilirsin.</li>
      <li><b>Bize bildir.</b> Kullanıcıyı şikâyet et; hesabı incelenir ve gerekirse kapatılır.</li>
    </ol>
    <div class="row"><button class="btn" id="gS">Sözleşme</button><button class="btn" id="gK">Şikâyet et</button></div>
    <button class="btn ana" id="gC">İade çağrısı gönder</button>`);
  x.querySelector('#gS').onclick = () => sozlesmeGoster(t.sozlesme);
  x.querySelector('#gK').onclick = () => sikayetSayfa({ilan: t.ilan, kullanici: t.kiraci});
  x.querySelector('#gC').onclick = ev => dene(async () => {
    const no = t.id.replace(/-/g, '').slice(0, 8).toUpperCase();
    await Api.mesajGonder({ilan: t.ilan, alici: t.kiraci, metin: `İADE ÇAĞRISI – Sözleşme no ${no}\n${tarih(t.bitis)} tarihinde iade edilmesi gereken "${i?.baslik || 'ürün'}" ${gecGun} gündür iade edilmedi. Sözleşmenin 7.2. maddesi uyarınca geciken her gün için ${gb ? para(gb) : 'gecikme bedeli'} işlemektedir. Ürünü en geç 7 gün içinde iade etmeni rica ederim; aksi halde sözleşmenin 8. maddesi uyarınca ürün değerini talep edecek ve yasal yollara başvuracağım.`});
    toast('İade çağrısı gönderildi'); kapat();
  }, ev.currentTarget);
}
function puanSayfa(t, karsi) {
  const kiraci = t.kiraci === ME, puan = {kisi: 0, urun: 0};
  const satir = (k, baslik) => `<div class="puan-satir"><b>${baslik}</b><div class="yildizlar" role="radiogroup" aria-label="${baslik}" data-grup="${k}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n} yıldız" data-y="${n}">★</button>`).join('')}</div></div>`;
  const s = ac(`<h2>Kiralamayı değerlendir</h2><p class="kucuk">Puanın ve yorumun adınla birlikte herkese açık görünür; ${e(karsi?.ad || 'karşı taraf')} yorumuna herkese açık yanıt verebilir.</p><form id="pf" novalidate>
    ${kiraci ? satir('urun', 'Ürün ilandaki gibi miydi?') : ''}
    ${satir('kisi', kiraci ? `İlan sahibi (${e(karsi?.ad || 'Kullanıcı')})` : `Kiracı (${e(karsi?.ad || 'Kullanıcı')})`)}
    <label>Yorum <small>(isteğe bağlı, herkese açık)</small><textarea id="py" maxlength="500" placeholder="${kiraci ? 'Ürünün durumu, teslim ve iletişim nasıldı?' : 'Ürünü zamanında ve sağlam iade etti mi?'}"></textarea></label>
    <p class="hata" id="ph" role="alert"></p><button class="btn ana" id="pg">Gönder</button></form>`);
  s.querySelectorAll('[data-grup]').forEach(g => g.querySelectorAll('[data-y]').forEach(b => b.onclick = () => {
    const v = puan[g.dataset.grup] = +b.dataset.y;
    g.querySelectorAll('[data-y]').forEach(x => { x.classList.toggle('on', +x.dataset.y <= v); x.setAttribute('aria-checked', +x.dataset.y === v); });
  }));
  s.querySelector('#pf').onsubmit = ev => {
    ev.preventDefault();
    if ((kiraci && !puan.urun) || !puan.kisi) { s.querySelector('#ph').textContent = kiraci ? 'Ürüne ve ilan sahibine puan ver.' : 'Puan seç.'; return; }
    dene(async () => { await Api.degerlendir({talep: t.id, puan: puan.kisi, urunPuan: kiraci ? puan.urun : null, yorum: s.querySelector('#py').value.trim()}); kapat(); toast('Teşekkürler! Değerlendirmen yayınlandı.'); ciz(); }, s.querySelector('#pg'));
  };
}

// ---------- PROFİL
G.profil = async p => {
  if (!ME) return G.giris(p || {});
  const ok = canli();
  const [yorum, hd] = await Promise.all([Api.degerlendirmeler(ME), Api.hesapDurumu().catch(() => HESAP)]);
  if (!ok()) return;
  HESAP = hd || {}; rozetler();
  const eksik = !Api.profilTamam(PROFIL);
  const bekleyen = (HESAP.acik_sikayet || 0) + (HESAP.acik_destek || 0);
  V.innerHTML = ust('Profil') + `
    <div class="profil"><span class="avatar">${basHarf(PROFIL?.ad)}</span><div><h2>${e(PROFIL?.ad || 'Kullanıcı')}</h2><small>${e([PROFIL?.sehir, PROFIL?.telefon].filter(Boolean).join(' · '))}</small>${yildiz(ortalama(yorum), yorum.length)}</div></div>
    ${Api.demo ? '<p class="demo" style="margin-top:8px">Demo modu: veriler yalnızca bu cihazda.</p>' : ''}
    ${duyuru()}
    ${HESAP.askida ? `<div class="not uyari"><b>Hesabın askıya alındı.</b> İlan veremez, mesaj ve kiralama talebi gönderemezsin.${HESAP.askida_neden ? `<br>Neden: ${e(HESAP.askida_neden)}` : ''}<br><button class="link" data-git="destek">Bize yaz</button></div>` : ''}
    ${eksik ? '<button class="not uyari tam" id="eksik"><b>Sözleşme bilgilerin eksik.</b> Kiralama yapabilmek için telefonunu ve adresini ekle ›</button>' : ''}
    <ul class="menu">
      ${HESAP.yonetici ? `<li><button data-git="yonetim"><b>Yönetim</b> <span class="sag">${bekleyen ? `<span class="rozet">${bekleyen}</span>` : ''}</span></button></li>` : ''}
      <li><button data-git="ilanlarim">İlanlarım</button></li>
      <li><button data-git="favoriler">Favorilerim</button></li>
      <li><button data-kul>Herkese açık profilim ve değerlendirmeler <span class="sag">${yorum.length ? '★ ' + ortalama(yorum).toLocaleString('tr-TR', {maximumFractionDigits: 1}) : ''}</span></button></li>
      <li><button data-git="duzenle">Profil ve sözleşme bilgilerim</button></li>
      <li><button id="bildirimBtn">Bildirimler <span class="sag" id="bildirimDurum"></span></button></li>
      <li><button data-git="engeller">Engellenen kullanıcılar</button></li>
      <li><button data-metin="destek">Yardım ve güvenli kiralama</button></li>
      <li><button data-git="destek">Bize yaz / destek taleplerim</button></li>
      <li><button data-git="sifre">Şifremi değiştir</button></li>
      <li><button id="verilerim">Verilerimi indir (KVKK)</button></li>
      <li><button data-metin="sartlar">Kullanım şartları</button></li>
      <li><button data-metin="gizlilik">Gizlilik politikası ve KVKK</button></li>
      <li><button id="cikis">Çıkış yap</button></li>
      <li><button id="hesapSil" class="kirmizi">Hesabımı sil</button></li>
    </ul>`;
  $('#eksik')?.addEventListener('click', () => git('duzenle'));
  $('#bildirimBtn').onclick = bildirimSayfa; bildirimEtiketi();
  $('#verilerim').onclick = ev => dene(async () => {
    const v = await Api.verilerim(), ad = `kirala-gitsin-verilerim-${Api.bugun()}.json`;
    const blob = new Blob([JSON.stringify(v, null, 2)], {type: 'application/json'});
    const dosya = typeof File === 'function' ? new File([blob], ad, {type: 'application/json'}) : null;
    if (dosya && navigator.canShare?.({files: [dosya]})) { try { await navigator.share({files: [dosya], title: 'Kirala Gitsin verilerim'}); } catch {} return; }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), {href: url, download: ad});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Verilerin indirildi');
  }, ev.currentTarget);
  V.querySelector('[data-kul]').onclick = () => git('kullanici', {id: ME});
  V.querySelectorAll('[data-git]').forEach(b => b.onclick = () => git(b.dataset.git));
  V.querySelectorAll('[data-metin]').forEach(b => b.onclick = () => metinSayfa(b.dataset.metin));
  $('#cikis').onclick = ev => dene(async () => { await bildirimCikis(); await Api.cikis(); await oturumYukle(); toast('Çıkış yapıldı'); sekme('kesfet'); }, ev.currentTarget);
  $('#hesapSil').onclick = () => onayla('Hesabın silinsin mi?', 'Hesabın, ilanların, fotoğrafların, mesajların ve taleplerin kalıcı olarak silinir. Tamamlanmış kiralamaların sözleşmeleri karşı tarafta saklanmaya devam eder. Devam eden bir kiralaman varsa önce tamamlanmalıdır. Bu işlem geri alınamaz.', 'Hesabımı kalıcı olarak sil', async () => {
    await Api.hesapSil(); yerel.yaz(BTOKEN, null); await oturumYukle(); toast('Hesabın silindi'); sekme('kesfet');
  });
};
// ---------- YÖNETİM (yalnızca yöneticiler; yetki veritabanında da denetlenir)
G.yonetim = async ({sekme: sk = 'acik'} = {}) => {
  if (!ME) return girisGerek('Yönetim');
  const ok = canli();
  let veri;
  try { veri = sk === 'destek' ? [await Api.yonetimDestek(true), await Api.yonetimDestek(false)] : await Api.yonetimSikayetler(sk === 'acik'); }
  catch (err) { if (!ok()) return; V.innerHTML = ust('Yönetim') + `<div class="bos"><b>Erişim yok</b>${e(err.message)}</div>`; return; }
  if (!ok()) return;
  const sekmeler = [['acik', 'Açık şikâyetler', HESAP.acik_sikayet], ['kapali', 'Kapananlar'], ['destek', 'Destek', HESAP.acik_destek]];
  const ust2 = `<div class="seg" role="group">${sekmeler.map(([k, ad, n]) => `<button aria-pressed="${k === sk}" data-ysekme="${k}">${ad}${n ? ` <span class="rozet">${n}</span>` : ''}</button>`).join('')}</div>`;
  const kisiBtn = (id, ad, askida) => id ? `<button class="link" data-kisi="${e(id)}">${e(ad || 'Kullanıcı')}</button>${askida ? ' <span class="etiket kirmizi">Askıda</span>' : ''}` : '<span class="soluk">silinmiş</span>';
  let govde;
  if (sk === 'destek') {
    const [acik, kapali] = veri, hepsi = [...acik, ...kapali];
    const kartD = d => `<div class="kutu destek-kart">
      <div class="satir-ara"><b>${e(d.konu)}</b><span class="etiket ${d.durum === 'acik' ? '' : 'yesil'}">${d.durum === 'acik' ? 'Bekliyor' : 'Yanıtlandı'}</span></div>
      <small>${saat(d.created_at)} · ${d.kullanici ? kisiBtn(d.kullanici, d.kullanici_ad) : 'Üye değil'}${d.eposta ? ` · <a href="mailto:${e(d.eposta)}?subject=${encodeURIComponent('Kirala Gitsin destek: ' + d.konu)}">${e(d.eposta)}</a>` : ''}</small>
      <p class="aciklama">${e(d.mesaj)}</p>
      ${d.yanit ? `<div class="yanit"><b>Yanıt${d.yanitlayan_ad ? ' – ' + e(d.yanitlayan_ad) : ''}</b><p>${e(d.yanit)}</p></div>` : ''}
      ${d.kullanici ? `<button class="btn cizgi" data-dyanit="${e(d.id)}">${d.yanit ? 'Yanıtı düzenle' : 'Yanıtla'}</button>` : '<p class="kucuk">Üye olmayan kişiye e-postayla yanıt ver, sonra "Yanıtlandı" olarak işaretle.</p><button class="btn cizgi" data-dyanit="' + e(d.id) + '">Yanıtlandı olarak işaretle</button>'}</div>`;
    govde = hepsi.length ? hepsi.map(kartD).join('') : '<div class="bos"><b>Destek mesajı yok</b></div>';
    V.innerHTML = ust('Yönetim') + ust2 + `<div class="icerik">${govde}</div>`;
    V.querySelectorAll('[data-dyanit]').forEach(b => b.onclick = () => {
      const d = hepsi.find(x => x.id === b.dataset.dyanit);
      const s = ac(`<h2>${e(d.konu)}</h2><p class="aciklama">${e(d.mesaj)}</p><form id="yf" novalidate>
        <label>Yanıt <small>${d.kullanici ? '(kullanıcıya bildirim olarak gider)' : '(kayıt için kısa not)'}</small><textarea id="yt" maxlength="3000">${e(d.yanit || (d.kullanici ? '' : 'E-postayla yanıtlandı.'))}</textarea></label>
        <p class="hata" id="yh" role="alert"></p><button class="btn ana" id="yg">Kaydet</button></form>`);
      s.querySelector('#yf').onsubmit = ev => { ev.preventDefault(); const v = s.querySelector('#yt').value.trim(); if (v.length < 2) { s.querySelector('#yh').textContent = 'Yanıtı yaz.'; return; }
        dene(async () => { await Api.yonetimDestekYanit(d.id, v); kapat(); toast('Kaydedildi'); HESAP = await Api.hesapDurumu(); rozetler(); ciz(); }, s.querySelector('#yg')); };
    });
  } else {
    const kartS = k => `<div class="kutu sikayet-kart">
      <div class="satir-ara"><b>${e(k.neden)}</b><small>${saat(k.created_at)}</small></div>
      <small>Bildiren: ${kisiBtn(k.sikayet_eden, k.sikayet_eden_ad)}</small>
      ${k.aciklama ? `<p class="aciklama">${e(k.aciklama)}</p>` : ''}
      ${k.ilan ? `<button class="kisi satir" data-ilan="${e(k.ilan)}" style="padding:0">${k.ilan_foto ? `<img class="mini" src="${e(k.ilan_foto)}" alt="">` : ''}<div><b>${e(k.ilan_baslik || 'İlan')}</b><small>${k.ilan_kaldirildi ? 'Kaldırıldı' : k.ilan_aktif ? 'Yayında' : 'Yayında değil'}</small></div></button>` : k.ilan_baslik ? `<small>İlan: ${e(k.ilan_baslik)} (silinmiş)</small>` : ''}
      ${k.kullanici ? `<small>Şikâyet edilen: ${kisiBtn(k.kullanici, k.kullanici_ad, k.kullanici_askida)}</small>` : ''}
      ${k.durum === 'acik' ? `<button class="btn ana" data-karar="${e(k.id)}">Karar ver</button>` : `<div class="yanit"><b>${k.durum === 'cozuldu' ? 'Geçerli bulundu' : 'Geçersiz sayıldı'}${k.karar_veren_ad ? ' – ' + e(k.karar_veren_ad) : ''} · ${saat(k.karar_at)}</b>${k.karar ? `<p>${e(k.karar)}</p>` : ''}</div>
        <div class="row">${k.kullanici && k.kullanici_askida ? `<button class="btn cizgi" data-askikaldir="${e(k.kullanici)}">Askıyı kaldır</button>` : ''}${k.ilan && k.ilan_kaldirildi ? `<button class="btn cizgi" data-ilangeri="${e(k.ilan)}">İlanı geri al</button>` : ''}</div>`}</div>`;
    govde = veri.length ? veri.map(kartS).join('') : `<div class="bos"><b>${sk === 'acik' ? 'Açık şikâyet yok' : 'Kapanan şikâyet yok'}</b>${sk === 'acik' ? 'Yeni şikâyet gelince bildirim alırsın.' : ''}</div>`;
    V.innerHTML = ust('Yönetim') + ust2 + `<div class="icerik">${govde}</div>`;
    V.querySelectorAll('[data-karar]').forEach(b => b.onclick = () => kararSayfa(veri.find(x => x.id === b.dataset.karar)));
    V.querySelectorAll('[data-askikaldir]').forEach(b => b.onclick = () => onayla('Askı kaldırılsın mı?', 'Kullanıcı yeniden ilan verebilir, mesaj ve talep gönderebilir. İlanları kendisi yeniden yayına almalı.', 'Askıyı kaldır', async () => { await Api.yonetimAskidanAl(b.dataset.askikaldir); toast('Askı kaldırıldı'); ciz(); }));
    V.querySelectorAll('[data-ilangeri]').forEach(b => b.onclick = () => onayla('İlan geri alınsın mı?', 'İlan "kaldırıldı" durumundan çıkar. Sahibi isterse yeniden yayına alabilir.', 'Geri al', async () => { await Api.yonetimIlanGeriAl(b.dataset.ilangeri); toast('İlan geri alındı'); ciz(); }));
  }
  V.querySelectorAll('[data-ysekme]').forEach(b => b.onclick = () => { yigin[yigin.length - 1].p = {sekme: b.dataset.ysekme}; ciz(); });
};
function kararSayfa(k) {
  if (!k) return;
  const s = ac(`<h2>Karar: ${e(k.neden)}</h2>${k.aciklama ? `<p class="aciklama">${e(k.aciklama)}</p>` : ''}<form id="kf" novalidate>
    <fieldset><label class="onay"><input type="radio" name="g" value="1" checked>Geçerli – kurallara aykırı</label><label class="onay"><input type="radio" name="g" value="0">Geçersiz – işlem gerekmiyor</label></fieldset>
    <div id="kIslem">
      ${k.ilan && !k.ilan_kaldirildi ? `<label class="onay"><input type="checkbox" id="kIlan">İlanı kaldır (“${e(k.ilan_baslik || 'İlan')}”)</label>` : ''}
      ${k.kullanici && !k.kullanici_askida ? `<label class="onay"><input type="checkbox" id="kAski">${e(k.kullanici_ad || 'Kullanıcıyı')} askıya al (tüm ilanları yayından kalkar, bekleyen talepleri iptal olur)</label>` : ''}
    </div>
    <label>Karar notu <small>(kaldırma/askıya almada kullanıcıya neden olarak gösterilir)</small><textarea id="kn" maxlength="500"></textarea></label>
    <p class="hata" id="kh" role="alert"></p><button class="btn ana" id="kg">Kararı kaydet</button></form>`);
  const g = () => s.querySelector('input[name=g]:checked').value === '1';
  s.querySelectorAll('input[name=g]').forEach(r => r.onchange = () => { s.querySelector('#kIslem').hidden = !g(); });
  s.querySelector('#kf').onsubmit = ev => {
    ev.preventDefault();
    const gecerli = g(), ilanKaldir = gecerli && !!s.querySelector('#kIlan')?.checked, askiyaAl = gecerli && !!s.querySelector('#kAski')?.checked;
    const karar = s.querySelector('#kn').value.trim();
    if ((ilanKaldir || askiyaAl) && karar.length < 5) { s.querySelector('#kh').textContent = 'Kullanıcıya gösterilecek nedeni yaz (en az 5 karakter).'; return; }
    dene(async () => { await Api.yonetimKarar({id: k.id, gecerli, karar, ilanKaldir, askiyaAl}); kapat(); toast('Karar kaydedildi'); HESAP = await Api.hesapDurumu(); rozetler(); ciz(); }, s.querySelector('#kg'));
  };
}

// ---------- DESTEK
G.destek = async () => {
  const ok = canli();
  const liste = ME ? await Api.desteklerim() : [];
  if (!ok()) return;
  V.innerHTML = ust('Bize yaz') + `<div class="icerik">
    <form id="df" novalidate>
      <label>Konu<input id="dk" maxlength="120" placeholder="Örn. Ürün iade edilmedi"></label>
      <label>Mesajın<textarea id="dm" maxlength="3000" placeholder="Ne oldu? İlgili ilan ya da kiralama varsa adını yaz."></textarea></label>
      ${ME ? '' : '<label>E-posta adresin<input id="de" type="email" inputmode="email" autocomplete="email" maxlength="200"></label>'}
      <p class="hata" id="dh" role="alert"></p>
      <button class="btn ana tam" id="dg">Gönder</button>
      <p class="kucuk">Yanıtımızı ${ME ? 'burada görürsün ve bildirim olarak alırsın' : 'e-posta ile göndeririz'}. Acil bir güvenlik durumunda önce 112'yi ara.</p>
    </form>
    ${ME ? `<h2 style="margin-top:8px">Destek taleplerim</h2>${liste.length ? liste.map(d => `<div class="kutu destek-kart">
      <div class="satir-ara"><b>${e(d.konu)}</b><span class="etiket ${d.durum === 'acik' ? '' : 'yesil'}">${d.durum === 'acik' ? 'Bekliyor' : 'Yanıtlandı'}</span></div>
      <small>${saat(d.created_at)}</small><p class="aciklama">${e(d.mesaj)}</p>
      ${d.yanit ? `<div class="yanit"><b>Kirala Gitsin destek</b><p>${e(d.yanit)}</p></div>` : ''}</div>`).join('') : '<p class="soluk">Henüz destek talebin yok.</p>'}` : ''}
  </div>`;
  $('#df').onsubmit = ev => {
    ev.preventDefault();
    const konu = $('#dk').value.trim(), mesaj = $('#dm').value.trim(), eposta = $('#de')?.value.trim() || '';
    const h = $('#dh');
    if (konu.length < 2) { h.textContent = 'Konu yaz.'; return; }
    if (mesaj.length < 10) { h.textContent = 'Mesajını biraz daha ayrıntılı yaz.'; return; }
    if (!ME && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(eposta)) { h.textContent = 'Geçerli bir e-posta adresi yaz.'; return; }
    dene(async () => { await Api.destekGonder({konu, mesaj, eposta}); toast('Mesajın bize ulaştı. Teşekkürler!'); ciz(); }, $('#dg'));
  };
};
G.sifre = async () => {
  if (!ME) return girisGerek('Şifremi değiştir');
  V.innerHTML = ust('Şifremi değiştir') + `<div class="icerik"><form id="sf2" novalidate>
    <label>Yeni şifre<input id="s1" type="password" autocomplete="new-password" minlength="8" maxlength="72"></label>
    <label>Yeni şifre (tekrar)<input id="s2" type="password" autocomplete="new-password" minlength="8" maxlength="72"></label>
    <p class="kucuk">En az 8 karakter; harf ve rakam içersin.</p>
    <p class="hata" id="sh" role="alert"></p><button class="btn ana tam" id="sg2">Şifreyi değiştir</button></form></div>`;
  $('#sf2').onsubmit = ev => {
    ev.preventDefault();
    const a = $('#s1').value, b = $('#s2').value, h = $('#sh');
    if (a.length < 8 || !/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(a) || !/\d/.test(a)) { h.textContent = 'Şifre en az 8 karakter olmalı, harf ve rakam içermeli.'; return; }
    if (a !== b) { h.textContent = 'Şifreler aynı değil.'; return; }
    dene(async () => { await Api.sifreDegistir(a); toast('Şifren değiştirildi'); geri(); }, $('#sg2'));
  };
};

G.kullanici = async ({id}) => {
  const ok = canli();
  const [[p], yorum, {liste: ilanlar}] = await Promise.all([Api.profiller([id]), Api.degerlendirmeler(id), Api.ilanlar({sahip: id})]);
  if (!ok()) return;
  if (!p) { V.innerHTML = ust('Kullanıcı') + '<div class="bos"><b>Kullanıcı bulunamadı</b>Hesap silinmiş olabilir.</div>'; return; }
  const gorunen = ilanlar.filter(i => i.aktif || id === ME);
  const kiracidan = yorum.filter(y => y.rol === 'kiraci'), sahiptan = yorum.filter(y => y.rol === 'sahip');
  const ilanIdler = [...new Set(yorum.map(y => y.ilan).filter(Boolean))];
  const [yAd, {liste: yIlan}] = await Promise.all([yorumAdlari(yorum), ilanIdler.length ? Api.ilanlar({idler: ilanIdler}) : {liste: []}, puanYukle(gorunen)]);
  if (!ok()) return;
  const ctx = {adlar: yAd, ilanAd: new Map([...yIlan, ...ilanlar].map(i => [i.id, i.baslik]))};
  const grup = (b, d, k) => d.length ? `<div><h2 style="margin-bottom:8px">${b} (${d.length}) ${yildiz(ortalama(d), d.length)}</h2><div id="${k}">${d.slice(0, 5).map(y => yorumKart(y, ctx)).join('')}</div>${d.length > 5 ? `<button class="link" data-tumu="${k}">Tümünü gör</button>` : ''}</div>` : '';
  V.innerHTML = ust(e(p.ad || 'Kullanıcı'), id !== ME && ME ? `<button class="ib" id="kMenu" aria-label="Diğer">${ic(I.menu)}</button>` : '') + `
    <div class="profil"><span class="avatar">${basHarf(p.ad)}</span><div><h2>${e(p.ad || 'Kullanıcı')}</h2><small>${e([p.sehir, uyeSince(p.created_at)].filter(Boolean).join(' · '))}</small>${yildiz(ortalama(yorum), yorum.length)}</div></div>
    <div class="icerik" style="padding-bottom:0">
      ${yorum.length ? grup('İlan sahibi olarak', kiracidan, 'yK') + grup('Kiracı olarak', sahiptan, 'yS') : `<p class="soluk">Henüz değerlendirme yok. Değerlendirmeler kiralama tamamlandıktan sonra iki tarafça yazılır ve herkese açıktır.</p>`}</div>
    <h2 style="padding:16px 16px 0">İlanları (${gorunen.length})</h2>
    ${gorunen.length ? `<div class="grid">${gorunen.map(kart).join('')}</div>` : '<div class="bos" style="padding:24px">Yayında ilanı yok.</div>'}`;
  V.querySelectorAll('[data-tumu]').forEach(b => b.onclick = () => { const k = b.dataset.tumu; $('#' + k).innerHTML = (k === 'yK' ? kiracidan : sahiptan).map(y => yorumKart(y, ctx)).join(''); b.remove(); });
  $('#kMenu')?.addEventListener('click', () => {
    const s = ac(`<h2>${e(p.ad || 'Kullanıcı')}</h2><ul class="menu" style="padding:0"><li><button id="mS">Kullanıcıyı şikâyet et</button></li><li><button id="mE" class="kirmizi">Kullanıcıyı engelle</button></li></ul>`);
    s.querySelector('#mS').onclick = () => sikayetSayfa({kullanici: id});
    s.querySelector('#mE').onclick = () => engelleSor(id, p.ad, () => sekme('kesfet'));
  });
};
G.ilanlarim = async () => {
  if (!ME) return girisGerek('İlanlarım');
  const ok = canli();
  const {liste: r} = await Api.ilanlar({sahip: ME});
  await puanYukle(r);
  if (!ok()) return;
  V.innerHTML = ust('İlanlarım', `<button class="btn ana" id="yeni" style="min-height:40px">Yeni ilan</button>`) + (r.length ? `<div class="grid">${r.map(kart).join('')}</div>` : '<div class="bos"><b>Henüz ilanın yok</b>Kullanmadığın bir eşyayı kiraya ver.</div>');
  $('#yeni').onclick = () => sekme('ilanver');
};
G.favoriler = async () => {
  if (!ME) return girisGerek('Favorilerim');
  const ok = canli();
  const {liste} = await Api.ilanlar({idler: [...FAV]});
  if (!ok()) return;
  const r = liste.filter(i => !ENGEL.has(i.sahip) && i.aktif);
  await puanYukle(r);
  if (!ok()) return;
  V.innerHTML = ust('Favorilerim') + (r.length ? `<div class="grid">${r.map(kart).join('')}</div>` : '<div class="bos"><b>Favorin yok</b>Beğendiğin ilanlardaki kalbe dokun.</div>');
};
G.engeller = async () => {
  if (!ME) return girisGerek('Engellenenler');
  const ok = canli();
  const k = await Api.profiller([...ENGEL]);
  if (!ok()) return;
  V.innerHTML = ust('Engellenen kullanıcılar') + (k.length ? `<ul class="liste">${k.map(p => `<li class="satir"><span class="avatar">${basHarf(p.ad)}</span><div><b>${e(p.ad || 'Kullanıcı')}</b></div><button class="btn" data-kaldir="${e(p.id)}">Engeli kaldır</button></li>`).join('')}</ul>` : '<div class="bos"><b>Engellediğin kimse yok</b></div>');
  V.querySelectorAll('[data-kaldir]').forEach(b => b.onclick = () => dene(async () => { await Api.engelKaldir(b.dataset.kaldir); ENGEL.delete(b.dataset.kaldir); toast('Engel kaldırıldı'); ciz(); }, b));
};
G.duzenle = async () => {
  if (!ME) return girisGerek('Profil');
  V.innerHTML = ust('Profil ve sözleşme bilgilerim') + `<form id="pf" novalidate>
    <label>Ad soyad <small>(sözleşmede kimliğindeki gibi yazılır)</small><input id="ad" maxlength="60" required value="${e(PROFIL?.ad)}" autocomplete="name"></label>
    <label>Telefon<input id="tel" type="tel" maxlength="20" value="${e(PROFIL?.telefon)}" autocomplete="tel"></label>
    <label>İl<select id="sehir"><option value="">Seç</option>${ILLER.map(x => `<option ${x === PROFIL?.sehir ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <fieldset class="kimlik"><legend>Sözleşme bilgileri</legend>
      <small>Kiralama sözleşmesinde tarafların kimliği için gereklidir. Herkese açık profilinde görünmez; yalnızca onaylanan bir kiralamanın sözleşmesinde karşı tarafa gösterilir.</small>
      <label>Adres<textarea id="adres" maxlength="300" style="min-height:80px" autocomplete="street-address" placeholder="Mahalle, cadde/sokak, no, ilçe, il">${e(PROFIL?.adres)}</textarea></label>
    </fieldset>
    <p class="hata" id="ph" role="alert"></p>
    <button class="btn ana" id="pk">Kaydet</button></form>`;
  $('#pf').onsubmit = ev => {
    ev.preventDefault();
    const r = {ad: $('#ad').value.trim(), telefon: $('#tel').value.trim(), sehir: $('#sehir').value, adres: $('#adres').value.trim()};
    const h = m => { $('#ph').textContent = m; };
    if (r.ad.length < 2) return h('Adını yaz.');
    if (r.telefon && r.telefon.replace(/\D/g, '').length < 10) return h('Geçerli bir telefon numarası yaz.');
    if (r.adres && r.adres.length < 10) return h('Adresini açık olarak yaz (en az 10 karakter).');
    dene(async () => { await Api.profilGuncelle(r); await oturumYukle(); toast('Kaydedildi'); geri(); }, $('#pk'));
  };
};

// ---------- GİRİŞ / KAYIT
G.giris = async ({mod = 'giris'} = {}) => {
  if (ME) return yigin.length > 1 ? geri() : sekme('profil');
  V.innerHTML = ust(yigin.length > 1 ? 'Hesap' : `<span class="logo"><img src="ikon-192.png" alt="">Kirala Gitsin</span>`) + `
    <div class="seg" role="group"><button data-m="giris" aria-pressed="${mod === 'giris'}">Giriş yap</button><button data-m="kayit" aria-pressed="${mod === 'kayit'}">Kaydol</button></div>
    ${Api.demo ? '<p class="demo" style="margin-top:10px">Demo modu: istediğin e-posta ve şifreyle kaydolabilirsin, bilgiler yalnızca bu cihazda kalır.</p>' : ''}
    ${mod === 'giris' ? `<form id="gf" novalidate>
      <label>E-posta<input id="em" type="email" autocomplete="email" inputmode="email" required></label>
      <label>Şifre<input id="sf" type="password" autocomplete="current-password" required></label>
      <p class="hata" id="h" role="alert"></p>
      <button class="btn ana" id="gb">Giriş yap</button>
      <button type="button" class="btn cizgi" id="unuttum">Şifremi unuttum</button></form>`
    : C.KAYIT_ACIK === false ? `<div class="bos"><b>Yakında açılıyoruz</b>Yeni üyelik alımına kısa bir ara verdik. İlanlara üye olmadan bakabilirsin.</div>`
    : `<form id="kf" novalidate>
      <label>Ad soyad<input id="ad" maxlength="60" autocomplete="name" required></label>
      <label>E-posta<input id="em" type="email" autocomplete="email" inputmode="email" required></label>
      <div class="iki"><label>Telefon<input id="tel" type="tel" autocomplete="tel" maxlength="20" required></label>
      <label>İl<select id="sehir" required><option value="">Seç</option>${ILLER.map(x => `<option>${x}</option>`).join('')}</select></label></div>
      <label>Şifre <small>(en az 8 karakter)</small><input id="sf" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="onay"><input type="checkbox" id="yas"><span>18 yaşından büyüğüm.</span></label>
      <label class="onay"><input type="checkbox" id="kabul"><span><button type="button" class="link" data-metin="sartlar">Kullanım Şartları</button>'nı okudum, kabul ediyorum. Uygunsuz içerik ve kötüye kullanıma tolerans gösterilmediğini biliyorum.</span></label>
      <p class="kucuk">Kişisel verilerinin nasıl işlendiğini <button type="button" class="link" data-metin="gizlilik">Gizlilik Politikası ve KVKK Aydınlatma Metni</button>'nde öğrenebilirsin.</p>
      <p class="hata" id="h" role="alert"></p>
      <button class="btn ana" id="kb">Hesap oluştur</button></form>`}`;
  V.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { yigin[yigin.length - 1].p = {mod: b.dataset.m}; ciz(); });
  V.querySelectorAll('[data-metin]').forEach(b => b.onclick = () => metinSayfa(b.dataset.metin));
  const h = m => { $('#h').textContent = m; };
  const bitti = async () => { await oturumYukle(); toast('Hoş geldin!'); if (yigin.length > 1) geri(); else ciz(); };
  if (mod === 'giris') {
    $('#gf').onsubmit = ev => {
      ev.preventDefault();
      const em = $('#em').value.trim(), sf = $('#sf').value;
      if (!em || !sf) return h('E-posta ve şifreni yaz.');
      h(''); dene(async () => { await Api.giris({email: em, sifre: sf}); await bitti(); }, $('#gb'));
    };
    $('#unuttum').onclick = ev => {
      const em = $('#em').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(em)) return h('Önce e-posta adresini yaz.');
      dene(async () => { await Api.sifreSifirla(em); h(''); toast(Api.demo ? 'Demo modunda e-posta gönderilmez' : 'Şifre sıfırlama bağlantısı e-postana gönderildi'); }, ev.currentTarget);
    };
  } else if ($('#kf')) {
    $('#kf').onsubmit = ev => {
      ev.preventDefault();
      const r = {ad: $('#ad').value.trim(), email: $('#em').value.trim(), telefon: $('#tel').value.trim(), sehir: $('#sehir').value, sifre: $('#sf').value};
      if (r.ad.length < 2) return h('Adını yaz.');
      if (!/^\S+@\S+\.\S+$/.test(r.email)) return h('Geçerli bir e-posta yaz.');
      if (r.telefon.replace(/\D/g, '').length < 10) return h('Geçerli bir telefon numarası yaz.');
      if (!r.sehir) return h('İl seç.');
      if (r.sifre.length < 8) return h('Şifre en az 8 karakter olmalı.');
      if (!$('#yas').checked) return h('Kirala Gitsin’i kullanmak için 18 yaşından büyük olmalısın.');
      if (!$('#kabul').checked) return h('Devam etmek için şartları kabul etmelisin.');
      h('');
      dene(async () => {
        const s = await Api.kayit(r);
        if (s.onayBekliyor) { V.innerHTML = ust('Hesap') + `<div class="bos"><b>E-postanı kontrol et</b>${e(r.email)} adresine bir onay bağlantısı gönderdik. Onayladıktan sonra giriş yapabilirsin.<p><button class="btn ana" id="gy">Giriş yap</button></p></div>`; $('#gy').onclick = () => { yigin[yigin.length - 1].p = {mod: 'giris'}; ciz(); }; return; }
        await bitti();
      }, $('#kb'));
    };
  }
};

// ---------- METİNLER (şartlar, gizlilik, destek)
function metinSayfa(tur) {
  const s = ac(metinHtml(tur, {eposta: C.DESTEK_EPOSTA, sorumlu: C.VERI_SORUMLUSU, web: C.WEB_ADRESI, e}) + '<button class="btn ana" id="tamam">Kapat</button>');
  s.querySelector('#tamam').onclick = kapat;
}

// ============================================================ bildirimler
// web: ana ekrana eklenmiş site (Web Push), ios/android: mağaza uygulaması (APNs / FCM)
const BTOKEN = 'kg_bildirim_token', BKAPALI = 'kg_bildirim_kapali', BSOR = 'kg_bildirim_sor';
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ANA_EKRAN = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const PLATFORM = NATIVE ? Cap.getPlatform?.() : 'web';
const PUSH = NATIVE ? (PLATFORM === 'ios' || (PLATFORM === 'android' && !!C.ANDROID_BILDIRIM))
  : ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
const yerel = {al: k => { try { return localStorage.getItem(k); } catch { return null; } }, yaz: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }};
const b64uDizi = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const diziB64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const nativeCagir = (yontem, ayar = {}) => Cap.nativePromise('PushNotifications', yontem, ayar);
let bildirimIstendi = false;

async function swKayit() {
  if (NATIVE || !('serviceWorker' in navigator) || Api.demo) return null;
  try { return await navigator.serviceWorker.register('sw.js'); } catch { return null; }
}
async function webAbonelik() {
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  return reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
}
// demo | yok | anaekran | engelli | kapali | acik
async function bildirimDurum() {
  if (Api.demo || !Api.bildirimVar) return 'demo';
  if (NATIVE) {
    if (!PUSH) return 'yok';
    const r = await nativeCagir('checkPermissions').catch(() => null);
    if (r?.receive === 'denied') return 'engelli';
    return r?.receive === 'granted' && yerel.al(BTOKEN) ? 'acik' : 'kapali';
  }
  if (!PUSH) return IOS && !ANA_EKRAN ? 'anaekran' : 'yok';
  if (Notification.permission === 'denied') return 'engelli';
  if (Notification.permission !== 'granted') return 'kapali';
  return (await webAbonelik()) && yerel.al(BTOKEN) ? 'acik' : 'kapali';
}
// Kullanıcının dokunuşuyla çağrılmalı (iPhone izni ancak böyle sorar)
async function bildirimAc() {
  if (NATIVE) {
    const r = await nativeCagir('requestPermissions');
    if (r?.receive !== 'granted') throw new Error('Bildirim izni verilmedi. Telefonun Ayarlar bölümünden açabilirsin.');
    yerel.yaz(BKAPALI, null); bildirimIstendi = true;
    await nativeCagir('register'); // anahtar "registration" olayıyla gelir
    return;
  }
  const izin = await Notification.requestPermission();
  if (izin !== 'granted') throw new Error('Bildirim izni verilmedi. Telefonun ayarlarından açabilirsin.');
  const reg = (await swKayit()) || await navigator.serviceWorker.ready;
  await navigator.serviceWorker.ready;
  const anahtar = await Api.vapidAnahtar();
  let sub = await reg.pushManager.getSubscription();
  const eski = sub?.options?.applicationServerKey;
  if (sub && eski && diziB64u(eski) !== anahtar) { await sub.unsubscribe().catch(() => {}); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uDizi(anahtar)});
  const token = JSON.stringify(sub);
  await Api.cihazKaydet('web', token);
  yerel.yaz(BTOKEN, token); yerel.yaz(BKAPALI, null);
}
async function bildirimKapat() {
  const token = yerel.al(BTOKEN);
  await Api.cihazSil(token);
  yerel.yaz(BTOKEN, null); yerel.yaz(BKAPALI, '1');
  if (NATIVE) await nativeCagir('unregister').catch(() => {});
  else await (await webAbonelik())?.unsubscribe().catch(() => {});
}
// Giriş yapınca: izin zaten verilmişse bu cihazı sessizce yeni hesaba bağla
async function bildirimYenile() {
  if (!ME || !PUSH || Api.demo || yerel.al(BKAPALI)) return;
  try {
    if (NATIVE) { const r = await nativeCagir('checkPermissions'); if (r?.receive === 'granted') await nativeCagir('register'); return; }
    if (Notification.permission !== 'granted') return;
    const sub = await webAbonelik();
    if (!sub) return;
    const token = JSON.stringify(sub);
    await Api.cihazKaydet('web', token); yerel.yaz(BTOKEN, token);
  } catch {}
}
// Çıkışta bu cihaza artık bildirim gelmesin
async function bildirimCikis() { await Api.cihazSil(yerel.al(BTOKEN)); yerel.yaz(BTOKEN, null); }

// Bildirime dokununca ilgili ekranı aç
function hedefeGit(h) {
  if (!h || !ME) return;
  if (h.git === 'sohbet' && h.ilan && h.karsi) yigin = [{v: 'mesajlar', p: {}}, {v: 'sohbet', p: {ilan: h.ilan, karsi: h.karsi}}];
  else if (h.git === 'talepler') yigin = [{v: 'talepler', p: {sekme: h.sekme === 'giden' ? 'giden' : 'gelen'}}];
  else if (h.git === 'yonetim') yigin = [{v: 'profil', p: {}}, {v: 'yonetim', p: {sekme: h.sekme === 'destek' ? 'destek' : 'acik'}}];
  else if (h.git === 'destek') yigin = [{v: 'profil', p: {}}, {v: 'destek', p: {}}];
  else if (h.git === 'profil') yigin = h.yorumlar ? [{v: 'profil', p: {}}, {v: 'kullanici', p: {id: ME}}] : [{v: 'profil', p: {}}];
  else return;
  tarihNo++;
  if (tam.open) tam.close(); if (belge.open) belge.close(); kapat();
  ciz(); rozetler();
}
if (!NATIVE && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => hedefeGit(ev.data?.bildirim));
if (NATIVE && PUSH && Cap.addListener) {
  try {
    Cap.addListener('PushNotifications', 'registration', async ({value}) => {
      if (!ME || !value) return;
      try { await Api.cihazKaydet(PLATFORM, value); yerel.yaz(BTOKEN, value); if (bildirimIstendi) toast('Bildirimler açıldı'); }
      catch (err) { if (bildirimIstendi) toast(err.message); }
      bildirimIstendi = false;
    });
    Cap.addListener('PushNotifications', 'registrationError', () => { if (bildirimIstendi) toast('Bildirim kaydı yapılamadı. Daha sonra tekrar dene.'); bildirimIstendi = false; });
    Cap.addListener('PushNotifications', 'pushNotificationActionPerformed', ({notification}) => {
      let h = notification?.data?.hedef;
      if (typeof h === 'string') { try { h = JSON.parse(h); } catch { h = null; } }
      hedefeGit(h);
    });
  } catch {}
}

const BILDIRIM_ETIKET = {acik: 'Açık', kapali: 'Kapalı', engelli: 'İzin yok', anaekran: 'Kapalı', yok: '', demo: ''};
async function bildirimSayfa() {
  const d = await bildirimDurum();
  const telAyar = IOS ? 'iPhone’da <b>Ayarlar → Bildirimler → Kirala Gitsin</b> bölümünden <b>Bildirimlere İzin Ver</b>’i aç.'
    : 'Telefonun <b>Ayarlar → Uygulamalar</b> (ya da tarayıcının site ayarları) bölümünden Kirala Gitsin için bildirimlere izin ver.';
  const T = {
    demo: '<p>Demo modunda bildirim gönderilmez. Uygulama sunucuya bağlanınca bildirimleri açabilirsin.</p>',
    yok: '<p>Bu tarayıcı bildirimleri desteklemiyor. Kirala Gitsin’i telefonuna kurarak ya da Chrome, Safari gibi güncel bir tarayıcıda açarak bildirim alabilirsin.</p>',
    anaekran: `<p>iPhone’da bildirim alabilmek için Kirala Gitsin’i ana ekrana eklemelisin (iOS 16.4 ve üzeri):</p>
      <ol class="adimlar"><li>Safari’de alttaki <b>Paylaş</b> düğmesine dokun.</li><li><b>Ana Ekrana Ekle</b> → <b>Ekle</b>.</li><li>Ana ekrandaki Kirala Gitsin simgesinden aç ve <b>Profil → Bildirimler</b>’den aç.</li></ol>`,
    engelli: `<p>Bu cihazda bildirimlere izin verilmemiş. ${telAyar}</p>`,
    kapali: '<p>Yeni mesaj, kiralama talebi, onay, teslim ve iade adımlarında telefonuna bildirim gelsin.</p>',
    acik: '<p>Bildirimler açık. Yeni mesaj, kiralama talebi ve kiralamanın her adımında haber vereceğiz.</p>',
  };
  const dugme = d === 'kapali' ? '<button class="btn ana" id="bAc">Bildirimleri aç</button>'
    : d === 'acik' ? '<button class="btn" id="bKapat">Bildirimleri kapat</button><button class="btn" id="bDene">Deneme bildirimi gönder</button>' : '';
  const s = ac(`<h2>Bildirimler</h2>${T[d]}<div class="row">${dugme}<button class="btn${dugme ? '' : ' ana'}" data-x>Kapat</button></div>`);
  s.querySelector('[data-x]').onclick = kapat;
  s.querySelector('#bAc')?.addEventListener('click', ev => dene(async () => { await bildirimAc(); if (!NATIVE) toast('Bildirimler açıldı'); kapat(); bildirimEtiketi(); $('.bildirim-kart')?.remove(); }, ev.currentTarget));
  s.querySelector('#bDene')?.addEventListener('click', ev => dene(async () => { await Api.bildirimDene(); toast('Gönderildi. Birkaç saniye içinde gelmeli.'); }, ev.currentTarget));
  s.querySelector('#bKapat')?.addEventListener('click', ev => dene(async () => { await bildirimKapat(); toast('Bildirimler kapatıldı'); kapat(); bildirimEtiketi(); }, ev.currentTarget));
}
async function bildirimEtiketi() { const el = $('#bildirimDurum'); if (el) el.textContent = BILDIRIM_ETIKET[await bildirimDurum()] || ''; }
// Mesajlar ve Kiralamalar ekranında bir kez (sonra 2 haftada bir) bildirim önerisi
async function bildirimKartiEkle(ok) {
  const d = await bildirimDurum();
  if (!ok() || !['kapali', 'anaekran'].includes(d) || yerel.al(BKAPALI)) return;
  if (Date.now() - Number(yerel.al(BSOR) || 0) < 14 * 864e5) return;
  const bas = V.querySelector('header.top'); if (!bas || V.querySelector('.bildirim-kart')) return;
  bas.insertAdjacentHTML('afterend', `<div class="not bildirim-kart"><b>🔔 Yeni mesajları kaçırma</b><span>Kiralama talebi ya da mesaj gelince telefonuna bildirim gelsin.</span>
    <div class="row"><button class="btn" data-sonra>Şimdi değil</button><button class="btn ana" data-bac>Bildirimleri aç</button></div></div>`);
  const k = V.querySelector('.bildirim-kart');
  k.querySelector('[data-sonra]').onclick = () => { yerel.yaz(BSOR, String(Date.now())); k.remove(); };
  k.querySelector('[data-bac]').onclick = ev => d === 'anaekran' ? bildirimSayfa()
    : dene(async () => { await bildirimAc(); if (!NATIVE) toast('Bildirimler açıldı'); k.remove(); }, ev.currentTarget);
}
for (const ad of ['mesajlar', 'talepler']) {
  const asil = G[ad];
  G[ad] = async p => { const ok = canli(); await asil(p); if (ok() && ME) bildirimKartiEkle(ok).catch(() => {}); };
}

// ============================================================ Android geri tuşu
try {
  if (NATIVE && Cap.addListener) Cap.addListener('App', 'backButton', () => {
    if (tam.open) tam.close();
    else if (belge.open) belge.close();
    else if (sheet.open) kapat();
    else if (yigin.length > 1) geri();
    else if (yigin[0].v !== 'kesfet') sekme('kesfet');
    else Cap.nativePromise?.('App', 'exitApp', {}).catch(() => {});
  });
} catch {}
document.addEventListener('visibilitychange', () => { if (!document.hidden) rozetler(); });
// Uygulama açıkken arka planda yeni mesaj/talep rozetini güncelle
setInterval(() => { if (!document.hidden && ME) rozetler(); }, 30000);

// ============================================================ başlat
async function basla(d) {
  // Site başka bir sayfanın içine gizlice yerleştirilemesin (tıklama tuzağı)
  if (!NATIVE && window.top !== window.self && /(^|\.)(github\.io|kiralagitsin\.tr)$/.test(location.hostname)) { document.body.textContent = 'Kirala Gitsin bu sayfanın içinde açılamaz.'; return; }
  if (d?.yigin?.length) { yigin = d.yigin; filtre = {...filtre, ...(d.filtre || {})}; }
  try { await oturumYukle(); } catch (err) { console.error(err); }
  swKayit();
  const q = new URLSearchParams(location.search).get('bildirim');
  if (q) {
    try { history.replaceState(null, '', location.pathname); } catch {}
    let h = null; try { h = JSON.parse(q); } catch {}
    if (h && ME) return hedefeGit(h);
  }
  ciz();
}
const hot = window.claude?.hot;
hot?.ready ? hot.ready(basla) : basla(hot?.data ?? {});
}
