require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const searchRoutes = require('./routes/search');
const businessRoutes = require('./routes/businesses');
const adminRoutes = require('./routes/admin');
const needRoutes = require('./routes/needs');

if (!process.env.JWT_SECRET) {
  console.error('KRİTİK HATA: backend/.env içinde JWT_SECRET tanımlı olmalıdır.');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.warn('GÜVENLİK UYARISI: Yayınlamadan önce backend/.env içindeki JWT_SECRET değerini en az 32 karakterlik rastgele bir anahtar yapın.');
}

const app = express();
const PORT = process.env.PORT || 4000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

const allowedOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_ORIGIN
].filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || /^https:\/\/[a-z0-9-]+\.[a-z0-9.-]*devtunnels\.ms$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS engellendi'));
  }
}));

app.use(express.json({ limit: '1mb' }));

// Genel API hız sınırı
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çok fazla istek gönderdiniz. Lütfen biraz bekleyip tekrar deneyin.' }
}));

// Giriş / Kayıt kaba kuvvet (brute-force) koruması
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çok fazla giriş/kayıt denemesi. 15 dakika sonra tekrar deneyin.' }
});

// Talep bırakma spam koruması
const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Kısa sürede çok fazla gönderim yaptınız. Lütfen biraz bekleyin.' }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'NeredeBulurum API' });
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/admin', adminRoutes);
app.post('/api/needs', writeLimiter);
app.use('/api/needs', needRoutes);

// Bilinmeyen API uçları için temiz 404
app.use('/api/', (_req, res) => {
  res.status(404).json({ error: 'İstenen uç nokta bulunamadı.' });
});

// Bozuk JSON veya beklenmedik hatalarda teknik bilgi (stack trace) sızdırma
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz JSON istek formatı.' });
  }
  if (err && err.message === 'CORS engellendi') {
    return res.status(403).json({ error: 'Bu kaynaktan erişime izin verilmiyor.' });
  }
  return res.status(500).json({ error: 'Sunucu hatası oluştu.' });
});

app.listen(PORT, () => {
  console.log(`NeredeBulurum API http://localhost:${PORT} adresinde çalışıyor.`);
});