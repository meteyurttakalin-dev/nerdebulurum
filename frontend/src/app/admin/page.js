'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function AdminPanelPage() {
  const [token, setToken] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [stats, setStats] = useState(null);
  const [pending, setPending] = useState([]);
  const [records, setRecords] = useState([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  async function loadAdminData(activeToken) {
    setError('');
    try {
      const headers = { Authorization: `Bearer ${activeToken}` };
      const [sRes, pRes, rRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/stats`, { headers }),
        fetch(`${API_URL}/api/admin/pending-businesses`, { headers }),
        fetch(`${API_URL}/api/admin/reports`, { headers })
      ]);

      if (sRes.status === 401 || sRes.status === 403) {
        setAuthorized(false);
        setError('Bu hesapta yönetici (admin) yetkisi görünmüyor. Neon SQL Editor\'de rolünü admin yapıp buradan tekrar giriş yap.');
        return false;
      }

      const [sData, pData, rData] = await Promise.all([sRes.json(), pRes.json(), rRes.json()]);
      setStats(sData);
      setPending(pData.pending || []);
      setRecords(rData.records || []);
      setAuthorized(true);
      return true;
    } catch {
      setError('Yönetici verileri yüklenemedi. Backend sunucusunun açık olduğundan emin ol.');
      return false;
    }
  }

  useEffect(() => {
    async function init() {
      try {
        const t = localStorage.getItem('nb_token') || '';
        if (t) {
          setToken(t);
          await loadAdminData(t);
        }
      } catch {}
      setLoading(false);
    }
    init();
  }, []);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    setLoggingIn(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Giriş başarısız.');
        return;
      }
      if (data.user?.role !== 'admin') {
        setError(`Giriş yaptığın hesabın (${data.user?.email}) rolü şu an "${data.user?.role}". Neon SQL Editor'de rolünü 'admin' yapıp tekrar dene.`);
        return;
      }
      localStorage.setItem('nb_token', data.token);
      localStorage.setItem('nb_user', JSON.stringify(data.user));
      setToken(data.token);
      await loadAdminData(data.token);
    } catch {
      setError('Sunucuya bağlanılamadı.');
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    try {
      localStorage.removeItem('nb_token');
      localStorage.removeItem('nb_user');
    } catch {}
    setToken('');
    setAuthorized(false);
    setStats(null);
    setPending([]);
    setRecords([]);
  }

  async function handleVerify(id, status) {
    setMsg('');
    const reason = status === 'rejected' ? 'Yönetici incelemesi sonucu reddedildi' : 'Yönetici tarafından onaylandı';
    try {
      const res = await fetch(`${API_URL}/api/admin/businesses/${id}/verify`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status, reason })
      });
      const data = await res.json();
      setMsg(data.message || data.error);
      if (res.ok) loadAdminData(token);
    } catch {
      setMsg('İşlem sırasında sunucuya bağlanılamadı.');
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-base text-[#486581]">Yükleniyor...</div>;
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43]">
      <header className="bg-white border-b border-[#D9E2EC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="font-extrabold text-[#102A43] text-lg">
            ← NeredeBulurum?
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase px-3 py-1 rounded-lg bg-[#102A43] text-white">
              Yönetici Paneli
            </span>
            {authorized && (
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#D9E2EC] hover:bg-[#F0F4F8]"
              >
                Çıkış Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {!authorized ? (
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-4 max-w-md mx-auto">
            <h1 className="text-xl font-extrabold text-[#102A43]">Yönetici Girişi</h1>
            <p className="text-sm text-[#486581]">
              Neon&apos;da rolünü <code className="font-bold">admin</code> yaptığın hesapla buradan giriş yap.
            </p>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-3">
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
                disabled={loggingIn}
                className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base disabled:opacity-60"
              >
                {loggingIn ? 'Giriş yapılıyor...' : 'Yönetici Girişi Yap'}
              </button>
            </form>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-extrabold text-[#102A43]">Sistem Özeti &amp; Onay Merkezi</h1>
              <p className="text-sm text-[#486581]">Tüm yönetici işlemleri otomatik olarak denetim kaydına (audit log) işlenir.</p>
            </div>

            {msg && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800">
                {msg}
              </div>
            )}

            {stats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#D9E2EC] rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#627D98] uppercase">Toplam Kullanıcı</div>
                  <div className="text-3xl font-extrabold text-[#102A43] mt-1">{stats.total_users}</div>
                </div>
                <div className="bg-white border border-[#D9E2EC] rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#627D98] uppercase">Onay Bekleyen</div>
                  <div className="text-3xl font-extrabold text-amber-700 mt-1">{pending.length}</div>
                </div>
                <div className="bg-white border border-[#D9E2EC] rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#627D98] uppercase">Toplam Arama</div>
                  <div className="text-3xl font-extrabold text-[#1D4ED8] mt-1">{stats.total_searches}</div>
                </div>
                <div className="bg-white border border-[#D9E2EC] rounded-2xl p-5">
                  <div className="text-xs font-semibold text-[#627D98] uppercase">Şikâyet Bildirimi</div>
                  <div className="text-3xl font-extrabold text-red-700 mt-1">{stats.total_reports}</div>
                </div>
              </div>
            )}

            <section className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#102A43]">Onay Bekleyen İşletme Başvuruları ({pending.length})</h2>
              {pending.length === 0 ? (
                <p className="text-sm text-[#627D98]">Şu an onay bekleyen yeni işletme başvurusu yok.</p>
              ) : (
                <div className="space-y-3">
                  {pending.map((b) => (
                    <div key={b.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="font-bold text-base text-[#102A43]">{b.name}</div>
                        <div className="text-sm text-[#486581]">{b.district}, {b.city} · {b.address}</div>
                        <div className="text-xs text-[#627D98] mt-0.5">Tel: {b.phone || '-'} · Plan: {b.plan_type}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleVerify(b.id, 'approved')}
                          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                        >
                          Onayla ve Yayınla
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(b.id, 'rejected')}
                          className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-sm font-bold"
                        >
                          Reddet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Ankara&apos;da En Çok Arananlar</h2>
                {!stats?.top_queries?.length ? (
                  <p className="text-sm text-[#627D98]">Henüz arama kaydı oluşmadı.</p>
                ) : (
                  <div className="space-y-2">
                    {stats.top_queries.map((q) => (
                      <div key={q.query} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm">
                        <span className="font-semibold text-[#102A43]">{q.query}</span>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E40AF]">{q.count} kez</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#102A43]">Şikâyetler &amp; Yönetici Kayıtları</h2>
                {records.length === 0 ? (
                  <p className="text-sm text-[#627D98]">Henüz kayıt bulunmuyor.</p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {records.map((rec) => (
                      <div key={rec.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className={`font-bold px-2 py-0.5 rounded ${rec.record_kind === 'user_report' ? 'bg-red-50 text-red-800' : 'bg-sky-50 text-sky-800'}`}>
                            {rec.record_kind === 'user_report' ? 'Kullanıcı Şikâyeti' : 'Yönetici İşlemi'}
                          </span>
                          <span className="text-[#627D98]">{rec.action}</span>
                        </div>
                        <p className="text-[#243B53]">{rec.reason || 'Açıklama yok'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}