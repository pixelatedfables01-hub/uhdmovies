import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.tsx';
import './index.css';
import './i18n';

// Handle dynamic import failures (e.g. chunk loading errors after a new deployment)
window.addEventListener('vite:preloadError', (event) => {
  const reloadKey = 'vite_dynamic_import_reload';
  const lastReloadStr = sessionStorage.getItem(reloadKey);
  const now = Date.now();
  
  // Only reload if we haven't tried recently (within last 10 seconds)
  if (!lastReloadStr || (now - parseInt(lastReloadStr, 10) > 10000)) {
    sessionStorage.setItem(reloadKey, now.toString());
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
);
