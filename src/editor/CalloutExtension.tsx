import { Node, mergeAttributes } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import {
  AlertCircle,
  AlertTriangle,
  Info,
  Lightbulb,
  OctagonAlert,
  Trash2,
} from 'lucide-react';
import type { CalloutType } from '../types';

export const CALLOUT_META: Record<
  CalloutType,
  { label: string; Icon: typeof Info }
> = {
  note: { label: 'Заметка', Icon: Info },
  tip: { label: 'Совет', Icon: Lightbulb },
  important: { label: 'Важно', Icon: AlertCircle },
  warning: { label: 'Внимание', Icon: AlertTriangle },
  caution: { label: 'Осторожно', Icon: OctagonAlert },
};

const CALLOUT_ORDER: CalloutType[] = ['note', 'tip', 'important', 'warning', 'caution'];

function CalloutNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const rawType = String(node.attrs.calloutType || 'note').toLowerCase() as CalloutType;
  const calloutType: CalloutType = rawType in CALLOUT_META ? rawType : 'note';
  const meta = CALLOUT_META[calloutType];
  const Icon = meta.Icon;
  const isEditable = editor.isEditable;

  return (
    <NodeViewWrapper
      className={`callout-block callout-${calloutType}`}
      data-type="callout"
      data-callout-type={calloutType}
    >
      <div className="callout-header" contentEditable={false}>
        <div className="callout-title-group">
          <Icon size={15} strokeWidth={2.1} className="callout-icon" />
          {isEditable ? (
            <select
              className="callout-select"
              aria-label="Тип выноски"
              value={calloutType}
              onChange={(e) => updateAttributes({ calloutType: e.target.value })}
            >
              {CALLOUT_ORDER.map((t) => (
                <option key={t} value={t}>
                  {CALLOUT_META[t].label}
                </option>
              ))}
            </select>
          ) : (
            <span className="callout-label">{meta.label}</span>
          )}
        </div>
        {isEditable && (
          <button
            type="button"
            className="callout-remove no-export"
            title="Удалить выноску"
            onClick={deleteNode}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
      <NodeViewContent className="callout-body" />
    </NodeViewWrapper>
  );
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (type?: CalloutType) => ReturnType;
      toggleCallout: (type?: CalloutType) => ReturnType;
    };
  }
}

export const CalloutExtension = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      calloutType: {
        default: 'note',
        parseHTML: (el) => el.getAttribute('data-callout-type') || 'note',
        renderHTML: (attrs) => ({ 'data-callout-type': attrs.calloutType || 'note' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0];
  },

  addCommands() {
    return {
      setCallout:
        (type: CalloutType = 'note') =>
        ({ commands }) => {
          return commands.wrapIn(this.name, { calloutType: type });
        },
      toggleCallout:
        (type: CalloutType = 'note') =>
        ({ commands, state }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name === this.name) {
              if ($from.node(d).attrs.calloutType === type) {
                return commands.lift(this.name);
              }
              return commands.updateAttributes(this.name, { calloutType: type });
            }
          }
          return commands.wrapIn(this.name, { calloutType: type });
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { selection } = this.editor.state;
        const { $from, empty } = selection;
        if (!empty || $from.parentOffset !== 0) return false;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === this.name) {
            if ($from.index(d) === 0 && $from.parent.textContent.length === 0) {
              return this.editor.commands.lift(this.name);
            }
            break;
          }
        }
        return false;
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
});
