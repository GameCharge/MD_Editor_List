import { useEffect, useRef, useState } from 'react';
import { Check, CircleDot, Minus, Plus } from 'lucide-react';
import type { DocumentStats } from '../types';

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function fmtNum(n: number): string {
  return n.toLocaleString('ru-RU');
}

interface StatusBarProps {
  stats: DocumentStats;
  isDirty: boolean;
  hasDiskLink: boolean;
  autoSave: boolean;
  zoom: number;
  onChangeZoom: (next: number) => void;
}

export function StatusBar({
  stats,
  isDirty,
  hasDiskLink,
  autoSave,
  zoom,
  onChangeZoom,
}: StatusBarProps) {
  const [showStats, setShowStats] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showStats) return;
    const onDown = (e: MouseEvent) => {
      if (!popRef.current?.contains(e.target as Node)) setShowStats(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [showStats]);

  return (
    <footer className="statusbar">
      <div className="statusbar-left">
        <div className="popover-anchor" ref={popRef}>
          <button
            type="button"
            className="status-trigger"
            onClick={() => setShowStats((v) => !v)}
            title="Подробная статистика документа"
          >
            <span>
              {fmtNum(stats.words)} {pluralRu(stats.words, 'слово', 'слова', 'слов')}
            </span>
            <span>
              {fmtNum(stats.characters)}{' '}
              {pluralRu(stats.characters, 'символ', 'символа', 'символов')}
            </span>
            {stats.readingMinutes > 0 && <span>~{stats.readingMinutes} мин чтения</span>}
          </button>

          {showStats && (
            <div className="popover-panel stats-popover" role="dialog" aria-label="Статистика">
              <div className="menu-section-title" style={{ padding: '0 0 6px' }}>
                Статистика документа
              </div>
              <div className="stats-grid">
                <div className="stats-line">
                  <span>Слов</span>
                  <strong>{fmtNum(stats.words)}</strong>
                </div>
                <div className="stats-line">
                  <span>Символов (с пробелами)</span>
                  <strong>{fmtNum(stats.characters)}</strong>
                </div>
                <div className="stats-line">
                  <span>Символов (без пробелов)</span>
                  <strong>{fmtNum(stats.charactersNoSpaces)}</strong>
                </div>
                <div className="menu-divider" />
                <div className="stats-line">
                  <span>Заголовков</span>
                  <strong>{stats.headings}</strong>
                </div>
                <div className="stats-line">
                  <span>Абзацев и блоков</span>
                  <strong>{stats.paragraphs}</strong>
                </div>
                <div className="stats-line">
                  <span>Таблиц</span>
                  <strong>{stats.tables}</strong>
                </div>
                <div className="stats-line">
                  <span>Блоков кода</span>
                  <strong>{stats.codeBlocks}</strong>
                </div>
                <div className="menu-divider" />
                <div className="stats-line">
                  <span>Время чтения</span>
                  <strong>~{stats.readingMinutes} мин</strong>
                </div>
                <div className="stats-line">
                  <span>Время выступления</span>
                  <strong>~{stats.speakingMinutes} мин</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="statusbar-right">
        <span className={`status-file-state ${isDirty ? 'is-dirty' : ''}`}>
          {isDirty ? (
            <>
              <CircleDot size={11} />
              <span>{hasDiskLink && autoSave ? 'Автосохранение…' : 'Не сохранено'}</span>
            </>
          ) : (
            <>
              <Check size={12} />
              <span>{hasDiskLink ? 'Синхронизирован с диском' : 'Черновик сохранён'}</span>
            </>
          )}
        </span>

        <span>UTF-8</span>
        <span>GFM</span>

        <div className="zoom-control" aria-label="Масштаб листа">
          <button
            type="button"
            className="zoom-btn"
            onClick={() => onChangeZoom(Math.max(50, zoom - 10))}
            title="Уменьшить масштаб (Ctrl+− / Ctrl+колёсико)"
            aria-label="Уменьшить масштаб"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            className="zoom-label"
            onClick={() => onChangeZoom(100)}
            title="Сбросить масштаб до 100% (Ctrl+0)"
          >
            {zoom}%
          </button>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => onChangeZoom(Math.min(220, zoom + 10))}
            title="Увеличить масштаб (Ctrl++ / Ctrl+колёсико)"
            aria-label="Увеличить масштаб"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>
    </footer>
  );
}
