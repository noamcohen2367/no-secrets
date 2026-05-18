/**
 * בלי סודות — SharePoint Provisioning Script
 * ─────────────────────────────────────────────
 * הרץ בקונסול הדפדפן כשאתה מחובר לאתר השיירפוינט.
 *
 * שיטה ליצירת שדות עם שם פנימי אנגלי:
 *   1. POST fields עם Title = שם אנגלי → SP יוצר internal name אנגלי
 *   2. MERGE על השדה → מחליף Title לשם תצוגה עברי
 */

const RESET_LISTS = true; // ← שנה ל-false אחרי הרצה ראשונה מוצלחת

(async () => {
  const SITE = (() => {
    const p = window.location.pathname.split('/');
    const si = p.indexOf('sites');
    return si !== -1
      ? `${window.location.origin}${p.slice(0, si + 2).join('/')}`
      : window.location.origin;
  })();

  const log  = (msg) => console.log(`%c[בלי סודות] ${msg}`, 'color:#2C74B3;font-weight:bold');
  const warn = (msg) => console.warn(`[בלי סודות] ⚠ ${msg}`);

  console.log('%c בלי סודות — Provisioning', 'font-size:16px;font-weight:bold;color:#2C74B3');
  log(`Site: ${SITE}`);

  // ── Request Digest ──────────────────────────────────────────────────────────
  log('מקבל Form Digest...');
  const ctxRes = await fetch(`${SITE}/_api/contextinfo`, {
    method: 'POST',
    headers: { Accept: 'application/json;odata=verbose' },
  });
  if (!ctxRes.ok) throw new Error(`contextinfo failed: ${ctxRes.status}`);
  const DIGEST = (await ctxRes.json()).d.GetContextWebInformation.FormDigestValue;

  const H = {
    Accept: 'application/json;odata=verbose',
    'Content-Type': 'application/json;odata=verbose',
    'X-RequestDigest': DIGEST,
  };

  // ── Low-level helpers ───────────────────────────────────────────────────────
  const enc = encodeURIComponent;

  async function spPost(path, body) {
    const res = await fetch(`${SITE}/_api/web/${path}`, {
      method: 'POST', headers: H, body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      const msg = txt.match(/"value"\s*:\s*"([^"]+)"/)?.[1] ?? txt.slice(0, 300);
      throw new Error(msg);
    }
    return res.json();
  }

  async function spMerge(path, body) {
    const res = await fetch(`${SITE}/_api/web/${path}`, {
      method: 'POST',
      headers: { ...H, 'X-HTTP-Method': 'MERGE', 'If-Match': '*' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text();
      warn(`MERGE ${path} — ${txt.slice(0, 120)}`);
    }
  }

  async function spGet(path) {
    const res = await fetch(`${SITE}/_api/web/${path}`, {
      headers: { Accept: 'application/json;odata=verbose' },
    });
    if (!res.ok) return null;
    return res.json();
  }

  const alreadyExists = (e) =>
    /already exist|כבר קיי|duplicate|0x8107|A duplicate field name/i.test(e.message);

  // ── List helpers ────────────────────────────────────────────────────────────

  async function deleteList(title) {
    const res = await fetch(
      `${SITE}/_api/web/lists/getbytitle('${enc(title)}')`,
      { method: 'POST', headers: { ...H, 'X-HTTP-Method': 'DELETE', 'If-Match': '*' } },
    );
    if (res.ok || res.status === 404) log(`🗑 ${title} — נמחקה`);
    else warn(`מחיקת ${title} נכשלה: ${res.status}`);
  }

  async function createList(title, baseTemplate = 100) {
    log(`יוצר רשימה: ${title}`);
    try {
      await spPost('lists', {
        __metadata: { type: 'SP.List' },
        Title: title, BaseTemplate: baseTemplate,
        Description: 'בלי סודות — נוצר אוטומטית',
      });
      log(`✓ ${title}`);
    } catch (e) {
      if (alreadyExists(e)) warn(`${title} — כבר קיימת, ממשיך`);
      else throw e;
    }
  }

  async function createListAndGetGuid(title, baseTemplate = 100) {
    log(`יוצר רשימה: ${title}`);
    try {
      const res = await spPost('lists', {
        __metadata: { type: 'SP.List' },
        Title: title, BaseTemplate: baseTemplate,
        Description: 'בלי סודות — נוצר אוטומטית',
      });
      log(`✓ ${title} (GUID=${res.d.Id})`);
      return res.d.Id;
    } catch (e) {
      if (alreadyExists(e)) {
        warn(`${title} — כבר קיימת, מושך GUID...`);
        const existing = await spGet(`lists/getbytitle('${enc(title)}')`);
        return existing?.d?.Id ?? null;
      }
      throw e;
    }
  }

  // ── Field creation (two-step: create with English Title → rename to Hebrew) ─

  async function addField(listTitle, internalName, displayName, fieldProps) {
    const listPath = `lists/getbytitle('${enc(listTitle)}')`;
    try {
      // Step 1: Create field with English name as Title → SP uses it as internal name
      await spPost(`${listPath}/fields`, { ...fieldProps, Title: internalName });

      // Step 2: Rename display name to Hebrew
      if (displayName !== internalName) {
        await spMerge(
          `${listPath}/fields/getbytitle('${enc(internalName)}')`,
          { __metadata: { type: fieldProps.__metadata.type }, Title: displayName },
        );
      }
      log(`  + ${internalName} → "${displayName}"`);
    } catch (e) {
      if (alreadyExists(e)) {
        log(`  ≈ ${internalName} (כבר קיים)`);
      } else {
        warn(`שדה ${internalName} — ${e.message.slice(0, 120)}`);
      }
    }
  }

  // ── Field type helpers ──────────────────────────────────────────────────────

  const fText = (required = false) => ({
    __metadata: { type: 'SP.Field' },
    FieldTypeKind: 2, Required: required,
  });

  const fNote = () => ({
    __metadata: { type: 'SP.FieldMultiLineText' },
    FieldTypeKind: 3, Required: false, NumberOfLines: 6, RichText: false,
  });

  const fDate = (required = false) => ({
    __metadata: { type: 'SP.FieldDateTime' },
    FieldTypeKind: 4, Required: required, DisplayFormat: 0,
  });

  const fNumber = (min, max, required = false) => ({
    __metadata: { type: 'SP.FieldNumber' },
    FieldTypeKind: 9, Required: required, MinimumValue: min, MaximumValue: max,
  });

  const fChoice = (choices, required = false) => ({
    __metadata: { type: 'SP.FieldChoice' },
    FieldTypeKind: 6, Required: required, EditFormat: 0,
    Choices: { results: choices },
  });

  const fLookup = (lookupListId, lookupFieldName = 'Id', required = false) => ({
    __metadata: { type: 'SP.FieldLookup' },
    FieldTypeKind: 7, Required: required,
    LookupListId: lookupListId,
    LookupFieldName: lookupFieldName,
  });

  // ── Item creation ───────────────────────────────────────────────────────────

  async function addItem(listTitle, fields) {
    const clean = Object.fromEntries(
      Object.entries(fields).filter(([, v]) => v != null),
    );
    return spPost(`lists/getbytitle('${enc(listTitle)}')/items`, {
      __metadata: { type: `SP.Data.${listTitle.replace(/\s+/g, '')}ListItem` },
      ...clean,
    });
  }

  // ── Group creation ──────────────────────────────────────────────────────────

  async function createGroup(title, description) {
    try {
      const res = await spPost('sitegroups', {
        __metadata: { type: 'SP.Group' },
        Title: title, Description: description,
        OnlyAllowMembersViewMembership: false,
      });
      log(`✓ קבוצה: ${title} (ID=${res.d.Id})`);
      return res.d.Id;
    } catch (e) {
      if (alreadyExists(e) || /already/i.test(e.message)) {
        warn(`${title} — כבר קיימת`);
        const existing = await spGet(`sitegroups/getbyname('${enc(title)}')`);
        return existing?.d?.Id ?? null;
      }
      warn(`קבוצה ${title} נכשלה: ${e.message.slice(0, 120)}`);
      return null;
    }
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 0 — Permission groups
  // ══════════════════════════════════════════════════════════════════════════════

  log('יוצר קבוצות הרשאה...');
  const ORG_GROUPS = ['יחידות הפיקוד', 'אוגדה 143', 'אוגדה 80', 'אוגדה 162', 'אוגדה 252'];
  const kabamGroupIds = [];
  for (const org of ORG_GROUPS) {
    const gid = await createGroup(`NoSecrets-Kabam-${org}`, `קב"מ יחידתי — ${org}`);
    kabamGroupIds.push({ org, id: gid });
  }
  const ramadGroupId = await createGroup('NoSecrets-Ramad', 'רמ"ד התאמה ביטחונית — טיפול בבקשות ועדכון סטטוסים');
  log(`✓ קבוצות: ${kabamGroupIds.length} קבוצות קב"מ, Ramad=${ramadGroupId}`);

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 1 — NoSecretsRequests
  // ══════════════════════════════════════════════════════════════════════════════

  if (RESET_LISTS) {
    log('מוחק רשימות קיימות (RESET_LISTS=true)...');
    await deleteList('RequestFiles');
    await deleteList('NoSecretsRequests');
    await deleteList('NoSecretsStatusHistory');
  }

  const requestsListGuid = await createListAndGetGuid('NoSecretsRequests');
  const RL = 'NoSecretsRequests';
  log('מוסיף עמודות ל-NoSecretsRequests...');

  //                  list  internalName              displayName          fieldType
  await addField(RL, 'RequestId',             'מזהה בקשה',           fText(true));
  await addField(RL, 'OpenedAt',              'תאריך פתיחה',         fDate(true));
  await addField(RL, 'RequesterName',         'מגיש הבקשה',          fText(true));
  await addField(RL, 'SoldierFullName',       'שם החייל',            fText(true));
  await addField(RL, 'SoldierNationalId',     'תעודת זהות חייל',     fText(true));
  await addField(RL, 'SoldierPersonalNumber', 'מספר אישי',           fText(true));
  await addField(RL, 'SoldierRank',           'דרגת החייל',          fChoice(['טוראי','רב"ט','סמל','סמ"ר','רס"ל','רס"ר','רס"ם','רס"ב','רנ"ג','סג"ם','סגן','סרן','רס"ן','סא"ל','אל"מ','תא"ל','אלוף','רא"ל','אזרח עובד צה"ל'], true));
  await addField(RL, 'SoldierRole',           'תפקיד',               fText(true));
  await addField(RL, 'PostingUnit',           'יחידת שיבוץ',         fText(true));
  await addField(RL, 'OrgGroup',              'יחידה / גיס',         fText(true));
  await addField(RL, 'SoldierAge',            'גיל החייל',           fNumber(16, 99, true));
  await addField(RL, 'ServiceType',           'סוג שירות',           fChoice(['חובה','קבע','סדיר','מילואים','אזרח עובד צהל','יועץ'], true));
  await addField(RL, 'SoldierPhone',          'טלפון חייל',          fText());
  await addField(RL, 'CommanderName',         'שם המפקד',            fText(true));
  await addField(RL, 'CommanderPhone',        'טלפון מפקד',          fText());
  await addField(RL, 'RequiredClearanceLevel','רמת סיווג',            fNumber(1, 5, true));
  await addField(RL, 'Urgency',               'דחיפות',              fChoice(['מינוי','כניסה לקורס','הרשאות'], true));
  await addField(RL, 'RequestedCheckType',    'סוג בדיקה',           fChoice(['העלאת רמה','אימוץ הכשר','תחקיר'], true));
  await addField(RL, 'InterviewDate',         'תאריך גמר ביצוע (תג"ב)', fDate());
  await addField(RL, 'InterviewLocation',     'העדפה מקום ראיון',    fChoice(['גדעונים','עיר הבהדים']));
  await addField(RL, 'HandlerOrg',            'גוף מטפל',            fChoice(['שב"כ','דסק צה"ל','פד"ם','שלוחת תחקור','ברקן','פוליגרף']));
  await addField(RL, 'NextSteps',             'צעדים הבאים',         fNote());
  await addField(RL, 'NextStepsDate',         'תאריך עדכון',         fDate());
  await addField(RL, 'HandlingEndDate',       'תאריך סיום טיפול',    fDate());
  await addField(RL, 'CheckStatus',           'סטטוס בדיקה',        fChoice(['טרם תוחקר','תוחקר','המלצה להכשר','מורחב עד תום בדיקה','אישור ראשוני','הכשר סופי'], true));

  log('✓ עמודות NoSecretsRequests');

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 2 — NoSecretsStatusHistory
  // ══════════════════════════════════════════════════════════════════════════════

  await createList('NoSecretsStatusHistory');
  const HL = 'NoSecretsStatusHistory';
  log('מוסיף עמודות ל-NoSecretsStatusHistory...');

  await addField(HL, 'RequestId', 'מזהה בקשה',  fText(true));
  await addField(HL, 'Status',    'סטטוס',       fChoice(['טרם תוחקר','תוחקר','המלצה להכשר','מורחב עד תום בדיקה','אישור ראשוני','הכשר סופי'], true));
  await addField(HL, 'ChangedAt', 'תאריך שינוי', fDate(true));
  await addField(HL, 'ChangedBy', 'שונה ע"י',    fText(true));
  await addField(HL, 'Note',      'הערה',        fNote());

  log('✓ עמודות NoSecretsStatusHistory');

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 2.5 — RequestFiles (document library with lookup to NoSecretsRequests)
  // ══════════════════════════════════════════════════════════════════════════════

  log('יוצר ספריית מסמכים: RequestFiles');
  await createList('RequestFiles', 101);
  if (requestsListGuid) {
    await addField('RequestFiles', 'requestId', 'בקשה מקושרת', fLookup(requestsListGuid, 'Id'));
  } else {
    warn('לא נמצא GUID לרשימת NoSecretsRequests — שדה הלוקאפ לא נוצר');
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 3 — Seed: 18 requests
  // ══════════════════════════════════════════════════════════════════════════════

  const REQUESTS = [
    { id:'req-001', num:'BQ-2024-001', opened:'2024-10-05', requester:'סגן דוד כהן',   soldier:'יוסי לוי',      nid:'123456789', pnum:'7654321',  rank:'סמל',              role:'מ"כ',              age:21, svcType:'חובה',            unit:'גדוד 13',   org:'אוגדה 143',      phone:'050-1234567', cmd:'סא"ל אבי שפירא',  cmdPhone:'050-9876543', level:3, urgency:'מינוי',       checkType:'העלאת רמה',  ivDate:'2024-10-20', ivLoc:'גדעונים',     handler:'שב"כ',         nextSteps:'מתן מענה לשאלות פתוחות',           endDate:null,         status:'תוחקר' },
    { id:'req-002', num:'BQ-2024-002', opened:'2024-10-07', requester:'סגן דוד כהן',   soldier:'מיכל אברהם',    nid:'234567890', pnum:'8765432',  rank:'סגן',              role:'קצינת קשר',        age:24, svcType:'קבע',             unit:'גדוד 51',   org:'אוגדה 80',       phone:'050-2345678', cmd:'רס"ן נועם לוי',   cmdPhone:'050-8765432', level:2, urgency:'כניסה לקורס', checkType:'אימוץ הכשר', ivDate:'2024-10-18', ivLoc:'עיר הבהדים',  handler:'דסק צה"ל',     nextSteps:'הכשר מאומץ, בדיקות השלמה',        endDate:'2024-11-10', status:'הכשר סופי' },
    { id:'req-003', num:'BQ-2024-003', opened:'2024-10-09', requester:'סגן רוני שרון', soldier:'אסף גולן',       nid:'345678901', pnum:'9876543',  rank:'סרן',              role:'מ"פ',              age:28, svcType:'קבע',             unit:'מטה פיקוד', org:'יחידות הפיקוד', phone:'050-3456789', cmd:'אל"מ דינה מור',   cmdPhone:'050-7654321', level:4, urgency:'הרשאות',      checkType:'תחקיר',       ivDate:null,         ivLoc:'גדעונים',     handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-004', num:'BQ-2024-004', opened:'2024-10-11', requester:'סגן דוד כהן',   soldier:'רוני שרון',      nid:'456789012', pnum:'1098765',  rank:'רס"ן',             role:'ק"פ לוגיסטיקה',   age:32, svcType:'קבע',             unit:'גדוד 7',    org:'אוגדה 162',      phone:'050-4567890', cmd:'סא"ל גיל אמיר',   cmdPhone:'050-6543210', level:3, urgency:'מינוי',       checkType:'העלאת רמה',  ivDate:'2024-10-25', ivLoc:'גדעונים',     handler:'פד"ם',         nextSteps:'ממתין לחוות דעת',                  endDate:null,         status:'אישור ראשוני' },
    { id:'req-005', num:'BQ-2024-005', opened:'2024-10-12', requester:'סגן רוני שרון', soldier:'תמר בן-דוד',     nid:'567890123', pnum:'2109876',  rank:'סגן',              role:'קצינת מודיעין',    age:25, svcType:'קבע',             unit:'גדוד 890',  org:'אוגדה 252',      phone:'050-5678901', cmd:'רס"ן יוני כץ',    cmdPhone:'050-5432109', level:5, urgency:'כניסה לקורס', checkType:'תחקיר',       ivDate:'2024-10-22', ivLoc:'עיר הבהדים',  handler:'שלוחת תחקור',  nextSteps:'בדיקה מורחבת בשל ממצאים ראשוניים', endDate:null,         status:'מורחב עד תום בדיקה' },
    { id:'req-006', num:'BQ-2024-006', opened:'2024-10-14', requester:'סגן דוד כהן',   soldier:'עמי ישראל',      nid:'678901234', pnum:'3210987',  rank:'טוראי',            role:'טכנאי מחשבים',    age:19, svcType:'חובה',            unit:'גדוד 13',   org:'אוגדה 143',      phone:'050-6789012', cmd:'סא"ל אבי שפירא',  cmdPhone:'050-9876543', level:2, urgency:'הרשאות',      checkType:'אימוץ הכשר', ivDate:null,         ivLoc:null,          handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-007', num:'BQ-2024-007', opened:'2024-10-15', requester:'סגן רוני שרון', soldier:'דנה פרץ',        nid:'789012345', pnum:'4321098',  rank:'סרן',              role:'קצינת רפואה',     age:29, svcType:'קבע',             unit:'גדוד 51',   org:'אוגדה 80',       phone:'050-7890123', cmd:'רס"ן נועם לוי',   cmdPhone:'050-8765432', level:3, urgency:'מינוי',       checkType:'העלאת רמה',  ivDate:'2024-10-28', ivLoc:'גדעונים',     handler:'ברקן',         nextSteps:null,                                endDate:'2024-11-20', status:'הכשר סופי' },
    { id:'req-008', num:'BQ-2024-008', opened:'2024-10-17', requester:'סגן דוד כהן',   soldier:'אורי זיו',       nid:'890123456', pnum:'5432109',  rank:'סא"ל',             role:'ק"פ תפקידים',     age:38, svcType:'קבע',             unit:'מטה פיקוד', org:'יחידות הפיקוד', phone:'050-8901234', cmd:'אל"מ דינה מור',   cmdPhone:'050-7654321', level:4, urgency:'כניסה לקורס', checkType:'תחקיר',       ivDate:null,         ivLoc:'עיר הבהדים',  handler:null,           nextSteps:null,                                endDate:null,         status:'תוחקר' },
    { id:'req-009', num:'BQ-2024-009', opened:'2024-10-19', requester:'סגן רוני שרון', soldier:'שירה מזרחי',     nid:'901234567', pnum:'6543210',  rank:'סגן',              role:'קצינת מב"ת',      age:26, svcType:'סדיר',            unit:'גדוד 7',    org:'אוגדה 162',      phone:'050-9012345', cmd:'סא"ל גיל אמיר',   cmdPhone:'050-6543210', level:3, urgency:'הרשאות',      checkType:'העלאת רמה',  ivDate:'2024-11-02', ivLoc:'גדעונים',     handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-010', num:'BQ-2024-010', opened:'2024-10-21', requester:'סגן דוד כהן',   soldier:'נדב כץ',         nid:'012345678', pnum:'7654320',  rank:'רב"ט',             role:'מ"מ',              age:20, svcType:'חובה',            unit:'גדוד 890',  org:'אוגדה 252',      phone:'050-0123456', cmd:'רס"ן יוני כץ',    cmdPhone:'050-5432109', level:2, urgency:'מינוי',       checkType:'אימוץ הכשר', ivDate:'2024-11-05', ivLoc:'עיר הבהדים',  handler:'דסק צה"ל',     nextSteps:null,                                endDate:'2024-11-25', status:'הכשר סופי' },
    { id:'req-011', num:'BQ-2024-011', opened:'2024-10-23', requester:'סגן רוני שרון', soldier:'ליאת רוזן',      nid:'112345678', pnum:'8765431',  rank:'סרן',              role:'קצינת תשתיות',    age:30, svcType:'קבע',             unit:'גדוד 13',   org:'אוגדה 143',      phone:'050-1123456', cmd:'סא"ל אבי שפירא',  cmdPhone:'050-9876543', level:4, urgency:'כניסה לקורס', checkType:'תחקיר',       ivDate:null,         ivLoc:null,          handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-012', num:'BQ-2024-012', opened:'2024-10-25', requester:'סגן דוד כהן',   soldier:'גיל אדרי',       nid:'223456789', pnum:'9876542',  rank:'סמל',              role:'מ"כ מחלקה',       age:21, svcType:'חובה',            unit:'גדוד 51',   org:'אוגדה 80',       phone:'050-2234567', cmd:'רס"ן נועם לוי',   cmdPhone:'050-8765432', level:3, urgency:'הרשאות',      checkType:'העלאת רמה',  ivDate:'2024-11-08', ivLoc:'עיר הבהדים',  handler:'פוליגרף',      nextSteps:'ממתין לאישור סופי',                endDate:null,         status:'המלצה להכשר' },
    { id:'req-013', num:'BQ-2024-013', opened:'2024-10-27', requester:'סגן רוני שרון', soldier:'כרמית בר',       nid:'334567890', pnum:'1098764',  rank:'רס"ן',             role:'קצינת ס"ג',       age:33, svcType:'קבע',             unit:'מטה פיקוד', org:'יחידות הפיקוד', phone:'050-3345678', cmd:'אל"מ דינה מור',   cmdPhone:'050-7654321', level:5, urgency:'מינוי',       checkType:'אימוץ הכשר', ivDate:'2024-11-10', ivLoc:'גדעונים',     handler:'שב"כ',         nextSteps:'ממצאים נוספים לבירור',             endDate:null,         status:'מורחב עד תום בדיקה' },
    { id:'req-014', num:'BQ-2024-014', opened:'2024-10-29', requester:'סגן דוד כהן',   soldier:'ניר אלון',       nid:'445678901', pnum:'2109875',  rank:'רב"ט',             role:'מ"מ כלים',         age:20, svcType:'חובה',            unit:'גדוד 7',    org:'אוגדה 162',      phone:'050-4456789', cmd:'סא"ל גיל אמיר',   cmdPhone:'050-6543210', level:2, urgency:'כניסה לקורס', checkType:'העלאת רמה',  ivDate:null,         ivLoc:null,          handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-015', num:'BQ-2024-015', opened:'2024-11-01', requester:'סגן רוני שרון', soldier:'הדר נחום',       nid:'556789012', pnum:'3210986',  rank:'סגן',              role:'קצינת תקשוב',     age:27, svcType:'סדיר',            unit:'גדוד 890',  org:'אוגדה 252',      phone:'050-5567890', cmd:'רס"ן יוני כץ',    cmdPhone:'050-5432109', level:3, urgency:'הרשאות',      checkType:'תחקיר',       ivDate:'2024-11-18', ivLoc:'עיר הבהדים',  handler:'שלוחת תחקור',  nextSteps:null,                                endDate:'2024-12-05', status:'הכשר סופי' },
    { id:'req-016', num:'BQ-2024-016', opened:'2024-11-03', requester:'סגן דוד כהן',   soldier:'אמיר שלום',      nid:'667890123', pnum:'4321097',  rank:'סרן',              role:'מ"פ קרבי',         age:29, svcType:'קבע',             unit:'גדוד 13',   org:'אוגדה 143',      phone:'050-6678901', cmd:'סא"ל אבי שפירא',  cmdPhone:'050-9876543', level:4, urgency:'מינוי',       checkType:'אימוץ הכשר', ivDate:null,         ivLoc:'גדעונים',     handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-017', num:'BQ-2024-017', opened:'2024-11-05', requester:'סגן רוני שרון', soldier:'יעל פלד',        nid:'778901234', pnum:'5432108',  rank:'רס"ם',             role:'מ"כ לוגיסטיקה',   age:35, svcType:'מילואים',         unit:'גדוד 51',   org:'אוגדה 80',       phone:'050-7789012', cmd:'רס"ן נועם לוי',   cmdPhone:'050-8765432', level:3, urgency:'כניסה לקורס', checkType:'העלאת רמה',  ivDate:null,         ivLoc:null,          handler:null,           nextSteps:null,                                endDate:null,         status:'טרם תוחקר' },
    { id:'req-018', num:'BQ-2024-018', opened:'2024-11-07', requester:'סגן דוד כהן',   soldier:'ברק חן',         nid:'889012345', pnum:'6543209',  rank:'אזרח עובד צה"ל',  role:'ק"פ בריאות',      age:42, svcType:'אזרח עובד צהל',   unit:'מטה פיקוד', org:'יחידות הפיקוד', phone:'050-8890123', cmd:'אל"מ דינה מור',   cmdPhone:'050-7654321', level:2, urgency:'הרשאות',      checkType:'תחקיר',       ivDate:'2024-11-20', ivLoc:'עיר הבהדים',  handler:'פד"ם',         nextSteps:'בחינת מסמכים נוספים',              endDate:null,         status:'המלצה להכשר' },
  ];

  log('מוסיף 18 בקשות...');
  for (const r of REQUESTS) {
    await addItem(RL, {
      Title:                  r.num,
      RequestId:              r.id,
      OpenedAt:               r.opened,
      RequesterName:          r.requester,
      SoldierFullName:        r.soldier,
      SoldierNationalId:      r.nid,
      SoldierPersonalNumber:  r.pnum,
      SoldierRank:            r.rank,
      SoldierRole:            r.role,
      SoldierAge:             r.age,
      ServiceType:            r.svcType,
      PostingUnit:            r.unit,
      OrgGroup:               r.org,
      SoldierPhone:           r.phone,
      CommanderName:          r.cmd,
      CommanderPhone:         r.cmdPhone,
      RequiredClearanceLevel: r.level,
      Urgency:                r.urgency,
      RequestedCheckType:     r.checkType,
      InterviewDate:          r.ivDate,
      InterviewLocation:      r.ivLoc,
      HandlerOrg:             r.handler,
      NextSteps:              r.nextSteps,
      HandlingEndDate:        r.endDate,
      CheckStatus:            r.status,
    });
    log(`  ✓ ${r.num} — ${r.soldier}`);
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // STEP 4 — Seed: status history
  // ══════════════════════════════════════════════════════════════════════════════

  const HISTORY = [
    { reqId:'req-001', status:'טרם תוחקר',              changedAt:'2024-10-05', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-002', status:'טרם תוחקר',              changedAt:'2024-10-07', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-002', status:'הכשר סופי',                changedAt:'2024-10-30', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-003', status:'טרם תוחקר',              changedAt:'2024-10-09', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-004', status:'טרם תוחקר',              changedAt:'2024-10-11', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-004', status:'אישור ראשוני',         changedAt:'2024-10-28', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-005', status:'טרם תוחקר',              changedAt:'2024-10-12', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-005', status:'מורחב עד תום בדיקה',  changedAt:'2024-11-01', by:'אל"מ שרה לוי', note:'נמצאו ממצאים הדורשים בירור נוסף' },
    { reqId:'req-006', status:'טרם תוחקר',              changedAt:'2024-10-14', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-007', status:'טרם תוחקר',              changedAt:'2024-10-15', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-007', status:'הכשר סופי',                changedAt:'2024-11-05', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-008', status:'טרם תוחקר',              changedAt:'2024-10-17', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-009', status:'טרם תוחקר',              changedAt:'2024-10-19', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-010', status:'טרם תוחקר',              changedAt:'2024-10-21', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-010', status:'הכשר סופי',                changedAt:'2024-11-12', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-011', status:'טרם תוחקר',              changedAt:'2024-10-23', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-012', status:'טרם תוחקר',              changedAt:'2024-10-25', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-012', status:'המלצה להכשר',         changedAt:'2024-11-10', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-013', status:'טרם תוחקר',              changedAt:'2024-10-27', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-013', status:'מורחב עד תום בדיקה',  changedAt:'2024-11-15', by:'אל"מ שרה לוי', note:'בירור נוסף נדרש' },
    { reqId:'req-014', status:'טרם תוחקר',              changedAt:'2024-10-29', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-015', status:'טרם תוחקר',              changedAt:'2024-11-01', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-015', status:'הכשר סופי',                changedAt:'2024-11-22', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-016', status:'טרם תוחקר',              changedAt:'2024-11-03', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-017', status:'טרם תוחקר',              changedAt:'2024-11-05', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-018', status:'טרם תוחקר',              changedAt:'2024-11-07', by:'אל"מ שרה לוי', note:null },
    { reqId:'req-018', status:'המלצה להכשר',         changedAt:'2024-11-18', by:'אל"מ שרה לוי', note:null },
  ];

  log(`מוסיף ${HISTORY.length} רשומות היסטוריה...`);
  for (const h of HISTORY) {
    await addItem(HL, {
      Title:     `${h.reqId}-${h.changedAt}`,
      RequestId: h.reqId,
      Status:    h.status,
      ChangedAt: h.changedAt,
      ChangedBy: h.by,
      Note:      h.note,
    });
  }

  console.log(
    '%c ✅ הכל הסתיים בהצלחה! ',
    'font-size:18px;font-weight:bold;color:#10b981;background:#052e16;padding:4px 12px;border-radius:6px',
  );
  log(`NoSecretsRequests — 18 בקשות`);
  log(`NoSecretsStatusHistory — ${HISTORY.length} רשומות`);
  log(`קבוצות: ${kabamGroupIds.map(g => `NoSecrets-Kabam-${g.org} (${g.id})`).join(', ')}, Ramad (${ramadGroupId})`);
  log('── הוסף משתמשים לקבוצות: הגדרות האתר → אנשים וקבוצות ──');
})();
