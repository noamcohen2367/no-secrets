import axios from 'axios';
import { SharepointQueryResult } from '../types/spFetchTypes';

type GetContextWebInformation = {
  __metadata: {
    type: 'SP.ContextWebInformation';
  };
  FormDigestTimeoutSeconds: number;
  FormDigestValue: string;
  LibraryVersion: string;
  SiteFullUrl: string;
  SupportedSchemaVersions: {
    __metadata: {
      type: 'Collection(Edm.String)';
    };
    results: string[];
  };
  WebFullUrl: string;
};

type FormDigest = {
  sitePrefix: string;
  value: string;
  expiresIn: Date;
};

let requestDigest: FormDigest | null = null;

export const postToSharepoint = async <T = unknown>(path: string, body: unknown, method?: string, etag?: string) => {
  const apiSitePrefix: string = /^(\/sites\/[^/]+)\/_api/g.exec(path)?.[1] || '';
  // if the digest was never initialized, the prefix is not the same, or there is 5 minutes or less to the digest to expire, create a new one
  if (
    !requestDigest ||
    apiSitePrefix !== requestDigest.sitePrefix ||
    requestDigest.expiresIn <= new Date(Date.now() + 5 * 60 * 1000)
  ) {
    await getRequestDigest(apiSitePrefix);
  }

  const response = axios.post<T>(path, body, {
    headers: {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose',
      'X-RequestDigest': requestDigest!.value,
      'X-HTTP-Method': method || 'POST',
      'IF-MATCH': etag || '',
    },
  });
  return response;
};

export const addItemToList = async <T = unknown>(listTitle: string, body: object) => {
  const listPath = `/_api/web/lists/getbytitle('${listTitle}')`;

  return postToSharepoint<T>(`${listPath}/items`, body);
};

export const removeItemFromList = async <T = unknown>(listTitle: string, id: number, etag: string) => {
  const listPath = `/_api/web/lists/getbytitle('${listTitle}')`;

  return postToSharepoint<T>(`${listPath}/items(${id})`, null, 'DELETE', etag);
};

export const patchItemInList = async <T = unknown>(listTitle: string, body: object, id: number, etag: string) => {
  const listPath = `/_api/web/lists/getbytitle('${listTitle}')`;

  return postToSharepoint<T>(`${listPath}/items(${id})`, body, 'MERGE', etag);
};

/**
 * Upload a file to a SharePoint document library using FormData + axios.
 * Returns the SP integer item ID and server-relative URL of the uploaded file.
 *
 * Uses FormData so sp-rest-proxy forwards the body correctly — raw binary
 * POST bodies are corrupted by Express body-parser middleware in the proxy.
 */
export const uploadFileToLibrary = async (
  libraryTitle: string,
  file: File,
  fileNamePrefix: string,
): Promise<{ fileItemId: number; serverRelativeUrl: string }> => {
  const apiSitePrefix = '';
  if (
    !requestDigest ||
    apiSitePrefix !== requestDigest.sitePrefix ||
    requestDigest.expiresIn <= new Date(Date.now() + 5 * 60 * 1000)
  ) {
    await getRequestDigest(apiSitePrefix);
  }

  const fileName = `${fileNamePrefix}-${file.name}`;

  // Build site-relative path so GetFolderByServerRelativeUrl resolves correctly.
  // In production axios.defaults.baseURL is e.g. /sites/MarpeArava_NP.
  // In dev, derive from VITE_SP_SITE_URL pathname.
  const siteBase = (() => {
    if (axios.defaults.baseURL) return axios.defaults.baseURL.replace(/\/$/, '');
    const devUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_SP_SITE_URL;
    if (devUrl) { try { return new URL(devUrl).pathname.replace(/\/$/, ''); } catch { /* ignore */ } }
    return '';
  })();

  const libraryServerRelUrl = `${siteBase}/${libraryTitle}`.replace(/'/g, "''");
  const libraryPath = `/_api/web/GetFolderByServerRelativeUrl('${libraryServerRelUrl}')`;

  // Send raw binary — sp-rest-proxy's bodyParser.raw captures the request body as a Buffer
  // and forwards it verbatim to SharePoint. SharePoint's Files/add expects raw bytes,
  // not multipart/form-data, so sending FormData would result in an empty file.
  const fileBuffer = await file.arrayBuffer();

  const res = await axios.post<{ d?: { ServerRelativeUrl: string; ListItemAllFields?: { Id: number } } }>(
    `${libraryPath}/Files/add(url='${encodeURIComponent(fileName)}',overwrite=true)?$expand=ListItemAllFields`,
    fileBuffer,
    {
      headers: {
        Accept: 'application/json;odata=verbose',
        'Content-Type': 'application/octet-stream',
        'X-RequestDigest': requestDigest!.value,
      },
    },
  );

  const fileData = res.data.d;
  if (!fileData) {
    throw new Error(`שגיאה בהעלאת הקובץ — תגובה לא תקינה מ-SharePoint: ${JSON.stringify(res.data).slice(0, 200)}`);
  }

  return {
    fileItemId: fileData.ListItemAllFields?.Id ?? 0,
    serverRelativeUrl: fileData.ServerRelativeUrl,
  };
};

const getRequestDigest = async (sitePrefix: string) => {
  const contextInfoRequestUrl = sitePrefix + '/_api/contextInfo';
  const { data } =
    await axios.post<SharepointQueryResult<{ GetContextWebInformation: GetContextWebInformation }>>(
      contextInfoRequestUrl,
      null,
      { headers: { Accept: 'application/json;odata=verbose' } },
    );

  const ContextWebInformation = data.d.GetContextWebInformation;

  requestDigest = {
    sitePrefix,
    value: ContextWebInformation.FormDigestValue,
    expiresIn: new Date(Date.now() + ContextWebInformation.FormDigestTimeoutSeconds * 1000),
  };
};