import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';
import { loadSavedContent } from './lib/content';

// Saved content (edited in the admin panel) is applied before the app modules load, so the
// knowledge graph and every page are built from it. If it cannot be loaded the built-ins are used.
void (async () => {
  await loadSavedContent();
  const { App } = await import('./app/App');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
})();
