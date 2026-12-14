import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { FirestoreErrorInfo } from '../services/firebase';

interface FirebaseErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreDetails: FirestoreErrorInfo | null;
}

function tryParseFirestoreError(message: string): FirestoreErrorInfo | null {
  try {
    const parsed = JSON.parse(message) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed === 'object' && 'operationType' in parsed && 'error' in parsed) {
      return parsed as FirestoreErrorInfo;
    }
    return null;
  } catch {
    return null;
  }
}

const LocalizedErrorFallback: React.FC<{
  errorMessage: string;
  firestoreDetails: FirestoreErrorInfo | null;
  onReset: () => void;
}> = ({ errorMessage, firestoreDetails, onReset }) => {
  const { language, t } = useI18n();
  const isQuotaError =
    errorMessage.toLowerCase().includes('quota exceeded') ||
    errorMessage.toLowerCase().includes('resource-exhausted');

  const quotaTitle: Record<string, string> = {
    id: 'Batas Kuota Harian Database Tercapai',
    zh: '数据库每日配额已达上限',
    en: 'Daily Database Quota Reached',
    de: 'Tägliches Datenbank-Kontingent erreicht',
    vi: 'Đã đạt giới hạn hạn mức cơ sở dữ liệu hằng ngày',
    tl: 'Naabot na ang Pang-araw-araw na Quota ng Database',
    ko: '일일 데이터베이스 할당량 초과',
    ja: '1日のデータベースクォータ上限に達しました',
    ar: 'تم بلوغ الحد اليومي لحصة قاعدة البيانات',
    pt: 'Limite Diário da Base de Dados Atingido',
    ms: 'Had Kuota Harian Pangkalan Data Dicapai',
  };
  const quotaDesc: Record<string, string> = {
    id: 'Kuota baca/tulis harian Firebase sedang penuh dan akan direset pada hari berikutnya.',
    zh: 'Firebase 每日读写配额已满，将在次日自动重置。',
    en: 'Firebase daily read/write quota is currently full and resets tomorrow.',
    de: 'Das tägliche Lese-/Schreibkontingent von Firebase ist erschöpft und wird morgen zurückgesetzt.',
    vi: 'Hạn mức đọc/ghi hằng ngày của Firebase đã đầy và sẽ được đặt lại vào ngày mai.',
    tl: 'Puno na ang pang-araw-araw na quota sa pagbasa/pagsulat ng Firebase at mare-reset ito bukas.',
    ko: 'Firebase 일일 읽기/쓰기 할당량이 가득 찼으며 내일 초기화됩니다.',
    ja: 'Firebase の1日の読み書きクォータが上限に達しました。翌日にリセットされます。',
    ar: 'تم استنفاد حصة القراءة/الكتابة اليومية لـ Firebase وستُعاد تهيئتها غدًا.',
    pt: 'A quota diária de leitura/escrita do Firebase está esgotada e será reposta amanhã.',
    ms: 'Kuota baca/tulis harian Firebase penuh dan akan ditetapkan semula pada hari berikutnya.',
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FFFBEB] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_46px_rgba(148,163,184,0.22)] text-center space-y-5 animate-pastel-pop">
        <div className="w-16 h-16 rounded-2xl bg-[#FEF9C3] border border-[#FCD34D] flex items-center justify-center mx-auto shadow-2xs mascot-nod">
          <AlertTriangle className="w-8 h-8 text-amber-600" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
            {isQuotaError ? quotaTitle[language] || quotaTitle.id : t('errorBoundary.title')}
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            {isQuotaError
              ? quotaDesc[language] || quotaDesc.id
              : firestoreDetails
                ? `${t('errorBoundary.desc')} (${firestoreDetails.operationType}${firestoreDetails.path ? ` · ${firestoreDetails.path}` : ''})`
                : errorMessage || t('errorBoundary.desc')}
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="w-full min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(125,211,252,0.34)] btn-pastel-spring"
        >
          <RefreshCw className="w-4 h-4 text-[#0369A1]" />
          <span>{t('errorBoundary.reloadBtn')}</span>
        </button>
      </div>
    </div>
  );
};

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  FirebaseErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      firestoreDetails: null,
    };
  }

  static getDerivedStateFromError(error: Error): FirebaseErrorBoundaryState {
    const rawMsg = error?.message || '';
    const parsed = tryParseFirestoreError(rawMsg);
    return {
      hasError: true,
      errorMessage: parsed?.error || rawMsg,
      firestoreDetails: parsed,
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught error:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <LocalizedErrorFallback
        errorMessage={this.state.errorMessage}
        firestoreDetails={this.state.firestoreDetails}
        onReset={() => {
          this.setState({ hasError: false, errorMessage: '', firestoreDetails: null });
          if (typeof window !== 'undefined') {
            window.location.reload();
          }
        }}
      />
    );
  }
}
