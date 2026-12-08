import { BubbleMenu, type Editor } from '@tiptap/react';
import {
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  Strikethrough,
  Underline,
  Unlink,
} from 'lucide-react';

interface SelectionBubbleProps {
  editor: Editor;
  onOpenLinkModal: () => void;
}

export function SelectionBubble({ editor, onOpenLinkModal }: SelectionBubbleProps) {
  return (
    <BubbleMenu
      editor={editor}
      tippyOptions={{ duration: 110, placement: 'top', offset: [0, 8] }}
      shouldShow={({ editor: ed, state }) => {
        if (!ed.isEditable) return false;
        const { from, to, empty } = state.selection;
        if (empty || from === to) return false;
        if (ed.isActive('codeBlock') || ed.isActive('image')) return false;
        return state.doc.textBetween(from, to).trim().length > 0;
      }}
    >
      <div className="selection-bubble" role="toolbar" aria-label="Быстрое форматирование">
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('bold') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Жирный (Ctrl+B)"
        >
          <Bold size={14} strokeWidth={2.3} />
        </button>
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('italic') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Курсив (Ctrl+I)"
        >
          <Italic size={14} strokeWidth={2.1} />
        </button>
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('underline') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Подчёркнутый (Ctrl+U)"
        >
          <Underline size={14} strokeWidth={2.1} />
        </button>
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('strike') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Зачёркнутый"
        >
          <Strikethrough size={14} strokeWidth={2} />
        </button>
        <span className="bubble-sep" />
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('code') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleCode().run()}
          title="Код (Ctrl+E)"
        >
          <Code size={14} strokeWidth={2.1} />
        </button>
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('highlight') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef08a' }).run()}
          title="Маркер"
        >
          <Highlighter size={14} strokeWidth={2} />
        </button>
        <span className="bubble-sep" />
        <button
          type="button"
          className={`bubble-btn ${editor.isActive('link') ? 'is-active' : ''}`}
          onClick={onOpenLinkModal}
          title="Ссылка (Ctrl+K)"
        >
          <Link2 size={14} strokeWidth={2.1} />
        </button>
        {editor.isActive('link') && (
          <button
            type="button"
            className="bubble-btn"
            onClick={() => editor.chain().focus().unsetLink().run()}
            title="Удалить ссылку"
          >
            <Unlink size={14} strokeWidth={2} />
          </button>
        )}
      </div>
    </BubbleMenu>
  );
}
