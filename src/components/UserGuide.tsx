import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Disc3,
  Download,
  FileCode2,
  FolderOpen,
  FolderTree,
  ListMusic,
  Subtitles,
  X,
} from 'lucide-react';

export type GuideTabId = 'folders' | 'config' | 'lyrics' | 'playlists';

const FOLDER_STRUCTURE_SNIPPET = `# Option A — Flat folder (simplest)
My_Anime_Music/
├── config.yml                  # ONE optional config for the entire library
├── 01. ROCKS.flac
├── naruto_op1.mp4
├── 02. Haruka Kanata.flac      # Unlisted audio? Auto-detected as Audio Only!
└── 02. Haruka Kanata.lrc       # Auto-matched by same filename

# Option B — Grouped by type or any custom subfolders
My_Anime_Music/
├── config.yml
├── audio/
│   ├── 01. ROCKS.flac
│   └── Totsugeki Rock.flac
├── video/
│   ├── naruto_op1.mp4
│   └── shippuden_op11.mp4
└── lrc/
    └── 01. ROCKS.lrc`;

const FFMPEG_FAST_SEEK_SNIPPET = `# Optional: Convert heavy 1440p60 AV1 videos into fast-seek H.264 MP4
# (-an strips unused video audio, -g 30 adds 1-second keyframes for instant scrubbing)
ffmpeg -i "opening.mp4" -an -c:v libx264 -preset fast -crf 20 -vf "scale=-2:720" -g 30 -keyint_min 30 -movflags +faststart "opening_fastseek.mp4"`;

const CONFIG_YML_TEMPLATE = `tracks:
  - id: "naruto-op-01"
    anime: "Naruto"
    sequence: "Opening 1"
    media:
      audio: "audio/01. ROCKS.flac"    # Relative path or plain filename
      video: "video/naruto_op1.mp4"    # Optional TV opening video
      lrc: "lrc/01. ROCKS.lrc"         # Optional fallback if FLAC has no LYRICS tag
    sync:
      - audio_start: 19.45
        audio_end: 109.45
        video_start: 0.0

  - id: "shippuden-op-11"
    anime: "Naruto Shippuden"
    sequence: "Opening 11"
    media:
      audio: "Totsugeki Rock.flac"     # Plain filename works anywhere in the folder
      video: "shippuden_op11.mp4"
    sync:
      - audio_start: 2.32
        audio_end: 92.32
        video_start: 0.0`;

const LRC_TEMPLATE = `[ti:Totsugeki Rock]
[ar:The Cro-Magnons]
[by:Custom LRC]

[x-romanized:2320:Eien desu]
[x-romanized:9320:Totsugeki rokku]

[x-translated:2320:It is eternal]
[x-translated:9320:Charge rock]

[00:02.32]永遠です
[00:09.32]突撃ロック`;

const ENHANCED_LRC_TEMPLATE = `[ti:ユラユラ]
[ar:Hearts Grow]
[by:LyricsPlus]

[00:01.161]<00:01.161>ユ<00:01.545>ラ<00:01.761>ユ<00:02.121>ラ<00:02.529>と<00:04.353> <00:04.353>歪<00:05.054>ん<00:05.427>だ<00:05.777>空<00:06.521>へ
[00:07.521]<00:07.521>君<00:08.089>の<00:08.505>元<00:09.513>へ<00:09.921>飛<00:10.203>ん<00:10.485>で<00:10.689>ゆ<00:12.254>け`;

const PLAYLIST_JSON_TEMPLATE = `{
  "version": 1,
  "exportedAt": "2026-11-29T12:00:00.000Z",
  "playlists": [
    {
      "id": "naruto-op-1-9",
      "name": "Naruto Opening 1–9",
      "description": "Classic Naruto openings in broadcast order",
      "trackIds": [
        "naruto-op-01",
        "naruto-op-02",
        "naruto-op-03"
      ]
    },
    {
      "id": "shippuden-op-1-20",
      "name": "Naruto Shippuden Opening 1–20",
      "description": "Full Shippuden opening collection",
      "trackIds": [
        "shippuden-op-01",
        "shippuden-op-11"
      ]
    }
  ]
}`;

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface CodeBlockProps {
  title: string;
  code: string;
  downloadFileName?: string;
  downloadMime?: string;
}

const GuideCodeBlock: React.FC<CodeBlockProps> = ({
  title,
  code,
  downloadFileName,
  downloadMime = 'text/plain;charset=utf-8',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0A0C10] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-white/[0.07] bg-[#11141B] flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-slate-400 truncate">{title}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {downloadFileName && (
            <button
              type="button"
              onClick={() => downloadTextFile(code, downloadFileName, downloadMime)}
              className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Template</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="p-3.5 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed select-text">
        {code}
      </pre>
    </div>
  );
};

interface UserGuideContentProps {
  initialTab?: GuideTabId;
  compact?: boolean;
}

export const UserGuideContent: React.FC<UserGuideContentProps> = ({
  initialTab = 'folders',
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTabId>(initialTab);

  const tabs: { id: GuideTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'folders', label: '01. Folder & Import', icon: FolderTree },
    { id: 'config', label: '02. config.yml', icon: FileCode2 },
    { id: 'lyrics', label: '03. 3-Layer LRC', icon: Subtitles },
    { id: 'playlists', label: '04. JSON Playlists', icon: ListMusic },
  ];

  return (
    <div className="space-y-4">
      {/* Segmented Section Tabs */}
      <div
        role="tablist"
        aria-label="User Guide sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-rose-500 text-white'
                  : 'bg-[#161A23] text-slate-300 hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Folder Organization & Importing */}
      {activeTab === 'folders' && (
        <div className={`space-y-4 ${compact ? 'text-xs' : 'text-sm'}`}>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Flexible Media Folder Layout</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Place your audio (<code className="font-mono text-white">.flac</code>,{' '}
              <code className="font-mono text-white">.mp3</code>,{' '}
              <code className="font-mono text-white">.m4a</code>), optional videos (
              <code className="font-mono text-white">.mp4</code>), and{' '}
              <code className="font-mono text-white">.lrc</code> files however you prefer inside one
              root folder—flat, split into <code className="font-mono text-white">audio/</code> &amp;{' '}
              <code className="font-mono text-white">video/</code>, or in nested subfolders. Only{' '}
              <strong className="text-white">one optional root</strong>{' '}
              <code className="font-mono text-white">config.yml</code> is needed.
            </p>
          </div>

          <GuideCodeBlock title="Flexible Directory Layouts (Flat or Subfolders)" code={FOLDER_STRUCTURE_SNIPPET} />

          <div className="rounded-xl bg-[#161A23] border border-white/[0.07] p-4 space-y-2">
            <p className="text-xs font-semibold text-white">How to Import &amp; Auto-Discover</p>
            <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-300 leading-relaxed">
              <li>
                Click <strong className="text-white">Select Media Folder</strong> and pick your root
                folder (for example, <code className="font-mono text-slate-200">My_Anime_Music</code>).
              </li>
              <li>
                Tracks listed in root <code className="font-mono text-slate-200">config.yml</code>{' '}
                link their opening videos and appear as <strong className="text-rose-300">Video</strong>.
                All other audio files are discovered automatically and appear as{' '}
                <strong className="text-white">Audio only</strong> (with embedded tags &amp; matching
                same-name <code className="font-mono text-slate-200">.lrc</code> lyrics).
              </li>
              <li>
                You can also pair a local video with any Audio-only song right inside{' '}
                <strong className="text-white">Sync Editor</strong> and write straight to root{' '}
                <code className="font-mono text-slate-200">config.yml</code>.
              </li>
            </ol>
          </div>

          <div className="space-y-2 pt-1">
            <h4 className="text-xs font-semibold text-white">
              Optional: Instant Scrubbing for Heavy 1440p60 AV1 Videos
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              YouTube AV1 rips often space keyframes 5–10 seconds apart, which takes longer to seek.
              KotoSync automatically catches up at up to 2x speed, or you can optionally re-encode
              openings with 1-second keyframes for instant sub-50ms scrubbing:
            </p>
            <GuideCodeBlock
              title="Optional FFmpeg Fast-Seek Command"
              code={FFMPEG_FAST_SEEK_SNIPPET}
            />
          </div>
        </div>
      )}

      {/* TAB 2: Unified Root config.yml Setup */}
      {activeTab === 'config' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Single Root config.yml</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Keep <strong className="text-white">one</strong>{' '}
              <code className="font-mono text-white">config.yml</code> at the top of your media
              folder listing your synced tracks under <code className="font-mono text-white">tracks:</code>.
              You only need to add songs that have opening videos or custom series tags—audio-only
              songs work automatically without being listed.
            </p>
          </div>

          <GuideCodeBlock
            title="config.yml (Place Once in Your Root Media Folder)"
            code={CONFIG_YML_TEMPLATE}
            downloadFileName="config.yml"
            downloadMime="text/yaml;charset=utf-8"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#161A23] border border-white/[0.07] space-y-1">
              <p className="font-mono text-rose-300 font-medium">Flexible media paths</p>
              <p className="text-slate-400 leading-relaxed">
                Write relative paths (<code className="text-slate-200">video/op1.mp4</code>) or just
                filenames (<code className="text-slate-200">op1.mp4</code>)—KotoSync resolves both
                automatically across subfolders.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#161A23] border border-white/[0.07] space-y-1">
              <p className="font-mono text-rose-300 font-medium">Live Upsert from Sync Editor</p>
              <p className="text-slate-400 leading-relaxed">
                Link local videos and fine-tune <code className="text-slate-200">sync[]</code> live
                in <strong className="text-slate-200">Sync Editor</strong>—clicking{' '}
                <strong className="text-slate-200">Write to Root config.yml</strong> updates only
                that track without touching others.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Multi-Layer LRC Format */}
      {activeTab === 'lyrics' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Multi-Layer LRC Lyrics Format</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              KotoSync prioritizes embedded <code className="font-mono text-white">LYRICS</code>{' '}
              metadata inside <code className="font-mono text-white">.flac</code> /{' '}
              <code className="font-mono text-white">.mp3</code> files first, and automatically falls
              back to <code className="font-mono text-white">media.lrc</code> (or{' '}
              <code className="font-mono text-white">lyrics.lrc</code>).
            </p>
          </div>

          <GuideCodeBlock
            title="lyrics.lrc (Standard + Extended Millisecond Layers)"
            code={LRC_TEMPLATE}
            downloadFileName="lyrics.lrc"
            downloadMime="text/plain;charset=utf-8"
          />

          <GuideCodeBlock
            title="enhanced-word-by-word.lrc (LyricsPlus / A2 Syllable Timing)"
            code={ENHANCED_LRC_TEMPLATE}
            downloadFileName="enhanced-lyrics.lrc"
            downloadMime="text/plain;charset=utf-8"
          />

          <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
            <li>
              <code className="font-mono text-white">[mm:ss.xx]Text</code> renders as the{' '}
              <strong className="text-white">Original</strong> layer (Kanji/Kana or native lyrics).
            </li>
            <li>
              <code className="font-mono text-white">&lt;mm:ss.xxx&gt;Syllable</code> inline tags
              (Enhanced LRC / LyricsPlus) are parsed automatically for instant per-syllable karaoke
              glow highlighting—standalone or combined with <code className="font-mono text-white">[x-romanized]</code>{' '}
              and <code className="font-mono text-white">[x-translated]</code>.
            </li>
            <li>
              <code className="font-mono text-white">[x-romanized:&lt;ms&gt;:&lt;text&gt;]</code>{' '}
              joins by exact integer milliseconds for the main <strong className="text-white">Romanized</strong> line.
            </li>
            <li>
              <code className="font-mono text-white">[x-translated:&lt;ms&gt;:&lt;text&gt;]</code>{' '}
              supports <strong className="text-white">any language</strong> (English, Indonesian,
              etc.) and stays backward-compatible with players like Poweramp and foobar2000.
            </li>
            <li>
              Standard headers like <code className="font-mono text-white">[offset:+/-ms]</code>{' '}
              are automatically applied to both line and per-word timestamps.
            </li>
          </ul>
        </div>
      )}

      {/* TAB 4: JSON Playlists */}
      {activeTab === 'playlists' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Portable JSON Playlist Format</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Create playlists in-app (individually or via{' '}
              <strong className="text-white">Bulk Add by Anime</strong>), then export or import them
              as JSON anytime. Each entry in <code className="font-mono text-white">trackIds</code>{' '}
              matches the lowercase <code className="font-mono text-white">id</code> defined in each
              track&apos;s <code className="font-mono text-white">config.yml</code>.
            </p>
          </div>

          <GuideCodeBlock
            title="kotosync-playlists.json"
            code={PLAYLIST_JSON_TEMPLATE}
            downloadFileName="kotosync-playlists-sample.json"
            downloadMime="application/json;charset=utf-8"
          />

          <div className="rounded-xl bg-[#161A23] border border-white/[0.07] p-3.5 text-xs text-slate-300 leading-relaxed">
            <strong className="text-white">Tip:</strong> Importing a playlist before mounting your
            local folder is completely safe—unmatched track IDs are preserved and activate
            automatically as soon as you select your local media folder.
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// First-Launch Welcome & Onboarding Modal
// ============================================================================

interface OnboardingGuideModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  onSelectFolderAndDismiss: () => void;
}

export const OnboardingGuideModal: React.FC<OnboardingGuideModalProps> = ({
  isOpen,
  onDismiss,
  onSelectFolderAndDismiss,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-end lg:items-center justify-center">
      <div onClick={onDismiss} className="absolute inset-0 bg-black/75 backdrop-blur-xs" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-guide-title"
        className="relative z-10 w-full lg:max-w-[700px] max-h-[92vh] bg-[#11141B] border-t lg:border border-white/[0.1] rounded-t-3xl lg:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile grab bar */}
        <div className="lg:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-rose-500 flex items-center justify-center shrink-0">
              <Disc3 className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <h2
                id="onboarding-guide-title"
                className="text-lg font-bold text-white tracking-tight"
              >
                Welcome to KotoSync
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Quick setup guide for local FLAC folders, config.yml sync, LRC lyrics &amp; JSON
                playlists.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close welcome guide"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Interactive Guide Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <UserGuideContent initialTab="folders" />
        </div>

        {/* Footer CTA Bar */}
        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#0D1017] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-400 inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>You can view this guide anytime in Settings.</span>
          </p>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Start Exploring
            </button>
            <button
              type="button"
              onClick={onSelectFolderAndDismiss}
              className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>Select Media Folder</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
