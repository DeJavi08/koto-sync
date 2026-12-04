import { dump as yamlDump, load as yamlLoad } from 'js-yaml';
import type {
  ExtendedDirectoryHandle,
  LocalMediaFileOption,
  RootConfigYml,
  SyncSegment,
  TrackConfigYml,
  TrackRecord,
} from '../types';
import { loadFlacMetadata } from './flacLoader';
import { parseLrc } from './parseLrc';
import { verifyHandlePermission } from './storage';

export interface ScanProgress {
  scanned: number;
  total?: number;
  currentFolder: string;
}

export interface ScanResult {
  tracks: TrackRecord[];
  warnings: string[];
  availableVideos: LocalMediaFileOption[];
  rootConfigEntries: TrackConfigYml[];
  rootConfigHandle?: FileSystemFileHandle;
  rootConfigFileName: string;
}

const AUDIO_EXTENSIONS = new Set(['flac', 'mp3', 'm4a', 'ogg', 'wav', 'opus', 'aac']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mkv', 'mov', 'm4v']);
const IGNORED_DIRS = new Set(['__MACOSX', 'node_modules', '$RECYCLE.BIN', 'System Volume Information']);

function getFileExtension(name: string): string {
  const dotIdx = name.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return name.slice(dotIdx + 1).toLowerCase();
}

function getFileStem(name: string): string {
  const dotIdx = name.lastIndexOf('.');
  if (dotIdx <= 0) return name;
  return name.slice(0, dotIdx);
}

function normalizeRelPath(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '');
}

function slugifyTrackId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'track';
}

function sanitizeSyncSegments(raw: unknown): SyncSegment[] {
  if (!Array.isArray(raw)) return [];
  const valid: SyncSegment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const audioStart = Number(obj.audio_start);
    const audioEnd = Number(obj.audio_end);
    const videoStart = Number(obj.video_start ?? 0);
    if (
      Number.isFinite(audioStart) &&
      Number.isFinite(audioEnd) &&
      Number.isFinite(videoStart) &&
      audioStart >= 0 &&
      audioEnd > audioStart &&
      videoStart >= 0
    ) {
      valid.push({
        audio_start: Number(audioStart.toFixed(3)),
        audio_end: Number(audioEnd.toFixed(3)),
        video_start: Number(videoStart.toFixed(3)),
      });
    }
  }
  return valid.sort((a, b) => a.audio_start - b.audio_start);
}

async function tryGetFileHandle(
  dir: FileSystemDirectoryHandle,
  fileName?: string
): Promise<FileSystemFileHandle | undefined> {
  if (!fileName || !fileName.trim()) return undefined;
  try {
    return await dir.getFileHandle(fileName.trim());
  } catch {
    return undefined;
  }
}

async function findRootConfigHandle(
  rootDir: FileSystemDirectoryHandle
): Promise<{ handle: FileSystemFileHandle; name: string } | null> {
  for (const candidate of ['config.yml', 'config.yaml']) {
    const handle = await tryGetFileHandle(rootDir, candidate);
    if (handle) return { handle, name: candidate };
  }
  return null;
}

interface MediaFileIndex {
  audioFiles: LocalMediaFileOption[];
  videoFiles: LocalMediaFileOption[];
  lrcFiles: LocalMediaFileOption[];
  byExactPath: Map<string, LocalMediaFileOption>;
  byFileName: Map<string, LocalMediaFileOption[]>;
  lrcByDirAndStem: Map<string, LocalMediaFileOption>;
  lrcByStem: Map<string, LocalMediaFileOption[]>;
}

/**
 * Recursively indexes all audio, video, and .lrc files inside the selected root media folder.
 * Supports flat folders, grouped-by-type folders (audio/, video/, lrc/), and arbitrary nested subfolders.
 */
async function indexMediaDirectory(rootHandle: FileSystemDirectoryHandle): Promise<MediaFileIndex> {
  const audioFiles: LocalMediaFileOption[] = [];
  const videoFiles: LocalMediaFileOption[] = [];
  const lrcFiles: LocalMediaFileOption[] = [];
  const byExactPath = new Map<string, LocalMediaFileOption>();
  const byFileName = new Map<string, LocalMediaFileOption[]>();
  const lrcByDirAndStem = new Map<string, LocalMediaFileOption>();
  const lrcByStem = new Map<string, LocalMediaFileOption[]>();

  const registerOption = (option: LocalMediaFileOption) => {
    const relKey = option.relativePath.toLowerCase();
    byExactPath.set(relKey, option);

    const nameKey = option.name.toLowerCase();
    const list = byFileName.get(nameKey) ?? [];
    list.push(option);
    byFileName.set(nameKey, list);
  };

  const walk = async (dir: FileSystemDirectoryHandle, prefix: string, depth: number) => {
    if (depth > 8) return;
    const extDir = dir as ExtendedDirectoryHandle;

    for await (const entry of extDir.values()) {
      if (entry.name.startsWith('.')) continue;

      if (entry.kind === 'directory') {
        if (IGNORED_DIRS.has(entry.name)) continue;
        const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
        await walk(entry as FileSystemDirectoryHandle, nextPrefix, depth + 1);
      } else if (entry.kind === 'file') {
        const ext = getFileExtension(entry.name);
        const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
        const folderPath = prefix || 'Root';
        const option: LocalMediaFileOption = {
          relativePath,
          name: entry.name,
          folderPath,
          handle: entry as FileSystemFileHandle,
        };

        if (AUDIO_EXTENSIONS.has(ext)) {
          audioFiles.push(option);
          registerOption(option);
        } else if (VIDEO_EXTENSIONS.has(ext)) {
          videoFiles.push(option);
          registerOption(option);
        } else if (ext === 'lrc') {
          lrcFiles.push(option);
          registerOption(option);
          const stemLower = getFileStem(entry.name).toLowerCase();
          const dirStemKey = `${folderPath.toLowerCase()}/${stemLower}`;
          if (!lrcByDirAndStem.has(dirStemKey)) {
            lrcByDirAndStem.set(dirStemKey, option);
          }
          const stemList = lrcByStem.get(stemLower) ?? [];
          stemList.push(option);
          lrcByStem.set(stemLower, stemList);
        }
      }
    }
  };

  await walk(rootHandle, '', 0);

  audioFiles.sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true })
  );
  videoFiles.sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true })
  );
  lrcFiles.sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true })
  );

  return {
    audioFiles,
    videoFiles,
    lrcFiles,
    byExactPath,
    byFileName,
    lrcByDirAndStem,
    lrcByStem,
  };
}

/**
 * Resolves a file reference from root config.yml flexibly:
 * 1) Exact normalized relative path (case-insensitive, supports / or \)
 * 2) Suffix path match if user omitted a leading folder segment
 * 3) Basename filename lookup across the root folder (works in flat, by-type, or nested layouts)
 */
function resolveMediaReference(
  index: MediaFileIndex,
  rawRef?: string
): LocalMediaFileOption | undefined {
  if (!rawRef || !rawRef.trim()) return undefined;
  const normalized = normalizeRelPath(rawRef).toLowerCase();
  if (!normalized) return undefined;

  const exact = index.byExactPath.get(normalized);
  if (exact) return exact;

  const fileName = normalized.split('/').pop() ?? normalized;
  const candidates = index.byFileName.get(fileName);
  if (!candidates || candidates.length === 0) return undefined;
  if (candidates.length === 1) return candidates[0];

  // Prefer candidate whose relative path ends with the requested subpath
  const suffixMatch = candidates.find((c) =>
    c.relativePath.toLowerCase().endsWith(`/${normalized}`)
  );
  return suffixMatch ?? candidates[0];
}

function findMatchingLrcForAudio(
  index: MediaFileIndex,
  audioOption: LocalMediaFileOption
): LocalMediaFileOption | undefined {
  const stemLower = getFileStem(audioOption.name).toLowerCase();

  // 1) Same folder, same basename (e.g. audio/01. ROCKS.flac -> audio/01. ROCKS.lrc)
  const sameDir = index.lrcByDirAndStem.get(`${audioOption.folderPath.toLowerCase()}/${stemLower}`);
  if (sameDir) return sameDir;

  // 2) Same basename anywhere in the root tree (e.g. audio/01. ROCKS.flac -> lrc/01. ROCKS.lrc)
  const globalMatches = index.lrcByStem.get(stemLower);
  if (globalMatches && globalMatches.length === 1) {
    return globalMatches[0];
  }

  return undefined;
}

/**
 * Parses the single root config.yml payload into a normalized list of TrackConfigYml entries.
 * Supports:
 *   - `{ tracks: [ ... ] }` (recommended unified root schema)
 *   - bare top-level YAML array `[ ... ]`
 *   - single track object with `media.audio`
 */
export function parseRootConfigYaml(yamlText: string): TrackConfigYml[] {
  if (!yamlText || !yamlText.trim()) return [];
  const parsed = yamlLoad(yamlText);
  if (!parsed) return [];

  if (Array.isArray(parsed)) {
    return parsed.filter((item): item is TrackConfigYml => Boolean(item && typeof item === 'object'));
  }

  if (typeof parsed === 'object') {
    const obj = parsed as RootConfigYml & TrackConfigYml;
    if (Array.isArray(obj.tracks)) {
      return obj.tracks.filter(
        (item): item is TrackConfigYml => Boolean(item && typeof item === 'object')
      );
    }
    if (obj.media && typeof obj.media === 'object' && typeof obj.media.audio === 'string') {
      return [obj];
    }
  }

  return [];
}

function allocateUniqueId(baseId: string, usedIds: Set<string>): string {
  const cleanBase = baseId.trim().toLowerCase() || 'track';
  if (!usedIds.has(cleanBase)) {
    usedIds.add(cleanBase);
    return cleanBase;
  }
  let suffix = 2;
  while (usedIds.has(`${cleanBase}-${suffix}`)) {
    suffix += 1;
  }
  const unique = `${cleanBase}-${suffix}`;
  usedIds.add(unique);
  return unique;
}

/**
 * Unified Single-Root Scanner:
 * 1. Recursively indexes all audio, video, and .lrc files inside the selected root media folder
 *    (flat folder, audio/video/lrc by-type folders, or arbitrary nested subfolders).
 * 2. Reads ONE optional root config.yml (or config.yaml) containing `tracks: [...]`.
 * 3. Automatically discovers every remaining audio file not listed in config.yml, pairing
 *    embedded tags & matching .lrc files so all tracks are immediately playable.
 */
export async function scanMediaLibrary(
  rootHandle: FileSystemDirectoryHandle,
  syncOverrides: Record<string, SyncSegment[]> = {},
  onProgress?: (progress: ScanProgress) => void
): Promise<ScanResult> {
  const tracks: TrackRecord[] = [];
  const warnings: string[] = [];

  onProgress?.({ scanned: 0, currentFolder: `Indexing "${rootHandle.name}"...` });

  const [index, rootConfigFound] = await Promise.all([
    indexMediaDirectory(rootHandle),
    findRootConfigHandle(rootHandle),
  ]);

  let rootConfigEntries: TrackConfigYml[] = [];
  const rootConfigFileName = rootConfigFound?.name ?? 'config.yml';

  if (rootConfigFound) {
    try {
      const configFile = await rootConfigFound.handle.getFile();
      const yamlText = await configFile.text();
      rootConfigEntries = parseRootConfigYaml(yamlText);
    } catch (err) {
      warnings.push(
        `Failed to parse root ${rootConfigFound.name} (${err instanceof Error ? err.message : 'YAML error'}). Auto-discovering audio files instead.`
      );
    }
  }

  const usedAudioPaths = new Set<string>();
  const usedTrackIds = new Set<string>();
  const totalEstimated = Math.max(index.audioFiles.length, rootConfigEntries.length);
  let scanned = 0;

  const loadTrackFromHandles = async (params: {
    rawConfig: TrackConfigYml;
    audioOption: LocalMediaFileOption;
    videoOption?: LocalMediaFileOption;
    lrcOption?: LocalMediaFileOption;
    isConfiguredInYaml: boolean;
  }): Promise<TrackRecord> => {
    const { rawConfig, audioOption, videoOption, lrcOption, isConfiguredInYaml } = params;

    const audioFile = await audioOption.handle.getFile();
    const audioMeta = await loadFlacMetadata(audioFile);

    // Lyrics priority: 1) Embedded FLAC/MP3 LYRICS tag, 2) External .lrc file
    let rawLyrics = audioMeta.embeddedLyrics;
    let lyricsSource: 'embedded' | 'lrc' | 'none' = rawLyrics ? 'embedded' : 'none';

    if (!rawLyrics && lrcOption) {
      try {
        const lrcFile = await lrcOption.handle.getFile();
        const lrcText = await lrcFile.text();
        if (lrcText.trim()) {
          rawLyrics = lrcText;
          lyricsSource = 'lrc';
        }
      } catch (err) {
        warnings.push(
          `${audioOption.name}: Could not read LRC file (${err instanceof Error ? err.message : 'read error'}).`
        );
      }
    }

    const parsedLrc = parseLrc(rawLyrics ?? '', audioMeta.title);
    const stem = getFileStem(audioOption.name);
    const fallbackAnime =
      audioMeta.album !== 'Unknown Album'
        ? audioMeta.album
        : audioOption.folderPath !== 'Root'
          ? audioOption.folderPath.split('/')[0]
          : 'Uncategorized';

    const preferredId = rawConfig.id?.trim() || slugifyTrackId(audioOption.relativePath);
    const trackId = allocateUniqueId(preferredId, usedTrackIds);

    const anime = rawConfig.anime?.trim() || fallbackAnime;
    const sequence = rawConfig.sequence?.trim() || (videoOption ? 'Opening / MV' : 'Audio Track');

    const originalSync = sanitizeSyncSegments(rawConfig.sync);
    const overrideSync = syncOverrides[trackId];
    const effectiveSync = overrideSync ? sanitizeSyncSegments(overrideSync) : originalSync;

    const normalizedRawConfig: TrackConfigYml = {
      ...rawConfig,
      id: trackId,
      anime,
      sequence,
      media: {
        audio: rawConfig.media?.audio || audioOption.relativePath,
        ...(videoOption ? { video: rawConfig.media?.video || videoOption.relativePath } : {}),
        ...(lrcOption && rawConfig.media?.lrc ? { lrc: rawConfig.media.lrc } : {}),
      },
      sync: originalSync,
    };

    return {
      id: trackId,
      source: 'local',
      folderName: audioOption.folderPath,
      anime,
      sequence,
      title: audioMeta.title || parsedLrc.metadata.title || stem,
      artist:
        audioMeta.artist !== 'Unknown Artist'
          ? audioMeta.artist
          : parsedLrc.metadata.artist || 'Unknown Artist',
      album:
        audioMeta.album !== 'Unknown Album'
          ? audioMeta.album
          : parsedLrc.metadata.album || anime || 'Local Library',
      duration: audioMeta.duration,
      format: audioMeta.format,
      sampleInfo: audioMeta.sampleInfo,
      coverUrl: audioMeta.coverUrl,
      coverIsObjectUrl: audioMeta.coverIsObjectUrl,
      sync: effectiveSync,
      originalSync,
      hasCustomSync: Boolean(overrideSync),
      hasVideo: Boolean(videoOption),
      isConfiguredInYaml,
      relativeAudioPath: audioOption.relativePath,
      relativeVideoPath: videoOption?.relativePath,
      lyricsSource,
      parsedLrc,
      rawConfig: normalizedRawConfig,
      handles: {
        rootDirHandle: rootHandle,
        configHandle: rootConfigFound?.handle,
        configFileName: rootConfigFileName,
        audioHandle: audioOption.handle,
        videoHandle: videoOption?.handle,
        lrcHandle: lrcOption?.handle,
      },
    };
  };

  // Pass 1: Resolve all tracks listed in the single root config.yml
  for (let i = 0; i < rootConfigEntries.length; i++) {
    const entry = rootConfigEntries[i];
    const label = entry.id || entry.media?.audio || `Track #${i + 1}`;
    const audioRef = entry.media?.audio;

    if (!audioRef) {
      warnings.push(`${rootConfigFileName} (${label}): Missing media.audio path.`);
      continue;
    }

    const audioOption = resolveMediaReference(index, audioRef);
    if (!audioOption) {
      warnings.push(`${rootConfigFileName} (${label}): Audio file "${audioRef}" not found.`);
      continue;
    }

    scanned += 1;
    onProgress?.({ scanned, total: totalEstimated, currentFolder: audioOption.relativePath });
    usedAudioPaths.add(audioOption.relativePath.toLowerCase());

    const videoOption = entry.media?.video
      ? resolveMediaReference(index, entry.media.video)
      : undefined;
    if (entry.media?.video && !videoOption) {
      warnings.push(
        `${rootConfigFileName} (${label}): Video file "${entry.media.video}" not found.`
      );
    }

    const lrcOption =
      (entry.media?.lrc ? resolveMediaReference(index, entry.media.lrc) : undefined) ??
      findMatchingLrcForAudio(index, audioOption);

    const record = await loadTrackFromHandles({
      rawConfig: entry,
      audioOption,
      videoOption,
      lrcOption,
      isConfiguredInYaml: true,
    });
    tracks.push(record);
  }

  // Pass 2: Auto-discover every remaining unlisted audio file across the media folder
  for (const audioOption of index.audioFiles) {
    if (usedAudioPaths.has(audioOption.relativePath.toLowerCase())) {
      continue;
    }

    scanned += 1;
    onProgress?.({ scanned, total: totalEstimated, currentFolder: audioOption.relativePath });

    const lrcOption = findMatchingLrcForAudio(index, audioOption);
    const starterConfig: TrackConfigYml = {
      media: {
        audio: audioOption.relativePath,
        ...(lrcOption ? { lrc: lrcOption.relativePath } : {}),
      },
      sync: [],
    };

    const record = await loadTrackFromHandles({
      rawConfig: starterConfig,
      audioOption,
      videoOption: undefined,
      lrcOption,
      isConfiguredInYaml: false,
    });
    tracks.push(record);
  }

  return {
    tracks,
    warnings,
    availableVideos: index.videoFiles,
    rootConfigEntries,
    rootConfigHandle: rootConfigFound?.handle,
    rootConfigFileName,
  };
}

/**
 * Builds a clean TrackConfigYml block for a single track (used for preview & root upsert).
 */
export function buildTrackConfigEntry(
  rawConfig: TrackConfigYml,
  sync: SyncSegment[],
  overrides?: {
    anime?: string;
    sequence?: string;
    videoPath?: string | null;
  }
): TrackConfigYml {
  const cleanMedia: NonNullable<TrackConfigYml['media']> = {
    audio: rawConfig.media?.audio || '',
  };

  const finalVideo =
    overrides && 'videoPath' in overrides ? overrides.videoPath : rawConfig.media?.video;
  if (finalVideo && finalVideo.trim()) {
    cleanMedia.video = finalVideo.trim();
  }
  if (rawConfig.media?.lrc && rawConfig.media.lrc.trim()) {
    cleanMedia.lrc = rawConfig.media.lrc.trim();
  }

  const entry: TrackConfigYml = {
    id: rawConfig.id,
    anime: overrides?.anime?.trim() || rawConfig.anime,
    sequence: overrides?.sequence?.trim() || rawConfig.sequence,
    media: cleanMedia,
    sync: sync.map((seg) => ({
      audio_start: Number(seg.audio_start.toFixed(3)),
      audio_end: Number(seg.audio_end.toFixed(3)),
      video_start: Number(seg.video_start.toFixed(3)),
    })),
  };

  return entry;
}

/**
 * Non-destructively updates a matching track inside the unified root config.yml list,
 * or appends it cleanly when configuring an auto-discovered track for the first time.
 */
export function upsertTrackInRootConfig(
  existingEntries: TrackConfigYml[],
  updatedEntry: TrackConfigYml
): TrackConfigYml[] {
  const targetId = updatedEntry.id?.trim().toLowerCase();
  const targetAudio = normalizeRelPath(updatedEntry.media?.audio || '').toLowerCase();
  const targetAudioName = targetAudio.split('/').pop() || '';

  let matchedIndex = -1;
  for (let i = 0; i < existingEntries.length; i++) {
    const candidate = existingEntries[i];
    const candId = candidate.id?.trim().toLowerCase();
    const candAudio = normalizeRelPath(candidate.media?.audio || '').toLowerCase();
    const candAudioName = candAudio.split('/').pop() || '';

    const allowBasenameFallback = !targetAudio.includes('/') || !candAudio.includes('/');

    if (
      (targetId && candId && candId === targetId) ||
      (targetAudio && candAudio && candAudio === targetAudio) ||
      (allowBasenameFallback && targetAudioName && candAudioName && candAudioName === targetAudioName)
    ) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex >= 0) {
    return existingEntries.map((item, idx) => (idx === matchedIndex ? updatedEntry : item));
  }

  return [...existingEntries, updatedEntry];
}

/**
 * Serializes the complete unified root config.yml (`tracks: [...]`).
 */
export function serializeRootConfigYaml(entries: TrackConfigYml[]): string {
  const payload: RootConfigYml = {
    tracks: entries,
  };

  return yamlDump(payload, {
    indent: 2,
    lineWidth: 120,
    noRefs: true,
  });
}

/**
 * Serializes a single track entry snippet for quick YAML preview.
 */
export function serializeConfigYaml(rawConfig: TrackConfigYml, sync: SyncSegment[]): string {
  const entry = buildTrackConfigEntry(rawConfig, sync);
  return yamlDump(entry, {
    indent: 2,
    lineWidth: 120,
    noRefs: true,
  });
}

/**
 * Writes the unified root config.yml directly back to the selected root media directory.
 * Automatically creates root `config.yml` if none existed yet.
 */
export async function writeRootConfigToDisk(
  rootDirHandle: FileSystemDirectoryHandle,
  configFileName: string,
  yamlContent: string,
  existingConfigHandle?: FileSystemFileHandle
): Promise<FileSystemFileHandle> {
  if (existingConfigHandle) {
    const granted = await verifyHandlePermission(existingConfigHandle, 'readwrite', true);
    if (!granted) {
      throw new Error('Write permission was denied by the browser.');
    }
    const writable = await existingConfigHandle.createWritable();
    try {
      await writable.write(yamlContent);
    } finally {
      await writable.close();
    }
    return existingConfigHandle;
  }

  const grantedDir = await verifyHandlePermission(rootDirHandle, 'readwrite', true);
  if (!grantedDir) {
    throw new Error('Write permission for the root media folder was denied.');
  }

  const createdHandle = await rootDirHandle.getFileHandle(configFileName || 'config.yml', {
    create: true,
  });
  const writable = await createdHandle.createWritable();
  try {
    await writable.write(yamlContent);
  } finally {
    await writable.close();
  }
  return createdHandle;
}

/**
 * Universal fallback export: triggers a clean download of the unified config.yml.
 */
export function downloadConfigYaml(yamlContent: string, filename = 'config.yml'): void {
  const blob = new Blob([yamlContent], { type: 'text/yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Revokes all ObjectURLs allocated for cover art across a list of tracks.
 */
export function revokeTrackCoverUrls(tracks: TrackRecord[]): void {
  for (const track of tracks) {
    if (track.coverIsObjectUrl && track.coverUrl) {
      URL.revokeObjectURL(track.coverUrl);
    }
  }
}
