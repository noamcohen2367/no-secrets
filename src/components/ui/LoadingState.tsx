import React from 'react';
import { Spin, Skeleton } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import cn from 'classnames';

interface LoadingStateProps {
  /** 'spinner' = centered spin icon | 'skeleton' = row skeletons */
  variant?: 'spinner' | 'skeleton';
  label?: string;
  /** Number of skeleton rows (only for variant='skeleton') */
  rows?: number;
  className?: string;
}

const LoadingState: React.FC<LoadingStateProps> = ({
  variant = 'spinner',
  label = 'טוען...',
  rows = 5,
  className,
}) => {
  if (variant === 'skeleton') {
    return (
      <div className={cn('loading-state', 'loading-state--skeleton', className)}>
        <Skeleton active paragraph={{ rows }} />
      </div>
    );
  }

  return (
    <div className={cn('loading-state', className)} role="status" aria-label={label}>
      <Spin
        className="loading-state__spinner"
        indicator={<LoadingOutlined style={{ fontSize: 32 }} spin />}
      />
      <span className="loading-state__label">{label}</span>
    </div>
  );
};

export default LoadingState;
