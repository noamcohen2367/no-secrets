// ─── SP Auth ──────────────────────────────────────────────────────────────────
// Detects the current SharePoint user and resolves their role based on group
// membership.
//
// Access is granted if the user belongs to:
//   NoSecrets-Kabam-{Entity}  (prefix) → role: 'client'  (קב"מ יחידתי)
//     e.g. NoSecrets-Kabam-אוגדה 143 → orgGroups includes "אוגדה 143"
//     User may belong to multiple Kabam groups.
//   NoSecrets-Ramad             (exact) → role: 'manager' (רמ"ד התאמה ביטחונית)
//
// If the user is not in any matching group, returns user: null (access denied).

import type { AuthUser } from '../contexts/AuthContext';
import { ROLE_TITLES } from '../contexts/AuthContext';
import httpRequest from '../functions/httpRequest';

const SP_KABAM_PREFIX = 'NoSecrets-Kabam';
const SP_RAMAD_GROUP  = 'NoSecrets-Ramad';

interface SpUser {
  d: { Id: number; Title: string; Email: string; LoginName: string; IsSiteAdmin: boolean };
}

/** Extract personal number from LoginName: "i:0#.f|membership|206118150@idf.il" → "206118150" */
function extractPersonalNumber(loginName: string): string {
  const afterLastPipe = loginName.split('|').pop() ?? '';
  return afterLastPipe.split('@')[0];
}

interface SpGroups {
  d: { results: Array<{ Title: string }> };
}

export interface SpIdentity {
  id: number;
  name: string;
  email: string;
  personalNumber: string;
}

export interface ResolveResult {
  identity: SpIdentity;
  user: AuthUser | null;
  /** All Kabam org group names extracted from site security groups. */
  availableOrgGroups: string[];
}

/**
 * Fetch the current SharePoint user and determine their role from group
 * membership. Always returns the SP identity; user is null if not in a group.
 */
export async function resolveSpUser(): Promise<ResolveResult | null> {
  try {
    const [userJson, groupsJson, allSiteGroups] = await Promise.all([
      httpRequest<SpUser>('/_api/web/currentUser?$select=Id,Title,Email,LoginName,IsSiteAdmin'),
      httpRequest<SpGroups>('/_api/web/currentUser/groups?$select=Title'),
      httpRequest<SpGroups>('/_api/web/sitegroups?$select=Title'),
    ]);

    console.log('[SpAuth] currentUser:', userJson.d);
    console.log('[SpAuth] groups:', groupsJson?.d?.results);

    const identity: SpIdentity = {
      id: userJson.d.Id,
      name: userJson.d.Title,
      email: userJson.d.Email,
      personalNumber: extractPersonalNumber(userJson.d.LoginName),
    };

    const groups = groupsJson?.d?.results?.map((g) => g.Title) ?? [];

    const kabamPrefix = SP_KABAM_PREFIX + '-';

    // All Kabam org groups from the entire site (for dropdowns)
    const availableOrgGroups = (allSiteGroups?.d?.results ?? [])
      .map((g) => g.Title)
      .filter((t) => t.startsWith(kabamPrefix))
      .map((t) => t.slice(kabamPrefix.length));

    const isRamad = groups.includes(SP_RAMAD_GROUP);

    const orgGroups = groups
      .filter((g) => g.startsWith(kabamPrefix))
      .map((g) => g.slice(kabamPrefix.length));
    const isKabam = orgGroups.length > 0;

    if (!isRamad && !isKabam) return { identity, user: null, availableOrgGroups };

    const role = isRamad ? 'manager' : 'client';

    return {
      identity,
      availableOrgGroups,
      user: {
        id: `sp-${userJson.d.Id}`,
        name: userJson.d.Title,
        email: userJson.d.Email,
        personalNumber: identity.personalNumber,
        role,
        title: role === 'manager'
          ? ROLE_TITLES.manager
          : 'קב"מ ' + orgGroups.join(', '),
        orgGroups: role === 'client' ? orgGroups : [],
      },
    };
  } catch {
    return null;
  }
}
