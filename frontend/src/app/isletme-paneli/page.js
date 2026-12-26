'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ANKARA_DISTRICTS, ANKARA_BAZAARS } from '../../data/ankaraDistricts';
import { compressImageFile } from '../../utils/businessHelpers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function BusinessPanelPage() {
  const [mode, setMode] = useState('login');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);

  // Giriş / Kayıt alanları
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [kvkkIllumination, setKvkkIllumination] = useState(false);
  const [kvkkExplicit, setKvkkExplicit] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // Panel verileri
  const [categories, setCategories] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [items, setItems] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [openNeedsCount, setOpenNeedsCount] = useState(0);
  const [panelMsg, setPanelMsg] = useState('');

  // Yeni işletme formu
  const [bizName, setBizName] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizDistrict, setBizDistrict] = useState('Çankaya');
  const [bizBazaar, setBizBazaar] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizHours, setBizHours] = useState('Hafta içi 09:00 - 18:30');
  const [bizPhoto, setBizPhoto] = useState('');

  // Yeni ürün/hizmet formu
  const [selectedBizId, setSelectedBizId] = useState('');
  const [categoryId, setCategoryId] = useState('1');
  const [itemType, setItemType] = useState('service');
  const [itemTitle, setItemTitle] = useState('');
  const [priceNote, setPriceNote] = useState('');
  const [stockStatus, setStockStatus] = useState('unverified');
  const [itemPhoto, setItemPhoto] = useState('');

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('nb_token') || '';
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(savedUser);
      }
    } catch {}

    fetch(`${API_URL}/api/search/categories`)
      .then((r) => r.json())
      .then((d) => {
        const list = d.categories || [];
        setCategories(list);
        if (list[0]) setCategoryId(String(list[0].id));
      })
      .catch(() => {});

    fetch(`${API_URL}/api/needs`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.needs)) setOpenNeedsCount(d.needs.length);
      })
      .catch(() => {});
  }, []);

  async function loadPanelData(activeToken) {
    try {
      const res = await fetch(`${API_URL}/api/businesses/mine/list`, {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      setBusinesses(data.businesses || []);
      setItems(data.items || []);
      setInquiries(data.inquiries || []);
      if (data.businesses?.[0] && !selectedBizId) {
        setSelectedBizId(data.businesses[0].id);
      }
    } catch {}
  }

  useEffect(() => {
    if (token) loadPanelData(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Giriş yapılamadı.');
        return;
      }
      localStorage.setItem('nb_token', data.token);
      localStorage.setItem('nb_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch {
      setAuthError('Sunucuya bağlanılamadı. Backend açık mı kontrol et.');
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
          role: 'business',
          kvkkIlluminationAccepted: kvkkIllumination,
          kvkkExplicitConsentAccepted: kvkkExplicit
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Kayıt oluşturulamadı.');
        return;
      }
      setAuthMsg('İşletme hesabınız oluşturuldu! Şimdi giriş yapabilirsiniz.');
      setMode('login');
    } catch {
      setAuthError('Sunucuya bağlanılamadı. Backend açık mı kontrol et.');
    }
  }

  function handleLogout() {
    try {
      localStorage.removeItem('nb_token');
      localStorage.removeItem('nb_user');
    } catch {}
    setToken('');
    setUser(null);
    setBusinesses([]);
    setItems([]);
    setInquiries([]);
  }

  async function handlePhotoFile(e, setter) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setter(compressed);
      setPanelMsg('Fotoğraf eklendi ve boyutu optimize edildi.');
    } catch (err) {
      setPanelMsg(err.message || 'Fotoğraf okunamadı.');
    }
  }

  async function handleUpdateExistingPhoto(bizId, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPanelMsg('');
    try {
      const compressed = await compressImageFile(file);
      const res = await fetch(`${API_URL}/api/businesses/${bizId}/photo`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ coverImageUrl: compressed })
      });
      const data = await res.json();
      setPanelMsg(data.message || data.error);
      if (res.ok) loadPanelData(token);
    } catch {
      setPanelMsg('Fotoğraf güncellenemedi.');
    }
  }

  async function handleCreateBusiness(e) {
    e.preventDefault();
    setPanelMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: bizName,
          description: bizDesc,
          city: 'Ankara',
          district: bizDistrict,
          bazaarTag: bizBazaar,
          address: bizAddress,
          phone: bizPhone,
          opening_hours: bizHours,
          coverImageUrl: bizPhoto
        })
      });
      const data = await res.json();
      setPanelMsg(data.message || data.error);
      if (res.ok) {
        setBizName('');
        setBizDesc('');
        setBizBazaar('');
        setBizAddress('');
        setBizPhone('');
        setBizPhoto('');
        loadPanelData(token);
      }
    } catch {
      setPanelMsg('İşletme kaydı gönderilemedi.');
    }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    if (!selectedBizId) return;
    setPanelMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/${selectedBizId}/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          categoryId,
          itemType,
          title: itemTitle,
          priceNote,
          stockStatus,
          imageUrl: itemPhoto
        })
      });
      const data = await res.json();
      setPanelMsg(data.message || data.error);
      if (res.ok) {
        setItemTitle('');
        setPriceNote('');
        setItemPhoto('');
        loadPanelData(token);
      }
    } catch {
      setPanelMsg('Ürün/hizmet eklenemedi.');
    }
  }

  async function handleStockChange(bizId, itemId, nextStatus) {
    setPanelMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/${bizId}/items/${itemId}/stock`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ stockStatus: nextStatus })
      });
      const data = await res.json();
      setPanelMsg(data.message || data.error);
      if (res.ok) loadPanelData(token);
    } catch {
      setPanelMsg('Stok durumu güncellenemedi.');
    }
  }

  async function handlePlanChange(bizId, planType) {
    setPanelMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/${bizId}/plan`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ planType })
      });
      const data = await res.json();
      setPanelMsg(data.message || data.error);
      if (res.ok) loadPanelData(token);
    } catch {
      setPanelMsg('Plan güncellenemedi.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43]">
      <header className="bg-white border-b border-[#D9E2EC] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-[#102A43] text-base sm:text-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="NeredeBulurum" className="w-8 h-8 rounded-lg shrink-0" />
            <span>← NeredeBulurum?</span>
          </Link>
          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-sm font-semibold text-[#486581] hidden sm:inline">
                {user.full_name} ({user.role})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-xl border border-[#D9E2EC] text-xs sm:text-sm font-semibold hover:bg-[#F0F4F8]"
              >
                Çıkış Yap
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!token ? (
          <div className="max-w-md mx-auto bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-[#102A43]">İşletme Paneli</h1>
              <p className="text-sm text-[#486581] mt-1">
                İşletmeni eklemek ve müşteri taleplerini yönetmek için giriş yap veya hesap oluştur.
              </p>
            </div>

            <div className="grid grid-cols-2 bg-[#F0F4F8] p-1 rounded-xl border border-[#D9E2EC]">
              <button
                type="button"
                onClick={() => { setMode('login'); setAuthError(''); }}
                className={`py-2 rounded-lg text-sm font-bold ${mode === 'login' ? 'bg-white text-[#102A43] shadow-sm' : 'text-[#486581]'}`}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setAuthError(''); }}
                className={`py-2 rounded-lg text-sm font-bold ${mode === 'register' ? 'bg-white text-[#102A43] shadow-sm' : 'text-[#486581]'}`}
              >
                Kayıt Ol
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                {authError}
              </div>
            )}
            {authMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
                {authMsg}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-posta adresin"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifren"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white font-bold text-base"
                >
                  Giriş Yap
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ad Soyad"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-posta adresin"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifre (en az 8 karakter)"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <label className="flex items-start gap-2 text-xs text-[#334E68]">
                  <input
                    type="checkbox"
                    checked={kvkkIllumination}
                    onChange={(e) => setKvkkIllumination(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>KVKK Aydınlatma Metni&apos;ni okudum ve anladım. (Zorunlu)</span>
                </label>
                <label className="flex items-start gap-2 text-xs text-[#334E68]">
                  <input
                    type="checkbox"
                    checked={kvkkExplicit}
                    onChange={(e) => setKvkkExplicit(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>İşletme iletişim ve bilgilendirme amaçlı açık rıza veriyorum. (İsteğe bağlı)</span>
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white font-bold text-base"
                >
                  İşletme Hesabı Oluştur
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Açık Müşteri Talepleri Bildirim Kartı */}
            <section className="bg-[#102A43] text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-[#3B82F6] text-white">
                    {openNeedsCount} Açık Talep
                  </span>
                  <span className="text-sm font-bold">Ankara İhtiyaç Panosu</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200">
                  Ankara&apos;da aradığı ürünü veya ustayı bulamayan müşterilere &quot;Bende var&quot; diyerek doğrudan yanıt ver.
                </p>
              </div>
              <Link
                href="/talep-birak"
                className="shrink-0 min-h-[42px] px-4 py-2 rounded-xl bg-white text-[#102A43] hover:bg-blue-50 font-bold text-xs sm:text-sm inline-flex items-center justify-center"
              >
                Talepleri Gör &amp; Yanıtla →
              </Link>
            </section>

            {panelMsg && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800">
                {panelMsg}
              </div>
            )}

            {/* Mevcut İşletmelerim */}
            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#102A43]">İşletmelerim ({businesses.length})</h2>
              {businesses.length === 0 ? (
                <p className="text-sm text-[#627D98]">Henüz kayıtlı işletmen yok. Aşağıdan yeni işletme başvurusu oluşturabilirsin.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {businesses.map((b) => (
                    <div key={b.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                      {b.cover_image_url && (
                        <div className="h-32 w-full rounded-lg overflow-hidden bg-white border border-[#E2E8F0]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={b.cover_image_url} alt={b.name} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-base text-[#102A43]">{b.name}</div>
                          <div className="text-xs text-[#486581]">
                            {b.district}{b.bazaar_tag ? ` / ${b.bazaar_tag}` : ''}, {b.city} · {b.opening_hours}
                          </div>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                          {b.verification_status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="px-3 py-1.5 rounded-lg bg-white border border-[#BCCCDC] hover:bg-[#F0F4F8] font-semibold cursor-pointer">
                          Vitrin Fotoğrafı Yükle
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUpdateExistingPhoto(b.id, e)}
                            className="hidden"
                          />
                        </label>
                        <select
                          value={b.plan_type}
                          onChange={(e) => handlePlanChange(b.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#BCCCDC] bg-white font-semibold"
                        >
                          <option value="free">Ücretsiz Plan</option>
                          <option value="pro_test">Pro (Test)</option>
                          <option value="enterprise_test">Kurumsal (Test)</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Yeni İşletme Ekle + Ürün/Hizmet Ekle */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleCreateBusiness} className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Yeni İşletme Başvurusu</h2>
                <input
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="İşletme Adı"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={bizDesc}
                  onChange={(e) => setBizDesc(e.target.value)}
                  placeholder="Kısa açıklama (hangi nadir parça/tamir/hizmetleri veriyorsunuz?)"
                  className="w-full border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={bizDistrict}
                    onChange={(e) => setBizDistrict(e.target.value)}
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {ANKARA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    value={bizBazaar}
                    onChange={(e) => setBizBazaar(e.target.value)}
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Çarşı / Semt (Opsiyonel)</option>
                    {ANKARA_BAZAARS.map((b) => (
                      <option key={b.name} value={b.name}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  placeholder="Telefon (Örn: 0312... veya 05...)"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  placeholder="Açık Adres"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  value={bizHours}
                  onChange={(e) => setBizHours(e.target.value)}
                  placeholder="Çalışma Saatleri (Örn: Hafta içi 09:00 - 18:30)"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#486581]">
                    Vitrin Fotoğrafı (İsteğe bağlı)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoFile(e, setBizPhoto)}
                    className="block w-full text-xs text-[#486581]"
                  />
                  {bizPhoto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={bizPhoto} alt="Önizleme" className="h-24 w-40 object-cover rounded-lg border border-[#D9E2EC]" />
                  )}
                </div>
                <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm">
                  Başvuruyu Gönder
                </button>
              </form>

              <form onSubmit={handleAddItem} className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Ürün / Hizmet Ekle</h2>
                <select
                  value={selectedBizId}
                  onChange={(e) => setSelectedBizId(e.target.value)}
                  required
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                >
                  <option value="">İşletme Seç</option>
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value)}
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    <option value="service">Hizmet</option>
                    <option value="product">Ürün / Parça</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Ürün veya hizmet adı (Örn: Eski DDR3 Laptop RAM)"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={priceNote}
                    onChange={(e) => setPriceNote(e.target.value)}
                    placeholder="Fiyat notu (İsteğe bağlı)"
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                  />
                  <select
                    value={stockStatus}
                    onChange={(e) => setStockStatus(e.target.value)}
                    className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    <option value="verified_available">Doğrulanmış Stok</option>
                    <option value="unverified">Teyit Edilmeli</option>
                    <option value="out_of_stock">Stokta Yok</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#486581]">
                    Ürün / Hizmet Fotoğrafı (İsteğe bağlı)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoFile(e, setItemPhoto)}
                    className="block w-full text-xs text-[#486581]"
                  />
                  {itemPhoto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={itemPhoto} alt="Ürün Önizleme" className="h-24 w-40 object-cover rounded-lg border border-[#D9E2EC]" />
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!selectedBizId}
                  className="w-full min-h-[46px] rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white font-bold text-sm disabled:opacity-50"
                >
                  Ürün / Hizmeti Kaydet
                </button>
              </form>
            </div>

            {/* Kayıtlı Ürünler & Gelen Talepler */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Ürün &amp; Hizmetlerim ({items.length})</h2>
                {items.length === 0 ? (
                  <p className="text-sm text-[#627D98]">Henüz ürün veya hizmet eklemedin.</p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((it) => (
                      <div key={it.id} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-[#102A43]">{it.title}</div>
                          <div className="text-xs text-[#627D98]">{it.category_name} · {it.price_note || 'Fiyat belirtilmedi'}</div>
                        </div>
                        <select
                          value={it.stock_status}
                          onChange={(e) => handleStockChange(it.business_id, it.id, e.target.value)}
                          className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#BCCCDC] bg-white"
                        >
                          <option value="verified_available">Doğrulandı</option>
                          <option value="unverified">Teyit Edilmeli</option>
                          <option value="out_of_stock">Stokta Yok</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Gelen Müşteri Talepleri ({inquiries.length})</h2>
                {inquiries.length === 0 ? (
                  <p className="text-sm text-[#627D98]">Henüz müşteri teyit talebi gelmedi.</p>
                ) : (
                  <div className="space-y-2.5">
                    {inquiries.map((inq) => (
                      <div key={inq.id} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#102A43]">{inq.contact_name}</span>
                          <span className="text-[#627D98]">{inq.business_name}</span>
                        </div>
                        <p className="text-sm text-[#243B53]">{inq.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}