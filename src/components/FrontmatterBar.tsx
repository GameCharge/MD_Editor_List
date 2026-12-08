import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Tags, Trash2, X } from 'lucide-react';
import type { FrontmatterField } from '../types';

interface FrontmatterBarProps {
  fields: FrontmatterField[];
  readOnly: boolean;
  onChange: (fields: FrontmatterField[] | null) => void;
}

export function FrontmatterBar({ fields, readOnly, onChange }: FrontmatterBarProps) {
  const [expanded, setExpanded] = useState(false);

  if (fields.length === 0) return null;

  const updateField = (idx: number, patch: Partial<FrontmatterField>) => {
    const next = fields.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    onChange(next);
  };

  const removeField = (idx: number) => {
    const next = fields.filter((_, i) => i !== idx);
    onChange(next.length > 0 ? next : null);
  };

  const addField = () => {
    onChange([...fields, { key: 'field', value: '' }]);
    setExpanded(true);
  };

  return (
    <div className="fm-bar no-export">
      <button
        type="button"
        className="fm-toggle"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        <div className="fm-summary">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Tags size={13.5} style={{ flexShrink: 0, opacity: 0.7 }} />
          <span style={{ fontWeight: 500 }}>Свойства документа</span>
          {!expanded && (
            <div className="fm-pills">
              {fields.slice(0, 3).map((f, i) => (
                <span key={`${f.key}-${i}`} className="fm-pill">
                  {f.key}: {f.value}
                </span>
              ))}
              {fields.length > 3 && <span className="fm-pill">+{fields.length - 3}</span>}
            </div>
          )}
        </div>
      </button>

      {expanded && (
        <div className="fm-body">
          {fields.map((field, idx) => (
            <div key={idx} className="fm-row">
              <input
                type="text"
                className="fm-input key"
                value={field.key}
                disabled={readOnly}
                placeholder="ключ"
                onChange={(e) => updateField(idx, { key: e.target.value })}
              />
              <input
                type="text"
                className="fm-input"
                value={field.value}
                disabled={readOnly}
                placeholder="значение"
                onChange={(e) => updateField(idx, { value: e.target.value })}
              />
              {!readOnly && (
                <button
                  type="button"
                  className="icon-btn-xs danger"
                  onClick={() => removeField(idx)}
                  title="Удалить поле"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}

          {!readOnly && (
            <div className="fm-footer">
              <button type="button" className="mini-btn" onClick={addField}>
                <Plus size={12} />
                <span>Добавить поле</span>
              </button>
              <button
                type="button"
                className="mini-btn danger-text"
                onClick={() => onChange(null)}
              >
                <Trash2 size={12} />
                <span>Убрать YAML</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
