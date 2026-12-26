require('dotenv').config();
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:4000';
let passed = 0;
let failed = 0;

function report(ok, name, detail = '') {
  if (ok) {
    passed++;
    console.log(`[PASS] ${name}`);
  } else {
    failed++;
    console.log(`[FAIL] ${name}${detail ? ' -> ' + detail : ''}`);
  }
}

async function run() {
  console.log('=== NeredeBulurum Güvenlik Testi Başlıyor ===\n');

  // 1. Güvenlik başlıkları (Helmet)
  const health = await fetch(`${BASE}/api/health`);
  report(
    health.ok && health.headers.get('x-content-type-options') === 'nosniff' && !health.headers.get('x-powered-by'),
    'HTTP Güvenlik Başlıkları (Helmet + X-Powered-By gizli)'
  );

  // 2. Yetkisiz admin erişimi engeli
  const adminRes = await fetch(`${BASE}/api/admin/stats`);
  report(adminRes.status === 401, 'Yetkisiz /api/admin/stats erişimi engellendi (401)', `Gelen: ${adminRes.status}`);

  // 3. Yetkisiz işletme paneli erişimi engeli
  const bizRes = await fetch(`${BASE}/api/businesses/mine/list`);
  report(bizRes.status === 401, 'Yetkisiz /api/businesses/mine/list erişimi engellendi (401)', `Gelen: ${bizRes.status}`);

  // 4. SQL Injection testi (arama ucu)
  const sqliRes = await fetch(`${BASE}/api/search?q=${encodeURIComponent("' OR 1=1 --")}`);
  const sqliData = await sqliRes.json().catch(() => ({}));
  report(
    sqliRes.status === 200 && Array.isArray(sqliData.results) && sqliData.results.length === 0,
    'SQL Injection koruması (parametreli sorgu)',
    `Status: ${sqliRes.status}, Sonuç: ${sqliData.results?.length}`
  );

  // 5. KVKK gizlilik testi: /api/needs herkese açık listede contact_info sızmamalı
  const needsRes = await fetch(`${BASE}/api/needs`);
  const needsData = await needsRes.json().catch(() => ({}));
  const hasLeakedContact = (needsData.needs || []).some((n) => 'contact_info' in n);
  report(needsRes.status === 200 && !hasLeakedContact, 'KVKK gizlilik testi (/api/needs iletişim bilgisi gizli)');

  // 6. Bozuk JSON gönderiminde stack trace sızmaması
  const badJsonRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bozuk-json'
  });
  const badJsonText = await badJsonRes.text();
  report(
    badJsonRes.status === 400 && !badJsonText.includes('SyntaxError') && !badJsonText.includes('node_modules'),
    'Bozuk JSON hata sızdırmazlığı (400, stack trace yok)',
    `Status: ${badJsonRes.status}`
  );

  // 7. Güçlü JWT_SECRET kontrolü
  const jwtLen = (process.env.JWT_SECRET || '').length;
  report(jwtLen >= 32, 'Güçlü JWT_SECRET (>= 32 karakter)', `Mevcut uzunluk: ${jwtLen}`);

  // 8. .gitignore kontrolü (.env GitHub'a sızmamalı)
  const rootGitignore = path.resolve(__dirname, '..', '.gitignore');
  const backGitignore = path.resolve(__dirname, '.gitignore');
  const gitignoreContent =
    (fs.existsSync(rootGitignore) ? fs.readFileSync(rootGitignore, 'utf8') : '') +
    '\n' +
    (fs.existsSync(backGitignore) ? fs.readFileSync(backGitignore, 'utf8') : '');
  report(gitignoreContent.includes('.env'), '.gitignore içinde .env koruması mevcut');

  console.log(`\n=== Sonuç: ${passed} GEÇTİ, ${failed} BAŞARISIZ ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Test çalıştırılamadı (Backend açık mı?):', err.message);
  process.exit(1);
});