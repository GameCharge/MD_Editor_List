import { useEffect, useRef } from 'react';
import { CaseSensitive, ChevronDown, ChevronUp, Replace, X } from 'lucide-react';

interface FindReplaceBarProps {
  open: boolean;
  showReplace: boolean;
  query: string;
  replaceText: string;
  caseSensitive: boolean;
  matchCount: number;
  activeIndex: number;
  readOnly: boolean;
  onToggleReplace: () => void;
  onQueryChange: (q: string) => void;
  onReplaceChange: (r: string) => void;
  onToggleCase: () => void;
  onNext: () => void;
  onPrev: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
  onClose: () => void;
}

export function FindReplaceBar({
  open,
  showReplace,
  query,
  replaceText,
  caseSensitive,
  matchCount,
  activeIndex,
  readOnly,
  onToggleReplace,
  onQueryChange,
  onReplaceChange,
  onToggleCase,
  onNext,
  onPrev,
  onReplaceOne,
  onReplaceAll,
  onClose,
}: FindReplaceBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="find-bar no-export" role="search" aria-label="Поиск и замена">
      <div className="find-row">
        {!readOnly && (
          <button
            type="button"
            className={`icon-btn-xs ${showReplace ? 'is-active' : ''}`}
            onClick={onToggleReplace}
            title="Показать замену (Ctrl+H)"
            aria-label="Переключить замену"
          >
            <Replace size={14} />
          </button>
        )}
        <input
          ref={inputRef}
          type="text"
          className="find-input"
          placeholder="Найти в документе…"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) onPrev();
              else onNext();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <button
          type="button"
          className={`icon-btn-xs ${caseSensitive ? 'is-active' : ''}`}
          onClick={onToggleCase}
          title="Учитывать регистр"
          aria-label="Учитывать регистр"
        >
          <CaseSensitive size={15} />
        </button>
        <span className="find-count">
          {query ? (matchCount > 0 ? `${activeIndex + 1} / ${matchCount}` : '0') : ''}
        </span>
        <button
          type="button"
          className="icon-btn-xs"
          onClick={onPrev}
          disabled={matchCount === 0}
          title="Предыдущее (Shift+Enter)"
        >
          <ChevronUp size={15} />
        </button>
        <button
          type="button"
          className="icon-btn-xs"
          onClick={onNext}
          disabled={matchCount === 0}
          title="Следующее (Enter)"
        >
          <ChevronDown size={15} />
        </button>
        <button type="button" className="icon-btn-xs" onClick={onClose} title="Закрыть (Esc)">
          <X size={14} />
        </button>
      </div>

      {showReplace && !readOnly && (
        <div className="find-row">
          <input
            type="text"
            className="find-input"
            placeholder="Заменить на…"
            value={replaceText}
            onChange={(e) => onReplaceChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onReplaceOne();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <button
            type="button"
            className="mini-btn"
            disabled={matchCount === 0}
            onClick={onReplaceOne}
          >
            Заменить
          </button>
          <button
            type="button"
            className="mini-btn"
            disabled={matchCount === 0}
            onClick={onReplaceAll}
          >
            Все
          </button>
        </div>
      )}
    </div>
  );
}
