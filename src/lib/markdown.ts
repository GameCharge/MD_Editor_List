import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import type { JSONContent } from '@tiptap/core';
import type { CalloutType, DocumentStats, FrontmatterField } from '../types';

const CALLOUT_TYPES = new Set<CalloutType>(['note', 'tip', 'important', 'warning', 'caution']);

export interface ParsedFrontmatter {
  raw: string | null;
  fields: FrontmatterField[];
  body: string;
}

export function splitFrontmatter(markdown: string): ParsedFrontmatter {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) {
    return { raw: null, fields: [], body: normalized };
  }
  const raw = match[1];
  const body = normalized.slice(match[0].length).replace(/^\n/, '');
  const fields = parseSimpleYaml(raw);
  return { raw, fields, body };
}

export function parseSimpleYaml(yaml: string): FrontmatterField[] {
  const fields: FrontmatterField[] = [];
  const lines = yaml.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    let value = line.slice(colonIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) {
      fields.push({ key, value });
    }
  }
  return fields;
}

export function serializeFrontmatter(fields: FrontmatterField[]): string | null {
  const cleaned = fields.filter((f) => f.key.trim().length > 0);
  if (cleaned.length === 0) return null;
  return cleaned
    .map(({ key, value }) => {
      const k = key.trim();
      const v = value.trim();
      if (!v) return `${k}: ""`;
      if (v.startsWith('[') && v.endsWith(']')) return `${k}: ${v}`;
      if (/[:#{}&*!|>'"%@`]/.test(v)) {
        return `${k}: "${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
      }
      return `${k}: ${v}`;
    })
    .join('\n');
}

export function joinFrontmatter(rawFrontmatter: string | null, body: string): string {
  const cleanBody = body.replace(/\r\n/g, '\n');
  if (rawFrontmatter === null) return cleanBody;
  const trimmed = rawFrontmatter.trimEnd();
  if (!cleanBody) return `---\n${trimmed}\n---\n`;
  return `---\n${trimmed}\n---\n\n${cleanBody}`;
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function sanitizeHtmlFragment(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed|style|form|meta|link|base)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|form|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*"(\s*javascript:[^"]*)"/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*'(\s*javascript:[^']*)'/gi, "$1='#'");
}

function createMarkdownParser(): MarkdownIt {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: false,
    breaks: false,
  });

  // Inline math rule: $...$
  md.inline.ruler.after('escape', 'math_inline', (state, silent) => {
    const start = state.pos;
    if (state.src.charCodeAt(start) !== 0x24 /* $ */) return false;
    if (start + 1 < state.posMax && state.src.charCodeAt(start + 1) === 0x24) return false;

    // Opening $ cannot be followed by space or newline
    const nextChar = state.src.charAt(start + 1);
    if (!nextChar || /\s/.test(nextChar)) return false;

    let pos = start + 1;
    let found = -1;
    while (pos < state.posMax) {
      const ch = state.src.charCodeAt(pos);
      if (ch === 0x5c /* \ */) {
        pos += 2;
        continue;
      }
      if (ch === 0x24 /* $ */) {
        const prevChar = state.src.charAt(pos - 1);
        const afterChar = pos + 1 < state.posMax ? state.src.charAt(pos + 1) : '';
        if (!/\s/.test(prevChar) && !/\d/.test(afterChar)) {
          found = pos;
        }
        // Stop at the first unescaped $ either way (prevents "$10 ... $x$" from capturing across currency)
        break;
      }
      if (ch === 0x0a /* \n */) break;
      pos++;
    }

    if (found === -1 || found === start + 1) return false;

    const latex = state.src.slice(start + 1, found).trim();
    if (!latex) return false;

    // Avoid treating simple currency spans like "$10 and $20" or prose with Cyrillic spaces as math
    if (/^\d[\d.,]*\s+/.test(latex) && !/[=+\-*/^_\\{}()<>|]/.test(latex)) return false;

    if (!silent) {
      const token = state.push('math_inline', 'span', 0);
      token.content = latex;
    }
    state.pos = found + 1;
    return true;
  });

  md.renderer.rules.math_inline = (tokens, idx) => {
    const latex = tokens[idx].content;
    return `<span data-type="math-inline" data-latex="${escapeHtmlAttr(latex)}"></span>`;
  };

  // Block math rule: $$...$$
  md.block.ruler.after('fence', 'math_block', (state, startLine, endLine, silent) => {
    const startPos = state.bMarks[startLine] + state.tShift[startLine];
    const maxPos = state.eMarks[startLine];
    const firstLine = state.src.slice(startPos, maxPos);

    if (!firstLine.startsWith('$$')) return false;

    // Single-line block math: $$ E = mc^2 $$
    const trimmed = firstLine.trim();
    if (trimmed.length > 4 && trimmed.endsWith('$$')) {
      if (silent) return true;
      const content = trimmed.slice(2, -2).trim();
      const token = state.push('math_block', 'div', 0);
      token.block = true;
      token.content = content;
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    }

    if (trimmed !== '$$' && !firstLine.slice(2).trim()) {
      // ok
    }

    let nextLine = startLine + 1;
    let foundClose = false;
    while (nextLine < endLine) {
      const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
      const lineEnd = state.eMarks[nextLine];
      const lineText = state.src.slice(lineStart, lineEnd).trim();
      if (lineText.endsWith('$$')) {
        foundClose = true;
        break;
      }
      nextLine++;
    }

    if (!foundClose) return false;
    if (silent) return true;

    const lines: string[] = [];
    const firstRest = firstLine.slice(2).trim();
    if (firstRest) lines.push(firstRest);
    for (let i = startLine + 1; i < nextLine; i++) {
      const lStart = state.bMarks[i] + state.tShift[i];
      const lEnd = state.eMarks[i];
      lines.push(state.src.slice(lStart, lEnd));
    }
    const closeStart = state.bMarks[nextLine] + state.tShift[nextLine];
    const closeEnd = state.eMarks[nextLine];
    const closeRest = state.src.slice(closeStart, closeEnd).trim().slice(0, -2).trim();
    if (closeRest) lines.push(closeRest);

    const token = state.push('math_block', 'div', 0);
    token.block = true;
    token.content = lines.join('\n');
    token.map = [startLine, nextLine + 1];
    state.line = nextLine + 1;
    return true;
  });

  md.renderer.rules.math_block = (tokens, idx) => {
    const latex = tokens[idx].content;
    return `<div data-type="math-block" data-latex="${escapeHtmlAttr(latex)}"></div>\n`;
  };

  // Transform GitHub Alerts (> [!NOTE]) into callout containers
  md.core.ruler.after('inline', 'github_callouts', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'blockquote_open') continue;
      // Find matching blockquote_close
      let depth = 1;
      let closeIdx = -1;
      for (let j = i + 1; j < tokens.length; j++) {
        if (tokens[j].type === 'blockquote_open') depth++;
        else if (tokens[j].type === 'blockquote_close') {
          depth--;
          if (depth === 0) {
            closeIdx = j;
            break;
          }
        }
      }
      if (closeIdx === -1) continue;

      // Expect paragraph_open -> inline -> paragraph_close at i+1..i+3
      if (
        tokens[i + 1]?.type === 'paragraph_open' &&
        tokens[i + 2]?.type === 'inline'
      ) {
        const inlineToken = tokens[i + 2];
        const match = inlineToken.content.match(
          /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]*\n?)/i
        );
        if (!match) continue;

        const calloutType = match[1].toLowerCase() as CalloutType;
        if (!CALLOUT_TYPES.has(calloutType)) continue;

        const openTok = tokens[i];
        openTok.tag = 'div';
        openTok.attrSet('data-type', 'callout');
        openTok.attrSet('data-callout-type', calloutType);
        tokens[closeIdx].tag = 'div';

        const rest = inlineToken.content.slice(match[0].length);
        inlineToken.content = rest;

        // Also update children of inlineToken
        if (inlineToken.children && inlineToken.children.length > 0) {
          let toStrip = `[!${match[1]}]`;
          const newChildren: Token[] = [];
          let stripped = false;
          for (const child of inlineToken.children) {
            if (!stripped) {
              if (child.type === 'text') {
                const idx = child.content.toUpperCase().indexOf(toStrip.toUpperCase());
                if (idx === 0) {
                  const rem = child.content.slice(toStrip.length).replace(/^[ \t]+/, '');
                  stripped = true;
                  if (rem) {
                    child.content = rem;
                    newChildren.push(child);
                  }
                  continue;
                }
                if (toStrip.toUpperCase().startsWith(child.content.toUpperCase())) {
                  toStrip = toStrip.slice(child.content.length);
                  if (!toStrip) stripped = true;
                  continue;
                }
              }
              newChildren.push(child);
            } else {
              // Drop leading softbreak/hardbreak right after [!NOTE]
              if (
                newChildren.length === 0 &&
                (child.type === 'softbreak' || child.type === 'hardbreak')
              ) {
                continue;
              }
              newChildren.push(child);
            }
          }
          inlineToken.children = newChildren;

          // If the entire first paragraph only held [!NOTE] and there's another block after, remove empty first paragraph
          if (
            newChildren.length === 0 &&
            tokens[i + 3]?.type === 'paragraph_close' &&
            closeIdx > i + 4
          ) {
            tokens.splice(i + 1, 3);
            closeIdx -= 3;
          }
        }
      }
    }
  });

  // Transform GFM Task Lists (- [ ] / - [x]) into TipTap taskList/taskItem markup
  md.core.ruler.after('github_callouts', 'tiptap_task_lists', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'bullet_list_open') continue;

      // Find matching bullet_list_close and inspect direct list_items
      let depth = 1;
      let closeIdx = -1;
      const directItems: Array<{ openIdx: number; inlineIdx: number; checked: boolean | null }> = [];
      let itemDepth = 0;

      for (let j = i + 1; j < tokens.length; j++) {
        const t = tokens[j];
        if (t.type === 'bullet_list_open' || t.type === 'ordered_list_open') depth++;
        else if (t.type === 'bullet_list_close' || t.type === 'ordered_list_close') {
          depth--;
          if (depth === 0) {
            closeIdx = j;
            break;
          }
        } else if (depth === 1 && t.type === 'list_item_open') {
          itemDepth++;
          if (
            itemDepth === 1 &&
            tokens[j + 1]?.type === 'paragraph_open' &&
            tokens[j + 2]?.type === 'inline'
          ) {
            const c = tokens[j + 2].content;
            if (/^\[[ ]\](\s|$)/.test(c)) {
              directItems.push({ openIdx: j, inlineIdx: j + 2, checked: false });
            } else if (/^\[[xX]\](\s|$)/.test(c)) {
              directItems.push({ openIdx: j, inlineIdx: j + 2, checked: true });
            } else {
              directItems.push({ openIdx: j, inlineIdx: j + 2, checked: null });
            }
          }
        } else if (depth === 1 && t.type === 'list_item_close') {
          itemDepth--;
        }
      }

      if (closeIdx === -1 || directItems.length === 0) continue;
      const hasTask = directItems.some((item) => item.checked !== null);
      if (!hasTask) continue;

      tokens[i].attrSet('data-type', 'taskList');
      for (const item of directItems) {
        const isChecked = item.checked === true;
        tokens[item.openIdx].attrSet('data-type', 'taskItem');
        tokens[item.openIdx].attrSet('data-checked', isChecked ? 'true' : 'false');

        if (item.checked !== null) {
          const inlineTok = tokens[item.inlineIdx];
          inlineTok.content = inlineTok.content.replace(/^\[[ xX]\][ \t]?/, '');
          if (inlineTok.children && inlineTok.children.length > 0) {
            const first = inlineTok.children[0];
            if (first.type === 'text') {
              first.content = first.content.replace(/^\[[ xX]\][ \t]?/, '');
            }
          }
        }
      }
    }
  });

  // Preserve soft line breaks inside paragraphs cleanly & support highlight ==text== optionally
  md.renderer.rules.table_open = () => '<table>\n';

  return md;
}

const mdParser = createMarkdownParser();

export function markdownToHtml(markdown: string): string {
  const { body } = splitFrontmatter(markdown);
  if (!body.trim()) return '<p></p>';
  const rawHtml = mdParser.render(body);
  // Normalize HTML <p align="center"> -> style="text-align: center" so TipTap TextAlign picks it up
  const normalizedAlign = rawHtml.replace(
    /<(p|h[1-6])\s+align="(left|center|right|justify)"([^>]*)>/gi,
    '<$1 style="text-align: $2"$3>'
  );
  return sanitizeHtmlFragment(normalizedAlign);
}

// ============================================================================
// TipTap ProseMirror JSON -> Clean GFM Markdown Serializer
// ============================================================================

function serializeInline(nodes: JSONContent[] | undefined, inTableCell = false): string {
  if (!nodes || nodes.length === 0) return '';
  const raw = nodes.map((node) => serializeInlineNode(node, inTableCell)).join('');
  // Merge adjacent identical emphasis boundaries produced by nested marks like **Word (`.docx`)**
  return raw.replace(/\*\*\*\*/g, '');
}

function escapeBackticks(text: string): string {
  const matches = text.match(/`+/g);
  const maxLen = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  const fence = '`'.repeat(maxLen + 1);
  if (text.startsWith('`') || text.endsWith('`') || (text.startsWith(' ') && text.endsWith(' ') && text.trim())) {
    return `${fence} ${text} ${fence}`;
  }
  return `${fence}${text}${fence}`;
}

function escapeTablePipes(text: string): string {
  return text.replace(/\|/g, '\\|');
}

function serializeInlineNode(node: JSONContent, inTableCell: boolean): string {
  if (node.type === 'hardBreak') {
    return inTableCell ? '<br>' : '  \n';
  }
  if (node.type === 'mathInline') {
    const latex = String(node.attrs?.latex ?? '');
    return `$${latex}$`;
  }
  if (node.type === 'image') {
    return serializeImageNode(node);
  }
  if (node.type !== 'text') {
    return node.content ? serializeInline(node.content, inTableCell) : '';
  }

  let text = node.text ?? '';
  const marks = node.marks ?? [];
  const hasCode = marks.some((m) => m.type === 'code');

  if (inTableCell) {
    text = text.replace(/\n/g, '<br>');
  }

  if (hasCode) {
    let out = escapeBackticks(inTableCell ? escapeTablePipes(text) : text);
    const wrapOrder = ['subscript', 'superscript', 'highlight', 'underline', 'strike', 'italic', 'bold', 'link'];
    const outerMarks = marks
      .filter((m) => m.type !== 'code')
      .sort((a, b) => wrapOrder.indexOf(a.type) - wrapOrder.indexOf(b.type));
    for (const mark of outerMarks) {
      if (mark.type === 'bold') out = `**${out}**`;
      else if (mark.type === 'italic') out = `*${out}*`;
      else if (mark.type === 'strike') out = `~~${out}~~`;
      else if (mark.type === 'underline') out = `<u>${out}</u>`;
      else if (mark.type === 'highlight') out = `<mark>${out}</mark>`;
      else if (mark.type === 'link' && mark.attrs?.href) {
        const title = mark.attrs.title ? ` "${String(mark.attrs.title).replace(/"/g, '\\"')}"` : '';
        out = `[${out}](${mark.attrs.href}${title})`;
      }
    }
    return out;
  }

  if (inTableCell) {
    text = escapeTablePipes(text);
  }

  if (marks.length === 0) return text;

  // Preserve leading/trailing spaces outside emphasis delimiters (**text** not ** text **)
  const leadMatch = text.match(/^(\s*)/);
  const trailMatch = text.match(/(\s*)$/);
  const lead = leadMatch ? leadMatch[1] : '';
  const trail = trailMatch && text.trim().length > 0 ? trailMatch[1] : '';
  let core = text.slice(lead.length, text.length - trail.length);
  if (!core) return text;

  // Deterministic mark nesting order (innermost -> outermost)
  const order = [
    'subscript',
    'superscript',
    'textStyle',
    'highlight',
    'underline',
    'strike',
    'italic',
    'bold',
    'link',
  ];
  const sorted = [...marks].sort((a, b) => {
    const ia = order.indexOf(a.type);
    const ib = order.indexOf(b.type);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  for (const mark of sorted) {
    switch (mark.type) {
      case 'bold':
        core = `**${core}**`;
        break;
      case 'italic':
        core = `*${core}*`;
        break;
      case 'strike':
        core = `~~${core}~~`;
        break;
      case 'underline':
        core = `<u>${core}</u>`;
        break;
      case 'subscript':
        core = `<sub>${core}</sub>`;
        break;
      case 'superscript':
        core = `<sup>${core}</sup>`;
        break;
      case 'highlight': {
        const color = mark.attrs?.color;
        if (color && color !== '#fef08a') {
          core = `<mark data-color="${color}" style="background-color: ${color}">${core}</mark>`;
        } else {
          core = `<mark>${core}</mark>`;
        }
        break;
      }
      case 'textStyle': {
        const color = mark.attrs?.color;
        if (color) {
          core = `<span style="color: ${color}">${core}</span>`;
        }
        break;
      }
      case 'link': {
        const href = String(mark.attrs?.href ?? '').trim();
        if (href) {
          const title = mark.attrs?.title
            ? ` "${String(mark.attrs.title).replace(/"/g, '\\"')}"`
            : '';
          core = `[${core}](${href}${title})`;
        }
        break;
      }
    }
  }

  return `${lead}${core}${trail}`;
}

function serializeImageNode(node: JSONContent): string {
  const src = String(node.attrs?.src ?? '');
  const alt = String(node.attrs?.alt ?? '');
  const title = node.attrs?.title ? String(node.attrs.title) : '';
  const width = node.attrs?.width;
  const align = node.attrs?.align;

  if (width || (align && align !== 'center' && align !== 'left')) {
    const attrs: string[] = [`src="${escapeHtmlAttr(src)}"`];
    if (alt) attrs.push(`alt="${escapeHtmlAttr(alt)}"`);
    if (title) attrs.push(`title="${escapeHtmlAttr(title)}"`);
    if (width) attrs.push(`width="${escapeHtmlAttr(String(width))}"`);
    if (align) attrs.push(`data-align="${escapeHtmlAttr(String(align))}"`);
    return `<img ${attrs.join(' ')} />`;
  }
  const titlePart = title ? ` "${title.replace(/"/g, '\\"')}"` : '';
  return `![${alt.replace(/\]/g, '\\]')}](${src}${titlePart})`;
}

function getFence(code: string): string {
  const runs = code.match(/`{3,}/g);
  const max = runs ? Math.max(...runs.map((r) => r.length)) : 2;
  return '`'.repeat(Math.max(3, max + 1));
}

function prefixLines(text: string, prefix: string): string {
  return text
    .split('\n')
    .map((line) => (line.length > 0 ? `${prefix}${line}` : prefix.trimEnd()))
    .join('\n');
}

function serializeListItem(item: JSONContent, marker: string): string {
  const blocks = item.content ?? [];
  if (blocks.length === 0) return marker.trimEnd();

  const indent = ' '.repeat(marker.length);
  const parts: string[] = [];

  blocks.forEach((child, idx) => {
    const rendered = serializeBlock(child);
    if (idx === 0) {
      const lines = rendered.split('\n');
      parts.push(
        lines.map((l, li) => (li === 0 ? `${marker}${l}` : `${indent}${l}`)).join('\n')
      );
    } else if (
      child.type === 'bulletList' ||
      child.type === 'orderedList' ||
      child.type === 'taskList'
    ) {
      parts.push(prefixLines(rendered, indent));
    } else {
      parts.push('\n' + prefixLines(rendered, indent));
    }
  });

  return parts.join('\n');
}

function serializeTable(node: JSONContent): string {
  const rows = node.content ?? [];
  if (rows.length === 0) return '';

  const matrix: string[][] = [];
  const aligns: Array<string | null> = [];

  rows.forEach((row, rIdx) => {
    const cells = row.content ?? [];
    const rowCells: string[] = [];
    cells.forEach((cell, cIdx) => {
      const paragraphs = (cell.content ?? []).map((p) => serializeInline(p.content, true));
      rowCells.push(paragraphs.join('<br>').trim());
      if (rIdx === 0) {
        const pAlign = cell.content?.[0]?.attrs?.textAlign ?? cell.attrs?.textAlign ?? null;
        aligns[cIdx] = pAlign;
      }
    });
    matrix.push(rowCells);
  });

  const colCount = Math.max(...matrix.map((r) => r.length));
  if (colCount === 0) return '';

  const normalized = matrix.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const colWidths = Array.from({ length: colCount }, (_, c) =>
    Math.max(3, ...normalized.map((r) => r[c].length))
  );

  const formatRow = (r: string[]) =>
    `| ${r.map((cell, c) => cell.padEnd(colWidths[c], ' ')).join(' | ')} |`;

  const separator = `| ${colWidths
    .map((w, c) => {
      const a = aligns[c];
      if (a === 'center') return `:${'-'.repeat(Math.max(1, w - 2))}:`;
      if (a === 'right') return `${'-'.repeat(Math.max(2, w - 1))}:`;
      if (a === 'left') return `:${'-'.repeat(Math.max(2, w - 1))}`;
      return '-'.repeat(w);
    })
    .join(' | ')} |`;

  const lines = [formatRow(normalized[0]), separator, ...normalized.slice(1).map(formatRow)];
  return lines.join('\n');
}

function serializeBlock(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph': {
      const text = serializeInline(node.content);
      const align = node.attrs?.textAlign;
      if (align && align !== 'left' && text.trim()) {
        return `<p align="${align}">${text}</p>`;
      }
      return text;
    }
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      const text = serializeInline(node.content);
      const align = node.attrs?.textAlign;
      if (align && align !== 'left' && text.trim()) {
        return `<h${level} align="${align}">${text}</h${level}>`;
      }
      return `${'#'.repeat(level)} ${text}`;
    }
    case 'bulletList': {
      return (node.content ?? []).map((item) => serializeListItem(item, '- ')).join('\n');
    }
    case 'orderedList': {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, idx) => serializeListItem(item, `${start + idx}. `))
        .join('\n');
    }
    case 'taskList': {
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked);
          return serializeListItem(item, checked ? '- [x] ' : '- [ ] ');
        })
        .join('\n');
    }
    case 'blockquote': {
      const inner = serializeBlocks(node.content);
      return prefixLines(inner, '> ');
    }
    case 'callout': {
      const cType = String(node.attrs?.calloutType ?? 'note').toUpperCase();
      const inner = serializeBlocks(node.content);
      if (!inner.trim()) return `> [!${cType}]`;
      return `> [!${cType}]\n${prefixLines(inner, '> ')}`;
    }
    case 'codeBlock': {
      const lang = String(node.attrs?.language ?? '').trim();
      const code = (node.content ?? []).map((c) => c.text ?? '').join('');
      const fence = getFence(code);
      const cleanCode = code.endsWith('\n') ? code.slice(0, -1) : code;
      return `${fence}${lang}\n${cleanCode}\n${fence}`;
    }
    case 'mathBlock': {
      const latex = String(node.attrs?.latex ?? '').trim();
      return `$$\n${latex}\n$$`;
    }
    case 'horizontalRule':
      return '---';
    case 'image':
      return serializeImageNode(node);
    case 'table':
      return serializeTable(node);
    default:
      if (node.content) return serializeBlocks(node.content);
      return '';
  }
}

function serializeBlocks(nodes: JSONContent[] | undefined): string {
  if (!nodes || nodes.length === 0) return '';
  const blocks: string[] = [];
  for (const node of nodes) {
    const rendered = serializeBlock(node);
    blocks.push(rendered);
  }
  // Drop trailing single empty paragraph when doc is empty
  if (blocks.length === 1 && blocks[0] === '') return '';
  return blocks.join('\n\n');
}

export function jsonToMarkdown(doc: JSONContent, rawFrontmatter: string | null = null): string {
  const body = serializeBlocks(doc.content).replace(/\n{3,}/g, '\n\n');
  const full = joinFrontmatter(rawFrontmatter, body);
  return full ? (full.endsWith('\n') ? full : `${full}\n`) : '';
}

// ============================================================================
// Document statistics & helpers
// ============================================================================

export function computeDocumentStats(markdown: string): DocumentStats {
  const { body } = splitFrontmatter(markdown);

  const codeBlocks = (body.match(/^(`{3,}|~{3,})/gm)?.length ?? 0) >> 1;
  const headings = body.match(/^#{1,6}\s+.+$/gm)?.length ?? 0;
  const tables = body.match(/^\|?[\s:]*-{3,}[\s:]*\|/gm)?.length ?? 0;

  // Strip syntax noise for accurate word/character counts
  const plain = body
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*\n?|```/g, ''))
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*(\[![A-Z]+\])?\s*/gm, '')
    .replace(/^[-*+]\s+(\[[ xX]\]\s+)?/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/[*_~`<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const words = plain ? plain.split(/\s+/).filter((w) => /[a-zA-Zа-яА-ЯёЁ0-9]/.test(w)).length : 0;
  const characters = plain.length;
  const charactersNoSpaces = plain.replace(/\s/g, '').length;
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^[-*_]{3,}$/.test(p)).length;

  return {
    words,
    characters,
    charactersNoSpaces,
    paragraphs,
    headings,
    codeBlocks,
    tables,
    readingMinutes: Math.max(words > 0 ? 1 : 0, Math.ceil(words / 210)),
    speakingMinutes: Math.max(words > 0 ? 1 : 0, Math.ceil(words / 135)),
  };
}

export function extractHeadingsFromMarkdown(markdown: string): Array<{ level: number; text: string; index: number }> {
  const { body } = splitFrontmatter(markdown);
  const lines = body.split('\n');
  const results: Array<{ level: number; text: string; index: number }> = [];
  let inFence = false;
  let idx = 0;

  for (const line of lines) {
    if (/^(`{3,}|~{3,})/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (match) {
      results.push({
        level: match[1].length,
        text: match[2].replace(/[*_`~]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'),
        index: idx++,
      });
    }
  }
  return results;
}
