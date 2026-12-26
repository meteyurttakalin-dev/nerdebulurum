'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ANKARA_DISTRICTS, ANKARA_BAZAARS } from '../../data/ankaraDistricts';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function TalepBirakPage() {
  const [categories, setCategories] = useState([]);
  const [needs, setNeeds] = useState([]);
  const [filterDistrict, setFilterDistrict] = useState('');
  const [loading, setLoading] = useState(true);

  // Talep formu
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [district, setDistrict] = useState('Çankaya');
  const [bazaarTag, setBazaarTag] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Giriş yapmış işletme sahibi yanıt özelliği
  const [token, setToken] = useState('');
  const [myBusinesses, setMyBusinesses] = useState([]);
  const [replyOpenId, setReplyOpenId] = useState(null);
  const [replyBizId, setReplyBizId] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replyPrice, setReplyPrice] = useState('');
  const [replyStatus, setReplyStatus] = useState('');

  async function loadNeeds(dist = filterDistrict) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dist) params.set('district', dist);
      const res = await fetch(`${API_URL}/api/needs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setNeeds(data.needs || []);
      }
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const presetQ = urlParams.get('q');
      if (presetQ) setTitle(presetQ);

      const savedToken = localStorage.getItem('nb_token') || '';
      if (savedToken) {
        setToken(savedToken);
        fetch(`${API_URL}/api/businesses/mine/list`, {
          headers: { Authorization: `Bearer ${savedToken}` }
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.businesses?.length) {
              setMyBusinesses(d.businesses);
              setReplyBizId(d.businesses[0].id);
            }
          })
          .catch(() => {});
      }
    } catch {}

    fetch(`${API_URL}/api/search/categories`)
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});

    loadNeeds('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmitNeed(e) {
    e.preventDefault();
    setFormErr('');
    setFormMsg('');
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/needs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          categorySlug,
          district,
          bazaarTag,
          contactName,
          contactInfo,
          kvkkAccepted
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data.error || 'Talep gönderilemedi.');
      } else {
        setFormMsg(data.message);
        setTitle('');
        setDescription('');
        setBazaarTag('');
        setContactName('');
        setContactInfo('');
        setKvkkAccepted(false);
        loadNeeds(filterDistrict);
      }
    } catch {
      setFormErr('Sunucuya ulaşılamadı. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRespond(e, needId) {
    e.preventDefault();
    setReplyStatus('');
    try {
      const res = await fetch(`${API_URL}/api/needs/${needId}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          businessId: replyBizId,
          message: replyMessage,
          priceNote: replyPrice
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setReplyStatus(data.error || 'Yanıt gönderilemedi.');
        return;
      }
      setReplyMessage('');
      setReplyPrice('');
      setReplyOpenId(null);
      setReplyStatus('Yanıtınız eklendi!');
      loadNeeds(filterDistrict);
    } catch {
      setReplyStatus('Bağlantı hatası.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43]">
      <header className="bg-white border-b border-[#D9E2EC] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <Link href="/" className="font-extrabold text-[#102A43] text-base sm:text-lg">
            ← NeredeBulurum?
          </Link>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E40AF]">
            Ankara İhtiyaç Panosu
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sol: Talep Bırak Formu */}
        <section className="lg:col-span-5">
          <form
            onSubmit={handleSubmitNeed}
            className="bg-white border border-[#D9E2EC] rounded-2xl p-5 sm:p-6 space-y-3.5"
          >
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102A43]">
                Bulamadın mı? Talep Bırak
              </h1>
              <p className="text-xs sm:text-sm text-[#486581] mt-1">
                Aradığın nadir parçayı veya ustayı yaz; Ankara&apos;daki işletmeler &quot;Bende var&quot; diyerek sana yanıt versin.
              </p>
            </div>

            {formErr && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium">
                {formErr}
              </div>
            )}
            {formMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 font-medium">
                {formMsg}
              </div>
            )}

            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ne arıyorsun? (Örn: 2015 Dell laptop menteşesi)"
              className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
            />

            <textarea
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Model, ölçü veya kısa detay (isteğe bağlı)"
              className="w-full border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
              >
                {ANKARA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={bazaarTag}
                onChange={(e) => setBazaarTag(e.target.value)}
                className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
              >
                <option value="">Çarşı / Semt (Opsiyonel)</option>
                {ANKARA_BAZAARS.map((b) => (
                  <option key={b.name} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>

            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3 py-2 text-sm bg-white"
            >
              <option value="">Kategori Seç (Opsiyonel)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={80}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Adın (Örn: Mete Y.)"
                className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                required
                maxLength={120}
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="Telefon veya E-posta (Gizli tutulur)"
                className="min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-[#334E68]">
              <input
                type="checkbox"
                checked={kvkkAccepted}
                onChange={(e) => setKvkkAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                İletişim bilgilerimin herkese açık yayınlanmayacağını biliyor, talebimin yalnızca yanıt süreci için işlenmesini onaylıyorum.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm disabled:opacity-50"
            >
              {submitting ? 'Gönderiliyor...' : 'Talebi Panoya Bırak'}
            </button>
          </form>
        </section>

        {/* Sağ: Açık Talepler Panosu */}
        <section className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#102A43]">
                Açık Talepler ({needs.length})
              </h2>
              <p className="text-xs text-[#627D98]">
                {myBusinesses.length > 0
                  ? 'İşletme hesabınla giriş yaptın — uygun taleplere doğrudan yanıt bırakabilirsin.'
                  : 'İşletme sahibiysen giriş yapıp bu taleplere "Bende var" yanıtı verebilirsin.'}
              </p>
            </div>

            <select
              value={filterDistrict}
              onChange={(e) => {
                setFilterDistrict(e.target.value);
                loadNeeds(e.target.value);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D9E2EC] bg-white text-xs sm:text-sm font-semibold"
            >
              <option value="">Tüm Ankara</option>
              {ANKARA_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {replyStatus && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-semibold text-emerald-800">
              {replyStatus}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center text-sm text-[#627D98]">
              Talepler yükleniyor...
            </div>
          ) : needs.length === 0 ? (
            <div className="bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center text-sm text-[#627D98]">
              Bu bölgede henüz açık talep yok. İlk talebi soldaki formdan bırakabilirsin.
            </div>
          ) : (
            <div className="space-y-3.5">
              {needs.map((n) => (
                <article key={n.id} className="bg-white border border-[#D9E2EC] rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#102A43]">{n.title}</h3>
                      <div className="text-xs text-[#627D98] mt-0.5">
                        {n.contact_name} · {n.district}{n.bazaar_tag ? ` / ${n.bazaar_tag}` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      {n.responses.length} işletme yanıtı
                    </span>
                  </div>

                  {n.description && (
                    <p className="text-sm text-[#334E68]">{n.description}</p>
                  )}

                  {/* İşletme yanıtları */}
                  {n.responses.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      {n.responses.map((r) => (
                        <div key={r.id} className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <Link
                              href={`/isletme/${r.business_id}`}
                              className="font-bold text-emerald-900 hover:underline"
                            >
                              ✓ {r.business_name} ({r.business_district})
                            </Link>
                            {r.price_note && (
                              <span className="font-semibold text-emerald-800">{r.price_note}</span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#102A43]">{r.message}</p>
                          <div className="text-[11px] text-[#486581]">
                            Fiyat ve stok için gitmeden işletmeden teyit alınız.
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* İşletme sahibi yanıt formu */}
                  {myBusinesses.length > 0 && (
                    <div className="pt-2 border-t border-[#E2E8F0]">
                      {replyOpenId === n.id ? (
                        <form onSubmit={(e) => handleRespond(e, n.id)} className="space-y-2.5">
                          <select
                            value={replyBizId}
                            onChange={(e) => setReplyBizId(e.target.value)}
                            className="w-full min-h-[40px] border border-[#BCCCDC] rounded-xl px-3 text-xs sm:text-sm bg-white"
                          >
                            {myBusinesses.map((b) => (
                              <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                          </select>
                          <textarea
                            rows={2}
                            required
                            maxLength={500}
                            value={replyMessage}
                            onChange={(e) => setReplyMessage(e.target.value)}
                            placeholder="Örn: Bu parça elimizde mevcut, gelmeden önce arayabilirsiniz."
                            className="w-full border border-[#BCCCDC] rounded-xl px-3 py-2 text-xs sm:text-sm"
                          />
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              maxLength={120}
                              value={replyPrice}
                              onChange={(e) => setReplyPrice(e.target.value)}
                              placeholder="Tahmini fiyat notu (opsiyonel)"
                              className="flex-1 min-h-[40px] border border-[#BCCCDC] rounded-xl px-3 text-xs sm:text-sm"
                            />
                            <button
                              type="submit"
                              className="px-4 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold"
                            >
                              Gönder
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyOpenId(null)}
                              className="px-3 min-h-[40px] rounded-xl border border-[#D9E2EC] text-xs font-semibold"
                            >
                              İptal
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReplyOpenId(n.id)}
                          className="text-xs sm:text-sm font-bold text-[#1D4ED8] hover:underline"
                        >
                          + Bende Var / Yanıt Bırak
                        </button>
                      )}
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