'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function AccountPage() {
  const [mode, setMode] = useState('login');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [kvkkIllumination, setKvkkIllumination] = useState(false);
  const [kvkkExplicit, setKvkkExplicit] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [myInquiries, setMyInquiries] = useState([]);
  const [myNeeds, setMyNeeds] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  async function loadMyData(activeToken) {
    setLoadingData(true);
    try {
      const [inqRes, needsRes] = await Promise.all([
        fetch(`${API_URL}/api/businesses/my/inquiries`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        }),
        fetch(`${API_URL}/api/needs/mine`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        })
      ]);
      if (inqRes.ok) {
        const d = await inqRes.json();
        setMyInquiries(d.inquiries || []);
      }
      if (needsRes.ok) {
        const d = await needsRes.json();
        setMyNeeds(d.needs || []);
      }
    } catch {}
    setLoadingData(false);
  }

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('nb_token') || '';
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(savedUser);
        loadMyData(savedToken);
      }
    } catch {}
  }, []);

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
      loadMyData(data.token);
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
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
          role: 'user',
          kvkkIlluminationAccepted: kvkkIllumination,
          kvkkExplicitConsentAccepted: kvkkExplicit
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Kayıt oluşturulamadı.');
        return;
      }
      setAuthMsg('Hesabınız oluşturuldu! Şimdi giriş yapabilirsiniz.');
      setMode('login');
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
    }
  }

  function handleLogout() {
    try {
      localStorage.removeItem('nb_token');
      localStorage.removeItem('nb_user');
    } catch {}
    setToken('');
    setUser(null);
    setMyInquiries([]);
    setMyNeeds([]);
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
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl border border-[#D9E2EC] text-xs sm:text-sm font-semibold hover:bg-[#F0F4F8]"
            >
              Çıkış Yap
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!token ? (
          <div className="max-w-md mx-auto bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold text-[#102A43]">Hesabım</h1>
              <p className="text-sm text-[#486581] mt-1">
                İşletmelere parça sormak, talep bırakmak ve gelen yanıtları takip etmek için giriş yap veya ücretsiz hesap aç.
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
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta adresin" className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base" />
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Şifren" className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base" />
                <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base">
                  Giriş Yap
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ad Soyad" className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta adresin" className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base" />
                <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Şifre (en az 8 karakter)" className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base" />
                <label className="flex items-start gap-2 text-xs text-[#334E68]">
                  <input type="checkbox" checked={kvkkIllumination} onChange={(e) => setKvkkIllumination(e.target.checked)} className="mt-0.5" />
                  <span>KVKK Aydınlatma Metni&apos;ni okudum ve anladım. (Zorunlu)</span>
                </label>
                <label className="flex items-start gap-2 text-xs text-[#334E68]">
                  <input type="checkbox" checked={kvkkExplicit} onChange={(e) => setKvkkExplicit(e.target.checked)} className="mt-0.5" />
                  <span>Talep ve bilgilendirme süreçleri için açık rıza veriyorum. (İsteğe bağlı)</span>
                </label>
                <button type="submit" className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base">
                  Ücretsiz Hesap Oluştur
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-[#102A43]">Merhaba, {user?.full_name}</h1>
                <p className="text-xs sm:text-sm text-[#486581]">{user?.email}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/talep-birak" className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold">
                  + Yeni Talep Bırak
                </Link>
                {(user?.role === 'business' || user?.role === 'admin') && (
                  <Link href="/isletme-paneli" className="px-4 py-2 rounded-xl bg-[#EBF4FF] text-[#1E40AF] text-xs sm:text-sm font-bold">
                    İşletme Paneli
                  </Link>
                )}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* İşletmelere Sorduğum Sorular */}
              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">
                  İşletmelere Sorduğum Sorular ({myInquiries.length})
                </h2>
                {loadingData ? (
                  <p className="text-sm text-[#627D98]">Yükleniyor...</p>
                ) : myInquiries.length === 0 ? (
                  <p className="text-sm text-[#627D98]">
                    Henüz bir işletmeye soru sormadın. Bir işletmenin detay sayfasından parça veya stok sorabilirsin.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myInquiries.map((inq) => (
                      <div key={inq.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <Link href={`/isletme/${inq.business_id}`} className="font-bold text-[#1D4ED8] hover:underline">
                            {inq.business_name} ({inq.business_district})
                          </Link>
                          <span className={`font-bold px-2 py-0.5 rounded-md ${inq.reply_message ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                            {inq.reply_message ? '✓ Yanıt Geldi' : 'Yanıt Bekliyor'}
                          </span>
                        </div>
                        <p className="text-sm text-[#102A43]">{inq.message}</p>
                        {inq.reply_message && (
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-950">
                            <strong>İşletme yanıtı:</strong> {inq.reply_message}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* İhtiyaç Panosu Taleplerim */}
              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">
                  İhtiyaç Panosu Taleplerim ({myNeeds.length})
                </h2>
                {loadingData ? (
                  <p className="text-sm text-[#627D98]">Yükleniyor...</p>
                ) : myNeeds.length === 0 ? (
                  <p className="text-sm text-[#627D98]">
                    Henüz ihtiyaç panosuna talep bırakmadın.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myNeeds.map((n) => (
                      <div key={n.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-sm text-[#102A43]">{n.title}</div>
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                            {n.responses.length} esnaf yanıtı
                          </span>
                        </div>
                        <div className="text-xs text-[#627D98]">
                          {n.district}{n.bazaar_tag ? ` / ${n.bazaar_tag}` : ''}
                        </div>
                        {n.responses.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                            {n.responses.map((r) => (
                              <div key={r.id} className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm space-y-0.5">
                                <Link href={`/isletme/${r.business_id}`} className="font-bold text-emerald-900 hover:underline">
                                  ✓ {r.business_name} ({r.business_district}) {r.price_note ? `· ${r.price_note}` : ''}
                                </Link>
                                <p className="text-emerald-950">{r.message}</p>
                              </div>
                            ))}
                          </div>
                        )}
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