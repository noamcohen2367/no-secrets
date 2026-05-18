import React, { createContext, useContext, useEffect, useState } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export type UserRole = 'manager' | 'client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  personalNumber: string;
  role: UserRole;
  title: string;
  /** קב"מ's units — used to filter visible requests. Empty for managers. */
  orgGroups: string[];
}

export interface SpIdentity {
  id: number;
  name: string;
  email: string;
  personalNumber: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** SP identity — available even before role is determined. */
  spIdentity: SpIdentity | null;
  isManager: boolean;
  isClient: boolean;
  /** All Kabam org group names from site security groups (for dropdowns). */
  availableOrgGroups: string[];
  /** True while the SP auto-login check is in progress. */
  spAuthLoading: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

export const ROLE_TITLES: Record<UserRole, string> = {
  manager: 'רמ"ד התאמה ביטחונית',
  client:  'קב"מ יחידתי',
};

const IS_SP_MODE = true;

// ─── Context ──────────────────────────────────────────────────────────────────

export const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [spIdentity, setSpIdentity] = useState<SpIdentity | null>(null);
  const [availableOrgGroups, setAvailableOrgGroups] = useState<string[]>([]);
  const [spAuthLoading, setSpAuthLoading] = useState(IS_SP_MODE);

  // In SharePoint mode, always resolve the current user from SP groups.
  // Authorization is validated against SharePoint on every load — never from local storage.
  useEffect(() => {
    if (!IS_SP_MODE) return;

    import('../api/SpAuth').then(({ resolveSpUser }) =>
      resolveSpUser().then((result) => {
        if (result) {
          setSpIdentity(result.identity);
          setUser(result.user);
          setAvailableOrgGroups(result.availableOrgGroups);
        }
        setSpAuthLoading(false);
      }),
    );
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        spIdentity,
        isManager: user?.role === 'manager',
        isClient:  user?.role === 'client',
        availableOrgGroups,
        spAuthLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
