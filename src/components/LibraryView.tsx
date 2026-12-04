import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChevronRight,
  Disc3,
  Download,
  Film,
  FlaskConical,
  Folder,
  FolderOpen,
  Layers,
  Library,
  ListMusic,
  ListPlus,
  MoreVertical,
  Music2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppSettings, BrowseRoute, PlaylistRecord, TrackRecord } from '../types';
import { formatPreciseTime, formatTime } from '../utils/storage';
import { PlaylistArtwork } from './PlaylistArtwork';
import { PWAInstallButton } from './PWAControls';
import { UserGuideContent } from './UserGuide';

interface LibraryViewProps {
  route: BrowseRoute;
  onNavigate: (next: BrowseRoute) => void;
  tracks: TrackRecord[];
  playlists: PlaylistRecord[];
  activeTrackId: string | null;
  isPlaying: boolean;
  hasMiniPlayer: boolean;
  mobileMiniPlayer?: React.ReactNode;
  sourceMode: 'demo' | 'local';
  folderName: string | null;
  savedFolderPrompt: string | null;
  isScanning: boolean;
  scanStatusText: string;
  scanWarnings: string[];
  pickerNotice: string | null;
  settings: AppSettings;
  customSyncCount: number;
  onSelectFolder: () => void;
  onReconnectSavedFolder: () => void;
  onRescanFolder: () => void;
  onToggleDemoMode: (enable: boolean) => void;
  onOpenWelcomeGuide: () => void;
  onPlayCollection: (
    collectionTracks: TrackRecord[],
    startTrackId: string,
    sourceLabel: string,
    shuffle?: boolean
  ) => void;
  onEditSync: (track: TrackRecord) => void;
  onOpenCreatePlaylist: (initialSeries?: string) => void;
  onOpenEditPlaylist: (playlist: PlaylistRecord) => void;
  onDeletePlaylist: (playlist: PlaylistRecord) => void;
  onOpenAddTrackToPlaylist: (track: TrackRecord) => void;
  onMoveTrackInPlaylist: (playlistId: string, index: number, direction: -1 | 1) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onExportPlaylists: (subset?: PlaylistRecord[], filename?: string) => void;
  onTriggerImportJson: () => void;
  onOpenMobileTrackMenu: (
    track: TrackRecord,
    playlistContext?: { playlistId: string; index: number; total: number }
  ) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onForgetSavedFolder: () => void;
  onClearAllSyncOverrides: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  route,
  onNavigate,
  tracks,
  playlists,
  activeTrackId,
  isPlaying,
  hasMiniPlayer,
  mobileMiniPlayer,
  sourceMode,
  folderName,
  savedFolderPrompt,
  isScanning,
  scanStatusText,
  scanWarnings,
  pickerNotice,
  settings,
  customSyncCount,
  onSelectFolder,
  onReconnectSavedFolder,
  onRescanFolder,
  onToggleDemoMode,
  onOpenWelcomeGuide,
  onPlayCollection,
  onEditSync,
  onOpenCreatePlaylist,
  onOpenEditPlaylist,
  onDeletePlaylist,
  onOpenAddTrackToPlaylist,
  onMoveTrackInPlaylist,
  onRemoveTrackFromPlaylist,
  onExportPlaylists,
  onTriggerImportJson,
  onOpenMobileTrackMenu,
  onUpdateSettings,
  onForgetSavedFolder,
  onClearAllSyncOverrides,
}) => {
  const [filterQuery, setFilterQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const seriesGroups = useMemo(() => {
    const map = new Map<string, TrackRecord[]>();
    for (const track of tracks) {
      const list = map.get(track.anime) ?? [];
      list.push(track);
      map.set(track.anime, list);
    }
    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        tracks: items,
        totalDuration: items.reduce((sum, t) => sum + (t.duration || 0), 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const folderGroups = useMemo(() => {
    const map = new Map<string, TrackRecord[]>();
    for (const track of tracks) {
      const list = map.get(track.folderName) ?? [];
      list.push(track);
      map.set(track.folderName, list);
    }
    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        tracks: items,
        totalDuration: items.reduce((sum, t) => sum + (t.duration || 0), 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [tracks]);

  const resolvePlaylistTracks = (playlist: PlaylistRecord): TrackRecord[] =>
    playlist.trackIds
      .map((id) => trackMap.get(id))
      .filter((t): t is TrackRecord => Boolean(t));

  // Resolve current active collection (for All Tracks, Playlist Detail, Series Detail, Folder Detail)
  const activePlaylist =
    route.section === 'playlist-detail' && route.playlistId
      ? playlists.find((p) => p.id === route.playlistId) ?? null
      : null;

  const activeCollection = useMemo(() => {
    if (route.section === 'playlist-detail' && activePlaylist) {
      const resolved = activePlaylist.trackIds
        .map((id) => trackMap.get(id))
        .filter((t): t is TrackRecord => Boolean(t));
      const missingCount = activePlaylist.trackIds.length - resolved.length;
      return {
        kicker: 'Custom Playlist',
        title: activePlaylist.name,
        description: activePlaylist.description,
        tracks: resolved,
        missingCount,
        sourceLabel: activePlaylist.name,
        isPlaylist: true,
        playlist: activePlaylist,
      };
    }

    if (route.section === 'series-detail' && route.seriesName) {
      const seriesTracks = tracks.filter((t) => t.anime === route.seriesName);
      return {
        kicker: 'Anime Series',
        title: route.seriesName,
        description: `All openings and tracks tagged under ${route.seriesName}`,
        tracks: seriesTracks,
        missingCount: 0,
        sourceLabel: route.seriesName,
        isPlaylist: false,
        playlist: null,
      };
    }

    if (route.section === 'folder-detail' && route.folderName) {
      const folderTracks = tracks.filter((t) => t.folderName === route.folderName);
      return {
        kicker: 'Track Folder',
        title: route.folderName,
        description: sourceMode === 'local' && folderName ? `${folderName}/${route.folderName}` : 'Demo Folder',
        tracks: folderTracks,
        missingCount: 0,
        sourceLabel: route.folderName,
        isPlaylist: false,
        playlist: null,
      };
    }

    return {
      kicker:
        sourceMode === 'demo'
          ? 'Preview Demo Library'
          : folderName
          ? 'Local Media Library'
          : 'Local-First Karaoke Workspace',
      title:
        sourceMode === 'demo'
          ? 'Demo Library'
          : folderName || 'All Tracks',
      description:
        sourceMode === 'demo'
          ? 'Built-in preview tracks with 4:3 & 16:9 TV opening morphing and 3-layer LRC lyrics.'
          : folderName
          ? 'Flexible local media folder with unified root config.yml and auto-discovered audio tracks.'
          : 'Select your local media folder (flat, by-type, or nested) with one optional root config.yml.',
      tracks,
      missingCount: 0,
      sourceLabel: sourceMode === 'demo' ? 'Demo Library' : folderName || 'All Tracks',
      isPlaylist: false,
      playlist: null,
    };
  }, [route, activePlaylist, trackMap, tracks, sourceMode, folderName]);

  const collectionVideoCount = useMemo(
    () => activeCollection.tracks.filter((t) => t.hasVideo).length,
    [activeCollection.tracks]
  );
  const collectionAudioOnlyCount = activeCollection.tracks.length - collectionVideoCount;

  const displayedCollectionTracks = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return activeCollection.tracks.filter((t) => {
      if (mediaFilter === 'video' && !t.hasVideo) return false;
      if (mediaFilter === 'audio' && t.hasVideo) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.anime.toLowerCase().includes(q) ||
        t.sequence.toLowerCase().includes(q)
      );
    });
  }, [activeCollection.tracks, filterQuery, mediaFilter]);

  const collectionDuration = useMemo(
    () => activeCollection.tracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [activeCollection.tracks]
  );

  const heroAccentCover = activeCollection.tracks.find((t) => t.coverUrl)?.coverUrl ?? null;

  // Mobile search results
  const mobileSearchResults = useMemo(() => {
    const q = mobileSearchQuery.trim().toLowerCase();
    if (!q) return { tracks: tracks.slice(0, 10), playlists, series: seriesGroups };
    return {
      tracks: tracks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.anime.toLowerCase().includes(q) ||
          t.sequence.toLowerCase().includes(q)
      ),
      playlists: playlists.filter(
        (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      ),
      series: seriesGroups.filter((s) => s.name.toLowerCase().includes(q)),
    };
  }, [mobileSearchQuery, tracks, playlists, seriesGroups]);

  // Shared Settings Section Renderer (used cleanly in both Desktop and Mobile)
  const renderSettingsContent = () => (
    <div className="max-w-3xl space-y-10">
      {/* 1. User Guide & Templates (Permanent Reference) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">User Guide &amp; Templates</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Step-by-step setup for flexible local media folders, a single root{' '}
              <code className="font-mono text-slate-300">config.yml</code>, 3-layer &amp; word-timed
              LRC lyrics, and JSON playlists.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWelcomeGuide}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Welcome Modal</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#11141B] border border-white/[0.08]">
          <UserGuideContent initialTab="folders" />
        </div>
      </section>

      {/* 2. App Installation & Offline PWA */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-base font-semibold text-white">Offline App Installation (PWA)</h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Install KotoSync on your desktop or home screen to launch standalone without browser
            toolbars and play your local library completely offline.
          </p>
        </div>
        <div className="pt-1">
          <PWAInstallButton variant="settings" />
        </div>
      </section>

      {/* 3. Default Lyric Layers */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-base font-semibold text-white">Default Lyric Layers</h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Choose which LRC layers start enabled in the Karaoke Player. Works with any language
            inside <code className="font-mono text-slate-300">[x-translated]</code>.
          </p>
        </div>

        <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
          {(
            [
              {
                key: 'original' as const,
                title: 'Original Script',
                desc: 'Standard timed LRC lines ([mm:ss.xx]), such as Kanji/Kana or native lyrics.',
              },
              {
                key: 'romanized' as const,
                title: 'Romanized Pronunciation',
                desc: 'Extended [x-romanized:<ms>:<text>] layer shown as primary karaoke focus.',
              },
              {
                key: 'translated' as const,
                title: 'Translated Lyrics',
                desc: 'Extended [x-translated:<ms>:<text>] layer rendered in italic below.',
              },
            ] as const
          ).map(({ key, title, desc }) => {
            const enabled = settings.defaultLayers[key];
            return (
              <div key={key} className="py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-white">{title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      defaultLayers: { ...settings.defaultLayers, [key]: !enabled },
                    })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                    enabled ? 'bg-rose-500' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Morph Animation Duration */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Media Stage Morph Duration</h2>
            <p className="text-xs text-slate-400 mt-1">
              Transition duration (<code className="font-mono text-slate-300">cubic-bezier(0.22, 1, 0.36, 1)</code>)
              between 1:1 cover art and native video aspect ratio.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
            {settings.morphDurationMs} ms
          </span>
        </div>

        <input
          type="range"
          aria-label="Morph duration in milliseconds"
          min={300}
          max={1200}
          step={50}
          value={settings.morphDurationMs}
          onChange={(e) =>
            onUpdateSettings({
              ...settings,
              morphDurationMs: Number(e.target.value),
            })
          }
          className="w-full accent-rose-500 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
          <span>300 ms</span>
          <span>700 ms (Default)</span>
          <span>1200 ms</span>
        </div>
      </section>

      {/* 5. Playlists Backup & Restore */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-base font-semibold text-white">Playlist JSON Backup &amp; Restore</h2>
          <p className="text-xs text-slate-400 mt-1">
            Export all custom playlists as portable JSON or import playlists from another browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={playlists.length === 0}
            onClick={() => onExportPlaylists(playlists, 'kotosync-playlists.json')}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export All Playlists ({playlists.length})</span>
          </button>
          <button
            type="button"
            onClick={onTriggerImportJson}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import Playlists JSON</span>
          </button>
        </div>
      </section>

      {/* 6. Local Folder & Storage */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-base font-semibold text-white">Local Folder &amp; Storage</h2>
          <p className="text-xs text-slate-400 mt-1">
            Folder handles, playlists, and Sync Editor overrides stay strictly on your device in IndexedDB.
          </p>
        </div>

        <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">Saved Media Folder</p>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {folderName || savedFolderPrompt || 'No local folder saved yet'}
              </p>
            </div>
            <button
              type="button"
              disabled={!folderName && !savedFolderPrompt}
              onClick={onForgetSavedFolder}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-35 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Forget Folder
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">Custom Sync Overrides</p>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {customSyncCount} {customSyncCount === 1 ? 'track has' : 'tracks have'} saved overrides
              </p>
            </div>
            <button
              type="button"
              disabled={customSyncCount === 0}
              onClick={onClearAllSyncOverrides}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-35 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Overrides</span>
            </button>
          </div>
        </div>
      </section>

      {/* 7. Optional Preview / Demo Mode (Hidden in Settings for Production) */}
      <section className="space-y-3.5 pt-2 border-t border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-slate-400" />
              <span>Preview &amp; Testing (Demo Mode)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Temporarily load 2 built-in showcase tracks (4:3 &amp; 16:9 opening sync + 3-layer LRC)
              to test karaoke morphing without mounting a local folder.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleDemoMode(sourceMode !== 'demo')}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sourceMode === 'demo'
                ? 'bg-white/[0.12] hover:bg-white/[0.18] text-white'
                : 'bg-white/[0.07] hover:bg-white/[0.13] text-slate-200'
            }`}
          >
            {sourceMode === 'demo' ? 'Exit Demo Mode' : 'Load Demo Library'}
          </button>
        </div>
      </section>
    </div>
  );

  // Determine mobile active bottom tab
  const mobileActiveTab: 'library' | 'playlists' | 'search' | 'settings' =
    route.section === 'playlists-list' || route.section === 'playlist-detail'
      ? 'playlists'
      : route.section === 'search'
      ? 'search'
      : route.section === 'settings'
      ? 'settings'
      : 'library';

  const handleMobileBack = () => {
    if (route.section === 'playlist-detail') {
      onNavigate({ section: 'playlists-list' });
    } else if (route.section === 'series-detail') {
      onNavigate({ section: 'series-list' });
    } else if (route.section === 'folder-detail') {
      onNavigate({ section: 'folders-list' });
    } else {
      onNavigate({ section: 'home' });
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0A0C10] text-[#F1F5F9]">
      {/* ================================================================== */}
      {/* DESKTOP SPOTIFY-STYLE WORKSPACE (lg+)                              */}
      {/* ================================================================== */}
      <div className={`hidden lg:flex h-screen w-full overflow-hidden ${hasMiniPlayer ? 'pb-[78px]' : ''}`}>
        {/* Left Navigation & Playlists Sidebar (264px) */}
        <aside className="w-[264px] h-full bg-[#11141B] border-r border-white/[0.08] flex flex-col shrink-0">
          {/* Brand Header */}
          <div className="h-16 px-5 flex items-center border-b border-white/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ section: 'all-tracks' })}
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-rose-500 flex items-center justify-center shrink-0">
                <Disc3 className="w-4 h-4 text-white" />
              </span>
              <span className="font-display">KotoSync</span>
            </button>
          </div>

          {/* Primary Nav */}
          <nav aria-label="Library navigation" className="px-3 pt-4 pb-3 space-y-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFilterQuery('');
                onNavigate({ section: 'all-tracks' });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                route.section === 'all-tracks' || route.section === 'home'
                  ? 'bg-white/[0.09] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Library className="w-4 h-4 shrink-0" />
              <span>All Tracks</span>
              <span className="ml-auto font-mono text-[11px] text-slate-500 tabular-nums">
                {tracks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterQuery('');
                onNavigate({ section: 'series-list' });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                route.section === 'series-list' || route.section === 'series-detail'
                  ? 'bg-white/[0.09] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>Anime / Series</span>
              <span className="ml-auto font-mono text-[11px] text-slate-500 tabular-nums">
                {seriesGroups.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ section: 'settings' })}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                route.section === 'settings'
                  ? 'bg-white/[0.09] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Settings</span>
            </button>
          </nav>

          {/* Playlists Section (Scrollable) */}
          <div className="flex-1 min-h-0 flex flex-col border-t border-white/[0.06]">
            <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-400">Your Playlists</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onTriggerImportJson}
                  title="Import playlists JSON"
                  aria-label="Import playlists JSON"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={playlists.length === 0}
                  onClick={() => onExportPlaylists(playlists, 'kotosync-playlists.json')}
                  title="Export all playlists JSON"
                  aria-label="Export all playlists JSON"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.07] disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreatePlaylist()}
                  title="Create new playlist"
                  aria-label="Create new playlist"
                  className="p-1.5 rounded-md text-slate-300 hover:text-white bg-white/[0.06] hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
              {playlists.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenCreatePlaylist()}
                  className="w-full px-3 py-4 rounded-xl border border-dashed border-white/[0.1] hover:border-white/25 text-center transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-slate-300">Create your first playlist</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">e.g. Naruto Opening 1–9</p>
                </button>
              ) : (
                playlists.map((pl) => {
                  const plTracks = resolvePlaylistTracks(pl);
                  const isActive =
                    route.section === 'playlist-detail' && route.playlistId === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        setFilterQuery('');
                        onNavigate({ section: 'playlist-detail', playlistId: pl.id });
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/[0.1] text-white'
                          : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <PlaylistArtwork
                        tracks={plTracks}
                        alt={pl.name}
                        sizeClass="w-9 h-9"
                        roundedClass="rounded-md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{pl.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums truncate">
                          Playlist · {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Local Source Footer & PWA Install */}
          <div className="p-3.5 border-t border-white/[0.06] space-y-2.5 shrink-0 bg-[#0E1118]">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500">Active Source</p>
                <p className="text-xs font-medium text-white truncate">
                  {sourceMode === 'demo'
                    ? 'Demo Mode (Preview)'
                    : folderName || 'No Folder Mounted'}
                </p>
              </div>
              {sourceMode === 'demo' && (
                <button
                  type="button"
                  onClick={() => onToggleDemoMode(false)}
                  className="text-[11px] text-rose-400 hover:text-rose-300 whitespace-nowrap cursor-pointer"
                >
                  Exit
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSelectFolder}
                disabled={isScanning}
                className="flex-1 py-2 px-3 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Select Folder</span>
              </button>
              <button
                type="button"
                onClick={onRescanFolder}
                disabled={isScanning || sourceMode !== 'local' || !folderName}
                title="Rescan local folder"
                aria-label="Rescan local folder"
                className="p-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] disabled:opacity-35 text-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <PWAInstallButton variant="compact" />
          </div>
        </aside>

        {/* Main Desktop Content Canvas */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto bg-[#0A0C10]">
          {route.section === 'settings' ? (
            <div className="px-10 py-8">
              <div className="mb-8">
                <p className="text-xs text-slate-400">Workspace Preferences</p>
                <h1 className="text-3xl font-bold text-white tracking-tight mt-1">Settings</h1>
              </div>
              {renderSettingsContent()}
            </div>
          ) : route.section === 'series-list' ? (
            <div className="px-10 py-8 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400">Browse by Anime</p>
                  <h1 className="text-3xl font-bold text-white tracking-tight mt-1">
                    Anime &amp; Series
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCreatePlaylist()}
                  className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Custom Playlist</span>
                </button>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
                {seriesGroups.map((series) => (
                  <div
                    key={series.name}
                    onClick={() => {
                      setFilterQuery('');
                      onNavigate({ section: 'series-detail', seriesName: series.name });
                    }}
                    className="group p-4 rounded-2xl bg-[#11141B] hover:bg-[#161A23] border border-white/[0.07] transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-square w-full mb-4">
                      <PlaylistArtwork
                        tracks={series.tracks}
                        alt={series.name}
                        sizeClass="w-full h-full"
                        roundedClass="rounded-xl"
                        fallbackIcon="disc"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (series.tracks[0]) {
                            onPlayCollection(series.tracks, series.tracks[0].id, series.name, false);
                          }
                        }}
                        aria-label={`Play ${series.name}`}
                        className="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-rose-500 hover:bg-rose-400 text-white shadow-xl flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
                      >
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </button>
                    </div>
                    <h2 className="text-sm font-semibold text-white truncate">{series.name}</h2>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-xs text-slate-400 tabular-nums">
                        {series.tracks.length} {series.tracks.length === 1 ? 'track' : 'tracks'} ·{' '}
                        {formatTime(series.totalDuration)}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCreatePlaylist(series.name);
                        }}
                        title={`Create playlist from ${series.name}`}
                        className="text-[11px] font-medium text-rose-400 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        + Playlist
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* SPOTIFY-STYLE COLLECTION HERO + TRACKLIST */
            <div>
              {/* Hero Collection Header */}
              <div className="relative overflow-hidden border-b border-white/[0.06]">
                {/* Atmospheric artwork tint */}
                {heroAccentCover && (
                  <img
                    src={heroAccentCover}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover blur-3xl scale-125 opacity-25 pointer-events-none"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-[#161B26]/65 via-[#0D1017]/80 to-[#0A0C10] pointer-events-none" />

                <div className="relative z-10 px-10 pt-9 pb-8 flex items-end gap-7">
                  <PlaylistArtwork
                    tracks={activeCollection.tracks}
                    alt={activeCollection.title}
                    sizeClass="w-[180px] h-[180px]"
                    roundedClass="rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
                    fallbackIcon={activeCollection.isPlaylist ? 'playlist' : 'disc'}
                  />

                  <div className="min-w-0 flex-1 pb-1">
                    <p className="text-xs font-medium text-slate-300">{activeCollection.kicker}</p>
                    <h1 className="text-4xl xl:text-5xl font-extrabold text-white tracking-tight mt-2 text-balance leading-tight">
                      {activeCollection.title}
                    </h1>
                    {activeCollection.description && (
                      <p className="text-sm text-slate-300/80 mt-2.5 max-w-2xl line-clamp-2">
                        {activeCollection.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-4 tabular-nums">
                      <span className="font-medium text-slate-200">
                        {activeCollection.tracks.length}{' '}
                        {activeCollection.tracks.length === 1 ? 'track' : 'tracks'}
                      </span>
                      {activeCollection.tracks.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-rose-300">
                            <Film className="w-3.5 h-3.5" />
                            <span>{collectionVideoCount} with video</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Music2 className="w-3.5 h-3.5" />
                            <span>{collectionAudioOnlyCount} audio only</span>
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatTime(collectionDuration)} total</span>
                      {activeCollection.missingCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300">
                            {activeCollection.missingCount} track(s) waiting for local folder mount
                          </span>
                        </>
                      )}
                      {savedFolderPrompt && !folderName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={onReconnectSavedFolder}
                            className="text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
                          >
                            Reconnect &ldquo;{savedFolderPrompt}&rdquo;
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Strip (Play, Shuffle, Playlist Controls, Search) */}
              <div className="px-10 py-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={activeCollection.tracks.length === 0}
                    onClick={() => {
                      const first = displayedCollectionTracks[0] ?? activeCollection.tracks[0];
                      if (first) {
                        onPlayCollection(
                          activeCollection.tracks,
                          first.id,
                          activeCollection.sourceLabel,
                          false
                        );
                      }
                    }}
                    aria-label={`Play ${activeCollection.title}`}
                    className="w-12 h-12 rounded-full bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer shrink-0"
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </button>

                  <button
                    type="button"
                    disabled={activeCollection.tracks.length === 0}
                    onClick={() => {
                      const randomTrack =
                        activeCollection.tracks[
                          Math.floor(Math.random() * activeCollection.tracks.length)
                        ];
                      if (randomTrack) {
                        onPlayCollection(
                          activeCollection.tracks,
                          randomTrack.id,
                          activeCollection.sourceLabel,
                          true
                        );
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Shuffle</span>
                  </button>

                  {activeCollection.playlist ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenEditPlaylist(activeCollection.playlist!)}
                        className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit / Bulk Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onExportPlaylists(
                            [activeCollection.playlist!],
                            `${activeCollection.playlist!.name
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')}.json`
                          )
                        }
                        className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlaylist(activeCollection.playlist!)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete playlist"
                        aria-label="Delete playlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : route.section === 'series-detail' && route.seriesName ? (
                    <button
                      type="button"
                      onClick={() => onOpenCreatePlaylist(route.seriesName)}
                      className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      <span>Save as Playlist</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenCreatePlaylist()}
                      className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Playlist</span>
                    </button>
                  )}
                </div>

                {/* Media Type Segmented Filter + Inline Search Input */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div
                    role="group"
                    aria-label="Filter by video availability"
                    className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-[#11141B] border border-white/[0.08]"
                  >
                    {(
                      [
                        { id: 'all' as const, label: 'All' },
                        { id: 'video' as const, label: `Video (${collectionVideoCount})` },
                        { id: 'audio' as const, label: `Audio only (${collectionAudioOnlyCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMediaFilter(opt.id)}
                        aria-pressed={mediaFilter === opt.id}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                          mediaFilter === opt.id
                            ? 'bg-white/[0.14] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder="Filter tracks..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#11141B] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-white/25"
                    />
                  </div>
                </div>
              </div>

              {/* Contextual Notices */}
              {(pickerNotice || scanWarnings.length > 0) && (
                <div className="px-10 pb-4 space-y-2">
                  {pickerNotice && (
                    <div className="px-4 py-3 rounded-xl bg-[#161A23] border border-white/[0.08] text-xs text-slate-300 leading-relaxed">
                      {pickerNotice}
                    </div>
                  )}
                  {scanWarnings.length > 0 && (
                    <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-400/20 text-xs text-amber-200">
                      Scan completed with {scanWarnings.length} note(s): {scanWarnings[0]}
                    </div>
                  )}
                </div>
              )}

              {/* Clean Spotify Tracklist */}
              <div className="px-10 pb-10">
                <div className="grid grid-cols-[40px_minmax(240px,1.7fr)_minmax(140px,1fr)_190px_64px_150px] gap-4 px-3 py-2 border-b border-white/[0.08] text-xs font-medium text-slate-500">
                  <span className="text-right font-mono">#</span>
                  <span>Track</span>
                  <span>Anime / Sequence</span>
                  <span>Media / Sync</span>
                  <span className="text-right">Time</span>
                  <span className="text-right">Actions</span>
                </div>

                {isScanning ? (
                  <div className="divide-y divide-white/[0.04]">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-[60px] flex items-center gap-4 px-3">
                        <div className="w-6 h-3 rounded bg-white/[0.06] animate-pulse" />
                        <div className="w-10 h-10 rounded-md bg-white/[0.07] animate-pulse" />
                        <div className="flex-1 space-y-2">
                          <div className="w-40 h-3.5 rounded bg-white/[0.07] animate-pulse" />
                          <div className="w-24 h-2.5 rounded bg-white/[0.05] animate-pulse" />
                        </div>
                      </div>
                    ))}
                    {scanStatusText && (
                      <p className="pt-3 text-xs font-mono text-slate-400">{scanStatusText}</p>
                    )}
                  </div>
                ) : displayedCollectionTracks.length === 0 ? (
                  <div className="py-16 text-center max-w-md mx-auto">
                    <p className="text-base font-semibold text-white">
                      {activeCollection.isPlaylist
                        ? 'This playlist has no matching tracks yet'
                        : tracks.length === 0
                        ? 'Connect Your Local Media Folder'
                        : 'No tracks match your filter'}
                    </p>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      {activeCollection.isPlaylist
                        ? 'Use Edit / Bulk Add to add tracks by Anime series or mount your local folder.'
                        : tracks.length === 0
                        ? 'Select your media folder containing audio, optional videos, and one optional root config.yml. Unlisted audio files are detected automatically.'
                        : 'Try clearing the search box or switching the All / Video / Audio only filter.'}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      {activeCollection.playlist ? (
                        <button
                          type="button"
                          onClick={() => onOpenEditPlaylist(activeCollection.playlist!)}
                          className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
                        >
                          Add Tracks to Playlist
                        </button>
                      ) : tracks.length === 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={onSelectFolder}
                            className="px-4 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                          >
                            <FolderOpen className="w-4 h-4" />
                            <span>Select Media Folder</span>
                          </button>
                          {savedFolderPrompt && (
                            <button
                              type="button"
                              onClick={onReconnectSavedFolder}
                              className="px-4 py-2.5 rounded-lg bg-white/[0.09] hover:bg-white/[0.15] text-xs font-medium text-white cursor-pointer"
                            >
                              Reconnect &ldquo;{savedFolderPrompt}&rdquo;
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate({ section: 'settings' })}
                            className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Setup Guide</span>
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 space-y-0.5">
                    {displayedCollectionTracks.map((track, idx) => {
                      const isCurrent = track.id === activeTrackId;
                      const firstSync = track.sync[0];
                      const playlistIndex = activeCollection.playlist
                        ? activeCollection.playlist.trackIds.indexOf(track.id)
                        : -1;

                      return (
                        <div
                          key={`${track.id}-${idx}`}
                          onClick={() =>
                            onPlayCollection(
                              activeCollection.tracks,
                              track.id,
                              activeCollection.sourceLabel,
                              false
                            )
                          }
                          className={`group grid grid-cols-[40px_minmax(240px,1.7fr)_minmax(140px,1fr)_190px_64px_150px] gap-4 items-center px-3 h-[60px] rounded-xl transition-colors cursor-pointer ${
                            isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                          }`}
                        >
                          {/* # / Hover Play */}
                          <div className="flex items-center justify-end">
                            <span
                              className={`font-mono text-xs tabular-nums group-hover:hidden ${
                                isCurrent ? 'text-rose-400 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {isCurrent && isPlaying ? '▶' : idx + 1}
                            </span>
                            <Play className="w-3.5 h-3.5 text-white fill-current hidden group-hover:block" />
                          </div>

                          {/* Track Title & Cover */}
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-md overflow-hidden bg-[#181C26] ring-1 ring-white/[0.08] shrink-0">
                              {track.coverUrl ? (
                                <img
                                  src={track.coverUrl}
                                  alt={track.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Disc3 className="w-4 h-4 text-slate-600" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium truncate ${
                                  isCurrent ? 'text-rose-400' : 'text-white'
                                }`}
                              >
                                {track.title}
                              </p>
                              <p className="text-xs text-slate-400 truncate mt-0.5">
                                {track.artist} ·{' '}
                                <span className="font-mono text-[11px] text-slate-500">
                                  {track.format}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Anime & Sequence */}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-200 truncate">
                              {track.anime}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {track.sequence}
                            </p>
                          </div>

                          {/* Media Status (Video vs Audio Only) + Sync Window */}
                          <div className="min-w-0">
                            {track.hasVideo ? (
                              <>
                                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300 truncate">
                                  <Film className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                  <span>Video</span>
                                  {!firstSync && (
                                    <span className="text-[11px] font-normal text-slate-500">
                                      · No sync
                                    </span>
                                  )}
                                </p>
                                {firstSync && (
                                  <p className="font-mono text-[11px] text-slate-400 tabular-nums truncate mt-0.5">
                                    {formatPreciseTime(firstSync.audio_start)} –{' '}
                                    {formatPreciseTime(firstSync.audio_end)}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="inline-flex items-center gap-1.5 text-xs text-slate-400 truncate">
                                <Music2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <span>Audio only</span>
                              </p>
                            )}
                          </div>

                          {/* Duration */}
                          <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
                            {formatTime(track.duration)}
                          </div>

                          {/* Row Quick Actions */}
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center justify-end gap-1"
                          >
                            {activeCollection.playlist && !filterQuery && playlistIndex >= 0 && (
                              <>
                                <button
                                  type="button"
                                  disabled={playlistIndex === 0}
                                  onClick={() =>
                                    onMoveTrackInPlaylist(
                                      activeCollection.playlist!.id,
                                      playlistIndex,
                                      -1
                                    )
                                  }
                                  title="Move up"
                                  aria-label="Move track up"
                                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    playlistIndex >= activeCollection.playlist.trackIds.length - 1
                                  }
                                  onClick={() =>
                                    onMoveTrackInPlaylist(
                                      activeCollection.playlist!.id,
                                      playlistIndex,
                                      1
                                    )
                                  }
                                  title="Move down"
                                  aria-label="Move track down"
                                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveTrackFromPlaylist(
                                      activeCollection.playlist!.id,
                                      track.id
                                    )
                                  }
                                  title="Remove from playlist"
                                  aria-label="Remove from playlist"
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenAddTrackToPlaylist(track)}
                              title="Add to playlist"
                              aria-label={`Add ${track.title} to playlist`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                            >
                              <ListPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditSync(track)}
                              title="Sync Editor"
                              aria-label={`Edit sync for ${track.title}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ================================================================== */}
      {/* MOBILE POWERAMP-STYLE SHELL (< lg)                                 */}
      {/* ================================================================== */}
      <div
        className={`flex lg:hidden flex-col min-h-screen w-full bg-[#0A0C10] ${
          hasMiniPlayer ? 'pb-[124px]' : 'pb-[68px]'
        }`}
      >
        {/* Non-sticky Compact Poweramp Header (scrolls with content so sticky bottom stays lean) */}
        <header className="h-14 px-3 flex items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0D1017]">
          <div className="flex items-center gap-1 min-w-0">
            {route.section !== 'home' &&
            route.section !== 'playlists-list' &&
            route.section !== 'search' &&
            route.section !== 'settings' ? (
              <button
                type="button"
                onClick={handleMobileBack}
                aria-label="Back"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-200 active:bg-white/[0.08] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="pl-2 pr-1 flex items-center gap-2 shrink-0">
                <span className="w-7 h-7 rounded-lg bg-rose-500 flex items-center justify-center">
                  <Disc3 className="w-4 h-4 text-white" />
                </span>
              </div>
            )}

            <h1 className="text-base font-bold text-white truncate">
              {route.section === 'home'
                ? 'KotoSync'
                : route.section === 'playlists-list'
                ? 'Playlists'
                : route.section === 'series-list'
                ? 'Anime / Series'
                : route.section === 'folders-list'
                ? 'Folders'
                : route.section === 'search'
                ? 'Search'
                : route.section === 'settings'
                ? 'Settings'
                : activeCollection.title}
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {route.section === 'playlists-list' ? (
              <>
                <button
                  type="button"
                  onClick={onTriggerImportJson}
                  aria-label="Import playlists JSON"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 active:bg-white/[0.08] cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreatePlaylist()}
                  aria-label="Create playlist"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-rose-400 active:bg-white/[0.08] cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSelectFolder}
                aria-label="Select media folder"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 active:bg-white/[0.08] cursor-pointer"
              >
                <FolderOpen className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        {/* Mobile Body Views */}
        <main className="flex-1">
          {pickerNotice && (
            <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-[#161A23] border border-white/[0.08] text-xs text-slate-300 leading-relaxed">
              {pickerNotice}
            </div>
          )}

          {/* 1. POWERAMP LIBRARY CATEGORIES HOME */}
          {route.section === 'home' && (
            <div className="px-4 py-4 space-y-6">
              {/* Poweramp Categories List */}
              <section>
                <p className="text-xs font-semibold text-slate-400 px-1 mb-2">Library Categories</p>
                <div className="rounded-2xl bg-[#11141B] border border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden">
                  {[
                    {
                      label: 'All Songs',
                      meta: `${tracks.length} tracks · ${tracks.filter((t) => t.hasVideo).length} with video`,
                      icon: Music2,
                      tint: 'bg-rose-500/15 text-rose-400',
                      action: () => onNavigate({ section: 'all-tracks' }),
                    },
                    {
                      label: 'Playlists',
                      meta: `${playlists.length} custom ${playlists.length === 1 ? 'playlist' : 'playlists'}`,
                      icon: ListMusic,
                      tint: 'bg-sky-500/15 text-sky-400',
                      action: () => onNavigate({ section: 'playlists-list' }),
                    },
                    {
                      label: 'Anime / Series',
                      meta: `${seriesGroups.length} ${seriesGroups.length === 1 ? 'series' : 'series'}`,
                      icon: Layers,
                      tint: 'bg-amber-500/15 text-amber-400',
                      action: () => onNavigate({ section: 'series-list' }),
                    },
                    {
                      label: 'Folders',
                      meta: `${folderGroups.length} ${folderGroups.length === 1 ? 'folder' : 'folders'}`,
                      icon: Folder,
                      tint: 'bg-emerald-500/15 text-emerald-400',
                      action: () => onNavigate({ section: 'folders-list' }),
                    },
                  ].map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.label}
                        type="button"
                        onClick={cat.action}
                        className="w-full min-h-[62px] px-4 py-3 flex items-center gap-3.5 text-left active:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cat.tint}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white">{cat.label}</p>
                          <p className="text-xs text-slate-400 tabular-nums mt-0.5">{cat.meta}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Quick Playlists Rail */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <p className="text-xs font-semibold text-slate-400">Your Playlists</p>
                  <button
                    type="button"
                    onClick={() => onOpenCreatePlaylist()}
                    className="text-xs font-medium text-rose-400 cursor-pointer"
                  >
                    + New
                  </button>
                </div>

                <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4">
                  {playlists.map((pl) => {
                    const plTracks = resolvePlaylistTracks(pl);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          onNavigate({ section: 'playlist-detail', playlistId: pl.id })
                        }
                        className="w-[132px] shrink-0 text-left space-y-2 cursor-pointer"
                      >
                        <PlaylistArtwork
                          tracks={plTracks}
                          alt={pl.name}
                          sizeClass="w-[132px] h-[132px]"
                          roundedClass="rounded-2xl"
                        />
                        <div>
                          <p className="text-xs font-semibold text-white truncate">{pl.name}</p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {pl.trackIds.length} tracks
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => onOpenCreatePlaylist()}
                    className="w-[132px] h-[132px] shrink-0 rounded-2xl border border-dashed border-white/15 bg-[#11141B] flex flex-col items-center justify-center gap-2 text-slate-400 active:bg-white/[0.06] cursor-pointer"
                  >
                    <Plus className="w-6 h-6" />
                    <span className="text-xs font-medium">New Playlist</span>
                  </button>
                </div>
              </section>

              {/* Compact Local Folder Source Strip */}
              <section className="p-4 rounded-2xl bg-[#11141B] border border-white/[0.07] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400">Active Source</p>
                    <p className="text-sm font-semibold text-white truncate">
                      {sourceMode === 'demo'
                        ? 'Demo Mode (Preview)'
                        : folderName || 'No Folder Mounted'}
                    </p>
                  </div>
                  {savedFolderPrompt && !folderName && (
                    <button
                      type="button"
                      onClick={onReconnectSavedFolder}
                      className="min-h-[38px] px-3 rounded-lg bg-white/[0.08] text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                    >
                      Reconnect
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSelectFolder}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Select Media Folder</span>
                  </button>
                  {sourceMode === 'local' && folderName && (
                    <button
                      type="button"
                      onClick={onRescanFolder}
                      aria-label="Rescan folder"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.08] text-white flex items-center justify-center cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: 'settings' })}
                    aria-label="Open Setup Guide"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.08] text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                </div>

                <PWAInstallButton variant="compact" />
              </section>
            </div>
          )}

          {/* 2. MOBILE PLAYLISTS TAB */}
          {route.section === 'playlists-list' && (
            <div className="px-4 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenCreatePlaylist()}
                  className="min-h-[44px] px-3 rounded-xl bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Playlist</span>
                </button>
                <button
                  type="button"
                  onClick={onTriggerImportJson}
                  className="min-h-[44px] px-3 rounded-xl bg-[#161A23] border border-white/[0.08] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import JSON</span>
                </button>
              </div>

              {playlists.length === 0 ? (
                <div className="py-12 text-center px-4">
                  <p className="text-sm font-semibold text-white">No playlists yet</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Group openings like Naruto OP 1–9 or import an existing JSON backup.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {playlists.map((pl) => {
                    const plTracks = resolvePlaylistTracks(pl);
                    return (
                      <div
                        key={pl.id}
                        onClick={() =>
                          onNavigate({ section: 'playlist-detail', playlistId: pl.id })
                        }
                        className="p-3 rounded-2xl bg-[#11141B] border border-white/[0.07] flex items-center gap-3.5 active:bg-white/[0.06] cursor-pointer"
                      >
                        <PlaylistArtwork
                          tracks={plTracks}
                          alt={pl.name}
                          sizeClass="w-14 h-14"
                          roundedClass="rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                          <p className="text-xs text-slate-400 tabular-nums mt-0.5 truncate">
                            {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                            {pl.description ? ` · ${pl.description}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={plTracks.length === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (plTracks[0]) {
                              onPlayCollection(plTracks, plTracks[0].id, pl.name, false);
                            }
                          }}
                          aria-label={`Play ${pl.name}`}
                          className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.08] text-white disabled:opacity-35 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </button>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => onExportPlaylists(playlists, 'kotosync-playlists.json')}
                    className="w-full min-h-[44px] mt-2 rounded-xl border border-white/[0.08] bg-[#0D1017] text-xs font-medium text-slate-300 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export All Playlists (JSON)</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. MOBILE SERIES LIST */}
          {route.section === 'series-list' && (
            <div className="px-4 py-4 space-y-2.5">
              {seriesGroups.map((series) => (
                <div
                  key={series.name}
                  onClick={() =>
                    onNavigate({ section: 'series-detail', seriesName: series.name })
                  }
                  className="p-3 rounded-2xl bg-[#11141B] border border-white/[0.07] flex items-center gap-3.5 active:bg-white/[0.06] cursor-pointer"
                >
                  <PlaylistArtwork
                    tracks={series.tracks}
                    alt={series.name}
                    sizeClass="w-14 h-14"
                    roundedClass="rounded-xl"
                    fallbackIcon="disc"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{series.name}</p>
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {series.tracks.length} tracks · {formatTime(series.totalDuration)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* 4. MOBILE FOLDERS LIST */}
          {route.section === 'folders-list' && (
            <div className="px-4 py-4 space-y-2.5">
              {folderGroups.map((folder) => (
                <button
                  key={folder.name}
                  type="button"
                  onClick={() =>
                    onNavigate({ section: 'folder-detail', folderName: folder.name })
                  }
                  className="w-full p-3.5 rounded-2xl bg-[#11141B] border border-white/[0.07] flex items-center gap-3.5 text-left active:bg-white/[0.06] cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <Folder className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{folder.name}</p>
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {folder.tracks.length} {folder.tracks.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {/* 5. MOBILE DRILL-DOWN COLLECTION (All Songs / Playlist / Series / Folder) */}
          {(route.section === 'all-tracks' ||
            route.section === 'playlist-detail' ||
            route.section === 'series-detail' ||
            route.section === 'folder-detail') && (
            <div>
              {/* Poweramp Blurred Artwork Header */}
              <div className="relative overflow-hidden px-4 pt-5 pb-5 border-b border-white/[0.07]">
                {heroAccentCover && (
                  <img
                    src={heroAccentCover}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-30 pointer-events-none"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-[#121622]/70 to-[#0A0C10] pointer-events-none" />

                <div className="relative z-10 flex items-center gap-4">
                  <PlaylistArtwork
                    tracks={activeCollection.tracks}
                    alt={activeCollection.title}
                    sizeClass="w-24 h-24"
                    roundedClass="rounded-2xl shadow-lg"
                    fallbackIcon={activeCollection.isPlaylist ? 'playlist' : 'disc'}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-slate-300">
                      {activeCollection.kicker}
                    </p>
                    <h2 className="text-xl font-bold text-white leading-tight mt-0.5 line-clamp-2">
                      {activeCollection.title}
                    </h2>
                    <p className="text-xs text-slate-400 tabular-nums mt-1.5">
                      {activeCollection.tracks.length} tracks · {collectionVideoCount} video ·{' '}
                      {collectionAudioOnlyCount} audio only
                    </p>
                  </div>
                </div>

                {/* Poweramp Tactile Play / Shuffle / Edit Strip */}
                <div className="relative z-10 mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={activeCollection.tracks.length === 0}
                    onClick={() => {
                      if (activeCollection.tracks[0]) {
                        onPlayCollection(
                          activeCollection.tracks,
                          activeCollection.tracks[0].id,
                          activeCollection.sourceLabel,
                          false
                        );
                      }
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play</span>
                  </button>

                  <button
                    type="button"
                    disabled={activeCollection.tracks.length === 0}
                    onClick={() => {
                      const rand =
                        activeCollection.tracks[
                          Math.floor(Math.random() * activeCollection.tracks.length)
                        ];
                      if (rand) {
                        onPlayCollection(
                          activeCollection.tracks,
                          rand.id,
                          activeCollection.sourceLabel,
                          true
                        );
                      }
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-white/[0.1] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Shuffle</span>
                  </button>

                  {activeCollection.playlist && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenEditPlaylist(activeCollection.playlist!)}
                        aria-label="Edit playlist and add tracks"
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onExportPlaylists(
                            [activeCollection.playlist!],
                            `${activeCollection.playlist!.name
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')}.json`
                          )
                        }
                        aria-label="Export playlist JSON"
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Mobile Segmented Media Filter (All / Video / Audio Only) */}
              {activeCollection.tracks.length > 0 && (
                <div className="px-4 pt-3 pb-1.5">
                  <div
                    role="group"
                    aria-label="Filter by video availability"
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#11141B] border border-white/[0.07]"
                  >
                    {(
                      [
                        { id: 'all' as const, label: `All (${activeCollection.tracks.length})` },
                        { id: 'video' as const, label: `Video (${collectionVideoCount})` },
                        { id: 'audio' as const, label: `Audio (${collectionAudioOnlyCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMediaFilter(opt.id)}
                        aria-pressed={mediaFilter === opt.id}
                        className={`min-h-[36px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                          mediaFilter === opt.id
                            ? 'bg-white/[0.14] text-white'
                            : 'text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mobile Thumb-Friendly Track Rows */}
              <div className="divide-y divide-white/[0.05] px-2 pt-1">
                {displayedCollectionTracks.length === 0 ? (
                  <div className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-white">
                      {activeCollection.tracks.length === 0
                        ? 'No tracks in this collection'
                        : 'No tracks match this filter'}
                    </p>
                    {activeCollection.playlist && activeCollection.tracks.length === 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenEditPlaylist(activeCollection.playlist!)}
                        className="mt-3 min-h-[44px] px-4 rounded-xl bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Add Tracks by Anime
                      </button>
                    )}
                  </div>
                ) : (
                  displayedCollectionTracks.map((track, idx) => {
                    const isCurrent = track.id === activeTrackId;
                    const playlistIndex = activeCollection.playlist
                      ? activeCollection.playlist.trackIds.indexOf(track.id)
                      : -1;
                    return (
                      <div
                        key={`${track.id}-${idx}`}
                        onClick={() =>
                          onPlayCollection(
                            activeCollection.tracks,
                            track.id,
                            activeCollection.sourceLabel,
                            false
                          )
                        }
                        className={`min-h-[64px] px-2.5 py-2 rounded-xl flex items-center gap-3 active:bg-white/[0.06] cursor-pointer ${
                          isCurrent ? 'bg-white/[0.06]' : ''
                        }`}
                      >
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#181C26] shrink-0">
                          {track.coverUrl ? (
                            <img
                              src={track.coverUrl}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Disc3 className="w-5 h-5 text-slate-600" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium truncate ${
                              isCurrent ? 'text-rose-400' : 'text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                            {track.hasVideo ? (
                              <span className="inline-flex items-center gap-1 text-rose-300 font-medium shrink-0">
                                <Film className="w-3 h-3 text-rose-400" />
                                <span>Video</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                                <Music2 className="w-3 h-3 text-slate-500" />
                                <span>Audio only</span>
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {track.artist} · {track.anime}
                            </span>
                          </p>
                        </div>

                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatTime(track.duration)}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMobileTrackMenu(
                              track,
                              activeCollection.playlist && playlistIndex >= 0
                                ? {
                                    playlistId: activeCollection.playlist.id,
                                    index: playlistIndex,
                                    total: activeCollection.playlist.trackIds.length,
                                  }
                                : undefined
                            );
                          }}
                          aria-label={`More actions for ${track.title}`}
                          className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-400 active:text-white cursor-pointer shrink-0"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 6. MOBILE SEARCH TAB */}
          {route.section === 'search' && (
            <div className="px-4 py-4 space-y-5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={mobileSearchQuery}
                  onChange={(e) => setMobileSearchQuery(e.target.value)}
                  placeholder="Search songs, anime, or playlists..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#11141B] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                />
              </div>

              {mobileSearchResults.playlists.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-400 px-1">Playlists</p>
                  {mobileSearchResults.playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() =>
                        onNavigate({ section: 'playlist-detail', playlistId: pl.id })
                      }
                      className="w-full min-h-[56px] px-3 py-2 rounded-xl bg-[#11141B] flex items-center gap-3 text-left cursor-pointer"
                    >
                      <PlaylistArtwork
                        tracks={resolvePlaylistTracks(pl)}
                        alt={pl.name}
                        sizeClass="w-10 h-10"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {pl.trackIds.length} tracks
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-400 px-1 mb-1.5">Tracks</p>
                {mobileSearchResults.tracks.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">No matching songs found.</p>
                ) : (
                  mobileSearchResults.tracks.map((track) => (
                    <div
                      key={track.id}
                      onClick={() =>
                        onPlayCollection(mobileSearchResults.tracks, track.id, 'Search Results', false)
                      }
                      className="min-h-[60px] px-2.5 py-2 rounded-xl flex items-center gap-3 active:bg-white/[0.06] cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#181C26] shrink-0">
                        {track.coverUrl ? (
                          <img
                            src={track.coverUrl}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Disc3 className="w-4 h-4 text-slate-600" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">{track.title}</p>
                        <p className="text-xs text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                          {track.hasVideo ? (
                            <span className="inline-flex items-center gap-1 text-rose-300 font-medium shrink-0">
                              <Film className="w-3 h-3 text-rose-400" />
                              <span>Video</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                              <Music2 className="w-3 h-3 text-slate-500" />
                              <span>Audio only</span>
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            {track.artist} · {track.anime}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenMobileTrackMenu(track);
                        }}
                        aria-label={`Actions for ${track.title}`}
                        className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 7. MOBILE SETTINGS TAB */}
          {route.section === 'settings' && (
            <div className="px-4 py-5">{renderSettingsContent()}</div>
          )}
        </main>

        {/* POWERAMP BOTTOM DOCK: Mini-Player Strip + 4-Tab Bottom Navigation */}
        <div className="fixed bottom-0 left-0 right-0 z-40">
          {mobileMiniPlayer}

          <nav
            aria-label="Mobile navigation"
            className="h-[58px] bg-[#11141B]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4 items-center"
          >
            {(
              [
                { id: 'library' as const, label: 'Library', icon: Library, target: { section: 'home' as const } },
                {
                  id: 'playlists' as const,
                  label: 'Playlists',
                  icon: ListMusic,
                  target: { section: 'playlists-list' as const },
                },
                { id: 'search' as const, label: 'Search', icon: Search, target: { section: 'search' as const } },
                { id: 'settings' as const, label: 'Settings', icon: Settings, target: { section: 'settings' as const } },
              ] as const
            ).map(({ id, label, icon: Icon, target }) => {
              const active = mobileActiveTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(target)}
                  className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium tracking-tight">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};
