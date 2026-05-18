import React from 'react';
import { Tooltip } from 'antd';
import cn from 'classnames';
import type { User } from '../../types';

// Deterministic color from name hash
const AVATAR_COLORS = [
  '#6c5ce7', '#3d4fa1', '#0ea5e9', '#10b981',
  '#f59e0b', '#ef4444', '#8b5cf6', '#1a2341',
];

const getAvatarColor = (name: string): string => {
  let hash = 0;
  for (const ch of name) hash = ((hash * 31) + ch.charCodeAt(0)) & 0xffff;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return parts[0][0] + parts[parts.length - 1][0];
  return name.slice(0, 2);
};

interface AvatarGroupProps {
  users: User[];
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const AvatarGroup: React.FC<AvatarGroupProps> = ({
  users,
  max = 3,
  size = 'md',
  className,
}) => {
  const visible = users.slice(0, max);
  const overflow = users.length - max;

  const allNames = users.map((u) => u.displayName).join(', ');

  return (
    <Tooltip
      title={allNames}
      placement="top"
      arrow={false}
    >
      <div
        className={cn('avatar-group', { [`avatar-group--${size}`]: size !== 'md' }, className)}
        aria-label={`אחראים: ${allNames}`}
        role="group"
      >
        {overflow > 0 && (
          <span className="avatar-group__item avatar-group__item--overflow">
            +{overflow}
          </span>
        )}
        {/* Rendered in reverse so first user appears rightmost in RTL */}
        {[...visible].reverse().map((user) => (
          <span
            key={user.id}
            className="avatar-group__item"
            style={{ background: getAvatarColor(user.displayName) }}
            aria-label={user.displayName}
          >
            {getInitials(user.displayName)}
          </span>
        ))}
      </div>
    </Tooltip>
  );
};

export default AvatarGroup;
