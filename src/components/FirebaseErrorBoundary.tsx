import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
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
    const rawMsg = error?.message || 'Terjadi gangguan sinkronisasi data.';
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

    const { firestoreDetails, errorMessage } = this.state;
    const isQuotaError =
      errorMessage.toLowerCase().includes('quota exceeded') ||
      errorMessage.toLowerCase().includes('resource-exhausted');

    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FFFBEB] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 shadow-[0_18px_46px_rgba(148,163,184,0.22)] text-center space-y-5 animate-pastel-pop">
          <div className="w-16 h-16 rounded-2xl bg-[#FEF9C3] border border-[#FCD34D] flex items-center justify-center mx-auto shadow-2xs mascot-nod">
            <AlertTriangle className="w-8 h-8 text-amber-600" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
              {isQuotaError
                ? 'Batas Kuota Harian Database Tercapai'
                : 'Sinkronisasi Database Terkendala'}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {isQuotaError
                ? 'Kuota baca/tulis harian Firebase sedang penuh dan akan direset pada hari berikutnya.'
                : firestoreDetails
                  ? `Akses Firestore (${firestoreDetails.operationType}${firestoreDetails.path ? ` · ${firestoreDetails.path}` : ''}) ditolak atau belum sesuai aturan keamanan.`
                  : errorMessage}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '', firestoreDetails: null });
              if (typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
            className="w-full min-h-[48px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(125,211,252,0.34)] btn-pastel-spring"
          >
            <RefreshCw className="w-4 h-4 text-[#0369A1]" />
            <span>Muat Ulang Aplikasi</span>
          </button>
        </div>
      </div>
    );
  }
}
