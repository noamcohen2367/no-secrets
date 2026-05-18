import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Input } from 'antd';
import {
  AuditOutlined,
  DashboardOutlined,
  FileTextOutlined,
  PlusCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import cn from 'classnames';
import type { AuthUser } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useRequests } from '../../hooks/useRequests';
import lightLogo from '../../assets/LightmodeLogo.png';
import darkLogo from '../../assets/DarkmodeLogo.png';
import biDataLogo from '../../assets/BIDataLogo.png';

// ─── Types ────────────────────────────────────────────────────────────────────

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path: string;
  disabled?: boolean;
}

interface SidebarProps {
  user: AuthUser;
}

// ─── Nav items ────────────────────────────────────────────────────────────────

const NAV_ITEMS: NavItem[] = [
  {
    key: 'requests',
    label: 'בקשות',
    icon: <FileTextOutlined />,
    path: '/requests',
  },
  {
    key: 'new-request',
    label: 'בקשה חדשה',
    icon: <PlusCircleOutlined />,
    path: '/requests/new',
  },
  {
    key: 'dashboard',
    label: 'לוח מחוונים',
    icon: <DashboardOutlined />,
    path: '/dashboard',
  },
  {
    key: 'audit',
    label: 'יומן ביקורת',
    icon: <AuditOutlined />,
    path: '/audit',
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

const NoSecretsSidebar: React.FC<SidebarProps> = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark } = useTheme();
  const { data: allRequests = [] } = useRequests();
  const [idSearch, setIdSearch] = useState('');

  const isActive = (item: NavItem): boolean => {
    if (item.key === 'requests') {
      return location.pathname === '/requests';
    }
    return location.pathname === item.path;
  };

  return (
    <aside className="ns-sidebar" aria-label="ניווט ראשי">
      {/* Brand */}
      <div className="ns-sidebar__brand">
        <div className="ns-sidebar__brand-icon" aria-hidden="true">
          <img
            src={isDark ? darkLogo : lightLogo}
            alt="לוגו בלי סודות"
            className="ns-sidebar__brand-logo"
          />
        </div>
        <div className="ns-sidebar__brand-text">
          <span className="ns-sidebar__brand-title">בלי סודות</span>
          <span className="ns-sidebar__brand-sub">מערכת סיווג ביטחוני</span>
        </div>
      </div>

      {/* Primary nav */}
      <nav className="ns-sidebar__nav" aria-label="ניווט מערכת">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={cn('ns-sidebar__nav-item', {
              'ns-sidebar__nav-item--active': isActive(item),
              'ns-sidebar__nav-item--disabled': item.disabled,
            })}
            onClick={() => !item.disabled && navigate(item.path)}
            aria-current={isActive(item) ? 'page' : undefined}
            disabled={item.disabled}
          >
            <span className="ns-sidebar__nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="ns-sidebar__nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Quick ID search — pinned right below nav */}
      <div className="ns-sidebar__search">
        <Input
          prefix={<SearchOutlined />}
          placeholder="חיפוש לפי ת״ז"
          value={idSearch}
          onChange={(e) => setIdSearch(e.target.value)}
          onPressEnter={() => {
            const q = idSearch.trim();
            if (!q) return;
            setIdSearch('');
            const matches = allRequests.filter((r) => r.soldierNationalId === q);
            if (matches.length === 1) {
              navigate(`/requests/${matches[0].id}`);
            } else {
              navigate('/requests', { state: { search: q } });
            }
          }}
          allowClear
          size="small"
        />
      </div>

      {/* Spacer pushes footer to bottom */}
      <div className="ns-sidebar__spacer" />

      {/* Footer / user + logout */}
      <div className="ns-sidebar__footer">
        <div className="ns-sidebar__divider" role="separator" />

        {/* <div className="ns-sidebar__user-row" aria-label={`משתמש: ${user.name}`}>
          <div className="ns-sidebar__user-avatar" aria-hidden="true">
            {user.name.charAt(0)}
          </div>
          <div className="ns-sidebar__user-info">
            <span className="ns-sidebar__user-name">{user.name}</span>
            <span className="ns-sidebar__user-role">{user.title}</span>
          </div>
        </div> */}

        <div className="ns-sidebar__bidata-row">
          <span className="ns-sidebar__bidata-text">
            פותח ע״י פלוגת BI DATA, גדוד 373
          </span>
          <img
            src={biDataLogo}
            alt="BI Data Logo"
            className="ns-sidebar__bidata-logo"
          />
        </div>
      </div>
    </aside>
  );
};

export default NoSecretsSidebar;
