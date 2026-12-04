import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Maximize2,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TrackRecord } from '../types';
import { formatTime } from '../utils/storage';

interface MiniPlayerBarProps {
  variant?: 'desktop' | 'mobile' | 'both';
  track: TrackRecord;
  queueSourceLabel: string;
  isPlaying: boolean;
  isShuffle: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onExpandPlayer: () => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  variant = 'both',
  track,
  queueSourceLabel,
  isPlaying,
  isShuffle,
  currentTime,
  duration,
  volume,
  isMuted,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onVolumeChange,
  onToggleMute,
  onExpandPlayer,
}) => {
  const isScrubbingRef = useRef(false);
  const scrubDraftRef = useRef<number | null>(null);
  const [scrubTime, setScrubTime] = useState<number | null>(null);

  const commitScrub = useCallback(() => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    const finalTarget = scrubDraftRef.current;
    scrubDraftRef.current = null;
    setScrubTime(null);
    if (finalTarget !== null) {
      onSeek(finalTarget);
    }
  }, [onSeek]);

  useEffect(() => {
    const onGlobalUp = () => {
      if (isScrubbingRef.current) {
        commitScrub();
      }
    };
    window.addEventListener('pointerup', onGlobalUp);
    window.addEventListener('pointercancel', onGlobalUp);
    return () => {
      window.removeEventListener('pointerup', onGlobalUp);
      window.removeEventListener('pointercancel', onGlobalUp);
    };
  }, [commitScrub]);

  const displayTime = scrubTime ?? currentTime;
  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  const showDesktop = variant === 'desktop' || variant === 'both';
  const showMobile = variant === 'mobile' || variant === 'both';

  return (
    <>
      {/* DESKTOP SPOTIFY-STYLE DOCKED MINI-PLAYER BAR (lg+) */}
      {showDesktop && (
      <div className="hidden lg:flex fixed bottom-0 left-0 right-0 z-40 h-[78px] bg-[#11141B]/95 backdrop-blur-md border-t border-white/[0.08] px-6 items-center justify-between gap-6">
        {/* Left: Cover + Track Info (Click to open full-screen Karaoke Stage) */}
        <button
          type="button"
          onClick={onExpandPlayer}
          className="flex items-center gap-3.5 min-w-0 w-[290px] text-left group cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#181D29] ring-1 ring-white/10 shrink-0">
            {track.coverUrl ? (
              <img
                src={track.coverUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Disc3 className="w-5 h-5 text-slate-500" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate group-hover:text-rose-300 transition-colors">
              {track.title}
            </p>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {track.artist} · {track.anime}
            </p>
          </div>
        </button>

        {/* Center: Transport + Interactive Scrubber */}
        <div className="flex-1 max-w-[540px] flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={isShuffle}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                isShuffle ? 'text-rose-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="p-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-white text-[#0A0C10] hover:scale-105 active:scale-95 flex items-center justify-center transition-transform cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="p-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="font-mono text-[11px] text-slate-400 tabular-nums w-9 text-right">
              {formatTime(displayTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full bg-rose-500 rounded-full"
                />
              </div>
              <input
                type="range"
                aria-label="Seek track position"
                min={0}
                max={duration || 100}
                step={0.1}
                value={displayTime}
                onPointerDown={() => {
                  isScrubbingRef.current = true;
                  scrubDraftRef.current = null;
                  setScrubTime(currentTime);
                }}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (isScrubbingRef.current) {
                    scrubDraftRef.current = next;
                    setScrubTime(next);
                  } else {
                    onSeek(next);
                  }
                }}
                onPointerUp={commitScrub}
                onPointerCancel={commitScrub}
                className={`studio-range absolute inset-0 w-full h-full ${
                  scrubTime !== null ? 'opacity-100' : 'opacity-0 hover:opacity-100 focus:opacity-100'
                }`}
              />
            </div>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums w-9">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: Queue Context + Expand Karaoke Stage + Volume */}
        <div className="flex items-center justify-end gap-4 w-[290px] shrink-0">
          <div className="flex items-center gap-2 w-24">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                  className="h-full bg-white/80 rounded-full"
                />
              </div>
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="studio-range absolute inset-0 w-full h-full"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onExpandPlayer}
            title={`Playing from: ${queueSourceLabel}`}
            className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Karaoke</span>
          </button>
        </div>
      </div>
      )}

      {/* MOBILE POWERAMP-STYLE FLOATING MINI-PLAYER STRIP (< lg) */}
      {showMobile && (
      <div className="lg:hidden relative bg-[#161B26]/95 backdrop-blur-md border-t border-white/[0.1] overflow-hidden">
        {/* Ultra-clean 2px top progress edge (signature Poweramp look) */}
        <div className="h-[2px] w-full bg-white/10">
          <div style={{ width: `${progressPct}%` }} className="h-full bg-rose-500" />
        </div>

        <div className="h-[54px] px-3 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExpandPlayer}
            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-md overflow-hidden bg-[#1D2332] ring-1 ring-white/10 shrink-0">
              {track.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Disc3 className="w-4 h-4 text-slate-500" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{track.title}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {track.artist} · {queueSourceLabel}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white active:scale-95 transition-transform cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-300 hover:text-white active:scale-95 transition-transform cursor-pointer"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
      </div>
      )}
    </>
  );
};
