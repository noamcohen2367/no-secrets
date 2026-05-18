import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import dayjs from 'dayjs';
import 'dayjs/locale/he';
import './scss/main.scss';

// Set dayjs locale globally so DatePicker calendars render in Hebrew
dayjs.locale('he');
import { ThemeProvider } from './contexts/ThemeContext';
import AppRoot from './AppRoot';

// Configure axios baseURL for SharePoint REST calls.
// In production (inside SP), derive from the page URL: /sites/<name>
// In dev, the Vite proxy handles /_api → SP site, so no baseURL needed.
if (import.meta.env.PROD) {
  const p = window.location.pathname.split('/');
  const si = p.indexOf('sites');
  if (si !== -1) {
    axios.defaults.baseURL = p.slice(0, si + 2).join('/');
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AppRoot />
    </ThemeProvider>
  </StrictMode>,
);
