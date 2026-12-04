import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  Film,
  HardDriveUpload,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { LocalMediaFileOption, SyncSegment, TrackConfigYml, TrackRecord } from '../types';
import {
  buildTrackConfigEntry,
  downloadConfigYaml,
  serializeConfigYaml,
  serializeRootConfigYaml,
  upsertTrackInRootConfig,
  writeRootConfigToDisk,
} from '../utils/libraryScanner';
import { formatPreciseTime } from '../utils/storage';

interface SyncEditorDrawerProps {
  track: TrackRecord | null;
  allTracks: TrackRecord[];
  availableVideos: LocalMediaFileOption[];
  rootConfigEntries: TrackConfigYml[];
  rootConfigHandle?: FileSystemFileHandle;
  rootConfigFileName: string;
  currentAudioTime?: number;
  onClose: () => void;
  onSaveSync: (trackId: string, sync: SyncSegment[], isReset?: boolean) => Promise<void>;
  onUpdateTrackMediaConfig: (
    trackId: string,
    updates: {
      anime?: string;
      sequence?: string;
      videoOption?: LocalMediaFileOption | null;
    }
  ) => void;
  onRootConfigSaved: (
    nextEntries: TrackConfigYml[],
    savedHandle: FileSystemFileHandle,
    savedTrackId: string,
    savedSync: SyncSegment[]
  ) => void;
  onNotify: (type: 'success' | 'info' | 'error', message: string) => void;
}

export const SyncEditorDrawer: React.FC<SyncEditorDrawerProps> = ({
  track,
  allTracks,
  availableVideos,
  rootConfigEntries,
  rootConfigHandle,
  rootConfigFileName,
  currentAudioTime,
  onClose,
  onSaveSync,
  onUpdateTrackMediaConfig,
  onRootConfigSaved,
  onNotify,
}) => {
  const [segments, setSegments] = useState<SyncSegment[]>([]);
  const [animeInput, setAnimeInput] = useState('');
  const [sequenceInput, setSequenceInput] = useState('');
  const [selectedVideoPath, setSelectedVideoPath] = useState('');
  const [isWritingDisk, setIsWritingDisk] = useState(false);
  const [yamlPreviewMode, setYamlPreviewMode] = useState<'none' | 'track' | 'root'>('none');

  useEffect(() => {
    if (track) {
      setSegments(track.sync.map((s) => ({ ...s })));
      setAnimeInput(track.anime);
      setSequenceInput(track.sequence);
      setSelectedVideoPath(track.relativeVideoPath || track.rawConfig.media?.video || '');
    }
  }, [track?.id]);

  useEffect(() => {
    if (track) {
      setSegments(track.sync.map((s) => ({ ...s })));
    }
  }, [track?.sync]);

  useEffect(() => {
    if (!track) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [track, onClose]);

  const validationErrors = useMemo(() => {
    return segments.map((seg) => {
      if (!Number.isFinite(seg.audio_start) || seg.audio_start < 0) {
        return 'audio_start must be 0 or greater.';
      }
      if (!Number.isFinite(seg.audio_end) || seg.audio_end <= seg.audio_start) {
        return 'audio_end must be greater than audio_start.';
      }
      if (!Number.isFinite(seg.video_start) || seg.video_start < 0) {
        return 'video_start must be 0 or greater.';
      }
      return null;
    });
  }, [segments]);

  const hasErrors = validationErrors.some(Boolean);

  // Build updated entry + merged unified root config entries for preview, disk write, and download
  const { updatedTrackEntry, mergedRootEntries } = useMemo(() => {
    if (!track) {
      return { updatedTrackEntry: null, mergedRootEntries: rootConfigEntries };
    }
    const entry = buildTrackConfigEntry(track.rawConfig, segments, {
      anime: animeInput,
      sequence: sequenceInput,
      videoPath: selectedVideoPath || null,
    });

    // If running in Demo Mode or rootConfigEntries is empty, seed base from existing configured tracks
    const baseEntries =
      rootConfigEntries.length > 0
        ? rootConfigEntries
        : allTracks
            .filter((t) => t.source === track.source && (t.isConfiguredInYaml || t.source === 'demo'))
            .map((t) => buildTrackConfigEntry(t.rawConfig, t.sync));

    const merged = upsertTrackInRootConfig(baseEntries, entry);
    return { updatedTrackEntry: entry, mergedRootEntries: merged };
  }, [track, segments, animeInput, sequenceInput, selectedVideoPath, rootConfigEntries, allTracks]);

  const yamlPreview = useMemo(() => {
    if (!track || !updatedTrackEntry || yamlPreviewMode === 'none') return '';
    if (yamlPreviewMode === 'track') {
      return serializeConfigYaml(updatedTrackEntry, segments);
    }
    return serializeRootConfigYaml(mergedRootEntries);
  }, [track, updatedTrackEntry, segments, mergedRootEntries, yamlPreviewMode]);

  if (!track) return null;

  const commitSegments = async (next: SyncSegment[]) => {
    setSegments(next);
    const valid = next.every(
      (seg) =>
        Number.isFinite(seg.audio_start) &&
        Number.isFinite(seg.audio_end) &&
        Number.isFinite(seg.video_start) &&
        seg.audio_start >= 0 &&
        seg.audio_end > seg.audio_start &&
        seg.video_start >= 0
    );
    if (valid) {
      await onSaveSync(track.id, next, false);
    }
  };

  const updateField = (index: number, field: keyof SyncSegment, rawValue: string) => {
    const parsed = Number.parseFloat(rawValue);
    const next = segments.map((seg, idx) =>
      idx === index
        ? { ...seg, [field]: Number.isFinite(parsed) ? Number(parsed.toFixed(3)) : 0 }
        : seg
    );
    void commitSegments(next);
  };

  const nudgeField = (index: number, field: keyof SyncSegment, delta: number) => {
    const next = segments.map((seg, idx) => {
      if (idx !== index) return seg;
      const updated = Math.max(0, Number((seg[field] + delta).toFixed(3)));
      return { ...seg, [field]: updated };
    });
    void commitSegments(next);
  };

  const stampCurrentTime = (index: number, field: 'audio_start' | 'audio_end') => {
    if (typeof currentAudioTime !== 'number') return;
    const stamped = Number(currentAudioTime.toFixed(2));
    const next = segments.map((seg, idx) => (idx === index ? { ...seg, [field]: stamped } : seg));
    void commitSegments(next);
  };

  const addSegment = () => {
    const lastEnd = segments.length > 0 ? segments[segments.length - 1].audio_end : 0;
    const nextStart = Number(Math.max(0, lastEnd).toFixed(2));
    const nextEnd = Number((nextStart + 90).toFixed(2));
    void commitSegments([
      ...segments,
      { audio_start: nextStart, audio_end: nextEnd, video_start: 0.0 },
    ]);
  };

  const removeSegment = (index: number) => {
    const next = segments.filter((_, idx) => idx !== index);
    void commitSegments(next);
  };

  const handleVideoSelectionChange = (nextPath: string) => {
    setSelectedVideoPath(nextPath);
    const matched = availableVideos.find((v) => v.relativePath === nextPath) ?? null;
    onUpdateTrackMediaConfig(track.id, { videoOption: matched });
  };

  const handleReset = async () => {
    const original = track.originalSync.map((s) => ({ ...s }));
    setSegments(original);
    await onSaveSync(track.id, original, true);
    onNotify('info', `Restored original config.yml sync for "${track.title}".`);
  };

  const handleWriteDisk = async () => {
    if (!track.handles?.rootDirHandle || hasErrors) return;
    setIsWritingDisk(true);
    try {
      const yamlText = serializeRootConfigYaml(mergedRootEntries);
      const savedHandle = await writeRootConfigToDisk(
        track.handles.rootDirHandle,
        rootConfigFileName || 'config.yml',
        yamlText,
        rootConfigHandle ?? track.handles.configHandle
      );
      await onSaveSync(track.id, segments, false);
      onRootConfigSaved(mergedRootEntries, savedHandle, track.id, segments);
      onNotify(
        'success',
        `Updated root ${savedHandle.name} (${mergedRootEntries.length} ${mergedRootEntries.length === 1 ? 'track' : 'tracks'}) directly on disk.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Could not write root config.yml to local folder.'
      );
    } finally {
      setIsWritingDisk(false);
    }
  };

  const handleDownload = () => {
    if (hasErrors) return;
    const yamlText = serializeRootConfigYaml(mergedRootEntries);
    downloadConfigYaml(yamlText, rootConfigFileName || 'config.yml');
    onNotify(
      'success',
      `Downloaded unified ${rootConfigFileName || 'config.yml'} (${mergedRootEntries.length} tracks).`
    );
  };

  const canWriteRootDisk = Boolean(track.handles?.rootDirHandle);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      {/* Slide-over drawer */}
      <aside
        aria-label="Sync Segment Editor"
        className="relative z-10 w-full max-w-[460px] h-full bg-[#11141B] border-l border-white/[0.08] flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white tracking-tight truncate">
              Sync &amp; Video Editor
            </h2>
            <p className="text-xs text-slate-400 mt-1 truncate">
              {track.title} <span aria-hidden="true">·</span> {track.anime} ({track.sequence})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sync Editor"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live status notice */}
        <div className="px-6 py-3 border-b border-white/[0.06] bg-[#0D1017] flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">
            {track.isConfiguredInYaml === false
              ? 'Auto-discovered track — save to add into root config.yml.'
              : 'Changes apply immediately & merge into root config.yml.'}
          </span>
          {track.hasCustomSync && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {typeof currentAudioTime === 'number' && (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#161A23] border border-white/[0.07] text-xs">
              <span className="inline-flex items-center gap-2 text-slate-300">
                <Clock className="w-3.5 h-3.5 text-rose-400" />
                <span>Live Audio Clock</span>
              </span>
              <span className="font-mono text-white tabular-nums">
                {formatPreciseTime(currentAudioTime)} ({currentAudioTime.toFixed(2)}s)
              </span>
            </div>
          )}

          {/* Local Video Pairing & Track Tags (for Local Mode) */}
          {track.source === 'local' && (
            <div className="p-4 rounded-xl bg-[#161A23] border border-white/[0.08] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-rose-400" />
                  <span>Linked Opening Video &amp; Tags</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {selectedVideoPath ? 'Video linked' : 'Audio only'}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono text-slate-400">
                  media.video (from root folder)
                </label>
                <select
                  value={selectedVideoPath}
                  onChange={(e) => handleVideoSelectionChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="">None — Audio only</option>
                  {availableVideos.map((vid) => (
                    <option key={vid.relativePath} value={vid.relativePath}>
                      {vid.relativePath}
                    </option>
                  ))}
                  {selectedVideoPath &&
                    !availableVideos.some((v) => v.relativePath === selectedVideoPath) && (
                      <option value={selectedVideoPath}>{selectedVideoPath} (not found)</option>
                    )}
                </select>
                {availableVideos.length === 0 && (
                  <p className="text-[11px] text-slate-500">
                    Place .mp4 / .webm files anywhere inside your media folder and click Rescan.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-slate-400">anime</label>
                  <input
                    type="text"
                    value={animeInput}
                    onChange={(e) => {
                      setAnimeInput(e.target.value);
                      onUpdateTrackMediaConfig(track.id, { anime: e.target.value });
                    }}
                    placeholder="Naruto"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-slate-400">sequence</label>
                  <input
                    type="text"
                    value={sequenceInput}
                    onChange={(e) => {
                      setSequenceInput(e.target.value);
                      onUpdateTrackMediaConfig(track.id, { sequence: e.target.value });
                    }}
                    placeholder="Opening 1"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          )}

          {segments.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-white/10 rounded-xl px-4">
              <p className="text-sm text-slate-300 font-medium">No video sync segments configured</p>
              <p className="text-xs text-slate-500 mt-1">
                Link a video above and add a sync window to morph into the TV opening during
                playback.
              </p>
              <button
                type="button"
                onClick={addSegment}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Sync Segment</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {segments.map((seg, idx) => {
                const err = validationErrors[idx];
                const windowLen = Math.max(0, seg.audio_end - seg.audio_start);
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#161A23] border border-white/[0.08] space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium text-slate-200">
                        Segment {idx + 1}
                        <span className="text-slate-500 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {windowLen.toFixed(2)}s window
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSegment(idx)}
                        aria-label={`Remove segment ${idx + 1}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {(
                      [
                        {
                          field: 'audio_start' as const,
                          label: 'audio_start (sec)',
                          canStamp: true,
                        },
                        {
                          field: 'audio_end' as const,
                          label: 'audio_end (sec)',
                          canStamp: true,
                        },
                        {
                          field: 'video_start' as const,
                          label: 'video_start (sec)',
                          canStamp: false,
                        },
                      ] as const
                    ).map(({ field, label, canStamp }) => (
                      <div key={field} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <label className="font-mono text-slate-300">{label}</label>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-500 tabular-nums">
                              {formatPreciseTime(seg[field])}
                            </span>
                            {canStamp && typeof currentAudioTime === 'number' && (
                              <button
                                type="button"
                                onClick={() => stampCurrentTime(idx, field)}
                                className="text-[11px] font-medium text-rose-400 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Set Now
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => nudgeField(idx, field, -0.05)}
                            className="px-2.5 py-2 rounded-lg bg-[#0D1017] border border-white/[0.08] text-xs font-mono text-slate-300 hover:text-white hover:border-white/20 transition-colors tabular-nums cursor-pointer"
                          >
                            -0.05
                          </button>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            value={seg[field]}
                            onChange={(e) => updateField(idx, field, e.target.value)}
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0A0C10] border border-white/[0.1] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-rose-500"
                          />
                          <button
                            type="button"
                            onClick={() => nudgeField(idx, field, 0.05)}
                            className="px-2.5 py-2 rounded-lg bg-[#0D1017] border border-white/[0.08] text-xs font-mono text-slate-300 hover:text-white hover:border-white/20 transition-colors tabular-nums cursor-pointer"
                          >
                            +0.05
                          </button>
                        </div>
                      </div>
                    ))}

                    {err && (
                      <p className="text-xs text-rose-400 font-medium" role="alert">
                        {err}
                      </p>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addSegment}
                className="w-full py-2.5 rounded-lg border border-dashed border-white/15 hover:border-white/30 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Segment</span>
              </button>
            </div>
          )}

          {/* YAML Preview toggle (Track Entry vs Full Root config.yml) */}
          <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setYamlPreviewMode((m) => (m === 'track' ? 'none' : 'track'))
                }
                className={`text-xs font-medium transition-colors cursor-pointer ${
                  yamlPreviewMode === 'track' ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                {yamlPreviewMode === 'track' ? 'Hide track YAML' : 'Preview track entry'}
              </button>
              <span className="text-slate-600 text-xs" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  setYamlPreviewMode((m) => (m === 'root' ? 'none' : 'root'))
                }
                className={`text-xs font-medium transition-colors cursor-pointer ${
                  yamlPreviewMode === 'root' ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                {yamlPreviewMode === 'root'
                  ? 'Hide root config.yml'
                  : `Preview root ${rootConfigFileName} (${mergedRootEntries.length})`}
              </button>
            </div>
            {yamlPreviewMode !== 'none' && (
              <pre className="p-3.5 rounded-lg bg-[#0A0C10] border border-white/[0.08] text-xs font-mono text-slate-300 overflow-x-auto max-h-60 leading-relaxed">
                {yamlPreview}
              </pre>
            )}
          </div>
        </div>

        {/* Footer Actions: Direct Unified Root Write + Download */}
        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#0D1017] flex flex-col gap-2.5">
          {canWriteRootDisk ? (
            <button
              type="button"
              disabled={hasErrors || isWritingDisk}
              onClick={handleWriteDisk}
              className="w-full py-2.5 px-4 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <HardDriveUpload className="w-4 h-4" />
              <span>
                {isWritingDisk
                  ? 'Writing to Root Folder...'
                  : rootConfigHandle
                    ? `Write to Root ${rootConfigFileName}`
                    : `Create & Write Root ${rootConfigFileName}`}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Saved in browser IndexedDB. Mount a local folder to write directly to disk.</span>
            </div>
          )}

          <button
            type="button"
            disabled={hasErrors}
            onClick={handleDownload}
            className="w-full py-2.5 px-4 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Unified {rootConfigFileName}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
