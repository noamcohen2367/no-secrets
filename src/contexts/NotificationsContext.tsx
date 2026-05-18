import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useRequests } from '../hooks/useRequests';

export type NotificationType = 'new_request' | 'status_change' | 'client_edit';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  requestId?: string;
  requestNumber?: string;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

const MAX_STORED = 100;

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const { isManager, user } = useAuth();
  const userKey = user?.id ? `ns-notifications-${user.id}` : null;

  // Load this user's notifications once their identity is known
  useEffect(() => {
    if (!userKey) return;
    try {
      const raw = localStorage.getItem(userKey);
      setNotifications(raw ? JSON.parse(raw) : []);
    } catch {
      setNotifications([]);
    }
  }, [userKey]);

  // Persist whenever notifications change (user-scoped key)
  useEffect(() => {
    if (!userKey) return;
    try {
      localStorage.setItem(userKey, JSON.stringify(notifications.slice(0, MAX_STORED)));
    } catch { /* quota exceeded — silently skip */ }
  }, [notifications, userKey]);
  const { data: allRequests = [] } = useRequests();
  const seenIdsRef = useRef<Set<string> | null>(null);

  const addNotification = useCallback(
    (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => {
      const entry: AppNotification = {
        ...n,
        id: crypto.randomUUID(),
        read: false,
        timestamp: new Date().toISOString(),
      };
      setNotifications((prev) => [entry, ...prev]);
    },
    [],
  );

  // Global detection of new requests for manager
  useEffect(() => {
    if (!isManager || allRequests.length === 0) return;
    const currentIds = new Set(allRequests.map((r) => r.id));
    if (seenIdsRef.current === null) {
      seenIdsRef.current = currentIds;
      return;
    }
    for (const req of allRequests) {
      if (!seenIdsRef.current.has(req.id)) {
        addNotification({
          type: 'new_request',
          title: 'בקשה חדשה התקבלה',
          body: `בקשה עבור ${req.soldierFullName} (${req.orgGroup}) הוגשה ומחכה לטיפול`,
          requestId: req.id,
          requestNumber: req.requestNumber,
        });
      }
    }
    seenIdsRef.current = currentIds;
  }, [allRequests, isManager, addNotification]);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationsContext.Provider value={{ notifications, unreadCount, addNotification, markRead, markAllRead }}>
      {children}
    </NotificationsContext.Provider>
  );
};

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
}
