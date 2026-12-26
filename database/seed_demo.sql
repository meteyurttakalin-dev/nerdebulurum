INSERT INTO categories (name, slug, description) VALUES
  ('Tamir', 'tamir', 'Elektronik, cihaz ve teknik servis hizmetleri'),
  ('Yedek parça', 'yedek-parca', 'Bilgisayar, cihaz ve nadir yedek parçalar'),
  ('Mağazalar', 'magazalar', 'Yerel ve özel ürün mağazaları'),
  ('Kitap', 'kitap', 'Ciltleme, sahaf ve kitap onarımı'),
  ('Özel üretim', 'ozel-uretim', 'Özel ölçü mobilya, cam kesim ve atölyeler'),
  ('Diğer', 'diger', 'Diğer özel yerel hizmetler')
ON CONFLICT (slug) DO NOTHING;

WITH b1 AS (
  INSERT INTO businesses (name, description, city, district, address, phone, opening_hours, verification_status, plan_type, is_demo)
  VALUES (
    '[DEMO] Ostim Bilgisayar & Eski Parça Atölyesi',
    'Üretimi durmuş bilgisayarlar için yedek parça ve kontrol hizmeti (Test verisidir).',
    'Ankara', 'Yenimahalle', 'Ostim Sanayi Bölgesi (Demo Adres), Yenimahalle / Ankara',
    '0 (312) 000 00 01', 'Hafta içi 09:00 - 18:30', 'approved', 'pro_test', TRUE
  ) RETURNING id
)
INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status)
SELECT b1.id, c.id, 'product', 'Eski laptop menteşe, klavye ve DDR3 RAM', 'İşletmeden teyit edilmeli', 'unverified'
FROM b1, categories c WHERE c.slug = 'yedek-parca';

WITH b2 AS (
  INSERT INTO businesses (name, description, city, district, address, phone, opening_hours, verification_status, plan_type, is_demo)
  VALUES (
    '[DEMO] Kızılay Klasik Kitap Ciltleme',
    'Tez, eski kitap onarımı ve bez ciltleme atölyesi (Test verisidir).',
    'Ankara', 'Çankaya', 'Olgunlar Caddesi (Demo Adres), Çankaya / Ankara',
    '0 (312) 000 00 02', 'Hafta içi 09:30 - 19:00', 'approved', 'pro_test', TRUE
  ) RETURNING id
)
INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status, last_verified_at)
SELECT b2.id, c.id, 'service', 'Kitap ve tez ciltleme hizmeti', 'Başlangıç 250 TL (Demo)', 'verified_available', NOW()
FROM b2, categories c WHERE c.slug = 'kitap';

WITH b3 AS (
  INSERT INTO businesses (name, description, city, district, address, phone, opening_hours, verification_status, plan_type, is_demo)
  VALUES (
    '[DEMO] Bahçelievler Cam & Ayna Özel Kesim',
    'Özel ölçü cam ve ayna kesimi (Test verisidir).',
    'Ankara', 'Çankaya', 'Bahçelievler 7. Cadde (Demo Adres), Çankaya / Ankara',
    '0 (312) 000 00 03', 'Hafta içi 08:30 - 18:30', 'approved', 'free', TRUE
  ) RETURNING id
)
INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status)
SELECT b3.id, c.id, 'service', 'Özel ölçü cam ve masa camı kesimi', 'Ölçüye göre değişir', 'unverified'
FROM b3, categories c WHERE c.slug = 'ozel-uretim';

WITH b4 AS (
  INSERT INTO businesses (name, description, city, district, address, phone, opening_hours, verification_status, plan_type, is_demo)
  VALUES (
    '[DEMO] Ulus Elektronik Kart Tamiri',
    'Elektronik kart ve küçük ev aleti onarımı (Test verisidir).',
    'Ankara', 'Altındağ', 'Konya Sokak Pasajı (Demo Adres), Altındağ / Ankara',
    '0 (312) 000 00 05', 'Hafta içi 09:00 - 18:30', 'approved', 'pro_test', TRUE
  ) RETURNING id
)
INSERT INTO business_items (business_id, category_id, item_type, title, price_note, stock_status, last_verified_at)
SELECT b4.id, c.id, 'service', 'Elektronik kart ve cihaz tamiri', 'Arıza tespiti ücretsiz (Demo)', 'verified_available', NOW()
FROM b4, categories c WHERE c.slug = 'tamir';