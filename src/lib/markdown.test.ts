import { describe, expect, it } from 'vitest';
import {
  computeDocumentStats,
  joinFrontmatter,
  jsonToMarkdown,
  markdownToHtml,
  sanitizeHtmlFragment,
  serializeFrontmatter,
  splitFrontmatter,
} from './markdown';

describe('frontmatter handling', () => {
  it('splits and rejoins YAML frontmatter cleanly', () => {
    const src = '---\ntitle: "Спецификация"\nauthor: Алексей\ntags: [дизайн, docs]\n---\n\n# Заголовок\n\nТекст.\n';
    const parsed = splitFrontmatter(src);
    expect(parsed.raw).toContain('title: "Спецификация"');
    expect(parsed.fields).toEqual([
      { key: 'title', value: 'Спецификация' },
      { key: 'author', value: 'Алексей' },
      { key: 'tags', value: '[дизайн, docs]' },
    ]);
    expect(parsed.body).toBe('# Заголовок\n\nТекст.\n');
    expect(joinFrontmatter(parsed.raw, parsed.body)).toBe(src);
  });

  it('serializes frontmatter escaping special characters', () => {
    const yaml = serializeFrontmatter([
      { key: 'title', value: 'Лист: редактор Markdown' },
      { key: 'tags', value: '[md, word]' },
    ]);
    expect(yaml).toBe('title: "Лист: редактор Markdown"\ntags: [md, word]');
  });
});

describe('markdownToHtml', () => {
  it('parses GitHub callouts', () => {
    const html = markdownToHtml('> [!TIP]\n> Нажмите **Ctrl+S** для сохранения.');
    expect(html).toContain('data-type="callout"');
    expect(html).toContain('data-callout-type="tip"');
    expect(html).toContain('<strong>Ctrl+S</strong>');
    expect(html).not.toContain('[!TIP]');
  });

  it('parses GFM task lists into TipTap markup', () => {
    const html = markdownToHtml('- [ ] Сделать макет\n- [x] Проверить типографику');
    expect(html).toContain('data-type="taskList"');
    expect(html).toContain('data-type="taskItem" data-checked="false"');
    expect(html).toContain('data-type="taskItem" data-checked="true"');
  });

  it('parses inline and block KaTeX math without mangling currency', () => {
    const html = markdownToHtml('Цена $10 и формула $E = mc^2$.\n\n$$\n\\int_0^1 x^2 dx\n$$');
    expect(html).toContain('data-type="math-inline" data-latex="E = mc^2"');
    expect(html).toContain('data-type="math-block" data-latex="\\int_0^1 x^2 dx"');
    expect(html).toContain('Цена $10');
  });

  it('sanitizes dangerous script tags and event handlers', () => {
    const clean = sanitizeHtmlFragment('<p onclick="alert(1)">ok</p><script>evil()</script><a href="javascript:x()">bad</a>');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>ok</p>');
  });
});

describe('jsonToMarkdown', () => {
  it('serializes headings, inline marks, callouts, math, code blocks, and aligned tables', () => {
    const md = jsonToMarkdown({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Привет' }] },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Обычный ' },
            { type: 'text', text: 'жирный', marks: [{ type: 'bold' }] },
            { type: 'text', text: ', ' },
            { type: 'text', text: 'код `x`', marks: [{ type: 'code' }] },
            { type: 'text', text: ' и ' },
            { type: 'mathInline', attrs: { latex: 'a^2+b^2=c^2' } },
          ],
        },
        {
          type: 'callout',
          attrs: { calloutType: 'warning' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Осторожно!' }] }],
        },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: true },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Готово' }] }],
            },
          ],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Имя' }] }] },
                {
                  type: 'tableHeader',
                  content: [{ type: 'paragraph', attrs: { textAlign: 'right' }, content: [{ type: 'text', text: 'Сумма' }] }],
                },
              ],
            },
            {
              type: 'tableRow',
              content: [
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Лист' }] }] },
                { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '100' }] }] },
              ],
            },
          ],
        },
        {
          type: 'codeBlock',
          attrs: { language: 'md' },
          content: [{ type: 'text', text: '```ts\nconst x = 1;\n```' }],
        },
      ],
    });

    expect(md).toContain('# Привет');
    expect(md).toContain('Обычный **жирный**, `` код `x` `` и $a^2+b^2=c^2$');
    expect(md).toContain('> [!WARNING]\n> Осторожно!');
    expect(md).toContain('- [x] Готово');
    expect(md).toContain('| ---- | ----: |');
    expect(md).toContain('````md\n```ts\nconst x = 1;\n```\n````');
  });
  it('merges bold wrapping around inline code without splitting markers', () => {
    const md = jsonToMarkdown({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Word (', marks: [{ type: 'bold' }] },
            { type: 'text', text: '.docx', marks: [{ type: 'bold' }, { type: 'code' }] },
            { type: 'text', text: ')', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    });
    expect(md.trim()).toBe('**Word (`.docx`)**');
  });
});

describe('computeDocumentStats', () => {
  it('computes accurate Russian word count and structure metrics', () => {
    const stats = computeDocumentStats('# Заголовок\n\nОдин два три четыре.\n\n```js\nconst a = 1;\n```\n');
    expect(stats.headings).toBe(1);
    expect(stats.codeBlocks).toBe(1);
    expect(stats.words).toBeGreaterThanOrEqual(5);
    expect(stats.readingMinutes).toBe(1);
  });
});
