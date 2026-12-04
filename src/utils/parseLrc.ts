import type { LrcMetadata, LyricLine, LyricWord, ParsedLrc } from '../types';

const META_TAG_RE = /^\[(ti|ar|al|by|length|offset):(.*)\]$/i;
const EXTENDED_TAG_RE = /^\[(x-romanized|x-translated):(\d+):(.*)\]$/i;
const STANDARD_TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const INLINE_WORD_TAG_RE = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

interface RawEntry {
  timeMs: number;
  text: string;
  words?: LyricWord[];
}

interface ParsedInlineResult {
  plainText: string;
  words?: LyricWord[];
}

function normalizeTitle(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, '');
}

/**
 * Splits bundled multi-song LRC payloads when multiple [ti:...] blocks appear
 * sequentially in a single file, preventing lines from different tracks from colliding.
 */
function extractSongBlock(rawText: string, preferredTitle?: string): string {
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const blocks: { title: string; content: string[] }[] = [];
  let current: { title: string; content: string[] } | null = null;
  let sawAnyTimedContent = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const tiMatch = trimmed.match(/^\[ti:(.*)\]$/i);

    if (tiMatch) {
      if (current && sawAnyTimedContent) {
        blocks.push(current);
        current = { title: tiMatch[1].trim(), content: [line] };
        sawAnyTimedContent = false;
      } else if (!current) {
        current = { title: tiMatch[1].trim(), content: [line] };
      } else {
        current.title = tiMatch[1].trim();
        current.content.push(line);
      }
      continue;
    }

    if (!current) {
      current = { title: '', content: [] };
    }
    current.content.push(line);

    if (
      EXTENDED_TAG_RE.test(trimmed) ||
      /^\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/.test(trimmed)
    ) {
      sawAnyTimedContent = true;
    }
  }

  if (current) {
    blocks.push(current);
  }

  if (blocks.length <= 1) {
    return rawText;
  }

  if (preferredTitle) {
    const target = normalizeTitle(preferredTitle);
    const exact = blocks.find((b) => normalizeTitle(b.title) === target);
    if (exact) return exact.content.join('\n');

    const partial = blocks.find((b) => {
      const candidate = normalizeTitle(b.title);
      return candidate && target && (candidate.includes(target) || target.includes(candidate));
    });
    if (partial) return partial.content.join('\n');
  }

  return blocks[0].content.join('\n');
}

function parseFractionToMs(fraction?: string): number {
  if (!fraction) return 0;
  if (fraction.length === 1) return Number(fraction) * 100;
  if (fraction.length === 2) return Number(fraction) * 10;
  return Number(fraction.slice(0, 3));
}

function toTimestampMs(minsStr: string, secsStr: string, fracStr?: string): number {
  const mins = Number.parseInt(minsStr, 10);
  const secs = Number.parseInt(secsStr, 10);
  const fracMs = parseFractionToMs(fracStr);
  return mins * 60_000 + secs * 1_000 + fracMs;
}

/**
 * Parses Enhanced LRC (A2 / LyricsPlus) inline word/syllable timestamps:
 * e.g. "<00:01.161>ユ<00:01.545>ラ<00:01.761>ユ<00:02.121>ラ"
 *
 * - Always strips raw `<mm:ss.xxx>` tags into clean `plainText`.
 * - Preserves intentional whitespace tokens (e.g. `<00:04.353> <00:04.353>歪`).
 * - Handles optional leading text before the first `<...>` tag and trailing end-of-word markers.
 */
function parseInlineWordTimedText(rawText: string, fallbackLineMs: number): ParsedInlineResult {
  INLINE_WORD_TAG_RE.lastIndex = 0;
  const matches: { index: number; endIndex: number; timeMs: number }[] = [];
  let match: RegExpExecArray | null;

  while ((match = INLINE_WORD_TAG_RE.exec(rawText)) !== null) {
    matches.push({
      index: match.index,
      endIndex: match.index + match[0].length,
      timeMs: toTimestampMs(match[1], match[2], match[3]),
    });
  }

  if (matches.length === 0) {
    return { plainText: rawText.trim() };
  }

  const tokens: { timeMs: number; explicitEndMs?: number; text: string }[] = [];

  // Optional leading text appearing before the first inline <...> tag
  if (matches[0].index > 0) {
    const leadingText = rawText.slice(0, matches[0].index);
    if (leadingText.trim().length > 0) {
      tokens.push({
        timeMs: fallbackLineMs,
        text: leadingText,
      });
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];
    const segmentText = rawText.slice(current.endIndex, next ? next.index : rawText.length);

    if (segmentText.length === 0) {
      // Trailing or empty closing tag (e.g. "word<00:12.500>") marks exact end of previous token
      if (tokens.length > 0 && tokens[tokens.length - 1].explicitEndMs === undefined) {
        tokens[tokens.length - 1].explicitEndMs = Math.max(
          tokens[tokens.length - 1].timeMs,
          current.timeMs
        );
      }
      continue;
    }

    tokens.push({
      timeMs: current.timeMs,
      text: segmentText,
    });
  }

  // Trim leading/trailing pure whitespace tokens while preserving interior spaces
  while (tokens.length > 0 && tokens[0].text.trim().length === 0) {
    tokens.shift();
  }
  while (tokens.length > 0 && tokens[tokens.length - 1].text.trim().length === 0) {
    tokens.pop();
  }

  const plainText = tokens
    .map((t) => t.text)
    .join('')
    .trim();

  if (tokens.length === 0 || plainText.length === 0) {
    return { plainText };
  }

  const words: LyricWord[] = tokens.map((tok, idx) => {
    const nextTok = tokens[idx + 1];
    // Provisional endTimeMs; final token without explicitEndMs will be refined against nextLineMs
    const endTimeMs =
      tok.explicitEndMs !== undefined
        ? tok.explicitEndMs
        : nextTok
          ? Math.max(tok.timeMs, nextTok.timeMs)
          : -1;

    return {
      timeMs: tok.timeMs,
      timeSec: tok.timeMs / 1000,
      endTimeMs,
      text: tok.text,
    };
  });

  return { plainText, words };
}

function shiftWordsByDelta(words: LyricWord[] | undefined, deltaMs: number): LyricWord[] | undefined {
  if (!words || words.length === 0) return undefined;
  return words.map((w) => {
    const nextTimeMs = Math.max(0, w.timeMs + deltaMs);
    const nextEndMs = w.endTimeMs >= 0 ? Math.max(nextTimeMs, w.endTimeMs + deltaMs) : -1;
    return {
      ...w,
      timeMs: nextTimeMs,
      timeSec: nextTimeMs / 1000,
      endTimeMs: nextEndMs,
    };
  });
}

function finalizeWordEndTimes(words: LyricWord[] | undefined, nextLineMs?: number): LyricWord[] | undefined {
  if (!words || words.length === 0) return undefined;
  const MAX_FINAL_SYLLABLE_MS = 2500;

  return words.map((word, idx) => {
    if (word.endTimeMs >= 0) {
      return word;
    }

    const nextWord = words[idx + 1];
    if (nextWord) {
      return {
        ...word,
        endTimeMs: Math.max(word.timeMs, nextWord.timeMs),
      };
    }

    const fallbackEnd =
      nextLineMs !== undefined && nextLineMs > word.timeMs
        ? Math.min(nextLineMs, word.timeMs + MAX_FINAL_SYLLABLE_MS)
        : word.timeMs + MAX_FINAL_SYLLABLE_MS;

    return {
      ...word,
      endTimeMs: Math.max(word.timeMs + 150, fallbackEnd),
    };
  });
}

/**
 * Parses standard LRC, Enhanced LRC (word/syllable `<mm:ss.xxx>`), and extended 3-layer LRC:
 * - Standard metadata: [ti:...], [ar:...], [al:...], [by:...], [length:...], [offset:+/-ms]
 * - Extended custom layers:
 *     [x-romanized:<ms>:<text>]
 *     [x-translated:<ms>:<text>]   (language-agnostic translation layer)
 * - Standard & Enhanced timed lines:
 *     [mm:ss.xx]<text> or [mm:ss.xxx]<mm:ss.xxx>Word<mm:ss.xxx>Word
 */
export function parseLrc(rawText: string, preferredTitle?: string): ParsedLrc {
  const emptyResult: ParsedLrc = {
    metadata: { offsetMs: 0 },
    lines: [],
    hasOriginal: false,
    hasRomanized: false,
    hasTranslated: false,
    hasWordTiming: false,
  };

  if (!rawText || !rawText.trim()) {
    return emptyResult;
  }

  const blockText = extractSongBlock(rawText, preferredTitle);
  const rawLines = blockText.replace(/\r\n?/g, '\n').split('\n');

  const metadata: LrcMetadata = { offsetMs: 0 };
  const originals: RawEntry[] = [];
  const romanizedEntries: RawEntry[] = [];
  const translatedEntries: RawEntry[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // 1. Check extended custom tags first: [x-romanized:2320:...] / [x-translated:2320:...]
    const extMatch = trimmed.match(EXTENDED_TAG_RE);
    if (extMatch) {
      const tagType = extMatch[1].toLowerCase();
      const timeMs = Number.parseInt(extMatch[2], 10);
      const rawPayload = extMatch[3].trim();
      if (Number.isFinite(timeMs) && rawPayload.length > 0) {
        const parsedInline = parseInlineWordTimedText(rawPayload, timeMs);
        if (parsedInline.plainText.length > 0) {
          const entry: RawEntry = {
            timeMs,
            text: parsedInline.plainText,
            words: parsedInline.words,
          };
          if (tagType === 'x-romanized') {
            romanizedEntries.push(entry);
          } else if (tagType === 'x-translated') {
            translatedEntries.push(entry);
          }
        }
      }
      continue;
    }

    // 2. Check standard ID3/LRC metadata headers
    const metaMatch = trimmed.match(META_TAG_RE);
    if (metaMatch) {
      const key = metaMatch[1].toLowerCase();
      const value = metaMatch[2].trim();
      if (key === 'ti') metadata.title = value;
      else if (key === 'ar') metadata.artist = value;
      else if (key === 'al') metadata.album = value;
      else if (key === 'by') metadata.by = value;
      else if (key === 'length') metadata.length = value;
      else if (key === 'offset') {
        const parsedOffset = Number.parseInt(value, 10);
        if (Number.isFinite(parsedOffset)) {
          metadata.offsetMs = parsedOffset;
        }
      }
      continue;
    }

    // 3. Check standard or Enhanced timed lines: [mm:ss.xxx]Text or [mm:ss.xxx]<mm:ss.xxx>Syllable...
    STANDARD_TIME_TAG_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = STANDARD_TIME_TAG_RE.exec(trimmed)) !== null) {
      timestamps.push(toTimestampMs(match[1], match[2], match[3]));
    }

    if (timestamps.length > 0) {
      const rawLyricText = trimmed.replace(STANDARD_TIME_TAG_RE, '').trim();
      if (rawLyricText.length > 0) {
        const baseMs = timestamps[0];
        const parsedInline = parseInlineWordTimedText(rawLyricText, baseMs);
        if (parsedInline.plainText.length > 0) {
          for (const ms of timestamps) {
            const delta = ms - baseMs;
            originals.push({
              timeMs: ms,
              text: parsedInline.plainText,
              words: delta === 0 ? parsedInline.words : shiftWordsByDelta(parsedInline.words, delta),
            });
          }
        }
      }
    }
  }

  // Merge by exact millisecond relational key first
  const mergedMap = new Map<number, LyricLine>();

  const getOrCreate = (ms: number): LyricLine => {
    const existing = mergedMap.get(ms);
    if (existing) return existing;
    const created: LyricLine = {
      timeMs: ms,
      timeSec: ms / 1000,
    };
    mergedMap.set(ms, created);
    return created;
  };

  for (const item of romanizedEntries) {
    const row = getOrCreate(item.timeMs);
    row.romanized = row.romanized ? `${row.romanized} / ${item.text}` : item.text;
    if (item.words && !row.romanizedWords) {
      row.romanizedWords = item.words;
    }
  }

  for (const item of translatedEntries) {
    const row = getOrCreate(item.timeMs);
    row.translated = row.translated ? `${row.translated} / ${item.text}` : item.text;
    if (item.words && !row.translatedWords) {
      row.translatedWords = item.words;
    }
  }

  // Match standard/enhanced lines by exact ms key, with tight ±20ms tolerance fallback if needed
  const TOLERANCE_MS = 20;
  for (const item of originals) {
    const exact = mergedMap.get(item.timeMs);
    if (exact && !exact.original) {
      exact.original = item.text;
      if (item.words) exact.originalWords = item.words;
      continue;
    }

    let bestKey: number | null = null;
    let bestDelta = TOLERANCE_MS + 1;
    for (const [key, row] of mergedMap.entries()) {
      if (row.original) continue;
      const delta = Math.abs(key - item.timeMs);
      if (delta <= TOLERANCE_MS && delta < bestDelta) {
        bestDelta = delta;
        bestKey = key;
      }
    }

    if (bestKey !== null) {
      const targetRow = mergedMap.get(bestKey)!;
      targetRow.original = item.text;
      if (item.words) targetRow.originalWords = item.words;
    } else {
      const row = getOrCreate(item.timeMs);
      row.original = row.original ? `${row.original}\n${item.text}` : item.text;
      if (item.words && !row.originalWords) {
        row.originalWords = item.words;
      }
    }
  }

  const offsetMs = metadata.offsetMs || 0;
  const sortedLines = Array.from(mergedMap.values())
    .map((line) => {
      const adjustedMs = Math.max(0, line.timeMs + offsetMs);
      return {
        ...line,
        timeMs: adjustedMs,
        timeSec: adjustedMs / 1000,
        originalWords: offsetMs !== 0 ? shiftWordsByDelta(line.originalWords, offsetMs) : line.originalWords,
        romanizedWords: offsetMs !== 0 ? shiftWordsByDelta(line.romanizedWords, offsetMs) : line.romanizedWords,
        translatedWords: offsetMs !== 0 ? shiftWordsByDelta(line.translatedWords, offsetMs) : line.translatedWords,
      };
    })
    .sort((a, b) => a.timeMs - b.timeMs);

  // Finalize endTimeMs on the last word/syllable of each line using the next line's start time
  const lines = sortedLines.map((line, index) => {
    const nextLineMs = sortedLines[index + 1]?.timeMs;
    return {
      ...line,
      originalWords: finalizeWordEndTimes(line.originalWords, nextLineMs),
      romanizedWords: finalizeWordEndTimes(line.romanizedWords, nextLineMs),
      translatedWords: finalizeWordEndTimes(line.translatedWords, nextLineMs),
    };
  });

  return {
    metadata,
    lines,
    hasOriginal: lines.some((l) => Boolean(l.original)),
    hasRomanized: lines.some((l) => Boolean(l.romanized)),
    hasTranslated: lines.some((l) => Boolean(l.translated)),
    hasWordTiming: lines.some(
      (l) =>
        Boolean(l.originalWords?.length) ||
        Boolean(l.romanizedWords?.length) ||
        Boolean(l.translatedWords?.length)
    ),
  };
}

/**
 * Binary search for the active lyric line at currentTimeSec.
 * Returns -1 before the first lyric timestamp.
 */
export function findActiveLyricIndex(lines: LyricLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  const currentMs = currentTimeSec * 1000;
  if (currentMs < lines[0].timeMs) return -1;

  let low = 0;
  let high = lines.length - 1;
  let result = 0;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].timeMs <= currentMs) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return result;
}
