'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { buildMapsUrl, buildWhatsAppUrl, compressImageFile, getOpenStatus } from '../../../utils/businessHelpers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

export default function BusinessProfilePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  const [contactName, setContactName] = useState('');
  const [message, setMessage] = useState('');
  const [inquiryPhoto, setInquiryPhoto] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [statusOk, setStatusOk] = useState(true);
  const [isFav, setIsFav] = useState(false);

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const [reportOk, setReportOk] = useState(true);

  async function loadBusiness() {
    if (!id) return;
    try {
      const r = await fetch(`${API_URL}/api/businesses/${id}`);
      const res = await r.json();
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    try {
      const saved = JSON.parse(localStorage.getItem('nb_favorites') || '[]');
      setIsFav(Array.isArray(saved) && saved.includes(id));

      const savedToken = localStorage.getItem('nb_token') || '';
      const savedUser = JSON.parse(localStorage.getItem('nb_user') || 'null');
      setToken(savedToken);
      setCurrentUser(savedUser);
      if (savedUser?.full_name) {
        setContactName(savedUser.full_name);
      }
    } catch {}
    loadBusiness();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function toggleFavorite() {
    try {
      const saved = JSON.parse(localStorage.getItem('nb_favorites') || '[]');
      const next = isFav ? saved.filter((x) => x !== id) : [...saved, id];
      localStorage.setItem('nb_favorites', JSON.stringify(next));
      window.dispatchEvent(new Event('nb-favorites-changed'));
      setIsFav(!isFav);
    } catch {}
  }

  async function handlePhotoPick(e) {
    const file = e.target.files?.[0];
    setPhotoError('');
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 640, 0.72);
      setInquiryPhoto(compressed);
    } catch (err) {
      setPhotoError(err?.message || 'Fotoğraf yüklenemedi.');
    }
  }

  async function handleInquiry(e) {
    e.preventDefault();
    setStatusMsg('');
    if (!token) {
      setStatusOk(false);
      setStatusMsg('Soru göndermek ve yanıtları görmek için önce giriş yapmalısın.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/businesses/${id}/inquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          contactName,
          message,
          imageUrl: inquiryPhoto || ''
        })
      });
      const out = await res.json();
      if (res.status === 401) {
        localStorage.removeItem('nb_token');
        localStorage.removeItem('nb_user');
        setToken('');
        setCurrentUser(null);
        setStatusOk(false);
        setStatusMsg('Oturum süren dolmuş. Lütfen Hesabım sayfasından tekrar giriş yap.');
        return;
      }
      setStatusOk(res.ok);
      if (res.ok) {
        setStatusMsg(out.message || 'Sorun işletmeye iletildi. Yanıt geldiğinde Hesabım sayfasında görünecek.');
        setMessage('');
        setInquiryPhoto('');
      } else {
        setStatusMsg(out.error || 'Talep gönderilemedi.');
      }
    } catch {
      setStatusOk(false);
      setStatusMsg('Sunucuya bağlanılamadı. Lütfen tekrar dene.');
    }
  }

  async function handleReview(e) {
    e.preventDefault();
    setReviewMsg('');
    if (!token) {
      setReviewMsg('Değerlendirme yazmak için önce Hesabım sayfasından oturum açmalısın.');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/businesses/${id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ rating, comment: reviewComment })
      });
      const out = await res.json();
      setReviewMsg(out.message || out.error);
      if (res.ok) {
        setReviewComment('');
        loadBusiness();
      }
    } catch {
      setReviewMsg('Değerlendirme gönderilemedi. Lütfen tekrar dene.');
    }
  }

  async function handleReport(e) {
    e.preventDefault();
    setReportMsg('');
    try {
      const res = await fetch(`${API_URL}/api/businesses/${id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reportReason })
      });
      const out = await res.json();
      setReportOk(res.ok);
      setReportMsg(out.message || out.error);
      if (res.ok) {
        setReportReason('');
      }
    } catch {
      setReportOk(false);
      setReportMsg('Bildirim gönderilemedi. Lütfen tekrar dene.');
    }
  }

  if (loading) {
    return <div className="max-w-4xl mx-auto p-8 text-base text-[#486581]">İşletme bilgileri yükleniyor...</div>;
  }

  if (!data || !data.business) {
    return (
      <div className="max-w-4xl mx-auto p-8 space-y-3">
        <p className="text-base text-[#486581]">İşletme bulunamadı.</p>
        <Link href="/" className="text-base font-semibold text-[#1D4ED8] hover:underline">Ana sayfaya dön</Link>
      </div>
    );
  }

  const { business, items = [], reviews = [] } = data;
  const answeredInquiries = (data.answered_inquiries || data.inquiries || []).filter((q) => q.reply_message);
  const telHref = business.phone ? `tel:${business.phone.replace(/[^0-9+]/g, '')}` : null;
  const waHref = buildWhatsAppUrl(business.phone, business.name);
  const mapsHref = buildMapsUrl({
    name: business.name,
    address: business.address,
    district: business.district,
    city: business.city
  });
  const openStatus = getOpenStatus(business.opening_hours);

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43] py-6 px-4 sm:px-6 pb-24 md:pb-10">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center text-base font-semibold text-[#102A43] hover:text-[#1D4ED8]">
            ← Ana Sayfaya Dön
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/hesabim"
              className="px-3.5 py-2 rounded-xl text-sm font-semibold border border-[#D9E2EC] bg-white text-[#102A43] hover:bg-[#F0F4F8]"
            >
              {currentUser ? `Hesabım (${currentUser.full_name?.split(' ')[0]})` : 'Giriş Yap'}
            </Link>
            <button
              type="button"
              onClick={() => setShowReport((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-sm font-semibold border border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
            >
              Sorun Bildir
            </button>
            <button
              type="button"
              onClick={toggleFavorite}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                isFav
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-[#102A43] border-[#D9E2EC]'
              }`}
            >
              {isFav ? '★ Kaydedildi' : '☆ Kaydet'}
            </button>
          </div>
        </div>

        {showReport && (
          <form onSubmit={handleReport} className="bg-white border border-red-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-red-900">Yanlış Bilgi / Sahte İşletme Bildirimi</h2>
            <textarea
              rows={2}
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Örn: Telefon numarası yanlış, işletme kapanmış veya bilgi hatalı..."
              className="w-full border-2 border-red-200 rounded-xl px-3.5 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-bold">
                Yöneticiye Bildir
              </button>
              {reportMsg && (
                <span className={`text-sm font-medium ${reportOk ? 'text-emerald-800' : 'text-red-700'}`}>
                  {reportMsg}
                </span>
              )}
            </div>
          </form>
        )}

        <div className="bg-white border border-[#D9E2EC] rounded-2xl overflow-hidden">
          {business.cover_image_url && (
            <div className="h-52 sm:h-64 w-full bg-[#F0F4F8] border-b border-[#E2E8F0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={business.cover_image_url}
                alt={business.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {business.is_demo && (
                <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-[#F0F4F8] text-[#486581]">
                  Demo İşletme
                </span>
              )}
              <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#EBF4FF] text-[#1E40AF]">
                {business.district}, {business.city}
              </span>
              {business.bazaar_tag && (
                <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800">
                  📍 {business.bazaar_tag}
                </span>
              )}
              {openStatus.isOpen !== null && (
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                    openStatus.isOpen ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {openStatus.isOpen ? `● ${openStatus.label}` : openStatus.label}
                </span>
              )}
              {business.review_count > 0 && (
                <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-amber-50 text-amber-800">
                  ★ {Number(business.avg_rating).toFixed(1)} ({business.review_count} değerlendirme)
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">{business.name}</h1>
            <p className="text-base text-[#486581]">{business.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8F0] text-base text-[#243B53]">
              <div><strong>Adres:</strong> {business.address}</div>
              <div><strong>Çalışma Saatleri:</strong> {business.opening_hours || 'Belirtilmedi'}</div>
              <div><strong>Telefon:</strong> {business.phone || 'Belirtilmedi'}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border-2 border-[#BCCCDC] hover:bg-[#F0F4F8] text-[#102A43] text-sm font-bold"
              >
                Yol Tarifi Al
              </a>
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
                >
                  WhatsApp&apos;tan Sor
                </a>
              )}
              {telHref && (
                <a
                  href={telHref}
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold"
                >
                  Hemen Ara
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-6">
            <h2 className="text-lg font-bold text-[#102A43] mb-4">Ürün ve Hizmetler</h2>
            <div className="space-y-3">
              {items.map((item) => {
                const ok = item.stock_status === 'verified_available';
                const itemWa = buildWhatsAppUrl(business.phone, business.name, item.title);
                return (
                  <div key={item.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    {item.image_url && (
                      <div className="h-32 w-full rounded-lg overflow-hidden bg-white border border-[#E2E8F0]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="font-bold text-base text-[#102A43]">{item.title}</div>
                    <div className="text-sm text-[#486581]">Fiyat: {item.price_note || 'Belirtilmedi'}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-sm font-semibold ${ok ? 'text-emerald-700' : 'text-amber-800'}`}>
                        {item.stock_warning}
                      </span>
                      {itemWa && (
                        <a
                          href={itemWa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-emerald-700 hover:underline"
                        >
                          WhatsApp ile sor →
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-6">
            <h2 className="text-lg font-bold text-[#102A43] mb-1">İşletmeye Sor / Stok Teyit Et</h2>
            <p className="text-sm text-[#627D98] mb-4">
              Gitmeden önce aradığın parça veya arızanın fotoğrafını ekleyip durumunu sorabilirsin.
            </p>

            {!token ? (
              <div className="p-5 rounded-xl bg-[#F8FAFC] border-2 border-dashed border-[#BCCCDC] space-y-3 text-center">
                <p className="text-sm font-semibold text-[#102A43]">
                  İşletmeye soru sormak ve yanıtını görebilmek için ücretsiz hesabınla giriş yapmalısın.
                </p>
                <p className="text-xs text-[#627D98]">
                  Esnaf yanıt verdiğinde Hesabım sekmesinde kırmızı bildirim rozetiyle anında haberin olur.
                </p>
                <Link
                  href="/hesabim"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold transition-colors"
                >
                  Giriş Yap / Hesap Aç
                </Link>
              </div>
            ) : (
              <form onSubmit={handleInquiry} className="space-y-3">
                <div className="text-xs font-semibold text-[#486581] bg-[#F0F4F8] px-3 py-2 rounded-lg">
                  Oturum: <span className="text-[#102A43]">{currentUser?.full_name || currentUser?.email}</span>
                </div>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Adınız"
                  className="w-full min-h-[46px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-base"
                />
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Örn: Fotoğraftaki laptop menteşesi elinizde var mı, ortalama fiyat nedir?"
                  className="w-full border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2.5 text-base"
                />

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#BCCCDC] bg-[#F8FAFC] hover:bg-[#EBF4FF] text-xs font-bold text-[#102A43] cursor-pointer transition-colors">
                    <span>📷 Parça Fotoğrafı Ekle (İsteğe bağlı)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoPick}
                      className="hidden"
                    />
                  </label>

                  {photoError && <div className="text-xs font-semibold text-red-700">{photoError}</div>}

                  {inquiryPhoto && (
                    <div className="relative w-36 h-28 rounded-xl overflow-hidden border border-[#BCCCDC] bg-[#F0F4F8]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={inquiryPhoto} alt="Seçilen parça" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setInquiryPhoto('')}
                        className="absolute top-1 right-1 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-bold"
                      >
                        Kaldır
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base transition-colors"
                >
                  Teyit Talebi Gönder
                </button>
              </form>
            )}

            {statusMsg && (
              <div
                className={`mt-3 p-3.5 rounded-xl border text-sm font-medium space-y-1.5 ${
                  statusOk
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div>{statusMsg}</div>
                {statusOk && (
                  <Link href="/hesabim" className="inline-block text-xs font-bold underline text-emerald-900">
                    Sorularımı ve yanıtları Hesabım sayfasında gör →
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {answeredInquiries.length > 0 && (
          <section className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#102A43]">
              İşletmenin Yanıtladığı Sorular ({answeredInquiries.length})
            </h2>
            <div className="space-y-3">
              {answeredInquiries.map((q) => (
                <div key={q.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <div className="text-sm font-semibold text-[#102A43]">
                    Soru ({q.contact_name || 'Kullanıcı'}): <span className="font-normal text-[#334E68]">{q.message}</span>
                  </div>
                  {q.image_url && (
                    <div className="w-40 h-28 rounded-lg overflow-hidden border border-[#D9E2EC] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={q.image_url} alt="Soru fotoğrafı" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                    <span className="font-bold">İşletme Yanıtı:</span> {q.reply_message}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-bold text-[#102A43]">Kullanıcı Değerlendirmeleri ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#627D98]">Henüz değerlendirme yapılmamış. İlk değerlendirmeyi sen yazabilirsin.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-[#102A43]">{rev.author_name}</span>
                    <span className="font-bold text-amber-600">{'★'.repeat(rev.rating)}</span>
                  </div>
                  <p className="text-sm text-[#334E68]">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleReview} className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="ratingSelect" className="text-sm font-semibold text-[#243B53]">Puanın:</label>
              <select
                id="ratingSelect"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="border-2 border-[#BCCCDC] rounded-xl px-3 py-1.5 text-sm font-semibold bg-white"
              >
                <option value={5}>5 Yıldız (Çok İyi)</option>
                <option value={4}>4 Yıldız (İyi)</option>
                <option value={3}>3 Yıldız (Orta)</option>
                <option value={2}>2 Yıldız (Zayıf)</option>
                <option value={1}>1 Yıldız (Kötü)</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Deneyimini kısaca paylaş..."
              className="w-full border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
            />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#1D4ED8] text-white text-sm font-bold">
              Değerlendirme Gönder
            </button>
            {reviewMsg && (
              <div className="text-sm font-medium text-[#1E40AF]">
                {reviewMsg}{' '}
                {!token && (
                  <Link href="/hesabim" className="underline font-bold">
                    Hesabım sayfasına git →
                  </Link>
                )}
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}