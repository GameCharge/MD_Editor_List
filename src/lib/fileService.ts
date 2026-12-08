import type { FileTreeNode } from '../types';

// Minimal TypeScript declarations for File System Access API (Chrome/Edge)
interface FsaFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{ write: (data: string | Blob) => Promise<void>; close: () => Promise<void> }>;
}

interface FsaDirectoryHandle {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<FsaFileHandle | FsaDirectoryHandle>;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<FsaFileHandle>;
}

interface WindowWithFsa extends Window {
  showOpenFilePicker?: (opts?: unknown) => Promise<FsaFileHandle[]>;
  showSaveFilePicker?: (opts?: unknown) => Promise<FsaFileHandle>;
  showDirectoryPicker?: (opts?: unknown) => Promise<FsaDirectoryHandle>;
}

const fileHandles = new Map<string, FsaFileHandle>();
const dirHandles = new Map<string, FsaDirectoryHandle>();
let handleCounter = 1;

function nextHandleId(prefix: string): string {
  return `${prefix}_${Date.now()}_${handleCounter++}`;
}

const MD_EXT_RE = /\.(md|markdown|mdown|mkd|mdx|txt)$/i;
const IGNORED_DIRS = new Set(['node_modules', '.git', '.svn', 'dist', 'build', '.next', '.vite', '__pycache__']);

export function isMarkdownFileName(name: string): boolean {
  return MD_EXT_RE.test(name);
}

export function ensureMdExtension(name: string): string {
  const clean = name.trim() || 'Новый документ';
  return /\.[a-z0-9]+$/i.test(clean) ? clean : `${clean}.md`;
}

export function isElectronEnv(): boolean {
  return Boolean(window.electronAPI?.isElectron);
}

export function hasFileSystemAccess(): boolean {
  const w = window as WindowWithFsa;
  return typeof w.showOpenFilePicker === 'function';
}

export interface OpenedFileResult {
  name: string;
  content: string;
  filePath?: string;
  handleId?: string;
}

export interface OpenedFolderResult {
  name: string;
  path: string;
  handleId?: string;
  tree: FileTreeNode[];
}

export async function openMarkdownFile(): Promise<OpenedFileResult | null> {
  if (window.electronAPI?.isElectron) {
    const res = await window.electronAPI.openFileDialog();
    if (!res) return null;
    return { name: res.name, content: res.content, filePath: res.filePath };
  }

  const w = window as WindowWithFsa;
  if (w.showOpenFilePicker) {
    try {
      const [handle] = await w.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Файлы Markdown',
            accept: { 'text/markdown': ['.md', '.markdown', '.mdx', '.mkd', '.txt'] },
          },
        ],
      });
      if (!handle) return null;
      const file = await handle.getFile();
      const content = await file.text();
      const handleId = nextHandleId('file');
      fileHandles.set(handleId, handle);
      return { name: file.name, content, handleId };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return null;
      // Fall through to classic file input
    }
  }

  return openFileViaInput();
}

function openFileViaInput(): Promise<OpenedFileResult | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mdown,.mkd,.mdx,.txt,text/markdown,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const content = await file.text();
      resolve({ name: file.name, content });
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

async function readDirectoryTree(
  dir: FsaDirectoryHandle,
  basePath: string,
  depth = 0
): Promise<FileTreeNode[]> {
  if (depth > 5) return [];
  const folders: FileTreeNode[] = [];
  const files: FileTreeNode[] = [];

  for await (const entry of dir.values()) {
    if (entry.kind === 'directory') {
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = `${basePath}/${entry.name}`;
      const children = await readDirectoryTree(entry, fullPath, depth + 1);
      if (children.length > 0) {
        const hId = nextHandleId('dir');
        dirHandles.set(hId, entry);
        folders.push({
          name: entry.name,
          path: fullPath,
          kind: 'directory',
          children,
          handleId: hId,
        });
      }
    } else if (isMarkdownFileName(entry.name)) {
      const hId = nextHandleId('file');
      fileHandles.set(hId, entry);
      files.push({
        name: entry.name,
        path: `${basePath}/${entry.name}`,
        kind: 'file',
        handleId: hId,
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  files.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return [...folders, ...files];
}

export async function openMarkdownFolder(): Promise<OpenedFolderResult | null> {
  if (window.electronAPI?.isElectron) {
    const res = await window.electronAPI.openFolderDialog();
    if (!res) return null;
    return { name: res.name, path: res.folderPath, tree: res.tree };
  }

  const w = window as WindowWithFsa;
  if (w.showDirectoryPicker) {
    try {
      const dir = await w.showDirectoryPicker({ mode: 'readwrite' });
      const handleId = nextHandleId('dir');
      dirHandles.set(handleId, dir);
      const tree = await readDirectoryTree(dir, dir.name);
      return { name: dir.name, path: dir.name, handleId, tree };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return null;
      try {
        const dir = await w.showDirectoryPicker({ mode: 'read' });
        const handleId = nextHandleId('dir');
        dirHandles.set(handleId, dir);
        const tree = await readDirectoryTree(dir, dir.name);
        return { name: dir.name, path: dir.name, handleId, tree };
      } catch {
        return null;
      }
    }
  }

  throw new Error('Открытие папок поддерживается в Chrome, Edge или десктоп-версии (Electron).');
}

export async function refreshFolderTree(folder: {
  path: string;
  handleId?: string;
}): Promise<FileTreeNode[]> {
  if (window.electronAPI?.isElectron) {
    return window.electronAPI.refreshFolder(folder.path);
  }
  if (folder.handleId) {
    const dir = dirHandles.get(folder.handleId);
    if (dir) {
      return readDirectoryTree(dir, dir.name);
    }
  }
  return [];
}

export async function readTreeFile(node: FileTreeNode): Promise<OpenedFileResult> {
  if (window.electronAPI?.isElectron) {
    const res = await window.electronAPI.readFile(node.path);
    return { name: res.name, content: res.content, filePath: res.filePath };
  }
  if (node.handleId) {
    const handle = fileHandles.get(node.handleId);
    if (handle) {
      const file = await handle.getFile();
      const content = await file.text();
      return { name: file.name, content, handleId: node.handleId };
    }
  }
  throw new Error('Не удалось прочитать файл — откройте папку заново.');
}

export async function saveMarkdownFile(params: {
  title: string;
  content: string;
  filePath?: string;
  handleId?: string;
  forceSaveAs?: boolean;
}): Promise<{ name: string; filePath?: string; handleId?: string; method: 'disk' | 'download' } | null> {
  const fileName = ensureMdExtension(params.title);

  // Electron native save
  if (window.electronAPI?.isElectron) {
    if (params.filePath && !params.forceSaveAs) {
      await window.electronAPI.writeFile(params.filePath, params.content);
      return { name: fileName, filePath: params.filePath, method: 'disk' };
    }
    const saved = await window.electronAPI.saveFileDialog(fileName, params.content);
    if (!saved) return null;
    return { name: saved.name, filePath: saved.filePath, method: 'disk' };
  }

  // Existing FileSystemFileHandle
  if (params.handleId && !params.forceSaveAs) {
    const handle = fileHandles.get(params.handleId);
    if (handle) {
      const writable = await handle.createWritable();
      await writable.write(params.content);
      await writable.close();
      return { name: handle.name, handleId: params.handleId, method: 'disk' };
    }
  }

  // File System Access API Save Picker
  const w = window as WindowWithFsa;
  if (w.showSaveFilePicker) {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'Файл Markdown',
            accept: { 'text/markdown': ['.md', '.markdown'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(params.content);
      await writable.close();
      const handleId = nextHandleId('file');
      fileHandles.set(handleId, handle);
      return { name: handle.name, handleId, method: 'disk' };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return null;
    }
  }

  // Fallback browser download
  triggerDownload(new Blob([params.content], { type: 'text/markdown;charset=utf-8' }), fileName);
  return { name: fileName, method: 'download' };
}

export async function createFileInOpenedFolder(
  folder: { path: string; handleId?: string },
  rawFileName: string,
  content: string
): Promise<OpenedFileResult | null> {
  const fileName = ensureMdExtension(rawFileName);
  if (window.electronAPI?.isElectron) {
    const res = await window.electronAPI.createFileInFolder(folder.path, fileName, content);
    return { name: res.name, content, filePath: res.filePath };
  }
  if (folder.handleId) {
    const dir = dirHandles.get(folder.handleId);
    if (dir) {
      const fh = await dir.getFileHandle(fileName, { create: true });
      const writable = await fh.createWritable();
      await writable.write(content);
      await writable.close();
      const handleId = nextHandleId('file');
      fileHandles.set(handleId, fh);
      return { name: fileName, content, handleId };
    }
  }
  return null;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function saveBinaryFile(
  blob: Blob,
  filename: string,
  filterName: string,
  extension: string
): Promise<boolean> {
  if (window.electronAPI?.isElectron) {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    const base64 = btoa(binary);
    const saved = await window.electronAPI.saveBinaryDialog(
      filename,
      [{ name: filterName, extensions: [extension] }],
      base64
    );
    return Boolean(saved);
  }
  triggerDownload(blob, filename);
  return true;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    reader.readAsDataURL(file);
  });
}
