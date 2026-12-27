const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

let schemaChecked = false;
async function ensureExtraColumns() {
  if (schemaChecked) return;
  try {
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS cover_image_url TEXT`);
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS bazaar_tag TEXT`);
    await db.query(`ALTER TABLE business_items ADD COLUMN IF NOT EXISTS image_url TEXT`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS user_id UUID`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS reply_message TEXT`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ`);
    schemaChecked = true;
  } catch {}
}

function sanitizeImageUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 95000) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  return '';
}

// Giriş yapmış normal kullanıcının işletmelere sorduğu sorular ve gelen yanıtlar
router.get('/my/inquiries', requireAuth, async (req, res) => {
  await ensureExtraColumns();
  try {
    const { rows } = await db.query(
      `SELECT i.id, i.business_id, b.name AS business_name, b.district AS business_district,
              b.phone AS business_phone, i.message, i.status, i.reply_message, i.replied_at, i.created_at
       FROM inquiries i
       JOIN businesses b ON b.id = i.business_id
       WHERE i.user_id = $1
       ORDER BY i.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.json({ inquiries: rows });
  } catch {
    return res.status(500).json({ error: 'Sorularınız alınamadı.' });
  }
});

// İşletme sahibinin kendi işletmeleri, ürünleri ve gelen müşteri talepleri
router.get('/mine/list', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureExtraColumns();
  try {
    const bizRes = await db.query(
      `SELECT id, name, description, city, district, bazaar_tag, address, phone, opening_hours,
              verification_status, plan_type, is_demo, cover_image_url, created_at, updated_at
       FROM businesses
       WHERE owner_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    const businesses = bizRes.rows;
    if (businesses.length === 0) {
      return res.json({ businesses: [], items: [], inquiries: [] });
    }

    const ids = businesses.map((b) => b.id);
    const [itemsRes, inqRes] = await Promise.all([
      db.query(
        `SELECT bi.id, bi.business_id, bi.item_type, bi.title, bi.price_note, bi.stock_status,
                bi.image_url, bi.last_verified_at, c.name AS category_name
         FROM business_items bi
         JOIN categories c ON c.id = bi.category_id
         WHERE bi.business_id = ANY($1::uuid[])
         ORDER BY bi.created_at DESC`,
        [ids]
      ),
      db.query(
        `SELECT i.id, i.business_id, b.name AS business_name, i.contact_name, i.message,
                i.status, i.reply_message, i.replied_at, i.created_at
         FROM inquiries i
         JOIN businesses b ON b.id = i.business_id
         WHERE i.business_id = ANY($1::uuid[])
         ORDER BY i.created_at DESC
         LIMIT 50`,
        [ids]
      )
    ]);

    return res.json({ businesses, items: itemsRes.rows, inquiries: inqRes.rows });
  } catch {
    return res.status(500).json({ error: 'İşletme paneli verileri alınamadı.' });
  }
});

// Gelen müşteri parça/stok sorusuna işletme yanıtı bırakma
router.patch('/:id/inquiries/:inquiryId/reply', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureExtraColumns();
  const replyMessage = String(req.body?.replyMessage || '').trim().slice(0, 600);
  if (replyMessage.length < 3) {
    return res.status(400).json({ error: 'Lütfen en az 3 karakterlik bir yanıt yazın.' });
  }
  try {
    const ownerCheck = await db.query(
      `SELECT id FROM businesses WHERE id = $1 AND owner_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!ownerCheck.rows[0]) {
      return res.status(403).json({ error: 'Bu işletmenin sorularını yanıtlama yetkiniz yok.' });
    }
    const { rows } = await db.query(
      `UPDATE inquiries
       SET reply_message = $1, status = 'replied', replied_at = NOW()
       WHERE id = $2 AND business_id = $3
       RETURNING id, status, reply_message, replied_at`,
      [replyMessage, req.params.inquiryId, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Müşteri talebi bulunamadı.' });
    return res.json({ message: 'Yanıtınız kaydedildi ve müşterinin hesabına iletildi.', inquiry: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Yanıt kaydedilemedi.' });
  }
});

// İşletme vitrin fotoğrafını güncelleme
router.patch('/:id/photo', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureExtraColumns();
  const safeUrl = sanitizeImageUrl(req.body.coverImageUrl);
  if (req.body.coverImageUrl && !safeUrl) {
    return res.status(400).json({ error: 'Geçerli bir fotoğraf bağlantısı veya küçük görsel seçin.' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE businesses SET cover_image_url = $1, updated_at = NOW()
       WHERE id = $2 AND owner_id = $3
       RETURNING id, cover_image_url`,
      [safeUrl || null, req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'İşletme bulunamadı veya yetkiniz yok.' });
    return res.json({ message: 'İşletme fotoğrafı güncellendi.', business: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Fotoğraf güncellenemedi.' });
  }
});

// İşletmeye yeni ürün veya hizmet ekleme
router.post('/:id/items', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureExtraColumns();
  const { categoryId, itemType, title, priceNote, stockStatus, imageUrl } = req.body;
  if (!categoryId || !title || !['product', 'service'].includes(itemType)) {
    return res.status(400).json({ error: 'Kategori, tür (ürün/hizmet) ve başlık zorunludur.' });
  }
  const safeStock = ['verified_available', 'unverified', 'out_of_stock'].includes(stockStatus) ? stockStatus : 'unverified';
  const safeImage = sanitizeImageUrl(imageUrl);
  try {
    const ownerCheck = await db.query(`SELECT id FROM businesses WHERE id = $1 AND owner_id = $2`, [req.params.id, req.user.id]);
    if (!ownerCheck.rows[0]) return res.status(403).json({ error: 'Bu işletmede değişiklik yetkiniz yok.' });

    const { rows } = await db.query(
      `INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status, image_url, last_verified_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, business_id, item_type, title, price_note, stock_status, image_url, last_verified_at`,
      [req.params.id, Number(categoryId), itemType, String(title).trim().slice(0, 140), String(priceNote || '').trim().slice(0, 120), safeStock, safeImage || null, safeStock === 'verified_available' ? new Date() : null]
    );
    return res.status(201).json({ message: 'Ürün/hizmet eklendi.', item: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Ürün/hizmet eklenemedi.' });
  }
});

// Stok güncelleme
router.patch('/:id/items/:itemId/stock', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  const { stockStatus } = req.body;
  if (!['verified_available', 'unverified', 'out_of_stock'].includes(stockStatus)) {
    return res.status(400).json({ error: 'Geçersiz stok durumu.' });
  }
  try {
    const ownerCheck = await db.query(`SELECT id FROM businesses WHERE id = $1 AND owner_id = $2`, [req.params.id, req.user.id]);
    if (!ownerCheck.rows[0]) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const { rows } = await db.query(
      `UPDATE business_items
       SET stock_status = $1, last_verified_at = CASE WHEN $1 = 'verified_available' THEN NOW() ELSE last_verified_at END
       WHERE id = $2 AND business_id = $3
       RETURNING id, stock_status, last_verified_at`,
      [stockStatus, req.params.itemId, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    return res.json({ message: 'Stok durumu güncellendi.', item: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Stok güncellenemedi.' });
  }
});

// Test üyelik planı değiştirme
router.patch('/:id/plan', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  const { planType } = req.body;
  if (!['free', 'pro_test', 'enterprise_test'].includes(planType)) {
    return res.status(400).json({ error: 'Geçersiz test planı.' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE businesses SET plan_type = $1, updated_at = NOW() WHERE id = $2 AND owner_id = $3 RETURNING id, plan_type`,
      [planType, req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'İşletme bulunamadı.' });
    return res.json({ message: 'Test üyelik planınız güncellendi.', business: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Plan güncellenemedi.' });
  }
});

// Herkese açık işletme profili detayı
router.get('/:id', async (req, res) => {
  await ensureExtraColumns();
  try {
    const bizRes = await db.query(
      `SELECT id, name, description, city, district, bazaar_tag, address, phone, opening_hours,
              verification_status, plan_type, is_demo, cover_image_url, updated_at
       FROM businesses WHERE id = $1 AND verification_status = 'approved'`,
      [req.params.id]
    );
    if (!bizRes.rows[0]) return res.status(404).json({ error: 'İşletme bulunamadı.' });

    const [itemsRes, reviewsRes, qaRes] = await Promise.all([
      db.query(
        `SELECT bi.id, bi.item_type, bi.title, bi.price_note, bi.stock_status, bi.image_url, bi.last_verified_at, c.name AS category_name
         FROM business_items bi JOIN categories c ON c.id = bi.category_id WHERE bi.business_id = $1`,
        [req.params.id]
      ),
      db.query(
        `SELECT r.id, r.rating, r.comment, r.is_demo, r.created_at, u.full_name AS author_name
         FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.business_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
        [req.params.id]
      ),
      db.query(
        `SELECT id, contact_name, message, reply_message, replied_at, created_at
         FROM inquiries WHERE business_id = $1 AND reply_message IS NOT NULL AND reply_message <> ''
         ORDER BY replied_at DESC NULLS LAST, created_at DESC LIMIT 15`,
        [req.params.id]
      )
    ]);

    const items = itemsRes.rows.map((item) => ({
      ...item,
      stock_warning: item.stock_status === 'verified_available' ? 'İşletme tarafından doğrulandı' : 'İşletmeden teyit edilmeli'
    }));
    const reviews = reviewsRes.rows;
    const avgRating = reviews.length > 0 ? Number((reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length).toFixed(1)) : null;

    return res.json({
      business: { ...bizRes.rows[0], avg_rating: avgRating, review_count: reviews.length },
      items,
      reviews,
      answered_inquiries: qaRes.rows
    });
  } catch {
    return res.status(500).json({ error: 'İşletme bilgileri alınamadı.' });
  }
});

// Değerlendirme ekleme
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim().slice(0, 600);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Puan 1 ile 5 arasında olmalıdır.' });
  }
  try {
    const { rows } = await db.query(
      `INSERT INTO reviews (user_id, business_id, rating, comment, is_demo) VALUES ($1, $2, $3, $4, FALSE) RETURNING id, rating, comment, created_at`,
      [req.user.id, req.params.id, rating, comment]
    );
    return res.status(201).json({ message: 'Değerlendirmeniz kaydedildi.', review: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Değerlendirme kaydedilemedi.' });
  }
});

// Şikâyet bildirimi
router.post('/:id/report', async (req, res) => {
  const reason = String(req.body.reason || '').trim().slice(0, 500);
  if (reason.length < 5) return res.status(400).json({ error: 'Lütfen şikâyet sebebini kısaca açıklayın.' });
  try {
    await db.query(
      `INSERT INTO audit_and_reports (record_kind, target_type, target_id, action, reason) VALUES ('user_report', 'business', $1, 'report_business', $2)`,
      [req.params.id, reason]
    );
    return res.status(201).json({ message: 'Bildiriminiz yöneticilere iletildi. Teşekkür ederiz.' });
  } catch {
    return res.status(500).json({ error: 'Bildirim gönderilemedi.' });
  }
});

// Yeni işletme başvurusu
router.post('/', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureExtraColumns();
  const { name, description, city = 'Ankara', district, bazaarTag, address, phone, opening_hours, coverImageUrl } = req.body;
  if (!name || !district || !address) return res.status(400).json({ error: 'İşletme adı, ilçe ve adres zorunludur.' });
  const safeCover = sanitizeImageUrl(coverImageUrl);
  const safeBazaar = String(bazaarTag || '').trim().slice(0, 60) || null;
  try {
    const { rows } = await db.query(
      `INSERT INTO businesses (owner_id, name, description, city, district, bazaar_tag, address, phone, opening_hours, cover_image_url, verification_status, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', FALSE)
       RETURNING id, name, bazaar_tag, verification_status, cover_image_url, created_at`,
      [req.user.id, String(name).trim().slice(0, 120), String(description || '').trim().slice(0, 800), String(city || 'Ankara').trim().slice(0, 50), String(district).trim().slice(0, 60), safeBazaar, String(address).trim().slice(0, 300), String(phone || '').trim().slice(0, 40), String(opening_hours || '').trim().slice(0, 120), safeCover || null]
    );
    return res.status(201).json({ message: 'Başvurunuz alındı. Yönetici onayından sonra yayınlanacaktır.', business: rows[0] });
  } catch {
    return res.status(500).json({ error: 'İşletme kaydı oluşturulamadı.' });
  }
});

// Müşteriden işletmeye stok/hizmet teyit talebi (Hesap zorunlu)
router.post('/:id/inquiries', requireAuth, async (req, res) => {
  await ensureExtraColumns();
  const contactName = String(req.body?.contactName || '').trim().slice(0, 80) || req.user.email.split('@')[0];
  const message = String(req.body?.message || '').trim().slice(0, 600);
  if (message.length < 5) {
    return res.status(400).json({ error: 'Lütfen ihtiyacınızı kısaca açıklayın.' });
  }
  try {
    const { rows } = await db.query(
      `INSERT INTO inquiries (business_id, user_id, contact_name, message)
       VALUES ($1, $2, $3, $4) RETURNING id, status, created_at`,
      [req.params.id, req.user.id, contactName, message]
    );
    return res.status(201).json({
      message: 'Sorunuz işletmeye iletildi. Yanıt geldiğinde Hesabım sayfanızda göreceksiniz.',
      inquiry: rows[0]
    });
  } catch {
    return res.status(500).json({ error: 'Talep gönderilemedi.' });
  }
});

module.exports = router;