import { parseBlob } from 'music-metadata';
import type { IAudioMetadata, ILyricsTag } from 'music-metadata';

export interface ExtractedAudioMetadata {
  title: string;
  artist: string;
  album: string;
  duration: number;
  format: string;
  sampleInfo?: string;
  coverUrl: string | null;
  coverIsObjectUrl: boolean;
  embeddedLyrics: string | null;
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/^\d+[\s._-]+/, '').trim() || filename;
}

function inferFormatLabel(filename: string, metadata?: IAudioMetadata): string {
  const container = metadata?.format.container?.toUpperCase();
  if (container) {
    if (container.includes('FLAC')) return 'FLAC';
    if (container.includes('MPEG') || container.includes('MP3')) return 'MP3';
    if (container.includes('OGG')) return 'OGG';
    if (container.includes('MP4') || container.includes('M4A')) return 'M4A';
    if (container.includes('WAV')) return 'WAV';
    return container;
  }
  const ext = filename.split('.').pop()?.toUpperCase();
  return ext || 'AUDIO';
}

function buildSampleInfo(metadata?: IAudioMetadata): string | undefined {
  const sr = metadata?.format.sampleRate;
  const bits = metadata?.format.bitsPerSample;
  const parts: string[] = [];
  if (sr) {
    parts.push(`${(sr / 1000).toFixed(sr % 1000 === 0 ? 0 : 1)} kHz`);
  }
  if (bits) {
    parts.push(`${bits}-bit`);
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function formatLyricsTagValue(entry: string | ILyricsTag): string {
  if (typeof entry === 'string') return entry;
  if (entry.text && entry.text.trim()) return entry.text;
  if (Array.isArray(entry.syncText) && entry.syncText.length > 0) {
    return entry.syncText
      .map((item) => {
        const ms = item.timestamp ?? 0;
        const mins = Math.floor(ms / 60_000);
        const secs = Math.floor((ms % 60_000) / 1000);
        const hundredths = Math.floor((ms % 1000) / 10);
        return `[${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${hundredths
          .toString()
          .padStart(2, '0')}]${item.text}`;
      })
      .join('\n');
  }
  return '';
}

function extractEmbeddedLyrics(metadata: IAudioMetadata): string | null {
  // 1. Check common.lyrics (populated by music-metadata across FLAC Vorbis, ID3, MP4)
  if (Array.isArray(metadata.common.lyrics) && metadata.common.lyrics.length > 0) {
    const joined = metadata.common.lyrics
      .map((entry) => formatLyricsTagValue(entry))
      .filter((txt) => txt.trim().length > 0)
      .join('\n');
    if (joined.trim().length > 0) {
      return joined;
    }
  }

  // 2. Scan native tag containers (especially FLAC Vorbis Comments 'LYRICS' / 'UNSYNCEDLYRICS')
  const nativeMap = metadata.native;
  if (nativeMap) {
    const lyricTagIds = new Set([
      'LYRICS',
      'UNSYNCEDLYRICS',
      'UNSYNCED LYRICS',
      'SYNCEDLYRICS',
      'USLT',
      'SYLT',
      '©lyr',
      'LYR',
    ]);

    for (const tags of Object.values(nativeMap)) {
      for (const tag of tags) {
        const normalizedId = tag.id.toUpperCase();
        if (lyricTagIds.has(normalizedId) || lyricTagIds.has(tag.id)) {
          if (typeof tag.value === 'string' && tag.value.trim()) {
            return tag.value;
          }
          if (
            tag.value &&
            typeof tag.value === 'object' &&
            'text' in tag.value &&
            typeof (tag.value as { text?: unknown }).text === 'string'
          ) {
            const text = (tag.value as { text: string }).text;
            if (text.trim()) return text;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Reads Vorbis Comments / ID3 / MP4 metadata, embedded cover art (1:1), and embedded LYRICS
 * directly from a local audio File/Blob in the browser using music-metadata.
 */
export async function loadFlacMetadata(file: File): Promise<ExtractedAudioMetadata> {
  try {
    const metadata = await parseBlob(file, {
      duration: true,
      skipCovers: false,
    });

    let coverUrl: string | null = null;
    const picture = metadata.common.picture?.[0];
    if (picture && picture.data && picture.data.length > 0) {
      const bytes = new Uint8Array(picture.data);
      const blob = new Blob([bytes], { type: picture.format || 'image/jpeg' });
      coverUrl = URL.createObjectURL(blob);
    }

    const embeddedLyrics = extractEmbeddedLyrics(metadata);

    return {
      title: metadata.common.title?.trim() || stripExtension(file.name),
      artist: metadata.common.artist?.trim() || metadata.common.albumArtist?.trim() || 'Unknown Artist',
      album: metadata.common.album?.trim() || 'Unknown Album',
      duration: metadata.format.duration ?? 0,
      format: inferFormatLabel(file.name, metadata),
      sampleInfo: buildSampleInfo(metadata),
      coverUrl,
      coverIsObjectUrl: Boolean(coverUrl),
      embeddedLyrics,
    };
  } catch (err) {
    console.warn(`Failed to parse audio metadata for ${file.name}:`, err);
    return {
      title: stripExtension(file.name),
      artist: 'Unknown Artist',
      album: 'Local Audio',
      duration: 0,
      format: inferFormatLabel(file.name),
      coverUrl: null,
      coverIsObjectUrl: false,
      embeddedLyrics: null,
    };
  }
}
