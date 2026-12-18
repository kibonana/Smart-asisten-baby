import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary.tsx';
import { I18nProvider } from './i18n/I18nContext.tsx';
import './index.css';

const isPreviewSandboxHost = (() => {
  if (typeof window === 'undefined') return false;
  try {
    const host = (window.location?.hostname || '').toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.includes('.run.app') ||
      host.includes('usercontent.goog')
    );
  } catch {
    return true;
  }
})();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV || isPreviewSandboxHost) {
    try {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          for (const reg of regs) {
            const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
            if (scriptUrl.includes('dev-sw.js')) {
              void reg.unregister().catch(() => {});
            }
          }
        })
        .catch(() => {});
    } catch {
      // Ignore service worker cleanup restrictions inside sandboxed iframes
    }
  } else {
    try {
      registerSW({
        immediate: true,
        onRegisterError: () => {},
      });
    } catch {
      // Ignore service worker registration errors
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <FirebaseErrorBoundary>
      <App />
    </FirebaseErrorBoundary>
  </I18nProvider>
);
