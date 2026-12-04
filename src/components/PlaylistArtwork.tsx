import React from 'react';
import { Disc3, ListMusic } from 'lucide-react';
import type { TrackRecord } from '../types';

interface PlaylistArtworkProps {
  tracks: TrackRecord[];
  alt: string;
  sizeClass?: string;
  roundedClass?: string;
  fallbackIcon?: 'disc' | 'playlist';
}

/**
 * Renders 1:1 cover artwork for a track collection:
 * - 1 unique cover -> single full-bleed 1:1 cover
 * - 2+ unique covers -> crisp 2x2 Spotify/Poweramp mosaic grid
 * - 0 covers -> clean studio dark gradient emblem
 */
export const PlaylistArtwork: React.FC<PlaylistArtworkProps> = ({
  tracks,
  alt,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-lg',
  fallbackIcon = 'playlist',
}) => {
  const uniqueCovers: string[] = [];
  for (const t of tracks) {
    if (t.coverUrl && !uniqueCovers.includes(t.coverUrl)) {
      uniqueCovers.push(t.coverUrl);
      if (uniqueCovers.length === 4) break;
    }
  }

  if (uniqueCovers.length === 0) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-gradient-to-br from-[#232938] via-[#151923] to-[#0D1017] ring-1 ring-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden`}
      >
        {fallbackIcon === 'disc' ? (
          <Disc3 className="w-1/2 h-1/2 max-w-12 max-h-12 text-white/30" />
        ) : (
          <ListMusic className="w-1/2 h-1/2 max-w-12 max-h-12 text-rose-400/70" />
        )}
      </div>
    );
  }

  if (uniqueCovers.length === 1) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-[#151923] ring-1 ring-white/[0.08] overflow-hidden shrink-0`}
      >
        <img
          src={uniqueCovers[0]}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  // 2x2 collage (fills 4 tiles cleanly when 2 or 3 unique covers exist)
  const tiles = [
    uniqueCovers[0],
    uniqueCovers[1],
    uniqueCovers[2] ?? uniqueCovers[1],
    uniqueCovers[3] ?? uniqueCovers[0],
  ];

  return (
    <div
      className={`${sizeClass} ${roundedClass} bg-[#151923] ring-1 ring-white/[0.08] overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0`}
    >
      {tiles.map((src, idx) => (
        <img
          key={`${src}-${idx}`}
          src={src}
          alt={idx === 0 ? alt : ''}
          aria-hidden={idx !== 0}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ))}
    </div>
  );
};
