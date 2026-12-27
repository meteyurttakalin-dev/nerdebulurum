'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ANKARA_DISTRICTS } from '../data/ankaraDistricts';
import {
  buildMapsUrl,
  buildWhatsAppUrl,
  getBusinessDistance,
  getOpenStatus
} from '../utils/businessHelpers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

const QUICK_EXAMPLES = [
  { label: 'Bilgisayar parçası', value: 'bilgisayar' },
  { label: 'Kitap ciltleme', value: 'kitap' },
  { label: 'Cam kesimi', value: 'cam' },
  { label: 'Elektronik tamir', value: 'elektronik' }
];

const ANKARA_BAZAARS = [
  'Konya Sokak',
  'Ulus',
  'Siteler',
  'Kızılay',
  'Olgunlar',
  'Zafer Çarşısı',
  'Maltepe Pazarı',
  'OSTİM',
  'İvedik OSB',
  'Bahçelievler',
  'Tunalı Hilmi',
  'Batıkent',
  'Çayyolu / Ümitköy',
  'Demetevler'
];

function CategoryIcon({ slug }) {
  const cls = 'w-5 h-5 shrink-0';
  switch (slug) {
    case 'tamir':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case 'yedek-parca':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      );
    case 'magazalar':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      );
    case 'kitap':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'ozel-uretim':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z" />
          <path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
  }
}

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [district, setDistrict] = useState('');
  const [selectedBazaar, setSelectedBazaar] = useState('');
  const [itemType, setItemType] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [sortBy, setSortBy] = useState('verified');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [smartAnalysis, setSmartAnalysis] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);

  const [favorites, setFavorites] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const skipFilterEffectRef = useRef(false);

  useEffect(() => {
    async function loadUnread(token) {
      if (!token) {
        setUnreadCount(0);
        return;
      }
      try {
        const res = await fetch(`${API_URL}/api/businesses/my/unread-count`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        setUnreadCount(Number(data.unreadCount) || 0);
      } catch {}
    }

    try {
      const savedFavs = JSON.parse(localStorage.getItem('nb_favorites') || '[]');
      const savedRecents = JSON.parse(localStorage.getItem('nb_recent_searches') || '[]');
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      const savedToken = localStorage.getItem('nb_token') || '';
      if (Array.isArray(savedFavs)) setFavorites(savedFavs);
      if (Array.isArray(savedRecents)) setRecentSearches(savedRecents);
      if (savedUser) setCurrentUser(savedUser);
      if (savedToken) loadUnread(savedToken);

      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('tab') === 'kaydedilenler') {
        setShowFavoritesOnly(true);
      }
    } catch {}

    function handleTabChange(e) {
      if (e?.detail === 'kaydedilenler') setShowFavoritesOnly(true);
      else if (e?.detail === 'ara') setShowFavoritesOnly(false);
    }
    function handleUnreadChange() {
      try {
        loadUnread(localStorage.getItem('nb_token') || '');
      } catch {}
    }
    window.addEventListener('nb-tab-change', handleTabChange);
    window.addEventListener('nb-unread-changed', handleUnreadChange);
    return () => {
      window.removeEventListener('nb-tab-change', handleTabChange);
      window.removeEventListener('nb-unread-changed', handleUnreadChange);
    };
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/api/search/categories`)
      .then((r) => r.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => setError('Şu an işletme listesine ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.'));
  }, []);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }

  function requestNearestLocation() {
    if (userCoords && sortBy === 'distance') {
      setSortBy('verified');
      notify('Mesafeye göre sıralama kapatıldı.');
      return;
    }

    if (userCoords) {
      setSortBy('distance');
      notify('İşletmeler konumuna göre en yakından uzağa sıralandı.');
      return;
    }

    if (!navigator.geolocation) {
      notify('Tarayıcın konum özelliğini desteklemiyor. İlçeni yukarıdan seçebilirsin.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy('distance');
        setLocating(false);
        notify('Konumun alındı! İşletmeler sana en yakından uzağa sıralandı.');
      },
      () => {
        setLocating(false);
        notify('Konum izni verilmedi. İlçeni yukarıdan elle seçebilirsin.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  function saveRecentSearch(term) {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 4);
      try {
        localStorage.setItem('nb_recent_searches', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }

  function toggleFavorite(businessId) {
    setFavorites((prev) => {
      const exists = prev.includes(businessId);
      const updated = exists ? prev.filter((id) => id !== businessId) : [...prev, businessId];
      try {
        localStorage.setItem('nb_favorites', JSON.stringify(updated));
        window.dispatchEvent(new Event('nb-favorites-changed'));
      } catch {}
      notify(exists ? 'İşletme kaydedilenlerden çıkarıldı.' : 'İşletme kaydedilenlere eklendi.');
      return updated;
    });
  }

  function handleShare(business) {
    const url = `${window.location.origin}/isletme/${business.id}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => notify('İşletme bağlantısı kopyalandı.'));
    } else {
      notify('Bağlantı paylaşıma hazır.');
    }
  }

  async function runSearch(overrides = {}) {
    const qVal = overrides.q !== undefined ? overrides.q : query;
    const catVal = overrides.category !== undefined ? overrides.category : selectedCategory;
    const distVal = overrides.district !== undefined ? overrides.district : district;
    const bazVal = overrides.bazaar !== undefined ? overrides.bazaar : selectedBazaar;
    const typeVal = overrides.itemType !== undefined ? overrides.itemType : itemType;
    const verVal = overrides.verifiedOnly !== undefined ? overrides.verifiedOnly : verifiedOnly;

    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (catVal) params.set('category', catVal);
      if (distVal) params.set('district', distVal);
      if (bazVal) params.set('bazaar', bazVal);
      if (typeVal) params.set('item_type', typeVal);
      if (verVal) params.set('verified_only', 'true');

      const res = await fetch(`${API_URL}/api/search?${params.toString()}`);
      if (!res.ok) throw new Error('Arama başarısız');
      const data = await res.json();

      const seen = new Set();
      const uniqueRows = (data.results || []).filter((row) => {
        const key = `${row.name}|${row.matched_item}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setResults(uniqueRows);
      return uniqueRows.length;
    } catch {
      setError('Arama sonuçları yüklenemedi. Lütfen tekrar deneyin.');
      return 0;
    } finally {
      setLoading(false);
    }
  }

  async function runSmartAnalysis(rawText) {
    const text = rawText.trim();
    if (!text) {
      setSmartAnalysis(null);
      runSearch({ q: '' });
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/search/smart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text })
      });
      if (res.ok) {
        const { analysis } = await res.json();
        setSmartAnalysis(analysis);
        const nextCat = analysis.categorySlug || selectedCategory;
        const nextDist = analysis.district || district;
        if (analysis.district && !district) {
          skipFilterEffectRef.current = true;
          setDistrict(analysis.district);
        }
        const count = await runSearch({
          q: analysis.searchKeyword ?? '',
          category: nextCat,
          district: nextDist
        });
        if (count === 0 && (nextCat || nextDist)) {
          await runSearch({ q: '', category: nextCat, district: nextDist });
        }
        return;
      }
    } catch {}
    runSearch({ q: text });
  }

  useEffect(() => {
    if (skipFilterEffectRef.current) {
      skipFilterEffectRef.current = false;
      return;
    }
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, district, selectedBazaar, itemType, verifiedOnly]);

  function handleSubmit(e) {
    e.preventDefault();
    saveRecentSearch(query);
    setShowFavoritesOnly(false);
    runSmartAnalysis(query);
  }

  function resetAll() {
    skipFilterEffectRef.current = true;
    setQuery('');
    setSelectedCategory('');
    setDistrict('');
    setSelectedBazaar('');
    setItemType('');
    setVerifiedOnly(false);
    setOpenNowOnly(false);
    setShowFavoritesOnly(false);
    setSortBy('verified');
    setSmartAnalysis(null);
    runSearch({ q: '', category: '', district: '', bazaar: '', itemType: '', verifiedOnly: false });
  }

  const visibleResults = useMemo(() => {
    let list = showFavoritesOnly ? results.filter((r) => favorites.includes(r.id)) : [...results];
    if (openNowOnly) {
      list = list.filter((r) => getOpenStatus(r.opening_hours).isOpen === true);
    }

    const withDist = list.map((r) => ({
      ...r,
      _dist: getBusinessDistance(r, userCoords)
    }));

    if (sortBy === 'distance' && userCoords) {
      withDist.sort((a, b) => (a._dist?.km ?? 9999) - (b._dist?.km ?? 9999));
    } else if (sortBy === 'name') {
      withDist.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    } else if (sortBy === 'rating') {
      withDist.sort((a, b) => (Number(b.avg_rating) || 0) - (Number(a.avg_rating) || 0));
    } else if (sortBy === 'verified') {
      withDist.sort((a, b) => (b.stock_status === 'verified_available' ? 1 : 0) - (a.stock_status === 'verified_available' ? 1 : 0));
    }
    return withDist;
  }, [results, showFavoritesOnly, openNowOnly, favorites, sortBy, userCoords]);

  const hasActiveFilters = Boolean(query || selectedCategory || district || selectedBazaar || itemType || verifiedOnly || openNowOnly || showFavoritesOnly || sortBy === 'distance');

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#102A43] pb-16 md:pb-0">
      <header className="bg-white border-b border-[#D9E2EC] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button type="button" onClick={resetAll} className="flex items-center gap-2.5 text-left min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="NeredeBulurum Logo" className="w-9 h-9 rounded-xl shrink-0" />
            <div className="min-w-0">
              <div className="font-extrabold text-[#102A43] text-base sm:text-lg leading-none truncate">
                NeredeBulurum?
              </div>
              <div className="text-[11px] sm:text-xs text-[#486581] mt-0.5 truncate">
                Ankara · 25 İlçe
              </div>
            </div>
          </button>

          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/talep-birak"
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors inline-flex items-center"
            >
              Talep Bırak
            </Link>

            <button
              type="button"
              onClick={() => setShowFavoritesOnly((v) => !v)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                showFavoritesOnly
                  ? 'bg-[#102A43] text-white border-[#102A43]'
                  : 'bg-white text-[#102A43] border-[#D9E2EC] hover:bg-[#F0F4F8]'
              }`}
            >
              <span>Kaydedilenler</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-md ${
                  showFavoritesOnly ? 'bg-white/20 text-white' : 'bg-[#EBF4FF] text-[#1D4ED8]'
                }`}
              >
                {favorites.length}
              </span>
            </button>

            <Link
              href="/hesabim"
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-semibold border border-[#D9E2EC] bg-white hover:bg-[#F0F4F8] text-[#102A43] transition-colors inline-flex items-center gap-1.5"
            >
              <span>{currentUser ? `Hesabım (${currentUser.full_name?.split(' ')[0]})` : 'Hesabım'}</span>
              {unreadCount > 0 && (
                <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold inline-flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/isletme-paneli"
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#EBF4FF] hover:bg-[#DBEAFE] text-[#1E40AF] transition-colors inline-flex items-center"
            >
              İşletme Paneli
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            {showFavoritesOnly ? (
              <button
                type="button"
                onClick={() => setShowFavoritesOnly(false)}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#EBF4FF] text-[#1E40AF]"
              >
                Tümünü Gör
              </button>
            ) : (
              <Link
                href="/talep-birak"
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200"
              >
                Talep Bırak
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className="bg-white border-b border-[#D9E2EC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-11">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#102A43] tracking-tight">
            Ne arıyorsun?
          </h1>
          <p className="text-sm sm:text-base text-[#486581] mt-1">
            Ankara&apos;nın 25 ilçesinde aradığın ürün, yedek parça veya ustayı kolayca bul.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-4 sm:mt-5 bg-[#F8FAFC] border-2 border-[#BCCCDC] focus-within:border-[#1D4ED8] focus-within:bg-white rounded-2xl p-2 flex flex-col md:flex-row gap-2 transition-colors"
          >
            <div className="flex-1 flex items-center">
              <label htmlFor="mainSearch" className="sr-only">Ne arıyorsun?</label>
              <input
                id="mainSearch"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Örnek: Eski bilgisayarım için parça"
                className="w-full min-h-[46px] px-3 text-base text-[#102A43] placeholder-[#829AB1] bg-transparent focus:outline-none"
              />
            </div>

            <div className="md:w-52 md:border-l md:border-[#D9E2EC] md:pl-2">
              <label htmlFor="heroDistrict" className="sr-only">Ankara ilçesi seç</label>
              <select
                id="heroDistrict"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[46px] px-3 text-base font-medium text-[#102A43] bg-white md:bg-transparent border md:border-0 border-[#D9E2EC] rounded-xl focus:outline-none"
              >
                <option value="">Tüm Ankara (25 İlçe)</option>
                {ANKARA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="min-h-[46px] px-7 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base transition-colors shrink-0"
            >
              Ara
            </button>
          </form>

          <div className="mt-3.5 flex items-center gap-2 text-sm overflow-x-auto no-scrollbar pb-1">
            <span className="font-semibold text-[#627D98] shrink-0">
              {recentSearches.length > 0 ? 'Son:' : 'Örnek:'}
            </span>
            {(recentSearches.length > 0
              ? recentSearches.map((r) => ({ label: r, value: r }))
              : QUICK_EXAMPLES
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setQuery(item.value);
                  setShowFavoritesOnly(false);
                  runSmartAnalysis(item.value);
                }}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#F0F4F8] hover:bg-[#D9E2EC] text-[#243B53] font-medium transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-xs overflow-x-auto no-scrollbar pb-1">
            <span className="font-bold text-[#486581] shrink-0 mr-1">Ankara Çarşıları:</span>
            {ANKARA_BAZAARS.map((baz) => {
              const active = selectedBazaar === baz;
              return (
                <button
                  key={baz}
                  type="button"
                  onClick={() => setSelectedBazaar(active ? '' : baz)}
                  className={`shrink-0 px-2.5 py-1 rounded-full font-semibold border transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-[#334E68] border-[#D9E2EC] hover:border-[#1D4ED8]'
                  }`}
                >
                  {baz}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 flex-1 space-y-5 sm:space-y-7">
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(active ? '' : cat.slug)}
                  className={`min-h-[50px] sm:min-h-[54px] px-3 py-2.5 rounded-xl border font-semibold text-sm flex items-center gap-2 transition-colors text-left ${
                    active
                      ? 'bg-[#102A43] text-white border-[#102A43]'
                      : 'bg-white text-[#102A43] border-[#D9E2EC] hover:border-[#1D4ED8]'
                  }`}
                >
                  <span className={active ? 'text-sky-300' : 'text-[#1D4ED8]'}>
                    <CategoryIcon slug={cat.slug} />
                  </span>
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {smartAnalysis && (
          <section className="bg-[#EBF4FF] border border-[#BFDBFE] rounded-2xl p-4 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase text-[#102A43]">Akıllı İhtiyaç Analizi</span>
              {smartAnalysis.categoryLabel && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-white text-[#1E40AF] border border-[#BFDBFE]">
                  {smartAnalysis.categoryLabel}
                </span>
              )}
              {smartAnalysis.district && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-white text-[#102A43] border border-[#BFDBFE]">
                  {smartAnalysis.district}
                </span>
              )}
            </div>
            <p className="text-sm text-[#243B53]">{smartAnalysis.summary}</p>
            {smartAnalysis.needsClarification && smartAnalysis.clarificationQuestion && (
              <p className="text-xs font-semibold text-[#1E40AF]">{smartAnalysis.clarificationQuestion}</p>
            )}
          </section>
        )}

        <section>
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-4 mb-4 sm:mb-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#102A43]">
                  {showFavoritesOnly ? 'Kaydettiğin işletmeler' : 'Yakınındaki işletmeler'}
                </h2>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E40AF]">
                  {visibleResults.length} sonuç
                </span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs sm:text-sm font-semibold text-[#1D4ED8] hover:underline"
                >
                  Filtreleri Temizle
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap">
              <button
                type="button"
                onClick={requestNearestLocation}
                disabled={locating}
                className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                  sortBy === 'distance' && userCoords
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-[#EBF4FF] text-[#1E40AF] border-[#BFDBFE] hover:bg-[#DBEAFE]'
                }`}
              >
                {locating
                  ? 'Konum alınıyor...'
                  : sortBy === 'distance' && userCoords
                  ? '📍 En Yakınlar Aktif ✓'
                  : '📍 Bana En Yakın'}
              </button>

              <div className="inline-flex shrink-0 rounded-xl bg-[#F0F4F8] p-1 border border-[#D9E2EC]">
                {[
                  { id: '', label: 'Tümü' },
                  { id: 'service', label: 'Hizmet' },
                  { id: 'product', label: 'Ürün' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setItemType(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      itemType === tab.id
                        ? 'bg-white text-[#102A43] shadow-sm'
                        : 'text-[#486581] hover:text-[#102A43]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setOpenNowOnly((v) => !v)}
                className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  openNowOnly
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-[#243B53] border-[#D9E2EC] hover:bg-[#F8FAFC]'
                }`}
              >
                {openNowOnly ? '✓ Şu An Açık' : 'Şu An Açık'}
              </button>

              <button
                type="button"
                onClick={() => setVerifiedOnly((v) => !v)}
                className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  verifiedOnly
                    ? 'bg-[#102A43] text-white border-[#102A43]'
                    : 'bg-white text-[#243B53] border-[#D9E2EC] hover:bg-[#F8FAFC]'
                }`}
              >
                {verifiedOnly ? '✓ Doğrulananlar' : 'Doğrulananlar'}
              </button>

              <select
                aria-label="Sıralama"
                value={sortBy}
                onChange={(e) => {
                  if (e.target.value === 'distance' && !userCoords) {
                    requestNearestLocation();
                  } else {
                    setSortBy(e.target.value);
                  }
                }}
                className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border border-[#D9E2EC] bg-white text-[#102A43]"
              >
                <option value="verified">Önce doğrulananlar</option>
                <option value="distance">En yakın (km)</option>
                <option value="rating">En yüksek puan</option>
                <option value="name">İsme göre (A–Z)</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 text-sm sm:text-base rounded-2xl p-4 mb-5">
              {error}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-10 text-center text-base text-[#486581]">
              İşletmeler yükleniyor...
            </div>
          ) : visibleResults.length === 0 ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center space-y-3">
              <p className="text-base font-semibold text-[#102A43]">
                {showFavoritesOnly
                  ? 'Henüz kaydettiğin bir işletme yok.'
                  : openNowOnly
                  ? 'Şu an açık olan eşleşen işletme bulunamadı.'
                  : 'Bu kriterlere uyan işletme bulunamadı.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-5 py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
                >
                  Tüm İşletmeleri Göster
                </button>
                <Link
                  href="/talep-birak"
                  className="px-5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-bold hover:bg-amber-100"
                >
                  Bulamadım, Talep Bırak →
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleResults.map((item) => {
                const isVerified = item.stock_status === 'verified_available';
                const isFav = favorites.includes(item.id);
                const telHref = item.phone ? `tel:${item.phone.replace(/[^0-9+]/g, '')}` : null;
                const waHref = buildWhatsAppUrl(item.phone, item.name, item.matched_item);
                const mapsHref = buildMapsUrl({
                  name: item.name,
                  address: item.address,
                  district: item.district,
                  city: item.city
                });
                const openStatus = getOpenStatus(item.opening_hours);
                const previewPhoto = item.cover_image_url || item.item_image_url;

                return (
                  <article
                    key={`${item.id}-${item.matched_item}`}
                    className="bg-white border border-[#D9E2EC] hover:border-[#1D4ED8] rounded-2xl overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    {previewPhoto && (
                      <div className="h-40 w-full bg-[#F0F4F8] border-b border-[#E2E8F0] overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewPhoto}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                              {item.category_name}
                            </span>
                            {item._dist && (
                              <span className="text-xs font-extrabold px-2.5 py-1 rounded-md bg-sky-50 text-sky-900 border border-sky-200">
                                📍 {item._dist.label}
                              </span>
                            )}
                            {item.bazaar_tag && (
                              <span className="text-xs font-semibold px-2 py-1 rounded-md bg-indigo-50 text-indigo-800">
                                {item.bazaar_tag}
                              </span>
                            )}
                            {item.is_demo && (
                              <span className="text-xs font-semibold px-2 py-1 rounded-md bg-[#F0F4F8] text-[#486581]">
                                Demo
                              </span>
                            )}
                            {openStatus.isOpen !== null && (
                              <span
                                className={`text-xs font-semibold px-2 py-1 rounded-md ${
                                  openStatus.isOpen
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {openStatus.isOpen ? '● Açık' : 'Kapalı'}
                              </span>
                            )}
                            {item.review_count > 0 && (
                              <span className="text-xs font-bold px-2 py-1 rounded-md bg-amber-50 text-amber-800">
                                ★ {Number(item.avg_rating).toFixed(1)} ({item.review_count})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleShare(item)}
                              title="Bağlantıyı kopyala"
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#486581] hover:bg-[#F0F4F8] border border-[#E2E8F0]"
                            >
                              Paylaş
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleFavorite(item.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                isFav
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'text-[#486581] hover:bg-[#F0F4F8] border-[#E2E8F0]'
                              }`}
                            >
                              {isFav ? '★' : '☆'}
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-[#102A43] leading-snug">{item.name}</h3>
                          <p className="text-xs sm:text-sm text-[#486581] mt-1">
                            {item.district}, {item.city} · {openStatus.label}
                          </p>
                        </div>

                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-1">
                          <div className="text-base font-semibold text-[#102A43]">{item.matched_item}</div>
                          <div className="text-sm text-[#486581]">
                            Fiyat: {item.price_note || 'İşletmeden teyit edilmeli'}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3.5 border-t border-[#E2E8F0] space-y-3">
                        <span
                          className={`inline-block text-xs sm:text-sm font-semibold px-3 py-1 rounded-lg border ${
                            isVerified
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          {item.stock_warning}
                        </span>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                          <a
                            href={mapsHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[42px] inline-flex items-center justify-center px-3 py-2 rounded-xl border border-[#BCCCDC] hover:bg-[#F0F4F8] text-[#102A43] text-xs sm:text-sm font-semibold"
                          >
                            Yol Tarifi
                          </a>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[42px] inline-flex items-center justify-center px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
                            >
                              WhatsApp
                            </a>
                          )}
                          {telHref && (
                            <a
                              href={telHref}
                              className="min-h-[42px] inline-flex items-center justify-center px-3 py-2 rounded-xl border border-[#BCCCDC] hover:bg-[#F0F4F8] text-[#102A43] text-xs sm:text-sm font-semibold"
                            >
                              Ara
                            </a>
                          )}
                          <Link
                            href={`/isletme/${item.id}`}
                            className="min-h-[42px] sm:ml-auto inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold transition-colors"
                          >
                            Detaylar
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-white border-t border-[#D9E2EC] py-5 px-4 text-sm text-[#627D98]">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="font-semibold text-[#102A43]">NeredeBulurum? — Ankara Pilot</div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/hesabim" className="hover:text-[#1D4ED8] font-medium">Hesabım</Link>
            <Link href="/talep-birak" className="hover:text-[#1D4ED8] font-medium">Talep Bırak</Link>
            <Link href="/yasal" className="hover:text-[#1D4ED8] font-medium">KVKK &amp; Kullanım Koşulları</Link>
            <Link href="/admin" className="hover:text-[#1D4ED8] font-medium">Yönetici Paneli</Link>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto z-50 bg-[#102A43] text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg text-center md:text-left">
          {toast}
        </div>
      )}
    </div>
  );
}