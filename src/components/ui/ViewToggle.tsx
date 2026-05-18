import React from 'react';
import { TableOutlined, AppstoreOutlined } from '@ant-design/icons';
import cn from 'classnames';
import type { ViewMode } from '../../types';

interface ViewToggleProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  className?: string;
}

const MODES: { key: ViewMode; label: string; icon: React.ReactNode }[] = [
  { key: 'table',     label: 'טבלה',     icon: <TableOutlined /> },
  { key: 'dashboard', label: 'דשבורד',   icon: <AppstoreOutlined /> },
];

const ViewToggle: React.FC<ViewToggleProps> = ({ value, onChange, className }) => {
  return (
    <div className={cn('view-toggle', className)} role="group" aria-label="מצב תצוגה">
      {MODES.map((mode) => (
        <button
          key={mode.key}
          className={cn('view-toggle__btn', {
            'view-toggle__btn--active': value === mode.key,
          })}
          onClick={() => onChange(mode.key)}
          aria-pressed={value === mode.key}
          aria-label={mode.label}
        >
          <span className="view-toggle__btn-icon" aria-hidden="true">
            {mode.icon}
          </span>
          {mode.label}
        </button>
      ))}
    </div>
  );
};

export default ViewToggle;
