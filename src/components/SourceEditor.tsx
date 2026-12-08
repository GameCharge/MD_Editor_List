import { useMemo, useRef, useState, type RefObject } from 'react';
import { WrapText } from 'lucide-react';

interface SourceEditorProps {
  value: string;
  onChange: (next: string) => void;
  spellCheck: boolean;
  zoom?: number;
  textareaRef?: RefObject<HTMLTextAreaElement>;
}

export function SourceEditor({ value, onChange, spellCheck, zoom = 100, textareaRef }: SourceEditorProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef ?? internalRef;
  const gutterRef = useRef<HTMLDivElement>(null);
  const [wordWrap, setWordWrap] = useState(true);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const lineCount = useMemo(() => {
    let count = 1;
    for (let i = 0; i < value.length; i++) {
      if (value.charCodeAt(i) === 10) count++;
    }
    return count;
  }, [value]);

  const syncCursor = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    let line = 1;
    let lastNl = -1;
    for (let i = 0; i < pos; i++) {
      if (value.charCodeAt(i) === 10) {
        line++;
        lastNl = i;
      }
    }
    setCursor({ line, col: pos - lastNl });
  };

  const handleScroll = () => {
    if (gutterRef.current && ref.current) {
      gutterRef.current.scrollTop = ref.current.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
        syncCursor(el);
      });
    }
  };

  return (
    <div className="source-editor-shell">
      <div className="source-header">
        <span>Исходный Markdown</span>
        <div className="source-header-right">
          <span className="source-cursor-meta">
            Стр. {cursor.line}, стб. {cursor.col} ({lineCount})
          </span>
          <button
            type="button"
            className={`source-wrap-btn ${wordWrap ? 'is-active' : ''}`}
            onClick={() => setWordWrap((w) => !w)}
            title={wordWrap ? 'Выключить перенос и показать номера строк' : 'Включить перенос строк'}
          >
            <WrapText size={13} />
            <span>{wordWrap ? 'Перенос' : 'Строки'}</span>
          </button>
        </div>
      </div>

      <div
        className="source-editor-wrap"
        style={{ fontSize: `${Math.round(13 * (zoom / 100) * 10) / 10}px` }}
      >
        {!wordWrap && (
          <div ref={gutterRef} className="source-gutter" style={{ fontSize: 'inherit' }} aria-hidden="true">
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        )}
        <textarea
          ref={ref}
          className={`source-textarea ${wordWrap ? 'is-wrapped' : 'is-nowrap'}`}
          style={{ fontSize: 'inherit' }}
          value={value}
          spellCheck={spellCheck}
          onChange={(e) => {
            onChange(e.target.value);
            syncCursor(e.target);
          }}
          onClick={(e) => syncCursor(e.currentTarget)}
          onKeyUp={(e) => syncCursor(e.currentTarget)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          placeholder="# Заголовок документа&#10;&#10;Начните писать в Markdown…"
          aria-label="Исходный код Markdown"
        />
      </div>
    </div>
  );
}
