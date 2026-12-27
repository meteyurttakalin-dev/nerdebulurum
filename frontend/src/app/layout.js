import { Plus_Jakarta_Sans } from 'next/font/google';
import MobileBottomNav from '../components/MobileBottomNav';
import PwaRegister from '../components/PwaRegister';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap'
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://nerdebulurum.vercel.app';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'NeredeBulurum? — Ankara Yerel Ürün, Parça ve Usta Arama',
  description: "Ankara'nın 25 ilçesinde ve çarşılarında aradığın nadir ürün, yedek parça veya ustayı kolayca bul.",
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'NeredeBulurum'
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg'
  },
  openGraph: {
    title: 'NeredeBulurum? — Ankara',
    description: "Ankara'nın 25 ilçesinde aradığın nadir ürün, yedek parça veya ustayı kolayca bul.",
    type: 'website',
    locale: 'tr_TR',
    siteName: 'NeredeBulurum?'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NeredeBulurum? — Ankara',
    description: "Ankara'nın 25 ilçesinde aradığın nadir ürün, yedek parça veya ustayı kolayca bul."
  }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#102A43'
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body className={`${plusJakartaSans.className} antialiased bg-[#F5F7FA] text-[#102A43] overflow-x-hidden pb-20 md:pb-0`}>
        <PwaRegister />
        {children}
        <MobileBottomNav />
      </body>
    </html>
  );
}