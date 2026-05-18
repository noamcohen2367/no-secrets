/**
 * בלי סודות — יצירת קבוצות אבטחה ב-SharePoint
 * ───────────────────────────────────────────────
 * הרץ בקונסול הדפדפן כשאתה מחובר לאתר השיירפוינט.
 *
 * קבוצות שנוצרות:
 *   NoSecrets-Ramad           → רמ"ד התאמה ביטחונית (רואה הכל)
 *   NoSecrets-Kabam-אוגדה 143 → קב"מ יחידתי — אוגדה 143
 *   NoSecrets-Kabam-אוגדה 80  → קב"מ יחידתי — אוגדה 80
 *   NoSecrets-Kabam-אוגדה 162 → קב"מ יחידתי — אוגדה 162
 *   NoSecrets-Kabam-אוגדה 252 → קב"מ יחידתי — אוגדה 252
 *   NoSecrets-Kabam-יחידות הפיקוד → קב"מ יחידתי — יחידות הפיקוד
 */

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

  console.log('%c בלי סודות — יצירת קבוצות אבטחה', 'font-size:16px;font-weight:bold;color:#2C74B3');
  log(`Site: ${SITE}`);

  // ── Request Digest ──────────────────────────────────────────────────────────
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

  async function spGet(path) {
    const res = await fetch(`${SITE}/_api/web/${path}`, {
      headers: { Accept: 'application/json;odata=verbose' },
    });
    if (!res.ok) return null;
    return res.json();
  }

  // ── Create group ──────────────────────────────────────────────────────────
  async function createGroup(title, description) {
    try {
      const res = await spPost('sitegroups', {
        __metadata: { type: 'SP.Group' },
        Title: title, Description: description,
        OnlyAllowMembersViewMembership: false,
      });
      log(`✓ נוצרה: ${title} (ID=${res.d.Id})`);
      return res.d.Id;
    } catch (e) {
      if (/already exist|כבר קיי|duplicate/i.test(e.message)) {
        const existing = await spGet(`sitegroups/getbyname('${enc(title)}')`);
        log(`≈ כבר קיימת: ${title} (ID=${existing?.d?.Id})`);
        return existing?.d?.Id ?? null;
      }
      warn(`${title} — נכשלה: ${e.message.slice(0, 120)}`);
      return null;
    }
  }

  // ── Run ───────────────────────────────────────────────────────────────────
  const ORG_GROUPS = ['יחידות הפיקוד', 'אוגדה 143', 'אוגדה 80', 'אוגדה 162', 'אוגדה 252'];

  log('יוצר קבוצת רמ"ד...');
  const ramadId = await createGroup('NoSecrets-Ramad', 'רמ"ד התאמה ביטחונית — רואה את כל הבקשות ויכול לעדכן סטטוסים');

  log('יוצר קבוצות קב"מ לכל יחידה...');
  const kabamGroups = [];
  for (const org of ORG_GROUPS) {
    const id = await createGroup(`NoSecrets-Kabam-${org}`, `קב"מ יחידתי — ${org} — רואה רק בקשות של היחידה`);
    kabamGroups.push({ org, id });
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n%c ✅ קבוצות אבטחה נוצרו בהצלחה! ', 'background: #10b981; color: white; font-size: 16px; padding: 8px; border-radius: 4px;');
  console.log('\nקבוצות שנוצרו:');
  console.table([
    { קבוצה: 'NoSecrets-Ramad', תפקיד: 'רמ"ד התאמה ביטחונית', ID: ramadId },
    ...kabamGroups.map(g => ({ קבוצה: `NoSecrets-Kabam-${g.org}`, תפקיד: `קב"מ — ${g.org}`, ID: g.id })),
  ]);
  console.log('\n📌 שלב הבא: הוסף משתמשים לקבוצות');
  console.log('   הגדרות האתר → אנשים וקבוצות → בחר קבוצה → חדש → הוסף משתמשים');
})();
