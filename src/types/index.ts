export type ThemeMode = 'light' | 'paper' | 'dark';

export type FontPreset = 'editorial' | 'sans' | 'serif' | 'mono';

export type PageWidth = 'narrow' | 'a4' | 'wide' | 'full';

export type ViewMode = 'editor' | 'split' | 'source';

export type SidebarTab = 'files' | 'outline';

export type CalloutType = 'note' | 'tip' | 'important' | 'warning' | 'caution';

export interface FrontmatterField {
  key: string;
  value: string;
}

export interface DocumentTab {
  id: string;
  title: string;
  content: string;
  savedContent: string;
  filePath?: string; // Electron absolute file path
  handleId?: string; // In-memory map key for FileSystemFileHandle
  isDirty: boolean;
  isSample?: boolean;
  lastModified: number;
}

export interface FileTreeNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  children?: FileTreeNode[];
  handleId?: string;
}

export interface HeadingItem {
  id: string;
  level: number;
  text: string;
  pos: number;
  index: number;
}

export interface EditorSettings {
  theme: ThemeMode;
  fontPreset: FontPreset;
  fontSize: number; // 14..22 px
  lineHeight: number; // 1.45..1.95
  pageWidth: PageWidth;
  zoom: number; // 75..150 %
  focusMode: boolean;
  autoSave: boolean;
  showPageBorder: boolean;
  showFrontmatter: boolean;
  sidebarOpen: boolean;
  sidebarWidth: number;
  spellCheck: boolean;
}

export interface DocumentStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  headings: number;
  codeBlocks: number;
  tables: number;
  readingMinutes: number;
  speakingMinutes: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'neutral' | 'success' | 'error';
}

export interface RecentFile {
  name: string;
  path?: string;
  openedAt: number;
}

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  getPathForFile?: (file: File) => string | undefined;
  openFileDialog: () => Promise<{ filePath: string; name: string; content: string } | null>;
  openFolderDialog: () => Promise<{ folderPath: string; name: string; tree: FileTreeNode[] } | null>;
  readFile: (filePath: string) => Promise<{ filePath: string; name: string; content: string }>;
  writeFile: (filePath: string, content: string) => Promise<{ ok: boolean; filePath: string }>;
  saveFileDialog: (defaultName: string, content: string) => Promise<{ filePath: string; name: string } | null>;
  saveBinaryDialog: (defaultName: string, filters: Array<{ name: string; extensions: string[] }>, base64: string) => Promise<string | null>;
  createFileInFolder: (folderPath: string, fileName: string, content: string) => Promise<{ filePath: string; name: string }>;
  refreshFolder: (folderPath: string) => Promise<FileTreeNode[]>;
  deleteFile: (filePath: string) => Promise<boolean>;
  renameFile: (oldPath: string, newName: string) => Promise<{ filePath: string; name: string }>;
  showInExplorer: (filePath: string) => Promise<void>;
  onOpenExternalFile: (callback: (payload: { filePath: string; name: string; content: string }) => void) => () => void;
  getInitialFile: () => Promise<{ filePath: string; name: string; content: string } | null>;
  windowMinimize: () => void;
  windowMaximize: () => void;
  windowClose: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizeChange: (callback: (isMax: boolean) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
