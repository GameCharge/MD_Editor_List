import { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '../lib/samples';
import { fileToDataUrl } from '../lib/fileService';

/* ── Link Modal ─────────────────────────────────────────────────────────── */

export function LinkModal({
  open,
  initialHref,
  initialText,
  onClose,
  onSubmit,
  onRemove,
}: {
  open: boolean;
  initialHref: string;
  initialText: string;
  onClose: () => void;
  onSubmit: (href: string, text: string) => void;
  onRemove?: () => void;
}) {
  const [href, setHref] = useState(initialHref);
  const [text, setText] = useState(initialText);

  useEffect(() => {
    if (open) {
      setHref(initialHref);
      setText(initialText);
    }
  }, [open, initialHref, initialText]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = href.trim();
    if (!cleaned) return;
    const normalized =
      /^(https?:|mailto:|tel:|#|\/)/i.test(cleaned) ? cleaned : `https://${cleaned}`;
    onSubmit(normalized, text.trim());
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Вставить ссылку">
        <div className="modal-header">
          <h3 className="modal-title">{initialHref ? 'Изменить ссылку' : 'Вставить ссылку'}</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="link-url">Адрес (URL)</label>
            <input
              id="link-url"
              type="text"
              className="form-input"
              autoFocus
              placeholder="https://example.com"
              value={href}
              onChange={(e) => setHref(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="link-text">Текст ссылки</label>
            <input
              id="link-text"
              type="text"
              className="form-input"
              placeholder="Необязательно"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <div className="modal-footer">
            {initialHref && onRemove && (
              <button
                type="button"
                className="btn-secondary"
                style={{ marginRight: 'auto', color: 'var(--danger)' }}
                onClick={onRemove}
              >
                Удалить
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn-primary">
              Применить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Image Modal ────────────────────────────────────────────────────────── */

export function ImageModal({
  open,
  onClose,
  onInsert,
}: {
  open: boolean;
  onClose: () => void;
  onInsert: (src: string, alt: string) => void;
}) {
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setUrl('');
      setAlt('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Файл больше 6 МБ — лучше вставить его по внешней ссылке.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      onInsert(dataUrl, alt.trim() || file.name.replace(/\.[^.]+$/, ''));
      onClose();
    } catch {
      setError('Не удалось прочитать изображение.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    onInsert(url.trim(), alt.trim());
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Вставить изображение">
        <div className="modal-header">
          <h3 className="modal-title">Вставить изображение</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="img-url">Ссылка на изображение</label>
            <input
              id="img-url"
              type="text"
              className="form-input"
              autoFocus
              placeholder="https://example.com/image.png"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="img-alt">Подпись (alt)</label>
            <input
              id="img-alt"
              type="text"
              className="form-input"
              placeholder="Краткое описание рисунка"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label>Или выберите файл с компьютера</label>
            <label
              className="btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                cursor: 'pointer',
                width: '100%',
              }}
            >
              <Upload size={14} />
              <span>Загрузить PNG, JPG, WebP, SVG</span>
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFile}
              />
            </label>
          </div>

          {error && <div style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{error}</div>}

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn-primary" disabled={!url.trim()}>
              Вставить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Templates Modal ────────────────────────────────────────────────────── */

export function TemplatesModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (template: DocumentTemplate) => void;
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Новый документ из шаблона">
        <div className="modal-header">
          <h3 className="modal-title">Создать документ из шаблона</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>
        <div className="template-grid">
          {DOCUMENT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="template-card"
              onClick={() => {
                onSelect(tpl);
                onClose();
              }}
            >
              <span className="template-card-name">{tpl.name}</span>
              <span className="template-card-desc">{tpl.description}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Keyboard Shortcuts Modal ───────────────────────────────────────────── */

const SHORTCUTS = [
  ['Новый документ', 'Ctrl + N'],
  ['Открыть файл', 'Ctrl + O'],
  ['Сохранить', 'Ctrl + S'],
  ['Сохранить как', 'Ctrl + Shift + S'],
  ['Найти', 'Ctrl + F'],
  ['Заменить', 'Ctrl + H'],
  ['Печать / PDF', 'Ctrl + P'],
  ['Боковая панель', 'Ctrl + \\'],
  ['Режим «Документ»', 'Ctrl + 1'],
  ['Режим «Разделённый»', 'Ctrl + 2'],
  ['Режим «Исходник»', 'Ctrl + 3'],
  ['Режим чтения', 'Alt + R'],
  ['Жирный', 'Ctrl + B'],
  ['Курсив', 'Ctrl + I'],
  ['Подчёркнутый', 'Ctrl + U'],
  ['Встроенный код', 'Ctrl + E'],
  ['Вставить ссылку', 'Ctrl + K'],
  ['Быстрая вставка блока', '/'],
  ['Увеличить масштаб', 'Ctrl + = / колёсико'],
  ['Уменьшить масштаб', 'Ctrl + − / колёсико'],
  ['Сбросить масштаб', 'Ctrl + 0'],
];

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Горячие клавиши">
        <div className="modal-header">
          <h3 className="modal-title">Горячие клавиши</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Закрыть">
            <X size={16} />
          </button>
        </div>
        <div className="shortcuts-list">
          {SHORTCUTS.map(([label, keys]) => (
            <div key={label} className="shortcut-row">
              <span>{label}</span>
              <kbd>{keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Image Lightbox ─────────────────────────────────────────────────────── */

export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string | null;
  alt: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(10, 14, 20, 0.86)' }}
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
        <img src={src} alt={alt} className="lightbox-img" />
        {alt && <div className="lightbox-caption">{alt}</div>}
      </div>
    </div>
  );
}
