const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middlewares/auth');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

// Onay bekleyen işletmeler
router.get('/pending-businesses', async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, name, city, district, address, phone, opening_hours, plan_type, created_at
       FROM businesses
       WHERE verification_status = 'pending'
       ORDER BY created_at ASC`
    );
    return res.json({ pending: rows });
  } catch {
    return res.status(500).json({ error: 'Bekleyen işletmeler alınamadı.' });
  }
});

// Tüm işletmeler (Denetim ve askıya alma için)
router.get('/all-businesses', async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, name, city, district, verification_status, plan_type, is_demo, created_at
       FROM businesses
       ORDER BY created_at DESC
       LIMIT 100`
    );
    return res.json({ businesses: rows });
  } catch {
    return res.status(500).json({ error: 'İşletme listesi alınamadı.' });
  }
});

// İşletme onaylama / reddetme / askıya alma (Her işlem denetim tablosuna kaydedilir)
router.patch('/businesses/:id/verify', async (req, res) => {
  const { status, reason = '' } = req.body;
  if (!['approved', 'rejected', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Geçersiz doğrulama durumu.' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE businesses SET verification_status = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id, name, verification_status`,
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'İşletme bulunamadı.' });

    await db.query(
      `INSERT INTO audit_and_reports (actor_id, record_kind, target_type, target_id, action, reason)
       VALUES ($1, 'admin_action', 'business', $2, $3, $4)`,
      [req.user.id, req.params.id, `set_status_${status}`, reason.trim()]
    );
    return res.json({ message: 'İşletme durumu güncellendi ve kayıt altına alındı.', business: rows[0] });
  } catch {
    return res.status(500).json({ error: 'İşlem tamamlanamadı.' });
  }
});

// Şikâyetler ve yönetici denetim kayıtları
router.get('/reports', async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, record_kind, target_type, target_id, action, reason, created_at
       FROM audit_and_reports
       ORDER BY created_at DESC
       LIMIT 50`
    );
    return res.json({ records: rows });
  } catch {
    return res.status(500).json({ error: 'Kayıtlar alınamadı.' });
  }
});

// Sistem istatistikleri + Ankara en çok arananlar
router.get('/stats', async (_req, res) => {
  try {
    const [users, businesses, searches, topQueries, openReports] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total FROM users WHERE deleted_at IS NULL`),
      db.query(`SELECT verification_status, COUNT(*)::int AS total FROM businesses GROUP BY verification_status`),
      db.query(`SELECT COUNT(*)::int AS total FROM search_logs`),
      db.query(
        `SELECT LOWER(TRIM(raw_query)) AS query, COUNT(*)::int AS count
         FROM search_logs
         WHERE LENGTH(TRIM(raw_query)) > 1
         GROUP BY LOWER(TRIM(raw_query))
         ORDER BY count DESC
         LIMIT 10`
      ),
      db.query(`SELECT COUNT(*)::int AS total FROM audit_and_reports WHERE record_kind = 'user_report'`)
    ]);
    return res.json({
      total_users: users.rows[0].total,
      businesses_by_status: businesses.rows,
      total_searches: searches.rows[0].total,
      total_reports: openReports.rows[0].total,
      top_queries: topQueries.rows
    });
  } catch {
    return res.status(500).json({ error: 'İstatistikler alınamadı.' });
  }
});

module.exports = router;