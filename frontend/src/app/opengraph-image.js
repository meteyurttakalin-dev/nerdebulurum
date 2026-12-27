import { ImageResponse } from 'next/og';

export const alt = 'NeredeBulurum? — Ankara';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #2563EB 0%, #1E3A8A 55%, #0B162C 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '18px',
              background: '#FFFFFF',
              color: '#102A43',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '36px',
              fontWeight: 800
            }}
          >
            N
          </div>
          <div style={{ fontSize: '28px', fontWeight: 700, color: '#BFDBFE' }}>
            Ankara · 25 İlçe &amp; Çarşılar
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '74px', fontWeight: 800, lineHeight: 1.05, letterSpacing: '-1px' }}>
            NeredeBulurum?
          </div>
          <div style={{ fontSize: '34px', fontWeight: 500, color: '#E2E8F0', lineHeight: 1.3 }}>
            Aradığın nadir ürün, yedek parça veya ustayı Ankara&apos;da tek yerden bul.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '14px' }}>
          <div style={{ padding: '12px 22px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)', fontSize: '22px', fontWeight: 700 }}>
            Konya Sokak
          </div>
          <div style={{ padding: '12px 22px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)', fontSize: '22px', fontWeight: 700 }}>
            Siteler
          </div>
          <div style={{ padding: '12px 22px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)', fontSize: '22px', fontWeight: 700 }}>
            OSTİM
          </div>
          <div style={{ padding: '12px 22px', borderRadius: '14px', background: '#00F0FF', color: '#0B162C', fontSize: '22px', fontWeight: 800 }}>
            Talep Bırak
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}