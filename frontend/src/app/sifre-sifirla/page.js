'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/backend';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('Sıfırlama bağlantısı eksik veya geçersiz. Lütfen yeniden talep oluşturun.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Yeni şifren en az 8 karakter olmalı.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Girdiğin iki şifre birbiriyle eşleşmiyor.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Şifre güncellenemedi.');
      } else {
        setSuccess(data.message || 'Şifren başarıyla güncellendi!');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-5">
      <div className="text-center space-y-1">
        <h1 className="text-2xl font-extrabold text-[#102A43]">Yeni Şifre Belirle</h1>
        <p className="text-sm text-[#486581]">
          Hesabın için en az 8 karakterli yeni bir şifre oluştur.
        </p>
      </div>

      {!token ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-2 text-center">
          <p className="font-semibold">Geçersiz veya eksik sıfırlama bağlantısı.</p>
          <Link href="/hesabim" className="inline-block font-bold underline text-[#1D4ED8]">
            Hesabım sayfasına dön →
          </Link>
        </div>
      ) : success ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 space-y-3 text-center">
          <p className="font-semibold">{success}</p>
          <Link
            href="/hesabim"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm"
          >
            Giriş Yapmaya Git
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#243B53] mb-1">Yeni Şifre</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="En az 8 karakter"
                className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl pl-3.5 pr-16 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#1D4ED8] px-2 py-1 rounded-md hover:bg-[#EBF4FF]"
              >
                {showPass ? 'Gizle' : 'Göster'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#243B53] mb-1">Yeni Şifre (Tekrar)</label>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Şifreni tekrar gir"
              className="w-full min-h-[44px] border-2 border-[#BCCCDC] rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white font-bold text-sm"
          >
            {submitting ? 'Kaydediliyor...' : 'Şifremi Güncelle'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43] py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href="/" className="inline-flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="NeredeBulurum Logo" className="w-9 h-9 rounded-xl" />
          <span className="font-extrabold text-lg text-[#102A43]">NeredeBulurum?</span>
        </Link>

        <Suspense fallback={<div className="text-center text-sm text-[#486581]">Yükleniyor...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}