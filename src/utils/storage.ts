import type {
  AppSettings,
  ExtendedDirectoryHandle,
  ExtendedFileSystemHandle,
  PermissionMode,
  PlaylistExportBundle,
  PlaylistRecord,
  SyncSegment,
} from '../types';

const DB_NAME = 'kotosync_local_db';
const DB_VERSION = 2;
const STORE_HANDLES = 'handles';
const STORE_SYNC = 'sync_overrides';
const STORE_SETTINGS = 'settings';
const STORE_PLAYLISTS = 'playlists';

const SETTINGS_LS_KEY = 'kotosync_settings_v1';
const STARTER_PLAYLIST_FLAG_KEY = 'kotosync_starter_playlist_seeded_v1';
const ONBOARDING_SEEN_KEY = 'kotosync_onboarding_completed_v1';

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(): void {
  try {
    localStorage.setItem(ONBOARDING_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultLayers: {
    original: true,
    romanized: true,
    translated: true,
  },
  morphDurationMs: 700,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_SYNC)) {
        db.createObjectStore(STORE_SYNC);
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbPut<T>(storeName: string, key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbGetAllEntries<T>(storeName: string): Promise<Record<string, T>> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const result: Record<string, T> = {};
    const cursorReq = store.openCursor();

    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        result[String(cursor.key)] = cursor.value as T;
        cursor.continue();
      } else {
        resolve(result);
      }
    };
    cursorReq.onerror = () => reject(cursorReq.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  try {
    await idbPut(STORE_HANDLES, 'root_media_dir', handle);
  } catch (err) {
    console.warn('Could not persist directory handle:', err);
  }
}

export async function loadDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const handle = await idbGet<FileSystemDirectoryHandle>(STORE_HANDLES, 'root_media_dir');
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function clearDirectoryHandle(): Promise<void> {
  try {
    await idbDelete(STORE_HANDLES, 'root_media_dir');
  } catch (err) {
    console.warn('Could not clear directory handle:', err);
  }
}

export async function saveSyncOverride(trackId: string, sync: SyncSegment[]): Promise<void> {
  await idbPut(STORE_SYNC, trackId, sync);
}

export async function loadAllSyncOverrides(): Promise<Record<string, SyncSegment[]>> {
  try {
    return await idbGetAllEntries<SyncSegment[]>(STORE_SYNC);
  } catch {
    return {};
  }
}

export async function deleteSyncOverride(trackId: string): Promise<void> {
  try {
    await idbDelete(STORE_SYNC, trackId);
  } catch (err) {
    console.warn('Could not delete sync override:', err);
  }
}

export async function clearAllSyncOverrides(): Promise<void> {
  try {
    await idbClear(STORE_SYNC);
  } catch (err) {
    console.warn('Could not clear sync overrides:', err);
  }
}

// --- Playlist Persistence & Portable JSON Export / Import ---

export async function loadAllPlaylists(): Promise<PlaylistRecord[]> {
  try {
    const entries = await idbGetAllEntries<PlaylistRecord>(STORE_PLAYLISTS);
    return Object.values(entries).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function savePlaylistRecord(playlist: PlaylistRecord): Promise<void> {
  await idbPut(STORE_PLAYLISTS, playlist.id, playlist);
}

export async function deletePlaylistRecord(playlistId: string): Promise<void> {
  await idbDelete(STORE_PLAYLISTS, playlistId);
}

export function hasSeededStarterPlaylists(): boolean {
  try {
    return localStorage.getItem(STARTER_PLAYLIST_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function markStarterPlaylistsSeeded(): void {
  try {
    localStorage.setItem(STARTER_PLAYLIST_FLAG_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function exportPlaylistsToJson(playlists: PlaylistRecord[], filename?: string): void {
  const bundle: PlaylistExportBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    playlists: playlists.map((pl) => ({
      id: pl.id,
      name: pl.name,
      description: pl.description,
      trackIds: pl.trackIds,
    })),
  };

  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'kotosync-playlists.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedPlaylistsJson(rawText: string): {
  playlists: PlaylistRecord[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { playlists: [], error: 'Invalid JSON file format.' };
    }

    let rawList: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if ('playlists' in parsed && Array.isArray((parsed as { playlists: unknown }).playlists)) {
      rawList = (parsed as { playlists: unknown[] }).playlists;
    } else if ('name' in parsed && 'trackIds' in parsed) {
      rawList = [parsed];
    } else {
      return {
        playlists: [],
        error: 'JSON does not contain a valid KotoSync playlists array.',
      };
    }

    const now = Date.now();
    const cleaned: PlaylistRecord[] = [];

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (!name) continue;

      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      const rawTrackIds = Array.isArray(obj.trackIds) ? obj.trackIds : [];
      const trackIds = Array.from(
        new Set(
          rawTrackIds
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().toLowerCase())
        )
      );

      const baseId =
        typeof obj.id === 'string' && obj.id.trim().length > 0
          ? obj.id.trim()
          : `pl-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`;

      cleaned.push({
        id: baseId,
        name,
        description,
        trackIds,
        createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now + i,
        updatedAt: now + i,
      });
    }

    if (cleaned.length === 0) {
      return { playlists: [], error: 'No valid playlists found inside this JSON file.' };
    }

    return { playlists: cleaned };
  } catch (err) {
    return {
      playlists: [],
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Failed to parse JSON file.',
    };
  }
}

// --- Settings Persistence ---

export function loadSettingsSync(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_LS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      defaultLayers: {
        original: parsed.defaultLayers?.original ?? DEFAULT_SETTINGS.defaultLayers.original,
        romanized: parsed.defaultLayers?.romanized ?? DEFAULT_SETTINGS.defaultLayers.romanized,
        translated: parsed.defaultLayers?.translated ?? DEFAULT_SETTINGS.defaultLayers.translated,
      },
      morphDurationMs:
        typeof parsed.morphDurationMs === 'number' &&
        parsed.morphDurationMs >= 200 &&
        parsed.morphDurationMs <= 1500
          ? parsed.morphDurationMs
          : DEFAULT_SETTINGS.morphDurationMs,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const saved = await idbGet<AppSettings>(STORE_SETTINGS, 'global');
    if (saved) {
      return {
        defaultLayers: {
          original: saved.defaultLayers?.original ?? true,
          romanized: saved.defaultLayers?.romanized ?? true,
          translated: saved.defaultLayers?.translated ?? true,
        },
        morphDurationMs:
          typeof saved.morphDurationMs === 'number'
            ? saved.morphDurationMs
            : DEFAULT_SETTINGS.morphDurationMs,
      };
    }
  } catch {
    // Fallback to localStorage
  }
  return loadSettingsSync();
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    localStorage.setItem(SETTINGS_LS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
  try {
    await idbPut(STORE_SETTINGS, 'global', settings);
  } catch (err) {
    console.warn('Could not persist settings to IndexedDB:', err);
  }
}

// --- File System Access API Helpers ---

export async function verifyHandlePermission(
  handle: FileSystemHandle,
  mode: PermissionMode = 'read',
  requestIfPrompt = false
): Promise<boolean> {
  const ext = handle as ExtendedFileSystemHandle;
  if (!ext.queryPermission) return true;

  try {
    const state = await ext.queryPermission({ mode });
    if (state === 'granted') return true;
    if (requestIfPrompt && ext.requestPermission) {
      const requested = await ext.requestPermission({ mode });
      return requested === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as Record<string, unknown>).showDirectoryPicker === 'function'
  );
}

export async function pickMediaDirectory(): Promise<ExtendedDirectoryHandle> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (options?: {
        id?: string;
        mode?: PermissionMode;
      }) => Promise<ExtendedDirectoryHandle>;
    }
  ).showDirectoryPicker;

  if (!picker) {
    throw new Error(
      'File System Access API is not supported in this browser. Use Chrome, Edge, or Opera on desktop, or test with Demo Mode.'
    );
  }

  return await picker({ id: 'kotosync-library', mode: 'read' });
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPreciseTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const rem = seconds - mins * 60;
  const wholeSecs = Math.floor(rem);
  const hundredths = Math.round((rem - wholeSecs) * 100);
  const adjustedSecs = hundredths === 100 ? wholeSecs + 1 : wholeSecs;
  const adjustedHundredths = hundredths === 100 ? 0 : hundredths;
  return `${mins.toString().padStart(2, '0')}:${adjustedSecs
    .toString()
    .padStart(2, '0')}.${adjustedHundredths.toString().padStart(2, '0')}`;
}
