import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { makeRequest, resetCounter } from './helpers/makeRequest';
import { renderWithProviders, DEFAULT_CLIENT } from './helpers/renderWithProviders';
import RequestDetailPage from '../pages/RequestDetailPage';

// Must be in the test file so Vitest can hoist it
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

// eslint-disable-next-line import/first
import { backend } from '../api/backend';
const b = backend as ReturnType<typeof vi.fn> & typeof backend & Record<string, ReturnType<typeof vi.fn>>;

const REQUEST_PATH = '/requests/:id';

describe('RequestDetailPage', () => {
  beforeEach(() => {
    resetCounter();
    vi.clearAllMocks();
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (b.getFilesForRequest as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  });

  it('מציג מסך not-found כשה-ID לא קיים', async () => {
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([]);

    renderWithProviders(<RequestDetailPage />, {
      route: '/requests/does-not-exist',
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(document.querySelector('.request-detail-page--not-found')).toBeInTheDocument();
    });
  });

  it('מציג פרטי הבקשה — שם חייל ומספר בקשה', async () => {
    const req = makeRequest({ soldierFullName: 'דני לוי', requestNumber: 'BQ-2025-099' });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);

    renderWithProviders(<RequestDetailPage />, {
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(screen.getByText('דני לוי')).toBeInTheDocument();
    });
    expect(screen.getByText('BQ-2025-099')).toBeInTheDocument();
  });

  it('בקשה לא פעילה — מציגה banner סגירה ואין כפתורי עריכה', async () => {
    const req = makeRequest({ checkStatus: 'הכשר סופי' });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);

    renderWithProviders(<RequestDetailPage />, {
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument();
    });
    expect(screen.getByText(/הבקשה סגורה/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /עריכה/ })).not.toBeInTheDocument();
  });

  it('בקשה פעילה עם מנהל — מציגה כפתור עריכה לחלק א׳', async () => {
    const req = makeRequest({ checkStatus: 'טרם תוחקר' });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);

    renderWithProviders(<RequestDetailPage />, {
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(screen.getByText('חייל בדיקה')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /עריכה/ })).toBeInTheDocument();
  });

  it('בקשה פעילה עם קב"מ — אין כפתור עריכה לחלק א׳', async () => {
    const req = makeRequest({ checkStatus: 'טרם תוחקר' });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);

    renderWithProviders(<RequestDetailPage />, {
      user: DEFAULT_CLIENT,
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(screen.getByText('חייל בדיקה')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /עריכה/ })).not.toBeInTheDocument();
  });

  it('קב"מ לא רואה כפתורי מחיקה בהיסטוריית סטטוס', async () => {
    const req = makeRequest({
      checkStatus: 'תוחקר',
      statusHistory: [
        { spId: 10, status: 'טרם תוחקר', changedAt: new Date('2025-01-01'), changedBy: 'מנהל' },
        { spId: 11, status: 'תוחקר', changedAt: new Date('2025-01-02'), changedBy: 'מנהל' },
      ],
    });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);

    renderWithProviders(<RequestDetailPage />, {
      user: DEFAULT_CLIENT,
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });

    await waitFor(() => {
      expect(screen.getByText('חייל בדיקה')).toBeInTheDocument();
    });
    // Client sees no delete buttons on history entries
    expect(screen.queryByTitle(/מחק/)).not.toBeInTheDocument();
  });

  it('מציג הודעת שגיאה כש-getAllRequests נכשל', async () => {
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('SP Error'));
    renderWithProviders(<RequestDetailPage />, {
      route: '/requests/any-id',
      path: REQUEST_PATH,
    });
    await waitFor(() => {
      expect(screen.getByText('שגיאה בטעינת הבקשה. אנא רענן ונסה שוב.')).toBeInTheDocument();
    });
  });

  it('לא קורסת כש-user.orgGroups הוא undefined', async () => {
    const req = makeRequest({ orgGroup: 'יחידה א' });
    (b.getAllRequests as ReturnType<typeof vi.fn>).mockResolvedValue([req]);
    renderWithProviders(<RequestDetailPage />, {
      user: { ...DEFAULT_CLIENT, orgGroups: undefined as unknown as string[] },
      route: `/requests/${req.id}`,
      path: REQUEST_PATH,
    });
    await waitFor(() => {
      // Should show "no permission" or the request, but never crash
      expect(document.querySelector('.request-detail-page')).toBeInTheDocument();
    });
  });
});
