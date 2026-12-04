import React, { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { SyncSegment, TrackRecord } from '../types';
import { formatPreciseTime } from '../utils/storage';

interface MediaStageProps {
  track: TrackRecord;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  activeSegment: SyncSegment | null;
  isSyncActive: boolean;
  isPlaying: boolean;
  videoAspectRatio: number;
  morphDurationMs: number;
  onVideoMetadataLoaded: (width: number, height: number) => void;
  onVideoReady?: () => void;
  onVideoSeeked?: () => void;
}

const MAX_STAGE_WIDTH = 580;
const MAX_STAGE_HEIGHT = 340;
const BASE_COVER_SIZE = 300;

/**
 * Deterministic animated canvas renderer used strictly in Demo Mode when no local .mp4
 * file is attached, illustrating exact native 4:3 or 16:9 aspect-ratio framing and
 * real-time synchronized motion driven by the audio master clock.
 */
function drawDemoOpeningFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  videoTime: number,
  profile: 'rocks' | 'totsugeki',
  anime: string,
  sequence: string,
  aspectLabel: string
) {
  ctx.clearRect(0, 0, width, height);

  const isRocks = profile === 'rocks';
  const t = Math.max(0, videoTime);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (isRocks) {
    const shift = Math.sin(t * 0.45) * 0.08;
    grad.addColorStop(0, '#1c0b09');
    grad.addColorStop(Math.max(0.15, Math.min(0.85, 0.48 + shift)), '#691c14');
    grad.addColorStop(1, '#d96b1f');
  } else {
    const shift = Math.cos(t * 0.5) * 0.08;
    grad.addColorStop(0, '#071429');
    grad.addColorStop(Math.max(0.15, Math.min(0.85, 0.52 + shift)), '#12437d');
    grad.addColorStop(1, '#e0a938');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const sunX = isRocks
    ? width * (0.62 + Math.sin(t * 0.35) * 0.06)
    : width * (0.35 + Math.cos(t * 0.4) * 0.08);
  const sunY = height * (isRocks ? 0.44 : 0.38);
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, width * 0.55);
  if (isRocks) {
    sunGrad.addColorStop(0, 'rgba(255, 228, 165, 0.72)');
    sunGrad.addColorStop(0.35, 'rgba(244, 63, 94, 0.28)');
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    sunGrad.addColorStop(0, 'rgba(255, 244, 200, 0.75)');
    sunGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.26)');
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = isRocks ? 'rgba(255, 214, 153, 0.14)' : 'rgba(224, 242, 254, 0.15)';
  ctx.lineWidth = 1.5;
  const lineCount = 14;
  for (let i = 0; i < lineCount; i++) {
    const progress = (t * (isRocks ? 0.65 : 0.9) + i / lineCount) % 1;
    const y = height * 0.12 + ((i * 53) % Math.floor(height * 0.76));
    const len = width * (0.14 + (i % 3) * 0.09);
    const x = width - progress * (width + len);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();

  const beatPulse = Math.abs(Math.sin(t * (isRocks ? 4.4 : 5.2)));
  ctx.fillStyle = isRocks ? 'rgba(13, 8, 9, 0.76)' : 'rgba(8, 15, 28, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 24) {
    const ridge =
      Math.sin(x * 0.014 + t * 0.7) * 20 +
      Math.cos(x * 0.032 - t * 0.45) * 10 -
      beatPulse * 4;
    ctx.lineTo(x, height * 0.74 + ridge);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, 'rgba(7, 8, 11, 0.55)');
  scrim.addColorStop(0.25, 'rgba(7, 8, 11, 0)');
  scrim.addColorStop(0.7, 'rgba(7, 8, 11, 0)');
  scrim.addColorStop(1, 'rgba(7, 8, 11, 0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${anime} · ${sequence}`, 20, height - 22);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  const tcText = `OP ${formatPreciseTime(t)}  ·  ${aspectLabel}`;
  const metrics = ctx.measureText(tcText);
  ctx.fillText(tcText, width - metrics.width - 20, height - 22);
}

const MediaStageInner: React.FC<MediaStageProps> = ({
  track,
  audioRef,
  videoRef,
  videoUrl,
  activeSegment,
  isSyncActive,
  isPlaying,
  videoAspectRatio,
  morphDurationMs,
  onVideoMetadataLoaded,
  onVideoReady,
  onVideoSeeked,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(MAX_STAGE_WIDTH);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [track.id, track.coverUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        setAvailableWidth(Math.min(MAX_STAGE_WIDTH, w));
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const safeAspect =
    Number.isFinite(videoAspectRatio) && videoAspectRatio > 0.2 ? videoAspectRatio : 16 / 9;
  const aspectLabel =
    Math.abs(safeAspect - 4 / 3) < 0.08
      ? '4:3'
      : Math.abs(safeAspect - 16 / 9) < 0.08
        ? '16:9'
        : `${safeAspect.toFixed(2)}:1`;

  let targetWidth: number;
  let targetHeight: number;

  if (isSyncActive && track.hasVideo) {
    const maxW = Math.min(MAX_STAGE_WIDTH, availableWidth);
    const maxH = MAX_STAGE_HEIGHT;
    let w = maxW;
    let h = w / safeAspect;
    if (h > maxH) {
      h = maxH;
      w = h * safeAspect;
    }
    targetWidth = Math.round(w);
    targetHeight = Math.round(h);
  } else {
    const squareSize = Math.min(BASE_COVER_SIZE, availableWidth, MAX_STAGE_HEIGHT);
    targetWidth = Math.round(squareSize);
    targetHeight = Math.round(squareSize);
  }

  // Self-contained Demo Mode canvas rAF loop so MediaStage never requires 60fps React prop updates
  const showDemoCanvas = track.source === 'demo' && !videoUrl;
  useEffect(() => {
    if (!showDemoCanvas || !isSyncActive || !activeSegment) return;
    const canvas = demoCanvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const logicalW = Math.max(320, Math.round(safeAspect * 340));
    const logicalH = 340;
    if (canvas.width !== logicalW * dpr || canvas.height !== logicalH * dpr) {
      canvas.width = logicalW * dpr;
      canvas.height = logicalH * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = () => {
      const audioTime = audioRef.current?.currentTime ?? activeSegment.audio_start;
      const vidTime = Math.max(0, audioTime - activeSegment.audio_start + activeSegment.video_start);
      ctx.save();
      ctx.scale(dpr, dpr);
      drawDemoOpeningFrame(
        ctx,
        logicalW,
        logicalH,
        vidTime,
        track.demoAudioProfile ?? 'rocks',
        track.anime,
        track.sequence,
        aspectLabel
      );
      ctx.restore();
      if (isPlaying) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    showDemoCanvas,
    isSyncActive,
    isPlaying,
    activeSegment,
    audioRef,
    safeAspect,
    track.demoAudioProfile,
    track.anime,
    track.sequence,
    aspectLabel,
  ]);

  const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const morphStyle: React.CSSProperties = {
    width: `${targetWidth}px`,
    height: `${targetHeight}px`,
    borderRadius: isSyncActive && track.hasVideo ? '18px' : '24px',
    transition: `width ${morphDurationMs}ms ${easing}, height ${morphDurationMs}ms ${easing}, border-radius ${morphDurationMs}ms ${easing}`,
  };

  const fadeStyle: React.CSSProperties = {
    transition: `opacity ${morphDurationMs}ms ${easing}`,
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Mode indicator strip above fixed-height stage */}
      <div className="h-7 mb-3 flex items-center justify-center gap-2 text-xs font-mono tracking-wider">
        {isSyncActive && track.hasVideo ? (
          <span className="inline-flex items-center gap-2 text-rose-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
            <span>TV OPENING SYNC</span>
            <span className="text-white/35" aria-hidden="true">
              ·
            </span>
            <span className="text-white/60 tabular-nums">{aspectLabel}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 text-white/65 font-medium">
            <span aria-hidden="true">♪</span>
            <span>FULL AUDIO TRACK</span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span className="text-white/45 tabular-nums">1:1</span>
          </span>
        )}
      </div>

      {/* Fixed vertical bounding box (340px) with layout/style containment isolating video compositor */}
      <div
        ref={containerRef}
        className="w-full max-w-[580px] h-[340px] flex items-center justify-center relative [contain:layout_style]"
      >
        <div
          style={morphStyle}
          className="morph-stage-frame relative overflow-hidden bg-[#11141B] shadow-[0_24px_64px_rgba(0,0,0,0.65)] ring-1 ring-white/10 transform-gpu"
        >
          {/* Layer 1: Cover Art (1:1) */}
          <div
            style={fadeStyle}
            className={`absolute inset-0 z-10 ${
              isSyncActive && track.hasVideo ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {track.coverUrl && !coverFailed ? (
              <img
                src={track.coverUrl}
                alt={`${track.title} — ${track.artist} cover artwork`}
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="w-full h-full object-cover select-none"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1C212E] via-[#11141B] to-[#0A0C10] flex flex-col items-center justify-center p-6 text-center">
                <Disc3 className="w-16 h-16 text-white/25 mb-3" />
                <p className="text-sm font-medium text-white/75 line-clamp-2">{track.title}</p>
                <p className="text-xs text-white/45 mt-1">{track.artist}</p>
              </div>
            )}
          </div>

          {/* Layer 2: Real Local Muted <video> promoted to isolated GPU layer */}
          {videoUrl && (
            <video
              ref={videoRef}
              src={videoUrl}
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  onVideoMetadataLoaded(v.videoWidth, v.videoHeight);
                }
                onVideoReady?.();
              }}
              onCanPlay={() => onVideoReady?.()}
              onSeeked={() => onVideoSeeked?.()}
              style={fadeStyle}
              className={`absolute inset-0 z-20 w-full h-full object-cover bg-black transform-gpu will-change-transform ${
                isSyncActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          )}

          {/* Layer 2B: Demo Mode Deterministic Synced Opening Stage */}
          {showDemoCanvas && (
            <canvas
              ref={demoCanvasRef}
              style={fadeStyle}
              className={`absolute inset-0 z-20 w-full h-full object-cover ${
                isSyncActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export const MediaStage = React.memo(MediaStageInner);
