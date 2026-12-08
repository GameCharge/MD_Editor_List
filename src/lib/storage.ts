import type { DocumentTab, EditorSettings, RecentFile } from '../types';

const SETTINGS_KEY = 'listmd_settings_v1';
const TABS_KEY = 'listmd_tabs_v1';
const ACTIVE_TAB_KEY = 'listmd_active_tab_v1';
const RECENT_KEY = 'listmd_recent_v1';

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'light',
  fontPreset: 'editorial',
  fontSize: 16,
  lineHeight: 1.68,
  pageWidth: 'a4',
  zoom: 100,
  focusMode: false,
  autoSave: false,
  showPageBorder: true,
  showFrontmatter: true,
  sidebarOpen: true,
  sidebarWidth: 264,
  spellCheck: true,
};

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<EditorSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      fontSize: clamp(Number(parsed.fontSize ?? DEFAULT_SETTINGS.fontSize), 13, 24),
      lineHeight: clamp(Number(parsed.lineHeight ?? DEFAULT_SETTINGS.lineHeight), 1.35, 2.1),
      zoom: clamp(Number(parsed.zoom ?? DEFAULT_SETTINGS.zoom), 50, 220),
      sidebarWidth: clamp(Number(parsed.sidebarWidth ?? DEFAULT_SETTINGS.sidebarWidth), 210, 420),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: EditorSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

interface StoredTab {
  id: string;
  title: string;
  content: string;
  savedContent: string;
  filePath?: string;
  isDirty: boolean;
  isSample?: boolean;
  lastModified: number;
}

export function loadTabs(): DocumentTab[] | null {
  try {
    const raw = localStorage.getItem(TABS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTab[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((t) => ({
      id: String(t.id),
      title: String(t.title || 'Без названия.md'),
      content: String(t.content ?? ''),
      savedContent: String(t.savedContent ?? t.content ?? ''),
      filePath: t.filePath,
      isDirty: Boolean(t.isDirty),
      isSample: Boolean(t.isSample),
      lastModified: Number(t.lastModified || Date.now()),
    }));
  } catch {
    return null;
  }
}

export function saveTabs(tabs: DocumentTab[], activeId: string): void {
  try {
    const compact: StoredTab[] = tabs.map((t) => ({
      id: t.id,
      title: t.title,
      content: t.content,
      savedContent: t.savedContent,
      filePath: t.filePath,
      isDirty: t.isDirty,
      isSample: t.isSample,
      lastModified: t.lastModified,
    }));
    localStorage.setItem(TABS_KEY, JSON.stringify(compact));
    localStorage.setItem(ACTIVE_TAB_KEY, activeId);
  } catch {
    // Ignore quota errors (e.g. huge embedded images)
  }
}

export function loadActiveTabId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_TAB_KEY);
  } catch {
    return null;
  }
}

export function loadRecentFiles(): RecentFile[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentFile[];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function pushRecentFile(entry: RecentFile): RecentFile[] {
  const existing = loadRecentFiles().filter((r) =>
    entry.path ? r.path !== entry.path : r.name !== entry.name
  );
  const next = [entry, ...existing].slice(0, 12);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, val));
}
