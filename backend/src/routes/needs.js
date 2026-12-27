const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();

let needsSchemaChecked = false;
async function ensureNeedsTables() {
  if (needsSchemaChecked) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS need_requests (
      id SERIAL PRIMARY KEY,
      user_id UUID,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      category_slug TEXT DEFAULT '',
      district TEXT NOT NULL,
      bazaar_tag TEXT DEFAULT '',
      contact_name TEXT NOT NULL,
      contact_info TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.query(`ALTER TABLE need_requests ADD COLUMN IF NOT EXISTS user_id UUID`);
  await db.query(`
    CREATE TABLE IF NOT EXISTS need_responses (
      id SERIAL PRIMARY KEY,
      need_id INTEGER NOT NULL REFERENCES need_requests(id) ON DELETE CASCADE,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      price_note TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  needsSchemaChecked = true;
}

// Giriş yapmış kullanıcının kendi talepleri ve esnaf yanıtları
router.get('/mine', requireAuth, async (req, res) => {
  try {
    await ensureNeedsTables();
    const needsRes = await db.query(
      `SELECT id, title, description, category_slug, district, bazaar_tag, status, created_at
       FROM need_requests
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [req.user.id]
    );
    const needs = needsRes.rows;
    if (needs.length === 0) return res.json({ needs: [] });

    const needIds = needs.map((n) => n.id);
    const respRes = await db.query(
      `SELECT r.id, r.need_id, r.business_id, r.message, r.price_note, r.created_at,
              b.name AS business_name, b.district AS business_district, b.phone AS business_phone
       FROM need_responses r
       JOIN businesses b ON b.id = r.business_id
       WHERE r.need_id = ANY($1::int[])
       ORDER BY r.created_at DESC`,
      [needIds]
    );

    const byNeed = new Map();
    for (const r of respRes.rows) {
      if (!byNeed.has(r.need_id)) byNeed.set(r.need_id, []);
      byNeed.get(r.need_id).push(r);
    }

    return res.json({
      needs: needs.map((n) => ({ ...n, responses: byNeed.get(n.id) || [] }))
    });
  } catch {
    return res.status(500).json({ error: 'Talepleriniz alınamadı.' });
  }
});

// Herkese açık İhtiyaç Panosu (KVKK gereği iletişim bilgisi gizlenir)
router.get('/', async (req, res) => {
  try {
    await ensureNeedsTables();
    const district = String(req.query.district || '').trim().slice(0, 60);
    const category = String(req.query.category || '').trim().slice(0, 60);

    const params = [];
    const where = [`nr.status = 'open'`];

    if (district) {
      params.push(district);
      where.push(`nr.district ILIKE $${params.length}`);
    }
    if (category) {
      params.push(category);
      where.push(`nr.category_slug = $${params.length}`);
    }

    const needsRes = await db.query(
      `SELECT nr.id, nr.title, nr.description, nr.category_slug, nr.district, nr.bazaar_tag,
              nr.contact_name, nr.status, nr.created_at
       FROM need_requests nr
       WHERE ${where.join(' AND ')}
       ORDER BY nr.created_at DESC
       LIMIT 30`,
      params
    );

    const needs = needsRes.rows;
    if (needs.length === 0) return res.json({ needs: [] });

    const needIds = needs.map((n) => n.id);
    const respRes = await db.query(
      `SELECT r.id, r.need_id, r.business_id, r.message, r.price_note, r.created_at,
              b.name AS business_name, b.district AS business_district, b.phone AS business_phone
       FROM need_responses r
       JOIN businesses b ON b.id = r.business_id
       WHERE r.need_id = ANY($1::int[])
       ORDER BY r.created_at DESC`,
      [needIds]
    );

    const byNeed = new Map();
    for (const r of respRes.rows) {
      if (!byNeed.has(r.need_id)) byNeed.set(r.need_id, []);
      byNeed.get(r.need_id).push(r);
    }

    return res.json({
      needs: needs.map((n) => ({ ...n, responses: byNeed.get(n.id) || [] }))
    });
  } catch {
    return res.status(500).json({ error: 'İhtiyaç panosu yüklenemedi.' });
  }
});

// Yeni müşteri talebi oluşturma (Hesap zorunlu)
router.post('/', requireAuth, async (req, res) => {
  try {
    await ensureNeedsTables();
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const description = String(req.body?.description || '').trim().slice(0, 600);
    const categorySlug = String(req.body?.categorySlug || '').trim().slice(0, 60);
    const district = String(req.body?.district || '').trim().slice(0, 60);
    const bazaarTag = String(req.body?.bazaarTag || '').trim().slice(0, 60);
    const contactName = String(req.body?.contactName || '').trim().slice(0, 80) || req.user.email.split('@')[0];
    const contactInfo = String(req.body?.contactInfo || req.user.email || '').trim().slice(0, 120);
    const kvkkAccepted = Boolean(req.body?.kvkkAccepted);

    if (!kvkkAccepted) {
      return res.status(400).json({ error: 'Devam etmek için KVKK aydınlatma onayını işaretleyin.' });
    }
    if (title.length < 4) {
      return res.status(400).json({ error: 'Ne aradığınızı en az 4 karakterle yazın.' });
    }
    if (!district) {
      return res.status(400).json({ error: 'Lütfen bir Ankara ilçesi seçin.' });
    }

    const { rows } = await db.query(
      `INSERT INTO need_requests (user_id, title, description, category_slug, district, bazaar_tag, contact_name, contact_info)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, title, district, bazaar_tag, status, created_at`,
      [req.user.id, title, description, categorySlug, district, bazaarTag, contactName, contactInfo]
    );

    return res.status(201).json({
      message: 'Talebiniz Ankara İhtiyaç Panosu\'na eklendi. Gelen yanıtları Hesabım sayfasından takip edebilirsiniz.',
      need: rows[0]
    });
  } catch {
    return res.status(500).json({ error: 'Talep kaydedilemedi.' });
  }
});

// İşletmelerin açık taleplere yanıt bırakması
router.post('/:id/respond', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  try {
    await ensureNeedsTables();
    const needId = Number(req.params.id);
    if (!Number.isInteger(needId) || needId <= 0) {
      return res.status(400).json({ error: 'Geçersiz talep numarası.' });
    }

    const businessId = String(req.body?.businessId || '').trim();
    const message = String(req.body?.message || '').trim().slice(0, 500);
    const priceNote = String(req.body?.priceNote || '').trim().slice(0, 120);

    if (!businessId || message.length < 5) {
      return res.status(400).json({ error: 'İşletme seçimi ve en az 5 karakterlik yanıt mesajı zorunludur.' });
    }

    const ownerCheck = await db.query(
      `SELECT id, name FROM businesses WHERE id = $1 AND owner_id = $2`,
      [businessId, req.user.id]
    );
    if (!ownerCheck.rows[0]) {
      return res.status(403).json({ error: 'Sadece kendi işletmeniz adına yanıt bırakabilirsiniz.' });
    }

    const needCheck = await db.query(
      `SELECT id FROM need_requests WHERE id = $1 AND status = 'open'`,
      [needId]
    );
    if (!needCheck.rows[0]) {
      return res.status(404).json({ error: 'Açık talep bulunamadı.' });
    }

    const { rows } = await db.query(
      `INSERT INTO need_responses (need_id, business_id, message, price_note)
       VALUES ($1, $2, $3, $4)
       RETURNING id, need_id, business_id, message, price_note, created_at`,
      [needId, businessId, message, priceNote]
    );

    return res.status(201).json({
      message: 'Yanıtınız müşterinin talebine eklendi.',
      response: rows[0]
    });
  } catch {
    return res.status(500).json({ error: 'Yanıt gönderilemedi.' });
  }
});

module.exports = router;