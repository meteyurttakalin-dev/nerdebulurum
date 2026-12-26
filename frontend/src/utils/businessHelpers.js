// Çalışma saatleri analizi, Google Haritalar yol tarifi, WhatsApp kısayolu ve görsel küçültme yardımcıları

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