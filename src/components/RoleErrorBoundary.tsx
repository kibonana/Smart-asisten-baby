import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw, ShieldAlert } from 'lucide-react';

export interface RoleErrorBoundaryProps {
  roleLabel: string;
  onBackHome?: () => void;
  children: React.ReactNode;
}

interface RoleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function sanitizeFriendlyRuntimeMessage(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'Terjadi gangguan sementara pada tampilan ini.';
  if (
    clean.toLowerCase().includes('missing or insufficient permissions') ||
    clean.toLowerCase().includes('permission-denied')
  ) {
    return 'Akses data Firestore terbatas untuk sesi ini. Data lokal / cadangan tetap ditampilkan dengan aman.';
  }
  if (clean.startsWith('{') && clean.includes('"operationType"')) {
    return 'Sinkronisasi data Firestore memerlukan penyesuaian izin akses. Tampilan tetap dapat digunakan secara aman.';
  }
  return clean.length > 220 ? `${clean.slice(0, 217)}...` : clean;
}

class RoleErrorBoundaryCore extends React.Component<
  RoleErrorBoundaryProps & { onRetry: () => void },
  RoleErrorBoundaryState
> {
  constructor(props: RoleErrorBoundaryProps & { onRetry: () => void }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): RoleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: sanitizeFriendlyRuntimeMessage(error?.message || ''),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[RoleErrorBoundary:${this.props.roleLabel}] Render error caught safely:`,
      error,
      info?.componentStack
    );
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="w-full max-w-md mx-auto px-4 py-10 overflow-x-clip">
        <section className="rounded-3xl bg-[#FCFBF9] border border-[#E5DFD6] p-6 shadow-md text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#F9ECEC] border border-[#E5DFD6] text-[#9E1B24] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" strokeWidth={2} />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-extrabold text-[#1E293B]">
              {this.props.roleLabel} Dipulihkan
            </h1>
            <p className="text-xs text-[#475569] leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                this.props.onRetry();
              }}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Muat Ulang Halaman</span>
            </button>
            {this.props.onBackHome && (
              <button
                type="button"
                onClick={this.props.onBackHome}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD6] text-[#1E293B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Kembali ke Beranda</span>
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }
}

export const RoleErrorBoundary: React.FC<RoleErrorBoundaryProps> = ({
  roleLabel,
  onBackHome,
  children,
}) => {
  const [retryNonce, setRetryNonce] = useState(0);
  const [asyncErrorBanner, setAsyncErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleWindowError = (event: ErrorEvent) => {
      const msg = String(event?.message || event?.error?.message || '').trim();
      const lower = msg.toLowerCase();
      if (
        !msg ||
        lower.includes('resizeobserver') ||
        lower.includes('websocket') ||
        lower.includes('script error')
      ) {
        return;
      }
      event.preventDefault();
      console.error(`[${roleLabel}] Runtime error intercepted:`, event.error || msg);
      setAsyncErrorBanner(sanitizeFriendlyRuntimeMessage(msg));
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
            ? reason
            : 'Permintaan latar belakang gagal diproses.';
      const lower = msg.toLowerCase();
      if (
        lower.includes('websocket') ||
        lower.includes('aborterror') ||
        lower.includes('the operation was aborted')
      ) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      console.error(`[${roleLabel}] Unhandled promise rejection intercepted:`, reason);
      setAsyncErrorBanner(sanitizeFriendlyRuntimeMessage(msg));
    };

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [roleLabel]);

  return (
    <div className="w-full max-w-full overflow-x-clip">
      {asyncErrorBanner && (
        <div role="alert" className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5">
          <div className="rounded-2xl bg-[#FFF8F6] border border-[#E5C5C7] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#7F151C]">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-[#9E1B24] shrink-0 mt-0.5" strokeWidth={2} />
              <span className="break-words font-semibold">{asyncErrorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setAsyncErrorBanner(null)}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-[#F9ECEC] hover:bg-[#F3D8DA] text-[#7F151C] font-bold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <RoleErrorBoundaryCore
        key={retryNonce}
        roleLabel={roleLabel}
        onBackHome={onBackHome}
        onRetry={() => {
          setAsyncErrorBanner(null);
          setRetryNonce((n) => n + 1);
        }}
      >
        {children}
      </RoleErrorBoundaryCore>
    </div>
  );
};
