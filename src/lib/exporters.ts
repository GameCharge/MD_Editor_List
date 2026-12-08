import type { JSONContent } from '@tiptap/core';
import type { CalloutType, ThemeMode } from '../types';
import { markdownToHtml, splitFrontmatter } from './markdown';
import { saveBinaryFile } from './fileService';

const CALLOUT_LABELS: Record<CalloutType, { label: string; color: string; bg: string }> = {
  note: { label: 'Заметка', color: '#1B4965', bg: '#EDF4F8' },
  tip: { label: 'Совет', color: '#1F6B4E', bg: '#ECF6F1' },
  important: { label: 'Важно', color: '#5B3F8C', bg: '#F3EFFA' },
  warning: { label: 'Внимание', color: '#9A6310', bg: '#FBF5E8' },
  caution: { label: 'Осторожно', color: '#A32A29', bg: '#FBEFEF' },
};

function stripExt(name: string): string {
  return name.replace(/\.(md|markdown|mdown|mkd|mdx|txt)$/i, '') || 'document';
}

export async function exportAsMarkdown(title: string, markdown: string): Promise<boolean> {
  const filename = `${stripExt(title)}.md`;
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  return saveBinaryFile(blob, filename, 'Markdown', 'md');
}

export async function exportAsHtml(
  title: string,
  markdown: string,
  theme: ThemeMode,
  renderedElement?: HTMLElement | null
): Promise<boolean> {
  const baseName = stripExt(title);
  const { fields } = splitFrontmatter(markdown);
  const docTitle = fields.find((f) => f.key.toLowerCase() === 'title')?.value || baseName;

  // Prefer live rendered ProseMirror HTML (includes KaTeX & Mermaid SVGs!), stripped of editor chrome buttons
  let bodyHtml = '';
  if (renderedElement) {
    const clone = renderedElement.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-export, .code-block-toolbar, .image-resize-handle, .image-toolbar, .callout-switcher').forEach((el) => el.remove());
    clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    bodyHtml = clone.innerHTML;
  } else {
    bodyHtml = markdownToHtml(markdown);
  }

  const palette =
    theme === 'dark'
      ? { desk: '#12161B', paper: '#191F26', ink: '#E4EAF0', muted: '#8B99A8', border: '#2A3542', accent: '#6CB4DC', codeBg: '#12171D' }
      : theme === 'paper'
        ? { desk: '#EDEAE2', paper: '#F9F7F2', ink: '#26231F', muted: '#6A645B', border: '#DDD7CC', accent: '#3B5B53', codeBg: '#F1EDE4' }
        : { desk: '#E8ECEF', paper: '#FFFFFF', ink: '#18202A', muted: '#566373', border: '#D8DFE6', accent: '#1B4965', codeBg: '#F5F7FA' };

  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 20px;
      background: ${palette.desk};
      color: ${palette.ink};
      font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 16px;
      line-height: 1.68;
      -webkit-font-smoothing: antialiased;
    }
    article {
      max-width: 794px;
      margin: 0 auto;
      padding: 64px 72px;
      background: ${palette.paper};
      border: 1px solid ${palette.border};
      border-radius: 6px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 12px 32px rgba(15, 23, 42, 0.06);
    }
    h1, h2, h3, h4 { font-family: "Literata", Georgia, serif; font-weight: 600; line-height: 1.25; margin: 1.6em 0 0.55em; letter-spacing: -0.015em; }
    h1 { font-size: 2.15em; margin-top: 0; border-bottom: 1px solid ${palette.border}; padding-bottom: 0.35em; }
    h2 { font-size: 1.55em; }
    h3 { font-size: 1.24em; }
    p { margin: 0 0 1em; }
    a { color: ${palette.accent}; text-underline-offset: 3px; }
    code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 0.88em; background: ${palette.codeBg}; padding: 0.14em 0.4em; border-radius: 4px; }
    pre { background: ${palette.codeBg}; border: 1px solid ${palette.border}; border-radius: 6px; padding: 16px 20px; overflow-x: auto; margin: 1.2em 0; }
    pre code { background: transparent; padding: 0; font-size: 0.86em; line-height: 1.58; }
    blockquote { margin: 1.2em 0; padding: 0.25em 1.2em; border-left: 3px solid ${palette.accent}; color: ${palette.muted}; font-style: italic; }
    table { width: 100%; border-collapse: collapse; margin: 1.4em 0; font-size: 0.94em; }
    th, td { border: 1px solid ${palette.border}; padding: 10px 14px; text-align: left; vertical-align: top; }
    th { background: ${palette.codeBg}; font-weight: 600; }
    hr { border: none; border-top: 1px solid ${palette.border}; margin: 2em 0; }
    img { max-width: 100%; height: auto; border-radius: 4px; }
    mark { background: #fef08a; color: #18202a; padding: 0.05em 0.22em; border-radius: 3px; }
    ul[data-type="taskList"] { list-style: none; padding-left: 0; }
    ul[data-type="taskList"] li { display: flex; gap: 10px; align-items: flex-start; margin: 0.35em 0; }
    .callout-block, div[data-type="callout"] { margin: 1.2em 0; padding: 14px 18px; border-radius: 6px; border-left: 3.5px solid ${palette.accent}; background: ${palette.codeBg}; }
    @media (max-width: 640px) { article { padding: 32px 24px; } }
    @media print { body { background: #fff; padding: 0; } article { border: none; box-shadow: none; padding: 0; max-width: 100%; } }
  </style>
</head>
<body>
  <article>
    ${bodyHtml}
  </article>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  return saveBinaryFile(blob, `${baseName}.html`, 'HTML-документ', 'html');
}

export async function exportAsDocx(title: string, docJson: JSONContent): Promise<boolean> {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    HeadingLevel,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    UnderlineType,
    WidthType,
  } = docx;

  type ParagraphChild = InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>;
  type DocSectionChild = InstanceType<typeof Paragraph> | InstanceType<typeof Table>;

  const mapAlign = (align?: unknown) => {
    switch (align) {
      case 'center':
        return AlignmentType.CENTER;
      case 'right':
        return AlignmentType.RIGHT;
      case 'justify':
        return AlignmentType.JUSTIFIED;
      default:
        return AlignmentType.LEFT;
    }
  };

  const headingLevels = [
    HeadingLevel.HEADING_1,
    HeadingLevel.HEADING_2,
    HeadingLevel.HEADING_3,
    HeadingLevel.HEADING_4,
    HeadingLevel.HEADING_5,
    HeadingLevel.HEADING_6,
  ];

  const convertInline = (nodes?: JSONContent[]): ParagraphChild[] => {
    if (!nodes) return [];
    const runs: ParagraphChild[] = [];

    for (const node of nodes) {
      if (node.type === 'hardBreak') {
        runs.push(new TextRun({ break: 1 }));
        continue;
      }
      if (node.type === 'mathInline') {
        runs.push(
          new TextRun({
            text: String(node.attrs?.latex ?? ''),
            font: 'Cambria Math',
            italics: true,
          })
        );
        continue;
      }
      if (node.type !== 'text') continue;

      const text = node.text ?? '';
      const marks = node.marks ?? [];
      const bold = marks.some((m) => m.type === 'bold');
      const italics = marks.some((m) => m.type === 'italic');
      const strike = marks.some((m) => m.type === 'strike');
      const underline = marks.some((m) => m.type === 'underline');
      const isCode = marks.some((m) => m.type === 'code');
      const subScript = marks.some((m) => m.type === 'subscript');
      const superScript = marks.some((m) => m.type === 'superscript');
      const highlightMark = marks.find((m) => m.type === 'highlight');
      const colorMark = marks.find((m) => m.type === 'textStyle' && m.attrs?.color);
      const linkMark = marks.find((m) => m.type === 'link' && m.attrs?.href);

      const rawColor = colorMark?.attrs?.color ? String(colorMark.attrs.color).replace('#', '') : undefined;
      const validHex = rawColor && /^[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : undefined;

      const run = new TextRun({
        text,
        bold,
        italics,
        strike,
        subScript,
        superScript,
        underline: underline || linkMark ? { type: UnderlineType.SINGLE } : undefined,
        color: linkMark ? '1B4965' : validHex,
        font: isCode ? 'Consolas' : 'Calibri',
        size: isCode ? 20 : 22,
        shading: isCode
          ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' }
          : highlightMark
            ? { type: ShadingType.CLEAR, color: 'auto', fill: 'FEF08A' }
            : undefined,
      });

      if (linkMark) {
        runs.push(
          new ExternalHyperlink({
            link: String(linkMark.attrs?.href),
            children: [run],
          })
        );
      } else {
        runs.push(run);
      }
    }
    return runs;
  };

  const convertBlocks = (nodes?: JSONContent[], listDepth = 0): DocSectionChild[] => {
    if (!nodes) return [];
    const out: DocSectionChild[] = [];

    for (const node of nodes) {
      switch (node.type) {
        case 'heading': {
          const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
          out.push(
            new Paragraph({
              heading: headingLevels[level - 1],
              alignment: mapAlign(node.attrs?.textAlign),
              spacing: { before: level === 1 ? 120 : 260, after: 120 },
              children: convertInline(node.content),
            })
          );
          break;
        }
        case 'paragraph': {
          out.push(
            new Paragraph({
              alignment: mapAlign(node.attrs?.textAlign),
              spacing: { after: 140, line: 310 },
              children: convertInline(node.content),
            })
          );
          break;
        }
        case 'bulletList': {
          for (const item of node.content ?? []) {
            for (const child of item.content ?? []) {
              if (child.type === 'paragraph') {
                out.push(
                  new Paragraph({
                    bullet: { level: Math.min(4, listDepth) },
                    spacing: { after: 70, line: 290 },
                    children: convertInline(child.content),
                  })
                );
              } else {
                out.push(...convertBlocks([child], listDepth + 1));
              }
            }
          }
          break;
        }
        case 'orderedList': {
          const start = Number(node.attrs?.start ?? 1);
          (node.content ?? []).forEach((item, idx) => {
            (item.content ?? []).forEach((child, cIdx) => {
              if (child.type === 'paragraph') {
                const prefix = cIdx === 0 ? `${start + idx}. ` : '';
                out.push(
                  new Paragraph({
                    indent: { left: 420 * (listDepth + 1), hanging: 260 },
                    spacing: { after: 70, line: 290 },
                    children: [
                      ...(prefix ? [new TextRun({ text: prefix, bold: true, font: 'Calibri', size: 22 })] : []),
                      ...convertInline(child.content),
                    ],
                  })
                );
              } else {
                out.push(...convertBlocks([child], listDepth + 1));
              }
            });
          });
          break;
        }
        case 'taskList': {
          for (const item of node.content ?? []) {
            const checked = Boolean(item.attrs?.checked);
            for (const child of item.content ?? []) {
              if (child.type === 'paragraph') {
                out.push(
                  new Paragraph({
                    indent: { left: 360 * (listDepth + 1), hanging: 240 },
                    spacing: { after: 70, line: 290 },
                    children: [
                      new TextRun({ text: checked ? '☑ ' : '☐ ', font: 'Segoe UI Symbol', size: 22 }),
                      ...convertInline(child.content),
                    ],
                  })
                );
              } else {
                out.push(...convertBlocks([child], listDepth + 1));
              }
            }
          }
          break;
        }
        case 'blockquote': {
          for (const child of node.content ?? []) {
            if (child.type === 'paragraph') {
              out.push(
                new Paragraph({
                  indent: { left: 420 },
                  spacing: { before: 80, after: 100, line: 300 },
                  border: {
                    left: { style: BorderStyle.SINGLE, size: 18, color: '1B4965', space: 12 },
                  },
                  children: convertInline(child.content),
                })
              );
            } else {
              out.push(...convertBlocks([child], listDepth));
            }
          }
          break;
        }
        case 'callout': {
          const cType = (node.attrs?.calloutType as CalloutType) || 'note';
          const meta = CALLOUT_LABELS[cType] ?? CALLOUT_LABELS.note;
          const borderHex = meta.color.replace('#', '');
          const bgHex = meta.bg.replace('#', '');
          out.push(
            new Paragraph({
              spacing: { before: 140, after: 40 },
              indent: { left: 180, right: 180 },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: bgHex },
              border: {
                left: { style: BorderStyle.SINGLE, size: 22, color: borderHex, space: 12 },
              },
              children: [
                new TextRun({ text: meta.label, bold: true, color: borderHex, font: 'Calibri', size: 21 }),
              ],
            })
          );
          for (const child of node.content ?? []) {
            if (child.type === 'paragraph') {
              out.push(
                new Paragraph({
                  spacing: { after: 120, line: 290 },
                  indent: { left: 180, right: 180 },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: bgHex },
                  border: {
                    left: { style: BorderStyle.SINGLE, size: 22, color: borderHex, space: 12 },
                  },
                  children: convertInline(child.content),
                })
              );
            }
          }
          break;
        }
        case 'codeBlock': {
          const code = (node.content ?? []).map((c) => c.text ?? '').join('');
          const lines = code.split('\n');
          out.push(
            new Paragraph({
              spacing: { before: 120, after: 140, line: 260 },
              indent: { left: 180, right: 180 },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F4F6F8' },
              border: {
                left: { style: BorderStyle.SINGLE, size: 10, color: 'CBD5E1', space: 10 },
              },
              children: lines.flatMap((line, i) => [
                ...(i > 0 ? [new TextRun({ break: 1 })] : []),
                new TextRun({ text: line || ' ', font: 'Consolas', size: 19, color: '1E293B' }),
              ]),
            })
          );
          break;
        }
        case 'mathBlock': {
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 140, after: 140 },
              children: [
                new TextRun({
                  text: String(node.attrs?.latex ?? ''),
                  font: 'Cambria Math',
                  italics: true,
                  size: 24,
                }),
              ],
            })
          );
          break;
        }
        case 'horizontalRule': {
          out.push(
            new Paragraph({
              spacing: { before: 160, after: 160 },
              border: {
                bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 1 },
              },
              children: [],
            })
          );
          break;
        }
        case 'table': {
          const rows = (node.content ?? []).map((row, rIdx) => {
            const cells = (row.content ?? []).map((cell) => {
              const isHeader = cell.type === 'tableHeader' || rIdx === 0;
              return new TableCell({
                shading: isHeader
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: 'EEF2F6' }
                  : undefined,
                margins: { top: 90, bottom: 90, left: 130, right: 130 },
                children: (cell.content ?? []).map(
                  (p) =>
                    new Paragraph({
                      alignment: mapAlign(p.attrs?.textAlign ?? cell.attrs?.textAlign),
                      children: convertInline(p.content).map((child) =>
                        isHeader && child instanceof TextRun ? child : child
                      ),
                    })
                ),
              });
            });
            return new TableRow({
              tableHeader: rIdx === 0,
              children: cells,
            });
          });
          if (rows.length > 0) {
            out.push(
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows,
              })
            );
            out.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
          }
          break;
        }
      }
    }
    return out;
  };

  const document = new Document({
    title: stripExt(title),
    creator: 'Лист',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 }, // ~2cm
          },
        },
        children: convertBlocks(docJson.content),
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  return saveBinaryFile(blob, `${stripExt(title)}.docx`, 'Документ Word', 'docx');
}

export async function copyRichHtml(markdown: string, renderedElement?: HTMLElement | null): Promise<void> {
  const html = renderedElement ? renderedElement.innerHTML : markdownToHtml(markdown);
  try {
    if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      const htmlBlob = new Blob([html], { type: 'text/html' });
      const textBlob = new Blob([renderedElement?.innerText || markdown], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
      ]);
      return;
    }
  } catch {
    // fallback below
  }
  await navigator.clipboard.writeText(html);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
