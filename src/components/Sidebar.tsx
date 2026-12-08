import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  LayoutTemplate,
  ListTree,
  RefreshCw,
  Search,
  Clock,
  FolderPlus,
} from 'lucide-react';
import type { DocumentTab, FileTreeNode, HeadingItem, RecentFile, SidebarTab } from '../types';

interface SidebarProps {
  width: number;
  onResize: (width: number) => void;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  documents: DocumentTab[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  folderName: string | null;
  folderTree: FileTreeNode[];
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onRefreshFolder: () => void;
  onCreateInFolder: () => void;
  onOpenTreeFile: (node: FileTreeNode) => void;
  onOpenTemplates: () => void;
  recentFiles: RecentFile[];
  onOpenRecent: (item: RecentFile) => void;
  headings: HeadingItem[];
  activeHeadingIdx: number;
  onJumpToHeading: (item: HeadingItem) => void;
}

function filterTree(nodes: FileTreeNode[], query: string): FileTreeNode[] {
  if (!query) return nodes;
  const q = query.toLowerCase();
  const out: FileTreeNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'file') {
      if (n.name.toLowerCase().includes(q)) out.push(n);
    } else {
      const children = filterTree(n.children ?? [], q);
      if (children.length > 0 || n.name.toLowerCase().includes(q)) {
        out.push({ ...n, children });
      }
    }
  }
  return out;
}

function TreeBranch({
  nodes,
  depth,
  activeDocPath,
  forceExpand,
  onOpenFile,
}: {
  nodes: FileTreeNode[];
  depth: number;
  activeDocPath?: string;
  forceExpand: boolean;
  onOpenFile: (node: FileTreeNode) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <>
      {nodes.map((node) => {
        if (node.kind === 'directory') {
          const isExpanded = forceExpand || !collapsed[node.path];
          return (
            <div key={node.path}>
              <button
                type="button"
                className="tree-row"
                style={{ paddingLeft: 8 + depth * 14 }}
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [node.path]: !prev[node.path] }))
                }
              >
                {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                {isExpanded ? (
                  <FolderOpen size={14} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                ) : (
                  <Folder size={14} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                )}
                <span className="tree-row-label">{node.name}</span>
              </button>
              {isExpanded && node.children && (
                <TreeBranch
                  nodes={node.children}
                  depth={depth + 1}
                  activeDocPath={activeDocPath}
                  forceExpand={forceExpand}
                  onOpenFile={onOpenFile}
                />
              )}
            </div>
          );
        }

        const isActive = Boolean(activeDocPath && activeDocPath === node.path);
        return (
          <button
            key={node.path}
            type="button"
            className={`tree-row ${isActive ? 'is-active' : ''}`}
            style={{ paddingLeft: 20 + depth * 14 }}
            onClick={() => onOpenFile(node)}
            title={node.path}
          >
            <FileText size={13.5} strokeWidth={1.8} style={{ flexShrink: 0, opacity: 0.78 }} />
            <span className="tree-row-label">{node.name}</span>
          </button>
        );
      })}
    </>
  );
}

export function Sidebar({
  width,
  onResize,
  activeTab,
  onChangeTab,
  documents,
  activeDocId,
  onSelectDoc,
  folderName,
  folderTree,
  onOpenFile,
  onOpenFolder,
  onRefreshFolder,
  onCreateInFolder,
  onOpenTreeFile,
  onOpenTemplates,
  recentFiles,
  onOpenRecent,
  headings,
  activeHeadingIdx,
  onJumpToHeading,
}: SidebarProps) {
  const [filter, setFilter] = useState('');
  const [dragging, setDragging] = useState(false);

  const activeDoc = documents.find((d) => d.id === activeDocId);
  const filteredTree = useMemo(() => filterTree(folderTree, filter.trim()), [folderTree, filter]);
  const filteredDocs = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((d) => d.title.toLowerCase().includes(q));
  }, [documents, filter]);

  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    setDragging(true);

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(420, Math.max(210, startW + (ev.clientX - startX)));
      onResize(next);
    };
    const onUp = () => {
      setDragging(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside className="sidebar" style={{ width }} aria-label="Навигация">
      <div className="sidebar-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'outline'}
          className={`sidebar-tab-btn ${activeTab === 'outline' ? 'is-active' : ''}`}
          onClick={() => onChangeTab('outline')}
        >
          <ListTree size={14} strokeWidth={1.9} />
          <span>Оглавление</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'files'}
          className={`sidebar-tab-btn ${activeTab === 'files' ? 'is-active' : ''}`}
          onClick={() => onChangeTab('files')}
        >
          <FolderOpen size={14} strokeWidth={1.9} />
          <span>Файлы</span>
        </button>
      </div>

      {activeTab === 'files' ? (
        <>
          <div className="sidebar-actions">
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={onOpenFile}
              title="Открыть файл Markdown (Ctrl+O)"
            >
              <FileText size={13.5} />
              <span>Файл</span>
            </button>
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={onOpenFolder}
              title="Открыть папку с .md файлами"
            >
              <FolderPlus size={13.5} />
              <span>Папка</span>
            </button>
            <button
              type="button"
              className="sidebar-action-btn icon-square"
              onClick={onOpenTemplates}
              title="Создать по шаблону"
              aria-label="Создать по шаблону"
            >
              <LayoutTemplate size={14} />
            </button>
          </div>

          <div className="sidebar-search-wrap">
            <Search size={13} className="sidebar-search-icon" />
            <input
              type="text"
              className="sidebar-search"
              placeholder="Фильтр файлов…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>

          <div className="sidebar-body">
            <div className="sidebar-section">
              <div className="sidebar-section-head">
                <span>Открытые</span>
                <span>{filteredDocs.length}</span>
              </div>
              {filteredDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  className={`tree-row ${doc.id === activeDocId ? 'is-active' : ''}`}
                  onClick={() => onSelectDoc(doc.id)}
                  title={doc.filePath || doc.title}
                >
                  <FileText size={13.5} strokeWidth={1.8} style={{ flexShrink: 0, opacity: 0.78 }} />
                  <span className="tree-row-label">{doc.title}</span>
                  {doc.isDirty && <span className="doc-tab-dot" />}
                </button>
              ))}
            </div>

            {folderName ? (
              <div className="sidebar-section">
                <div className="sidebar-section-head">
                  <span className="tree-row-label" title={folderName}>
                    {folderName}
                  </span>
                  <div className="sidebar-section-btns">
                    <button
                      type="button"
                      className="icon-btn-xs"
                      onClick={onCreateInFolder}
                      title="Новый .md файл в папке"
                    >
                      <FilePlus2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn-xs"
                      onClick={onRefreshFolder}
                      title="Обновить список"
                    >
                      <RefreshCw size={12.5} />
                    </button>
                  </div>
                </div>
                {filteredTree.length === 0 ? (
                  <div className="sidebar-empty">Markdown-файлы не найдены</div>
                ) : (
                  <TreeBranch
                    nodes={filteredTree}
                    depth={0}
                    activeDocPath={activeDoc?.filePath}
                    forceExpand={filter.trim().length > 0}
                    onOpenFile={onOpenTreeFile}
                  />
                )}
              </div>
            ) : (
              <div className="sidebar-empty">
                Откройте папку с заметками или перетащите файл <code>.md</code> прямо в окно.
              </div>
            )}

            {recentFiles.some((r) => r.path) && (
              <div className="sidebar-section">
                <div className="sidebar-section-head">
                  <span>Недавние</span>
                </div>
                {recentFiles
                  .filter((r) => r.path)
                  .slice(0, 6)
                  .map((r) => (
                    <button
                      key={r.path}
                      type="button"
                      className="tree-row"
                      onClick={() => onOpenRecent(r)}
                      title={r.path}
                    >
                      <Clock size={13} style={{ flexShrink: 0, opacity: 0.65 }} />
                      <span className="tree-row-label">{r.name}</span>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="sidebar-body" style={{ paddingTop: 10 }}>
          {headings.length === 0 ? (
            <div className="sidebar-empty">
              Добавьте заголовки <strong>H1–H6</strong>, чтобы здесь автоматически появилось оглавление документа.
            </div>
          ) : (
            <nav aria-label="Оглавление документа">
              {headings.map((h, i) => (
                <button
                  key={`${h.index}-${h.text}`}
                  type="button"
                  className={`outline-item level-${h.level} ${i === activeHeadingIdx ? 'is-active' : ''}`}
                  onClick={() => onJumpToHeading(h)}
                  title={h.text}
                >
                  <span className="outline-text">{h.text || 'Без заголовка'}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      )}

      <div
        className={`sidebar-resizer ${dragging ? 'is-dragging' : ''}`}
        onMouseDown={startDrag}
        role="separator"
        aria-orientation="vertical"
        aria-label="Изменить ширину боковой панели"
      />
    </aside>
  );
}
