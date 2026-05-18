import { vi } from 'vitest';
import type { IBackend } from '../../api/IBackend';

export const mockBackend: IBackend = {
  getAllRequests:      vi.fn().mockResolvedValue([]),
  getRequestById:     vi.fn().mockResolvedValue(undefined),
  addRequest:         vi.fn().mockImplementation((r) => Promise.resolve(r)),
  updateRequest:      vi.fn().mockResolvedValue(null),
  uploadInfoSheet:    vi.fn().mockResolvedValue({ id: 1, fileName: 'f.pdf', serverRelativeUrl: '/f.pdf', absoluteUrl: 'http://sp/f.pdf' }),
  getFilesForRequest: vi.fn().mockResolvedValue([]),
  deleteFile:         vi.fn().mockResolvedValue(undefined),
  deleteHistoryEntry: vi.fn().mockResolvedValue(undefined),
};

vi.mock('../../api/backend', () => ({ backend: mockBackend }));
