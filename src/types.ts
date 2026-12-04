export interface SyncSegment {
  audio_start: number;
  audio_end: number;
  video_start: number;
}

export interface TrackConfigYml {
  id?: string;
  anime?: string;
  sequence?: string;
  media?: {
    audio?: string;
    video?: string;
    lrc?: string;
  };
  sync?: SyncSegment[];
}

export interface RootConfigYml {
  tracks?: TrackConfigYml[];
}

export interface LocalMediaFileOption {
  relativePath: string;
  name: string;
  folderPath: string;
  handle: FileSystemFileHandle;
}

export interface LrcMetadata {
  title?: string;
  artist?: string;
  album?: string;
  by?: string;
  length?: string;
  offsetMs: number;
}

export interface LyricWord {
  timeMs: number;
  timeSec: number;
  endTimeMs: number;
  text: string;
}

export interface LyricLine {
  timeMs: number;
  timeSec: number;
  original?: string;
  originalWords?: LyricWord[];
  romanized?: string;
  romanizedWords?: LyricWord[];
  translated?: string;
  translatedWords?: LyricWord[];
}

export interface ParsedLrc {
  metadata: LrcMetadata;
  lines: LyricLine[];
  hasOriginal: boolean;
  hasRomanized: boolean;
  hasTranslated: boolean;
  hasWordTiming: boolean;
}

export interface LyricLayerVisibility {
  original: boolean;
  romanized: boolean;
  translated: boolean;
}

export interface AppSettings {
  defaultLayers: LyricLayerVisibility;
  morphDurationMs: number;
}

export interface LocalTrackHandles {
  rootDirHandle: FileSystemDirectoryHandle;
  configHandle?: FileSystemFileHandle;
  configFileName: string;
  audioHandle: FileSystemFileHandle;
  videoHandle?: FileSystemFileHandle;
  lrcHandle?: FileSystemFileHandle;
}

export interface TrackRecord {
  id: string;
  source: 'local' | 'demo';
  folderName: string;
  anime: string;
  sequence: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  format: string;
  sampleInfo?: string;
  coverUrl: string | null;
  coverIsObjectUrl: boolean;
  sync: SyncSegment[];
  originalSync: SyncSegment[];
  hasCustomSync: boolean;
  hasVideo: boolean;
  isConfiguredInYaml?: boolean;
  relativeAudioPath?: string;
  relativeVideoPath?: string;
  demoVideoAspect?: number;
  demoAudioProfile?: 'rocks' | 'totsugeki';
  lyricsSource: 'embedded' | 'lrc' | 'none';
  parsedLrc: ParsedLrc;
  rawConfig: TrackConfigYml;
  handles?: LocalTrackHandles;
}

export interface PlaylistRecord {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PlaylistExportBundle {
  version: 1;
  exportedAt: string;
  playlists: {
    id: string;
    name: string;
    description: string;
    trackIds: string[];
  }[];
}

export type BrowseSection =
  | 'home'
  | 'all-tracks'
  | 'series-list'
  | 'series-detail'
  | 'playlists-list'
  | 'playlist-detail'
  | 'folders-list'
  | 'folder-detail'
  | 'search'
  | 'settings';

export interface BrowseRoute {
  section: BrowseSection;
  seriesName?: string;
  playlistId?: string;
  folderName?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  message: string;
}

export type PermissionMode = 'read' | 'readwrite';

export interface FileSystemPermissionDescriptor {
  mode?: PermissionMode;
}

export interface ExtendedFileSystemHandle extends FileSystemHandle {
  queryPermission?: (descriptor?: FileSystemPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: FileSystemPermissionDescriptor) => Promise<PermissionState>;
}

export interface ExtendedDirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor?: FileSystemPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: FileSystemPermissionDescriptor) => Promise<PermissionState>;
}
