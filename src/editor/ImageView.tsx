import { useRef, useState } from 'react';
import Image from '@tiptap/extension-image';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, Maximize2, Trash2 } from 'lucide-react';

function ImageNodeView({ node, updateAttributes, deleteNode, selected, editor }: NodeViewProps) {
  const src = String(node.attrs.src ?? '');
  const alt = String(node.attrs.alt ?? '');
  const title = node.attrs.title ? String(node.attrs.title) : '';
  const width = node.attrs.width ? String(node.attrs.width) : undefined;
  const align = String(node.attrs.align || 'center');
  const isEditable = editor.isEditable;

  const imgRef = useRef<HTMLImageElement>(null);
  const [resizing, setResizing] = useState(false);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const img = imgRef.current;
    if (!img) return;
    const startX = e.clientX;
    const startW = img.getBoundingClientRect().width;
    setResizing(true);

    const onMove = (ev: MouseEvent) => {
      const next = Math.max(120, Math.round(startW + (ev.clientX - startX)));
      updateAttributes({ width: `${next}px` });
    };
    const onUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const openLightbox = () => {
    window.dispatchEvent(new CustomEvent('listmd:open-lightbox', { detail: { src, alt } }));
  };

  return (
    <NodeViewWrapper
      className={`doc-image-figure align-${align} ${selected ? 'is-selected' : ''} ${resizing ? 'is-resizing' : ''}`}
      contentEditable={false}
    >
      <div className="doc-image-frame" style={width ? { width } : undefined}>
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          title={title || alt}
          draggable={false}
          onDoubleClick={openLightbox}
        />

        {isEditable && (
          <>
            <div className="image-toolbar no-export">
              <button
                type="button"
                className={align === 'left' ? 'is-active' : ''}
                onClick={() => updateAttributes({ align: 'left' })}
                title="По левому краю"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                className={align === 'center' ? 'is-active' : ''}
                onClick={() => updateAttributes({ align: 'center' })}
                title="По центру"
              >
                <AlignCenter size={13} />
              </button>
              <button
                type="button"
                className={align === 'right' ? 'is-active' : ''}
                onClick={() => updateAttributes({ align: 'right' })}
                title="По правому краю"
              >
                <AlignRight size={13} />
              </button>
              <span className="image-toolbar-sep" />
              {['50%', '75%', '100%'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={width === preset || (!width && preset === '100%') ? 'is-active' : ''}
                  onClick={() => updateAttributes({ width: preset === '100%' ? null : preset })}
                  title={`Ширина ${preset}`}
                >
                  {preset}
                </button>
              ))}
              <span className="image-toolbar-sep" />
              <button type="button" onClick={openLightbox} title="Увеличить">
                <Maximize2 size={13} />
              </button>
              <button type="button" className="danger" onClick={deleteNode} title="Удалить">
                <Trash2 size={13} />
              </button>
            </div>
            <div
              className="image-resize-handle no-export"
              onMouseDown={startResize}
              title="Потяните, чтобы изменить размер"
            />
          </>
        )}
      </div>

      {alt && <figcaption className="doc-image-caption">{alt}</figcaption>}
    </NodeViewWrapper>
  );
}

export const CustomImageExtension = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.getAttribute('width') || el.style.width || null,
        renderHTML: (attrs) => (attrs.width ? { width: attrs.width } : {}),
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
        renderHTML: (attrs) => ({ 'data-align': attrs.align || 'center' }),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});
