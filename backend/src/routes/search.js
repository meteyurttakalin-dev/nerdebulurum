const express = require('express');
const db = require('../db');

const router = express.Router();

let schemaChecked = false;
async function ensureExtraColumns() {
  if (schemaChecked) return;
  try {
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS cover_image_url TEXT`);
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS bazaar_tag TEXT`);
    await db.query(`ALTER TABLE business_items ADD COLUMN IF NOT EXISTS image_url TEXT`);
    schemaChecked = true;
  } catch {
    // Sütun zaten varsa sessizce devam et
  }
}

const ANKARA_DISTRICTS = [
  'Akyurt', 'Altındağ', 'Ayaş', 'Bala', 'Beypazarı',
  'Çamlıdere', 'Çankaya', 'Çubuk', 'Elmadağ', 'Etimesgut',
  'Evren', 'Gölbaşı', 'Güdül', 'Haymana', 'Kahramankazan',
  'Kalecik', 'Keçiören', 'Kızılcahamam', 'Mamak', 'Nallıhan',
  'Polatlı', 'Pursaklar', 'Sincan', 'Şereflikoçhisar', 'Yenimahalle'
];

function fallbackAnalyze(rawQuery) {
  const q = rawQuery.trim().toLowerCase().slice(0, 200);
  let categorySlug = '';
  let categoryLabel = 'Tüm Kategoriler';
  let itemType = '';
  let district = '';
  let searchKeyword = '';

  if (/(bilgisayar|laptop|parça|yedek|ram|menteşe|adaptör|klavye|vida|conta|ekran kartı)/.test(q)) {
    categorySlug = 'yedek-parca';
    categoryLabel = 'Yedek parça';
    itemType = 'product';
    if (/(bilgisayar|laptop)/.test(q)) searchKeyword = 'bilgisayar';
  } else if (/(kitap|cilt|ciltleme|tez|sahaf|olgunlar|zafer)/.test(q)) {
    categorySlug = 'kitap';
    categoryLabel = 'Kitap';
    itemType = 'service';
    if (/(kitap|cilt)/.test(q)) searchKeyword = 'kitap';
  } else if (/(cam|ayna|mobilya|marangoz|özel ölçü|dolap|masa|kesim|siteler)/.test(q)) {
    categorySlug = 'ozel-uretim';
    categoryLabel = 'Özel üretim';
    itemType = 'service';
    if (/cam/.test(q)) searchKeyword = 'cam';
  } else if (/(tamir|servis|bozuk|onarım|elektronik|kart|konsol|süpürge|konya sokak)/.test(q)) {
    categorySlug = 'tamir';
    categoryLabel = 'Tamir';
    itemType = 'service';
    if (/(elektronik|kart)/.test(q)) searchKeyword = 'elektronik';
  } else if (/(mağaza|nerede satılır|hırdavat|satın al|maltepe)/.test(q)) {
    categorySlug = 'magazalar';
    categoryLabel = 'Mağazalar';
    itemType = 'product';
  }

  for (const d of ANKARA_DISTRICTS) {
    if (q.includes(d.toLowerCase())) {
      district = d;
      break;
    }
  }
  if (!district) {
    if (/(kızılay|bahçelievler|tunalı|çayyolu|ümitköy|olgunlar|zafer|maltepe)/.test(q)) district = 'Çankaya';
    else if (/(ostim|ivedik|batıkent|demetevler)/.test(q)) district = 'Yenimahalle';
    else if (/(ulus|siteler|konya sokak)/.test(q)) district = 'Altındağ';
  }

  const stopWords = new Set([
    'ankara', "ankara'da", 'ankarada', 'için', 'yapan', 'yer', 'yakınımda',
    'eski', 'nerede', 'var', 'arıyorum', 'bulabilirim', 'lazım', 'bir'
  ]);
  const words = q.replace(/[.,!?]/g, '').split(/\s+/).filter(Boolean);
  const needsClarification = !categorySlug || words.length <= 1;
  const clarificationQuestion = needsClarification
    ? 'Tamir hizmeti mi yoksa yedek parça / ürün mü arıyorsun? İlçe veya çarşı seçerek sonuçları daraltabilirsin.'
    : '';

  if (!searchKeyword && !categorySlug) {
    searchKeyword = words.find((w) => w.length > 2 && !stopWords.has(w)) || rawQuery.trim();
  }

  return {
    mode: 'rule_based',
    categorySlug,
    categoryLabel,
    itemType,
    district,
    searchKeyword,
    needsClarification,
    clarificationQuestion,
    summary: `İhtiyacın "${categoryLabel}" kategorisinde${district ? ` (${district})` : ''} değerlendirildi. Doğrulanmamış stok bilgileri için gitmeden işletmeden teyit alınız.`
  };
}

async function geminiAnalyze(rawQuery) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || typeof fetch !== 'function') return null;

  const prompt = `Kullanıcının Türkçe aramasını analiz et ve SADECE geçerli JSON döndür.
Kullanıcı araması: "${rawQuery.slice(0, 200)}"
Geçerli categorySlug değerleri: "tamir", "yedek-parca", "magazalar", "kitap", "ozel-uretim", "diger", veya "".
Geçerli itemType değerleri: "product", "service", veya "".
JSON formatı:
{"categorySlug":"","categoryLabel":"","itemType":"","district":"","searchKeyword":"","needsClarification":false,"clarificationQuestion":"","summary":""}
Kurallar: Kesinlikle fiyat veya stok uydurma. searchKeyword kısa bir kök kelime olsun veya kategori yeterliyse boş bırak. summary alanında doğrulanmamış stoklar için işletmeden teyit gerektiğini belirt.`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    return { mode: 'gemini_ai', ...parsed };
  } catch {
    return null;
  }
}

router.get('/categories', async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, name, slug, description FROM categories WHERE is_active = TRUE ORDER BY id ASC`
    );
    return res.json({ categories: rows });
  } catch {
    return res.status(500).json({ error: 'Kategoriler yüklenemedi.' });
  }
});

router.post('/smart', async (req, res) => {
  const raw = String(req.body?.query || '').trim().slice(0, 200);
  if (!raw) {
    return res.status(400).json({ error: 'Analiz için bir arama metni yazın.' });
  }
  const aiResult = await geminiAnalyze(raw);
  const analysis = aiResult || fallbackAnalyze(raw);
  return res.json({ analysis });
});

// Arama ve filtreleme (Semt/Çarşı etiketi + fotoğraf + puan dahil)
router.get('/', async (req, res) => {
  await ensureExtraColumns();

  const q = String(req.query.q || '').trim().slice(0, 120);
  const category = String(req.query.category || '').trim().slice(0, 60);
  const district = String(req.query.district || '').trim().slice(0, 60);
  const bazaar = String(req.query.bazaar || '').trim().slice(0, 60);
  const item_type = String(req.query.item_type || '').trim();
  const verified_only = String(req.query.verified_only || 'false');

  const params = [];
  const where = [`b.verification_status = 'approved'`];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    where.push(`(b.name ILIKE $${idx} OR b.description ILIKE $${idx} OR b.bazaar_tag ILIKE $${idx} OR bi.title ILIKE $${idx})`);
  }
  if (category) {
    params.push(category);
    where.push(`c.slug = $${params.length}`);
  }
  if (district) {
    params.push(district);
    where.push(`b.district ILIKE $${params.length}`);
  }
  if (bazaar) {
    params.push(`%${bazaar}%`);
    const idx = params.length;
    where.push(`(b.bazaar_tag ILIKE $${idx} OR b.address ILIKE $${idx} OR b.name ILIKE $${idx})`);
  }
  if (item_type === 'product' || item_type === 'service') {
    params.push(item_type);
    where.push(`bi.item_type = $${params.length}`);
  }
  if (verified_only === 'true') {
    where.push(`bi.stock_status = 'verified_available'`);
  }

  const sql = `
    SELECT
      b.id, b.name, b.description, b.city, b.district, b.bazaar_tag, b.address,
      b.phone, b.opening_hours, b.is_demo, b.plan_type, b.cover_image_url, b.updated_at,
      c.name AS category_name, c.slug AS category_slug,
      bi.item_type, bi.title AS matched_item, bi.price_note, bi.stock_status, bi.image_url AS item_image_url, bi.last_verified_at,
      rev.avg_rating,
      COALESCE(rev.review_count, 0)::int AS review_count
    FROM businesses b
    JOIN business_items bi ON bi.business_id = b.id
    JOIN categories c ON c.id = bi.category_id
    LEFT JOIN (
      SELECT business_id, ROUND(AVG(rating)::numeric, 1)::float AS avg_rating, COUNT(*)::int AS review_count
      FROM reviews
      GROUP BY business_id
    ) rev ON rev.business_id = b.id
    WHERE ${where.join(' AND ')}
    ORDER BY (bi.stock_status = 'verified_available') DESC, COALESCE(rev.avg_rating, 0) DESC, b.updated_at DESC
    LIMIT 40
  `;

  try {
    const { rows } = await db.query(sql, params);
    const results = rows.map((r) => ({
      ...r,
      stock_warning: r.stock_status === 'verified_available'
        ? 'İşletme tarafından doğrulandı'
        : 'İşletmeden teyit edilmeli'
    }));

    if (q) {
      db.query(
        `INSERT INTO search_logs (raw_query, district, result_count) VALUES ($1, $2, $3)`,
        [q, district || bazaar || 'Ankara', results.length]
      ).catch(() => {});
    }

    return res.json({ count: results.length, results });
  } catch {
    return res.status(500).json({ error: 'Arama sırasında hata oluştu.' });
  }
});

module.exports = router;