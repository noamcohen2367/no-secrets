import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Spin, Tooltip } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import NoSecretsSidebar from './NoSecretsSidebar';
import NotificationsDrawer, { NotificationsBellButton } from './NotificationsDrawer';

// ─── Sun / Moon SVG icons (not in @ant-design/icons) ─────────────────────────

const SunIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>
);

const MoonIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

// ─── Layout ───────────────────────────────────────────────────────────────────

const NoSecretsLayout: React.FC = () => {
  const { user, spAuthLoading } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [isThemeAnimating, setIsThemeAnimating] = useState(false);

  const handleThemeToggle = () => {
    setIsThemeAnimating(true);
    toggleTheme();
    setTimeout(() => setIsThemeAnimating(false), 450);
  };

  const IS_SP_MODE = true;

  if (spAuthLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, color: 'var(--ns-text-secondary)' }}>
        <Spin size="large" />
        <span>מזהה משתמש...</span>
      </div>
    );
  }

  if (!user && IS_SP_MODE) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        height: '100vh', gap: 16, padding: 24,
        background: 'var(--ns-bg-app)', color: 'var(--ns-text-secondary)',
      }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
          padding: '48px 40px', borderRadius: 16,
          background: 'var(--ns-bg-deep)',
          border: '1px solid var(--ns-border, rgba(255,255,255,0.08))',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          maxWidth: 480, textAlign: 'center',
        }}>
          <LockOutlined style={{ fontSize: 48, color: 'var(--ns-accent-red, #ef4444)' }} />
          <h2 style={{ margin: 0, color: 'var(--ns-text-primary)', fontSize: 22, fontWeight: 700 }}>
            אין הרשאת גישה
          </h2>
          <p style={{ margin: 0, lineHeight: 1.7, fontSize: 15 }}>
            פנה למנהל המערכת להוספה לקבוצת
            <br />
            <span style={{ fontWeight: 600, color: 'var(--ns-text-primary)' }}>NoSecrets-Kabam</span>
            {' או '}
            <span style={{ fontWeight: 600, color: 'var(--ns-text-primary)' }}>NoSecrets-Ramad</span>
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const avatarLetter = user.name.charAt(0);

  return (
    <div className="ns-layout">
      {/* RTL flex row → sidebar appears on the RIGHT */}
      <NoSecretsSidebar user={user} />

      <div className="ns-layout__body">
        <header className="ns-header">
          <div className="ns-header__inner">
            <div className="ns-header__user">
              {/* Theme toggle */}
              <Tooltip title={isDark ? 'עבור למצב בהיר' : 'עבור למצב חשוך'} placement="bottom">
                <button
                  className={`ns-header__theme-btn${isThemeAnimating ? ' is-toggling' : ''}`}
                  onClick={handleThemeToggle}
                  aria-label={isDark ? 'עבור למצב בהיר' : 'עבור למצב חשוך'}
                >
                  <span className="ns-header__theme-icon">
                    {isDark ? <SunIcon /> : <MoonIcon />}
                  </span>
                </button>
              </Tooltip>

              {/* Notifications bell */}
              <NotificationsBellButton onClick={() => setNotifOpen(true)} />

              {/* User info */}
              <div className="ns-header__user-info">
                <span className="ns-header__user-name">{user.name}</span>
                <span className="ns-header__user-role">{user.title}</span>
              </div>
              <div className="ns-header__avatar" aria-label={`משתמש: ${user.name}`}>
                {avatarLetter}
              </div>
            </div>
          </div>
        </header>

        <main className="ns-layout__content">
          <Outlet />
        </main>
      </div>

      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
};

export default NoSecretsLayout;
