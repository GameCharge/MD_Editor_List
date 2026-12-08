import { useEffect, useMemo, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Check, Sigma, Trash2, X } from 'lucide-react';

function renderKatex(latex: string, displayMode: boolean): { html: string; error: boolean } {
  const source = latex.trim();
  if (!source) {
    return { html: '', error: false };
  }
  try {
    const html = katex.renderToString(source, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    return { html, error: false };
  } catch {
    return { html: source, error: true };
  }
}

function MathInlineNodeView({ node, updateAttributes, deleteNode, editor, selected }: NodeViewProps) {
  const latex = String(node.attrs.latex ?? '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(latex);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(latex);
  }, [latex]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const rendered = useMemo(() => renderKatex(editing ? draft : latex, false), [draft, editing, latex]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      deleteNode();
    } else {
      updateAttributes({ latex: trimmed });
    }
    setEditing(false);
  };

  return (
    <NodeViewWrapper as="span" className={`math-inline-wrap ${selected ? 'is-selected' : ''}`}>
      <span
        className={`math-inline-rendered ${editor.isEditable ? 'is-clickable' : ''}`}
        contentEditable={false}
        onClick={() => editor.isEditable && setEditing(true)}
        title={editor.isEditable ? 'Нажмите, чтобы изменить формулу LaTeX' : undefined}
      >
        {rendered.html ? (
          <span dangerouslySetInnerHTML={{ __html: rendered.html }} />
        ) : (
          <span className="math-placeholder">f(x)</span>
        )}
      </span>

      {editing && editor.isEditable && (
        <span className="math-popover no-export" contentEditable={false} onClick={(e) => e.stopPropagation()}>
          <input
            ref={inputRef}
            className="math-input"
            value={draft}
            placeholder="x = \frac{-b \pm \sqrt{D}}{2a}"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setDraft(latex);
                setEditing(false);
              }
            }}
          />
          <button type="button" className="icon-btn-xs primary" onClick={commit} title="Применить (Enter)">
            <Check size={13} />
          </button>
          <button
            type="button"
            className="icon-btn-xs"
            onClick={() => {
              setDraft(latex);
              setEditing(false);
            }}
            title="Отмена (Esc)"
          >
            <X size={13} />
          </button>
          <button type="button" className="icon-btn-xs danger" onClick={deleteNode} title="Удалить">
            <Trash2 size={13} />
          </button>
        </span>
      )}
    </NodeViewWrapper>
  );
}

function MathBlockNodeView({ node, updateAttributes, deleteNode, editor, selected }: NodeViewProps) {
  const latex = String(node.attrs.latex ?? '');
  const [editing, setEditing] = useState(!latex.trim());
  const [draft, setDraft] = useState(latex);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(latex);
  }, [latex]);

  useEffect(() => {
    if (editing) {
      textareaRef.current?.focus();
    }
  }, [editing]);

  const rendered = useMemo(() => renderKatex(editing ? draft : latex, true), [draft, editing, latex]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      deleteNode();
      return;
    }
    updateAttributes({ latex: trimmed });
    setEditing(false);
  };

  return (
    <NodeViewWrapper
      className={`math-block-wrap ${selected ? 'is-selected' : ''} ${editing ? 'is-editing' : ''}`}
      data-type="math-block"
    >
      <div
        className={`math-block-preview ${editor.isEditable ? 'is-clickable' : ''}`}
        contentEditable={false}
        onClick={() => editor.isEditable && setEditing(true)}
        title={editor.isEditable ? 'Нажмите, чтобы редактировать формулу' : undefined}
      >
        {rendered.html ? (
          <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
        ) : (
          <div className="math-empty-state">
            <Sigma size={16} />
            <span>Введите формулу LaTeX</span>
          </div>
        )}
      </div>

      {editing && editor.isEditable && (
        <div className="math-block-editor no-export" contentEditable={false}>
          <div className="math-block-editor-head">
            <span>Формула LaTeX (KaTeX)</span>
            <div className="math-block-editor-actions">
              <button type="button" className="mini-btn" onClick={deleteNode} title="Удалить формулу">
                <Trash2 size={13} />
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => {
                  setDraft(latex);
                  setEditing(false);
                }}
              >
                Отмена
              </button>
              <button type="button" className="mini-btn primary" onClick={commit}>
                Готово
              </button>
            </div>
          </div>
          <textarea
            ref={textareaRef}
            className="math-textarea"
            rows={3}
            value={draft}
            placeholder="\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setDraft(latex);
                setEditing(false);
              }
            }}
          />
          <div className="math-block-hint">Ctrl+Enter — сохранить, Esc — отмена</div>
        </div>
      )}
    </NodeViewWrapper>
  );
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    mathInline: {
      insertMathInline: (latex?: string) => ReturnType;
    };
    mathBlock: {
      insertMathBlock: (latex?: string) => ReturnType;
    };
  }
}

export const MathInlineExtension = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      latex: {
        default: 'x^2',
        parseHTML: (el) => el.getAttribute('data-latex') || el.textContent || '',
        renderHTML: (attrs) => ({ 'data-latex': attrs.latex || '' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="math-inline"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'math-inline' })];
  },

  addCommands() {
    return {
      insertMathInline:
        (latex = 'E = mc^2') =>
        ({ commands }) => {
          return commands.insertContent({ type: this.name, attrs: { latex } });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathInlineNodeView);
  },
});

export const MathBlockExtension = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-latex') || el.textContent || '',
        renderHTML: (attrs) => ({ 'data-latex': attrs.latex || '' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="math-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'math-block' })];
  },

  addCommands() {
    return {
      insertMathBlock:
        (latex = '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}') =>
        ({ commands }) => {
          return commands.insertContent({ type: this.name, attrs: { latex } });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockNodeView);
  },
});
