// Kiralama sözleşmesi şablonu.
// Bu dosya tek kaynaktır: `node tools/sablon.js` aynı metni supabase/schema.sql içine kopyalar,
// böylece sunucudaki (dondurulan) sözleşme ile uygulamadaki önizleme birebir aynı olur.
// Yayına almadan önce metni bir avukata kontrol ettirin.
window.SOZLESME = (() => {
const SURUM = '2026-12-2';
const SABLON = `KİRALAMA SÖZLEŞMESİ (TAŞINIR MAL KİRASI)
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
Sözleşme sürümü: {{SURUM}}`;

const DURUM_AD = {'yeni': 'Yeni gibi', 'cok-iyi': 'Çok iyi', 'iyi': 'İyi', 'kullanilmis': 'Kullanılmış'};
// 1.350 ₺ / 1.350,50 ₺ (sunucudaki tl() ile aynı biçim)
const tl = n => { const s = Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, '#').replace('.', ',').replace(/#/g, '.'); return s.replace(/,00$/, '') + ' ₺'; };
const trTarih = s => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const gunEsdeger = i => i.gunluk != null ? +i.gunluk : i.haftalik != null ? Math.round(i.haftalik / 7 * 100) / 100 : Math.round(i.aylik / 30 * 100) / 100;
const gecikme = i => Math.round(gunEsdeger(i) * 1.5);

// T.C. kimlik numarası denetimi (resmi algoritma)
function tcGecerli(tc) {
  if (!/^[1-9]\d{10}$/.test(tc || '')) return false;
  const d = [...tc].map(Number);
  const on = ((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10;
  return (on + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

// Kullanıcı metni tek satır yazılır: sözleşmeye sahte madde ya da şablon alanı eklenemesin (sunucuyla aynı)
const tekSatir = x => String(x).replace(/\{/g, '(').replace(/\}/g, ')').replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim();
const doldur = v => SABLON.replace(/\{\{(\w+)\}\}/g, (m, k) => v[k] == null ? m : tekSatir(v[k]));

// Uygulama içi önizleme: bilinmeyen alanlar açıklama ile doldurulur
function onizle({ilan, adres, kiraci, sahip, baslangic, bitis, gun, tutar, kiraciOnay, talepNo}) {
  const bekle = '(onaydan sonra eklenir)';
  const kimlik = p => p ? {ad: p.ad, tc: p.tc_kimlik || bekle, adres: p.adres || bekle, tel: p.telefon || bekle} : {ad: bekle, tc: bekle, adres: bekle, tel: bekle};
  const s = kimlik(sahip), k = kimlik(kiraci);
  return doldur({
    TALEP_NO: talepNo || '(onaydan sonra verilir)', SURUM,
    SAHIP_AD: s.ad, SAHIP_TC: s.tc, SAHIP_ADRES: s.adres, SAHIP_TEL: s.tel,
    KIRACI_AD: k.ad, KIRACI_TC: k.tc, KIRACI_ADRES: k.adres, KIRACI_TEL: k.tel,
    URUN: ilan.baslik, MARKA: ilan.marka || 'Belirtilmemiş', URUN_DURUM: DURUM_AD[ilan.durum] || ilan.durum,
    DEGER: ilan.urun_degeri != null ? tl(ilan.urun_degeri) : '(ilan sahibi belirtmemiş)',
    BASLANGIC: baslangic ? trTarih(baslangic) : '…', BITIS: bitis ? trTarih(bitis) : '…', GUN: gun ?? '…',
    TUTAR: tutar != null ? tl(tutar) : '…', DEPOZITO: tl(ilan.depozito), GECIKME: tl(gecikme(ilan)),
    TESLIM_YERI: [adres?.acik_adres, ilan.mahalle, ilan.ilce, ilan.il].filter(Boolean).join(', '),
    KIRACI_ONAY: kiraciOnay || '(talep gönderildiğinde)', SAHIP_ONAY: '(talep onaylandığında)',
  });
}

return {SURUM, SABLON, doldur, onizle, tcGecerli, tl, trTarih, gecikme, gunEsdeger};
})();
