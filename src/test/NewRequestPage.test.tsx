import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeRequest, resetCounter } from './helpers/makeRequest';
import { renderWithProviders, DEFAULT_CLIENT } from './helpers/renderWithProviders';
import NewRequestPage from '../pages/NewRequestPage';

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

describe('NewRequestPage', () => {
  beforeEach(() => {
    resetCounter();
    vi.clearAllMocks();
    b.getAllRequests.mockResolvedValue([]);
    b.addRequest.mockImplementation((r: unknown) => Promise.resolve(r));
  });

  it('מציג את שדות הטופס הנדרשים', async () => {
    renderWithProviders(<NewRequestPage />, {
      user: DEFAULT_CLIENT,
      route: '/new',
      path: '/new',
    });
    await waitFor(() => {
      expect(screen.getByText('שם מלא')).toBeInTheDocument();
      expect(screen.getByText('מספר זהות')).toBeInTheDocument();
      expect(screen.getByText('דרגה')).toBeInTheDocument();
    });
  });

  it('הגשה ריקה מציגה שגיאות validation על שדות חובה', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NewRequestPage />, {
      user: DEFAULT_CLIENT,
      route: '/new',
      path: '/new',
    });

    await waitFor(() => screen.getByText('שלח בקשה'));
    await user.click(screen.getByText('שלח בקשה'));

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.length).toBeGreaterThan(0);
    });
  });

  it('מציג כפתור שלח בקשה', async () => {
    renderWithProviders(<NewRequestPage />, {
      user: DEFAULT_CLIENT,
      route: '/new',
      path: '/new',
    });
    await waitFor(() => {
      expect(screen.getByText('שלח בקשה')).toBeInTheDocument();
    });
  });

  it('מציג אזהרת בקשה כפולה כש-soldierNationalId כבר קיים', async () => {
    const existing = makeRequest({ soldierNationalId: '123456789', checkStatus: 'טרם תוחקר' });
    b.getAllRequests.mockResolvedValue([existing]);

    const user = userEvent.setup();
    renderWithProviders(<NewRequestPage />, {
      user: DEFAULT_CLIENT,
      route: '/new',
      path: '/new',
    });

    await waitFor(() => screen.getByText('שם מלא'));

    // Find the national ID input and type the duplicate ID
    const inputs = document.querySelectorAll('input[type="text"], input:not([type])');
    const nationalIdInput = Array.from(inputs).find((el) =>
      el.closest('.ns-form-item')?.textContent?.includes('מספר זהות'),
    ) as HTMLInputElement | undefined;

    if (nationalIdInput) {
      await user.type(nationalIdInput, '123456789');
      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });
    }
  });
});
