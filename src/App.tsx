import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { BookOpen, Download, FileUp, X } from 'lucide-react';
import type {
  DocumentTab,
  EditorSettings,
  FileTreeNode,
  FrontmatterField,
  HeadingItem,
  RecentFile,
  SidebarTab,
  ToastItem,
  ViewMode,
} from './types';
import { buildEditorExtensions } from './editor/extensions';
import { SlashCommand } from './editor/SlashCommand';
import { TitleBar } from './components/TitleBar';
import { RibbonToolbar } from './components/RibbonToolbar';
import { SelectionBubble } from './components/SelectionBubble';
import { TableActionBar } from './components/TableActionBar';
import { Sidebar } from './components/Sidebar';
import { FrontmatterBar } from './components/FrontmatterBar';
import { SourceEditor } from './components/SourceEditor';
import { FindReplaceBar } from './components/FindReplaceBar';
import { StatusBar } from './components/StatusBar';
import {
  ImageLightbox,
  ImageModal,
  LinkModal,
  ShortcutsModal,
  TemplatesModal,
} from './components/Modals';
import {
  computeDocumentStats,
  extractHeadingsFromMarkdown,
  joinFrontmatter,
  jsonToMarkdown,
  markdownToHtml,
  serializeFrontmatter,
  splitFrontmatter,
} from './lib/markdown';
import {
  copyRichHtml,
  exportAsDocx,
  exportAsHtml,
  exportAsMarkdown,
} from './lib/exporters';
import {
  createFileInOpenedFolder,
  ensureMdExtension,
  fileToDataUrl,
  isElectronEnv,
  isMarkdownFileName,
  openMarkdownFile,
  openMarkdownFolder,
  readTreeFile,
  refreshFolderTree,
  saveMarkdownFile,
} from './lib/fileService';
import { MEETING_SAMPLE, WELCOME_DOC, type DocumentTemplate } from './lib/samples';
import {
  loadActiveTabId,
  loadRecentFiles,
  loadSettings,
  loadTabs,
  pushRecentFile,
  saveSettings,
  saveTabs,
} from './lib/storage';

function uid(prefix = 'doc'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialTabs(): DocumentTab[] {
  const restored = loadTabs();
  if (restored && restored.length > 0) return restored;
  return [
    {
      id: 'welcome',
      title: 'Добро пожаловать.md',
      content: WELCOME_DOC,
      savedContent: WELCOME_DOC,
      isDirty: false,
      isSample: true,
      lastModified: Date.now(),
    },
    {
      id: 'meeting',
      title: 'Планирование релиза.md',
      content: MEETING_SAMPLE,
      savedContent: MEETING_SAMPLE,
      isDirty: false,
      isSample: true,
      lastModified: Date.now(),
    },
  ];
}

interface SourceMatch {
  start: number;
  end: number;
}

function findTextMatches(haystack: string, needle: string, caseSensitive: boolean): SourceMatch[] {
  if (!needle) return [];
  const src = caseSensitive ? haystack : haystack.toLowerCase();
  const q = caseSensitive ? needle : needle.toLowerCase();
  const matches: SourceMatch[] = [];
  let idx = 0;
  while (idx <= src.length - q.length) {
    const found = src.indexOf(q, idx);
    if (found === -1) break;
    matches.push({ start: found, end: found + needle.length });
    idx = found + Math.max(1, needle.length);
  }
  return matches;
}

export function App() {
  const isElectron = isElectronEnv();

  const [settings, setSettings] = useState<EditorSettings>(() => loadSettings());
  const [tabs, setTabs] = useState<DocumentTab[]>(() => createInitialTabs());
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    const saved = loadActiveTabId();
    const initial = createInitialTabs();
    return saved && initial.some((t) => t.id === saved) ? saved : initial[0].id;
  });

  const [viewMode, setViewMode] = useState<ViewMode>('editor');
  const [readingMode, setReadingMode] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('outline');
  const [isMaximized, setIsMaximized] = useState(false);

  // Opened workspace folder
  const [folder, setFolder] = useState<{
    name: string;
    path: string;
    handleId?: string;
    tree: FileTreeNode[];
  } | null>(null);
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>(() => loadRecentFiles());

  // Navigation & scroll state
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [activeHeadingIdx, setActiveHeadingIdx] = useState(0);
  const [readingProgress, setReadingProgress] = useState(0);

  // Find & Replace
  const [findOpen, setFindOpen] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [sourceMatchIdx, setSourceMatchIdx] = useState(0);
  const [, setSearchTick] = useState(0);

  // Modals & UI feedback
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkInitial, setLinkInitial] = useState({ href: '', text: '' });
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('Новая заметка.md');
  const [lightbox, setLightbox] = useState<{ src: string | null; alt: string }>({ src: null, alt: '' });
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [zoomHud, setZoomHud] = useState<number | null>(null);
  const zoomHudTimerRef = useRef<number | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Refs for sync & DOM
  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const isApplyingExternalRef = useRef(false);
  const loadedTabIdRef = useRef<string | null>(null);
  const frontmatterRawRef = useRef<string | null>(splitFrontmatter(activeTab.content).raw);
  const sourceSyncTimerRef = useRef<number | null>(null);
  const deskScrollerRef = useRef<HTMLDivElement>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const sourceTextareaRef = useRef<HTMLTextAreaElement>(null);

  const extensions = useMemo(() => buildEditorExtensions(), []);

  const showToast = useCallback((message: string, tone: ToastItem['tone'] = 'neutral') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const updateSettings = useCallback((patch: Partial<EditorSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // Apply theme & font data attributes to root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-font', settings.fontPreset);
  }, [settings.theme, settings.fontPreset]);

  // Update browser/window title
  useEffect(() => {
    document.title = `${activeTab.isDirty ? '● ' : ''}${activeTab.title} — Лист`;
  }, [activeTab.title, activeTab.isDirty]);

  // Persist tabs to localStorage (debounced)
  useEffect(() => {
    const t = window.setTimeout(() => saveTabs(tabs, activeTab.id), 450);
    return () => window.clearTimeout(t);
  }, [tabs, activeTab.id]);

  // Sync Electron maximize state
  useEffect(() => {
    if (!window.electronAPI?.isElectron) return;
    window.electronAPI.isMaximized().then(setIsMaximized).catch(() => {});
    return window.electronAPI.onMaximizeChange(setIsMaximized);
  }, []);

  // Lightbox custom event from ImageView
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ src: string; alt: string }>).detail;
      if (detail?.src) setLightbox({ src: detail.src, alt: detail.alt || '' });
    };
    window.addEventListener('listmd:open-lightbox', onOpen);
    return () => window.removeEventListener('listmd:open-lightbox', onOpen);
  }, []);

  const updateActiveTabContent = useCallback((nextContent: string) => {
    const currentId = activeTabRef.current.id;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === currentId
          ? {
              ...tab,
              content: nextContent,
              isDirty: nextContent !== tab.savedContent,
              lastModified: Date.now(),
            }
          : tab
      )
    );
  }, []);

  const editor = useEditor({
    extensions,
    content: markdownToHtml(activeTab.content),
    editable: !readingMode,
    editorProps: {
      attributes: {
        spellcheck: String(settings.spellCheck),
      },
      handleClick(view, _pos, event) {
        const target = (event.target as HTMLElement | null)?.closest('a');
        if (!target) return false;
        const href = target.getAttribute('href');
        if (!href) return false;
        // Open link on click in Reading mode, or Ctrl/Cmd+Click in Editor mode
        if (!view.editable || event.ctrlKey || event.metaKey) {
          event.preventDefault();
          if (href.startsWith('#')) return true;
          window.open(href, '_blank', 'noopener,noreferrer');
          return true;
        }
        return false;
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []);
        const image = files.find((f) => f.type.startsWith('image/'));
        if (!image) return false;
        event.preventDefault();
        fileToDataUrl(image)
          .then((src) => {
            const node = view.state.schema.nodes.image?.create({
              src,
              alt: image.name.replace(/\.[^.]+$/, ''),
            });
            if (node) {
              view.dispatch(view.state.tr.replaceSelectionWith(node));
              showToast('Изображение вставлено', 'success');
            }
          })
          .catch(() => showToast('Не удалось вставить изображение', 'error'));
        return true;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files ?? []);
        const image = files.find((f) => f.type.startsWith('image/'));
        if (!image) return false;
        event.preventDefault();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        fileToDataUrl(image)
          .then((src) => {
            const node = view.state.schema.nodes.image?.create({
              src,
              alt: image.name.replace(/\.[^.]+$/, ''),
            });
            if (node) {
              const pos = coords?.pos ?? view.state.selection.from;
              view.dispatch(view.state.tr.insert(pos, node));
              showToast('Изображение добавлено', 'success');
            }
          })
          .catch(() => showToast('Не удалось добавить изображение', 'error'));
        return true;
      },
    },
    onUpdate({ editor: ed, transaction }) {
      if (isApplyingExternalRef.current || !transaction.docChanged) return;
      if (transaction.getMeta('addToHistory') === false && !transaction.getMeta('listmdUserEdit')) {
        return;
      }
      const md = jsonToMarkdown(ed.getJSON(), frontmatterRawRef.current);
      updateActiveTabContent(md);
    },
  });

  // Update spellcheck attribute dynamically
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.view.dom.setAttribute('spellcheck', String(settings.spellCheck));
  }, [editor, settings.spellCheck]);

  // Toggle editable when entering/leaving reading mode
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!readingMode);
  }, [editor, readingMode]);

  // Sync TipTap whenever active tab changes
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (loadedTabIdRef.current === activeTab.id) return;
    loadedTabIdRef.current = activeTab.id;
    frontmatterRawRef.current = splitFrontmatter(activeTab.content).raw;

    isApplyingExternalRef.current = true;
    editor.commands.setContent(markdownToHtml(activeTab.content), false);
    if (editor.state.doc.content.size > 1) {
      editor.commands.setTextSelection(1);
    }
    isApplyingExternalRef.current = false;

    if (deskScrollerRef.current) {
      deskScrollerRef.current.scrollTop = 0;
    }
    setReadingProgress(0);
    setActiveHeadingIdx(0);
  }, [editor, activeTab.id, activeTab.content]);

  // Also refresh TipTap when leaving pure Source mode back into Editor/Split
  const prevViewModeRef = useRef<ViewMode>(viewMode);
  useEffect(() => {
    const prev = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;
    if (!editor || editor.isDestroyed) return;
    if (prev === 'source' && viewMode !== 'source') {
      frontmatterRawRef.current = splitFrontmatter(activeTabRef.current.content).raw;
      isApplyingExternalRef.current = true;
      editor.commands.setContent(markdownToHtml(activeTabRef.current.content), false);
      isApplyingExternalRef.current = false;
    }
  }, [editor, viewMode]);

  // Extract live outline headings
  useEffect(() => {
    if (viewMode === 'source' || !editor || editor.isDestroyed) {
      const items = extractHeadingsFromMarkdown(activeTab.content).map((h) => ({
        id: `h-${h.index}`,
        level: h.level,
        text: h.text,
        pos: 0,
        index: h.index,
      }));
      setHeadings(items);
      return;
    }

    const collect = () => {
      const next: HeadingItem[] = [];
      let idx = 0;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
          next.push({
            id: `h-${idx}`,
            level: Number(node.attrs.level || 1),
            text: node.textContent.trim(),
            pos,
            index: idx++,
          });
        }
      });
      setHeadings(next);
    };

    collect();
    editor.on('update', collect);
    return () => {
      editor.off('update', collect);
    };
  }, [editor, activeTab.id, activeTab.content, viewMode]);

  // Scroll spy & reading progress bar
  const handleDeskScroll = useCallback(() => {
    const scroller = deskScrollerRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    setReadingProgress(maxScroll > 0 ? Math.min(100, Math.max(0, (scroller.scrollTop / maxScroll) * 100)) : 0);

    const prose = editorContainerRef.current?.querySelector('.ProseMirror');
    if (!prose) return;
    const headingEls = Array.from(prose.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    if (headingEls.length === 0) return;

    const topOffset = scroller.getBoundingClientRect().top + 96;
    let activeIdx = 0;
    for (let i = 0; i < headingEls.length; i++) {
      const rect = headingEls[i].getBoundingClientRect();
      if (rect.top <= topOffset) activeIdx = i;
      else break;
    }
    setActiveHeadingIdx(activeIdx);
  }, []);

  const handleJumpToHeading = useCallback(
    (item: HeadingItem) => {
      if (viewMode === 'source') {
        const ta = sourceTextareaRef.current;
        if (!ta) return;
        const lines = activeTabRef.current.content.split('\n');
        let foundIdx = 0;
        let charPos = 0;
        let inFence = false;
        for (const line of lines) {
          if (/^(`{3,}|~{3,})/.test(line.trim())) inFence = !inFence;
          else if (!inFence && /^#{1,6}\s+/.test(line)) {
            if (foundIdx === item.index) {
              ta.focus();
              ta.setSelectionRange(charPos, charPos + line.length);
              const lineNo = activeTabRef.current.content.slice(0, charPos).split('\n').length;
              ta.scrollTop = Math.max(0, (lineNo - 4) * 22);
              break;
            }
            foundIdx++;
          }
          charPos += line.length + 1;
        }
        setActiveHeadingIdx(item.index);
        return;
      }

      const prose = editorContainerRef.current?.querySelector('.ProseMirror');
      const headingEls = prose ? Array.from(prose.querySelectorAll('h1, h2, h3, h4, h5, h6')) : [];
      const target = headingEls[item.index] as HTMLElement | undefined;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveHeadingIdx(item.index);
      }
      if (editor && !readingMode && item.pos > 0) {
        editor.commands.setTextSelection(item.pos + 1);
      }
    },
    [editor, readingMode, viewMode]
  );

  // Source editor editing -> debounced sync into TipTap in Split mode
  const handleSourceChange = useCallback(
    (nextMd: string) => {
      frontmatterRawRef.current = splitFrontmatter(nextMd).raw;
      updateActiveTabContent(nextMd);

      if (viewMode === 'split' && editor && !editor.isDestroyed) {
        if (sourceSyncTimerRef.current) window.clearTimeout(sourceSyncTimerRef.current);
        sourceSyncTimerRef.current = window.setTimeout(() => {
          isApplyingExternalRef.current = true;
          editor.commands.setContent(markdownToHtml(nextMd), false);
          isApplyingExternalRef.current = false;
        }, 140);
      }
    },
    [editor, updateActiveTabContent, viewMode]
  );

  // Frontmatter helpers
  const parsedFm = useMemo(() => splitFrontmatter(activeTab.content), [activeTab.content]);

  const handleFrontmatterChange = useCallback(
    (fields: FrontmatterField[] | null) => {
      const nextRaw = fields ? serializeFrontmatter(fields) : null;
      frontmatterRawRef.current = nextRaw;
      const { body } = splitFrontmatter(activeTabRef.current.content);
      updateActiveTabContent(joinFrontmatter(nextRaw, body));
    },
    [updateActiveTabContent]
  );

  const handleAddFrontmatter = useCallback(() => {
    const cleanTitle = activeTabRef.current.title.replace(/\.(md|markdown|txt)$/i, '');
    handleFrontmatterChange([
      { key: 'title', value: cleanTitle },
      { key: 'date', value: new Date().toISOString().slice(0, 10) },
      { key: 'author', value: '' },
      { key: 'tags', value: '[]' },
    ]);
    showToast('Свойства YAML добавлены');
  }, [handleFrontmatterChange, showToast]);

  // Document stats
  const stats = useMemo(() => computeDocumentStats(activeTab.content), [activeTab.content]);

  // Open opened-file result in tab (or focus existing tab)
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  const openOrFocusFile = useCallback(
    (file: { name: string; content: string; filePath?: string; handleId?: string }) => {
      const existing = tabsRef.current.find(
        (t) =>
          (file.filePath && t.filePath === file.filePath) ||
          (file.handleId && t.handleId === file.handleId)
      );
      if (existing) {
        // Refresh content from disk if unchanged locally
        if (!existing.isDirty && existing.content !== file.content) {
          setTabs((prev) =>
            prev.map((t) =>
              t.id === existing.id
                ? { ...t, content: file.content, savedContent: file.content, lastModified: Date.now() }
                : t
            )
          );
          loadedTabIdRef.current = null;
        }
        setActiveTabId(existing.id);
      } else {
        const created: DocumentTab = {
          id: uid('tab'),
          title: file.name,
          content: file.content,
          savedContent: file.content,
          filePath: file.filePath,
          handleId: file.handleId,
          isDirty: false,
          lastModified: Date.now(),
        };
        setTabs((prev) => [...prev, created]);
        setActiveTabId(created.id);
      }
      setRecentFiles(pushRecentFile({ name: file.name, path: file.filePath, openedAt: Date.now() }));
    },
    []
  );

  // Electron CLI startup file & external open
  useEffect(() => {
    if (!window.electronAPI?.isElectron) return;
    window.electronAPI
      .getInitialFile()
      .then((file) => {
        if (file) openOrFocusFile(file);
      })
      .catch(() => {});
    return window.electronAPI.onOpenExternalFile((file) => {
      openOrFocusFile(file);
      showToast(`Открыт файл ${file.name}`);
    });
  }, [openOrFocusFile, showToast]);

  // File actions
  const handleNewTab = useCallback((tpl?: DocumentTemplate) => {
    const newTab: DocumentTab = {
      id: uid('tab'),
      title: tpl ? tpl.fileName : 'Новый документ.md',
      content: tpl ? tpl.content : '# Новый документ\n\n',
      savedContent: tpl ? tpl.content : '# Новый документ\n\n',
      isDirty: false,
      lastModified: Date.now(),
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setReadingMode(false);
    requestAnimationFrame(() => editor?.commands.focus('end'));
  }, [editor]);

  const handleCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const target = prev.find((t) => t.id === id);
        if (target?.isDirty && (target.filePath || target.handleId)) {
          const ok = window.confirm(`В файле «${target.title}» есть несохранённые изменения. Закрыть без сохранения?`);
          if (!ok) return prev;
        }
        const idx = prev.findIndex((t) => t.id === id);
        const next = prev.filter((t) => t.id !== id);
        if (activeTabId === id) {
          const fallback = next[Math.max(0, idx - 1)] ?? next[0];
          setActiveTabId(fallback.id);
        }
        return next;
      });
    },
    [activeTabId]
  );

  const handleRenameTab = useCallback(
    async (id: string, rawName: string) => {
      const nextName = ensureMdExtension(rawName);
      const tab = tabs.find((t) => t.id === id);
      if (!tab || tab.title === nextName) return;

      if (tab.filePath && window.electronAPI?.isElectron) {
        try {
          const renamed = await window.electronAPI.renameFile(tab.filePath, nextName);
          setTabs((prev) =>
            prev.map((t) =>
              t.id === id ? { ...t, title: renamed.name, filePath: renamed.filePath } : t
            )
          );
          if (folder) {
            const tree = await refreshFolderTree(folder);
            setFolder((f) => (f ? { ...f, tree } : f));
          }
          showToast(`Переименован в ${renamed.name}`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Не удалось переименовать файл', 'error');
          return;
        }
      }

      setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, title: nextName } : t)));
    },
    [folder, showToast, tabs]
  );

  const handleOpenFile = useCallback(async () => {
    try {
      const res = await openMarkdownFile();
      if (!res) return;
      openOrFocusFile(res);
      showToast(`Открыт ${res.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось открыть файл', 'error');
    }
  }, [openOrFocusFile, showToast]);

  const handleOpenFolder = useCallback(async () => {
    try {
      const res = await openMarkdownFolder();
      if (!res) return;
      setFolder(res);
      setSidebarTab('files');
      updateSettings({ sidebarOpen: true });
      showToast(`Папка «${res.name}» открыта`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось открыть папку', 'error');
    }
  }, [showToast, updateSettings]);

  const handleRefreshFolder = useCallback(async () => {
    if (!folder) return;
    try {
      const tree = await refreshFolderTree(folder);
      setFolder((prev) => (prev ? { ...prev, tree } : prev));
      showToast('Список файлов обновлён');
    } catch {
      showToast('Не удалось обновить папку', 'error');
    }
  }, [folder, showToast]);

  const handleOpenTreeFile = useCallback(
    async (node: FileTreeNode) => {
      try {
        const res = await readTreeFile(node);
        openOrFocusFile(res);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Не удалось прочитать файл', 'error');
      }
    },
    [openOrFocusFile, showToast]
  );

  const handleOpenRecent = useCallback(
    async (item: RecentFile) => {
      if (!item.path || !window.electronAPI?.isElectron) return;
      try {
        const res = await window.electronAPI.readFile(item.path);
        openOrFocusFile(res);
      } catch {
        showToast('Файл не найден или был перемещён', 'error');
      }
    },
    [openOrFocusFile, showToast]
  );

  const handleCreateInFolderConfirm = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!folder || !newFileName.trim()) return;
      try {
        const cleanTitle = newFileName.trim().replace(/\.(md|markdown)$/i, '');
        const created = await createFileInOpenedFolder(
          folder,
          newFileName.trim(),
          `# ${cleanTitle}\n\n`
        );
        if (created) {
          openOrFocusFile(created);
          const tree = await refreshFolderTree(folder);
          setFolder((prev) => (prev ? { ...prev, tree } : prev));
          showToast(`Создан файл ${created.name}`, 'success');
        }
        setNewFileModalOpen(false);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Не удалось создать файл', 'error');
      }
    },
    [folder, newFileName, openOrFocusFile, showToast]
  );

  const handleSave = useCallback(
    async (forceSaveAs = false, silent = false) => {
      const tab = activeTabRef.current;
      try {
        const result = await saveMarkdownFile({
          title: tab.title,
          content: tab.content,
          filePath: tab.filePath,
          handleId: tab.handleId,
          forceSaveAs,
        });
        if (!result) return;
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tab.id
              ? {
                  ...t,
                  title: result.name,
                  filePath: result.filePath ?? t.filePath,
                  handleId: result.handleId ?? t.handleId,
                  savedContent: tab.content,
                  isDirty: false,
                  isSample: false,
                }
              : t
          )
        );
        if (!silent) {
          showToast(
            result.method === 'disk'
              ? `Сохранено: ${result.name}`
              : `Скачан файл ${result.name}`,
            'success'
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Ошибка при сохранении', 'error');
      }
    },
    [showToast]
  );

  // Auto-save for files linked to real disk path / FileSystemFileHandle
  useEffect(() => {
    if (!settings.autoSave) return;
    if (!activeTab.isDirty) return;
    if (!activeTab.filePath && !activeTab.handleId) return;
    const timer = window.setTimeout(() => {
      void handleSave(false, true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [settings.autoSave, activeTab.isDirty, activeTab.content, activeTab.filePath, activeTab.handleId, handleSave]);

  // Export actions
  const getRenderedProse = () =>
    editorContainerRef.current?.querySelector('.ProseMirror') as HTMLElement | null;

  const handleExportMd = async () => {
    const ok = await exportAsMarkdown(activeTab.title, activeTab.content);
    if (ok) showToast('Экспортировано в Markdown (.md)', 'success');
  };

  const handleExportHtml = async () => {
    const ok = await exportAsHtml(
      activeTab.title,
      activeTab.content,
      settings.theme,
      viewMode !== 'source' ? getRenderedProse() : null
    );
    if (ok) showToast('Экспортировано в HTML', 'success');
  };

  const handleExportDocx = async () => {
    if (!editor) return;
    try {
      showToast('Формируем документ Word…');
      // Ensure TipTap JSON reflects source if currently in pure source mode
      if (viewMode === 'source') {
        isApplyingExternalRef.current = true;
        editor.commands.setContent(markdownToHtml(activeTab.content), false);
        isApplyingExternalRef.current = false;
      }
      const ok = await exportAsDocx(activeTab.title, editor.getJSON());
      if (ok) showToast('Экспортировано в Word (.docx)', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка экспорта в .docx', 'error');
    }
  };

  const handlePrintPdf = () => {
    if (viewMode === 'source') {
      setViewMode('editor');
      setTimeout(() => window.print(), 220);
    } else {
      window.print();
    }
  };

  const handleCopyHtml = async () => {
    try {
      await copyRichHtml(activeTab.content, viewMode !== 'source' ? getRenderedProse() : null);
      showToast('Скопировано с форматированием', 'success');
    } catch {
      showToast('Не удалось скопировать в буфер', 'error');
    }
  };

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(activeTab.content);
      showToast('Markdown скопирован', 'success');
    } catch {
      showToast('Не удалось скопировать в буфер', 'error');
    }
  };

  // Link & Image Modals
  const openLinkModal = useCallback(() => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');
    const currentHref = String(editor.getAttributes('link')?.href ?? '');
    setLinkInitial({ href: currentHref, text: selectedText });
    setLinkModalOpen(true);
  }, [editor]);

  const handleLinkSubmit = (href: string, text: string) => {
    if (!editor) return;
    const { empty } = editor.state.selection;
    if (empty) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: text || href,
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } else if (text && text !== linkInitial.text) {
      editor
        .chain()
        .focus()
        .deleteSelection()
        .insertContent({
          type: 'text',
          text,
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
    setLinkModalOpen(false);
  };

  // Find & Replace unified handlers
  const sourceMatches = useMemo(
    () => (viewMode === 'source' ? findTextMatches(activeTab.content, findQuery, caseSensitive) : []),
    [viewMode, activeTab.content, findQuery, caseSensitive]
  );

  const selectSourceMatch = useCallback(
    (matches: SourceMatch[], idx: number) => {
      const ta = sourceTextareaRef.current;
      if (!ta || matches.length === 0) return;
      const m = matches[idx];
      ta.focus();
      ta.setSelectionRange(m.start, m.end);
    },
    []
  );

  const handleFindQueryChange = (q: string) => {
    setFindQuery(q);
    if (viewMode === 'source') {
      setSourceMatchIdx(0);
    } else if (editor) {
      editor.commands.setSearchTerm(q);
      setSearchTick((n) => n + 1);
    }
  };

  const handleReplaceQueryChange = (r: string) => {
    setReplaceQuery(r);
    editor?.commands.setReplaceTerm(r);
  };

  const handleToggleCase = () => {
    const next = !caseSensitive;
    setCaseSensitive(next);
    if (viewMode === 'source') {
      setSourceMatchIdx(0);
    } else if (editor) {
      editor.commands.setCaseSensitive(next);
      setSearchTick((n) => n + 1);
    }
  };

  const handleFindNext = () => {
    if (viewMode === 'source') {
      if (sourceMatches.length === 0) return;
      const next = (sourceMatchIdx + 1) % sourceMatches.length;
      setSourceMatchIdx(next);
      selectSourceMatch(sourceMatches, next);
    } else if (editor) {
      editor.commands.nextSearchResult();
      setSearchTick((n) => n + 1);
    }
  };

  const handleFindPrev = () => {
    if (viewMode === 'source') {
      if (sourceMatches.length === 0) return;
      const prev = (sourceMatchIdx - 1 + sourceMatches.length) % sourceMatches.length;
      setSourceMatchIdx(prev);
      selectSourceMatch(sourceMatches, prev);
    } else if (editor) {
      editor.commands.prevSearchResult();
      setSearchTick((n) => n + 1);
    }
  };

  const handleReplaceOne = () => {
    if (viewMode === 'source') {
      if (sourceMatches.length === 0) return;
      const m = sourceMatches[sourceMatchIdx] ?? sourceMatches[0];
      const next =
        activeTab.content.slice(0, m.start) + replaceQuery + activeTab.content.slice(m.end);
      handleSourceChange(next);
    } else if (editor) {
      editor.commands.setReplaceTerm(replaceQuery);
      editor.commands.replaceCurrentMatch();
      setSearchTick((n) => n + 1);
    }
  };

  const handleReplaceAll = () => {
    if (viewMode === 'source') {
      if (sourceMatches.length === 0) return;
      let next = activeTab.content;
      for (let i = sourceMatches.length - 1; i >= 0; i--) {
        const m = sourceMatches[i];
        next = next.slice(0, m.start) + replaceQuery + next.slice(m.end);
      }
      handleSourceChange(next);
      showToast(`Заменено совпадений: ${sourceMatches.length}`);
    } else if (editor) {
      const count = editor.storage.searchReplace?.results?.length ?? 0;
      editor.commands.setReplaceTerm(replaceQuery);
      editor.commands.replaceAllMatches();
      setSearchTick((n) => n + 1);
      if (count > 0) showToast(`Заменено совпадений: ${count}`);
    }
  };

  const handleCloseFind = () => {
    setFindOpen(false);
    editor?.commands.clearSearch();
    setSearchTick((n) => n + 1);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'Escape' && readingMode) {
        setReadingMode(false);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setReadingMode((r) => !r);
        return;
      }

      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === 's') {
        e.preventDefault();
        void handleSave(e.shiftKey);
      } else if (key === 'o') {
        e.preventDefault();
        void handleOpenFile();
      } else if (key === 'n') {
        e.preventDefault();
        handleNewTab();
      } else if (key === 'f') {
        e.preventDefault();
        setFindOpen(true);
        setShowReplace(false);
      } else if (key === 'h') {
        e.preventDefault();
        setFindOpen(true);
        setShowReplace(true);
      } else if (key === 'k' && viewMode !== 'source' && !readingMode) {
        e.preventDefault();
        openLinkModal();
      } else if (e.key === '\\') {
        e.preventDefault();
        updateSettings({ sidebarOpen: !settings.sidebarOpen });
      } else if (e.key === '1') {
        e.preventDefault();
        setReadingMode(false);
        setViewMode('editor');
      } else if (e.key === '2') {
        e.preventDefault();
        setReadingMode(false);
        setViewMode('split');
      } else if (e.key === '3') {
        e.preventDefault();
        setReadingMode(false);
        setViewMode('source');
      } else if (e.key === '/') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setSettings((prev) => {
          const nextZoom = Math.min(220, prev.zoom + 10);
          const next = { ...prev, zoom: nextZoom };
          saveSettings(next);
          return next;
        });
      } else if (e.key === '-') {
        e.preventDefault();
        setSettings((prev) => {
          const nextZoom = Math.max(50, prev.zoom - 10);
          const next = { ...prev, zoom: nextZoom };
          saveSettings(next);
          return next;
        });
      } else if (e.key === '0') {
        e.preventDefault();
        updateSettings({ zoom: 100 });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNewTab,
    handleOpenFile,
    handleSave,
    openLinkModal,
    readingMode,
    settings.sidebarOpen,
    updateSettings,
    viewMode,
  ]);

  const zoomRef = useRef(settings.zoom);
  zoomRef.current = settings.zoom;

  const flashZoomHud = useCallback((val: number) => {
    setZoomHud(val);
    if (zoomHudTimerRef.current) window.clearTimeout(zoomHudTimerRef.current);
    zoomHudTimerRef.current = window.setTimeout(() => setZoomHud(null), 900);
  }, []);

  // Smooth Ctrl + Mouse Wheel (and trackpad pinch) document zoom
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      if (e.deltaY === 0) return;

      const step = Math.abs(e.deltaY) < 40 ? 5 : 10;
      const delta = e.deltaY < 0 ? step : -step;
      const nextZoom = Math.min(220, Math.max(50, Math.round((zoomRef.current + delta) / 5) * 5));
      if (nextZoom === zoomRef.current) return;

      zoomRef.current = nextZoom;
      updateSettings({ zoom: nextZoom });
      flashZoomHud(nextZoom);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      if (zoomHudTimerRef.current) window.clearTimeout(zoomHudTimerRef.current);
    };
  }, [flashZoomHud, updateSettings]);

  // Drag & Drop .md files anywhere on window
  const dragDepthRef = useRef(0);
  const handleWindowDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepthRef.current++;
    const items = Array.from(e.dataTransfer.items);
    const hasImage = items.some((it) => it.type.startsWith('image/'));
    if (!hasImage) setIsDraggingFile(true);
  };
  const handleWindowDragLeave = () => {
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFile(false);
  };
  const handleWindowDrop = async (e: React.DragEvent) => {
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
    const files = Array.from(e.dataTransfer.files);
    const mdFiles = files.filter((f) => isMarkdownFileName(f.name));
    if (mdFiles.length === 0) return;
    e.preventDefault();
    for (const file of mdFiles) {
      const content = await file.text();
      const electronPath =
        window.electronAPI?.getPathForFile?.(file) ?? (file as File & { path?: string }).path;
      openOrFocusFile({ name: file.name, content, filePath: electronPath });
    }
    showToast(
      mdFiles.length === 1 ? `Открыт файл ${mdFiles[0].name}` : `Открыто файлов: ${mdFiles.length}`,
      'success'
    );
  };

  // Warn before closing if disk-linked file has unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasUnsavedDisk = tabs.some((t) => t.isDirty && (t.filePath || t.handleId));
      if (hasUnsavedDisk) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [tabs]);

  const matchCount =
    viewMode === 'source'
      ? sourceMatches.length
      : (editor?.storage.searchReplace?.results?.length ?? 0);
  const activeMatchIndex =
    viewMode === 'source'
      ? Math.min(sourceMatchIdx, Math.max(0, sourceMatches.length - 1))
      : Math.max(0, editor?.storage.searchReplace?.currentIndex ?? 0);

  const showSourcePane = !readingMode && (viewMode === 'source' || viewMode === 'split');
  const showPaperPane = readingMode || viewMode === 'editor' || viewMode === 'split';

  return (
    <div
      className={`app-shell ${readingMode ? 'is-reading' : ''}`}
      onDragEnter={handleWindowDragEnter}
      onDragOver={(e) => {
        if (isDraggingFile) e.preventDefault();
      }}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      {/* Reading progress hairline */}
      {(readingMode || readingProgress > 2) && (
        <div className="reading-progress-track" aria-hidden="true">
          <div className="reading-progress-bar" style={{ width: `${readingProgress}%` }} />
        </div>
      )}

      {/* Floating minimal controls in Reading Mode */}
      {readingMode && (
        <div className="reading-exit-bar no-export">
          <button
            type="button"
            className="chrome-btn"
            onClick={handlePrintPdf}
            title="Печать / PDF (Ctrl+P)"
          >
            <Download size={14} />
            <span>PDF</span>
          </button>
          <button
            type="button"
            className="chrome-btn accent-btn"
            onClick={() => setReadingMode(false)}
            title="Выйти из режима чтения (Esc)"
          >
            <BookOpen size={14} />
            <span>Редактировать</span>
          </button>
        </div>
      )}

      {/* Top Title Bar */}
      {!readingMode && (
        <TitleBar
          tabs={tabs}
          activeTab={activeTab}
          viewMode={viewMode}
          settings={settings}
          isElectron={isElectron}
          isMaximized={isMaximized}
          onToggleSidebar={() => updateSettings({ sidebarOpen: !settings.sidebarOpen })}
          onSelectTab={setActiveTabId}
          onCloseTab={handleCloseTab}
          onRenameTab={handleRenameTab}
          onNewTab={() => handleNewTab()}
          onOpenTemplates={() => setTemplatesOpen(true)}
          onChangeViewMode={setViewMode}
          onToggleReading={() => setReadingMode(true)}
          onOpenFind={() => {
            setFindOpen(true);
            setShowReplace(false);
          }}
          onSave={() => void handleSave(false)}
          onSaveAs={() => void handleSave(true)}
          onUpdateSettings={updateSettings}
          onExportMd={() => void handleExportMd()}
          onExportDocx={() => void handleExportDocx()}
          onExportHtml={() => void handleExportHtml()}
          onPrintPdf={handlePrintPdf}
          onCopyHtml={() => void handleCopyHtml()}
          onCopyMd={() => void handleCopyMd()}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />
      )}

      {/* Word-style Ribbon Toolbar */}
      {!readingMode && viewMode !== 'source' && (
        <RibbonToolbar
          editor={editor}
          disabled={readingMode}
          onOpenLinkModal={openLinkModal}
          onOpenImageModal={() => setImageModalOpen(true)}
          onAddFrontmatter={handleAddFrontmatter}
          hasFrontmatter={parsedFm.raw !== null}
        />
      )}

      {/* Main Workspace */}
      <div className="workspace">
        {!readingMode && settings.sidebarOpen && (
          <Sidebar
            width={settings.sidebarWidth}
            onResize={(w) => updateSettings({ sidebarWidth: w })}
            activeTab={sidebarTab}
            onChangeTab={setSidebarTab}
            documents={tabs}
            activeDocId={activeTab.id}
            onSelectDoc={setActiveTabId}
            folderName={folder?.name ?? null}
            folderTree={folder?.tree ?? []}
            onOpenFile={() => void handleOpenFile()}
            onOpenFolder={() => void handleOpenFolder()}
            onRefreshFolder={() => void handleRefreshFolder()}
            onCreateInFolder={() => {
              setNewFileName('Новая заметка.md');
              setNewFileModalOpen(true);
            }}
            onOpenTreeFile={(node) => void handleOpenTreeFile(node)}
            onOpenTemplates={() => setTemplatesOpen(true)}
            recentFiles={recentFiles}
            onOpenRecent={(item) => void handleOpenRecent(item)}
            headings={headings}
            activeHeadingIdx={activeHeadingIdx}
            onJumpToHeading={handleJumpToHeading}
          />
        )}

        <main className={`stage ${viewMode === 'split' && !readingMode ? 'is-split' : ''}`}>
          <FindReplaceBar
            open={findOpen}
            showReplace={showReplace}
            query={findQuery}
            replaceText={replaceQuery}
            caseSensitive={caseSensitive}
            matchCount={matchCount}
            activeIndex={activeMatchIndex}
            readOnly={readingMode}
            onToggleReplace={() => setShowReplace((v) => !v)}
            onQueryChange={handleFindQueryChange}
            onReplaceChange={handleReplaceQueryChange}
            onToggleCase={handleToggleCase}
            onNext={handleFindNext}
            onPrev={handleFindPrev}
            onReplaceOne={handleReplaceOne}
            onReplaceAll={handleReplaceAll}
            onClose={handleCloseFind}
          />

          {showSourcePane && (
            <section className="stage-pane source-pane" aria-label="Исходный Markdown">
              <SourceEditor
                value={activeTab.content}
                onChange={handleSourceChange}
                spellCheck={settings.spellCheck}
                zoom={settings.zoom}
                textareaRef={sourceTextareaRef}
              />
            </section>
          )}

          {showPaperPane && (
            <section className="stage-pane" aria-label="Документ">
              <div
                ref={deskScrollerRef}
                className="desk-scroller"
                onScroll={handleDeskScroll}
              >
                <div
                  className="paper-zoom-wrapper"
                  style={
                    settings.zoom !== 100
                      ? { zoom: `${settings.zoom}%` }
                      : undefined
                  }
                >
                  <article
                    className={`paper-sheet width-${settings.pageWidth} ${settings.showPageBorder ? 'has-border' : ''}`}
                    style={
                      {
                        '--doc-font-size': `${settings.fontSize}px`,
                        '--doc-line-height': String(settings.lineHeight),
                      } as React.CSSProperties
                    }
                    onClick={(e) => {
                      if (e.target === e.currentTarget && editor && !readingMode) {
                        editor.commands.focus('end');
                      }
                    }}
                  >
                    {settings.showFrontmatter && parsedFm.fields.length > 0 && (
                      <FrontmatterBar
                        fields={parsedFm.fields}
                        readOnly={readingMode}
                        onChange={handleFrontmatterChange}
                      />
                    )}

                    <div
                      ref={editorContainerRef}
                      className={`doc-editor-content ${settings.focusMode && !readingMode ? 'is-focus-mode' : ''}`}
                    >
                      {editor && <SelectionBubble editor={editor} onOpenLinkModal={openLinkModal} />}
                      <EditorContent editor={editor} />
                    </div>
                  </article>
                </div>
              </div>

              {!readingMode && <TableActionBar editor={editor} />}
              {!readingMode && (
                <SlashCommand
                  editor={editor}
                  onInsertImage={() => setImageModalOpen(true)}
                />
              )}
            </section>
          )}
        </main>
      </div>

      {/* Bottom Status Bar */}
      {!readingMode && (
        <StatusBar
          stats={stats}
          isDirty={activeTab.isDirty}
          hasDiskLink={Boolean(activeTab.filePath || activeTab.handleId)}
          autoSave={settings.autoSave}
          zoom={settings.zoom}
          onChangeZoom={(z) => updateSettings({ zoom: z })}
        />
      )}

      {/* Modals */}
      <LinkModal
        open={linkModalOpen}
        initialHref={linkInitial.href}
        initialText={linkInitial.text}
        onClose={() => setLinkModalOpen(false)}
        onSubmit={handleLinkSubmit}
        onRemove={() => {
          editor?.chain().focus().unsetLink().run();
          setLinkModalOpen(false);
        }}
      />

      <ImageModal
        open={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        onInsert={(src, alt) => {
          editor?.chain().focus().setImage({ src, alt }).run();
        }}
      />

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelect={(tpl) => handleNewTab(tpl)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {newFileModalOpen && (
        <div className="modal-backdrop" onClick={() => setNewFileModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Новый файл в папке">
            <div className="modal-header">
              <h3 className="modal-title">Новый файл в «{folder?.name}»</h3>
              <button
                type="button"
                className="icon-btn-xs"
                onClick={() => setNewFileModalOpen(false)}
                aria-label="Закрыть"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateInFolderConfirm}>
              <div className="form-field">
                <label htmlFor="new-md-name">Имя файла</label>
                <input
                  id="new-md-name"
                  type="text"
                  className="form-input"
                  autoFocus
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setNewFileModalOpen(false)}
                >
                  Отмена
                </button>
                <button type="submit" className="btn-primary">
                  Создать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImageLightbox
        src={lightbox.src}
        alt={lightbox.alt}
        onClose={() => setLightbox({ src: null, alt: '' })}
      />

      {/* Drag & drop .md overlay */}
      {isDraggingFile && (
        <div className="drop-overlay">
          <div className="drop-overlay-box">
            <FileUp size={28} strokeWidth={1.7} color="var(--accent)" />
            <span>Отпустите файл .md, чтобы открыть его в Листе</span>
          </div>
        </div>
      )}

      {/* Subtle zoom HUD pill while zooming via Ctrl + wheel */}
      {zoomHud !== null && (
        <div className="zoom-hud no-export" aria-live="polite">
          {zoomHud}%
        </div>
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item ${t.tone || ''}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
