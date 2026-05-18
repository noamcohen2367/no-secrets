import React from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import type { AuthUser } from '../../contexts/AuthContext';
import { AuthContext } from '../../contexts/AuthContext';
import { NotificationsProvider } from '../../contexts/NotificationsContext';

export const DEFAULT_MANAGER: AuthUser = {
  id: 'mgr-1',
  name: 'רמ"ד בדיקה',
  email: 'mgr@test.il',
  personalNumber: '1234567',
  role: 'manager',
  title: 'רמ"ד',
  orgGroups: [],
};

export const DEFAULT_CLIENT: AuthUser = {
  id: 'cli-1',
  name: 'קב"מ בדיקה',
  email: 'cli@test.il',
  personalNumber: '7654321',
  role: 'client',
  title: 'קב"מ',
  orgGroups: ['יחידה א'],
};

export function makeQC() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export function renderWithProviders(
  ui: React.ReactElement,
  {
    user = DEFAULT_MANAGER as AuthUser | null,
    route = '/',
    path = '/',
    qc = makeQC(),
  }: { user?: AuthUser | null; route?: string; path?: string; qc?: QueryClient } = {},
) {
  const authValue = {
    user,
    spIdentity: null,
    isManager: user?.role === 'manager',
    isClient: user?.role === 'client',
    availableOrgGroups: ['יחידה א', 'יחידה ב'],
    spAuthLoading: false,
  };

  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={authValue}>
        <NotificationsProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={path} element={ui} />
            </Routes>
          </MemoryRouter>
        </NotificationsProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}
