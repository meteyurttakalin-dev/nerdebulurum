'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [favCount, setFavCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeHomeTab, setActiveHomeTab] = useState('ara');

  useEffect(() => {
    function syncFavs() {
      try {
        const saved = JSON.parse(localStorage.getItem('nb_favorites') || '[]');
        setFavCount(Array.isArray(saved) ? saved.length : 0);
      } catch {
        setFavCount(0);
      }
    }

    async function syncUnread() {
      try {
        const token = localStorage.getItem('nb_token') || '';
        if (!token) {
          setUnreadCount(0);
          return;
        }
        const res = await fetch(`${API_URL}/api/businesses/my/unread-count`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        setUnreadCount(Number(data.unreadCount) || 0);
      } catch {
        // Sessizce geç
      }
    }

    function syncTab(e) {
      if (e?.detail === 'kaydedilenler' || e?.detail === 'ara') {
        setActiveHomeTab(e.detail);
      }
    }

    syncFavs();
    syncUnread();
    try {
      const params = new URLSearchParams(window.location.search);
      setActiveHomeTab(params.get('tab') === 'kaydedilenler' ? 'kaydedilenler' : 'ara');
    } catch {}

    window.addEventListener('storage', syncFavs);
    window.addEventListener('storage', syncUnread);
    window.addEventListener('nb-favorites-changed', syncFavs);
    window.addEventListener('nb-unread-changed', syncUnread);
    window.addEventListener('nb-tab-change', syncTab);
    return () => {
      window.removeEventListener('storage', syncFavs);
      window.removeEventListener('storage', syncUnread);
      window.removeEventListener('nb-favorites-changed', syncFavs);
      window.removeEventListener('nb-unread-changed', syncUnread);
      window.removeEventListener('nb-tab-change', syncTab);
    };
  }, [pathname]);

  function handleHomeTabClick(tabName) {
    setActiveHomeTab(tabName);
    window.dispatchEvent(new CustomEvent('nb-tab-change', { detail: tabName }));
  }

  const items = [
    {
      href: '/',
      label: 'Ara',
      active: pathname === '/' && activeHomeTab === 'ara',
      onClick: () => handleHomeTabClick('ara'),
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      )
    },
    {
      href: '/?tab=kaydedilenler',
      label: 'Kayıtlı',
      active: pathname === '/' && activeHomeTab === 'kaydedilenler',
      badge: favCount,
      badgeClass: 'bg-[#1D4ED8] text-white',
      onClick: () => handleHomeTabClick('kaydedilenler'),
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      )
    },
    {
      href: '/isletme-paneli',
      label: 'İşletme',
      active: pathname.startsWith('/isletme-paneli'),
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      )
    },
    {
      href: '/hesabim',
      label: 'Hesabım',
      active: pathname.startsWith('/hesabim'),
      badge: unreadCount,
      badgeClass: 'bg-red-600 text-white',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      )
    }
  ];

  return (
    <nav
      aria-label="Mobil alt menü"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#D9E2EC] shadow-[0_-4px_16px_rgba(16,42,67,0.06)]"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-1">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={item.onClick}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 transition-colors ${
              item.active
                ? 'text-[#1D4ED8] bg-[#EBF4FF] font-bold'
                : 'text-[#486581] hover:text-[#102A43] font-semibold'
            }`}
          >
            <div className="relative">
              {item.icon}
              {item.badge > 0 && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                    item.badgeClass || 'bg-[#1D4ED8] text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-none">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}