import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary.tsx';
import { I18nProvider } from './i18n/I18nContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <FirebaseErrorBoundary>
      <App />
    </FirebaseErrorBoundary>
  </I18nProvider>
);
