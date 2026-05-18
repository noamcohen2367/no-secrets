import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { makeRequest, resetCounter } from './helpers/makeRequest';
import { renderWithProviders, DEFAULT_CLIENT } from './helpers/renderWithProviders';
import RequestsPage from '../pages/RequestsPage';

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

describe('RequestsPage', () => {
  beforeEach(() => {
    resetCounter();
    vi.clearAllMocks();
    b.getAllRequests.mockResolvedValue([]);
  });

  it('מציג spinner בזמן טעינה', () => {
    b.getAllRequests.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<RequestsPage />, { route: '/requests', path: '/requests' });
    expect(document.querySelector('.ant-spin')).toBeInTheDocument();
  });

  it('מציג שורות עם שם החייל', async () => {
    const req = makeRequest({ soldierFullName: 'ישראל ישראלי' });
    b.getAllRequests.mockResolvedValue([req]);
    renderWithProviders(<RequestsPage />, { route: '/requests', path: '/requests' });
    await waitFor(() => {
      expect(screen.getByText('ישראל ישראלי')).toBeInTheDocument();
    });
  });

  it('עמודת פעילות — מציגה פעיל ולא פעיל', async () => {
    const active = makeRequest({ checkStatus: 'טרם תוחקר' });
    const inactive = makeRequest({ checkStatus: 'הכשר סופי' });
    b.getAllRequests.mockResolvedValue([active, inactive]);

    renderWithProviders(<RequestsPage />, { route: '/requests', path: '/requests' });

    await waitFor(() => {
      expect(screen.getByText('פעיל')).toBeInTheDocument();
      expect(screen.getByText('לא פעיל')).toBeInTheDocument();
    });
  });

  it('קב"מ רואה רק בקשות של היחידה שלו', async () => {
    const mine = makeRequest({ soldierFullName: 'שלי', orgGroup: 'יחידה א' });
    const other = makeRequest({ soldierFullName: 'לא שלי', orgGroup: 'יחידה ב' });
    b.getAllRequests.mockResolvedValue([mine, other]);

    renderWithProviders(<RequestsPage />, {
      user: { ...DEFAULT_CLIENT, orgGroups: ['יחידה א'] },
      route: '/requests',
      path: '/requests',
    });

    await waitFor(() => {
      expect(screen.getByText('שלי')).toBeInTheDocument();
    });
    expect(screen.queryByText('לא שלי')).not.toBeInTheDocument();
  });

  it('מציג הודעת שגיאה כש-getAllRequests נכשל', async () => {
    b.getAllRequests.mockRejectedValue(new Error('Network Error'));
    renderWithProviders(<RequestsPage />, { route: '/requests', path: '/requests' });
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('שגיאה בטעינת הבקשות')).toBeInTheDocument();
    });
  });

  it('מנהל רואה את כל הבקשות', async () => {
    const req1 = makeRequest({ soldierFullName: 'חייל 1', orgGroup: 'יחידה א' });
    const req2 = makeRequest({ soldierFullName: 'חייל 2', orgGroup: 'יחידה ב' });
    b.getAllRequests.mockResolvedValue([req1, req2]);

    renderWithProviders(<RequestsPage />, { route: '/requests', path: '/requests' });

    await waitFor(() => {
      expect(screen.getByText('חייל 1')).toBeInTheDocument();
      expect(screen.getByText('חייל 2')).toBeInTheDocument();
    });
  });
});
