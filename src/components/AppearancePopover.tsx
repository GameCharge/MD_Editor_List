import { Keyboard } from 'lucide-react';
import type { EditorSettings, FontPreset, PageWidth, ThemeMode } from '../types';

interface AppearancePopoverProps {
  settings: EditorSettings;
  onUpdate: (patch: Partial<EditorSettings>) => void;
  onOpenShortcuts: () => void;
}

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: 'light', label: 'Светлая' },
  { id: 'paper', label: 'Книжная' },
  { id: 'dark', label: 'Тёмная' },
];

const FONTS: Array<{ id: FontPreset; label: string; sampleFont: string }> = [
  { id: 'editorial', label: 'Редакционный', sampleFont: 'var(--font-serif)' },
  { id: 'sans', label: 'Без засечек', sampleFont: 'var(--font-ui)' },
  { id: 'serif', label: 'С засечками', sampleFont: 'var(--font-serif)' },
  { id: 'mono', label: 'Моноширинный', sampleFont: 'var(--font-mono)' },
];

const WIDTHS: Array<{ id: PageWidth; label: string }> = [
  { id: 'narrow', label: 'Узкая' },
  { id: 'a4', label: 'A4' },
  { id: 'wide', label: 'Широкая' },
  { id: 'full', label: 'Макс' },
];

export function AppearancePopover({
  settings,
  onUpdate,
  onOpenShortcuts,
}: AppearancePopoverProps) {
  return (
    <div className="popover-panel align-right appearance-panel" role="dialog" aria-label="Настройки вида">
      <div className="ap-row">
        <div className="ap-label-line">
          <span>Тема</span>
        </div>
        <div className="theme-cards">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`theme-card ${settings.theme === t.id ? 'is-active' : ''}`}
              onClick={() => onUpdate({ theme: t.id })}
            >
              <span className={`theme-swatch ${t.id}`}>Аа</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ap-row">
        <div className="ap-label-line">
          <span>Шрифт документа</span>
        </div>
        <div className="seg-grid-2">
          {FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`seg-pill ${settings.fontPreset === f.id ? 'is-active' : ''}`}
              style={{ fontFamily: f.sampleFont }}
              onClick={() => onUpdate({ fontPreset: f.id })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ap-row">
        <div className="ap-label-line">
          <span>Ширина листа</span>
        </div>
        <div className="seg-grid-4">
          {WIDTHS.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`seg-pill ${settings.pageWidth === w.id ? 'is-active' : ''}`}
              onClick={() => onUpdate({ pageWidth: w.id })}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ap-row">
        <div className="ap-label-line">
          <span>Размер шрифта</span>
          <span className="ap-value">{settings.fontSize} px</span>
        </div>
        <input
          type="range"
          className="ap-slider"
          min={13}
          max={22}
          step={1}
          value={settings.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
        />
      </div>

      <div className="ap-row">
        <div className="ap-label-line">
          <span>Межстрочный интервал</span>
          <span className="ap-value">{settings.lineHeight.toFixed(2)}</span>
        </div>
        <input
          type="range"
          className="ap-slider"
          min={1.4}
          max={2.0}
          step={0.04}
          value={settings.lineHeight}
          onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
        />
      </div>

      <div className="menu-divider" />

      <div className="ap-row" style={{ gap: 8 }}>
        <div className="ap-toggle-row" onClick={() => onUpdate({ focusMode: !settings.focusMode })}>
          <span>Фокус на текущем абзаце</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.focusMode}
            className={`switch-pill ${settings.focusMode ? 'is-on' : ''}`}
          />
        </div>
        <div className="ap-toggle-row" onClick={() => onUpdate({ autoSave: !settings.autoSave })}>
          <span>Автосохранение на диск</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoSave}
            className={`switch-pill ${settings.autoSave ? 'is-on' : ''}`}
          />
        </div>
        <div className="ap-toggle-row" onClick={() => onUpdate({ spellCheck: !settings.spellCheck })}>
          <span>Проверка орфографии</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.spellCheck}
            className={`switch-pill ${settings.spellCheck ? 'is-on' : ''}`}
          />
        </div>
      </div>

      <div className="menu-divider" />

      <button type="button" className="menu-item" onClick={onOpenShortcuts}>
        <span className="menu-item-left">
          <Keyboard size={14} />
          <span>Горячие клавиши</span>
        </span>
        <span className="menu-item-meta">Ctrl+/</span>
      </button>
    </div>
  );
}
