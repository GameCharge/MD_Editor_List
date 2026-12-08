import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Columns2,
  Download,
  FileText,
  Minimize2,
  Minus,
  PanelLeft,
  Plus,
  Save,
  Search,
  Square,
  X,
} from 'lucide-react';
import type { DocumentTab, EditorSettings, ViewMode } from '../types';
import { AppearancePopover } from './AppearancePopover';
import { ExportMenu } from './ExportMenu';

interface TitleBarProps {
  tabs: DocumentTab[];
  activeTab: DocumentTab;
  viewMode: ViewMode;
  settings: EditorSettings;
  isElectron: boolean;
  isMaximized: boolean;
  onToggleSidebar: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onRenameTab: (id: string, nextTitle: string) => void;
  onNewTab: () => void;
  onOpenTemplates: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleReading: () => void;
  onOpenFind: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onExportMd: () => void;
  onExportDocx: () => void;
  onExportHtml: () => void;
  onPrintPdf: () => void;
  onCopyHtml: () => void;
  onCopyMd: () => void;
  onOpenShortcuts: () => void;
}

export function TitleBar({
  tabs,
  activeTab,
  viewMode,
  settings,
  isElectron,
  isMaximized,
  onToggleSidebar,
  onSelectTab,
  onCloseTab,
  onRenameTab,
  onNewTab,
  onOpenTemplates,
  onChangeViewMode,
  onToggleReading,
  onOpenFind,
  onSave,
  onSaveAs,
  onUpdateSettings,
  onExportMd,
  onExportDocx,
  onExportHtml,
  onPrintPdf,
  onCopyHtml,
  onCopyMd,
  onOpenShortcuts,
}: TitleBarProps) {
  const [openMenu, setOpenMenu] = useState<'appearance' | 'export' | null>(null);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const menusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      if (!menusRef.current?.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const startRename = (tab: DocumentTab) => {
    setEditingTabId(tab.id);
    setRenameDraft(tab.title);
  };

  const commitRename = () => {
    if (editingTabId && renameDraft.trim()) {
      onRenameTab(editingTabId, renameDraft.trim());
    }
    setEditingTabId(null);
  };

  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <button
          type="button"
          className={`chrome-btn icon-only ${settings.sidebarOpen ? 'is-active' : ''}`}
          onClick={onToggleSidebar}
          title="Боковая панель (Ctrl+\)"
          aria-label="Переключить боковую панель"
        >
          <PanelLeft size={16} strokeWidth={1.85} />
        </button>

        <div className="brand-mark" title="Лист — редактор Markdown">
          <span className="brand-logo" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 4.2H13M3 8H13M3 11.8H9"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>Лист</span>
        </div>

        <span className="titlebar-sep" />

        <div className="tab-strip" role="tablist" aria-label="Открытые документы">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const isEditing = editingTabId === tab.id;
            return (
              <div
                key={tab.id}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                className={`doc-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
                onDoubleClick={() => startRename(tab)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isEditing) onSelectTab(tab.id);
                }}
                title={tab.filePath || `${tab.title} (двойной клик — переименовать)`}
              >
                <FileText size={13} strokeWidth={1.85} style={{ flexShrink: 0, opacity: 0.72 }} />
                {isEditing ? (
                  <input
                    className="doc-tab-rename-input"
                    value={renameDraft}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setEditingTabId(null);
                    }}
                  />
                ) : (
                  <span className="doc-tab-title">{tab.title}</span>
                )}
                {tab.isDirty && <span className="doc-tab-dot" title="Есть несохранённые изменения" />}
                {tabs.length > 1 && (
                  <button
                    type="button"
                    className="doc-tab-close"
                    aria-label={`Закрыть ${tab.title}`}
                    title="Закрыть вкладку"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            className="chrome-btn icon-only"
            onClick={onNewTab}
            onContextMenu={(e) => {
              e.preventDefault();
              onOpenTemplates();
            }}
            title="Новый документ (Ctrl+N)"
            aria-label="Новый документ"
          >
            <Plus size={15} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="titlebar-right" ref={menusRef}>
        <div className="mode-switcher" role="group" aria-label="Режим отображения">
          <button
            type="button"
            className={`mode-btn ${viewMode === 'editor' ? 'is-active' : ''}`}
            onClick={() => onChangeViewMode('editor')}
            title="Редактор как Word (Ctrl+1)"
          >
            <FileText size={13} strokeWidth={1.9} />
            <span>Документ</span>
          </button>
          <button
            type="button"
            className={`mode-btn ${viewMode === 'split' ? 'is-active' : ''}`}
            onClick={() => onChangeViewMode('split')}
            title="Исходник и документ рядом (Ctrl+2)"
          >
            <Columns2 size={13} strokeWidth={1.9} />
            <span>Разделённый</span>
          </button>
          <button
            type="button"
            className={`mode-btn ${viewMode === 'source' ? 'is-active' : ''}`}
            onClick={() => onChangeViewMode('source')}
            title="Исходный Markdown (Ctrl+3)"
          >
            <Code2 size={13} strokeWidth={1.9} />
            <span>Исходник</span>
          </button>
        </div>

        <span className="titlebar-sep" />

        <button
          type="button"
          className="chrome-btn icon-only"
          onClick={onOpenFind}
          title="Найти и заменить (Ctrl+F)"
          aria-label="Найти и заменить"
        >
          <Search size={15} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          className="chrome-btn icon-only"
          onClick={onToggleReading}
          title="Режим чтения (Alt+R)"
          aria-label="Режим чтения"
        >
          <BookOpen size={15} strokeWidth={1.85} />
        </button>

        <div className="popover-anchor">
          <button
            type="button"
            className={`chrome-btn ${openMenu === 'appearance' ? 'is-active' : ''}`}
            onClick={() => setOpenMenu((m) => (m === 'appearance' ? null : 'appearance'))}
            title="Оформление листа и типографика"
            aria-expanded={openMenu === 'appearance'}
            style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '13.5px', padding: '0 8px' }}
          >
            Aa
          </button>
          {openMenu === 'appearance' && (
            <AppearancePopover
              settings={settings}
              onUpdate={onUpdateSettings}
              onOpenShortcuts={() => {
                setOpenMenu(null);
                onOpenShortcuts();
              }}
            />
          )}
        </div>

        <button
          type="button"
          className="chrome-btn"
          onClick={onSave}
          title="Сохранить файл (Ctrl+S)"
        >
          <Save size={14} strokeWidth={1.9} />
          <span>{activeTab.isDirty ? 'Сохранить' : 'Сохранено'}</span>
        </button>

        <div className="popover-anchor">
          <button
            type="button"
            className="chrome-btn accent-btn"
            onClick={() => setOpenMenu((m) => (m === 'export' ? null : 'export'))}
            aria-expanded={openMenu === 'export'}
            title="Экспорт и печать"
          >
            <Download size={14} strokeWidth={2} />
            <span>Экспорт</span>
          </button>
          {openMenu === 'export' && (
            <ExportMenu
              onSaveAs={() => {
                setOpenMenu(null);
                onSaveAs();
              }}
              onShowInExplorer={
                isElectron && activeTab.filePath
                  ? () => {
                      setOpenMenu(null);
                      if (activeTab.filePath) {
                        void window.electronAPI?.showInExplorer(activeTab.filePath);
                      }
                    }
                  : undefined
              }
              onExportMd={() => {
                setOpenMenu(null);
                onExportMd();
              }}
              onExportDocx={() => {
                setOpenMenu(null);
                onExportDocx();
              }}
              onExportHtml={() => {
                setOpenMenu(null);
                onExportHtml();
              }}
              onPrintPdf={() => {
                setOpenMenu(null);
                onPrintPdf();
              }}
              onCopyHtml={() => {
                setOpenMenu(null);
                onCopyHtml();
              }}
              onCopyMd={() => {
                setOpenMenu(null);
                onCopyMd();
              }}
            />
          )}
        </div>

        {isElectron && (
          <div className="win-controls">
            <button
              type="button"
              className="win-btn"
              onClick={() => window.electronAPI?.windowMinimize()}
              aria-label="Свернуть"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="win-btn"
              onClick={() => window.electronAPI?.windowMaximize()}
              aria-label={isMaximized ? 'Восстановить' : 'Развернуть'}
            >
              {isMaximized ? <Minimize2 size={12} /> : <Square size={11} />}
            </button>
            <button
              type="button"
              className="win-btn close"
              onClick={() => window.electronAPI?.windowClose()}
              aria-label="Закрыть"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
