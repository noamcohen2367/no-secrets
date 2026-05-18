import type { NoSecretsRequest } from '../../types/noSecrets';

let counter = 0;

export function makeRequest(overrides: Partial<NoSecretsRequest> = {}): NoSecretsRequest {
  counter++;
  return {
    id: `req-${counter}`,
    requestNumber: `BQ-2025-00${counter}`,
    openedAt: new Date('2025-01-01'),
    requesterName: 'קב"מ בדיקה',
    soldierFullName: 'חייל בדיקה',
    soldierNationalId: `30000000${counter}`,
    soldierPersonalNumber: `100000${counter}`,
    soldierRank: 'סרן',
    soldierRole: 'קצין',
    soldierAge: 25,
    serviceType: 'קבע',
    postingUnit: 'יחידה א',
    orgGroup: 'יחידה א',
    soldierPhone: '050-0000000',
    commanderName: 'מפקד',
    commanderPhone: '050-1111111',
    requiredClearanceLevel: 3,
    urgency: 'מינוי',
    requestedCheckType: 'תחקיר',
    checkStatus: 'טרם תוחקר',
    statusHistory: [],
    ...overrides,
  };
}

export function resetCounter() {
  counter = 0;
}
