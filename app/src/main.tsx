import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource/noto-sans-jp/200.css';
import '@fontsource/noto-sans-jp/300.css';
import '@fontsource/noto-sans-jp/400.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-serif-jp/200.css';
import '@fontsource/noto-serif-jp/300.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/components.css';
import './styles/page.css';
import './shell/shell.css';

import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
