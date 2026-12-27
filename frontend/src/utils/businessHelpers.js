// Çalışma saatleri analizi, Google Haritalar yol tarifi, WhatsApp kısayolu, görsel küçültme ve mesafe hesaplama yardımcıları

const ANKARA_BAZAAR_COORDS = {
  'konya sokak': [39.9412, 32.8554],
  'ulus': [39.9418, 32.8543],
  'siteler': [39.9612, 32.8998],
  'kızılay': [39.9208, 32.8541],
  'olgunlar': [39.9145, 32.8568],
  'zafer çarşısı': [39.9234, 32.8543],
  'maltepe pazarı': [39.9242, 32.8458],
  'ostim': [39.9742, 32.7422],
  'ivedik osb': [39.9922, 32.7524],
  'bahçelievler': [39.9219, 32.8229],
  'tunalı hilmi': [39.9052, 32.8606],
  'batıkent': [39.9687, 32.7289],
  'çayyolu / ümitköy': [39.8935, 32.6956],
  'demetevler': [39.9631, 32.7897]
};

const ANKARA_DISTRICT_COORDS = {
  'akyurt': [40.1328, 33.0847],
  'altındağ': [39.9482, 32.8696],
  'ayaş': [40.0175, 32.3333],
  'bala': [39.5553, 33.1233],
  'beypazarı': [40.1675, 31.9211],
  'çamlıdere': [40.4894, 32.4756],
  'çankaya': [39.9032, 32.8597],
  'çubuk': [40.2386, 33.0322],
  'elmadağ': [39.9214, 33.2314],
  'etimesgut': [39.9465, 32.6716],
  'evren': [39.0233, 33.8069],
  'gölbaşı': [39.7916, 32.8055],
  'güdül': [40.2108, 32.2442],
  'haymana': [39.4339, 32.4958],
  'kahramankazan': [40.2053, 32.6836],
  'kalecik': [40.0972, 33.4083],
  'keçiören': [39.9803, 32.8655],
  'kızılcahamam': [40.4706, 32.6503],
  'mamak': [39.9254, 32.9195],
  'nallıhan': [40.1864, 31.3519],
  'polatlı': [39.5842, 32.1472],
  'pursaklar': [40.0394, 32.9022],
  'sincan': [39.9639, 32.5831],
  'şereflikoçhisar': [38.9392, 33.5386],
  'yenimahalle': [39.9647, 32.8108]
};

export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function getBusinessDistance(business, userCoords) {
  if (!userCoords || typeof userCoords.lat !== 'number' || typeof userCoords.lng !== 'number') {
    return null;
  }

  if (typeof business.latitude === 'number' && typeof business.longitude === 'number') {
    const km = calculateDistanceKm(userCoords.lat, userCoords.lng, business.latitude, business.longitude);
    return { km, label: formatDistanceKm(km, false) };
  }

  const bazaarKey = (business.bazaar_tag || '').trim().toLocaleLowerCase('tr-TR');
  if (bazaarKey && ANKARA_BAZAAR_COORDS[bazaarKey]) {
    const [bLat, bLng] = ANKARA_BAZAAR_COORDS[bazaarKey];
    const km = calculateDistanceKm(userCoords.lat, userCoords.lng, bLat, bLng);
    return { km, label: formatDistanceKm(km, true) };
  }

  const distKey = (business.district || '').trim().toLocaleLowerCase('tr-TR');
  if (distKey && ANKARA_DISTRICT_COORDS[distKey]) {
    const [dLat, dLng] = ANKARA_DISTRICT_COORDS[distKey];
    const km = calculateDistanceKm(userCoords.lat, userCoords.lng, dLat, dLng);
    return { km, label: formatDistanceKm(km, true) };
  }

  return null;
}

export function formatDistanceKm(km, isApprox = true) {
  const prefix = isApprox ? '~' : '';
  if (km < 1) {
    const meters = Math.max(100, Math.round((km * 1000) / 50) * 50);
    return `${prefix}${meters} m`;
  }
  return `${prefix}${km.toFixed(1)} km`;
}

export function getOpenStatus(openingHours, now = new Date()) {
  if (!openingHours || typeof openingHours !== 'string') {
    return { isOpen: null, label: 'Saat bilgisi yok' };
  }

  const text = openingHours.trim().toLowerCase();
  if (/(7\/24|24 saat|her saat)/.test(text)) {
    return { isOpen: true, label: '7/24 Açık' };
  }

  const day = now.getDay();
  if (text.includes('hafta içi') && (day === 0 || day === 6)) {
    return { isOpen: false, label: 'Şu an kapalı (Hafta içi açık)' };
  }
  if ((text.includes('pzt-cmt') || text.includes('pazartesi-cumartesi') || text.includes('pazar kapalı')) && day === 0) {
    return { isOpen: false, label: 'Şu an kapalı (Pazar kapalı)' };
  }

  const match = text.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/);
  if (!match) {
    return { isOpen: null, label: openingHours };
  }

  const openMins = Number(match[1]) * 60 + Number(match[2]);
  const closeMins = Number(match[3]) * 60 + Number(match[4]);
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const closeFormatted = `${String(match[3]).padStart(2, '0')}:${match[4]}`;
  const openFormatted = `${String(match[1]).padStart(2, '0')}:${match[2]}`;

  const isOpen = closeMins > openMins
    ? currentMins >= openMins && currentMins < closeMins
    : currentMins >= openMins || currentMins < closeMins;

  if (isOpen) {
    return { isOpen: true, label: `Şu an açık · ${closeFormatted}'a kadar` };
  }
  return { isOpen: false, label: `Şu an kapalı · ${openFormatted}'da açılır` };
}

export function buildMapsUrl({ name = '', address = '', district = '', city = 'Ankara' }) {
  const query = [name, address, district, city].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildWhatsAppUrl(phone, businessName = '', itemTitle = '') {
  if (!phone || typeof phone !== 'string') return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `90${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `90${digits}`;
  }
  const msg = itemTitle
    ? `Merhaba, NeredeBulurum üzerinden ulaşıyorum. "${itemTitle}" için stok ve bilgi teyidi alabilir miyim?`
    : `Merhaba, NeredeBulurum üzerinden ${businessName || 'işletmeniz'} hakkında bilgi almak istiyorum.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

// Tarayıcıda fotoğrafı en fazla 640px genişliğe ve ~40KB JPEG boyutuna küçültür
export function compressImageFile(file, maxWidth = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Lütfen geçerli bir görsel dosyası (JPG, PNG, WebP) seçin.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 90000) {
          resolve(canvas.toDataURL('image/jpeg', 0.5));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Görsel okunamadı.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}