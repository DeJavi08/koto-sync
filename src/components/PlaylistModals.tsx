import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Disc3,
  ListPlus,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { PlaylistRecord, TrackRecord } from '../types';
import { formatTime } from '../utils/storage';
import { PlaylistArtwork } from './PlaylistArtwork';

// ============================================================================
// 1. Create / Edit Playlist Modal (with Bulk Add by Anime/Series)
// ============================================================================

interface PlaylistEditorModalProps {
  isOpen: boolean;
  editingPlaylist: PlaylistRecord | null;
  initialSeriesFilter?: string;
  tracks: TrackRecord[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    description: string;
    trackIds: string[];
  }) => Promise<void>;
}

export const PlaylistEditorModal: React.FC<PlaylistEditorModalProps> = ({
  isOpen,
  editingPlaylist,
  initialSeriesFilter,
  tracks,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [trackQuery, setTrackQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPlaylist) {
      setName(editingPlaylist.name);
      setDescription(editingPlaylist.description);
      setSelectedIds([...editingPlaylist.trackIds]);
    } else if (initialSeriesFilter) {
      const seriesTracks = tracks.filter((t) => t.anime === initialSeriesFilter);
      setName(`${initialSeriesFilter} Openings`);
      setDescription(`Curated openings from ${initialSeriesFilter}`);
      setSelectedIds(seriesTracks.map((t) => t.id));
    } else {
      setName('');
      setDescription('');
      setSelectedIds([]);
    }
    setTrackQuery('');
  }, [isOpen, editingPlaylist, initialSeriesFilter, tracks]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const seriesGroups = useMemo(() => {
    const map = new Map<string, TrackRecord[]>();
    for (const track of tracks) {
      const list = map.get(track.anime) ?? [];
      list.push(track);
      map.set(track.anime, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.anime.toLowerCase().includes(q) ||
        t.sequence.toLowerCase().includes(q)
    );
  }, [tracks, trackQuery]);

  if (!isOpen) return null;

  const selectedSet = new Set(selectedIds);

  const toggleTrack = (trackId: string) => {
    setSelectedIds((prev) =>
      prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
    );
  };

  const toggleSeriesBulk = (seriesTracks: TrackRecord[]) => {
    const seriesIds = seriesTracks.map((t) => t.id);
    const allIncluded = seriesIds.every((id) => selectedSet.has(id));
    if (allIncluded) {
      const removeSet = new Set(seriesIds);
      setSelectedIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setSelectedIds((prev) => {
        const next = [...prev];
        for (const id of seriesIds) {
          if (!next.includes(id)) next.push(id);
        }
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setIsSaving(true);
    try {
      await onSave({
        id: editingPlaylist?.id,
        name: trimmed,
        description: description.trim(),
        trackIds: selectedIds,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-xs" />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full lg:max-w-[600px] max-h-[90vh] bg-[#11141B] border-t lg:border border-white/[0.1] rounded-t-3xl lg:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile sheet drag handle */}
        <div className="lg:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-white">
              {editingPlaylist ? 'Edit Playlist' : 'Create Playlist'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Group tracks manually or bulk-add by Anime series
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label htmlFor="pl-name" className="text-xs font-medium text-slate-300">
                Playlist Name
              </label>
              <input
                id="pl-name"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Naruto Opening 1–9"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pl-desc" className="text-xs font-medium text-slate-300">
                Description (optional)
              </label>
              <input
                id="pl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Classic openings collection"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Bulk Add by Anime / Series */}
          {seriesGroups.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Bulk Add by Anime / Series</p>
                <span className="text-xs text-slate-400 tabular-nums">
                  {selectedIds.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {seriesGroups.map(([series, seriesTracks]) => {
                  const allIncluded = seriesTracks.every((t) => selectedSet.has(t.id));
                  const partialCount = seriesTracks.filter((t) => selectedSet.has(t.id)).length;
                  return (
                    <button
                      key={series}
                      type="button"
                      onClick={() => toggleSeriesBulk(seriesTracks)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap ${
                        allIncluded
                          ? 'bg-rose-500/15 border-rose-500/60 text-white'
                          : 'bg-[#161A23] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center ${
                          allIncluded ? 'bg-rose-500 text-white' : 'bg-white/[0.08] text-slate-400'
                        }`}
                      >
                        {allIncluded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      </span>
                      <span>{series}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {partialCount}/{seriesTracks.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Individual Track Checklist */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Search individual tracks to include..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-[#0A0C10] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-white/25"
              />
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.05] rounded-xl border border-white/[0.08] bg-[#0D1017]">
              {filteredTracks.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">No matching tracks found.</p>
              ) : (
                filteredTracks.map((track) => {
                  const checked = selectedSet.has(track.id);
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => toggleTrack(track.id)}
                      className="w-full min-h-[52px] px-3.5 py-2 flex items-center gap-3 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-rose-500 text-white'
                            : 'border border-white/20 bg-transparent'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="w-8 h-8 rounded overflow-hidden bg-[#181C26] shrink-0">
                        {track.coverUrl ? (
                          <img
                            src={track.coverUrl}
                            alt=""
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
                        <p className="text-xs font-medium text-white truncate">{track.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {track.anime} · {track.sequence} · {track.artist}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        {formatTime(track.duration)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#0D1017] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || isSaving}
            className="min-h-[42px] px-5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isSaving
              ? 'Saving...'
              : editingPlaylist
              ? 'Save Changes'
              : `Create Playlist (${selectedIds.length})`}
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// 2. Quick "Add Track to Playlist" Sheet / Modal
// ============================================================================

interface AddToPlaylistSheetProps {
  track: TrackRecord | null;
  playlists: PlaylistRecord[];
  allTracks: TrackRecord[];
  onClose: () => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  onQuickCreatePlaylist: (name: string, initialTrackId: string) => Promise<void>;
}

export const AddToPlaylistSheet: React.FC<AddToPlaylistSheetProps> = ({
  track,
  playlists,
  allTracks,
  onClose,
  onToggleTrackInPlaylist,
  onQuickCreatePlaylist,
}) => {
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (!track) return;
    setNewName('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [track, onClose]);

  if (!track) return null;

  const trackMap = new Map(allTracks.map((t) => [t.id, t]));

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await onQuickCreatePlaylist(trimmed, track.id);
    setNewName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-xs" />

      <div className="relative z-10 w-full lg:max-w-[440px] max-h-[85vh] bg-[#11141B] border-t lg:border border-white/[0.1] rounded-t-3xl lg:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="lg:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white">Add to Playlist</h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {track.title} · {track.anime}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline quick create */}
        <form
          onSubmit={handleQuickCreate}
          className="px-5 py-3.5 border-b border-white/[0.06] flex items-center gap-2"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="min-h-[38px] px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create &amp; Add
          </button>
        </form>

        {/* Existing playlists checklist */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05] px-2 py-2">
          {playlists.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No playlists yet. Create one above to add this track.
            </p>
          ) : (
            playlists.map((pl) => {
              const isInPlaylist = pl.trackIds.includes(track.id);
              const plTracks = pl.trackIds
                .map((id) => trackMap.get(id))
                .filter((t): t is TrackRecord => Boolean(t));
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => void onToggleTrackInPlaylist(pl.id, track.id)}
                  className="w-full min-h-[56px] px-3 py-2 rounded-xl flex items-center gap-3 text-left hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <PlaylistArtwork tracks={plTracks} alt={pl.name} sizeClass="w-10 h-10" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isInPlaylist
                        ? 'bg-rose-500 text-white'
                        : 'border border-white/20 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. Poweramp Mobile Track Bottom Action Sheet
// ============================================================================

interface TrackActionSheetProps {
  track: TrackRecord | null;
  playlistContext?: {
    playlistId: string;
    index: number;
    total: number;
  };
  onClose: () => void;
  onPlayNow: (track: TrackRecord) => void;
  onAddToPlaylist: (track: TrackRecord) => void;
  onEditSync: (track: TrackRecord) => void;
  onMoveInPlaylist?: (playlistId: string, index: number, direction: -1 | 1) => void;
  onRemoveFromPlaylist?: (playlistId: string, trackId: string) => void;
}

export const TrackActionSheet: React.FC<TrackActionSheetProps> = ({
  track,
  playlistContext,
  onClose,
  onPlayNow,
  onAddToPlaylist,
  onEditSync,
  onMoveInPlaylist,
  onRemoveFromPlaylist,
}) => {
  useEffect(() => {
    if (!track) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [track, onClose]);

  if (!track) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-xs" />

      <div className="relative z-10 w-full max-w-lg bg-[#131722] border-t border-white/[0.1] rounded-t-3xl pb-6 shadow-2xl">
        <div className="pt-3 pb-2 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Track Header */}
        <div className="px-5 py-3 border-b border-white/[0.08] flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#1A1F2E] shrink-0">
            {track.coverUrl ? (
              <img
                src={track.coverUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Disc3 className="w-5 h-5 text-slate-500" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{track.title}</p>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {track.artist} · {track.anime} ({track.sequence})
            </p>
          </div>
        </div>

        {/* Tactile 48px Thumb Actions */}
        <div className="px-3 pt-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onPlayNow(track);
              onClose();
            }}
            className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/[0.06] active:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 text-rose-400 fill-current" />
            <span>Play in Karaoke Stage</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onAddToPlaylist(track);
            }}
            className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/[0.06] active:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <ListPlus className="w-4 h-4 text-slate-300" />
            <span>Add to Playlist</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onEditSync(track);
            }}
            className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/[0.06] active:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-slate-300" />
            <span>Edit Video Sync Timings</span>
          </button>

          {playlistContext && onMoveInPlaylist && (
            <>
              <button
                type="button"
                disabled={playlistContext.index === 0}
                onClick={() => {
                  onMoveInPlaylist(playlistContext.playlistId, playlistContext.index, -1);
                  onClose();
                }}
                className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white disabled:opacity-35 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 text-slate-300" />
                <span>Move Up in Playlist</span>
              </button>

              <button
                type="button"
                disabled={playlistContext.index >= playlistContext.total - 1}
                onClick={() => {
                  onMoveInPlaylist(playlistContext.playlistId, playlistContext.index, 1);
                  onClose();
                }}
                className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white disabled:opacity-35 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <ArrowDown className="w-4 h-4 text-slate-300" />
                <span>Move Down in Playlist</span>
              </button>
            </>
          )}

          {playlistContext && onRemoveFromPlaylist && (
            <button
              type="button"
              onClick={() => {
                onRemoveFromPlaylist(playlistContext.playlistId, track.id);
                onClose();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove from Playlist</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
