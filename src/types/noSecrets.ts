// ─── No Secrets — Domain Types ────────────────────────────────────────────────
// Separate from the existing domain.ts to avoid polluting the instructions system.

export type CheckStatus =
  | 'טרם תוחקר'
  | 'תוחקר'
  | 'המלצה להכשר'
  | 'מורחב עד תום בדיקה'
  | 'אישור ראשוני'
  | 'הכשר סופי'
  | 'הסרת מועמדות'
  | 'פתיחה שגויה';

export type Urgency = 'מינוי' | 'כניסה לקורס' | 'הרשאות';

export type RequestedCheckType = 'העלאת רמה' | 'אימוץ הכשר' | 'תחקיר';

export type OrgGroup = string;

export type HandlerOrg =
  | 'שב"כ'
  | 'דסק צה"ל'
  | 'פד"ם'
  | 'שלוחת תחקור'
  | 'ברקן'
  | 'פוליגרף';

export type InterviewLocation = 'גדעונים' | 'עיר הבהדים';

export type SoldierRank =
  | 'טוראי'
  | 'רב"ט'
  | 'סמל'
  | 'סמ"ר'
  | 'רס"ל'
  | 'רס"ר'
  | 'רס"ם'
  | 'רס"ב'
  | 'רנ"ג'
  | 'סג"ם'
  | 'סגן'
  | 'סרן'
  | 'רס"ן'
  | 'סא"ל'
  | 'אל"מ'
  | 'תא"ל'
  | 'אלוף'
  | 'רא"ל'
  | 'אזרח עובד צה"ל';

export type ServiceType = 'חובה' | 'קבע' | 'סדיר' | 'מילואים' | 'אזרח עובד צהל' | 'יועץ';

export type ClearanceLevel = 1 | 2 | 3 | 4 | 5;

// ── Constants for dropdowns ────────────────────────────────────────────────────

export const CHECK_STATUSES: CheckStatus[] = [
  'טרם תוחקר',
  'תוחקר',
  'המלצה להכשר',
  'מורחב עד תום בדיקה',
  'אישור ראשוני',
  'הכשר סופי',
  'הסרת מועמדות',
  'פתיחה שגויה',
];

export const TERMINAL_STATUSES: CheckStatus[] = ['הכשר סופי', 'הסרת מועמדות', 'פתיחה שגויה'];

export const URGENCIES: Urgency[] = ['מינוי', 'כניסה לקורס', 'הרשאות'];

export const REQUESTED_CHECK_TYPES: RequestedCheckType[] = [
  'העלאת רמה',
  'אימוץ הכשר',
  'תחקיר',
];


export const HANDLER_ORGS: HandlerOrg[] = [
  'שב"כ',
  'דסק צה"ל',
  'פד"ם',
  'שלוחת תחקור',
  'ברקן',
  'פוליגרף',
];

export const INTERVIEW_LOCATIONS: InterviewLocation[] = ['גדעונים', 'עיר הבהדים'];

export const SOLDIER_RANKS: SoldierRank[] = [
  'טוראי', 'רב"ט', 'סמל', 'סמ"ר', 'רס"ל', 'רס"ר', 'רס"ם', 'רס"ב', 'רנ"ג',
  'סג"ם', 'סגן', 'סרן', 'רס"ן', 'סא"ל', 'אל"מ', 'תא"ל', 'אלוף', 'רא"ל',
  'אזרח עובד צה"ל',
];

export const SERVICE_TYPES: ServiceType[] = ['חובה', 'קבע', 'סדיר', 'מילואים', 'אזרח עובד צהל', 'יועץ'];

export const CLEARANCE_LEVELS: ClearanceLevel[] = [1, 2, 3, 4, 5];

// ── Entities ──────────────────────────────────────────────────────────────────

export interface RequestFile {
  id: number;
  fileName: string;
  serverRelativeUrl: string;
  absoluteUrl: string;
}

export interface StatusHistoryEntry {
  spId?: number;       // SharePoint list item ID — used for deletion
  status: CheckStatus;
  changedAt: Date;
  changedBy: string;
  note?: string;
}

export interface NoSecretsRequest {
  id: string;
  requestNumber: string;       // auto-generated, e.g. "BQ-2024-001"
  openedAt: Date;
  requesterName: string;       // from current user at creation time

  // Soldier info
  soldierFullName: string;
  soldierNationalId: string;
  soldierPersonalNumber: string;
  soldierRank: SoldierRank;
  soldierRole: string;
  soldierAge: number;
  serviceType: ServiceType;
  postingUnit: string;
  orgGroup: OrgGroup;
  soldierPhone: string;

  // Commander info
  commanderName: string;
  commanderPhone: string;

  // Request details
  requiredClearanceLevel: ClearanceLevel;
  urgency: Urgency;
  requestedCheckType: RequestedCheckType;
  interviewDate?: Date;
  interviewLocation?: InterviewLocation;

  // Manager section (filled after manager responds)
  handlerOrg?: HandlerOrg;
  nextSteps?: string;
  nextStepsDate?: Date;
  handlingEndDate?: Date;

  // Status
  checkStatus: CheckStatus;
  statusHistory: StatusHistoryEntry[];
}
