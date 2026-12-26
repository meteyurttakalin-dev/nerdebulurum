const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Kullanıcı kaydı (KVKK aydınlatma ve açık rıza ayrı kaydedilir)
router.post('/register', async (req, res) => {
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 100) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 150) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = req.body?.role;
  const kvkkIlluminationAccepted = Boolean(req.body?.kvkkIlluminationAccepted);
  const kvkkExplicitConsentAccepted = Boolean(req.body?.kvkkExplicitConsentAccepted);

  if (fullName.length < 2 || !EMAIL_REGEX.test(email) || password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Geçerli ad, e-posta ve 8-72 karakter arası şifre zorunludur.' });
  }
  if (!kvkkIlluminationAccepted) {
    return res.status(400).json({ error: 'Devam etmek için KVKK aydınlatma metnini okuduğunuzu onaylamalısınız.' });
  }

  const safeRole = role === 'business' ? 'business' : 'user';
  try {
    const hash = await bcrypt.hash(password, 12);
    const userRes = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, role, created_at`,
      [fullName, email, hash, safeRole]
    );
    const user = userRes.rows[0];

    await db.query(
      `INSERT INTO consents (user_id, consent_type) VALUES ($1, 'kvkk_illumination')`,
      [user.id]
    );
    if (kvkkExplicitConsentAccepted) {
      await db.query(
        `INSERT INTO consents (user_id, consent_type) VALUES ($1, 'kvkk_explicit_consent')`,
        [user.id]
      );
    }

    return res.status(201).json({ message: 'Kayıt başarılı.', user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
    }
    return res.status(500).json({ error: 'Kayıt sırasında bir hata oluştu.' });
  }
});

// Giriş
router.post('/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 150) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_REGEX.test(email) || !password || password.length > 72) {
    return res.status(400).json({ error: 'Geçerli e-posta ve şifre gereklidir.' });
  }
  try {
    const { rows } = await db.query(
      `SELECT id, full_name, email, password_hash, role, is_active, deleted_at
       FROM users WHERE email = $1`,
      [email]
    );
    const user = rows[0];
    if (!user || !user.is_active || user.deleted_at) {
      return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
    }
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    return res.json({
      token,
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role }
    });
  } catch {
    return res.status(500).json({ error: 'Giriş sırasında bir hata oluştu.' });
  }
});

// Hesap silme mekanizması
router.delete('/me', requireAuth, async (req, res) => {
  try {
    await db.query(
      `UPDATE users SET is_active = FALSE, deleted_at = NOW() WHERE id = $1`,
      [req.user.id]
    );
    return res.json({ message: 'Hesabınız pasife alındı ve silme işlemi başlatıldı.' });
  } catch {
    return res.status(500).json({ error: 'Hesap silme işlemi tamamlanamadı.' });
  }
});

module.exports = router;