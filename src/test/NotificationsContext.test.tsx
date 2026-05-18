import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { makeRequest, resetCounter } from './helpers/makeRequest';
import { AuthContext, type AuthUser } from '../contexts/AuthContext';
import { NotificationsProvider, useNotifications } from '../contexts/NotificationsContext';

vi.mock('../api/backend', () => {
  const mock = {
    getAllRequests:      vi.fn().mockResolvedValue([]),
    getRequestById:     vi.fn().mockResolvedValue(undefined),
    addRequest:         vi.fn().mockImplementation((r: unknown) => Promise.resolve(r)),
    updateRequest:      vi.fn().mockResolvedValue(null),
    uploadInfoSheet:    vi.fn().mockResolvedValue({ id: 1, fileName: 'f.pdf', serverRelativeUrl: '/f.pdf', absoluteUrl: 'http://sp/f.pdf' }),
    getFilesForRequest: vi.fn().mockResolvedValue([]),
    deleteFile:         vi.fn().mockResolvedValue(undefined),
    deleteHistoryEntry: vi.fn().mockResolvedValue(undefined),
  };
  return { backend: mock };
});

import { backend } from '../api/backend';
const b = backend as Record<string, ReturnType<typeof vi.fn>>;

// ── Helper component ──────────────────────────────────────────────────────────

function NotificationsReadout() {
  const { unreadCount, notifications } = useNotifications();
  return (
    <div>
      <span data-testid="unread">{unreadCount}</span>
      <ul>
        {notifications.map((n) => (
          <li key={n.id} data-testid="notification">{n.title}</li>
        ))}
      </ul>
    </div>
  );
}

const MANAGER: AuthUser = {
  id: 'mgr-1', name: 'רמ"ד', email: 'mgr@test.il',
  personalNumber: '1234567', role: 'manager', title: 'רמ"ד', orgGroups: [],
};

function renderNotifications(user: AuthUser = MANAGER) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchInterval: false } } });
  const authValue = {
    user, spIdentity: null,
    isManager: user.role === 'manager', isClient: user.role === 'client',
    availableOrgGroups: [], spAuthLoading: false,
  };
  const result = render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={authValue}>
        <NotificationsProvider>
          <NotificationsReadout />
        </NotificationsProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { ...result, qc };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('NotificationsContext', () => {
  beforeEach(() => {
    localStorage.clear();
    resetCounter();
    vi.clearAllMocks();
    b.getAllRequests.mockResolvedValue([]);
  });

  it('מתחיל ב-0 התראות כשה-localStorage ריק', async () => {
    renderNotifications();
    await waitFor(() => {
      expect(screen.getByTestId('unread').textContent).toBe('0');
    });
  });

  it('טוען התראות שמורות מה-localStorage לפי user.id', async () => {
    const stored = [
      { id: '1', type: 'new_request', title: 'בקשה חדשה', body: 'B',
        timestamp: new Date().toISOString(), read: false },
    ];
    localStorage.setItem('ns-notifications-mgr-1', JSON.stringify(stored));

    renderNotifications();
    await waitFor(() => {
      expect(screen.getByTestId('unread').textContent).toBe('1');
    });
    expect(screen.getByTestId('notification').textContent).toBe('בקשה חדשה');
  });

  it('לא טוען התראות של משתמש אחר', async () => {
    const stored = [
      { id: '2', type: 'new_request', title: 'לא שלי', body: 'B',
        timestamp: new Date().toISOString(), read: false },
    ];
    localStorage.setItem('ns-notifications-other-user', JSON.stringify(stored));

    renderNotifications();
    await waitFor(() => {
      expect(screen.getByTestId('unread')).toBeInTheDocument();
    });
    expect(screen.getByTestId('unread').textContent).toBe('0');
  });

  it('מנהל מקבל התראה על בקשה חדשה שמתגלה בפולינג', async () => {
    const existing = makeRequest();
    const newReq = makeRequest();

    b.getAllRequests.mockResolvedValue([existing]);

    const { qc } = renderNotifications();

    // Wait for initial load — seenIdsRef gets initialised with [existing], no notification yet
    await waitFor(() => expect(b.getAllRequests).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('unread').textContent).toBe('0'));

    // Simulate a poll that discovered a new request by writing directly to the cache
    act(() => {
      qc.setQueryData(['ns-requests'], [existing, newReq]);
    });

    // Effect should detect newReq as new and fire a notification
    await waitFor(() => {
      expect(screen.getByTestId('unread').textContent).toBe('1');
    });
  });
});
