import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Offline Cyrillic-ready typography
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/400-italic.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';

import '@fontsource/literata/400.css';
import '@fontsource/literata/400-italic.css';
import '@fontsource/literata/500.css';
import '@fontsource/literata/600.css';

import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/editor.css';
import './styles/hljs.css';
import './styles/print.css';

import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
