// ─── SharePointBackend ────────────────────────────────────────────────────────
// IBackend implementation using the project's established SP helpers:
//   - httpRequest        → GET calls (via axios)
//   - addItemToList      → POST new items
//   - patchItemInList    → MERGE (partial update)
//
// All URLs are relative (/_api/web/...) — axios baseURL is set in main.tsx
// for production, and the Vite proxy handles it in dev.

import type { IBackend } from './IBackend';
import type {
  CheckStatus,
  HandlerOrg,
  InterviewLocation,
  NoSecretsRequest,
  RequestedCheckType,
  RequestFile,
  ServiceType,
  SoldierRank,
  StatusHistoryEntry,
  Urgency,
} from '../types/noSecrets';
import type { SharepointQueryResultArray } from '../types/spFetchTypes';
import httpRequest from '../functions/httpRequest';
import { addItemToList, patchItemInList, removeItemFromList, uploadFileToLibrary } from '../functions/postToSharepoint';

// ─── Constants ───────────────────────────────────────────────────────────────

const LIST_NAME = 'NoSecretsRequests';
const HISTORY_LIST_NAME = 'NoSecretsStatusHistory';

const REQ_SELECT =
  'Id,Title,RequestId,OpenedAt,RequesterName,SoldierFullName,SoldierNationalId,' +
  'SoldierPersonalNumber,SoldierRank,SoldierRole,SoldierAge,ServiceType,PostingUnit,OrgGroup,SoldierPhone,' +
  'CommanderName,CommanderPhone,RequiredClearanceLevel,Urgency,RequestedCheckType,' +
  'InterviewDate,InterviewLocation,HandlerOrg,NextSteps,NextStepsDate,' +
  'HandlingEndDate,CheckStatus';

const HISTORY_SELECT = 'Id,RequestId,Status,ChangedAt,ChangedBy,Note';

// ─── SP item shapes (raw JSON from REST API) ──────────────────────────────────

interface SpRequestItem {
  Id: number;
  Title: string;
  RequestId: string;
  OpenedAt: string;
  RequesterName: string;
  SoldierFullName: string;
  SoldierNationalId: string;
  SoldierPersonalNumber: string;
  SoldierRank: string;
  SoldierRole: string;
  SoldierAge: number;
  ServiceType: string;
  PostingUnit: string;
  OrgGroup: string;
  SoldierPhone?: string;
  CommanderName: string;
  CommanderPhone?: string;
  RequiredClearanceLevel: number;
  Urgency: string;
  RequestedCheckType: string;
  InterviewDate?: string;
  InterviewLocation?: string;
  HandlerOrg?: string;
  NextSteps?: string;
  NextStepsDate?: string;
  HandlingEndDate?: string;
  CheckStatus: string;
}

interface SpHistoryItem {
  Id: number;
  RequestId: string;
  Status: string;
  ChangedAt: string;
  ChangedBy: string;
  Note?: string;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapSpItemToRequest(
  item: SpRequestItem,
  history: StatusHistoryEntry[],
): NoSecretsRequest {
  return {
    id: item.RequestId,
    requestNumber: item.Title,
    openedAt: new Date(item.OpenedAt),
    requesterName: item.RequesterName,
    soldierFullName: item.SoldierFullName,
    soldierNationalId: item.SoldierNationalId,
    soldierPersonalNumber: item.SoldierPersonalNumber,
    soldierRank: item.SoldierRank as SoldierRank,
    soldierRole: item.SoldierRole,
    soldierAge: item.SoldierAge,
    serviceType: item.ServiceType as ServiceType,
    postingUnit: item.PostingUnit,
    orgGroup: item.OrgGroup,
    soldierPhone: item.SoldierPhone ?? '',
    commanderName: item.CommanderName,
    commanderPhone: item.CommanderPhone ?? '',
    requiredClearanceLevel: item.RequiredClearanceLevel as NoSecretsRequest['requiredClearanceLevel'],
    urgency: item.Urgency as Urgency,
    requestedCheckType: item.RequestedCheckType as RequestedCheckType,
    interviewDate: item.InterviewDate ? new Date(item.InterviewDate) : undefined,
    interviewLocation: item.InterviewLocation as InterviewLocation | undefined,
    handlerOrg: item.HandlerOrg as HandlerOrg | undefined,
    nextSteps: item.NextSteps,
    nextStepsDate: item.NextStepsDate ? new Date(item.NextStepsDate) : undefined,
    handlingEndDate: item.HandlingEndDate ? new Date(item.HandlingEndDate) : undefined,
    checkStatus: item.CheckStatus as CheckStatus,
    statusHistory: history,
  };
}

function mapSpHistoryItem(item: SpHistoryItem): StatusHistoryEntry {
  return {
    spId: item.Id,
    status: item.Status as CheckStatus,
    changedAt: new Date(item.ChangedAt),
    changedBy: item.ChangedBy,
    note: item.Note,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function listUrl(listName: string, extra = ''): string {
  return `/_api/web/lists/getbytitle('${listName}')/items${extra}`;
}

function stripNulls(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
}

// ─── SharePoint Backend ───────────────────────────────────────────────────────

export const SharePointBackend: IBackend = {
  async getAllRequests(): Promise<NoSecretsRequest[]> {
    const [reqData, histData] = await Promise.all([
      httpRequest<SharepointQueryResultArray<SpRequestItem>>(
        `${listUrl(LIST_NAME)}?$select=${REQ_SELECT}&$orderby=OpenedAt desc&$top=4999`,
      ),
      httpRequest<SharepointQueryResultArray<SpHistoryItem>>(
        `${listUrl(HISTORY_LIST_NAME)}?$select=${HISTORY_SELECT}&$orderby=ChangedAt asc&$top=4999`,
      ),
    ]);

    const spItems = reqData.d.results;
    const spHistory = histData.d.results;

    // Group history by request id
    const historyByRequestId = new Map<string, StatusHistoryEntry[]>();
    for (const h of spHistory) {
      const entries = historyByRequestId.get(h.RequestId) ?? [];
      entries.push(mapSpHistoryItem(h));
      historyByRequestId.set(h.RequestId, entries);
    }

    return spItems.map((item) =>
      mapSpItemToRequest(item, historyByRequestId.get(item.RequestId) ?? []),
    );
  },

  async getRequestById(id: string): Promise<NoSecretsRequest | undefined> {
    const safeId = id.replace(/'/g, "''");

    const reqData = await httpRequest<SharepointQueryResultArray<SpRequestItem>>(
      `${listUrl(LIST_NAME)}?$select=${REQ_SELECT}&$filter=RequestId eq '${safeId}'&$top=1`,
    );
    const item = reqData.d.results[0];
    if (!item) return undefined;

    const histData = await httpRequest<SharepointQueryResultArray<SpHistoryItem>>(
      `${listUrl(HISTORY_LIST_NAME)}?$select=${HISTORY_SELECT}&$filter=RequestId eq '${safeId}'&$orderby=ChangedAt asc&$top=4999`,
    );
    return mapSpItemToRequest(item, histData.d.results.map(mapSpHistoryItem));
  },

  async addRequest(req: NoSecretsRequest): Promise<NoSecretsRequest> {
    const body = stripNulls({
      __metadata: { type: 'SP.Data.NoSecretsRequestsListItem' },
      Title: req.requestNumber,
      RequestId: req.id,
      OpenedAt: req.openedAt.toISOString().split('T')[0],
      RequesterName: req.requesterName,
      SoldierFullName: req.soldierFullName,
      SoldierNationalId: req.soldierNationalId,
      SoldierPersonalNumber: req.soldierPersonalNumber,
      SoldierRank: req.soldierRank,
      SoldierRole: req.soldierRole,
      SoldierAge: req.soldierAge,
      ServiceType: req.serviceType,
      PostingUnit: req.postingUnit,
      OrgGroup: req.orgGroup,
      SoldierPhone: req.soldierPhone || undefined,
      CommanderName: req.commanderName,
      CommanderPhone: req.commanderPhone || undefined,
      RequiredClearanceLevel: req.requiredClearanceLevel,
      Urgency: req.urgency,
      RequestedCheckType: req.requestedCheckType,
      InterviewDate: req.interviewDate?.toISOString().split('T')[0],
      InterviewLocation: req.interviewLocation,
      CheckStatus: req.checkStatus,
    });

    await addItemToList(LIST_NAME, body);

    // Write initial status history entry
    if (req.statusHistory.length > 0) {
      await writeHistoryEntry(req.statusHistory[0], req.id);
    }

    return req;
  },

  async updateRequest(
    id: string,
    updates: Partial<NoSecretsRequest>,
  ): Promise<NoSecretsRequest | null> {
    const safeId = id.replace(/'/g, "''");

    // Find the SP list item ID (integer)
    const findData = await httpRequest<SharepointQueryResultArray<{ Id: number }>>(
      `${listUrl(LIST_NAME)}?$select=Id&$filter=RequestId eq '${safeId}'&$top=1`,
    );
    const spId = findData.d.results[0]?.Id;
    if (!spId) return null;

    const patchBody: Record<string, unknown> = {
      __metadata: { type: 'SP.Data.NoSecretsRequestsListItem' },
    };
    // Part A — soldier info
    if (updates.soldierFullName !== undefined) patchBody['SoldierFullName'] = updates.soldierFullName;
    if (updates.soldierNationalId !== undefined) patchBody['SoldierNationalId'] = updates.soldierNationalId;
    if (updates.soldierPersonalNumber !== undefined) patchBody['SoldierPersonalNumber'] = updates.soldierPersonalNumber;
    if (updates.soldierRank !== undefined) patchBody['SoldierRank'] = updates.soldierRank;
    if (updates.soldierRole !== undefined) patchBody['SoldierRole'] = updates.soldierRole;
    if (updates.soldierAge !== undefined) patchBody['SoldierAge'] = updates.soldierAge;
    if (updates.serviceType !== undefined) patchBody['ServiceType'] = updates.serviceType;
    if (updates.postingUnit !== undefined) patchBody['PostingUnit'] = updates.postingUnit;
    if (updates.orgGroup !== undefined) patchBody['OrgGroup'] = updates.orgGroup;
    if (updates.soldierPhone !== undefined) patchBody['SoldierPhone'] = updates.soldierPhone || null;
    if (updates.commanderName !== undefined) patchBody['CommanderName'] = updates.commanderName;
    if (updates.commanderPhone !== undefined) patchBody['CommanderPhone'] = updates.commanderPhone || null;
    if (updates.requiredClearanceLevel !== undefined) patchBody['RequiredClearanceLevel'] = updates.requiredClearanceLevel;
    if (updates.urgency !== undefined) patchBody['Urgency'] = updates.urgency;
    if (updates.requestedCheckType !== undefined) patchBody['RequestedCheckType'] = updates.requestedCheckType;
    if (updates.interviewDate !== undefined)
      patchBody['InterviewDate'] = updates.interviewDate?.toISOString().split('T')[0] ?? null;
    if (updates.interviewLocation !== undefined) patchBody['InterviewLocation'] = updates.interviewLocation || null;
    // Part B — manager fields
    if (updates.checkStatus !== undefined) patchBody['CheckStatus'] = updates.checkStatus;
    if (updates.handlerOrg !== undefined) patchBody['HandlerOrg'] = updates.handlerOrg ?? null;
    if (updates.nextSteps !== undefined) patchBody['NextSteps'] = updates.nextSteps ?? null;
    if (updates.nextStepsDate !== undefined)
      patchBody['NextStepsDate'] = updates.nextStepsDate?.toISOString() ?? null;
    if (updates.handlingEndDate !== undefined)
      patchBody['HandlingEndDate'] = updates.handlingEndDate?.toISOString() ?? null;
    await patchItemInList(LIST_NAME, patchBody, spId, '*');

    // Append new history entry if provided
    const newEntries = updates.statusHistory ?? [];
    const latestEntry = newEntries[newEntries.length - 1];
    if (latestEntry) {
      await writeHistoryEntry(latestEntry, id);
    }

    // Re-fetch and return the updated item
    const updated = await this.getRequestById(id);
    return updated ?? null;
  },

  async uploadInfoSheet(requestId: string, file: File): Promise<RequestFile> {
    // Upload file to RequestFiles library via FormData + axios.
    // Files are named "${requestId}-${originalName}" for easy filtering later.
    const { fileItemId, serverRelativeUrl } = await uploadFileToLibrary('RequestFiles', file, requestId);

    // Build absolute URL
    const spOrigin = import.meta.env.PROD
      ? window.location.origin
      : (() => { try { return new URL(import.meta.env.VITE_SP_SITE_URL as string).origin; } catch { return window.location.origin; } })();

    return { id: fileItemId, fileName: file.name, serverRelativeUrl, absoluteUrl: `${spOrigin}${serverRelativeUrl}` };
  },

  async getFilesForRequest(requestId: string): Promise<RequestFile[]> {
    // Files are named "${requestId}-${originalName}" so we filter by prefix.
    // OData startswith on FileLeafRef lets us find all files for this request
    // without needing a lookup field.
    const safeId = requestId.replace(/'/g, "''");

    const data = await httpRequest<SharepointQueryResultArray<{
      Id: number;
      File: { Name: string; ServerRelativeUrl: string };
    }>>(
      `/_api/web/lists/getbytitle('RequestFiles')/items?$select=Id,File/Name,File/ServerRelativeUrl&$expand=File&$filter=startswith(FileLeafRef,'${safeId}-')&$top=500`,
    );

    const spOrigin = import.meta.env.PROD
      ? window.location.origin
      : (() => { try { return new URL(import.meta.env.VITE_SP_SITE_URL as string).origin; } catch { return window.location.origin; } })();

    return data.d.results.map((item) => ({
      id: item.Id,
      fileName: item.File.Name,
      serverRelativeUrl: item.File.ServerRelativeUrl,
      absoluteUrl: `${spOrigin}${item.File.ServerRelativeUrl}`,
    }));
  },

  async deleteFile(fileId: number): Promise<void> {
    await removeItemFromList('RequestFiles', fileId, '*');
  },

  async deleteHistoryEntry(spId: number): Promise<void> {
    await removeItemFromList(HISTORY_LIST_NAME, spId, '*');
  },
};

// ─── Internal helper ──────────────────────────────────────────────────────────

async function writeHistoryEntry(
  entry: StatusHistoryEntry,
  requestId: string,
): Promise<void> {
  await addItemToList(HISTORY_LIST_NAME, {
    __metadata: { type: 'SP.Data.NoSecretsStatusHistoryListItem' },
    Title: `${requestId}-${entry.changedAt.toISOString()}`,
    RequestId: requestId,
    Status: entry.status,
    ChangedAt: entry.changedAt.toISOString(),
    ChangedBy: entry.changedBy,
    Note: entry.note ?? null,
  });
}
