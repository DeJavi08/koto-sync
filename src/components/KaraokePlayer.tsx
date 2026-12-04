import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FastForward,
  ListPlus,
  Pause,
  Play,
  Rewind,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  LyricLayerVisibility,
  LyricLine,
  LyricWord,
  SyncSegment,
  TrackRecord,
} from '../types';
import { findActiveLyricIndex } from '../utils/parseLrc';
import { formatTime } from '../utils/storage';
import { MediaStage } from './MediaStage';

interface KaraokePlayerProps {
  track: TrackRecord;
  queueSourceLabel: string;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isPlaying: boolean;
  isShuffle: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  settings: AppSettings;
  onTogglePlay: () => void;
  onSeek: (targetSec: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onMinimize: () => void;
  onOpenSyncEditor: (track: TrackRecord) => void;
  onOpenAddToPlaylist: (track: TrackRecord) => void;
}

function findActiveSyncSegment(sync: SyncSegment[], currentTime: number): SyncSegment | null {
  for (const seg of sync) {
    if (currentTime >= seg.audio_start && currentTime <= seg.audio_end) {
      return seg;
    }
  }
  return null;
}

function findUpcomingSyncSegment(
  sync: SyncSegment[],
  currentTime: number,
  leadSeconds = 3.0
): SyncSegment | null {
  for (const seg of sync) {
    const delta = seg.audio_start - currentTime;
    if (delta > 0 && delta <= leadSeconds) {
      return seg;
    }
  }
  return null;
}

function clampVideoTarget(video: HTMLVideoElement, rawSec: number): number {
  const nonNegative = Math.max(0, rawSec);
  if (Number.isFinite(video.duration) && video.duration > 0.1) {
    return Math.min(nonNegative, Math.max(0, video.duration - 0.05));
  }
  return nonNegative;
}

/**
 * Computes a compact string signature for the active line's syllable highlight states
 * so React only re-renders the active lyric row on actual syllable boundaries (0 renders between words).
 */
function computeWordStateSignature(line: LyricLine | undefined, currentMs: number): string {
  if (!line) return '';
  const encodeLayer = (words?: LyricWord[]) => {
    if (!words || words.length === 0) return '';
    let currentIdx = -1;
    let sungCount = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (currentMs >= w.endTimeMs) {
        sungCount++;
      } else if (currentMs >= w.timeMs) {
        currentIdx = i;
      }
    }
    return `${currentIdx}:${sungCount}`;
  };

  return `${encodeLayer(line.originalWords)}|${encodeLayer(line.romanizedWords)}|${encodeLayer(line.translatedWords)}`;
}

/**
 * Pre-blurs the track cover art ONCE onto a tiny 96×96 offscreen canvas bitmap
 * instead of running a live full-screen CSS `blur-3xl scale-150` GPU pass every frame.
 */
const AmbientBackdrop: React.FC<{ coverUrl: string | null }> = React.memo(({ coverUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasPainted, setHasPainted] = useState(false);

  useEffect(() => {
    setHasPainted(false);
    if (!coverUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = 96;
      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);

      // Draw slightly overscaled with a single one-time Gaussian blur pass
      ctx.save();
      ctx.filter = 'blur(12px) brightness(0.55) saturate(1.15)';
      ctx.drawImage(img, -16, -16, size + 32, size + 32);
      ctx.restore();
      setHasPainted(true);
    };

    img.onerror = () => {
      if (!cancelled) setHasPainted(false);
    };

    img.src = coverUrl;
    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none [contain:strict]">
      <div className="w-full h-full bg-gradient-to-br from-[#1B1F2E] via-[#0E1118] to-[#07080B]" />
      {coverUrl && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover scale-105 transition-opacity duration-500 ${
            hasPainted ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-br from-[#07080B]/70 via-[#07080B]/55 to-[#07080B]/88" />
    </div>
  );
});

function renderWordTimedText(
  plainText: string,
  words: LyricWord[] | undefined,
  isActive: boolean,
  currentMs: number,
  isPrimaryLayer: boolean
): React.ReactNode {
  if (!isActive || !words || words.length === 0) {
    return plainText;
  }

  return words.map((word, idx) => {
    if (word.text.trim().length === 0) {
      return <React.Fragment key={idx}>{word.text}</React.Fragment>;
    }

    const isCurrent = currentMs >= word.timeMs && currentMs < word.endTimeMs;
    const isSung = currentMs >= word.endTimeMs;

    let stateClass: string;
    if (isCurrent) {
      stateClass = isPrimaryLayer
        ? 'text-white [text-shadow:0_0_16px_rgba(255,255,255,0.65)]'
        : 'text-white [text-shadow:0_0_10px_rgba(255,255,255,0.5)]';
    } else if (isSung) {
      stateClass = isPrimaryLayer ? 'text-white/95' : 'text-white/85';
    } else {
      stateClass = isPrimaryLayer ? 'text-white/35' : 'text-white/30';
    }

    return (
      <span key={idx} className={`transition-[color,text-shadow] duration-75 ${stateClass}`}>
        {word.text}
      </span>
    );
  });
}

interface LyricLineRowProps {
  line: LyricLine;
  index: number;
  isActive: boolean;
  activeCurrentMs: number;
  layers: LyricLayerVisibility;
  setRowRef: (index: number, el: HTMLButtonElement | null) => void;
  onLineClick: (timeSec: number) => void;
}

/**
 * Memoized zero-reflow lyric row:
 * - Uniform font size across inactive and active states (zero DOM layout reflow on line change!).
 * - Active emphasis uses strictly GPU compositor properties (`opacity` + `transform: scale`).
 * - Inactive rows never receive live time props, so only the active row updates on syllable ticks.
 */
const LyricLineRow: React.FC<LyricLineRowProps> = React.memo(
  ({ line, index, isActive, activeCurrentMs, layers, setRowRef, onLineClick }) => {
    const showOriginal = layers.original && Boolean(line.original);
    const showRomanized = layers.romanized && Boolean(line.romanized);
    const showTranslated = layers.translated && Boolean(line.translated);

    const nothingVisible = !showOriginal && !showRomanized && !showTranslated;
    const promoteOriginalToPrimary = showOriginal && !showRomanized;

    return (
      <button
        ref={(el) => setRowRef(index, el)}
        type="button"
        onClick={() => onLineClick(line.timeSec)}
        className={`group block w-full text-left rounded-xl px-4 py-2.5 -mx-4 origin-left transition-[opacity,transform] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          isActive
            ? 'opacity-100 scale-[1.03]'
            : 'opacity-30 scale-100 hover:opacity-75 hover:bg-white/[0.04]'
        }`}
      >
        <div className="space-y-1.5">
          {showOriginal && line.original && (
            <p
              className={
                promoteOriginalToPrimary
                  ? 'font-display font-bold tracking-tight leading-snug text-xl sm:text-2xl lg:text-[28px] text-white'
                  : 'font-medium tracking-wide leading-snug text-sm sm:text-base text-white/75'
              }
            >
              {renderWordTimedText(
                line.original,
                line.originalWords,
                isActive,
                activeCurrentMs,
                promoteOriginalToPrimary
              )}
            </p>
          )}

          {showRomanized && line.romanized && (
            <p className="font-display font-bold tracking-tight leading-snug text-xl sm:text-2xl lg:text-[28px] text-white">
              {renderWordTimedText(
                line.romanized,
                line.romanizedWords,
                isActive,
                activeCurrentMs,
                true
              )}
            </p>
          )}

          {showTranslated && line.translated && (
            <p className="italic leading-relaxed text-base sm:text-lg text-white/75">
              {renderWordTimedText(
                line.translated,
                line.translatedWords,
                isActive,
                activeCurrentMs,
                false
              )}
            </p>
          )}

          {nothingVisible && (
            <p className="text-base text-white/40 italic">
              {line.original || line.romanized || line.translated}
            </p>
          )}
        </div>
      </button>
    );
  }
);

export const KaraokePlayer: React.FC<KaraokePlayerProps> = ({
  track,
  queueSourceLabel,
  audioRef,
  isPlaying,
  isShuffle,
  currentTime,
  duration,
  volume,
  isMuted,
  isLoadingAudio,
  audioError,
  settings,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onToggleShuffle,
  onVolumeChange,
  onToggleMute,
  onMinimize,
  onOpenSyncEditor,
  onOpenAddToPlaylist,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const rangeInputRef = useRef<HTMLInputElement | null>(null);
  const manualScrollTimeoutRef = useRef<number | null>(null);

  // Adaptive AV1-friendly Video Sync Engine refs (zero re-renders during 60fps loop)
  const preSeekedSegmentKeyRef = useRef<string | null>(null);
  const lastHardSeekAtRef = useRef<number>(0);
  const hasInitialVideoSyncRef = useRef<boolean>(false);
  const isScrubbingRef = useRef<boolean>(false);
  const scrubDraftRef = useRef<number | null>(null);

  // Event-driven state tracking refs
  const activeLineIdxRef = useRef<number>(-1);
  const activeWordSigRef = useRef<string>('');
  const displaySecondRef = useRef<number>(Math.floor(currentTime));
  const activeSegKeyRef = useRef<string | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoAspectRatio, setVideoAspectRatio] = useState<number>(track.demoVideoAspect ?? 16 / 9);
  const [isUserScrollingLyrics, setIsUserScrollingLyrics] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [layers, setLayers] = useState<LyricLayerVisibility>({ ...settings.defaultLayers });

  // Granular event-driven playback states (only update on real transitions, never blindly at 60Hz)
  const [displaySecond, setDisplaySecond] = useState<number>(() => Math.floor(currentTime));
  const [activeSegment, setActiveSegment] = useState<SyncSegment | null>(() =>
    findActiveSyncSegment(track.sync, audioRef.current?.currentTime ?? currentTime)
  );
  const [activeLyricIndex, setActiveLyricIndex] = useState<number>(() =>
    findActiveLyricIndex(track.parsedLrc.lines, audioRef.current?.currentTime ?? currentTime)
  );
  const [activeWordMs, setActiveWordMs] = useState<number>(
    () => (audioRef.current?.currentTime ?? currentTime) * 1000
  );

  useEffect(() => {
    setLayers({ ...settings.defaultLayers });
  }, [settings.defaultLayers]);

  const syncRef = useRef<SyncSegment[]>(track.sync);
  useEffect(() => {
    syncRef.current = track.sync;
  }, [track.sync]);

  const lyricsLinesRef = useRef<LyricLine[]>(track.parsedLrc.lines);
  useEffect(() => {
    lyricsLinesRef.current = track.parsedLrc.lines;
  }, [track.parsedLrc.lines]);

  const durationRef = useRef<number>(duration);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  // Load local .mp4 video ObjectURL strictly while full-screen KaraokePlayer is open, revoking cleanly
  useEffect(() => {
    let cancelled = false;
    let createdVideoUrl: string | null = null;

    setVideoAspectRatio(track.demoVideoAspect ?? 16 / 9);
    preSeekedSegmentKeyRef.current = null;
    lastHardSeekAtRef.current = 0;
    hasInitialVideoSyncRef.current = false;
    activeLineIdxRef.current = -1;
    activeWordSigRef.current = '';
    activeSegKeyRef.current = null;
    displaySecondRef.current = 0;
    setDisplaySecond(0);
    setActiveSegment(null);
    setActiveLyricIndex(-1);
    lineRefs.current = [];

    const loadVideo = async () => {
      if (track.source !== 'local' || !track.handles?.videoHandle) {
        setVideoUrl(null);
        return;
      }
      try {
        const videoFile = await track.handles.videoHandle.getFile();
        createdVideoUrl = URL.createObjectURL(videoFile);
        if (cancelled) {
          URL.revokeObjectURL(createdVideoUrl);
          return;
        }
        setVideoUrl(createdVideoUrl);
      } catch (err) {
        console.warn('Could not load local video handle:', err);
        if (!cancelled) setVideoUrl(null);
      }
    };

    void loadVideo();

    return () => {
      cancelled = true;
      if (videoRef.current) {
        videoRef.current.pause();
      }
      if (createdVideoUrl) {
        URL.revokeObjectURL(createdVideoUrl);
      }
      setVideoUrl(null);
    };
  }, [track.id, track.source, track.handles, track.demoVideoAspect]);

  /**
   * Executes ONE clean, duration-clamped video seek on explicit user seek commits
   * (slider release, ±5s skip, Jump OP Sync, lyric line click, or mid-song mount).
   * Never blocks audio; any post-seek AV1 decode latency is smoothly caught up at up to 2.0x.
   */
  const syncVideoExplicitly = useCallback(
    (targetAudioSec: number) => {
      const video = videoRef.current;
      const audio = audioRef.current;
      if (!video || video.readyState < 1) return;

      const now = performance.now();
      const seg = findActiveSyncSegment(syncRef.current, targetAudioSec);

      if (seg) {
        const rawTarget = Math.max(0, targetAudioSec - seg.audio_start + seg.video_start);
        const hasFiniteDur = Number.isFinite(video.duration) && video.duration > 0.1;

        if (hasFiniteDur && rawTarget >= video.duration - 0.05) {
          if (!video.paused) video.pause();
          if (video.playbackRate !== 1) video.playbackRate = 1;
          return;
        }

        // Small forward decode compensation (~100ms) while playing
        const decodeLead = audio && !audio.paused ? 0.1 : 0;
        const clampedTarget = clampVideoTarget(video, rawTarget + decodeLead);

        try {
          if (video.playbackRate !== 1) video.playbackRate = 1;
          video.currentTime = clampedTarget;
          lastHardSeekAtRef.current = now;
          preSeekedSegmentKeyRef.current = null;
        } catch {
          // Ignore transient seek before metadata ready
        }

        if (audio && audio.paused && !video.paused) {
          video.pause();
        }
      } else {
        if (!video.paused) video.pause();
        if (video.playbackRate !== 1) video.playbackRate = 1;

        const upcoming = findUpcomingSyncSegment(syncRef.current, targetAudioSec, 3.0);
        if (upcoming && !video.seeking) {
          const segKey = `${upcoming.audio_start}:${upcoming.video_start}`;
          const clampedStart = clampVideoTarget(video, upcoming.video_start);
          try {
            video.currentTime = clampedStart;
            preSeekedSegmentKeyRef.current = segKey;
            lastHardSeekAtRef.current = now;
          } catch {
            // Ignore until metadata ready
          }
        }
      }
    },
    [audioRef]
  );

  // Immediately align video on initial load / mid-song mount once metadata/canplay arrives
  const handleVideoReady = useCallback(() => {
    if (hasInitialVideoSyncRef.current) return;
    const audio = audioRef.current;
    const video = videoRef.current;
    if (!audio || !video || video.readyState < 1) return;
    hasInitialVideoSyncRef.current = true;
    syncVideoExplicitly(audio.currentTime);
  }, [audioRef, syncVideoExplicitly]);

  // Resume playback seamlessly once keyframe seek finishes; Tier 2 will smoothly glide any drift
  const handleVideoSeeked = useCallback(() => {
    const audio = audioRef.current;
    const video = videoRef.current;
    if (!audio || !video) return;

    const activeSeg = findActiveSyncSegment(syncRef.current, audio.currentTime);
    if (activeSeg) {
      const rawExpected = Math.max(
        0,
        audio.currentTime - activeSeg.audio_start + activeSeg.video_start
      );
      const hasFiniteDur = Number.isFinite(video.duration) && video.duration > 0.1;
      const pastEnd = hasFiniteDur && rawExpected >= video.duration - 0.05;

      if (!audio.paused && video.paused && !pastEnd) {
        void video.play().catch(() => {});
      } else if ((audio.paused || pastEnd) && !video.paused) {
        video.pause();
      }
    } else if (!video.paused) {
      video.pause();
    }

    // Protect the finished seek from immediate re-seeking so Tier 2 (up to 2x catch-up) takes over
    lastHardSeekAtRef.current = performance.now();
  }, [audioRef]);

  /**
   * Unified Zero-Re-Render 60fps Engine:
   * 1. Drives timeline bar fill via GPU `transform: scaleX()` (0 React renders).
   * 2. Emits React state ONLY when whole second, sync segment, lyric line, or active syllable changes.
   * 3. Drives AV1/long-GOP friendly Video Sync Engine:
   *    - Never interrupts `video.seeking` or active scrubbing.
   *    - Tier 1 (|drift| <= 0.045s): locked at 1.0x.
   *    - Tier 2 (0.045s < |drift| <= 4.0s): smooth playbackRate catch-up [0.55x .. 2.0x] (no re-seek!).
   *    - Tier 3 (|drift| > 4.5s & cooldown > 3000ms): guarded emergency hard resync.
   */
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const audio = audioRef.current;
      const video = videoRef.current;

      if (audio) {
        const t = audio.currentTime;
        const tMs = t * 1000;
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : durationRef.current;

        // 1. Direct DOM timeline progress bar update (zero React reconciliation)
        if (!isScrubbingRef.current) {
          const pct = dur > 0 ? Math.min(1, Math.max(0, t / dur)) : 0;
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = `scaleX(${pct})`;
          }
          if (rangeInputRef.current) {
            rangeInputRef.current.value = String(t);
          }

          const wholeSec = Math.floor(t);
          if (wholeSec !== displaySecondRef.current) {
            displaySecondRef.current = wholeSec;
            setDisplaySecond(wholeSec);
          }
        }

        // 2. Event-driven active sync segment transition
        const activeSeg = findActiveSyncSegment(syncRef.current, t);
        const segKey = activeSeg
          ? `${activeSeg.audio_start}:${activeSeg.audio_end}:${activeSeg.video_start}`
          : null;
        if (segKey !== activeSegKeyRef.current) {
          activeSegKeyRef.current = segKey;
          setActiveSegment(activeSeg);
        }

        // 3. Event-driven lyric line & syllable updates (0 renders between syllables!)
        const lines = lyricsLinesRef.current;
        const nextLineIdx = findActiveLyricIndex(lines, t);
        if (nextLineIdx !== activeLineIdxRef.current) {
          activeLineIdxRef.current = nextLineIdx;
          const nextSig = computeWordStateSignature(lines[nextLineIdx], tMs);
          activeWordSigRef.current = nextSig;
          setActiveLyricIndex(nextLineIdx);
          setActiveWordMs(tMs);
        } else if (nextLineIdx >= 0) {
          const nextSig = computeWordStateSignature(lines[nextLineIdx], tMs);
          if (nextSig !== activeWordSigRef.current) {
            activeWordSigRef.current = nextSig;
            setActiveWordMs(tMs);
          }
        }

        // 4. Adaptive AV1-Friendly Video Sync Engine
        if (video && video.readyState >= 1 && !isScrubbingRef.current) {
          const now = performance.now();

          if (activeSeg) {
            const rawExpected = Math.max(0, t - activeSeg.audio_start + activeSeg.video_start);
            const hasFiniteDur = Number.isFinite(video.duration) && video.duration > 0.1;

            if (hasFiniteDur && rawExpected >= video.duration - 0.05) {
              if (!video.paused) video.pause();
              if (video.playbackRate !== 1) video.playbackRate = 1;
            } else if (!video.seeking) {
              const expectedVideoTime = clampVideoTarget(video, rawExpected);
              const signedDrift = expectedVideoTime - video.currentTime;
              const absDrift = Math.abs(signedDrift);

              if (audio.paused) {
                if (!video.paused) video.pause();
                if (video.playbackRate !== 1) video.playbackRate = 1;
                if (absDrift > 0.08 && now - lastHardSeekAtRef.current > 320) {
                  try {
                    video.currentTime = expectedVideoTime;
                    lastHardSeekAtRef.current = now;
                  } catch {
                    // Ignore transient seek error
                  }
                }
              } else {
                if (video.paused && video.readyState >= 2) {
                  void video.play().catch(() => {});
                }

                if (absDrift <= 0.045) {
                  // Tier 1: Deadband — frame-locked
                  if (video.playbackRate !== 1) {
                    video.playbackRate = 1;
                  }
                } else if (absDrift <= 4.0) {
                  // Tier 2: Smooth catch-up up to 2.0x (absorbs long-GOP AV1 decode latency with zero re-seek!)
                  const targetRate =
                    signedDrift > 0
                      ? Math.min(2.0, 1 + signedDrift * 0.75)
                      : Math.max(0.55, 1 + signedDrift * 0.6);
                  if (Math.abs(video.playbackRate - targetRate) > 0.015) {
                    try {
                      video.playbackRate = targetRate;
                    } catch {
                      // Ignore unsupported playbackRate edge
                    }
                  }
                } else if (absDrift > 4.5 && now - lastHardSeekAtRef.current > 3000) {
                  // Tier 3: Guarded emergency hard resync (3s cooldown prevents seek-decode loops)
                  try {
                    if (video.playbackRate !== 1) video.playbackRate = 1;
                    video.currentTime = clampVideoTarget(video, rawExpected + 0.15);
                    lastHardSeekAtRef.current = now;
                  } catch {
                    // Ignore transient seek before ready
                  }
                }
              }
            }
          } else {
            if (!video.paused) {
              video.pause();
            }
            if (video.playbackRate !== 1) {
              video.playbackRate = 1;
            }

            if (!video.seeking) {
              const upcoming = findUpcomingSyncSegment(syncRef.current, t, 3.0);
              if (upcoming) {
                const upKey = `${upcoming.audio_start}:${upcoming.video_start}`;
                const targetStart = clampVideoTarget(video, upcoming.video_start);
                if (
                  (preSeekedSegmentKeyRef.current !== upKey ||
                    Math.abs(video.currentTime - targetStart) > 0.3) &&
                  now - lastHardSeekAtRef.current > 600
                ) {
                  try {
                    video.currentTime = targetStart;
                    preSeekedSegmentKeyRef.current = upKey;
                    lastHardSeekAtRef.current = now;
                  } catch {
                    // Ignore until metadata ready
                  }
                }
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioRef]);

  const seekAndSyncVideo = useCallback(
    (targetSec: number) => {
      onSeek(targetSec);
      const clamped = Math.max(0, Math.min(durationRef.current || targetSec, targetSec));
      const dur = durationRef.current;
      if (progressFillRef.current && dur > 0) {
        progressFillRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, clamped / dur))})`;
      }
      if (rangeInputRef.current) {
        rangeInputRef.current.value = String(clamped);
      }
      displaySecondRef.current = Math.floor(clamped);
      setDisplaySecond(Math.floor(clamped));
      syncVideoExplicitly(clamped);
    },
    [onSeek, syncVideoExplicitly]
  );

  // Commit scrubbed slider target on pointer/touch release (including release outside the slider)
  const commitScrub = useCallback(() => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    const finalTarget = scrubDraftRef.current;
    scrubDraftRef.current = null;
    setScrubTime(null);
    if (finalTarget !== null) {
      seekAndSyncVideo(finalTarget);
    }
  }, [seekAndSyncVideo]);

  useEffect(() => {
    const handleGlobalRelease = () => {
      if (isScrubbingRef.current) {
        commitScrub();
      }
    };
    window.addEventListener('pointerup', handleGlobalRelease);
    window.addEventListener('pointercancel', handleGlobalRelease);
    return () => {
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
    };
  }, [commitScrub]);

  const handleScrubStart = () => {
    const liveTime = audioRef.current?.currentTime ?? displaySecond;
    isScrubbingRef.current = true;
    scrubDraftRef.current = null;
    setScrubTime(liveTime);
  };

  const handleScrubChange = (nextSec: number) => {
    if (isScrubbingRef.current) {
      scrubDraftRef.current = nextSec;
      setScrubTime(nextSec);
      const dur = durationRef.current;
      if (progressFillRef.current && dur > 0) {
        progressFillRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, nextSec / dur))})`;
      }
    } else {
      seekAndSyncVideo(nextSec);
    }
  };

  const isSyncActive = Boolean(activeSegment && track.hasVideo);

  // Container-scoped smooth scroll centering (avoids cross-tree scrollIntoView layout walks)
  useEffect(() => {
    if (activeLyricIndex < 0 || isUserScrollingLyrics) return;
    const container = lyricsScrollRef.current;
    const el = lineRefs.current[activeLyricIndex];
    if (container && el) {
      const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    }
  }, [activeLyricIndex, isUserScrollingLyrics]);

  const handleManualLyricsScroll = useCallback(() => {
    setIsUserScrollingLyrics(true);
    if (manualScrollTimeoutRef.current !== null) {
      window.clearTimeout(manualScrollTimeoutRef.current);
    }
    manualScrollTimeoutRef.current = window.setTimeout(() => {
      setIsUserScrollingLyrics(false);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (manualScrollTimeoutRef.current !== null) {
        window.clearTimeout(manualScrollTimeoutRef.current);
      }
    };
  }, []);

  const setRowRef = useCallback((index: number, el: HTMLButtonElement | null) => {
    lineRefs.current[index] = el;
  }, []);

  const handleLyricClick = useCallback(
    (timeSec: number) => {
      setIsUserScrollingLyrics(false);
      seekAndSyncVideo(timeSec);
      if (audioRef.current?.paused) {
        onTogglePlay();
      }
    },
    [seekAndSyncVideo, audioRef, onTogglePlay]
  );

  // Global keyboard shortcuts: Space (Play/Pause), ArrowLeft/ArrowRight (±5s)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekAndSyncVideo((audioRef.current?.currentTime ?? 0) - 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekAndSyncVideo((audioRef.current?.currentTime ?? 0) + 5);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onTogglePlay, audioRef, seekAndSyncVideo]);

  const handleVideoMetadataLoaded = useCallback((w: number, h: number) => {
    if (w > 0 && h > 0) {
      setVideoAspectRatio(w / h);
    }
  }, []);

  const toggleLayer = (key: keyof LyricLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const shownTime = scrubTime ?? displaySecond;
  const initialProgressFraction =
    duration > 0 ? Math.min(1, Math.max(0, shownTime / duration)) : 0;
  const firstSyncSegment = track.sync[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#07080B] text-white flex flex-col select-none">
      {/* Pre-Blurred Offscreen-Cached Ambient Cover Art Background (0ms/frame GPU blur) */}
      <AmbientBackdrop coverUrl={track.coverUrl} />

      {/* Top Navigation & Lyric Layer Toggles */}
      <header className="relative z-20 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3 shrink-0 border-b border-white/[0.07]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onMinimize}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white/85 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
            <span>Library</span>
          </button>
          <div className="hidden md:flex items-center gap-2 text-xs text-white/55 truncate">
            <span className="truncate">{queueSourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{track.sequence}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono whitespace-nowrap">{track.format}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenAddToPlaylist(track)}
            aria-label="Add to playlist"
            title="Add to playlist"
            className="min-h-[38px] min-w-[38px] sm:px-3 rounded-lg text-xs font-medium text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ListPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Playlist</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSyncEditor(track)}
            aria-label="Sync Editor"
            title="Sync Editor"
            className="min-h-[38px] min-w-[38px] sm:px-3 rounded-lg text-xs font-medium text-white/80 hover:text-white bg-white/[0.07] hover:bg-white/[0.13] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync Editor</span>
          </button>

          {/* Segmented Lyric Layer Toggles (language-agnostic) */}
          <div
            role="group"
            aria-label="Lyric layers"
            className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-black/40 border border-white/[0.08]"
          >
            {(
              [
                {
                  key: 'original' as const,
                  label: 'Original',
                  short: 'Orig',
                  available: track.parsedLrc.hasOriginal,
                },
                {
                  key: 'romanized' as const,
                  label: 'Romanized',
                  short: 'Rom',
                  available: track.parsedLrc.hasRomanized,
                },
                {
                  key: 'translated' as const,
                  label: 'Translated',
                  short: 'Trans',
                  available: track.parsedLrc.hasTranslated,
                },
              ] as const
            ).map(({ key, label, short, available }) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleLayer(key)}
                  aria-pressed={active}
                  title={available ? `Toggle ${label} layer` : `No ${label} lines in this track`}
                  className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0A0C10]'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  } ${!available ? 'opacity-45' : ''}`}
                >
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Split-Screen Apple Music Layout (Desktop 45/55, Mobile clean vertical stack) */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        {/* LEFT PANEL (45%) */}
        <section className="w-full lg:w-[45%] flex flex-col items-center justify-center px-5 sm:px-6 lg:px-10 py-5 lg:py-6 shrink-0">
          <div className="w-full max-w-[580px] flex flex-col items-center">
            <MediaStage
              track={track}
              audioRef={audioRef}
              videoRef={videoRef}
              videoUrl={videoUrl}
              activeSegment={activeSegment}
              isSyncActive={isSyncActive}
              isPlaying={isPlaying}
              videoAspectRatio={videoAspectRatio}
              morphDurationMs={settings.morphDurationMs}
              onVideoMetadataLoaded={handleVideoMetadataLoaded}
              onVideoReady={handleVideoReady}
              onVideoSeeked={handleVideoSeeked}
            />

            {/* Track Info & Transport Controls */}
            <div className="w-full max-w-[460px] mt-6">
              <div className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                    {track.title}
                  </h1>
                  <p className="text-sm text-white/65 mt-1 truncate">
                    {track.artist}
                    <span className="mx-1.5 text-white/35" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-white/50">{track.anime}</span>
                  </p>
                </div>

                {firstSyncSegment && track.hasVideo && (
                  <button
                    type="button"
                    onClick={() => {
                      const jumpTarget = isSyncActive
                        ? Math.max(0, firstSyncSegment.audio_start - 3)
                        : firstSyncSegment.audio_start;
                      seekAndSyncVideo(jumpTarget);
                      if (!isPlaying) onTogglePlay();
                    }}
                    className="px-2.5 py-1.5 rounded-md text-[11px] font-mono text-white/80 hover:text-white bg-white/[0.08] hover:bg-white/[0.15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSyncActive ? 'Pre-Sync' : 'Jump OP Sync'}
                  </button>
                )}
              </div>

              {audioError && (
                <p className="mt-3 text-xs text-rose-400" role="alert">
                  {audioError}
                </p>
              )}

              {/* Interactive Timeline Scrubber with Direct GPU scaleX Progress Fill */}
              <div className="mt-5">
                <div className="relative h-6 flex items-center">
                  <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden relative">
                    {duration > 0 &&
                      track.sync.map((seg, idx) => {
                        const leftPct = Math.min(100, (seg.audio_start / duration) * 100);
                        const widthPct = Math.min(
                          100 - leftPct,
                          ((seg.audio_end - seg.audio_start) / duration) * 100
                        );
                        return (
                          <div
                            key={idx}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className="absolute top-0 bottom-0 bg-rose-400/35"
                            title={`TV Opening Sync: ${formatTime(seg.audio_start)} – ${formatTime(
                              seg.audio_end
                            )}`}
                          />
                        );
                      })}
                    <div
                      ref={progressFillRef}
                      style={{ transform: `scaleX(${initialProgressFraction})` }}
                      className="absolute inset-0 bg-white rounded-full origin-left will-change-transform"
                    />
                  </div>

                  <input
                    ref={rangeInputRef}
                    type="range"
                    aria-label="Seek audio position"
                    min={0}
                    max={duration || 100}
                    step={0.05}
                    defaultValue={shownTime}
                    onPointerDown={handleScrubStart}
                    onChange={(e) => handleScrubChange(Number(e.target.value))}
                    onPointerUp={commitScrub}
                    onPointerCancel={commitScrub}
                    className={`studio-range absolute inset-0 w-full h-full transition-opacity ${
                      scrubTime !== null
                        ? 'opacity-100'
                        : 'opacity-0 hover:opacity-100 focus:opacity-100'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono text-white/50 tabular-nums mt-0.5">
                  <span className={scrubTime !== null ? 'text-white font-medium' : undefined}>
                    {formatTime(shownTime)}
                  </span>
                  <span>-{formatTime(Math.max(0, duration - shownTime))}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label="Toggle shuffle"
                  aria-pressed={isShuffle}
                  className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isShuffle
                      ? 'text-rose-400 bg-rose-500/10'
                      : 'text-white/55 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label="Previous track"
                    className="min-w-[44px] min-h-[44px] rounded-full text-white/75 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <SkipBack className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => seekAndSyncVideo((audioRef.current?.currentTime ?? 0) - 5)}
                    aria-label="Rewind 5 seconds"
                    className="min-w-[40px] min-h-[40px] rounded-full text-white/70 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Rewind className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingAudio || Boolean(audioError)}
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-14 h-14 rounded-full bg-white text-[#0A0C10] hover:scale-105 active:scale-95 disabled:opacity-40 flex items-center justify-center shadow-lg transition-transform cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6 fill-current" />
                    ) : (
                      <Play className="w-6 h-6 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => seekAndSyncVideo((audioRef.current?.currentTime ?? 0) + 5)}
                    aria-label="Forward 5 seconds"
                    className="min-w-[40px] min-h-[40px] rounded-full text-white/70 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <FastForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    aria-label="Next track"
                    className="min-w-[44px] min-h-[44px] rounded-full text-white/75 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="min-w-[40px] min-h-[40px] rounded-full text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer lg:hidden"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <div className="hidden lg:block w-10" />
              </div>

              {/* Desktop Volume & Shortcut Hint */}
              <div className="hidden lg:flex mt-5 items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 w-36">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer"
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

                <span className="text-[11px] font-mono text-white/40 whitespace-nowrap">
                  Space Play · ←/→ ±5s
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL (55%) — Isolated Zero-Reflow Synchronized Lyrics */}
        <section
          aria-label="Synchronized Lyrics"
          className="w-full lg:w-[55%] min-h-[380px] lg:min-h-0 flex-1 relative flex flex-col border-t lg:border-t-0 border-white/[0.06] [contain:layout_paint]"
        >
          {track.parsedLrc.lines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-12">
              <p className="text-lg font-semibold text-white/80">No synchronized lyrics found</p>
              <p className="text-sm text-white/45 mt-2 max-w-md">
                Embed a <code className="font-mono text-white/70">LYRICS</code> tag inside your
                FLAC file or specify a <code className="font-mono text-white/70">media.lrc</code>{' '}
                file in <code className="font-mono text-white/70">config.yml</code>.
              </p>
            </div>
          ) : (
            <div
              ref={lyricsScrollRef}
              onWheel={handleManualLyricsScroll}
              onTouchMove={handleManualLyricsScroll}
              className="lyrics-mask relative flex-1 overflow-y-auto px-6 sm:px-12 lg:px-16 py-16 lg:py-[32vh] space-y-6 lg:space-y-7"
            >
              {track.parsedLrc.lines.map((line, index) => {
                const isActive = index === activeLyricIndex;
                return (
                  <LyricLineRow
                    key={`${line.timeMs}-${index}`}
                    line={line}
                    index={index}
                    isActive={isActive}
                    activeCurrentMs={isActive ? activeWordMs : 0}
                    layers={layers}
                    setRowRef={setRowRef}
                    onLineClick={handleLyricClick}
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
