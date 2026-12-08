import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlertCircle,
  AlertTriangle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  Code2,
  GitBranch,
  Highlighter,
  Image as ImageIcon,
  Info,
  Italic,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  OctagonAlert,
  Quote,
  Redo2,
  RemoveFormatting,
  Sigma,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import type { CalloutType } from '../types';

const TEXT_COLORS = [
  { label: 'По умолчанию', value: '' },
  { label: 'Чернила', value: '#1B4965' },
  { label: 'Изумруд', value: '#1B6B4C' },
  { label: 'Рубин', value: '#A12622' },
  { label: 'Янтарь', value: '#9A6310' },
  { label: 'Слива', value: '#543B85' },
  { label: 'Графит', value: '#4C5968' },
  { label: 'Бирюза', value: '#0E6378' },
  { label: 'Терракота', value: '#9C4221' },
  { label: 'Серый', value: '#7A8694' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Без маркера', value: '' },
  { label: 'Лимонный', value: '#fef08a' },
  { label: 'Мятный', value: '#bbf7d0' },
  { label: 'Небесный', value: '#bae6fd' },
  { label: 'Лавандовый', value: '#e9d5ff' },
  { label: 'Персиковый', value: '#fed7aa' },
  { label: 'Розовый', value: '#fecdd3' },
  { label: 'Серый', value: '#e2e8f0' },
];

const CALLOUT_OPTIONS: Array<{ type: CalloutType; label: string; Icon: typeof Info }> = [
  { type: 'note', label: 'Заметка', Icon: Info },
  { type: 'tip', label: 'Совет', Icon: Lightbulb },
  { type: 'important', label: 'Важно', Icon: AlertCircle },
  { type: 'warning', label: 'Внимание', Icon: AlertTriangle },
  { type: 'caution', label: 'Осторожно', Icon: OctagonAlert },
];

interface RibbonToolbarProps {
  editor: Editor | null;
  disabled?: boolean;
  onOpenLinkModal: () => void;
  onOpenImageModal: () => void;
  onAddFrontmatter: () => void;
  hasFrontmatter: boolean;
}

type OpenPopover = 'style' | 'color' | 'highlight' | 'table' | 'callout' | 'math' | null;

export function RibbonToolbar({
  editor,
  disabled,
  onOpenLinkModal,
  onOpenImageModal,
  onAddFrontmatter,
  hasFrontmatter,
}: RibbonToolbarProps) {
  const [openPop, setOpenPop] = useState<OpenPopover>(null);
  const [hoverGrid, setHoverGrid] = useState<{ rows: number; cols: number }>({ rows: 3, cols: 3 });
  const [, setTick] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  // Re-render toolbar active indicators smoothly on selection/transaction
  useEffect(() => {
    if (!editor) return;
    const refresh = () => setTick((n) => (n + 1) % 10000);
    editor.on('selectionUpdate', refresh);
    editor.on('transaction', refresh);
    return () => {
      editor.off('selectionUpdate', refresh);
      editor.off('transaction', refresh);
    };
  }, [editor]);

  useEffect(() => {
    if (!openPop) return;
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpenPop(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPop(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openPop]);

  const isOff = disabled || !editor;

  const currentStyleLabel = !editor
    ? 'Обычный текст'
    : editor.isActive('heading', { level: 1 })
      ? 'Заголовок 1'
      : editor.isActive('heading', { level: 2 })
        ? 'Заголовок 2'
        : editor.isActive('heading', { level: 3 })
          ? 'Заголовок 3'
          : editor.isActive('heading', { level: 4 })
            ? 'Заголовок 4'
            : editor.isActive('codeBlock')
              ? 'Блок кода'
              : 'Обычный текст';

  const activeColor = (editor?.getAttributes('textStyle')?.color as string) || '';
  const activeHighlight = (editor?.getAttributes('highlight')?.color as string) || '';

  return (
    <div className="ribbon-toolbar" ref={barRef} role="toolbar" aria-label="Форматирование документа">
      <div className="ribbon-scroll">
        {/* Undo / Redo */}
        <div className="ribbon-group">
          <button
            type="button"
            className="tb-btn"
            disabled={isOff || !editor.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
            title="Отменить (Ctrl+Z)"
            aria-label="Отменить"
          >
            <Undo2 size={15} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className="tb-btn"
            disabled={isOff || !editor.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
            title="Повторить (Ctrl+Y)"
            aria-label="Повторить"
          >
            <Redo2 size={15} strokeWidth={1.85} />
          </button>
        </div>

        <span className="ribbon-sep" />

        {/* Paragraph / Heading Style dropdown */}
        <div className="popover-anchor">
          <button
            type="button"
            className="tb-btn tb-style-trigger"
            disabled={isOff}
            onClick={() => setOpenPop((p) => (p === 'style' ? null : 'style'))}
            title="Стиль абзаца"
            aria-expanded={openPop === 'style'}
          >
            <span>{currentStyleLabel}</span>
            <ChevronDown size={13} strokeWidth={2} />
          </button>
          {openPop === 'style' && editor && (
            <div className="popover-panel" style={{ minWidth: 230 }}>
              <button
                type="button"
                className={`menu-item ${editor.isActive('paragraph') && !editor.isActive('heading') ? 'is-active' : ''}`}
                onClick={() => {
                  editor.chain().focus().setParagraph().run();
                  setOpenPop(null);
                }}
              >
                <span className="style-preview-p">Обычный текст</span>
                <span className="menu-item-meta">Ctrl+Alt+0</span>
              </button>
              {([1, 2, 3, 4] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`menu-item ${editor.isActive('heading', { level: lvl }) ? 'is-active' : ''}`}
                  onClick={() => {
                    editor.chain().focus().toggleHeading({ level: lvl }).run();
                    setOpenPop(null);
                  }}
                >
                  <span className={`style-preview-h${lvl}`}>Заголовок {lvl}</span>
                  <span className="menu-item-meta">{'#'.repeat(lvl)}</span>
                </button>
              ))}
              {!hasFrontmatter && (
                <>
                  <div className="menu-divider" />
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onAddFrontmatter();
                      setOpenPop(null);
                    }}
                  >
                    <span>Добавить свойства (YAML)</span>
                    <span className="menu-item-meta">---</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <span className="ribbon-sep" />

        {/* Inline Marks */}
        <div className="ribbon-group">
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('bold') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="Жирный (Ctrl+B)"
            aria-label="Жирный"
          >
            <Bold size={15} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('italic') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Курсив (Ctrl+I)"
            aria-label="Курсив"
          >
            <Italic size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('underline') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            title="Подчёркнутый (Ctrl+U)"
            aria-label="Подчёркнутый"
          >
            <Underline size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('strike') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
            title="Зачёркнутый (Ctrl+Shift+S)"
            aria-label="Зачёркнутый"
          >
            <Strikethrough size={15} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('code') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleCode().run()}
            title="Встроенный код (Ctrl+E)"
            aria-label="Встроенный код"
          >
            <Code size={15} strokeWidth={2} />
          </button>

          {/* Text Color */}
          <div className="popover-anchor">
            <button
              type="button"
              className={`tb-btn ${openPop === 'color' || activeColor ? 'is-active' : ''}`}
              disabled={isOff}
              onClick={() => setOpenPop((p) => (p === 'color' ? null : 'color'))}
              title="Цвет текста"
              aria-label="Цвет текста"
            >
              <Baseline size={15} strokeWidth={1.9} />
              <span
                className="tb-color-indicator"
                style={{ background: activeColor || 'var(--ink-primary)' }}
              />
            </button>
            {openPop === 'color' && editor && (
              <div className="popover-panel swatch-panel">
                <div className="menu-section-title" style={{ padding: 0 }}>Цвет текста</div>
                <div className="swatch-grid">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      className={`swatch-btn ${activeColor === c.value ? 'is-active' : ''}`}
                      style={{ background: c.value || 'var(--bg-paper)' }}
                      title={c.label}
                      onClick={() => {
                        if (c.value) editor.chain().focus().setColor(c.value).run();
                        else editor.chain().focus().unsetColor().run();
                        setOpenPop(null);
                      }}
                    >
                      {!c.value && <X size={13} color="var(--ink-muted)" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Highlight Color */}
          <div className="popover-anchor">
            <button
              type="button"
              className={`tb-btn ${editor?.isActive('highlight') ? 'is-active' : ''}`}
              disabled={isOff}
              onClick={() => setOpenPop((p) => (p === 'highlight' ? null : 'highlight'))}
              title="Выделение маркером"
              aria-label="Выделение маркером"
            >
              <Highlighter size={14} strokeWidth={1.95} />
              <span
                className="tb-color-indicator"
                style={{ background: activeHighlight || '#fef08a' }}
              />
            </button>
            {openPop === 'highlight' && editor && (
              <div className="popover-panel swatch-panel">
                <div className="menu-section-title" style={{ padding: 0 }}>Цвет маркера</div>
                <div className="swatch-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      className={`swatch-btn ${activeHighlight === c.value ? 'is-active' : ''}`}
                      style={{ background: c.value || 'var(--bg-paper)' }}
                      title={c.label}
                      onClick={() => {
                        if (c.value) editor.chain().focus().setHighlight({ color: c.value }).run();
                        else editor.chain().focus().unsetHighlight().run();
                        setOpenPop(null);
                      }}
                    >
                      {!c.value && <X size={13} color="var(--ink-muted)" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`tb-btn ${editor?.isActive('superscript') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleSuperscript().run()}
            title="Верхний индекс"
            aria-label="Верхний индекс"
          >
            <Superscript size={14} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('subscript') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleSubscript().run()}
            title="Нижний индекс"
            aria-label="Нижний индекс"
          >
            <Subscript size={14} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className="tb-btn"
            disabled={isOff}
            onClick={() => editor?.chain().focus().unsetAllMarks().run()}
            title="Очистить форматирование"
            aria-label="Очистить форматирование"
          >
            <RemoveFormatting size={14} strokeWidth={1.9} />
          </button>
        </div>

        <span className="ribbon-sep" />

        {/* Alignment */}
        <div className="ribbon-group">
          <button
            type="button"
            className={`tb-btn ${editor?.isActive({ textAlign: 'left' }) ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().setTextAlign('left').run()}
            title="По левому краю"
            aria-label="По левому краю"
          >
            <AlignLeft size={15} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive({ textAlign: 'center' }) ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().setTextAlign('center').run()}
            title="По центру"
            aria-label="По центру"
          >
            <AlignCenter size={15} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive({ textAlign: 'right' }) ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().setTextAlign('right').run()}
            title="По правому краю"
            aria-label="По правому краю"
          >
            <AlignRight size={15} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive({ textAlign: 'justify' }) ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
            title="По ширине"
            aria-label="По ширине"
          >
            <AlignJustify size={15} strokeWidth={1.85} />
          </button>
        </div>

        <span className="ribbon-sep" />

        {/* Lists */}
        <div className="ribbon-group">
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('bulletList') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            title="Маркированный список"
            aria-label="Маркированный список"
          >
            <List size={15} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('orderedList') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            title="Нумерованный список"
            aria-label="Нумерованный список"
          >
            <ListOrdered size={15} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('taskList') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleTaskList().run()}
            title="Список задач (чек-лист)"
            aria-label="Список задач"
          >
            <CheckSquare size={15} strokeWidth={1.9} />
          </button>
        </div>

        <span className="ribbon-sep" />

        {/* Insert Blocks */}
        <div className="ribbon-group">
          <button
            type="button"
            className={`tb-btn ${editor?.isActive('link') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={onOpenLinkModal}
            title="Вставить ссылку (Ctrl+K)"
            aria-label="Вставить ссылку"
          >
            <Link2 size={15} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="tb-btn"
            disabled={isOff}
            onClick={onOpenImageModal}
            title="Вставить изображение"
            aria-label="Вставить изображение"
          >
            <ImageIcon size={15} strokeWidth={1.85} />
          </button>

          {/* Word-style Table Grid Picker */}
          <div className="popover-anchor">
            <button
              type="button"
              className={`tb-btn ${editor?.isActive('table') || openPop === 'table' ? 'is-active' : ''}`}
              disabled={isOff}
              onClick={() => setOpenPop((p) => (p === 'table' ? null : 'table'))}
              title="Вставить таблицу"
              aria-label="Вставить таблицу"
            >
              <Table2 size={15} strokeWidth={1.85} />
            </button>
            {openPop === 'table' && editor && (
              <div className="popover-panel table-picker-panel align-right">
                <div className="table-picker-label">
                  <span>Таблица</span>
                  <span>
                    {hoverGrid.rows} × {hoverGrid.cols}
                  </span>
                </div>
                <div className="table-picker-grid">
                  {Array.from({ length: 48 }, (_, idx) => {
                    const r = Math.floor(idx / 8) + 1;
                    const c = (idx % 8) + 1;
                    const lit = r <= hoverGrid.rows && c <= hoverGrid.cols;
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`table-picker-cell ${lit ? 'is-lit' : ''}`}
                        onMouseEnter={() => setHoverGrid({ rows: r, cols: c })}
                        onClick={() => {
                          editor
                            .chain()
                            .focus()
                            .insertTable({ rows: r, cols: c, withHeaderRow: true })
                            .run();
                          setOpenPop(null);
                        }}
                        aria-label={`Таблица ${r} на ${c}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`tb-btn ${editor?.isActive('blockquote') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            title="Цитата"
            aria-label="Цитата"
          >
            <Quote size={14} strokeWidth={1.9} />
          </button>

          {/* GitHub Callout Picker */}
          <div className="popover-anchor">
            <button
              type="button"
              className={`tb-btn ${editor?.isActive('callout') || openPop === 'callout' ? 'is-active' : ''}`}
              disabled={isOff}
              onClick={() => setOpenPop((p) => (p === 'callout' ? null : 'callout'))}
              title="Вставить выноску GitHub"
              aria-label="Выноска"
            >
              <MessageSquareQuote size={15} strokeWidth={1.85} />
            </button>
            {openPop === 'callout' && editor && (
              <div className="popover-panel align-right" style={{ minWidth: 190 }}>
                <div className="menu-section-title">Выноски (GitHub Alerts)</div>
                {CALLOUT_OPTIONS.map(({ type, label, Icon }) => (
                  <button
                    key={type}
                    type="button"
                    className={`menu-item ${editor.isActive('callout', { calloutType: type }) ? 'is-active' : ''}`}
                    onClick={() => {
                      editor.chain().focus().toggleCallout(type).run();
                      setOpenPop(null);
                    }}
                  >
                    <span className="menu-item-left">
                      <Icon size={14} />
                      <span>{label}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`tb-btn ${editor?.isActive('codeBlock') ? 'is-active' : ''}`}
            disabled={isOff}
            onClick={() => editor?.chain().focus().toggleCodeBlock({ language: 'typescript' }).run()}
            title="Блок кода"
            aria-label="Блок кода"
          >
            <Code2 size={15} strokeWidth={1.85} />
          </button>

          {/* Math KaTeX Picker */}
          <div className="popover-anchor">
            <button
              type="button"
              className={`tb-btn ${openPop === 'math' ? 'is-active' : ''}`}
              disabled={isOff}
              onClick={() => setOpenPop((p) => (p === 'math' ? null : 'math'))}
              title="Вставить формулу KaTeX"
              aria-label="Формула"
            >
              <Sigma size={15} strokeWidth={1.85} />
            </button>
            {openPop === 'math' && editor && (
              <div className="popover-panel align-right" style={{ minWidth: 210 }}>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    editor.chain().focus().insertMathInline('E = mc^2').run();
                    setOpenPop(null);
                  }}
                >
                  <span>Строчная формула</span>
                  <span className="menu-item-meta">$…$</span>
                </button>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .insertMathBlock('\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}')
                      .run();
                    setOpenPop(null);
                  }}
                >
                  <span>Блочная формула</span>
                  <span className="menu-item-meta">$$…$$</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="tb-btn"
            disabled={isOff}
            onClick={() =>
              editor
                ?.chain()
                .focus()
                .insertContent({
                  type: 'codeBlock',
                  attrs: { language: 'mermaid' },
                  content: [
                    {
                      type: 'text',
                      text: 'flowchart LR\n    A[Начало] --> B[Шаг]\n    B --> C[Результат]',
                    },
                  ],
                })
                .run()
            }
            title="Вставить диаграмму Mermaid"
            aria-label="Диаграмма Mermaid"
          >
            <GitBranch size={14} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            className="tb-btn"
            disabled={isOff}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            title="Горизонтальный разделитель"
            aria-label="Разделитель"
          >
            <Minus size={15} strokeWidth={1.9} />
          </button>
        </div>
      </div>
    </div>
  );
}
