'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ANKARA_DISTRICTS } from '../../data/ankaraDistricts';
import { compressImageFile } from '../../utils/businessHelpers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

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

export default function BusinessPanelPage() {
  const [mode, setMode] = useState('login');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [kvkkIllumination, setKvkkIllumination] = useState(false);
  const [kvkkExplicit, setKvkkExplicit] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [categories, setCategories] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [items, setItems] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [openNeedsCount, setOpenNeedsCount] = useState(0);
  const [panelMsg, setPanelMsg] = useState('');

  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyBusyId, setReplyBusyId] = useState('');

  const [bizName, setBizName] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizDistrict, setBizDistrict] = useState('Çankaya');
  const [bizBazaar, setBizBazaar] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizHours, setBizHours] = useState('Hafta içi 09:00 - 18:30');
  const [bizPhoto, setBizPhoto] = useState('');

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
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.needs)) setOpenNeedsCount(d.needs.length);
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
    if (!token) return;
    loadPanelData(token);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPanelData(token);
      }
    }, 5000);
    return () => clearInterval(timer);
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
      window.dispatchEvent(new Event('nb-unread-changed'));
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    if (!kvkkIllumination) {
      setAuthError('KVKK aydınlatma metnini onaylamalısınız.');
      return;
    }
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
        setAuthError(data.error || 'Kayıt başarısız.');
        return;
      }
      if (data.token && data.user) {
        localStorage.setItem('nb_token', data.token);
        localStorage.setItem('nb_user', JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
      } else {
        setAuthMsg('İşletme hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.');
        setMode('login');
      }
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
    }
  }

  function handleLogout() {
    localStorage.removeItem('nb_token');
    localStorage.removeItem('nb_user');
    setToken('');
    setUser(null);
    setBusinesses([]);
    setItems([]);
    setInquiries([]);
    window.dispatchEvent(new Event('nb-unread-changed'));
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
      const out = await res.json();
      setPanelMsg(out.message || out.error);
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
      setPanelMsg('İşletme eklenemedi.');
    }
  }

  async function handleUpdateBizPhoto(bizId, file) {
    if (!file) return;
    setPanelMsg('');
    try {
      const dataUrl = await compressImageFile(file);
      const res = await fetch(`${API_URL}/api/businesses/${bizId}/photo`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ coverImageUrl: dataUrl })
      });
      const out = await res.json();
      setPanelMsg(out.message || out.error);
      if (res.ok) loadPanelData(token);
    } catch (err) {
      setPanelMsg(err?.message || 'Fotoğraf güncellenemedi.');
    }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    if (!selectedBizId) {
      setPanelMsg('Önce bir işletme seçin.');
      return;
    }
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
      const out = await res.json();
      setPanelMsg(out.message || out.error);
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
      const out = await res.json();
      setPanelMsg(out.message || out.error);
      if (res.ok) loadPanelData(token);
    } catch {}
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
      const out = await res.json();
      setPanelMsg(out.message || out.error);
      if (res.ok) loadPanelData(token);
    } catch {}
  }

  async function handleSendBusinessMessage(inq) {
    const text = (replyDrafts[inq.id] || '').trim();
    if (text.length < 2) {
      setPanelMsg('Lütfen en az 2 karakterlik bir yanıt yazın.');
      return;
    }
    setReplyBusyId(inq.id);
    setPanelMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/inquiries/${inq.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: text, asRole: 'business' })
      });
      const out = await res.json();
      if (!res.ok) {
        setPanelMsg(out.error || 'Yanıt gönderilemedi.');
      } else {
        setReplyDrafts((prev) => ({ ...prev, [inq.id]: '' }));
        if (out.chatMessage) {
          setInquiries((prev) =>
            prev.map((item) =>
              item.id === inq.id
                ? {
                    ...item,
                    status: 'answered',
                    reply_message: text,
                    messages: [...(Array.isArray(item.messages) ? item.messages : []), out.chatMessage]
                  }
                : item
            )
          );
        }
      }
    } catch {
      setPanelMsg('Yanıt gönderilemedi.');
    } finally {
      setReplyBusyId('');
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43] pb-24 md:pb-10">
      <header className="bg-white border-b border-[#D9E2EC] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="NeredeBulurum Logo" className="w-9 h-9 rounded-xl shrink-0" />
            <div>
              <div className="font-extrabold text-[#102A43] text-base leading-none">NeredeBulurum?</div>
              <div className="text-xs text-[#486581] mt-0.5">İşletme Yönetim Paneli</div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/talep-birak" className="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-amber-50 text-amber-900 border border-amber-200">
              İhtiyaç Panosu {openNeedsCount > 0 ? `(${openNeedsCount})` : ''}
            </Link>
            <Link href="/" className="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#EBF4FF] text-[#1E40AF]">
              Ana Sayfa
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!token || !user ? (
          <section className="max-w-md mx-auto bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-extrabold text-[#102A43]">
                {mode === 'login' ? 'İşletme Girişi' : 'Ücretsiz İşletme Kaydı'}
              </h1>
              <p className="text-sm text-[#486581]">
                Ankara&apos;da seni arayan müşterilerin sorularını yanıtla ve stoklarını güncelle.
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-[#F0F4F8] p-1 border border-[#D9E2EC]">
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
                İşletme Kaydı
              </button>
            </div>

            <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="space-y-3">
              {mode === 'register' && (
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Yetkili Ad Soyad"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
              )}

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-posta adresi"
                className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
              />

              <div className="space-y-1">
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifre (en az 8 karakter)"
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl pl-3.5 pr-16 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#1D4ED8] px-2 py-1 rounded-md hover:bg-[#EBF4FF]"
                  >
                    {showPassword ? 'Gizle' : 'Göster'}
                  </button>
                </div>
                {mode === 'login' && (
                  <div className="text-right">
                    <Link href="/hesabim" className="text-xs font-bold text-[#1D4ED8] hover:underline">
                      Şifremi Unuttum
                    </Link>
                  </div>
                )}
              </div>

              {mode === 'register' && (
                <div className="space-y-2 text-xs text-[#486581] pt-1">
                  <label className="flex items-start gap-2">
                    <input type="checkbox" checked={kvkkIllumination} onChange={(e) => setKvkkIllumination(e.target.checked)} className="mt-0.5" />
                    <span>
                      <Link href="/yasal" className="text-[#1D4ED8] underline font-semibold">KVKK Aydınlatma Metni</Link>&apos;ni okudum, onaylıyorum. (Zorunlu)
                    </span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" checked={kvkkExplicit} onChange={(e) => setKvkkExplicit(e.target.checked)} className="mt-0.5" />
                    <span>İletişim ve tanıtım bildirimleri için açık rıza veriyorum. (İsteğe bağlı)</span>
                  </label>
                </div>
              )}

              {authError && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">{authError}</div>}
              {authMsg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">{authMsg}</div>}

              <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm">
                {mode === 'login' ? 'Giriş Yap' : 'İşletme Hesabı Oluştur'}
              </button>
            </form>
          </section>
        ) : (
          <>
            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase text-[#1E40AF]">Hoş geldin</div>
                <h1 className="text-xl font-extrabold text-[#102A43]">{user.full_name}</h1>
                <p className="text-xs text-[#486581]">{user.email} · Rol: {user.role}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleLogout} className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-50 text-red-800 border border-red-200">
                  Çıkış Yap
                </button>
              </div>
            </section>

            {panelMsg && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900">
                {panelMsg}
              </div>
            )}

            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#102A43]">
                  Müşteri Sohbetleri &amp; Soruları ({inquiries.length})
                </h2>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  ● Canlı güncelleniyor
                </span>
              </div>

              {inquiries.length === 0 ? (
                <p className="text-sm text-[#627D98]">Henüz gelen müşteri sorusu yok.</p>
              ) : (
                <div className="space-y-4">
                  {inquiries.map((inq) => {
                    const thread = Array.isArray(inq.messages) ? inq.messages : [];
                    return (
                      <div key={inq.id} className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0] text-xs">
                          <span className="font-bold text-[#102A43]">
                            {inq.business_name} · Müşteri: {inq.contact_name || 'Kullanıcı'}
                          </span>
                          <span
                            className={`font-bold px-2.5 py-0.5 rounded-full ${
                              inq.status === 'answered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {inq.status === 'answered' ? 'Yanıtlandı' : 'Yanıt Bekliyor'}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          <div className="mr-auto max-w-[88%] p-3 rounded-2xl rounded-tl-sm bg-white border border-[#D9E2EC] text-sm text-[#102A43] space-y-2">
                            <div className="text-[11px] font-bold text-[#486581]">{inq.contact_name || 'Müşteri'}</div>
                            <p>{inq.message}</p>
                            {inq.image_url && (
                              <div className="w-48 h-36 rounded-xl overflow-hidden border border-[#BCCCDC] bg-white">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={inq.image_url} alt="Müşteri parça fotoğrafı" className="w-full h-full object-cover" />
                              </div>
                            )}
                          </div>

                          {thread.length === 0 && inq.reply_message && (
                            <div className="ml-auto max-w-[88%] p-3 rounded-2xl rounded-tr-sm bg-[#1D4ED8] text-white text-sm">
                              <div className="text-[11px] font-bold text-blue-100 mb-0.5">Siz ({inq.business_name})</div>
                              <p>{inq.reply_message}</p>
                            </div>
                          )}

                          {thread.map((m) => {
                            const isMine = m.sender_role === 'business';
                            return (
                              <div
                                key={m.id}
                                className={`max-w-[88%] p-3 rounded-2xl text-sm ${
                                  isMine
                                    ? 'ml-auto rounded-tr-sm bg-[#1D4ED8] text-white'
                                    : 'mr-auto rounded-tl-sm bg-white border border-[#D9E2EC] text-[#102A43]'
                                }`}
                              >
                                <div className={`text-[11px] font-bold mb-0.5 ${isMine ? 'text-blue-100' : 'text-[#486581]'}`}>
                                  {isMine ? `Siz (${inq.business_name})` : m.sender_name || inq.contact_name || 'Müşteri'}
                                </div>
                                <p>{m.body}</p>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E2E8F0]">
                          <input
                            type="text"
                            value={replyDrafts[inq.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSendBusinessMessage(inq);
                              }
                            }}
                            placeholder="Müşteriye yanıt yaz (Örn: Evet elimizde var, fiyat 350 TL, 18:00'e kadar açığız.)"
                            className="flex-1 min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 py-1.5 text-sm bg-white"
                          />
                          <button
                            type="button"
                            disabled={replyBusyId === inq.id}
                            onClick={() => handleSendBusinessMessage(inq)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-bold shrink-0"
                          >
                            {replyBusyId === inq.id ? 'Gönderiliyor...' : 'Gönder'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#102A43]">İşletmelerim ({businesses.length})</h2>
              {businesses.length === 0 ? (
                <p className="text-sm text-[#627D98]">Henüz kayıtlı işletmen yok. Aşağıdan yeni işletme ekleyebilirsin.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {businesses.map((b) => (
                    <div key={b.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-base text-[#102A43]">{b.name}</div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                          {b.verification_status === 'approved' ? 'Yayında' : 'Onay Bekliyor'}
                        </span>
                      </div>
                      <div className="text-xs text-[#486581]">
                        {b.district}, {b.city} {b.bazaar_tag ? `· ${b.bazaar_tag}` : ''}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="text-xs font-bold text-[#1D4ED8] cursor-pointer hover:underline">
                          Vitrin Fotoğrafı Değiştir
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUpdateBizPhoto(b.id, e.target.files?.[0])}
                            className="hidden"
                          />
                        </label>
                        <select
                          value={b.plan_type || 'free'}
                          onChange={(e) => handlePlanChange(b.id, e.target.value)}
                          className="ml-auto text-xs border border-[#BCCCDC] rounded-lg px-2 py-1 bg-white"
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleCreateBusiness} className="bg-white border border-[#D9E2EC] rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-bold text-[#102A43]">Yeni İşletme Başvurusu</h2>
                <input type="text" required value={bizName} onChange={(e) => setBizName(e.target.value)} placeholder="İşletme Adı" className="w-full min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                <textarea rows={2} value={bizDesc} onChange={(e) => setBizDesc(e.target.value)} placeholder="Kısa açıklama (ne tamir ediyorsunuz / satıyorsunuz?)" className="w-full border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={bizDistrict} onChange={(e) => setBizDistrict(e.target.value)} className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                    {ANKARA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <select value={bizBazaar} onChange={(e) => setBizBazaar(e.target.value)} className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                    <option value="">Çarşı / Semt (Ops.)</option>
                    {ANKARA_BAZAARS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <input type="text" required value={bizAddress} onChange={(e) => setBizAddress(e.target.value)} placeholder="Açık Adres" className="w-full min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={bizPhone} onChange={(e) => setBizPhone(e.target.value)} placeholder="Telefon (05xx...)" className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                  <input type="text" value={bizHours} onChange={(e) => setBizHours(e.target.value)} placeholder="Çalışma Saatleri" className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                </div>
                <label className="inline-block text-xs font-bold text-[#1D4ED8] cursor-pointer">
                  + Kapak Fotoğrafı Seç {bizPhoto ? '(Seçildi ✓)' : ''}
                  <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) setBizPhoto(await compressImageFile(e.target.files[0])); }} className="hidden" />
                </label>
                <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white text-sm font-bold">
                  İşletme Başvurusu Gönder
                </button>
              </form>

              <form onSubmit={handleAddItem} className="bg-white border border-[#D9E2EC] rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-bold text-[#102A43]">Ürün / Hizmet Ekle</h2>
                <select value={selectedBizId} onChange={(e) => setSelectedBizId(e.target.value)} className="w-full min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                  <option value="">İşletme seçin</option>
                  {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={itemType} onChange={(e) => setItemType(e.target.value)} className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                    <option value="service">Hizmet / Tamir</option>
                    <option value="product">Ürün / Parça</option>
                  </select>
                </div>
                <input type="text" required value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="Ürün veya hizmet adı" className="w-full min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={priceNote} onChange={(e) => setPriceNote(e.target.value)} placeholder="Fiyat notu (Örn: 350 TL)" className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm" />
                  <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} className="min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 text-sm bg-white">
                    <option value="verified_available">Stokta / Doğrulandı</option>
                    <option value="unverified">Teyit Edilmeli</option>
                    <option value="out_of_stock">Tükendi</option>
                  </select>
                </div>
                <label className="inline-block text-xs font-bold text-[#1D4ED8] cursor-pointer">
                  + Ürün Fotoğrafı Seç {itemPhoto ? '(Seçildi ✓)' : ''}
                  <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) setItemPhoto(await compressImageFile(e.target.files[0])); }} className="hidden" />
                </label>
                <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold">
                  Ürün / Hizmet Ekle
                </button>
              </form>
            </div>

            {items.length > 0 && (
              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-bold text-[#102A43]">Kayıtlı Ürün &amp; Hizmetlerim ({items.length})</h2>
                <div className="space-y-2">
                  {items.map((it) => (
                    <div key={it.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <span className="font-bold text-[#102A43]">{it.title}</span>
                        <span className="text-xs text-[#627D98] ml-2">{it.price_note || 'Fiyat belirtilmedi'}</span>
                      </div>
                      <select
                        value={it.stock_status}
                        onChange={(e) => handleStockChange(it.business_id, it.id, e.target.value)}
                        className="text-xs border border-[#BCCCDC] rounded-lg px-2 py-1 bg-white font-semibold"
                      >
                        <option value="verified_available">Doğrulandı</option>
                        <option value="unverified">Teyit Edilmeli</option>
                        <option value="out_of_stock">Tükendi</option>
                      </select>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}