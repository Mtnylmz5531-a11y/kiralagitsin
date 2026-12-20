// @ts-nocheck
// Kirala Gitsin – bildirim gönderme fonksiyonu (Supabase Edge Function, adı: bildirim)
//
// Veritabanı yeni bir bildirim kuyruğa yazınca bu fonksiyonu çağırır ({id}). Fonksiyon bildirimi
// alıcının bütün cihazlarına gönderir:
//   web     → Web Push (ana ekrana eklenmiş site; iPhone iOS 16.4+, Android, bilgisayar)
//   ios     → Apple Push Notification service (App Store uygulaması)   – APNS_* gizli değerleri gerekir
//   android → Firebase Cloud Messaging (Google Play uygulaması)        – FCM_SERVICE_ACCOUNT gerekir
// Gizli değeri girilmemiş kanal sessizce atlanır. Web Push için anahtar gerekmez: VAPID anahtarları
// ilk çağrıda üretilip veritabanında (gizli_ayarlar) saklanır.
//
// Ayar: Supabase → Edge Functions → bildirim → "Verify JWT" KAPALI olmalı (veritabanı ve uygulama
// anahtarsız çağırır; fonksiyon yalnızca kuyruktaki, henüz gönderilmemiş bildirimi gönderir).

import { createClient } from 'npm:@supabase/supabase-js@2';

// ------------------------------------------------------------------ yardımcılar
const enc = new TextEncoder();
const b64u = (buf) => {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64uCoz = (s) => {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
};
const birlestir = (...p) => { const n = p.reduce((a, x) => a + x.length, 0), o = new Uint8Array(n); let k = 0; for (const x of p) { o.set(x, k); k += x.length; } return o; };
const pemCoz = (pem) => Uint8Array.from(atob(String(pem).replace(/-----[^-]+-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));

async function jwtImzala(baslik, govde, anahtar, alg) {
  const g = b64u(enc.encode(JSON.stringify(baslik))) + '.' + b64u(enc.encode(JSON.stringify(govde)));
  const imza = await crypto.subtle.sign(alg, anahtar, enc.encode(g)); // ECDSA: ham r||s (JWS biçimi)
  return g + '.' + b64u(imza);
}
async function hkdf(tuz, ikm, bilgi, uzunluk) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: tuz, info: bilgi}, k, uzunluk * 8));
}

// ------------------------------------------------------------------ Web Push (RFC 8291 + RFC 8292)
export async function vapidUret() {
  const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
  return {
    acik: b64u(await crypto.subtle.exportKey('raw', k.publicKey)),
    gizli: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)),
  };
}

// Yükü alıcının anahtarıyla şifrele (aes128gcm)
export async function webPushSifrele(yuk, p256dh, auth) {
  const uaAcik = b64uCoz(p256dh), authGizli = b64uCoz(auth);
  const gecici = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const asAcik = new Uint8Array(await crypto.subtle.exportKey('raw', gecici.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaAcik, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const ortak = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: uaKey}, gecici.privateKey, 256));
  const ikm = await hkdf(authGizli, ortak, birlestir(enc.encode('WebPush: info\0'), uaAcik, asAcik), 32);
  const tuz = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(tuz, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(tuz, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sifreli = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, aes, birlestir(enc.encode(yuk), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // kayıt boyutu 4096
  return birlestir(tuz, rs, new Uint8Array([asAcik.length]), asAcik, sifreli);
}

export async function webPushGonder(abonelik, yuk, vapid, konu) {
  const a = typeof abonelik === 'string' ? JSON.parse(abonelik) : abonelik;
  const ucNokta = new URL(a.endpoint);
  const anahtar = await crypto.subtle.importKey('jwk', JSON.parse(vapid.gizli), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const jwt = await jwtImzala({typ: 'JWT', alg: 'ES256'},
    {aud: ucNokta.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: konu}, anahtar, {name: 'ECDSA', hash: 'SHA-256'});
  const govde = await webPushSifrele(yuk, a.keys.p256dh, a.keys.auth);
  const r = await fetch(a.endpoint, {method: 'POST', body: govde, headers: {
    'Authorization': `vapid t=${jwt}, k=${vapid.acik}`, 'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream', 'TTL': '86400', 'Urgency': 'high'}});
  return {ok: r.ok, durum: r.status, olu: r.status === 404 || r.status === 410, mesaj: r.ok ? '' : await r.text().catch(() => '')};
}

// ------------------------------------------------------------------ APNs (iPhone uygulaması)
let apnsJwt = null;
export async function apnsGonder(cihaz, bildirim, ayar) {
  if (!apnsJwt || Date.now() - apnsJwt.t > 40 * 60 * 1000) {
    const k = await crypto.subtle.importKey('pkcs8', pemCoz(ayar.anahtar), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
    apnsJwt = {t: Date.now(), j: await jwtImzala({alg: 'ES256', kid: ayar.anahtarId}, {iss: ayar.takim, iat: Math.floor(Date.now() / 1000)}, k, {name: 'ECDSA', hash: 'SHA-256'})};
  }
  const host = ayar.sandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const r = await fetch(`${host}/3/device/${cihaz}`, {method: 'POST', headers: {
    'authorization': `bearer ${apnsJwt.j}`, 'apns-topic': ayar.paket, 'apns-push-type': 'alert', 'apns-priority': '10', 'content-type': 'application/json'},
    body: JSON.stringify({aps: {alert: {title: bildirim.baslik, body: bildirim.metin}, sound: 'default'}, hedef: bildirim.hedef})});
  const metin = r.ok ? '' : await r.text().catch(() => '');
  return {ok: r.ok, durum: r.status, olu: r.status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(metin), mesaj: metin};
}

// ------------------------------------------------------------------ FCM (Android uygulaması)
let fcmErisim = null;
export async function fcmGonder(cihaz, bildirim, hesapJson) {
  const h = typeof hesapJson === 'string' ? JSON.parse(hesapJson) : hesapJson;
  if (!fcmErisim || Date.now() > fcmErisim.bitis) {
    const k = await crypto.subtle.importKey('pkcs8', pemCoz(h.private_key), {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
    const simdi = Math.floor(Date.now() / 1000);
    const tokenUri = h.token_uri || 'https://oauth2.googleapis.com/token';
    const jwt = await jwtImzala({alg: 'RS256', typ: 'JWT'},
      {iss: h.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: tokenUri, iat: simdi, exp: simdi + 3600}, k, {name: 'RSASSA-PKCS1-v1_5'});
    const r = await fetch(tokenUri, {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt})});
    if (!r.ok) throw new Error('FCM erişim anahtarı alınamadı: ' + await r.text());
    const j = await r.json();
    fcmErisim = {t: j.access_token, bitis: Date.now() + (j.expires_in - 120) * 1000};
  }
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${h.project_id}/messages:send`, {method: 'POST',
    headers: {'authorization': `Bearer ${fcmErisim.t}`, 'content-type': 'application/json'},
    body: JSON.stringify({message: {token: cihaz, notification: {title: bildirim.baslik, body: bildirim.metin},
      data: {hedef: JSON.stringify(bildirim.hedef || {})}, android: {priority: 'high', notification: {sound: 'default'}}}})});
  const metin = r.ok ? '' : await r.text().catch(() => '');
  return {ok: r.ok, durum: r.status, olu: r.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(metin), mesaj: metin};
}

// ------------------------------------------------------------------ istek işleyici
const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'};
const yanit = (veri, durum = 200) => new Response(JSON.stringify(veri), {status: durum, headers: {...CORS, 'Content-Type': 'application/json'}});

const ortam = (ad) => (globalThis.Deno?.env.get(ad) || '').trim();
function servisAnahtari() {
  const eski = ortam('SUPABASE_SERVICE_ROLE_KEY');
  if (eski) return eski;
  try { const j = JSON.parse(ortam('SUPABASE_SECRET_KEYS') || '{}'); return j.default || Object.values(j)[0] || ''; } catch { return ''; }
}

// Veritabanı işlemleri (test için değiştirilebilir)
export function veritabani() {
  const sb = createClient(ortam('SUPABASE_URL'), servisAnahtari(), {auth: {persistSession: false, autoRefreshToken: false}});
  const h = ({data, error}) => { if (error) throw new Error(error.message); return data; };
  return {
    async ayar(a) { return h(await sb.from('gizli_ayarlar').select('deger').eq('anahtar', a).maybeSingle())?.deger || ''; },
    async ayarYaz(a, d) { h(await sb.from('gizli_ayarlar').upsert({anahtar: a, deger: d}, {onConflict: 'anahtar', ignoreDuplicates: true})); },
    // gönderilmemişse "gönderildi" işaretle ve döndür (iki kez gönderilmesin)
    async bildirimAl(id) { return h(await sb.from('bildirimler').update({gonderildi: new Date().toISOString()}).eq('id', id).is('gonderildi', null).select().maybeSingle()); },
    async cihazlar(k) { return h(await sb.from('cihazlar').select('id, tur, token').eq('kullanici', k)); },
    async cihazSil(id) { h(await sb.from('cihazlar').delete().eq('id', id)); },
    async eskileriTemizle() { h(await sb.from('bildirimler').delete().lt('created_at', new Date(Date.now() - 30 * 864e5).toISOString())); },
  };
}

async function vapidAnahtarlari(db) {
  let acik = await db.ayar('vapid_acik'), gizli = await db.ayar('vapid_gizli');
  if (!acik || !gizli) {
    const v = await vapidUret();
    await db.ayarYaz('vapid_acik', v.acik); await db.ayarYaz('vapid_gizli', v.gizli);
    acik = await db.ayar('vapid_acik'); gizli = await db.ayar('vapid_gizli'); // aynı anda iki çağrı olursa ilk yazılan kazanır
  }
  return {acik, gizli};
}

export async function isle(istek, db) {
  if (istek.method === 'OPTIONS') return new Response('ok', {headers: CORS});
  const url = new URL(istek.url);
  if (istek.method === 'GET' && url.searchParams.has('vapid')) return yanit({anahtar: (await vapidAnahtarlari(db)).acik});
  if (istek.method !== 'POST') return yanit({hata: 'Yalnızca POST'}, 405);

  let govde = {}; try { govde = await istek.json(); } catch {}
  if (!/^[0-9a-f-]{36}$/i.test(String(govde.id || ''))) return yanit({hata: 'Geçersiz istek'}, 400);
  const b = await db.bildirimAl(govde.id);
  if (!b) return yanit({durum: 'zaten gönderildi ya da yok'});

  const cihazlar = await db.cihazlar(b.alici);
  const apns = {anahtar: ortam('APNS_KEY'), anahtarId: ortam('APNS_KEY_ID'), takim: ortam('APNS_TEAM_ID'),
    paket: ortam('APNS_BUNDLE_ID') || 'com.kiralagitsin.app', sandbox: ortam('APNS_SANDBOX') === '1'};
  const fcm = ortam('FCM_SERVICE_ACCOUNT');
  const konu = ortam('VAPID_SUBJECT') || 'mailto:bildirim@kiralagitsin.com';
  const vapid = cihazlar.some(c => c.tur === 'web') ? await vapidAnahtarlari(db) : null;
  const yuk = JSON.stringify({baslik: b.baslik, metin: b.metin, hedef: b.hedef, id: b.id});

  const sonuc = await Promise.all(cihazlar.map(async c => {
    try {
      let r;
      if (c.tur === 'web') r = await webPushGonder(c.token, yuk, vapid, konu);
      else if (c.tur === 'ios') { if (!apns.anahtar || !apns.anahtarId || !apns.takim) return {tur: c.tur, atlandi: 'APNS ayarı yok'}; r = await apnsGonder(c.token, b, apns); }
      else if (c.tur === 'android') { if (!fcm) return {tur: c.tur, atlandi: 'FCM ayarı yok'}; r = await fcmGonder(c.token, b, fcm); }
      else return {tur: c.tur, atlandi: 'bilinmeyen tür'};
      if (r.olu) await db.cihazSil(c.id).catch(() => {});
      return {tur: c.tur, ok: r.ok, durum: r.durum, ...(r.ok ? {} : {mesaj: String(r.mesaj).slice(0, 200)})};
    } catch (err) { return {tur: c.tur, ok: false, mesaj: String(err?.message || err).slice(0, 200)}; }
  }));
  if (Math.random() < 0.05) await db.eskileriTemizle().catch(() => {});
  return yanit({gonderildi: sonuc});
}

if (globalThis.Deno?.serve) {
  Deno.serve(async (istek) => {
    try { return await isle(istek, veritabani()); }
    catch (err) { console.error(err); return yanit({hata: String(err?.message || err)}, 500); }
  });
}
