import React from 'react';
import cn from 'classnames';
import type { InstructionStatus } from '../../types';

interface StatusConfig {
  label: string;
  modifierClass: string;
}

const STATUS_CONFIG: Record<InstructionStatus, StatusConfig> = {
  open:       { label: 'פתוח',            modifierClass: 'status-chip--open' },
  inProgress: { label: 'בטיפול',          modifierClass: 'status-chip--in-progress' },
  done:       { label: 'הושלם',           modifierClass: 'status-chip--done' },
  todo:       { label: 'לביצוע',          modifierClass: 'status-chip--todo' },
  urgent:     { label: 'דחוף',            modifierClass: 'status-chip--urgent' },
  overdue:    { label: 'חריגה מתג״ב',    modifierClass: 'status-chip--overdue' },
};

interface StatusChipProps {
  status: InstructionStatus;
  size?: 'sm' | 'md';
  showDot?: boolean;
  className?: string;
}

const StatusChip: React.FC<StatusChipProps> = ({
  status,
  size = 'md',
  showDot = true,
  className,
}) => {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        'status-chip',
        config.modifierClass,
        { 'status-chip--sm': size === 'sm' },
        className,
      )}
      aria-label={`סטטוס: ${config.label}`}
    >
      {showDot && <span className="status-chip__dot" aria-hidden="true" />}
      {config.label}
    </span>
  );
};

export default StatusChip;
