// ─── SP CRUD Test Script ─────────────────────────────────────────────────────
// Paste this into the browser console while on the SharePoint site.
// It tests: create request → read → update status → add history → verify.
//
// Usage:  Open https://tikshuv.sharepoint.com/sites/MarpeArava_NP
//         Open DevTools → Console → Paste this entire script → Enter

(async () => {
  // ── Resolve site URL from current page ─────────────────────────────────
  const SITE = (() => {
    const p = window.location.pathname.split('/');
    const si = p.indexOf('sites');
    return si !== -1
      ? `${window.location.origin}${p.slice(0, si + 2).join('/')}`
      : window.location.origin;
  })();

  const LIST = 'NoSecretsRequests';
  const HISTORY_LIST = 'NoSecretsStatusHistory';
  const log = (icon, msg) => console.log(`${icon}  ${msg}`);
  const err = (msg, e) => console.error(`❌  ${msg}`, e?.message || e);

  console.log(`🌐 Site: ${SITE}`);

  // ── Helper: get digest ───────────────────────────────────────────────────
  async function getDigest() {
    const res = await fetch(`${SITE}/_api/contextInfo`, {
      method: 'POST',
      headers: { Accept: 'application/json;odata=verbose' },
    });
    const json = await res.json();
    return json.d.GetContextWebInformation.FormDigestValue;
  }

  // ── Helper: GET ──────────────────────────────────────────────────────────
  async function spGet(url) {
    const res = await fetch(`${SITE}${url}`, {
      headers: { Accept: 'application/json;odata=verbose' },
    });
    if (!res.ok) throw new Error(`GET ${res.status} — ${await res.text()}`);
    return res.json();
  }

  // ── Helper: POST ─────────────────────────────────────────────────────────
  async function spPost(url, body, digest, method) {
    const headers = {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose',
      'X-RequestDigest': digest,
    };
    if (method) {
      headers['X-HTTP-Method'] = method;
      headers['IF-MATCH'] = '*';
    }
    const res = await fetch(`${SITE}${url}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`POST ${res.status} — ${await res.text()}`);
    if (method === 'MERGE' || method === 'DELETE') return null;
    return res.json();
  }

  // ── Run tests ────────────────────────────────────────────────────────────
  try {
    log('🔑', 'Getting request digest...');
    const digest = await getDigest();
    log('✅', 'Digest OK');

    // 1. Create a test request
    const testId = `test-${Date.now()}`;
    const reqBody = {
      __metadata: { type: 'SP.Data.NoSecretsRequestsListItem' },
      Title: 'BQ-TEST-001',
      RequestId: testId,
      OpenedAt: new Date().toISOString().split('T')[0],
      RequesterName: 'Test User',
      SoldierFullName: 'Test Soldier',
      SoldierNationalId: '123456789',
      SoldierPersonalNumber: '9999999',
      SoldierRank: 'סמל',
      SoldierRole: 'Test Role',
      SoldierAge: 22,
      ServiceType: 'חובה',
      PostingUnit: 'Test Unit',
      OrgGroup: 'אוגדה 143',
      CommanderName: 'Test Commander',
      RequiredClearanceLevel: 3,
      Urgency: 'מינוי',
      RequestedCheckType: 'העלאת רמה',
      CheckStatus: 'טרם תוחקר',
    };

    log('📝', `Creating test request (${testId})...`);
    const listPath = `/_api/web/lists/getbytitle('${LIST}')/items`;
    const created = await spPost(listPath, reqBody, digest);
    const spItemId = created.d.Id;
    log('✅', `Request created — SP ID: ${spItemId}`);

    // 2. Read it back
    log('📖', 'Reading request back...');
    const readData = await spGet(
      `${listPath}?$select=Id,Title,RequestId,SoldierFullName,CheckStatus&$filter=RequestId eq '${testId}'&$top=1`
    );
    const item = readData.d.results[0];
    if (!item) throw new Error('Request not found after create!');
    log('✅', `Read OK — Title: ${item.Title}, Soldier: ${item.SoldierFullName}, Status: ${item.CheckStatus}`);

    // 3. Add history entry
    log('📝', 'Adding status history entry...');
    const histPath = `/_api/web/lists/getbytitle('${HISTORY_LIST}')/items`;
    const histBody = {
      __metadata: { type: 'SP.Data.NoSecretsStatusHistoryListItem' },
      Title: `${testId}-initial`,
      RequestId: testId,
      Status: 'טרם תוחקר',
      ChangedAt: new Date().toISOString(),
      ChangedBy: 'Test User',
      Note: 'Initial status',
    };
    await spPost(histPath, histBody, digest);
    log('✅', 'History entry created');

    // 4. Update status
    log('📝', 'Updating status to הכשר...');
    await spPost(
      `${listPath}(${spItemId})`,
      { __metadata: { type: 'SP.Data.NoSecretsRequestsListItem' }, CheckStatus: 'הכשר סופי' },
      digest,
      'MERGE'
    );
    log('✅', 'Status updated');

    // 5. Add second history entry
    log('📝', 'Adding second history entry...');
    const hist2Body = {
      __metadata: { type: 'SP.Data.NoSecretsStatusHistoryListItem' },
      Title: `${testId}-update`,
      RequestId: testId,
      Status: 'הכשר סופי',
      ChangedAt: new Date().toISOString(),
      ChangedBy: 'Test Manager',
      Note: 'Status changed to הכשר',
    };
    await spPost(histPath, hist2Body, digest);
    log('✅', 'Second history entry created');

    // 6. Verify final state
    log('📖', 'Verifying final state...');
    const verifyData = await spGet(
      `${listPath}?$select=Id,RequestId,CheckStatus&$filter=RequestId eq '${testId}'&$top=1`
    );
    const final = verifyData.d.results[0];
    if (final.CheckStatus !== 'הכשר סופי') throw new Error(`Expected הכשר, got ${final.CheckStatus}`);

    const histData = await spGet(
      `${histPath}?$select=Id,RequestId,Status,ChangedBy&$filter=RequestId eq '${testId}'&$orderby=ChangedAt asc`
    );
    const histEntries = histData.d.results;
    log('✅', `History has ${histEntries.length} entries`);

    // 7. Cleanup — delete test data
    log('🧹', 'Cleaning up test data...');
    await spPost(`${listPath}(${spItemId})`, null, digest, 'DELETE');
    for (const h of histEntries) {
      await spPost(`${histPath}(${h.Id})`, null, digest, 'DELETE');
    }
    log('✅', 'Test data cleaned up');

    console.log('\n%c ✅ All SP CRUD tests passed! ', 'background: #10b981; color: white; font-size: 16px; padding: 8px; border-radius: 4px;');
    console.log('The SharePoint backend is ready. Deploy the app and set VITE_BACKEND_MODE=sharepoint.');

  } catch (e) {
    err('Test failed', e);
    console.log('\n%c ❌ Fix the error above before deploying ', 'background: #ef4444; color: white; font-size: 14px; padding: 6px; border-radius: 4px;');
  }
})();
