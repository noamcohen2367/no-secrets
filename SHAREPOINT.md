# SharePoint Lists Specification — בלי סודות

This document describes the SharePoint Online lists required to run
the No Secrets system with `VITE_BACKEND_MODE=sharepoint`.

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `VITE_BACKEND_MODE` | `mock` (default) or `sharepoint` | `sharepoint` |
| `VITE_SP_SITE_URL` | Full URL of the SharePoint site collection | `https://contoso.sharepoint.com/sites/NoSecrets` |

Create a `.env.local` file in the project root:
```
VITE_BACKEND_MODE=sharepoint
VITE_SP_SITE_URL=https://contoso.sharepoint.com/sites/NoSecrets
```

---

## List 1 — `NoSecretsRequests`

Stores one item per security clearance request.

| SP Column (Internal Name) | SP Type | Required | Maps To |
|---|---|---|---|
| `Title` | Single line | ✅ | `requestNumber` |
| `RequestId` | Single line | ✅ | `id` (GUID) |
| `OpenedAt` | Date/Time | ✅ | `openedAt` |
| `RequesterName` | Single line | ✅ | `requesterName` |
| `SoldierFullName` | Single line | ✅ | `soldierFullName` |
| `SoldierNationalId` | Single line | ✅ | `soldierNationalId` |
| `SoldierPersonalNumber` | Single line | ✅ | `soldierPersonalNumber` |
| `SoldierRank` | Choice | ✅ | `soldierRank` |
| `SoldierRole` | Single line | ✅ | `soldierRole` |
| `SoldierAge` | Number (16–99) | ✅ | `soldierAge` |
| `ServiceType` | Choice | ✅ | `serviceType` |
| `PostingUnit` | Single line | ✅ | `postingUnit` |
| `OrgGroup` | Choice | ✅ | `orgGroup` |
| `SoldierPhone` | Single line | | `soldierPhone` |
| `CommanderName` | Single line | ✅ | `commanderName` |
| `CommanderPhone` | Single line | | `commanderPhone` |
| `RequiredClearanceLevel` | Number (1–5) | ✅ | `requiredClearanceLevel` |
| `Urgency` | Choice | ✅ | `urgency` |
| `RequestedCheckType` | Choice | ✅ | `requestedCheckType` |
| `InterviewDate` | Date/Time | | `interviewDate` |
| `InterviewLocation` | Choice | | `interviewLocation` |
| `HandlerOrg` | Choice | | `handlerOrg` |
| `InfoSheetFileName` | Single line | | `infoSheetFileName` |
| `InfoSheetUrl` | Single line | | `infoSheetUrl` |
| `NextSteps` | Multi-line plain text | | `nextSteps` |
| `NextStepsDate` | Date/Time | | `nextStepsDate` |
| `HandlingEndDate` | Date/Time | | `handlingEndDate` |
| `CheckStatus` | Choice | ✅ | `checkStatus` |

### OrgGroup choices
`יחידות הפיקוד`, `אוגדה 143`, `אוגדה 80`, `אוגדה 162`, `אוגדה 252`

### Urgency choices
`מינוי`, `כניסה לקורס`, `הרשאות`

### RequestedCheckType choices
`העלאת רמה`, `אימוץ הכשר`, `תחקיר`

### SoldierRank choices
`טוראי`, `רב"ט`, `סמל`, `סמ"ר`, `רס"ל`, `רס"ר`, `רס"ם`, `רס"ב`, `רנ"ג`, `סג"ם`, `סגן`, `סרן`, `רס"ן`, `סא"ל`, `אל"מ`, `תא"ל`, `אלוף`, `רא"ל`, `אזרח עובד צה"ל`

### ServiceType choices
`חובה`, `קבע`, `סדיר`, `מילואים`, `אזרח עובד צהל`, `יועץ`

### InterviewLocation choices
`גדעונים`, `עיר הבהדים`

### HandlerOrg choices
`שב"כ`, `דסק צה"ל`, `פד"ם`, `שלוחת תחקור`, `ברקן`, `פוליגרף`

### CheckStatus choices
`טרם תוחקר`, `תוחקר`, `המלצה להכשר`, `מורחב עד תום בדיקה`, `אישור ראשוני`, `הכשר סופי`

---

## List 2 — `NoSecretsStatusHistory`

Stores one item per status-change event (append-only audit trail).

| SP Column (Internal Name) | SP Type | Required | Maps To |
|---|---|---|---|
| `Title` | Single line | ✅ | Auto-key `{requestId}-{iso-timestamp}` |
| `RequestId` | Single line | ✅ | Foreign key → `NoSecretsRequests.RequestId` |
| `Status` | Choice | ✅ | `StatusHistoryEntry.status` |
| `ChangedAt` | Date/Time | ✅ | `StatusHistoryEntry.changedAt` |
| `ChangedBy` | Single line | ✅ | `StatusHistoryEntry.changedBy` |
| `Note` | Multi-line plain text | | `StatusHistoryEntry.note` |

### Status choices  (same as `CheckStatus` above)

---

## Document Library — `NoSecretsDocuments`

Stores uploaded "מידע עלון לנבדק" files, organized in folders by request ID.

Upload path: `NoSecretsDocuments/{requestId}/{fileName}`

---

## Permissions

| Role | Minimum SP permission |
|---|---|
| Manager (`manager`) | Contribute on both lists |
| Client (`client`) | Contribute on `NoSecretsRequests` (own items); Read on `NoSecretsStatusHistory` |
| Viewer (`viewer`) | Read on both lists |

Use SharePoint item-level permissions on `NoSecretsRequests` if clients must be restricted to their own submissions.

---

## Authentication

### Option A — Running inside SharePoint (SPFx Web Part)
Replace `fetch` calls in `SharePointBackend.ts` with the SPFx `SPHttpClient` from the web part context. The SP session cookie is handled automatically.

### Option B — Standalone app with MSAL
1. Register an Azure AD app with `Sites.ReadWrite.All` (or site-scoped) permission.
2. Configure `@azure/msal-browser` with your tenant/client IDs.
3. Acquire a Bearer token and add it as an `Authorization` header in `spHeaders()`:
   ```ts
   Authorization: `Bearer ${accessToken}`
   ```

---

## Switching Between Backends

```bash
# Development (no server required)
VITE_BACKEND_MODE=mock

# Production
VITE_BACKEND_MODE=sharepoint
VITE_SP_SITE_URL=https://contoso.sharepoint.com/sites/NoSecrets
```

The `backend` singleton in `src/api/backend.ts` is resolved at build time,
so each environment gets a tree-shaken bundle that only includes its adapter.
