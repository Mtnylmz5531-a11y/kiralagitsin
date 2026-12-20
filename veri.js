// Sabit listeler: kategoriler, ürün durumları, iller.
window.KATEGORILER = [
  {id: 'giyim',      ad: 'Kıyafet ve aksesuar', renk: '#c2410c', i: 'M8 3l4 3 4-3 4 4-3 3v11H7V10L4 7z'},
  {id: 'elektronik', ad: 'Elektronik',          renk: '#3b6fd8', i: 'M3 5h18v11H3zM8 20h8M12 16v4'},
  {id: 'kamera',     ad: 'Kamera ve fotoğraf',  renk: '#7a4bd6', i: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'},
  {id: 'alet',       ad: 'Alet ve hırdavat',    renk: '#e07a1f', i: 'M14 4l6 6-3 3-6-6zM11 7L4 14v6h6l7-7'},
  {id: 'kamp',       ad: 'Kamp ve doğa',        renk: '#1f8a5b', i: 'M12 4L3 20h18zM12 4v16M9 20l3-6 3 6'},
  {id: 'spor',       ad: 'Spor',                renk: '#d6336c', i: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'},
  {id: 'ulasim',     ad: 'Bisiklet ve scooter', renk: '#0e9aa7', i: 'M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15l4-7h5l3 7M9 8h3'},
  {id: 'oyun',       ad: 'Oyun ve konsol',      renk: '#5c4ee5', i: 'M6 9h12a3 3 0 0 1 3 3l-1 5a2 2 0 0 1-3.5 1L15 16H9l-1.5 2A2 2 0 0 1 4 17l-1-5a3 3 0 0 1 3-3zM8 11v3M6.5 12.5h3'},
  {id: 'etkinlik',   ad: 'Etkinlik ve parti',   renk: '#e8457c', i: 'M4 20l4-12 8 8zM14 4l1 2M18 6l-2 1M19 11l-2-.5'},
  {id: 'bebek',      ad: 'Bebek ve çocuk',      renk: '#f59e0b', i: 'M4 6h9a6 6 0 0 1 6 6H4zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 12V5'},
  {id: 'ev',         ad: 'Ev ve bahçe',         renk: '#2f855a', i: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6'},
  {id: 'muzik',      ad: 'Müzik aletleri',      renk: '#9333ea', i: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z'},
  {id: 'arac',       ad: 'Araç ekipmanı',       renk: '#475569', i: 'M3 15l2-6h14l2 6v4H3zM7 19v2M17 19v2M6 15h.01M18 15h.01'},
  {id: 'diger',      ad: 'Diğer',               renk: '#64748b', i: 'M5 12h.01M12 12h.01M19 12h.01'},
];
window.DURUMLAR = [
  {id: 'yeni', ad: 'Yeni gibi'},
  {id: 'cok-iyi', ad: 'Çok iyi'},
  {id: 'iyi', ad: 'İyi'},
  {id: 'kullanilmis', ad: 'Kullanılmış'},
];
window.ILLER = ['Adana','Adıyaman','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman','Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars','Kastamonu','Kayseri','Kırıkkale','Kırklareli','Kırşehir','Kilis','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir','Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Şanlıurfa','Şırnak','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van','Yalova','Yozgat','Zonguldak'];

// Kıyafet ilanlarına özel alanlar (ilanlar.ozellikler içinde saklanır)
window.KIYAFET = {
  turler: ['Abiye', 'Gelinlik', 'Nişan / söz elbisesi', 'Kına kıyafeti / bindallı', 'Damatlık', 'Takım elbise', 'Smokin', 'Mezuniyet kıyafeti',
    'Kostüm', 'Yöresel kıyafet', 'Hamile kıyafeti', 'Çocuk kıyafeti', 'Mont / kaban', 'Kayak kıyafeti', 'Çanta', 'Ayakkabı', 'Takı ve aksesuar', 'Diğer'],
  cinsiyetler: ['Kadın', 'Erkek', 'Çocuk', 'Unisex'],
  bedenler: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '32', '34', '36', '38', '40', '42', '44', '46', '48', '50', '52', '54', '56',
    'Çocuk 0-2 yaş', 'Çocuk 3-6 yaş', 'Çocuk 7-10 yaş', 'Çocuk 11-14 yaş', 'Ayakkabı 35-36', 'Ayakkabı 37-38', 'Ayakkabı 39-40', 'Ayakkabı 41-42', 'Ayakkabı 43-44', 'Ayakkabı 45+', 'Standart / tek beden'],
};
