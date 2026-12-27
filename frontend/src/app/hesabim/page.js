'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function MyAccountPage() {
  const [mode, setMode] = useState('login');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [inquiries, setInquiries] = useState([]);
  const [myNeeds, setMyNeeds] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  const [chatDrafts, setChatDrafts] = useState({});
  const [chatBusyId, setChatBusyId] = useState('');
  const [chatFeedback, setChatFeedback] = useState('');

  async function loadMyActivity(activeToken, silent = false) {
    if (!silent) setLoadingData(true);
    try {
      const [inqRes, needsRes] = await Promise.all([
        fetch(`${API_URL}/api/businesses/my/inquiries`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        }),
        fetch(`${API_URL}/api/needs/mine`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        })
      ]);

      if (inqRes.status === 401) {
        handleLogout();
        return;
      }

      const inqData = inqRes.ok ? await inqRes.json() : { inquiries: [] };
      const needsData = needsRes.ok ? await needsRes.json() : { needs: [] };

      const list = Array.isArray(inqData.inquiries) ? inqData.inquiries : [];
      setInquiries(list);
      setMyNeeds(Array.isArray(needsData.needs) ? needsData.needs : []);

      const hasUnread = list.some((q) => q.reply_message && !q.customer_read_at);
      if (hasUnread) {
        await fetch(`${API_URL}/api/businesses/my/inquiries/mark-read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${activeToken}` }
        });
        window.dispatchEvent(new Event('nb-unread-changed'));
      }
    } catch {
      if (!silent) {
        setInquiries([]);
        setMyNeeds([]);
      }
    } finally {
      if (!silent) setLoadingData(false);
    }
  }

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('nb_token') || '';
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(savedUser);
        loadMyActivity(savedToken, false);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sekme açıkken 5 saniyede bir yeni esnaf mesajlarını sessizce kontrol et
  useEffect(() => {
    if (!token) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadMyActivity(token, true);
      }
    }, 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  function handleLogout() {
    try {
      localStorage.removeItem('nb_token');
      localStorage.removeItem('nb_user');
      window.dispatchEvent(new Event('nb-unread-changed'));
    } catch {}
    setToken('');
    setUser(null);
    setInquiries([]);
    setMyNeeds([]);
  }

  async function handleSendFollowUp(inqId) {
    const text = (chatDrafts[inqId] || '').trim();
    if (text.length < 2) {
      setChatFeedback('Lütfen en az 2 karakterlik bir mesaj yaz.');
      return;
    }
    setChatBusyId(inqId);
    setChatFeedback('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/inquiries/${inqId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: text, asRole: 'customer' })
      });
      const out = await res.json();
      if (!res.ok) {
        setChatFeedback(out.error || 'Mesaj gönderilemedi.');
      } else {
        setChatDrafts((prev) => ({ ...prev, [inqId]: '' }));
        if (out.chatMessage) {
          setInquiries((prev) =>
            prev.map((item) =>
              item.id === inqId
                ? {
                    ...item,
                    status: 'open',
                    messages: [...(Array.isArray(item.messages) ? item.messages : []), out.chatMessage]
                  }
                : item
            )
          );
        }
      }
    } catch {
      setChatFeedback('Sunucuya bağlanılamadı.');
    } finally {
      setChatBusyId('');
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (!res.ok) {
          setAuthError(data.error || 'Sıfırlama bağlantısı gönderilemedi.');
        } else {
          setAuthMsg(data.message || 'Şifre sıfırlama bağlantısı e-posta adresine gönderildi.');
        }
      } catch {
        setAuthError('Sunucuya bağlanılamadı. Lütfen tekrar dene.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && !kvkkConsent) {
      setAuthError('Kayıt olmak için KVKK aydınlatma metnini onaylamalısın.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { fullName, email, password, role: 'user', kvkkIlluminationAccepted: kvkkConsent }
          : { email, password };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'İşlem başarısız oldu.');
        return;
      }

      if (data.token && data.user) {
        localStorage.setItem('nb_token', data.token);
        localStorage.setItem('nb_user', JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        setAuthMsg(mode === 'register' ? 'Hesabın oluşturuldu!' : 'Giriş yapıldı.');
        window.dispatchEvent(new Event('nb-unread-changed'));
        loadMyActivity(data.token, false);
      }
    } catch {
      setAuthError('Sunucuya bağlanılamadı. Lütfen tekrar dene.');
    } finally {
      setSubmitting(false);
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
              <div className="text-xs text-[#486581] mt-0.5">Kullanıcı Hesabım</div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/talep-birak"
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
            >
              Talep Bırak
            </Link>
            <Link
              href="/"
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#EBF4FF] text-[#1E40AF] hover:bg-[#DBEAFE]"
            >
              Ana Sayfa
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!token || !user ? (
          <section className="max-w-md mx-auto bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-extrabold text-[#102A43]">
                {mode === 'login'
                  ? 'Hesabına Giriş Yap'
                  : mode === 'register'
                  ? 'Ücretsiz Hesap Oluştur'
                  : 'Şifreni Sıfırla'}
              </h1>
              <p className="text-sm text-[#486581]">
                {mode === 'forgot'
                  ? 'Kayıtlı e-posta adresini yaz, şifre sıfırlama bağlantısını hemen gönderelim.'
                  : 'İşletmelere parça sor, fotoğraf gönder ve esnafla doğrudan yazış.'}
              </p>
            </div>

            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 rounded-xl bg-[#F0F4F8] p-1 border border-[#D9E2EC]">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setAuthError(''); setAuthMsg(''); }}
                  className={`py-2 rounded-lg text-sm font-bold transition-colors ${
                    mode === 'login' ? 'bg-white text-[#102A43] shadow-sm' : 'text-[#486581]'
                  }`}
                >
                  Giriş Yap
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setAuthError(''); setAuthMsg(''); }}
                  className={`py-2 rounded-lg text-sm font-bold transition-colors ${
                    mode === 'register' ? 'bg-white text-[#102A43] shadow-sm' : 'text-[#486581]'
                  }`}
                >
                  Kayıt Ol
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-[#243B53] mb-1">Ad Soyad</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Örn: Ahmet Yılmaz"
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#243B53] mb-1">E-posta</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@gmail.com"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#243B53]">Şifre</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => { setMode('forgot'); setAuthError(''); setAuthMsg(''); }}
                        className="text-xs font-bold text-[#1D4ED8] hover:underline"
                      >
                        Şifremi Unuttum
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="En az 8 karakter"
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
                </div>
              )}

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 text-xs text-[#486581] pt-1">
                  <input
                    type="checkbox"
                    checked={kvkkConsent}
                    onChange={(e) => setKvkkConsent(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span>
                    <Link href="/yasal" className="text-[#1D4ED8] underline font-semibold">KVKK Aydınlatma Metni</Link> ve
                    Kullanım Koşullarını okudum, kabul ediyorum.
                  </span>
                </label>
              )}

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                  {authError}
                </div>
              )}

              {authMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  {authMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white font-bold text-sm"
              >
                {submitting
                  ? 'Lütfen bekle...'
                  : mode === 'login'
                  ? 'Giriş Yap'
                  : mode === 'register'
                  ? 'Hesap Oluştur'
                  : 'Sıfırlama Bağlantısı Gönder'}
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => { setMode('login'); setAuthError(''); setAuthMsg(''); }}
                  className="w-full py-2 text-xs font-bold text-[#486581] hover:text-[#102A43]"
                >
                  ← Giriş ekranına dön
                </button>
              )}
            </form>
          </section>
        ) : (
          <>
            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                  {user.role === 'business' ? 'İşletme Hesabı' : user.role === 'admin' ? 'Yönetici' : 'Müşteri Hesabı'}
                </span>
                <h1 className="text-xl font-extrabold text-[#102A43] mt-1.5">{user.full_name}</h1>
                <p className="text-sm text-[#486581]">{user.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(user.role === 'business' || user.role === 'admin') && (
                  <Link
                    href="/isletme-paneli"
                    className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#EBF4FF] text-[#1E40AF]"
                  >
                    İşletme Paneli
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-50 text-red-800 border border-red-200 hover:bg-red-100"
                >
                  Çıkış Yap
                </button>
              </div>
            </section>

            {chatFeedback && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-red-800">
                {chatFeedback}
              </div>
            )}

            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#102A43]">
                  İşletmelerle Sohbetlerim ({inquiries.length})
                </h2>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  ● Canlı güncelleniyor
                </span>
              </div>

              {loadingData ? (
                <p className="text-sm text-[#486581]">Yükleniyor...</p>
              ) : inquiries.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
                  <p className="text-sm text-[#486581]">Henüz bir işletmeye soru sormadın.</p>
                  <Link href="/" className="inline-block text-sm font-bold text-[#1D4ED8] hover:underline">
                    Ankara esnaflarını keşfet →
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {inquiries.map((inq) => {
                    const isNewReply = Boolean(inq.reply_message && !inq.customer_read_at);
                    const thread = Array.isArray(inq.messages) ? inq.messages : [];
                    return (
                      <article
                        key={inq.id}
                        className={`p-4 rounded-2xl border space-y-3 ${
                          isNewReply
                            ? 'bg-emerald-50/40 border-emerald-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                          <Link
                            href={`/isletme/${inq.business_id}`}
                            className="font-bold text-base text-[#102A43] hover:text-[#1D4ED8]"
                          >
                            {inq.business_name} · <span className="text-xs font-semibold text-[#486581]">{inq.business_district}</span>
                          </Link>
                          <div className="flex items-center gap-1.5">
                            {isNewReply && (
                              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-red-600 text-white">
                                Yeni Yanıt
                              </span>
                            )}
                            <span
                              className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                                inq.status === 'answered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {inq.status === 'answered' ? 'Yanıtlandı' : 'Yanıt Bekliyor'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="ml-auto max-w-[88%] p-3 rounded-2xl rounded-tr-sm bg-[#1D4ED8] text-white text-sm space-y-2">
                            <div className="text-[11px] font-bold text-blue-100">Sen</div>
                            <p>{inq.message}</p>
                            {inq.image_url && (
                              <div className="w-40 h-28 rounded-lg overflow-hidden border border-white/30 bg-white">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={inq.image_url} alt="Gönderdiğin parça fotoğrafı" className="w-full h-full object-cover" />
                              </div>
                            )}
                          </div>

                          {thread.length === 0 && inq.reply_message && (
                            <div className="mr-auto max-w-[88%] p-3 rounded-2xl rounded-tl-sm bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                              <div className="text-[11px] font-bold text-emerald-800 mb-0.5">{inq.business_name}</div>
                              <p>{inq.reply_message}</p>
                            </div>
                          )}

                          {thread.map((m) => {
                            const isMine = m.sender_role === 'customer';
                            return (
                              <div
                                key={m.id}
                                className={`max-w-[88%] p-3 rounded-2xl text-sm ${
                                  isMine
                                    ? 'ml-auto rounded-tr-sm bg-[#1D4ED8] text-white'
                                    : 'mr-auto rounded-tl-sm bg-emerald-50 border border-emerald-200 text-emerald-950'
                                }`}
                              >
                                <div className={`text-[11px] font-bold mb-0.5 ${isMine ? 'text-blue-100' : 'text-emerald-800'}`}>
                                  {isMine ? 'Sen' : m.sender_name || inq.business_name}
                                </div>
                                <p>{m.body}</p>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E2E8F0]">
                          <input
                            type="text"
                            value={chatDrafts[inq.id] || ''}
                            onChange={(e) => setChatDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSendFollowUp(inq.id);
                              }
                            }}
                            placeholder="Esnafa devam mesajı yaz (Örn: Saat kaçta geleyim, montaj dahil mi?)"
                            className="flex-1 min-h-[42px] border-2 border-[#BCCCDC] rounded-xl px-3 py-1.5 text-sm bg-white"
                          />
                          <button
                            type="button"
                            disabled={chatBusyId === inq.id}
                            onClick={() => handleSendFollowUp(inq.id)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-bold shrink-0"
                          >
                            {chatBusyId === inq.id ? 'Gönderiliyor...' : 'Gönder'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#102A43]">
                  İhtiyaç Panosu Taleplerim ({myNeeds.length})
                </h2>
                <Link href="/talep-birak" className="text-xs font-bold text-[#1D4ED8] hover:underline">
                  + Yeni Talep Bırak
                </Link>
              </div>

              {loadingData ? (
                <p className="text-sm text-[#486581]">Yükleniyor...</p>
              ) : myNeeds.length === 0 ? (
                <p className="text-sm text-[#486581]">Henüz İhtiyaç Panosu&apos;na eklediğin bir talep yok.</p>
              ) : (
                <div className="space-y-3">
                  {myNeeds.map((need) => (
                    <article key={need.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-base text-[#102A43]">{need.title}</div>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                          {need.district}
                        </span>
                      </div>
                      <p className="text-sm text-[#486581]">{need.description}</p>
                      {Array.isArray(need.responses) && need.responses.length > 0 ? (
                        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                          {need.responses.map((resp) => (
                            <div key={resp.id} className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold">{resp.business_name}</span>
                                {resp.business_id && (
                                  <Link href={`/isletme/${resp.business_id}`} className="text-xs font-bold text-[#1D4ED8] hover:underline">
                                    İşletmeye Git →
                                  </Link>
                                )}
                              </div>
                              <p className="mt-1">{resp.message}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-[#627D98]">Henüz esnaf yanıtı gelmedi.</div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}