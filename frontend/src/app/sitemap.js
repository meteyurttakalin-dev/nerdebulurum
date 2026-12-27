const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://nerdebulurum.vercel.app').replace(/\/+$/, '');

export default function sitemap() {
  const now = new Date();
  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1
    },
    {
      url: `${SITE_URL}/talep-birak`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9
    },
    {
      url: `${SITE_URL}/yasal`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3
    }
  ];
}