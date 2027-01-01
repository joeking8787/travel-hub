// src/services/googleDriveSync.ts
// Offline-safe, zero-dependency Google Drive appDataFolder incremental sync

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const TRIP_INDEX_FILENAME = 'travel-planner-data.json';
const ATTACHMENT_PREFIX = 'att_';

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export interface SyncAttachmentRef {
  id: string;
  mimeType: string;
  fileName: string;
}

export interface SyncPayload {
  schemaVersion: number;
  updatedAt: number; // epoch ms of latest local trip edit
  tripJson: unknown; // serialized trips/parts/days/stays/cards/researchNotes (no Blobs)
  attachmentRefs: SyncAttachmentRef[];
}

export interface ConflictChoice {
  localUpdatedAt: number;
  remoteUpdatedAt: number;
  remotePayload: SyncPayload; // so the copy that loses can be saved first
}

export type SyncStatus =
  | 'offline'
  | 'disconnected'
  | 'connected'
  | 'syncing'
  | 'synced'
  | 'token_expired'
  | 'conflict'
  | 'error';

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: {
              access_token?: string;
              expires_in?: number;
              error?: string;
            }) => void;
            error_callback?: (error: { type: string }) => void;
          }) => TokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;
let accessToken: string | null = null;
let tokenExpiresAt = 0;

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!navigator.onLine) {
    return Promise.reject(new Error('Offline: cannot load Google Sign-In'));
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error('Failed to load Google Identity Services'));
      };
      document.head.appendChild(script);
    });
  }
  return gisLoadPromise;
}

export function hasValidToken(): boolean {
  return Boolean(accessToken && Date.now() < tokenExpiresAt - 60_000);
}

export async function signInToDrive(
  clientId: string,
  silent = false
): Promise<string> {
  if (hasValidToken() && accessToken) return accessToken;
  await loadGisScript();

  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google OAuth2 client unavailable'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in cancelled'));
          return;
        }
        accessToken = resp.access_token;
        tokenExpiresAt = Date.now() + (resp.expires_in ?? 3600) * 1000;
        resolve(resp.access_token);
      },
      // Without this, a closed or blocked sign-in window would leave the promise pending for ever
      error_callback: (error) => reject(new Error(error.type)),
    });

    client.requestAccessToken({ prompt: silent ? '' : 'consent' });
  });
}

export function signOutDrive(): void {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken);
  }
  accessToken = null;
  tokenExpiresAt = 0;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) throw new Error('Not signed in to Google Drive');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    accessToken = null;
    tokenExpiresAt = 0;
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Drive API ${res.status}: ${text}`);
  }
  return res;
}

async function listAppDataFiles(): Promise<DriveFileMeta[]> {
  const files: DriveFileMeta[] = [];
  let pageToken = '';
  do {
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name,modifiedTime,size)',
      pageSize: '100',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`
    );
    const data = await res.json();
    if (Array.isArray(data.files)) files.push(...data.files);
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return files;
}

async function downloadFileBlob(fileId: string): Promise<Blob> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
  );
  return res.blob();
}

async function upsertAppDataFile(
  name: string,
  mimeType: string,
  content: Blob | string,
  existingFileId?: string
): Promise<DriveFileMeta> {
  const boundary = '---travel_planner_sync_boundary_' + Date.now();
  const metadata: Record<string, unknown> = { name, mimeType };
  // Drive v3 rejects `parents` on PATCH updates, so only include on POST create
  if (!existingFileId) {
    metadata.parents = ['appDataFolder'];
  }

  const dataBlob =
    typeof content === 'string' ? new Blob([content], { type: mimeType }) : content;

  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      dataBlob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime`;

  const res = await driveFetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    body,
  });
  return res.json();
}

export interface SyncAdapters {
  // The index file's id tells a different Google account's data apart from the one synced before
  getLastSyncedAt: (indexFileId?: string) => number;
  setLastSyncedAt: (ts: number, indexFileId?: string) => void;
  exportLocalPayload: () => Promise<SyncPayload>;
  getAttachmentBlob: (id: string) => Promise<Blob | null>;
  applyRemotePayload: (
    payload: SyncPayload,
    downloadedBlobs: Map<string, Blob>
  ) => Promise<void>;
  onConflict?: (info: ConflictChoice) => Promise<'push_local' | 'pull_remote' | 'cancel'>;
}

export async function syncWithGoogleDrive(
  clientId: string,
  adapters: SyncAdapters,
  options: { interactive?: boolean; forceDirection?: 'push' | 'pull' } = {}
): Promise<{ status: SyncStatus; syncedAt?: number }> {
  if (!navigator.onLine) return { status: 'offline' };

  await signInToDrive(clientId, !options.interactive);
  const files = await listAppDataFiles();
  const indexFile = files.find((f) => f.name === TRIP_INDEX_FILENAME);
  const localPayload = await adapters.exportLocalPayload();
  const lastSyncedAt = adapters.getLastSyncedAt(indexFile?.id);

  let remotePayload: SyncPayload | null = null;
  if (indexFile) {
    const blob = await downloadFileBlob(indexFile.id);
    remotePayload = JSON.parse(await blob.text()) as SyncPayload;
    // Never replace, or be replaced by, data this version cannot fully read
    if (!(remotePayload.schemaVersion <= localPayload.schemaVersion)) throw new Error('SCHEMA_NEWER');
  }

  // Decide direction safely
  let direction: 'push' | 'pull' | 'noop' = 'noop';

  if (options.forceDirection) {
    direction = options.forceDirection;
  } else if (!remotePayload) {
    direction = 'push';
  } else {
    const localDirty = localPayload.updatedAt > lastSyncedAt;
    const remoteNewer = remotePayload.updatedAt > lastSyncedAt;

    if (localDirty && remoteNewer && remotePayload.updatedAt !== localPayload.updatedAt) {
      if (adapters.onConflict) {
        const choice = await adapters.onConflict({
          localUpdatedAt: localPayload.updatedAt,
          remoteUpdatedAt: remotePayload.updatedAt,
          remotePayload,
        });
        if (choice === 'cancel') return { status: 'conflict' };
        direction = choice === 'push_local' ? 'push' : 'pull';
      } else {
        direction =
          localPayload.updatedAt >= remotePayload.updatedAt ? 'push' : 'pull';
      }
    } else if (remoteNewer) {
      direction = 'pull';
    } else if (localDirty) {
      direction = 'push';
    }
  }

  if (direction === 'noop') {
    const now = Date.now();
    adapters.setLastSyncedAt(Math.max(lastSyncedAt, localPayload.updatedAt), indexFile?.id);
    return { status: 'synced', syncedAt: now };
  }

  if (direction === 'push') {
    // 1. Upload only missing attachment blobs (incremental!)
    const existingNames = new Set(files.map((f) => f.name));
    for (const ref of localPayload.attachmentRefs) {
      const remoteName = `${ATTACHMENT_PREFIX}${ref.id}`;
      if (!existingNames.has(remoteName)) {
        const blob = await adapters.getAttachmentBlob(ref.id);
        if (blob) {
          await upsertAppDataFile(remoteName, ref.mimeType || 'application/octet-stream', blob);
        }
      }
    }

    // Overwriting a newer remote must still look newer to the devices that already pulled it
    const updatedAt = Math.max(localPayload.updatedAt, (remotePayload?.updatedAt ?? -1) + 1);

    // 2. Upload lightweight trip JSON index
    const saved = await upsertAppDataFile(
      TRIP_INDEX_FILENAME,
      'application/json',
      JSON.stringify({ ...localPayload, updatedAt }),
      indexFile?.id
    );

    adapters.setLastSyncedAt(updatedAt, saved.id);
    return { status: 'synced', syncedAt: updatedAt };
  }

  // direction === 'pull'
  if (remotePayload) {
    const downloadedBlobs = new Map<string, Blob>();
    const fileByName = new Map(files.map((f) => [f.name, f]));

    for (const ref of remotePayload.attachmentRefs) {
      const localExisting = await adapters.getAttachmentBlob(ref.id);
      if (!localExisting) {
        const driveFile = fileByName.get(`${ATTACHMENT_PREFIX}${ref.id}`);
        if (driveFile) {
          downloadedBlobs.set(ref.id, await downloadFileBlob(driveFile.id));
        }
      }
    }

    await adapters.applyRemotePayload(remotePayload, downloadedBlobs);
    adapters.setLastSyncedAt(remotePayload.updatedAt, indexFile?.id);
    return { status: 'synced', syncedAt: remotePayload.updatedAt };
  }

  return { status: 'synced' };
}