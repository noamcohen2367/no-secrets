import React from 'react';
import { useNavigate } from 'react-router-dom';
import { RightOutlined } from '@ant-design/icons';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Route to navigate back to */
  backTo?: string;
  backLabel?: string;
  /** CTA buttons or other actions rendered on the left (end in RTL) */
  action?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  backTo,
  backLabel = 'חזרה',
  action,
}) => {
  const navigate = useNavigate();

  return (
    <header className="page-header">
      <div className="page-header__start">
        {backTo && (
          <button
            className="page-header__back"
            onClick={() => navigate(backTo)}
            aria-label={backLabel}
          >
            {/* RightOutlined = "rightward" = back direction in RTL */}
            <span className="page-header__back-icon" aria-hidden="true">
              <RightOutlined />
            </span>
            {backLabel}
          </button>
        )}
        <div className="page-header__title-row">
          {icon && <div className="page-header__icon" aria-hidden="true">{icon}</div>}
          <div>
            <h1 className="page-header__title">{title}</h1>
            {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
          </div>
        </div>
      </div>

      {action && <div className="page-header__end">{action}</div>}
    </header>
  );
};

export default PageHeader;
