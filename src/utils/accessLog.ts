// ─── Access Log ───────────────────────────────────────────────────────────────
// Records who accessed or mutated which request and when.
// Used by the Audit screen to display the full access trail.

export type AccessAction = 'צפייה בבקשה' | 'יצירת בקשה' | 'עדכון בקשה';

export interface AccessLogEntry {
  id: string;
  userName: string;
  userRole: string;
  action: AccessAction;
  requestNumber: string;
  requestId?: string;
  timestamp: Date;
}

let accessLog: AccessLogEntry[] = [];

export function logAccess(entry: Omit<AccessLogEntry, 'id' | 'timestamp'>): void {
  accessLog = [{ ...entry, id: crypto.randomUUID(), timestamp: new Date() }, ...accessLog];
}

export function getAccessLog(): AccessLogEntry[] {
  return accessLog;
}
