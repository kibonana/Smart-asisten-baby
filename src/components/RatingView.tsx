import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Star } from 'lucide-react';
import { dataRepository } from '../services/dataRepository';
import { TrialInfoBadge } from './TrialInfoBadge';

interface RatingViewProps {
  storeId: number;
  storeName: string;
  sessionId: string;
  alreadyRated: boolean;
  isTrialMode?: boolean;
  isPostOrderFlow?: boolean;
  onRatedSuccess: () => void;
  onPostOrderComplete?: () => void;
  onBackToCatalog: () => void;
  onResetKioskSession: () => void;
}

const RATING_OPTIONS: Array<{
  value: 1 | 2 | 3;
  stars: number;
  label: string;
  subtitle: string;
}> = [
  {
    value: 1,
    stars: 1,
    label: 'Kurang Puas',
    subtitle: 'Aplikasi masih perlu banyak perbaikan',
  },
  {
    value: 2,
    stars: 2,
    label: 'Cukup Puas',
    subtitle: 'Aplikasi cukup membantu saat memilih produk',
  },
  {
    value: 3,
    stars: 3,
    label: 'Sangat Puas',
    subtitle: 'Aplikasi sangat mudah dipakai dan informatif',
  },
];

export const RatingView: React.FC<RatingViewProps> = ({
  storeId,
  storeName,
  sessionId,
  alreadyRated,
  isTrialMode = false,
  isPostOrderFlow = false,
  onRatedSuccess,
  onPostOrderComplete,
  onBackToCatalog,
  onResetKioskSession,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [selectedValue, setSelectedValue] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmitRating = async (rating: 1 | 2 | 3) => {
    if (alreadyRated || submitting) return;
    setSubmitting(true);
    setSelectedValue(rating);
    setErrorMsg('');
    try {
      await dataRepository.submitAppSatisfactionRating({
        store_id: storeId,
        session_id: sessionId,
        rating,
      });
      onRatedSuccess();
      if (isPostOrderFlow && onPostOrderComplete) {
        onPostOrderComplete();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan saat menyimpan penilaian di perangkat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {!isPostOrderFlow && (
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[48px] rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
        </div>
      )}

      <section className="relative bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm text-center">
        <TrialInfoBadge enabled={isTrialMode} featureKey="rating_card" positionClass="top-3 right-3" />
        {alreadyRated ? (
          <div className="py-6 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9 text-emerald-600" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Terima kasih atas penilaian Anda
            </h1>
            <p className="text-slate-600 text-base leading-relaxed mb-8">
              Masukan Anda sudah tersimpan secara otomatis untuk membantu kami meningkatkan
              kenyamanan layanan aplikasi toko. Satu sesi penggunaan hanya dapat mengirim satu
              penilaian.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onBackToCatalog}
                className="w-full sm:w-auto px-6 py-3.5 min-h-[48px] rounded-xl bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 font-semibold text-sm transition-colors cursor-pointer"
              >
                Lanjut Lihat Produk
              </button>
              <button
                type="button"
                onClick={onResetKioskSession}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Mulai Sesi Konsumen Baru
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm font-medium text-sky-700 mb-2">
              {storeName} · Penilaian Layanan Aplikasi (Tanpa Login)
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3"
              style={{ textWrap: 'balance' }}
            >
              BAGAIMANA PENGALAMAN ANDA MENGGUNAKAN APLIKASI INI?
            </h1>
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto mb-8">
              Cukup sentuh salah satu pilihan di bawah ini. Penilaian ini khusus untuk mengukur
              kepuasan Anda terhadap aplikasi Smart Baby Assistant, bukan terhadap produk yang
              dibeli.
            </p>

            {errorMsg && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {RATING_OPTIONS.map((opt) => {
                const isSelected = selectedValue === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitRating(opt.value)}
                    className={`flex flex-col items-center justify-center p-6 sm:p-8 rounded-2xl border transition-all duration-150 min-h-[168px] cursor-pointer active:scale-[0.98] ${
                      isSelected
                        ? 'bg-sky-50 border-sky-600 shadow-sm'
                        : 'bg-[#F8FBFE] hover:bg-sky-50/70 border-slate-200 hover:border-sky-300'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-center gap-1.5 mb-4" aria-hidden="true">
                      {Array.from({ length: opt.stars }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="w-9 h-9 text-amber-400 fill-amber-400"
                        />
                      ))}
                    </div>
                    <span className="font-display text-xl font-bold text-slate-900">
                      {opt.label}
                    </span>
                    <span className="text-sm text-slate-600 mt-1.5 leading-snug">
                      {opt.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </main>
  );
};
