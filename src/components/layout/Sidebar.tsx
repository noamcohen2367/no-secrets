import React from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  UnorderedListOutlined,
  InboxOutlined,
  SettingOutlined,
  HomeOutlined,
} from '@ant-design/icons';
import cn from 'classnames';

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  getPath: (envId: string) => string;
  disabled?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'all',
    label: 'כל ההנחיות',
    icon: <UnorderedListOutlined />,
    getPath: (envId) => `/env/${envId}`,
  },
  {
    key: 'archive',
    label: 'ארכיון',
    icon: <InboxOutlined />,
    getPath: (envId) => `/env/${envId}`,
    disabled: true, // stub — not in MVP
  },
];

const BOTTOM_NAV_ITEMS: NavItem[] = [
  {
    key: 'settings',
    label: 'הגדרות סביבה',
    icon: <SettingOutlined />,
    getPath: (envId) => `/env/${envId}/settings`,
  },
];

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { envId = '1' } = useParams<{ envId: string }>();

  const isActive = (item: NavItem): boolean => {
    const path = item.getPath(envId);
    if (item.key === 'all') {
      // Active for /env/:envId and /env/:envId/i/:instructionId
      return (
        location.pathname === path ||
        location.pathname.startsWith(`/env/${envId}/i/`)
      );
    }
    return location.pathname === path;
  };

  const handleNavClick = (item: NavItem) => {
    if (item.disabled) return;
    navigate(item.getPath(envId));
  };

  return (
    <aside className="sidebar" aria-label="ניווט ראשי">
      {/* Brand */}
      <div
        className="sidebar__brand"
        onClick={() => navigate('/')}
        role="button"
        aria-label="חזרה לדף הבית"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && navigate('/')}
      >
        <div className="sidebar__brand-icon">📋</div>
        <div className="sidebar__brand-text">
          <span className="sidebar__brand-title">מערכת הנחיות</span>
          <span className="sidebar__brand-sub">
            <HomeOutlined style={{ marginLeft: 4 }} />
            דף הבית
          </span>
        </div>
      </div>

      {/* Environment name */}
      <div className="sidebar__env-section">
        <p className="sidebar__env-label">סביבה נוכחית</p>
        {/* Will be replaced with real env name in Step 5 */}
        <p className="sidebar__env-name">סביבה {envId}</p>
      </div>

      {/* Primary nav */}
      <nav className="sidebar__nav" aria-label="ניווט סביבה">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={cn('sidebar__nav-item', {
              'sidebar__nav-item--active': isActive(item),
              'sidebar__nav-item--disabled': item.disabled,
            })}
            onClick={() => handleNavClick(item)}
            aria-current={isActive(item) ? 'page' : undefined}
            disabled={item.disabled}
          >
            <span className="sidebar__nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="sidebar__nav-label">{item.label}</span>
          </button>
        ))}

        <div className="sidebar__divider" role="separator" />

        {BOTTOM_NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={cn('sidebar__nav-item', {
              'sidebar__nav-item--active': isActive(item),
            })}
            onClick={() => handleNavClick(item)}
            aria-current={isActive(item) ? 'page' : undefined}
          >
            <span className="sidebar__nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="sidebar__nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Footer / User placeholder */}
      <div className="sidebar__footer">
        <div className="sidebar__user-row" role="button" tabIndex={0} aria-label="פרופיל משתמש">
          <div className="sidebar__user-avatar" aria-hidden="true">מ</div>
          <span className="sidebar__user-name">משתמש נוכחי</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
