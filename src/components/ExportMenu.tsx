import {
  ClipboardCopy,
  Code,
  FileCode2,
  FileDown,
  FileText,
  FolderSearch,
  Printer,
  SaveAll,
} from 'lucide-react';

interface ExportMenuProps {
  onSaveAs: () => void;
  onShowInExplorer?: () => void;
  onExportMd: () => void;
  onExportDocx: () => void;
  onExportHtml: () => void;
  onPrintPdf: () => void;
  onCopyHtml: () => void;
  onCopyMd: () => void;
}

export function ExportMenu({
  onSaveAs,
  onShowInExplorer,
  onExportMd,
  onExportDocx,
  onExportHtml,
  onPrintPdf,
  onCopyHtml,
  onCopyMd,
}: ExportMenuProps) {
  return (
    <div className="popover-panel align-right" style={{ minWidth: 238 }} role="menu">
      <div className="menu-section-title">Сохранение</div>
      <button type="button" className="menu-item" role="menuitem" onClick={onSaveAs}>
        <span className="menu-item-left">
          <SaveAll size={14} />
          <span>Сохранить как…</span>
        </span>
        <span className="menu-item-meta">Ctrl+Shift+S</span>
      </button>
      {onShowInExplorer && (
        <button type="button" className="menu-item" role="menuitem" onClick={onShowInExplorer}>
          <span className="menu-item-left">
            <FolderSearch size={14} />
            <span>Показать в Проводнике</span>
          </span>
        </button>
      )}
      <button type="button" className="menu-item" role="menuitem" onClick={onExportMd}>
        <span className="menu-item-left">
          <FileDown size={14} />
          <span>Скачать Markdown</span>
        </span>
        <span className="menu-item-meta">.md</span>
      </button>

      <div className="menu-divider" />
      <div className="menu-section-title">Экспорт документа</div>

      <button type="button" className="menu-item" role="menuitem" onClick={onExportDocx}>
        <span className="menu-item-left">
          <FileText size={14} />
          <span>Документ Word</span>
        </span>
        <span className="menu-item-meta">.docx</span>
      </button>
      <button type="button" className="menu-item" role="menuitem" onClick={onExportHtml}>
        <span className="menu-item-left">
          <FileCode2 size={14} />
          <span>Веб-страница HTML</span>
        </span>
        <span className="menu-item-meta">.html</span>
      </button>
      <button type="button" className="menu-item" role="menuitem" onClick={onPrintPdf}>
        <span className="menu-item-left">
          <Printer size={14} />
          <span>Печать / PDF</span>
        </span>
        <span className="menu-item-meta">Ctrl+P</span>
      </button>

      <div className="menu-divider" />
      <div className="menu-section-title">Буфер обмена</div>

      <button type="button" className="menu-item" role="menuitem" onClick={onCopyHtml}>
        <span className="menu-item-left">
          <ClipboardCopy size={14} />
          <span>Копировать для Word / Docs</span>
        </span>
      </button>
      <button type="button" className="menu-item" role="menuitem" onClick={onCopyMd}>
        <span className="menu-item-left">
          <Code size={14} />
          <span>Копировать как Markdown</span>
        </span>
      </button>
    </div>
  );
}
