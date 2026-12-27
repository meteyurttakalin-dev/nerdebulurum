const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

let schemaChecked = false;
async function ensureSchemaColumns() {
  if (schemaChecked) return;
  try {
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS cover_image_url TEXT`);
    await db.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS bazaar_tag VARCHAR(100)`);
    await db.query(`ALTER TABLE business_items ADD COLUMN IF NOT EXISTS image_url TEXT`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS reply_message TEXT`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS image_url TEXT`);
    await db.query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS customer_read_at TIMESTAMPTZ`);
    await db.query(`
      CREATE TABLE IF NOT EXISTS inquiry_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        inquiry_id UUID NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
        sender_role VARCHAR(20) NOT NULL CHECK (sender_role IN ('customer', 'business')),
        sender_name VARCHAR(120),
        body TEXT NOT NULL,
        image_url TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_inquiry_messages_inquiry_id ON inquiry_messages(inquiry_id, created_at)`);
    schemaChecked = true;
  } catch {
    // Sütun/tablo zaten mevcutsa devam et
  }
}

function sanitizeImageUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 95000) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  return '';
}

async function attachMessagesToInquiries(inquiries) {
  if (!inquiries || inquiries.length === 0) return [];
  const inqIds = inquiries.map((q) => q.id);
  const { rows: msgRows } = await db.query(
    `SELECT id, inquiry_id, sender_role, sender_name, body, image_url, created_at
     FROM inquiry_messages
     WHERE inquiry_id = ANY($1::uuid[])
     ORDER BY created_at ASC`,
    [inqIds]
  );

  const grouped = new Map();
  for (const m of msgRows) {
    if (!grouped.has(m.inquiry_id)) grouped.set(m.inquiry_id, []);
    grouped.get(m.inquiry_id).push(m);
  }

  return inquiries.map((inq) => ({
    ...inq,
    messages: grouped.get(inq.id) || []
  }));
}

// Giriş yapmış müşterinin kendi sorduğu sorular ve tüm sohbet mesajları
router.get('/my/inquiries', requireAuth, async (req, res) => {
  await ensureSchemaColumns();
  try {
    const { rows } = await db.query(
      `SELECT i.id, i.business_id, b.name AS business_name, b.district AS business_district,
              i.contact_name, i.message, i.image_url, i.status, i.reply_message,
              i.replied_at, i.customer_read_at, i.created_at
       FROM inquiries i
       JOIN businesses b ON b.id = i.business_id
       WHERE i.user_id = $1
       ORDER BY COALESCE(i.replied_at, i.created_at) DESC
       LIMIT 50`,
      [req.user.id]
    );
    const enriched = await attachMessagesToInquiries(rows);
    return res.json({ inquiries: enriched });
  } catch {
    return res.status(500).json({ error: 'Sorularınız alınamadı.' });
  }
});

// Giriş yapmış müşterinin okunmamış esnaf yanıtı sayısı (bildirim rozeti)
router.get('/my/unread-count', requireAuth, async (req, res) => {
  await ensureSchemaColumns();
  try {
    const { rows } = await db.query(
      `SELECT COUNT(*)::int AS unread_count
       FROM inquiries
       WHERE user_id = $1 AND reply_message IS NOT NULL AND customer_read_at IS NULL`,
      [req.user.id]
    );
    return res.json({ unreadCount: rows[0]?.unread_count || 0 });
  } catch {
    return res.status(500).json({ error: 'Bildirim sayısı alınamadı.' });
  }
});

// Müşteri Hesabım sayfasını açınca okunmamış yanıtları okundu olarak işaretle
router.patch('/my/inquiries/mark-read', requireAuth, async (req, res) => {
  await ensureSchemaColumns();
  try {
    await db.query(
      `UPDATE inquiries
       SET customer_read_at = NOW()
       WHERE user_id = $1 AND reply_message IS NOT NULL AND customer_read_at IS NULL`,
      [req.user.id]
    );
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Okundu bilgisi güncellenemedi.' });
  }
});

// İki yönlü sohbet: Müşteri veya işletme sahibi mevcut soruya devam mesajı gönderir
router.post('/inquiries/:inquiryId/messages', requireAuth, async (req, res) => {
  await ensureSchemaColumns();
  const body = (req.body.message || '').trim();
  if (body.length < 2 || body.length > 1000) {
    return res.status(400).json({ error: 'Mesaj en az 2, en fazla 1000 karakter olmalıdır.' });
  }
  const safeImage = sanitizeImageUrl(req.body.imageUrl);
  if (req.body.imageUrl && !safeImage) {
    return res.status(400).json({ error: 'Fotoğraf boyutu çok büyük veya formatı geçersiz.' });
  }

  try {
    const { rows: inqRows } = await db.query(
      `SELECT i.id, i.user_id, i.business_id, b.owner_id, b.name AS business_name
       FROM inquiries i
       JOIN businesses b ON b.id = i.business_id
       WHERE i.id = $1`,
      [req.params.inquiryId]
    );
    const inq = inqRows[0];
    if (!inq) {
      return res.status(404).json({ error: 'Sohbet kaydı bulunamadı.' });
    }

    const isBusinessSide = inq.owner_id === req.user.id || req.user.role === 'admin';
    const isCustomerSide = inq.user_id === req.user.id;

    if (!isBusinessSide && !isCustomerSide) {
      return res.status(403).json({ error: 'Bu sohbete mesaj yazma yetkiniz yok.' });
    }

    const senderRole =
      req.body.asRole === 'business' && isBusinessSide
        ? 'business'
        : req.body.asRole === 'customer' && isCustomerSide
        ? 'customer'
        : isBusinessSide
        ? 'business'
        : 'customer';

    const senderName =
      senderRole === 'business'
        ? inq.business_name
        : req.user.full_name || 'Müşteri';

    const { rows: msgRows } = await db.query(
      `INSERT INTO inquiry_messages (inquiry_id, sender_role, sender_name, body, image_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, inquiry_id, sender_role, sender_name, body, image_url, created_at`,
      [inq.id, senderRole, senderName, body, safeImage || null]
    );

    if (senderRole === 'business') {
      await db.query(
        `UPDATE inquiries
         SET reply_message = $1, replied_at = NOW(), status = 'answered', customer_read_at = NULL
         WHERE id = $2`,
        [body, inq.id]
      );
    } else {
      await db.query(
        `UPDATE inquiries
         SET status = 'open', customer_read_at = NOW()
         WHERE id = $1`,
        [inq.id]
      );
    }

    return res.status(201).json({
      message: senderRole === 'business' ? 'Yanıtınız müşteriye iletildi.' : 'Mesajınız işletmeye iletildi.',
      chatMessage: msgRows[0]
    });
  } catch {
    return res.status(500).json({ error: 'Mesaj gönderilemedi.' });
  }
});

// İşletme sahibinin kendi işletmeleri, ürünleri ve gelen müşteri talepleri
router.get('/mine/list', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureSchemaColumns();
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
                i.image_url, i.status, i.reply_message, i.replied_at, i.created_at
         FROM inquiries i
         JOIN businesses b ON b.id = i.business_id
         WHERE i.business_id = ANY($1::uuid[])
         ORDER BY i.created_at DESC
         LIMIT 50`,
        [ids]
      )
    ]);

    const enrichedInquiries = await attachMessagesToInquiries(inqRes.rows);

    return res.json({
      businesses,
      items: itemsRes.rows,
      inquiries: enrichedInquiries
    });
  } catch {
    return res.status(500).json({ error: 'İşletme paneli verileri alınamadı.' });
  }
});

// İşletme sahibinin gelen müşteri sorusunu yanıtlaması (geriye dönük uyumluluk)
router.patch('/:id/inquiries/:inquiryId/reply', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureSchemaColumns();
  const replyMessage = (req.body.replyMessage || '').trim();
  if (replyMessage.length < 3) {
    return res.status(400).json({ error: 'Lütfen en az 3 karakterlik bir yanıt yazın.' });
  }

  try {
    const ownerCheck = await db.query(
      `SELECT id, name FROM businesses WHERE id = $1 AND owner_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!ownerCheck.rows[0] && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Bu işletmenin sorularını yanıtlama yetkiniz yok.' });
    }

    const { rows } = await db.query(
      `UPDATE inquiries
       SET reply_message = $1, replied_at = NOW(), status = 'answered', customer_read_at = NULL
       WHERE id = $2 AND business_id = $3
       RETURNING id, business_id, contact_name, message, image_url, status, reply_message, replied_at, created_at`,
      [replyMessage, req.params.inquiryId, req.params.id]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: 'Soru kaydı bulunamadı.' });
    }

    await db.query(
      `INSERT INTO inquiry_messages (inquiry_id, sender_role, sender_name, body)
       VALUES ($1, 'business', $2, $3)`,
      [rows[0].id, ownerCheck.rows[0]?.name || 'İşletme', replyMessage]
    );

    return res.json({ message: 'Yanıtınız müşteriye iletildi.', inquiry: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Yanıt kaydedilemedi.' });
  }
});

// İşletme vitrin fotoğrafını güncelleme
router.patch('/:id/photo', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureSchemaColumns();
  const safeUrl = sanitizeImageUrl(req.body.coverImageUrl);
  if (req.body.coverImageUrl && !safeUrl) {
    return res.status(400).json({ error: 'Geçerli bir fotoğraf bağlantısı (https://) veya küçük boyutlu görsel seçin.' });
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
  await ensureSchemaColumns();
  const { categoryId, itemType, title, priceNote, stockStatus, imageUrl } = req.body;
  if (!categoryId || !title || !['product', 'service'].includes(itemType)) {
    return res.status(400).json({ error: 'Kategori, tür (ürün/hizmet) ve başlık zorunludur.' });
  }
  const safeStock = ['verified_available', 'unverified', 'out_of_stock'].includes(stockStatus)
    ? stockStatus
    : 'unverified';
  const safeImage = sanitizeImageUrl(imageUrl);

  try {
    const ownerCheck = await db.query(
      `SELECT id FROM businesses WHERE id = $1 AND owner_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!ownerCheck.rows[0]) {
      return res.status(403).json({ error: 'Bu işletmede değişiklik yetkiniz yok.' });
    }

    const { rows } = await db.query(
      `INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status, image_url, last_verified_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, business_id, item_type, title, price_note, stock_status, image_url, last_verified_at`,
      [
        req.params.id,
        Number(categoryId),
        itemType,
        title.trim(),
        (priceNote || '').trim(),
        safeStock,
        safeImage || null,
        safeStock === 'verified_available' ? new Date() : null
      ]
    );
    return res.status(201).json({ message: 'Ürün/hizmet eklendi.', item: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Ürün/hizmet eklenemedi.' });
  }
});

// Stok / uygunluk durumunu güncelleme
router.patch('/:id/items/:itemId/stock', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  const { stockStatus } = req.body;
  if (!['verified_available', 'unverified', 'out_of_stock'].includes(stockStatus)) {
    return res.status(400).json({ error: 'Geçersiz stok durumu.' });
  }
  try {
    const ownerCheck = await db.query(
      `SELECT id FROM businesses WHERE id = $1 AND owner_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!ownerCheck.rows[0]) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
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
      `UPDATE businesses SET plan_type = $1, updated_at = NOW()
       WHERE id = $2 AND owner_id = $3
       RETURNING id, plan_type`,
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
  await ensureSchemaColumns();
  try {
    const bizRes = await db.query(
      `SELECT id, name, description, city, district, bazaar_tag, address, phone, opening_hours,
              verification_status, plan_type, is_demo, cover_image_url, updated_at
       FROM businesses WHERE id = $1 AND verification_status = 'approved'`,
      [req.params.id]
    );
    if (!bizRes.rows[0]) return res.status(404).json({ error: 'İşletme bulunamadı.' });

    const [itemsRes, reviewsRes, answeredRes] = await Promise.all([
      db.query(
        `SELECT bi.id, bi.item_type, bi.title, bi.price_note, bi.stock_status, bi.image_url, bi.last_verified_at,
                c.name AS category_name
         FROM business_items bi
         JOIN categories c ON c.id = bi.category_id
         WHERE bi.business_id = $1`,
        [req.params.id]
      ),
      db.query(
        `SELECT r.id, r.rating, r.comment, r.is_demo, r.created_at, u.full_name AS author_name
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         WHERE r.business_id = $1
         ORDER BY r.created_at DESC
         LIMIT 20`,
        [req.params.id]
      ),
      db.query(
        `SELECT id, contact_name, message, image_url, reply_message, replied_at, created_at
         FROM inquiries
         WHERE business_id = $1 AND reply_message IS NOT NULL
         ORDER BY replied_at DESC
         LIMIT 15`,
        [req.params.id]
      )
    ]);

    const items = itemsRes.rows.map((item) => ({
      ...item,
      stock_warning: item.stock_status === 'verified_available'
        ? 'İşletme tarafından doğrulandı'
        : 'İşletmeden teyit edilmeli'
    }));

    const reviews = reviewsRes.rows;
    const avgRating = reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length).toFixed(1))
      : null;

    return res.json({
      business: {
        ...bizRes.rows[0],
        avg_rating: avgRating,
        review_count: reviews.length
      },
      items,
      reviews,
      answered_inquiries: answeredRes.rows
    });
  } catch {
    return res.status(500).json({ error: 'İşletme bilgileri alınamadı.' });
  }
});

// Değerlendirme ekleme
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = (req.body.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Puan 1 ile 5 arasında olmalıdır.' });
  }
  try {
    const { rows } = await db.query(
      `INSERT INTO reviews (user_id, business_id, rating, comment, is_demo)
       VALUES ($1, $2, $3, $4, FALSE)
       RETURNING id, rating, comment, created_at`,
      [req.user.id, req.params.id, rating, comment]
    );
    return res.status(201).json({ message: 'Değerlendirmeniz kaydedildi.', review: rows[0] });
  } catch {
    return res.status(500).json({ error: 'Değerlendirme kaydedilemedi.' });
  }
});

// Yanlış bilgi / sahte işletme şikâyet bildirimi
router.post('/:id/report', async (req, res) => {
  const reason = (req.body.reason || '').trim();
  if (reason.length < 5) {
    return res.status(400).json({ error: 'Lütfen şikâyet sebebini kısaca açıklayın.' });
  }
  try {
    await db.query(
      `INSERT INTO audit_and_reports (record_kind, target_type, target_id, action, reason)
       VALUES ('user_report', 'business', $1, 'report_business', $2)`,
      [req.params.id, reason]
    );
    return res.status(201).json({ message: 'Bildiriminiz yöneticilere iletildi. Teşekkür ederiz.' });
  } catch {
    return res.status(500).json({ error: 'Bildirim gönderilemedi.' });
  }
});

// Yeni işletme başvurusu
router.post('/', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  await ensureSchemaColumns();
  const { name, description, city = 'Ankara', district, bazaarTag = '', address, phone, opening_hours, coverImageUrl } = req.body;
  if (!name || !district || !address) {
    return res.status(400).json({ error: 'İşletme adı, ilçe ve adres zorunludur.' });
  }
  const safeCover = sanitizeImageUrl(coverImageUrl);
  try {
    const { rows } = await db.query(
      `INSERT INTO businesses (owner_id, name, description, city, district, bazaar_tag, address, phone, opening_hours, cover_image_url, verification_status, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', FALSE)
       RETURNING id, name, bazaar_tag, verification_status, cover_image_url, created_at`,
      [req.user.id, name.trim(), description || '', city, district.trim(), (bazaarTag || '').trim() || null, address.trim(), phone || '', opening_hours || '', safeCover || null]
    );
    return res.status(201).json({
      message: 'Başvurunuz alındı. Yönetici onayından sonra yayınlanacaktır.',
      business: rows[0]
    });
  } catch {
    return res.status(500).json({ error: 'İşletme kaydı oluşturulamadı.' });
  }
});

// Müşteriden işletmeye stok/hizmet teyit talebi
router.post('/:id/inquiries', requireAuth, async (req, res) => {
  await ensureSchemaColumns();
  const { contactName, message, imageUrl } = req.body;
  if (!message || message.trim().length < 5) {
    return res.status(400).json({ error: 'Lütfen ihtiyacınızı kısaca açıklayın.' });
  }
  const safeImage = sanitizeImageUrl(imageUrl);
  if (imageUrl && !safeImage) {
    return res.status(400).json({ error: 'Fotoğraf boyutu çok büyük veya formatı geçersiz. Lütfen başka bir görsel seçin.' });
  }

  try {
    const finalName = (contactName || req.user.full_name || 'Kullanıcı').trim();
    const { rows } = await db.query(
      `INSERT INTO inquiries (business_id, user_id, contact_name, message, image_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, status, image_url, created_at`,
      [req.params.id, req.user.id, finalName, message.trim(), safeImage || null]
    );
    return res.status(201).json({
      message: 'Sorunuz işletmeye iletildi. Yanıt geldiğinde Hesabım sayfasında görünecek.',
      inquiry: rows[0]
    });
  } catch {
    return res.status(500).json({ error: 'Talep gönderilemedi.' });
  }
});

module.exports = router;