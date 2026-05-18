// ─── IBackend — Backend Adapter Interface ────────────────────────────────────
//
// All data access in No Secrets goes through this interface.
// Implementation: SharePointBackend (SharePoint Lists REST API).

import type { NoSecretsRequest, RequestFile } from '../types/noSecrets';

export interface IBackend {
  /** Fetch all requests the current user is allowed to see. */
  getAllRequests(): Promise<NoSecretsRequest[]>;

  /** Fetch a single request by its internal ID. Returns undefined if not found. */
  getRequestById(id: string): Promise<NoSecretsRequest | undefined>;

  /** Persist a newly created request and return it. */
  addRequest(req: NoSecretsRequest): Promise<NoSecretsRequest>;

  /**
   * Apply a partial update to an existing request.
   * Returns the updated request, or null if the id was not found.
   */
  updateRequest(
    id: string,
    updates: Partial<NoSecretsRequest>,
  ): Promise<NoSecretsRequest | null>;

  /** Upload an info sheet file for a request. Returns the uploaded file record. */
  uploadInfoSheet(requestId: string, file: File): Promise<RequestFile>;

  /** Fetch all files attached to a request. */
  getFilesForRequest(requestId: string): Promise<RequestFile[]>;

  /** Delete a file from the RequestFiles library by its list item ID. */
  deleteFile(fileId: number): Promise<void>;

  /** Soft-delete a status history entry (sets Deleted=true on the SP list item). */
  deleteHistoryEntry(spId: number): Promise<void>;
}
