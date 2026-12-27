const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const db = require('../db');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let resetTableChecked = false;
async function ensurePasswordResetTable() {
  if (resetTableChecked) return;
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS password_resets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_password_resets_token_hash ON password_resets(token_hash)`);
    resetTableChecked = true;
  } catch {
    // Tablo zaten varsa devam et
  }
}

function createMailTransporter() {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });
}

// Kullanıcı kaydı (KVKK aydınlatma ve açık rıza ayrı kaydedilir)
router.post('/register', async (req, res) => {
  const {
    fullName,
    email,
    password,
    role,
    kvkkIlluminationAccepted,
    kvkkExplicitConsentAccepted,
    kvkkConsent
  } = req.body;

  const cleanEmail = (email || '').trim().toLowerCase();
  if (!fullName || !cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Geçerli bir ad soyad ve e-posta adresi girin.' });
  }
  if (!password || typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Şifre en az 8, en fazla 72 karakter olmalıdır.' });
  }
  if (!kvkkIlluminationAccepted && !kvkkConsent) {
    return res.status(400).json({ error: 'Devam etmek için KVKK aydınlatma metnini okuduğunuzu onaylamalısınız.' });
  }

  const safeRole = role === 'business' ? 'business' : 'user';
  try {
    const hash = await bcrypt.hash(password, 12);
    const userRes = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, role, created_at`,
      [fullName.trim(), cleanEmail, hash, safeRole]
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

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email, full_name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({ message: 'Kayıt başarılı.', token, user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
    }
    return res.status(500).json({ error: 'Kayıt sırasında bir hata oluştu.' });
  }
});

// Giriş
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'E-posta ve şifre gereklidir.' });
  }
  try {
    const { rows } = await db.query(
      `SELECT id, full_name, email, password_hash, role, is_active, deleted_at
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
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
      { id: user.id, role: user.role, email: user.email, full_name: user.full_name },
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

// Şifremi Unuttum: Gmail üzerinden tek kullanımlık sıfırlama bağlantısı gönderir
router.post('/forgot-password', async (req, res) => {
  await ensurePasswordResetTable();
  const cleanEmail = (req.body.email || '').trim().toLowerCase();
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ error: 'Lütfen geçerli bir e-posta adresi girin.' });
  }

  const transporter = createMailTransporter();
  if (!transporter) {
    return res.status(503).json({
      error: 'E-posta servisi henüz yapılandırılmadı. Yönetici GMAIL_USER ve GMAIL_APP_PASSWORD ayarlarını eklemelidir.'
    });
  }

  const genericOk = {
    message: 'Eğer bu e-posta adresine kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.'
  };

  try {
    const { rows } = await db.query(
      `SELECT id, full_name, email, is_active, deleted_at FROM users WHERE email = $1`,
      [cleanEmail]
    );
    const user = rows[0];
    if (!user || !user.is_active || user.deleted_at) {
      return res.json(genericOk);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await db.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt]
    );

    const frontendBase = (process.env.FRONTEND_ORIGIN || 'https://nerdebulurum.vercel.app').replace(/\/+$/, '');
    const resetLink = `${frontendBase}/sifre-sifirla?token=${rawToken}`;

    await transporter.sendMail({
      from: `"NeredeBulurum?" <${process.env.GMAIL_USER}>`,
      to: user.email,
      subject: 'NeredeBulurum? — Şifre Sıfırlama Bağlantınız',
      text: `Merhaba ${user.full_name},\n\nŞifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın (30 dakika geçerlidir):\n${resetLink}\n\nBu talebi siz yapmadıysanız bu e-postayı dikkate almayın.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #102A43; border: 1px solid #D9E2EC; border-radius: 16px; padding: 24px;">
          <h2 style="margin: 0 0 12px; color: #102A43;">NeredeBulurum?</h2>
          <p style="font-size: 15px; line-height: 1.5;">Merhaba <strong>${user.full_name}</strong>,</p>
          <p style="font-size: 15px; line-height: 1.5;">Şifrenizi yenilemek için aşağıdaki butona tıklayın. Bu bağlantı güvenlik amacıyla <strong>30 dakika</strong> geçerlidir.</p>
          <p style="margin: 24px 0;">
            <a href="${resetLink}" style="display: inline-block; background-color: #1D4ED8; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 10px;">
              Şifremi Sıfırla
            </a>
          </p>
          <p style="font-size: 12px; color: #627D98;">Bu isteği siz yapmadıysanız hesabınız güvendedir, bu e-postayı silebilirsiniz.</p>
        </div>
      `
    });

    return res.json(genericOk);
  } catch {
    return res.status(500).json({ error: 'E-posta gönderilirken bir sorun oluştu. Lütfen biraz sonra tekrar deneyin.' });
  }
});

// Yeni şifreyi kaydetme
router.post('/reset-password', async (req, res) => {
  await ensurePasswordResetTable();
  const { token, newPassword } = req.body;
  if (!token || typeof token !== 'string' || token.length < 20) {
    return res.status(400).json({ error: 'Geçersiz sıfırlama bağlantısı.' });
  }
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({ error: 'Yeni şifre en az 8, en fazla 72 karakter olmalıdır.' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const { rows } = await db.query(
      `SELECT id, user_id
       FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [tokenHash]
    );
    const resetRow = rows[0];
    if (!resetRow) {
      return res.status(400).json({ error: 'Bu sıfırlama bağlantısı geçersiz veya süresi dolmuş. Lütfen yeniden talep oluşturun.' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newHash, resetRow.user_id]);
    await db.query(`UPDATE password_resets SET used_at = NOW() WHERE id = $1`, [resetRow.id]);

    return res.json({ message: 'Şifreniz başarıyla güncellendi! Artık yeni şifrenizle giriş yapabilirsiniz.' });
  } catch {
    return res.status(500).json({ error: 'Şifre güncellenemedi. Lütfen tekrar deneyin.' });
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