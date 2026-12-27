const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://nerdebulurum.vercel.app').replace(/\/+$/, '');

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/talep-birak', '/isletme/'],
        disallow: ['/admin', '/isletme-paneli', '/backend/']
      }
    ],
    sitemap: `${SITE_URL}/sitemap.xml`
  };
}