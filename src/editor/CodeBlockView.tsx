import { useEffect, useId, useState } from 'react';
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Check, Code2, Columns2, Copy, Eye, GitBranch } from 'lucide-react';

const LANGUAGES = [
  { value: '', label: 'Текст' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'scss', label: 'SCSS' },
  { value: 'json', label: 'JSON' },
  { value: 'yaml', label: 'YAML' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'sql', label: 'SQL' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'mermaid', label: 'Mermaid (схема)' },
  { value: 'rust', label: 'Rust' },
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' },
  { value: 'csharp', label: 'C#' },
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'php', label: 'PHP' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'swift', label: 'Swift' },
  { value: 'xml', label: 'XML' },
  { value: 'diff', label: 'Diff' },
  { value: 'ini', label: 'INI / TOML' },
];

type MermaidMode = 'preview' | 'split' | 'code';

let mermaidCounter = 0;

function useDocumentTheme(): string {
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'light'
  );
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.getAttribute('data-theme') || 'light');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);
  return theme;
}

export function CodeBlockView({ node, updateAttributes, editor }: NodeViewProps) {
  const language = String(node.attrs.language ?? '').toLowerCase();
  const isMermaid = language === 'mermaid';
  const codeText = node.textContent;
  const [copied, setCopied] = useState(false);
  const [mermaidMode, setMermaidMode] = useState<MermaidMode>('preview');
  const [svg, setSvg] = useState<string>('');
  const [mermaidError, setMermaidError] = useState<string | null>(null);
  const rawId = useId();
  const theme = useDocumentTheme();
  const isEditable = editor.isEditable;

  useEffect(() => {
    if (!isMermaid) return;
    let cancelled = false;
    const trimmed = codeText.trim();
    if (!trimmed) {
      setSvg('');
      setMermaidError(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const mermaidModule = await import('mermaid');
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          fontSize: 15,
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            nodeSpacing: 34,
            rankSpacing: 46,
            padding: 14,
            curve: 'basis',
          },
          theme: theme === 'dark' ? 'dark' : 'base',
          themeVariables:
            theme === 'dark'
              ? {
                  primaryColor: '#233445',
                  primaryTextColor: '#E4EAF0',
                  primaryBorderColor: '#6CB4DC',
                  lineColor: '#8B99A8',
                  secondaryColor: '#1B2530',
                  tertiaryColor: '#151C24',
                  fontFamily: 'IBM Plex Sans, sans-serif',
                }
              : theme === 'paper'
                ? {
                    primaryColor: '#EAE4D7',
                    primaryTextColor: '#26231F',
                    primaryBorderColor: '#3B5B53',
                    lineColor: '#6A645B',
                    secondaryColor: '#F4F0E6',
                    tertiaryColor: '#F9F7F2',
                    fontFamily: 'IBM Plex Sans, sans-serif',
                  }
                : {
                    primaryColor: '#EBF2F7',
                    primaryTextColor: '#18202A',
                    primaryBorderColor: '#1B4965',
                    lineColor: '#566373',
                    secondaryColor: '#F5F7FA',
                    tertiaryColor: '#FFFFFF',
                    fontFamily: 'IBM Plex Sans, sans-serif',
                  },
        });

        const safeId = `mmd_${rawId.replace(/[^a-zA-Z0-9]/g, '')}_${++mermaidCounter}`;
        const result = await mermaid.render(safeId, trimmed);
        if (!cancelled) {
          setSvg(result.svg);
          setMermaidError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Ошибка синтаксиса Mermaid';
          setMermaidError(msg.split('\n')[0]);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [codeText, isMermaid, rawId, theme]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const langOptionExists = LANGUAGES.some((l) => l.value === language);
  const showCode = !isMermaid || (isEditable && mermaidMode !== 'preview');
  const showPreview = isMermaid && (!isEditable || mermaidMode !== 'code');

  return (
    <NodeViewWrapper className={`code-block-card ${isMermaid ? 'is-mermaid' : ''}`}>
      <div className="code-block-toolbar no-export" contentEditable={false}>
        <div className="code-block-left">
          {isMermaid && <GitBranch size={13} className="mermaid-badge-icon" />}
          {isEditable ? (
            <select
              className="code-lang-select"
              aria-label="Язык программирования"
              value={language}
              onChange={(e) => updateAttributes({ language: e.target.value || null })}
            >
              {!langOptionExists && language && <option value={language}>{language}</option>}
              {LANGUAGES.map((l) => (
                <option key={l.value || 'plain'} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="code-lang-label">
              {LANGUAGES.find((l) => l.value === language)?.label || language || 'Текст'}
            </span>
          )}
        </div>

        <div className="code-block-right">
          {isMermaid && isEditable && (
            <div className="mermaid-mode-group" role="group" aria-label="Режим диаграммы">
              <button
                type="button"
                className={mermaidMode === 'preview' ? 'is-active' : ''}
                onClick={() => setMermaidMode('preview')}
                title="Только схема"
              >
                <Eye size={12} />
                <span>Схема</span>
              </button>
              <button
                type="button"
                className={mermaidMode === 'split' ? 'is-active' : ''}
                onClick={() => setMermaidMode('split')}
                title="Код и схема"
              >
                <Columns2 size={12} />
              </button>
              <button
                type="button"
                className={mermaidMode === 'code' ? 'is-active' : ''}
                onClick={() => setMermaidMode('code')}
                title="Редактировать код"
              >
                <Code2 size={12} />
                <span>Код</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className={`code-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
            title="Копировать код"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Скопировано' : 'Копировать'}</span>
          </button>
        </div>
      </div>

      <div className={`code-block-body ${isMermaid && mermaidMode === 'split' && isEditable ? 'is-split' : ''}`}>
        <pre className={showCode ? '' : 'is-hidden'}>
          <NodeViewContent as="code" />
        </pre>

        {showPreview && (
          <div className="mermaid-preview-pane" contentEditable={false}>
            {mermaidError ? (
              <div className="mermaid-error">
                <strong>Не удалось построить схему:</strong> {mermaidError}
              </div>
            ) : svg ? (
              <div
                className="mermaid-svg-host"
                dangerouslySetInnerHTML={{ __html: svg }}
                onDoubleClick={() => isEditable && setMermaidMode('split')}
              />
            ) : (
              <div className="mermaid-placeholder">Введите описание диаграммы Mermaid...</div>
            )}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
