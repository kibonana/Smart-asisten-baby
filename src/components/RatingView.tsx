import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Star } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';
import { dataRepository } from '../services/dataRepository';

interface RatingViewProps {
  storeId: number;
  storeName: string;
  sessionId: string;
  alreadyRated: boolean;
  isPostOrderFlow?: boolean;
  onRatedSuccess: () => void;
  onPostOrderComplete?: () => void;
  onBackToCatalog: () => void;
  onResetKioskSession: () => void;
}

const RATING_COPY: Record<
  AppLanguage,
  {
    saveFail: string;
    backToCatalog: string;
    thanksTitle: string;
    thanksDesc: string;
    continueShoppingBtn: string;
    newSessionBtn: string;
    headerSub: string;
    title: string;
    desc: string;
    options: Array<{ value: 1 | 2 | 3; stars: number; label: string; subtitle: string }>;
  }
> = {
  id: {
    saveFail: 'Terjadi kesalahan saat menyimpan penilaian di perangkat.',
    backToCatalog: 'Kembali ke Katalog',
    thanksTitle: 'Terima kasih atas penilaian Anda',
    thanksDesc:
      'Masukan Anda sudah tersimpan secara otomatis untuk membantu kami meningkatkan kenyamanan layanan Duluin di toko ini.',
    continueShoppingBtn: 'Lanjut Lihat Produk',
    newSessionBtn: 'Mulai Sesi Konsumen Baru',
    headerSub: '{{store}} · Penilaian Layanan Duluin',
    title: 'BAGAIMANA PENGALAMAN ANDA MENGGUNAKAN DULUIN?',
    desc: 'Cukup sentuh salah satu pilihan di bawah ini. Penilaian ini khusus untuk mengukur kepuasan Anda terhadap layanan aplikasi Duluin.',
    options: [
      { value: 1, stars: 1, label: 'Kurang Puas', subtitle: 'Aplikasi masih perlu banyak perbaikan' },
      { value: 2, stars: 2, label: 'Cukup Puas', subtitle: 'Aplikasi cukup membantu saat memilih produk' },
      { value: 3, stars: 3, label: 'Sangat Puas', subtitle: 'Aplikasi sangat mudah dipakai dan cepat' },
    ],
  },
  zh: {
    saveFail: '在设备上保存评分时出错。',
    backToCatalog: '返回目录',
    thanksTitle: '感谢您的宝贵评价',
    thanksDesc: '您的反馈已自动保存，将帮助我们不断提升门店购物体验。',
    continueShoppingBtn: '继续浏览商品',
    newSessionBtn: '开始新的顾客会话',
    headerSub: '{{store}} · Duluin 应用评分',
    title: '您对 Duluin 的使用体验如何？',
    desc: '请轻触下方任一选项。本评分仅用于评估您对 Duluin 应用服务的满意度。',
    options: [
      { value: 1, stars: 1, label: '不太满意', subtitle: '应用仍有改进空间' },
      { value: 2, stars: 2, label: '比较满意', subtitle: '应用在选购商品时有一定帮助' },
      { value: 3, stars: 3, label: '非常满意', subtitle: '应用非常易用且高效' },
    ],
  },
  en: {
    saveFail: 'An error occurred while saving your rating on this device.',
    backToCatalog: 'Back to Catalog',
    thanksTitle: 'Thank you for your rating',
    thanksDesc:
      'Your feedback has been saved automatically to help us improve the Duluin shopping experience.',
    continueShoppingBtn: 'Continue Browsing Products',
    newSessionBtn: 'Start New Customer Session',
    headerSub: '{{store}} · Duluin Experience Rating',
    title: 'HOW WAS YOUR EXPERIENCE USING DULUIN?',
    desc: 'Simply tap one of the options below. This rating measures your satisfaction with Duluin.',
    options: [
      { value: 1, stars: 1, label: 'Not Satisfied', subtitle: 'The app still needs improvement' },
      { value: 2, stars: 2, label: 'Quite Satisfied', subtitle: 'The app was helpful when shopping' },
      { value: 3, stars: 3, label: 'Very Satisfied', subtitle: 'The app is super easy and fast' },
    ],
  },
  pt: {
    saveFail: 'Ocorreu um erro ao salvar sua avaliação no dispositivo.',
    backToCatalog: 'Voltar ao Catálogo',
    thanksTitle: 'Obrigado pela sua avaliação',
    thanksDesc:
      'Seu feedback foi salvo automaticamente para melhorar nossa experiência Duluin na loja.',
    continueShoppingBtn: 'Continuar Vendo Produtos',
    newSessionBtn: 'Iniciar Nova Sessão de Cliente',
    headerSub: '{{store}} · Avaliação do Aplicativo Duluin',
    title: 'COMO FOI SUA EXPERIÊNCIA USANDO O DULUIN?',
    desc: 'Basta tocar em uma das opções abaixo para avaliar sua experiência com o aplicativo Duluin.',
    options: [
      { value: 1, stars: 1, label: 'Pouco Satisfeito', subtitle: 'O app ainda precisa de melhorias' },
      { value: 2, stars: 2, label: 'Satisfeito', subtitle: 'O app ajudou bastante na escolha' },
      { value: 3, stars: 3, label: 'Muito Satisfeito', subtitle: 'O app é muito fácil e rápido' },
    ],
  },
  ms: {
    saveFail: 'Ralat berlaku semasa menyimpan penilaian pada peranti.',
    backToCatalog: 'Kembali ke Katalog',
    thanksTitle: 'Terima kasih atas penilaian anda',
    thanksDesc:
      'Maklum balas anda telah disimpan secara automatik bagi meningkatkan layanan Duluin di kedai ini.',
    continueShoppingBtn: 'Terus Lihat Produk',
    newSessionBtn: 'Mulakan Sesi Pelanggan Baharu',
    headerSub: '{{store}} · Penilaian Layanan Duluin',
    title: 'BAGAIMANAKAH PENGALAMAN ANDA MENGGUNAKAN DULUIN?',
    desc: 'Sentuh salah satu pilihan di bawah untuk menilai kepuasan anda terhadap aplikasi Duluin.',
    options: [
      { value: 1, stars: 1, label: 'Kurang Puas', subtitle: 'Aplikasi masih perlu penambahbaikan' },
      { value: 2, stars: 2, label: 'Cukup Puas', subtitle: 'Aplikasi cukup membantu semasa membeli-belah' },
      { value: 3, stars: 3, label: 'Sangat Puas', subtitle: 'Aplikasi sangat mudah dan pantas' },
    ],
  },
};

export const RatingView: React.FC<RatingViewProps> = ({
  storeId,
  storeName,
  sessionId,
  alreadyRated,
  isPostOrderFlow = false,
  onRatedSuccess,
  onPostOrderComplete,
  onBackToCatalog,
  onResetKioskSession,
}) => {
  const { language, tr } = useI18n();
  const copy = RATING_COPY[language] || RATING_COPY.id;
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
      setErrorMsg(err?.message ? tr(err.message) : copy.saveFail);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-4xl 2xl:max-w-[1200px] mx-auto px-3.5 sm:px-6 pt-6 sm:pt-12 pb-28">
      {!isPostOrderFlow && (
        <div className="mb-5 sm:mb-6 animate-pastel-enter">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[46px] rounded-full bg-white border border-sky-200 text-[#0369A1] hover:bg-sky-50 font-bold text-sm transition-all cursor-pointer shadow-xs btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4" />
            {copy.backToCatalog}
          </button>
        </div>
      )}

      <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-10 shadow-sm text-center animate-pastel-enter stagger-1">
        {alreadyRated ? (
          <div className="py-6 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#D1FAE5] border border-[#6EE7B7] flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9 text-emerald-700" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] mb-3">
              {copy.thanksTitle}
            </h1>
            <p className="text-[#475569] text-base leading-relaxed mb-8">{copy.thanksDesc}</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onBackToCatalog}
                className="w-full sm:w-auto px-6 py-3.5 min-h-[48px] rounded-full bg-white border border-sky-200 text-[#0F172A] hover:bg-sky-50 font-bold text-sm transition-all cursor-pointer btn-pastel-spring"
              >
                {copy.continueShoppingBtn}
              </button>
              <button
                type="button"
                onClick={onResetKioskSession}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-[#7DD3FC] text-[#0F172A] font-display font-extrabold text-sm transition-all cursor-pointer shadow-xs btn-pastel-spring"
              >
                <RotateCcw className="w-4 h-4" />
                {copy.newSessionBtn}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm font-bold text-[#0369A1] mb-2">
              {copy.headerSub.replace('{{store}}', storeName)}
            </p>
            <h1
              className="font-display text-xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight mb-3"
              style={{ textWrap: 'balance' }}
            >
              {copy.title}
            </h1>
            <p className="text-sm sm:text-base text-[#475569] max-w-2xl mx-auto mb-6 sm:mb-8">
              {copy.desc}
            </p>

            {errorMsg && (
              <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {copy.options.map((opt) => {
                const isSelected = selectedValue === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitRating(opt.value)}
                    className={`flex flex-col items-center justify-center p-5 sm:p-8 rounded-3xl border transition-all duration-150 min-h-[144px] cursor-pointer btn-pastel-spring ${
                      isSelected
                        ? 'bg-[#FFFBEB] border-[#FCD34D] shadow-sm'
                        : 'bg-[#F8FAFC] hover:bg-[#F0F9FF] border-sky-200 hover:border-[#7DD3FC]'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-center gap-1.5 mb-3 sm:mb-4" aria-hidden="true">
                      {Array.from({ length: opt.stars }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="w-7 h-7 sm:w-9 sm:h-9 text-[#D97706] fill-[#FDE68A]"
                        />
                      ))}
                    </div>
                    <span className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A]">
                      {opt.label}
                    </span>
                    <span className="text-xs sm:text-sm text-[#475569] mt-1.5 leading-snug">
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
