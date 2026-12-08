import { useEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlertTriangle,
  CheckSquare,
  Code2,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Info,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Sigma,
  Table2,
} from 'lucide-react';

interface SlashItem {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  group: string;
  Icon: typeof Heading1;
  run: (editor: Editor, onInsertImage: () => void) => void;
}

const SLASH_ITEMS: SlashItem[] = [
  {
    id: 'h1',
    title: 'Заголовок 1',
    subtitle: 'Название документа или крупный раздел',
    keywords: 'h1 heading title заголовок 1 #',
    group: 'Текст',
    Icon: Heading1,
    run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    title: 'Заголовок 2',
    subtitle: 'Основной раздел документа',
    keywords: 'h2 heading section заголовок 2 ##',
    group: 'Текст',
    Icon: Heading2,
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    title: 'Заголовок 3',
    subtitle: 'Подраздел',
    keywords: 'h3 heading sub заголовок 3 ###',
    group: 'Текст',
    Icon: Heading3,
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'paragraph',
    title: 'Обычный текст',
    subtitle: 'Стандартный абзац',
    keywords: 'text paragraph абзац текст',
    group: 'Текст',
    Icon: Pilcrow,
    run: (e) => e.chain().focus().setParagraph().run(),
  },
  {
    id: 'bullet',
    title: 'Маркированный список',
    subtitle: 'Список с маркерами',
    keywords: 'ul bullet list список маркер',
    group: 'Списки',
    Icon: List,
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'ordered',
    title: 'Нумерованный список',
    subtitle: 'Последовательность с номерами',
    keywords: 'ol ordered number list нумерованный список',
    group: 'Списки',
    Icon: ListOrdered,
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'task',
    title: 'Список задач',
    subtitle: 'Интерактивный чек-лист с флажками',
    keywords: 'todo task checklist чек лист задачи флажки',
    group: 'Списки',
    Icon: CheckSquare,
    run: (e) => e.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'table',
    title: 'Таблица 3×3',
    subtitle: 'Интерактивная таблица GFM',
    keywords: 'table grid таблица сетка',
    group: 'Вставка',
    Icon: Table2,
    run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'image',
    title: 'Изображение',
    subtitle: 'Загрузить с диска или по ссылке',
    keywords: 'img image picture photo картинка изображение фото',
    group: 'Вставка',
    Icon: ImageIcon,
    run: (_e, onInsertImage) => onInsertImage(),
  },
  {
    id: 'code',
    title: 'Блок кода',
    subtitle: 'Подсветка синтаксиса и копирование',
    keywords: 'code block snippet pre код листинг',
    group: 'Вставка',
    Icon: Code2,
    run: (e) => e.chain().focus().toggleCodeBlock({ language: 'typescript' }).run(),
  },
  {
    id: 'mermaid',
    title: 'Диаграмма Mermaid',
    subtitle: 'Блок-схема, последовательность, граф',
    keywords: 'mermaid diagram chart flow схема диаграмма граф',
    group: 'Вставка',
    Icon: GitBranch,
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({
          type: 'codeBlock',
          attrs: { language: 'mermaid' },
          content: [
            {
              type: 'text',
              text: 'flowchart LR\n    A[Идея] --> B[Черновик]\n    B --> C[Готовый документ]',
            },
          ],
        })
        .run(),
  },
  {
    id: 'math',
    title: 'Формула (блок KaTeX)',
    subtitle: 'Выключная математическая формула LaTeX',
    keywords: 'math latex katex formula equation формула математика',
    group: 'Вставка',
    Icon: Sigma,
    run: (e) => e.chain().focus().insertMathBlock('E = mc^2').run(),
  },
  {
    id: 'quote',
    title: 'Цитата',
    subtitle: 'Выделенный блок цитирования',
    keywords: 'quote blockquote цитата',
    group: 'Выноски',
    Icon: Quote,
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'callout-note',
    title: 'Выноска: Заметка',
    subtitle: 'Блок GitHub Alert [!NOTE]',
    keywords: 'note callout alert info заметка выноска',
    group: 'Выноски',
    Icon: Info,
    run: (e) => e.chain().focus().toggleCallout('note').run(),
  },
  {
    id: 'callout-tip',
    title: 'Выноска: Совет',
    subtitle: 'Блок GitHub Alert [!TIP]',
    keywords: 'tip callout hint совет подсказка',
    group: 'Выноски',
    Icon: Lightbulb,
    run: (e) => e.chain().focus().toggleCallout('tip').run(),
  },
  {
    id: 'callout-warning',
    title: 'Выноска: Внимание',
    subtitle: 'Блок GitHub Alert [!WARNING]',
    keywords: 'warning callout caution alert внимание предупреждение',
    group: 'Выноски',
    Icon: AlertTriangle,
    run: (e) => e.chain().focus().toggleCallout('warning').run(),
  },
  {
    id: 'hr',
    title: 'Разделитель',
    subtitle: 'Горизонтальная линия между разделами',
    keywords: 'hr divider line rule линия разделитель ---',
    group: 'Вставка',
    Icon: Minus,
    run: (e) => e.chain().focus().setHorizontalRule().run(),
  },
];

interface SlashState {
  open: boolean;
  query: string;
  from: number;
  to: number;
  x: number;
  y: number;
  above: boolean;
}

interface SlashCommandProps {
  editor: Editor | null;
  onInsertImage: () => void;
}

export function SlashCommand({ editor, onInsertImage }: SlashCommandProps) {
  const [state, setState] = useState<SlashState>({
    open: false,
    query: '',
    from: 0,
    to: 0,
    x: 0,
    y: 0,
    above: false,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dismissedPosRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = state.query.trim().toLowerCase();
    if (!q) return SLASH_ITEMS;
    return SLASH_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
    );
  }, [state.query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [state.query, state.open]);

  useEffect(() => {
    if (!editor) return;

    const evaluate = () => {
      if (!editor.isEditable || !editor.isFocused) {
        setState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const { selection } = editor.state;
      if (!selection.empty) {
        setState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const { $from } = selection;
      // Don't trigger inside code blocks
      if ($from.parent.type.name === 'codeBlock') {
        setState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const textBefore = $from.parent.textBetween(0, $from.parentOffset, '\ufffc', '\ufffc');
      const match = textBefore.match(/(?:^|\s)\/([^\s/]{0,24})$/);

      if (!match) {
        dismissedPosRef.current = null;
        setState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const slashOffsetInParent = $from.parentOffset - match[1].length - 1;
      const slashFrom = $from.start() + slashOffsetInParent;

      if (dismissedPosRef.current === slashFrom) {
        return;
      }

      try {
        const coords = editor.view.coordsAtPos($from.pos);
        const menuHeight = 320;
        const spaceBelow = window.innerHeight - coords.bottom;
        const above = spaceBelow < menuHeight && coords.top > menuHeight;
        const x = Math.min(Math.max(12, coords.left), window.innerWidth - 310);
        const y = above ? coords.top - 8 : coords.bottom + 8;

        setState({
          open: true,
          query: match[1],
          from: slashFrom,
          to: $from.pos,
          x,
          y,
          above,
        });
      } catch {
        // ignore layout race
      }
    };

    const handleBlur = () => {
      setTimeout(() => {
        if (!menuRef.current?.contains(document.activeElement)) {
          setState((prev) => (prev.open ? { ...prev, open: false } : prev));
        }
      }, 120);
    };

    editor.on('selectionUpdate', evaluate);
    editor.on('update', evaluate);
    editor.on('blur', handleBlur);
    return () => {
      editor.off('selectionUpdate', evaluate);
      editor.off('update', evaluate);
      editor.off('blur', handleBlur);
    };
  }, [editor]);

  const executeItem = (item: SlashItem) => {
    if (!editor) return;
    editor.chain().focus().deleteRange({ from: state.from, to: state.to }).run();
    setState((prev) => ({ ...prev, open: false }));
    item.run(editor, onInsertImage);
  };

  useEffect(() => {
    if (!editor || !state.open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismissedPosRef.current = state.from;
        setState((prev) => ({ ...prev, open: false }));
      } else if (e.key === 'ArrowDown') {
        if (filtered.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (i + 1) % filtered.length);
      } else if (e.key === 'ArrowUp') {
        if (filtered.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
      } else if (e.key === 'Enter') {
        if (filtered.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        const item = filtered[selectedIndex] ?? filtered[0];
        if (item) executeItem(item);
      }
    };

    const dom = editor.view.dom;
    dom.addEventListener('keydown', onKeyDown, true);
    return () => dom.removeEventListener('keydown', onKeyDown, true);
  });

  useEffect(() => {
    if (!state.open) return;
    const active = menuRef.current?.querySelector('.slash-item.is-selected');
    active?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex, state.open]);

  if (!state.open) return null;

  return (
    <div
      ref={menuRef}
      className={`slash-menu ${state.above ? 'is-above' : ''}`}
      style={{ left: state.x, top: state.y }}
      role="listbox"
      aria-label="Быстрая вставка блока"
    >
      <div className="slash-menu-header">
        <span>Вставить блок</span>
        {state.query && <span className="slash-query">/{state.query}</span>}
      </div>
      <div className="slash-menu-list">
        {filtered.length === 0 ? (
          <div className="slash-empty">Ничего не найдено</div>
        ) : (
          filtered.map((item, idx) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === selectedIndex}
                className={`slash-item ${idx === selectedIndex ? 'is-selected' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  executeItem(item);
                }}
              >
                <span className="slash-item-icon">
                  <Icon size={16} strokeWidth={1.9} />
                </span>
                <span className="slash-item-text">
                  <span className="slash-item-title">{item.title}</span>
                  <span className="slash-item-sub">{item.subtitle}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
