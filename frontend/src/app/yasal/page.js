import Link from 'next/link';

export const metadata = {
  title: 'Yasal Bilgilendirme & KVKK — NeredeBulurum?'
};

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#102A43] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/" className="inline-flex text-base font-semibold text-[#102A43] hover:text-[#1D4ED8]">
          ← Ana Sayfaya Dön
        </Link>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
          <strong>Önemli Not (Pilot / Demo Sürümü):</strong> Bu metinler geliştirme ve pilot test aşaması için hazırlanmış bilgilendirme taslaklarıdır. Gerçek ticari yayın ve ödeme işlemleri başlamadan önce hukuk ve KVKK uzmanlarınca nihai hale getirilecektir.
        </div>

        <article className="bg-white border border-[#D9E2EC] rounded-2xl p-6 sm:p-8 space-y-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">KVKK Aydınlatma ve Kullanım Koşulları</h1>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#102A43]">1. Kişisel Verilerin Korunması (6698 Sayılı KVKK)</h2>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed">
              NeredeBulurum? platformunda yalnızca hizmetin sunulması için gerekli olan asgari veriler (ad-soyad, e-posta, işletme başvuru bilgileri ve arama kayıtları) işlenir. Aydınlatma metni ile açık rıza onayları kayıt aşamasında birbirinden ayrı alınır. Kullanıcıların ev adresleri ve hassas kişisel bilgileri herkese açık gösterilmez.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#102A43]">2. Stok, Fiyat ve Doğrulama Sorumluluğu</h2>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed">
              Platformda yer alan test kayıtları açıkça &quot;Demo&quot; olarak etiketlenir. İşletmeler tarafından güncel olarak doğrulanmayan ürün, stok ve fiyat bilgileri kesin taahhüt niteliği taşımaz ve &quot;İşletmeden teyit edilmeli&quot; uyarısıyla gösterilir.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#102A43]">3. Hesap Silme ve Başvuru Hakları</h2>
            <p className="text-sm sm:text-base text-[#334E68] leading-relaxed">
              Kullanıcılar istedikleri zaman hesaplarını pasife alma ve verilerinin silinmesini talep etme hakkına sahiptir. Şikâyet ve düzeltme bildirimleri işletme profillerindeki bildirim formundan doğrudan yöneticilere iletilebilir.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}