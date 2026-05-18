import type { IBackend } from './IBackend';
import { SharePointBackend } from './SharePointBackend';

/** Singleton backend — use this in all hooks and API calls. */
export const backend: IBackend = SharePointBackend;
