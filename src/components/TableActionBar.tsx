import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Columns,
  Rows,
  Table2,
  TableProperties,
  Trash2,
} from 'lucide-react';

interface TableActionBarProps {
  editor: Editor | null;
}

export function TableActionBar({ editor }: TableActionBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      setVisible(Boolean(editor.isEditable && editor.isActive('table')));
    };
    update();
    editor.on('selectionUpdate', update);
    editor.on('transaction', update);
    return () => {
      editor.off('selectionUpdate', update);
      editor.off('transaction', update);
    };
  }, [editor]);

  if (!editor || !visible) return null;

  const setCellAlign = (align: 'left' | 'center' | 'right') => {
    editor
      .chain()
      .focus()
      .setCellAttribute('textAlign', align)
      .setTextAlign(align)
      .run();
  };

  return (
    <div
      className="table-action-bar no-export"
      role="toolbar"
      aria-label="Управление таблицей"
      onMouseDown={(e) => e.preventDefault()}
    >
      <span className="table-action-badge">
        <Table2 size={12.5} />
        <span>Таблица</span>
      </span>
      <span className="table-action-sep" />
      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => editor.chain().focus().addRowBefore().run()}
        title="Добавить строку выше"
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => editor.chain().focus().addRowAfter().run()}
        title="Добавить строку ниже"
      >
        <ArrowDown size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs danger"
        onClick={() => editor.chain().focus().deleteRow().run()}
        title="Удалить строку"
      >
        <Rows size={13} />
      </button>

      <span className="table-action-sep" />

      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => editor.chain().focus().addColumnBefore().run()}
        title="Добавить столбец слева"
      >
        <ArrowLeft size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => editor.chain().focus().addColumnAfter().run()}
        title="Добавить столбец справа"
      >
        <ArrowRight size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs danger"
        onClick={() => editor.chain().focus().deleteColumn().run()}
        title="Удалить столбец"
      >
        <Columns size={13} />
      </button>

      <span className="table-action-sep" />

      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => setCellAlign('left')}
        title="Выровнять ячейку по левому краю"
      >
        <AlignLeft size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => setCellAlign('center')}
        title="Выровнять ячейку по центру"
      >
        <AlignCenter size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => setCellAlign('right')}
        title="Выровнять ячейку по правому краю"
      >
        <AlignRight size={13} />
      </button>

      <span className="table-action-sep" />

      <button
        type="button"
        className="icon-btn-xs"
        onClick={() => editor.chain().focus().toggleHeaderRow().run()}
        title="Переключить строку заголовков"
      >
        <TableProperties size={13} />
      </button>
      <button
        type="button"
        className="icon-btn-xs danger"
        onClick={() => editor.chain().focus().deleteTable().run()}
        title="Удалить таблицу"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}
