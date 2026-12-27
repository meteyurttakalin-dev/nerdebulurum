'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ANKARA_DISTRICTS } from '../../data/ankaraDistricts';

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

export default function NeedBoardPage() {
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  const [needs, setNeeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterDistrict, setFilterDistrict] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [district, setDistrict] = useState('Çankaya');
  const [bazaarTag, setBazaarTag] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [kvkkConsent, setKvkkConsent] = useState(false);

  const [submitMsg, setSubmitMsg] = useState('');
  const [submitOk, setSubmitOk] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function loadNeeds(dist = filterDistrict) {
    setLoading(true);
    try {
      const qs = dist ? `?district=${encodeURIComponent(dist)}` : '';
      const res = await fetch(`${API_URL}/api/needs${qs}`);
      const data = await res.json();
      setNeeds(Array.isArray(data.needs) ? data.needs : []);
    } catch {
      setNeeds([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('nb_token') || '';
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      setToken(savedToken);
      setCurrentUser(savedUser);
      if (savedUser?.full_name) setRequesterName(savedUser.full_name);
      if (savedUser?.email) setContactInfo(savedUser.email);
    } catch {}
    loadNeeds('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadNeeds(filterDistrict);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterDistrict]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitMsg('');
    if (!token) {
      setSubmitOk(false);
      setSubmitMsg('Talep bırakmak için önce giriş yapmalısın.');
      return;
    }
    if (!kvkkConsent) {
      setSubmitOk(false);
      setSubmitMsg('Devam etmek için KVKK aydınlatma onayını işaretlemelisin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/needs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          description,
          district,
          bazaarTag,
          requesterName,
          contactInfo,
          kvkkConsent
        })
      });
      const out = await res.json();
      if (res.status === 401) {
        localStorage.removeItem('nb_token');
        localStorage.removeItem('nb_user');
        setToken('');
        setCurrentUser(null);
        setSubmitOk(false);
        setSubmitMsg('Oturum süren dolmuş. Lütfen Hesabım sayfasından tekrar giriş yap.');
        return;
      }
      setSubmitOk(res.ok);
      if (res.ok) {
        setSubmitMsg(out.message || 'Talebin Ankara İhtiyaç Panosu\'na eklendi.');
        setTitle('');
        setDescription('');
        setBazaarTag('');
        setKvkkConsent(false);
        loadNeeds(filterDistrict);
      } else {
        setSubmitMsg(out.error || 'Talep eklenemedi.');
      }
    } catch {
      setSubmitOk(false);
      setSubmitMsg('Sunucuya bağlanılamadı. Lütfen tekrar dene.');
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
              <div className="text-xs text-[#486581] mt-0.5">Ankara İhtiyaç Panosu</div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/hesabim"
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-[#D9E2EC] bg-white text-[#102A43] hover:bg-[#F0F4F8]"
            >
              {currentUser ? `Hesabım (${currentUser.full_name?.split(' ')[0]})` : 'Giriş Yap'}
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 h-fit space-y-4">
          <div>
            <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-amber-50 text-amber-900">
              Bulamadım, Talep Bırak
            </span>
            <h1 className="text-xl font-extrabold text-[#102A43] mt-2">
              Aradığın parça veya ustayı yaz, esnaf sana dönsün
            </h1>
            <p className="text-sm text-[#486581] mt-1">
              İletişim bilgin herkese açık yayınlanmaz (KVKK); esnaflar yanıtlarını pano ve Hesabım ekranın üzerinden iletir.
            </p>
          </div>

          {!token ? (
            <div className="p-5 rounded-xl bg-[#F8FAFC] border-2 border-dashed border-[#BCCCDC] text-center space-y-3">
              <p className="text-sm font-semibold text-[#102A43]">
                Talep bırakmak ve gelen esnaf yanıtlarını kaçırmamak için ücretsiz hesap aç veya giriş yap.
              </p>
              <Link
                href="/hesabim"
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold"
              >
                Giriş Yap / Hesap Aç
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="text-xs font-semibold text-[#486581] bg-[#F0F4F8] px-3 py-2 rounded-lg">
                Hesap: <span className="text-[#102A43]">{currentUser?.full_name || currentUser?.email}</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B53] mb-1">Ne arıyorsun?</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: 2014 ThinkPad menteşe veya 1980 baskı kitap cildi"
                  className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B53] mb-1">Detaylar</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Model, ölçü, aciliyet veya bütçe notunu yazabilirsin..."
                  className="w-full border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B53] mb-1">Ankara İlçesi</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {ANKARA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B53] mb-1">Semt / Çarşı (İsteğe bağlı)</label>
                  <select
                    value={bazaarTag}
                    onChange={(e) => setBazaarTag(e.target.value)}
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Fark etmez</option>
                    {ANKARA_BAZAARS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B53] mb-1">Adın</label>
                  <input
                    type="text"
                    required
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B53] mb-1">İletişim (Gizli tutulur)</label>
                  <input
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="E-posta veya telefon"
                    className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#486581] pt-1">
                <input
                  type="checkbox"
                  checked={kvkkConsent}
                  onChange={(e) => setKvkkConsent(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>
                  <Link href="/yasal" className="text-[#1D4ED8] underline font-semibold">KVKK Aydınlatma Metni</Link> kapsamında
                  talebinin Ankara esnaflarıyla paylaşılmasını (iletişim bilgin gizli kalarak) onaylıyorum.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white font-bold text-sm transition-colors"
              >
                {submitting ? 'Gönderiliyor...' : 'Talebi Panoya Ekle'}
              </button>
            </form>
          )}

          {submitMsg && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-medium space-y-1 ${
                submitOk
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <div>{submitMsg}</div>
              {submitOk && (
                <Link href="/hesabim" className="inline-block text-xs font-bold underline text-emerald-900">
                  Taleplerimi Hesabım sayfasında gör →
                </Link>
              )}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#102A43]">Açık İhtiyaçlar ({needs.length})</h2>
              <p className="text-xs text-[#627D98]">Ankara&apos;da şu an parça veya usta arayan kullanıcılar</p>
            </div>
            <select
              value={filterDistrict}
              onChange={(e) => setFilterDistrict(e.target.value)}
              className="min-h-[40px] border border-[#D9E2EC] rounded-xl px-3 py-1.5 text-sm bg-white font-medium"
            >
              <option value="">Tüm İlçeler</option>
              {ANKARA_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center text-sm text-[#486581]">
              Talepler yükleniyor...
            </div>
          ) : needs.length === 0 ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center text-sm text-[#486581]">
              Bu ilçede henüz açık talep yok. İlk talebi soldaki formdan bırakabilirsin.
            </div>
          ) : (
            <div className="space-y-3">
              {needs.map((need) => (
                <article key={need.id} className="bg-white border border-[#D9E2EC] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                        {need.district}
                      </span>
                      {need.bazaar_tag && (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800">
                          📍 {need.bazaar_tag}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#627D98]">
                      {need.requester_name || 'Ankara Kullanıcısı'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#102A43]">{need.title}</h3>
                    <p className="text-sm text-[#486581] mt-1">{need.description}</p>
                  </div>

                  {Array.isArray(need.responses) && need.responses.length > 0 ? (
                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      <div className="text-xs font-bold text-emerald-800">
                        Esnaf Yanıtları ({need.responses.length})
                      </div>
                      {need.responses.map((resp) => (
                        <div key={resp.id} className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-emerald-950">{resp.business_name}</span>
                            {resp.business_id && (
                              <Link
                                href={`/isletme/${resp.business_id}`}
                                className="text-xs font-bold text-[#1D4ED8] hover:underline"
                              >
                                İşletmeye Git →
                              </Link>
                            )}
                          </div>
                          <p className="text-emerald-900">{resp.message}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-[#627D98] pt-2 border-t border-[#E2E8F0]">
                      Henüz esnaf yanıtı yok. İşletme sahibiysen{' '}
                      <Link href="/isletme-paneli" className="text-[#1D4ED8] font-bold hover:underline">
                        İşletme Paneli
                      </Link>
                      &apos;nden yanıt verebilirsin.
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}