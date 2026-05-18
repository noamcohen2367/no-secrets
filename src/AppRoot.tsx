// ─── AppRoot ──────────────────────────────────────────────────────────────────
// Reads ThemeContext and supplies the matching Ant Design ConfigProvider.
// Must be a child of ThemeProvider so it can call useTheme().

import React from 'react';
import { ConfigProvider, theme } from 'antd';
import heIL from 'antd/locale/he_IL';
import App from './App';
import QueryProvider from './components/QueryProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationsProvider } from './contexts/NotificationsContext';
import { useTheme } from './contexts/ThemeContext';

// ─── Ant Design theme configs ─────────────────────────────────────────────────

const SHARED_TOKENS = {
  borderRadius: 12,
  fontFamily: "'Rubik', 'Segoe UI', system-ui, sans-serif",
  fontSize: 14,
};

const DARK_ANT_THEME = {
  algorithm: theme.darkAlgorithm,
  token: {
    ...SHARED_TOKENS,
    colorPrimary: '#2C74B3',
    colorLink: '#3d8fc7',
    colorBgBase: '#0A2647',
    colorBgContainer: '#144272',
    colorBgElevated: '#205295',
    colorBorder: 'rgba(44,116,179,0.18)',
    colorBorderSecondary: 'rgba(44,116,179,0.10)',
    colorText: 'rgba(255,255,255,0.92)',
    colorTextSecondary: '#94a3b8',
    colorTextTertiary: '#64748b',
  },
};

const LIGHT_ANT_THEME = {
  algorithm: theme.defaultAlgorithm,
  token: {
    ...SHARED_TOKENS,
    colorPrimary: '#1d4ed8',
    colorLink: '#2563eb',
    colorBgBase: '#ffffff',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#f8fafc',
    colorBorder: 'rgba(15,23,42,0.12)',
    colorBorderSecondary: 'rgba(15,23,42,0.07)',
    colorText: 'rgba(15,23,42,0.88)',
    colorTextSecondary: '#475569',
    colorTextTertiary: '#94a3b8',
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

const AppRoot: React.FC = () => {
  const { isDark } = useTheme();

  return (
    <ConfigProvider
      direction="rtl"
      locale={heIL}
      theme={isDark ? DARK_ANT_THEME : LIGHT_ANT_THEME}
    >
      <QueryProvider>
        <AuthProvider>
          <NotificationsProvider>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </NotificationsProvider>
        </AuthProvider>
      </QueryProvider>
    </ConfigProvider>
  );
};

export default AppRoot;
