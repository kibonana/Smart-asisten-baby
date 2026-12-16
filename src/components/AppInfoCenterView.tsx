import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Loader2,
} from 'lucide-react';
import type { AppInfoItemRecord } from '../types';
import type { AppLanguage } from '../i18n/types';
import { useI18n } from '../i18n/I18nContext';
import {
  fetchAppInfoItems,
  loadCachedAppInfoItems,
  subscribeAppInfoItems,
} from '../services/appInfoService';

interface AppInfoCenterViewProps {
  onBack: () => void;
}

interface InfoCenterCopy {
  title: string;
  subtitle: string;
  backHome: string;
  backToList: string;
  loading: string;
  emptyTitle: string;
  emptyDesc: string;
  prevQuestion: string;
  nextQuestion: string;
  questionCounter: (current: number, total: number) => string;
}

const COPY: Record<AppLanguage, InfoCenterCopy> = {
  id: {
    title: 'Pusat Informasi',
    subtitle: 'Pilih pertanyaan di bawah ini untuk melihat gambar panduan & jawabannya.',
    backHome: 'Kembali',
    backToList: 'Daftar Pertanyaan',
    loading: 'Memuat informasi aplikasi...',
    emptyTitle: 'Belum ada informasi tersedia',
    emptyDesc: 'Daftar pertanyaan dan panduan dari pengembang akan muncul otomatis di sini.',
    prevQuestion: 'Sebelumnya',
    nextQuestion: 'Berikutnya',
    questionCounter: (c, t) => `Pertanyaan ${c} dari ${t}`,
  },
  en: {
    title: 'Information Center',
    subtitle: 'Tap any question below to view its guide and answer image.',
    backHome: 'Back',
    backToList: 'All Questions',
    loading: 'Loading app information...',
    emptyTitle: 'No information available yet',
    emptyDesc: 'Questions and visual guides published by the developer will appear here automatically.',
    prevQuestion: 'Previous',
    nextQuestion: 'Next',
    questionCounter: (c, t) => `Question ${c} of ${t}`,
  },
  de: {
    title: 'Informationszentrum',
    subtitle: 'Tippen Sie auf eine Frage, um das Antwortbild anzuzeigen.',
    backHome: 'Zurück',
    backToList: 'Alle Fragen',
    loading: 'Informationen werden geladen...',
    emptyTitle: 'Noch keine Informationen verfügbar',
    emptyDesc: 'Vom Entwickler veröffentlichte Fragen erscheinen automatisch hier.',
    prevQuestion: 'Zurück',
    nextQuestion: 'Weiter',
    questionCounter: (c, t) => `Frage ${c} von ${t}`,
  },
  vi: {
    title: 'Trung tâm thông tin',
    subtitle: 'Chạm vào câu hỏi bên dưới để xem hình ảnh hướng dẫn & câu trả lời.',
    backHome: 'Quay lại',
    backToList: 'Danh sách câu hỏi',
    loading: 'Đang tải thông tin...',
    emptyTitle: 'Chưa có thông tin',
    emptyDesc: 'Các câu hỏi và hình ảnh hướng dẫn từ nhà phát triển sẽ hiển thị tại đây.',
    prevQuestion: 'Trước',
    nextQuestion: 'Tiếp',
    questionCounter: (c, t) => `Câu hỏi ${c} / ${t}`,
  },
  tl: {
    title: 'Sentro ng Impormasyon',
    subtitle: 'Pumili ng tanong sa ibaba upang makita ang larawan ng sagot.',
    backHome: 'Bumalik',
    backToList: 'Mga Tanong',
    loading: 'Nilo-load ang impormasyon...',
    emptyTitle: 'Wala pang impormasyon',
    emptyDesc: 'Ang mga tanong at gabay mula sa developer ay lalabas dito.',
    prevQuestion: 'Nakaraan',
    nextQuestion: 'Susunod',
    questionCounter: (c, t) => `Tanong ${c} sa ${t}`,
  },
  ko: {
    title: '정보 센터',
    subtitle: '아래 질문을 누르면 안내 및 답변 이미지를 바로 확인할 수 있습니다.',
    backHome: '뒤로',
    backToList: '질문 목록',
    loading: '정보를 불러오는 중...',
    emptyTitle: '등록된 정보가 없습니다',
    emptyDesc: '개발자가 등록한 질문과 안내 이미지가 여기에 자동으로 표시됩니다.',
    prevQuestion: '이전',
    nextQuestion: '다음',
    questionCounter: (c, t) => `질문 ${c} / ${t}`,
  },
  ja: {
    title: 'インフォメーション',
    subtitle: '下の質問をタップすると回答画像が表示されます。',
    backHome: '戻る',
    backToList: '質問一覧',
    loading: '情報を読み込み中...',
    emptyTitle: 'まだ情報はありません',
    emptyDesc: '開発者が登録した質問とガイド画像がここに表示されます。',
    prevQuestion: '前へ',
    nextQuestion: '次へ',
    questionCounter: (c, t) => `質問 ${c} / ${t}`,
  },
  ar: {
    title: 'مركز المعلومات',
    subtitle: 'اضغط على أي سؤال أدناه لعرض صورة الإجابة والشرح.',
    backHome: 'رجوع',
    backToList: 'قائمة الأسئلة',
    loading: 'جاري تحميل المعلومات...',
    emptyTitle: 'لا توجد معلومات متاحة بعد',
    emptyDesc: 'ستظهر الأسئلة والصور الإرشادية من المطور هنا تلقائيًا.',
    prevQuestion: 'السابق',
    nextQuestion: 'التالي',
    questionCounter: (c, t) => `سؤال ${c} من ${t}`,
  },
  zh: {
    title: '信息中心',
    subtitle: '点击下方任意问题即可查看原比例图文解答。',
    backHome: '返回',
    backToList: '问题列表',
    loading: '正在加载应用信息...',
    emptyTitle: '暂无信息内容',
    emptyDesc: '开发者发布的问题和解答图片将自动显示在此处。',
    prevQuestion: '上一题',
    nextQuestion: '下一题',
    questionCounter: (c, t) => `第 ${c} / ${t} 题`,
  },
  pt: {
    title: 'Centro de Informações',
    subtitle: 'Toque numa pergunta abaixo para ver a imagem de resposta.',
    backHome: 'Voltar',
    backToList: 'Lista de Perguntas',
    loading: 'A carregar informações...',
    emptyTitle: 'Sem informações disponíveis',
    emptyDesc: 'As perguntas e imagens criadas pelo programador aparecerão aqui.',
    prevQuestion: 'Anterior',
    nextQuestion: 'Seguinte',
    questionCounter: (c, t) => `Pergunta ${c} de ${t}`,
  },
  ms: {
    title: 'Pusat Informasi',
    subtitle: 'Pilih soalan di bawah untuk melihat gambar panduan & jawapannya.',
    backHome: 'Kembali',
    backToList: 'Senarai Soalan',
    loading: 'Memuatkan maklumat aplikasi...',
    emptyTitle: 'Belum ada maklumat tersedia',
    emptyDesc: 'Senarai soalan dan panduan daripada pembangun akan dipaparkan di sini secara automatik.',
    prevQuestion: 'Sebelum',
    nextQuestion: 'Seterusnya',
    questionCounter: (c, t) => `Soalan ${c} daripada ${t}`,
  },
};

export const AppInfoCenterView: React.FC<AppInfoCenterViewProps> = ({ onBack }) => {
  const { language } = useI18n();
  const copy = COPY[language] || COPY.id;

  const [items, setItems] = useState<AppInfoItemRecord[]>(() =>
    loadCachedAppInfoItems({ activeOnly: true })
  );
  const [loading, setLoading] = useState(() => loadCachedAppInfoItems({ activeOnly: true }).length === 0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [expandedImage, setExpandedImage] = useState(false);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    let mounted = true;
    const unsub = subscribeAppInfoItems(
      (nextItems) => {
        if (!mounted) return;
        setItems(nextItems);
        setLoading(false);
      },
      { activeOnly: true }
    );

    void fetchAppInfoItems({ activeOnly: true })
      .then((fetched) => {
        if (!mounted) return;
        if (fetched.length > 0) {
          setItems(fetched);
        }
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const selectedIndex = selectedId ? items.findIndex((it) => it.id === selectedId) : -1;
  const selectedItem = selectedIndex >= 0 ? items[selectedIndex] : null;

  // Determine comfortable container width based on natural orientation while NEVER cropping
  const isTallPortrait =
    selectedItem?.imageWidth && selectedItem?.imageHeight
      ? selectedItem.imageHeight > selectedItem.imageWidth * 1.15
      : false;

  if (selectedItem) {
    const hasPrev = selectedIndex > 0;
    const hasNext = selectedIndex >= 0 && selectedIndex < items.length - 1;

    return (
      <section className="w-full max-w-2xl bg-white/98 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] overflow-hidden animate-pastel-enter">
        {/* Top bar */}
        <div className="px-3.5 sm:px-5 py-2.5 border-b border-slate-200/80 bg-white flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setExpandedImage(false);
            }}
            className="min-h-[36px] px-3 py-1 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{copy.backToList}</span>
          </button>
          <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
            {copy.questionCounter(selectedIndex + 1, items.length)}
          </span>
        </div>

        {/* Question title */}
        <div className="px-4 sm:px-5 pt-3 pb-2">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] leading-snug break-words">
            {selectedItem.question}
          </h2>
        </div>

        {/* Natural aspect-ratio answer image (9:16 stays 9:16 without cropping or stretching) */}
        <div className="px-3 sm:px-5 pb-3">
          <div
            onClick={() => setExpandedImage((v) => !v)}
            className={`w-full mx-auto rounded-2xl bg-slate-50 border border-slate-200/80 p-1.5 cursor-pointer ${
              isTallPortrait ? 'max-w-[440px]' : 'max-w-full'
            }`}
          >
            <img
              src={selectedItem.answerImageUrl}
              alt={selectedItem.question}
              className={
                expandedImage
                  ? 'block w-full h-auto max-w-full rounded-xl object-contain'
                  : 'block w-auto h-auto max-w-full max-h-[calc(100dvh-270px)] mx-auto rounded-xl object-contain'
              }
            />
          </div>
        </div>

        {/* Prev / Next navigation */}
        {items.length > 1 && (
          <div className="px-3.5 sm:px-5 py-2.5 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => {
                if (hasPrev) {
                  setExpandedImage(false);
                  setSelectedId(items[selectedIndex - 1].id);
                }
              }}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{copy.prevQuestion}</span>
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => {
                if (hasNext) {
                  setExpandedImage(false);
                  setSelectedId(items[selectedIndex + 1].id);
                }
              }}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <span>{copy.nextQuestion}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="w-full max-w-2xl bg-white/98 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_22px_50px_rgba(15,23,42,0.12)] p-4 sm:p-5 space-y-3.5 animate-pastel-enter">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{copy.backHome}</span>
        </button>
        <span className="text-xs font-extrabold text-[#0369A1] tracking-wide inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" />
          <span>{copy.title}</span>
        </span>
      </div>

      <div>
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A]">
          {copy.title}
        </h2>
        <p className="text-xs text-[#475569] mt-0.5">{copy.subtitle}</p>
      </div>

      {loading ? (
        <div className="py-8 text-center space-y-2">
          <Loader2 className="w-6 h-6 text-[#0284C7] animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#64748B]">{copy.loading}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-1.5">
          <HelpCircle className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="font-display text-sm font-extrabold text-[#1E293B]">
            {copy.emptyTitle}
          </p>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {pageItems.map((item, idx) => {
              const globalIdx = (safePage - 1) * pageSize + idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setExpandedImage(false);
                    setSelectedId(item.id);
                  }}
                  className="group w-full text-left px-3.5 py-2.5 rounded-2xl bg-slate-50/80 hover:bg-sky-50/70 border border-slate-200/90 hover:border-sky-300 flex items-center justify-between gap-2.5 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-white border border-sky-200 text-[#0284C7] group-hover:bg-[#0284C7] group-hover:text-white group-hover:border-[#0284C7] text-[11px] font-extrabold flex items-center justify-center shrink-0 transition-colors tabular-nums">
                      {globalIdx + 1}
                    </span>
                    <span className="font-display text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#0369A1] leading-snug break-words">
                      {item.question}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#0284C7] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pt-1 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-xs font-bold text-[#0F172A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{copy.prevQuestion}</span>
              </button>
              <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 text-xs font-bold text-[#0F172A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <span>{copy.nextQuestion}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
