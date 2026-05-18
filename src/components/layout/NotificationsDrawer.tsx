import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Drawer, Empty } from 'antd';
import {
  BellOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EditOutlined,
  FileAddOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import cn from 'classnames';
import {
  type NotificationType,
  useNotifications,
} from '../../contexts/NotificationsContext';

// ─── Type icon + color config ─────────────────────────────────────────────────

const TYPE_ICON: Record<NotificationType, React.ReactNode> = {
  new_request:   <FileAddOutlined />,
  status_change: <ClockCircleOutlined />,
  client_edit:   <EditOutlined />,
};

const TYPE_COLOR: Record<NotificationType, string> = {
  new_request:   '#3b82f6',
  status_change: '#10b981',
  client_edit:   '#f59e0b',
};

// ─── Bell trigger button (exported for use in header) ─────────────────────────

interface BellButtonProps {
  onClick: () => void;
}

export const NotificationsBellButton: React.FC<BellButtonProps> = ({ onClick }) => {
  const { unreadCount } = useNotifications();
  return (
    <button
      className="ns-header__notif-btn"
      onClick={onClick}
      aria-label={`התראות${unreadCount ? ` (${unreadCount} חדשות)` : ''}`}
    >
      <Badge count={unreadCount} size="small" offset={[-2, 2]}>
        <BellOutlined />
      </Badge>
    </button>
  );
};

// ─── Drawer ───────────────────────────────────────────────────────────────────

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { notifications, markRead, markAllRead } = useNotifications();

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="notif-drawer__header">
          <span>התראות</span>
          {hasUnread && (
            <Button
              size="small"
              type="text"
              onClick={markAllRead}
              className="notif-drawer__mark-all"
              icon={<CheckCircleOutlined />}
            >
              סמן הכל כנקרא
            </Button>
          )}
        </div>
      }
      width={380}
      placement="right"
      className="notif-drawer"
    >
      {notifications.length === 0 ? (
        <Empty description="אין התראות" className="notif-drawer__empty" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <ul className="notif-drawer__list" role="list">
          {notifications.map((n) => (
            <li
              key={n.id}
              className={cn('notif-item', { 'notif-item--unread': !n.read })}
              onClick={() => {
                markRead(n.id);
                if (n.requestId) {
                  onClose();
                  navigate(`/requests/${n.requestId}`);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  markRead(n.id);
                  if (n.requestId) {
                    onClose();
                    navigate(`/requests/${n.requestId}`);
                  }
                }
              }}
            >
              <div
                className="notif-item__icon"
                style={{ color: TYPE_COLOR[n.type] }}
                aria-hidden="true"
              >
                {TYPE_ICON[n.type]}
              </div>

              <div className="notif-item__content">
                <div className="notif-item__title">{n.title}</div>
                <div className="notif-item__body">{n.body}</div>
                {n.requestNumber && (
                  <div className="notif-item__req-num">{n.requestNumber}</div>
                )}
                <div className="notif-item__time">
                  {dayjs(n.timestamp).format('DD/MM/YYYY HH:mm')}
                </div>
              </div>

              {!n.read && <span className="notif-item__dot" aria-label="לא נקרא" />}
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
};

export default NotificationsDrawer;
