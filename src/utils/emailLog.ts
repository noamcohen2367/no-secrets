// ─── Simulated Email Log ───────────────────────────────────────────────────────
// Stores in-memory email records that would be sent in a real system.
// Used by the Audit screen to display all outgoing notifications.

export interface EmailLogEntry {
  id: string;
  to: string;
  subject: string;
  body: string;
  sentAt: Date;
  requestNumber?: string;
  type: 'new_request' | 'status_change';
}

let emailLog: EmailLogEntry[] = [];

export function logEmail(entry: Omit<EmailLogEntry, 'id' | 'sentAt'>): void {
  emailLog = [{ ...entry, id: crypto.randomUUID(), sentAt: new Date() }, ...emailLog];
}

export function getEmailLog(): EmailLogEntry[] {
  return emailLog;
}

export function clearEmailLog(): void {
  emailLog = [];
}
