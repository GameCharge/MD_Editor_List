import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { common, createLowlight } from 'lowlight';
import { CalloutExtension } from './CalloutExtension';
import { MathBlockExtension, MathInlineExtension } from './MathExtension';
import { CodeBlockView } from './CodeBlockView';
import { CustomImageExtension } from './ImageView';
import { SearchExtension } from './SearchExtension';

const lowlight = createLowlight(common);

const ActiveBlockFocusExtension = Extension.create({
  name: 'activeBlockFocus',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('activeBlockFocus'),
        props: {
          decorations(state) {
            const { $from } = state.selection;
            if ($from.depth < 1) return DecorationSet.empty;
            const pos = $from.before(1);
            const node = state.doc.nodeAt(pos);
            if (!node) return DecorationSet.empty;
            return DecorationSet.create(state.doc, [
              Decoration.node(pos, pos + node.nodeSize, { class: 'has-focus' }),
            ]);
          },
        },
      }),
    ];
  },
});

const AlignedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      textAlign: {
        default: null,
        parseHTML: (el) => el.style.textAlign || el.getAttribute('align') || null,
        renderHTML: (attrs) =>
          attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {},
      },
    };
  },
});

const AlignedTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      textAlign: {
        default: null,
        parseHTML: (el) => el.style.textAlign || el.getAttribute('align') || null,
        renderHTML: (attrs) =>
          attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {},
      },
    };
  },
});

export function buildEditorExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      history: { depth: 150 },
    }),
    Underline,
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TextAlign.configure({
      types: ['heading', 'paragraph'],
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      HTMLAttributes: {
        rel: 'noopener noreferrer nofollow',
        target: '_blank',
      },
    }),
    CustomImageExtension.configure({
      inline: false,
      allowBase64: true,
    }),
    Table.configure({
      resizable: true,
      lastColumnResizable: true,
      HTMLAttributes: { class: 'doc-table' },
    }),
    TableRow,
    AlignedTableHeader,
    AlignedTableCell,
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    CodeBlockLowlight.extend({
      addNodeView() {
        return ReactNodeViewRenderer(CodeBlockView);
      },
      addKeyboardShortcuts() {
        return {
          ...this.parent?.(),
          Tab: () => {
            if (!this.editor.isActive('codeBlock')) return false;
            return this.editor.commands.insertContent('  ');
          },
        };
      },
    }).configure({
      lowlight,
      defaultLanguage: 'plaintext',
    }),
    CalloutExtension,
    MathInlineExtension,
    MathBlockExtension,
    Placeholder.configure({
      placeholder: ({ node }) => {
        if (node.type.name === 'heading') {
          return node.attrs.level === 1 ? 'Заголовок документа' : 'Заголовок раздела';
        }
        return 'Начните писать или введите «/» для вставки блока…';
      },
      includeChildren: false,
    }),
    Typography.configure({
      openDoubleQuote: '«',
      closeDoubleQuote: '»',
      emDash: '—',
      ellipsis: '…',
    }),
    SearchExtension,
    ActiveBlockFocusExtension,
  ];
}
