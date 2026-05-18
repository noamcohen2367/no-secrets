import React from 'react';
import { InboxOutlined } from '@ant-design/icons';
import cn from 'classnames';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon = <InboxOutlined />,
  action,
  className,
}) => {
  return (
    <div className={cn('empty-state', className)} role="status" aria-live="polite">
      <div className="empty-state__icon" aria-hidden="true">{icon}</div>
      <p className="empty-state__title">{title}</p>
      {description && (
        <p className="empty-state__description">{description}</p>
      )}
      {action}
    </div>
  );
};

export default EmptyState;
