import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { KaraokePlayer } from './components/KaraokePlayer';
import { LibraryView } from './components/LibraryView';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import {
  AddToPlaylistSheet,
  PlaylistEditorModal,
  TrackActionSheet,
} from './components/PlaylistModals';
import { OfflineBanner } from './components/PWAControls';
import { SyncEditorDrawer } from './components/SyncEditorDrawer';
import { OnboardingGuideModal } from './components/UserGuide';
import type {
  AppSettings,
  BrowseRoute,
  LocalMediaFileOption,
  PlaylistRecord,
  SyncSegment,
  ToastMessage,
  TrackConfigYml,
  TrackRecord,
} from './types';
import { createDemoAudioObjectUrl, createDemoTracks } from './utils/demoData';
import { revokeTrackCoverUrls, scanMediaLibrary } from './utils/libraryScanner';
import {
  clearAllSyncOverrides,
  clearDirectoryHandle,
  deletePlaylistRecord,
  deleteSyncOverride,
  exportPlaylistsToJson,
  hasCompletedOnboarding,
  isFileSystemAccessSupported,
  loadAllPlaylists,
  loadAllSyncOverrides,
  loadDirectoryHandle,
  loadSettings,
  loadSettingsSync,
  markOnboardingCompleted,
  parseImportedPlaylistsJson,
  pickMediaDirectory,
  saveDirectoryHandle,
  savePlaylistRecord,
  saveSettings,
  saveSyncOverride,
  verifyHandlePermission,
} from './utils/storage';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function App() {
  // Production starts cleanly in Local Mode (Demo Mode is optional inside Settings)
  const [route, setRoute] = useState<BrowseRoute>({ section: 'home' });
  const [sourceMode, setSourceMode] = useState<'demo' | 'local'>('local');
  const [tracks, setTracks] = useState<TrackRecord[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistRecord[]>([]);
  const [showOnboardingGuide, setShowOnboardingGuide] = useState<boolean>(
    () => !hasCompletedOnboarding()
  );

  // Persistent Audio Master Clock & Queue state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autoPlayOnLoadRef = useRef(false);

  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [queueTrackIds, setQueueTrackIds] = useState<string[]>([]);
  const [baseQueueIds, setBaseQueueIds] = useState<string[]>([]);
  const [queueSourceLabel, setQueueSourceLabel] = useState<string>('All Tracks');
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);

  // Local folder scanning & unified root config.yml state
  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [availableVideos, setAvailableVideos] = useState<LocalMediaFileOption[]>([]);
  const [rootConfigEntries, setRootConfigEntries] = useState<TrackConfigYml[]>([]);
  const [rootConfigHandle, setRootConfigHandle] = useState<FileSystemFileHandle | undefined>(undefined);
  const [rootConfigFileName, setRootConfigFileName] = useState<string>('config.yml');
  const [savedFolderPrompt, setSavedFolderPrompt] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatusText, setScanStatusText] = useState('');
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const [pickerNotice, setPickerNotice] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettingsSync());
  const [syncOverrides, setSyncOverrides] = useState<Record<string, SyncSegment[]>>({});

  // Shared Overlays
  const [editingSyncTrackId, setEditingSyncTrackId] = useState<string | null>(null);
  const [playlistModalState, setPlaylistModalState] = useState<{
    isOpen: boolean;
    editing: PlaylistRecord | null;
    initialSeries?: string;
  }>({ isOpen: false, editing: null });
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<TrackRecord | null>(null);
  const [mobileMenuTarget, setMobileMenuTarget] = useState<{
    track: TrackRecord;
    playlistContext?: { playlistId: string; index: number; total: number };
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const tracksRef = useRef<TrackRecord[]>(tracks);
  tracksRef.current = tracks;

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const replaceTracksSafely = useCallback((nextTracks: TrackRecord[]) => {
    revokeTrackCoverUrls(tracksRef.current);
    setTracks(nextTracks);
  }, []);

  const runFolderScan = useCallback(
    async (
      handle: FileSystemDirectoryHandle,
      overridesMap: Record<string, SyncSegment[]>
    ) => {
      setIsScanning(true);
      setScanWarnings([]);
      setScanStatusText(`Scanning "${handle.name}"...`);
      setPickerNotice(null);

      try {
        const result = await scanMediaLibrary(
          handle,
          overridesMap,
          ({ scanned, total, currentFolder }) => {
            setScanStatusText(
              total
                ? `Scanning audio ${scanned}/${total}: ${currentFolder}`
                : `Scanning ${scanned}: ${currentFolder}`
            );
          }
        );

        replaceTracksSafely(result.tracks);
        setDirHandle(handle);
        setAvailableVideos(result.availableVideos);
        setRootConfigEntries(result.rootConfigEntries);
        setRootConfigHandle(result.rootConfigHandle);
        setRootConfigFileName(result.rootConfigFileName);
        setSourceMode('local');
        setSavedFolderPrompt(null);
        setScanWarnings(result.warnings);

        const videoCount = result.tracks.filter((t) => t.hasVideo).length;
        const audioOnlyCount = result.tracks.length - videoCount;
        pushToast(
          'success',
          `Loaded ${result.tracks.length} ${result.tracks.length === 1 ? 'track' : 'tracks'} (${videoCount} with video, ${audioOnlyCount} audio only) from "${handle.name}".`
        );
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Failed to scan selected directory.'
        );
      } finally {
        setIsScanning(false);
        setScanStatusText('');
      }
    },
    [pushToast, replaceTracksSafely]
  );

  // Hydrate persisted settings, sync overrides, playlists, and saved DirectoryHandle from IndexedDB
  useEffect(() => {
    let mounted = true;

    const hydrate = async () => {
      const [loadedSettings, loadedOverrides, savedHandle, loadedPlaylists] = await Promise.all([
        loadSettings(),
        loadAllSyncOverrides(),
        loadDirectoryHandle(),
        loadAllPlaylists(),
      ]);

      if (!mounted) return;
      setSettings(loadedSettings);
      setSyncOverrides(loadedOverrides);
      setPlaylists(loadedPlaylists);

      if (savedHandle) {
        const alreadyGranted = await verifyHandlePermission(savedHandle, 'read', false);
        if (!mounted) return;
        if (alreadyGranted) {
          void runFolderScan(savedHandle, loadedOverrides);
        } else {
          setDirHandle(savedHandle);
          setSavedFolderPrompt(savedHandle.name);
        }
      }
    };

    void hydrate();

    return () => {
      mounted = false;
      revokeTrackCoverUrls(tracksRef.current);
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [runFolderScan]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? null,
    [tracks, activeTrackId]
  );

  // Load active track's Audio ObjectURL whenever activeTrack changes, strictly revoking prior ObjectURL
  useEffect(() => {
    let cancelled = false;

    const revokePreviousAudio = () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };

    if (!activeTrack) {
      revokePreviousAudio();
      setAudioUrl(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    setIsLoadingAudio(true);
    setAudioError(null);
    setCurrentTime(0);
    setDuration(activeTrack.duration || 0);

    const loadAudio = async () => {
      let createdUrl: string | null = null;
      try {
        if (activeTrack.source === 'local' && activeTrack.handles) {
          const audioFile = await activeTrack.handles.audioHandle.getFile();
          createdUrl = URL.createObjectURL(audioFile);
        } else {
          createdUrl = createDemoAudioObjectUrl(
            activeTrack.demoAudioProfile ?? 'rocks',
            activeTrack.duration || 180
          );
        }

        if (cancelled) {
          URL.revokeObjectURL(createdUrl);
          return;
        }

        revokePreviousAudio();
        audioUrlRef.current = createdUrl;
        setAudioUrl(createdUrl);
        setIsLoadingAudio(false);
      } catch (err) {
        if (createdUrl) URL.revokeObjectURL(createdUrl);
        if (!cancelled) {
          setAudioError(err instanceof Error ? err.message : 'Could not load audio file.');
          setIsLoadingAudio(false);
        }
      }
    };

    void loadAudio();

    return () => {
      cancelled = true;
    };
  }, [activeTrack?.id, activeTrack?.source, activeTrack?.handles]);

  // Apply volume & mute to persistent <audio> element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted, audioUrl]);

  // Throttled clock for Mini-Player (~4Hz) & Sync Editor (~10Hz); paused (0Hz) while
  // full-screen KaraokePlayer is open alone so hidden LibraryView never steals CPU from video decode.
  useEffect(() => {
    if (!activeTrack) return;
    if (isPlayerExpanded && !editingSyncTrackId) return;

    const intervalMs = editingSyncTrackId ? 100 : 250;
    let lastEmit = 0;
    let rafId = 0;

    const tick = (now: number) => {
      if (now - lastEmit >= intervalMs) {
        const audio = audioRef.current;
        if (audio) {
          const t = audio.currentTime;
          setCurrentTime((prev) => (Math.abs(prev - t) >= 0.05 ? t : prev));
        }
        lastEmit = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTrack, isPlayerExpanded, editingSyncTrackId]);

  // Playback Controls
  const handlePlayCollection = useCallback(
    (
      collectionTracks: TrackRecord[],
      startTrackId: string,
      sourceLabel: string,
      shuffle = false
    ) => {
      if (collectionTracks.length === 0) return;
      const orderedIds = collectionTracks.map((t) => t.id);
      setBaseQueueIds(orderedIds);
      setQueueSourceLabel(sourceLabel);
      setIsShuffle(shuffle);

      if (shuffle) {
        const rest = orderedIds.filter((id) => id !== startTrackId);
        setQueueTrackIds([startTrackId, ...shuffleArray(rest)]);
      } else {
        setQueueTrackIds(orderedIds);
      }

      if (activeTrackId === startTrackId && audioRef.current) {
        setIsPlayerExpanded(true);
        if (audioRef.current.paused) {
          void audioRef.current.play().catch(() => {});
        }
        return;
      }

      autoPlayOnLoadRef.current = true;
      setActiveTrackId(startTrackId);
      setIsPlayerExpanded(true);
    },
    [activeTrackId]
  );

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (audio.paused) {
      void audio.play().catch((err) => {
        console.warn('Playback blocked:', err);
      });
    } else {
      audio.pause();
    }
  }, [audioUrl]);

  const handleSeek = useCallback(
    (targetSec: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxDur =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      const clamped = Math.max(0, Math.min(maxDur || 0, targetSec));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration]
  );

  const effectiveQueue = useMemo(() => {
    const valid = queueTrackIds.filter((id) => tracks.some((t) => t.id === id));
    return valid.length > 0 ? valid : tracks.map((t) => t.id);
  }, [queueTrackIds, tracks]);

  const handleNextTrack = useCallback(() => {
    if (effectiveQueue.length === 0) return;
    const idx = activeTrackId ? effectiveQueue.indexOf(activeTrackId) : -1;
    const nextIdx = (idx + 1) % effectiveQueue.length;
    autoPlayOnLoadRef.current = true;
    setActiveTrackId(effectiveQueue[nextIdx]);
  }, [effectiveQueue, activeTrackId]);

  const handlePrevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      handleSeek(0);
      return;
    }
    if (effectiveQueue.length === 0) return;
    const idx = activeTrackId ? effectiveQueue.indexOf(activeTrackId) : 0;
    const prevIdx = (idx - 1 + effectiveQueue.length) % effectiveQueue.length;
    autoPlayOnLoadRef.current = true;
    setActiveTrackId(effectiveQueue[prevIdx]);
  }, [effectiveQueue, activeTrackId, handleSeek]);

  const handleToggleShuffle = useCallback(() => {
    setIsShuffle((prev) => {
      const next = !prev;
      const source = baseQueueIds.length > 0 ? baseQueueIds : tracks.map((t) => t.id);
      if (next) {
        const rest = activeTrackId ? source.filter((id) => id !== activeTrackId) : source;
        setQueueTrackIds(
          activeTrackId ? [activeTrackId, ...shuffleArray(rest)] : shuffleArray(rest)
        );
      } else {
        setQueueTrackIds(source);
      }
      return next;
    });
  }, [baseQueueIds, tracks, activeTrackId]);

  // Folder Actions & Optional Demo Mode Toggle
  const handleSelectFolder = async () => {
    setPickerNotice(null);
    if (!isFileSystemAccessSupported()) {
      setPickerNotice(
        'Your browser does not support window.showDirectoryPicker(). Use Chrome, Edge, or Opera on desktop—or enable optional Demo Mode inside Settings to preview.'
      );
      return;
    }
    try {
      const handle = await pickMediaDirectory();
      await saveDirectoryHandle(handle);
      await runFolderScan(handle, syncOverrides);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (
        err instanceof DOMException &&
        (err.name === 'SecurityError' || err.message.toLowerCase().includes('cross origin'))
      ) {
        setPickerNotice(
          'Local folder picking is restricted inside cross-origin preview iframes. Open KotoSync in its own tab/PWA to mount local folders, or enable Demo Mode under Settings → Preview & Testing.'
        );
        return;
      }
      pushToast('error', err instanceof Error ? err.message : 'Unable to open media folder.');
    }
  };

  const handleReconnectSavedFolder = async () => {
    if (!dirHandle) return;
    try {
      const granted = await verifyHandlePermission(dirHandle, 'read', true);
      if (!granted) {
        pushToast('info', 'Folder read permission was not granted.');
        return;
      }
      await runFolderScan(dirHandle, syncOverrides);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not reconnect saved folder.');
    }
  };

  const handleRescanFolder = async () => {
    if (!dirHandle || sourceMode !== 'local') return;
    const granted = await verifyHandlePermission(dirHandle, 'read', true);
    if (!granted) {
      pushToast('info', 'Read permission is required to rescan this folder.');
      return;
    }
    await runFolderScan(dirHandle, syncOverrides);
  };

  const handleToggleDemoMode = async (enable: boolean) => {
    if (enable) {
      replaceTracksSafely(createDemoTracks(syncOverrides));
      setAvailableVideos([]);
      setRootConfigEntries([]);
      setRootConfigHandle(undefined);
      setSourceMode('demo');
      setScanWarnings([]);
      setPickerNotice(null);
      setRoute({ section: 'all-tracks' });
      pushToast('info', 'Demo Mode enabled with 2 preview tracks.');
    } else {
      setActiveTrackId(null);
      setIsPlayerExpanded(false);
      setSourceMode('local');
      if (dirHandle) {
        const granted = await verifyHandlePermission(dirHandle, 'read', false);
        if (granted) {
          await runFolderScan(dirHandle, syncOverrides);
          return;
        }
        setSavedFolderPrompt(dirHandle.name);
      }
      replaceTracksSafely([]);
      setAvailableVideos([]);
      setRootConfigEntries([]);
      setRootConfigHandle(undefined);
      pushToast('info', 'Exited Demo Mode.');
    }
  };

  // Onboarding Dismiss
  const handleDismissOnboarding = () => {
    markOnboardingCompleted();
    setShowOnboardingGuide(false);
  };

  const handleSelectFolderFromOnboarding = () => {
    markOnboardingCompleted();
    setShowOnboardingGuide(false);
    void handleSelectFolder();
  };

  // Playlist CRUD + Bulk Add + Reorder + JSON Import/Export
  const handleSavePlaylist = async (payload: {
    id?: string;
    name: string;
    description: string;
    trackIds: string[];
  }) => {
    const now = Date.now();
    const existing = payload.id ? playlists.find((p) => p.id === payload.id) : null;
    const record: PlaylistRecord = existing
      ? {
          ...existing,
          name: payload.name,
          description: payload.description,
          trackIds: payload.trackIds,
          updatedAt: now,
        }
      : {
          id: `pl-${now}-${Math.random().toString(36).slice(2, 6)}`,
          name: payload.name,
          description: payload.description,
          trackIds: payload.trackIds,
          createdAt: now,
          updatedAt: now,
        };

    await savePlaylistRecord(record);

    setPlaylists((prev) =>
      existing ? prev.map((p) => (p.id === record.id ? record : p)) : [...prev, record]
    );

    if (!existing) {
      setRoute({ section: 'playlist-detail', playlistId: record.id });
      pushToast('success', `Created playlist "${record.name}" (${record.trackIds.length} tracks).`);
    } else {
      pushToast('success', `Updated playlist "${record.name}".`);
    }
  };

  const handleDeletePlaylist = async (playlist: PlaylistRecord) => {
    await deletePlaylistRecord(playlist.id);
    setPlaylists((prev) => prev.filter((p) => p.id !== playlist.id));
    if (route.section === 'playlist-detail' && route.playlistId === playlist.id) {
      setRoute({ section: 'all-tracks' });
    }
    pushToast('info', `Deleted playlist "${playlist.name}".`);
  };

  const handleToggleTrackInPlaylist = async (playlistId: string, trackId: string) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const exists = target.trackIds.includes(trackId);
    const nextIds = exists
      ? target.trackIds.filter((id) => id !== trackId)
      : [...target.trackIds, trackId];
    const updated: PlaylistRecord = {
      ...target,
      trackIds: nextIds,
      updatedAt: Date.now(),
    };
    await savePlaylistRecord(updated);
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    pushToast(
      'success',
      exists ? `Removed track from "${target.name}".` : `Added track to "${target.name}".`
    );
  };

  const handleQuickCreatePlaylist = async (name: string, initialTrackId: string) => {
    const now = Date.now();
    const record: PlaylistRecord = {
      id: `pl-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      description: '',
      trackIds: [initialTrackId],
      createdAt: now,
      updatedAt: now,
    };
    await savePlaylistRecord(record);
    setPlaylists((prev) => [...prev, record]);
    pushToast('success', `Created "${name}" and added track.`);
  };

  const handleMoveTrackInPlaylist = async (
    playlistId: string,
    index: number,
    direction: -1 | 1
  ) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= target.trackIds.length) return;
    const nextIds = [...target.trackIds];
    [nextIds[index], nextIds[swapIdx]] = [nextIds[swapIdx], nextIds[index]];
    const updated: PlaylistRecord = {
      ...target,
      trackIds: nextIds,
      updatedAt: Date.now(),
    };
    await savePlaylistRecord(updated);
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
  };

  const handleRemoveTrackFromPlaylist = async (playlistId: string, trackId: string) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const updated: PlaylistRecord = {
      ...target,
      trackIds: target.trackIds.filter((id) => id !== trackId),
      updatedAt: Date.now(),
    };
    await savePlaylistRecord(updated);
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    pushToast('info', `Removed track from "${target.name}".`);
  };

  const handleExportPlaylists = (subset?: PlaylistRecord[], filename?: string) => {
    const list = subset ?? playlists;
    if (list.length === 0) {
      pushToast('info', 'There are no playlists to export yet.');
      return;
    }
    exportPlaylistsToJson(list, filename);
    pushToast(
      'success',
      `Exported ${list.length} ${list.length === 1 ? 'playlist' : 'playlists'} to JSON.`
    );
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const { playlists: imported, error } = parseImportedPlaylistsJson(text);
      if (error || imported.length === 0) {
        pushToast('error', error || 'Could not import playlists from this file.');
        return;
      }

      const existingIds = new Set(playlists.map((p) => p.id));
      const libraryIds = new Set(tracks.map((t) => t.id));
      let matchedTracks = 0;
      const toSave: PlaylistRecord[] = [];

      for (const pl of imported) {
        const finalId = existingIds.has(pl.id)
          ? `${pl.id}-${Date.now().toString(36).slice(-4)}`
          : pl.id;
        existingIds.add(finalId);
        matchedTracks += pl.trackIds.filter((tid) => libraryIds.has(tid)).length;
        const record: PlaylistRecord = { ...pl, id: finalId };
        await savePlaylistRecord(record);
        toSave.push(record);
      }

      setPlaylists((prev) => [...prev, ...toSave]);
      pushToast(
        'success',
        `Imported ${toSave.length} ${toSave.length === 1 ? 'playlist' : 'playlists'} (${matchedTracks} tracks matched in current library).`
      );
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to read imported JSON file.'
      );
    }
  };

  // Settings & Sync Overrides
  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleSaveSync = async (trackId: string, nextSync: SyncSegment[], isReset = false) => {
    if (isReset) {
      await deleteSyncOverride(trackId);
      setSyncOverrides((prev) => {
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });
    } else {
      await saveSyncOverride(trackId, nextSync);
      setSyncOverrides((prev) => ({ ...prev, [trackId]: nextSync }));
    }

    setTracks((prev) =>
      prev.map((track) =>
        track.id === trackId ? { ...track, sync: nextSync, hasCustomSync: !isReset } : track
      )
    );
  };

  const handleUpdateTrackMediaConfig = (
    trackId: string,
    updates: {
      anime?: string;
      sequence?: string;
      videoOption?: LocalMediaFileOption | null;
    }
  ) => {
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== trackId) return track;
        const nextAnime = updates.anime !== undefined ? updates.anime : track.anime;
        const nextSequence = updates.sequence !== undefined ? updates.sequence : track.sequence;
        const hasVideoUpdate = 'videoOption' in updates;
        const nextVideoOption = hasVideoUpdate ? updates.videoOption : undefined;
        const nextHasVideo = hasVideoUpdate ? Boolean(nextVideoOption) : track.hasVideo;
        const nextRelVideoPath = hasVideoUpdate
          ? nextVideoOption?.relativePath
          : track.relativeVideoPath;

        const nextRawMedia = { ...(track.rawConfig.media ?? {}) };
        if (hasVideoUpdate) {
          if (nextVideoOption) {
            nextRawMedia.video = nextVideoOption.relativePath;
          } else {
            delete nextRawMedia.video;
          }
        }

        return {
          ...track,
          anime: nextAnime,
          sequence: nextSequence,
          hasVideo: nextHasVideo,
          relativeVideoPath: nextRelVideoPath,
          rawConfig: {
            ...track.rawConfig,
            anime: nextAnime,
            sequence: nextSequence,
            media: nextRawMedia,
          },
          handles: track.handles
            ? {
                ...track.handles,
                videoHandle: hasVideoUpdate
                  ? nextVideoOption?.handle
                  : track.handles.videoHandle,
              }
            : undefined,
        };
      })
    );
  };

  const handleRootConfigSaved = (
    nextEntries: TrackConfigYml[],
    savedHandle: FileSystemFileHandle,
    savedTrackId: string,
    savedSync: SyncSegment[]
  ) => {
    setRootConfigEntries(nextEntries);
    setRootConfigHandle(savedHandle);
    setTracks((prev) =>
      prev.map((track) => ({
        ...track,
        ...(track.id === savedTrackId
          ? {
              isConfiguredInYaml: true,
              originalSync: savedSync.map((s) => ({ ...s })),
              rawConfig: {
                ...track.rawConfig,
                sync: savedSync.map((s) => ({ ...s })),
              },
            }
          : {}),
        handles: track.handles
          ? {
              ...track.handles,
              configHandle: savedHandle,
              configFileName: savedHandle.name || rootConfigFileName,
            }
          : undefined,
      }))
    );
  };

  const handleForgetSavedFolder = async () => {
    await clearDirectoryHandle();
    setDirHandle(null);
    setAvailableVideos([]);
    setRootConfigEntries([]);
    setRootConfigHandle(undefined);
    setSavedFolderPrompt(null);
    if (sourceMode === 'local') {
      setActiveTrackId(null);
      setIsPlayerExpanded(false);
      replaceTracksSafely([]);
    }
    pushToast('info', 'Removed saved folder reference from browser storage.');
  };

  const handleClearAllSyncOverrides = async () => {
    await clearAllSyncOverrides();
    setSyncOverrides({});
    setTracks((prev) =>
      prev.map((track) => ({
        ...track,
        sync: track.originalSync.map((s) => ({ ...s })),
        hasCustomSync: false,
      }))
    );
    pushToast('success', 'Cleared all custom sync overrides.');
  };

  const editingSyncTrack = tracks.find((t) => t.id === editingSyncTrackId) ?? null;
  const showMiniPlayer = Boolean(activeTrack && !isPlayerExpanded);

  const renderMiniPlayer = (variant: 'desktop' | 'mobile') =>
    showMiniPlayer && activeTrack ? (
      <MiniPlayerBar
        variant={variant}
        track={activeTrack}
        queueSourceLabel={queueSourceLabel}
        isPlaying={isPlaying}
        isShuffle={isShuffle}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrevTrack}
        onNext={handleNextTrack}
        onSeek={handleSeek}
        onToggleShuffle={handleToggleShuffle}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) setIsMuted(false);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onExpandPlayer={() => setIsPlayerExpanded(true)}
      />
    ) : null;

  return (
    <>
      {/* Offline Connectivity Awareness Banner */}
      <OfflineBanner />

      {/* Persistent Single-Instance Audio Master Clock */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setDuration(d);
            }
            if (autoPlayOnLoadRef.current) {
              autoPlayOnLoadRef.current = false;
              void e.currentTarget.play().catch(() => {});
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            if (effectiveQueue.length > 1) {
              handleNextTrack();
            }
          }}
        />
      )}

      {/* Hidden JSON File Input for Playlist Import */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFileChange}
        className="hidden"
      />

      {/* Main Library Shell (Spotify Desktop + Poweramp Mobile) */}
      <LibraryView
        route={route}
        onNavigate={setRoute}
        tracks={tracks}
        playlists={playlists}
        activeTrackId={activeTrackId}
        isPlaying={isPlaying}
        hasMiniPlayer={showMiniPlayer}
        mobileMiniPlayer={renderMiniPlayer('mobile')}
        sourceMode={sourceMode}
        folderName={sourceMode === 'local' && tracks.length > 0 ? dirHandle?.name ?? null : null}
        savedFolderPrompt={savedFolderPrompt}
        isScanning={isScanning}
        scanStatusText={scanStatusText}
        scanWarnings={scanWarnings}
        pickerNotice={pickerNotice}
        settings={settings}
        customSyncCount={Object.keys(syncOverrides).length}
        onSelectFolder={handleSelectFolder}
        onReconnectSavedFolder={handleReconnectSavedFolder}
        onRescanFolder={handleRescanFolder}
        onToggleDemoMode={(enable) => void handleToggleDemoMode(enable)}
        onOpenWelcomeGuide={() => setShowOnboardingGuide(true)}
        onPlayCollection={handlePlayCollection}
        onEditSync={(track) => setEditingSyncTrackId(track.id)}
        onOpenCreatePlaylist={(initialSeries) =>
          setPlaylistModalState({ isOpen: true, editing: null, initialSeries })
        }
        onOpenEditPlaylist={(playlist) =>
          setPlaylistModalState({ isOpen: true, editing: playlist })
        }
        onDeletePlaylist={(playlist) => void handleDeletePlaylist(playlist)}
        onOpenAddTrackToPlaylist={(track) => setAddToPlaylistTrack(track)}
        onMoveTrackInPlaylist={(plId, idx, dir) => void handleMoveTrackInPlaylist(plId, idx, dir)}
        onRemoveTrackFromPlaylist={(plId, tid) => void handleRemoveTrackFromPlaylist(plId, tid)}
        onExportPlaylists={handleExportPlaylists}
        onTriggerImportJson={() => importInputRef.current?.click()}
        onOpenMobileTrackMenu={(track, playlistContext) =>
          setMobileMenuTarget({ track, playlistContext })
        }
        onUpdateSettings={(next) => void handleUpdateSettings(next)}
        onForgetSavedFolder={() => void handleForgetSavedFolder()}
        onClearAllSyncOverrides={() => void handleClearAllSyncOverrides()}
      />

      {/* Desktop Docked Mini-Player */}
      {renderMiniPlayer('desktop')}

      {/* Full-Screen Apple Music-Style Split-Screen Karaoke Player */}
      {isPlayerExpanded && activeTrack && (
        <KaraokePlayer
          track={activeTrack}
          queueSourceLabel={queueSourceLabel}
          audioRef={audioRef}
          isPlaying={isPlaying}
          isShuffle={isShuffle}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={isMuted}
          isLoadingAudio={isLoadingAudio}
          audioError={audioError}
          settings={settings}
          onTogglePlay={handleTogglePlay}
          onSeek={handleSeek}
          onPrev={handlePrevTrack}
          onNext={handleNextTrack}
          onToggleShuffle={handleToggleShuffle}
          onVolumeChange={(v) => {
            setVolume(v);
            if (v > 0 && isMuted) setIsMuted(false);
          }}
          onToggleMute={() => setIsMuted((m) => !m)}
          onMinimize={() => {
            if (audioRef.current) {
              setCurrentTime(audioRef.current.currentTime);
            }
            setIsPlayerExpanded(false);
          }}
          onOpenSyncEditor={(t) => setEditingSyncTrackId(t.id)}
          onOpenAddToPlaylist={(t) => setAddToPlaylistTrack(t)}
        />
      )}

      {/* First-Launch Welcome & Onboarding User Guide */}
      <OnboardingGuideModal
        isOpen={showOnboardingGuide}
        onDismiss={handleDismissOnboarding}
        onSelectFolderAndDismiss={handleSelectFolderFromOnboarding}
      />

      {/* Playlist Create / Edit & Bulk-Add-by-Anime Modal */}
      <PlaylistEditorModal
        isOpen={playlistModalState.isOpen}
        editingPlaylist={playlistModalState.editing}
        initialSeriesFilter={playlistModalState.initialSeries}
        tracks={tracks}
        onClose={() => setPlaylistModalState({ isOpen: false, editing: null })}
        onSave={handleSavePlaylist}
      />

      {/* Quick Add Track to Playlist Modal / Bottom Sheet */}
      <AddToPlaylistSheet
        track={addToPlaylistTrack}
        playlists={playlists}
        allTracks={tracks}
        onClose={() => setAddToPlaylistTrack(null)}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onQuickCreatePlaylist={handleQuickCreatePlaylist}
      />

      {/* Poweramp Mobile Track Action Bottom Sheet */}
      <TrackActionSheet
        track={mobileMenuTarget?.track ?? null}
        playlistContext={mobileMenuTarget?.playlistContext}
        onClose={() => setMobileMenuTarget(null)}
        onPlayNow={(track) => handlePlayCollection(tracks, track.id, 'Library', false)}
        onAddToPlaylist={(track) => setAddToPlaylistTrack(track)}
        onEditSync={(track) => setEditingSyncTrackId(track.id)}
        onMoveInPlaylist={(plId, idx, dir) => void handleMoveTrackInPlaylist(plId, idx, dir)}
        onRemoveFromPlaylist={(plId, tid) => void handleRemoveTrackFromPlaylist(plId, tid)}
      />

      {/* Real-Time Sync Editor Slide-Over (Unified Root config.yml Upsert) */}
      <SyncEditorDrawer
        track={editingSyncTrack}
        allTracks={tracks}
        availableVideos={availableVideos}
        rootConfigEntries={rootConfigEntries}
        rootConfigHandle={rootConfigHandle}
        rootConfigFileName={rootConfigFileName}
        currentAudioTime={
          editingSyncTrack && activeTrack && editingSyncTrack.id === activeTrack.id
            ? currentTime
            : undefined
        }
        onClose={() => setEditingSyncTrackId(null)}
        onSaveSync={handleSaveSync}
        onUpdateTrackMediaConfig={handleUpdateTrackMediaConfig}
        onRootConfigSaved={handleRootConfigSaved}
        onNotify={pushToast}
      />

      {/* Non-intrusive Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-24 right-4 lg:right-5 z-[70] flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#161A23] border border-white/[0.1] shadow-xl text-xs text-slate-100"
            >
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {toast.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0" />}
              {toast.type === 'error' && (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
