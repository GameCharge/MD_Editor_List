const { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const MD_EXT_RE = /\.(md|markdown|mdown|mkd|mdx|txt)$/i;
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.svn',
  'dist',
  'build',
  '.next',
  '.vite',
  '__pycache__',
]);

app.setAppUserModelId('app.listmd.editor');

let mainWindow = null;
let pendingFilePath = extractFileFromArgv(process.argv);

function extractFileFromArgv(argv) {
  const args = argv.slice(app.isPackaged ? 1 : 2);
  for (const raw of args) {
    if (!raw || raw.startsWith('-')) continue;
    const cleaned = raw.replace(/^["']|["']$/g, '');
    if (!cleaned || cleaned === '.') continue;
    try {
      const resolved = path.resolve(cleaned);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile() && MD_EXT_RE.test(resolved)) {
        return resolved;
      }
    } catch {
      // ignore invalid path argument
    }
  }
  return null;
}

function readMarkdownPayload(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  return {
    filePath,
    name: path.basename(filePath),
    content,
  };
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadWindowState() {
  const fallback = { width: 1340, height: 860, isMaximized: false };
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const parsed = JSON.parse(raw);
    const width = Math.max(780, Math.min(4000, Number(parsed.width) || fallback.width));
    const height = Math.max(540, Math.min(2600, Number(parsed.height) || fallback.height));
    const state = { width, height, isMaximized: Boolean(parsed.isMaximized) };

    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      const display = screen.getDisplayMatching({ x: parsed.x, y: parsed.y, width, height });
      const area = display.workArea;
      const inBounds =
        parsed.x < area.x + area.width - 80 &&
        parsed.x + width > area.x + 80 &&
        parsed.y >= area.y - 20 &&
        parsed.y < area.y + area.height - 60;
      if (inBounds) {
        state.x = parsed.x;
        state.y = parsed.y;
      }
    }
    return state;
  } catch {
    return fallback;
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized,
      }),
      'utf8'
    );
  } catch {
    // ignore storage failures
  }
}

function resolveAppIcon() {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(process.resourcesPath || '', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return undefined;
}

function scanFolder(dirPath, depth = 0) {
  if (depth > 5) return [];
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }

  const folders = [];
  const files = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const children = scanFolder(fullPath, depth + 1);
      if (children.length > 0) {
        folders.push({
          name: entry.name,
          path: fullPath,
          kind: 'directory',
          children,
        });
      }
    } else if (entry.isFile() && MD_EXT_RE.test(entry.name)) {
      files.push({
        name: entry.name,
        path: fullPath,
        kind: 'file',
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  files.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return [...folders, ...files];
}

// Single-instance lock so double-clicking another .md opens as a tab inside the running window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const file = extractFileFromArgv(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (file) {
        try {
          mainWindow.webContents.send('listmd:open-file', readMarkdownPayload(file));
        } catch {
          // ignore unreadable file
        }
      }
    } else if (file) {
      pendingFilePath = file;
    }
  });
}

function attachContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    const template = [];

    if (params.misspelledWord && params.dictionarySuggestions.length > 0) {
      for (const suggestion of params.dictionarySuggestions.slice(0, 5)) {
        template.push({
          label: suggestion,
          click: () => win.webContents.replaceMisspelling(suggestion),
        });
      }
      template.push({ type: 'separator' });
      template.push({
        label: 'Добавить в словарь',
        click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      });
      template.push({ type: 'separator' });
    }

    if (params.linkURL && /^https?:|^mailto:/i.test(params.linkURL)) {
      template.push({
        label: 'Открыть ссылку в браузере',
        click: () => shell.openExternal(params.linkURL),
      });
      template.push({ type: 'separator' });
    }

    if (params.isEditable) {
      template.push(
        { label: 'Отменить', role: 'undo', enabled: params.editFlags.canUndo },
        { label: 'Повторить', role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { label: 'Вырезать', role: 'cut', enabled: params.editFlags.canCut },
        { label: 'Копировать', role: 'copy', enabled: params.editFlags.canCopy },
        { label: 'Вставить', role: 'paste', enabled: params.editFlags.canPaste },
        { label: 'Вставить без форматирования', role: 'pasteAndMatchStyle', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: 'Выделить всё', role: 'selectAll', enabled: params.editFlags.canSelectAll }
      );
    } else if (params.selectionText) {
      template.push(
        { label: 'Копировать', role: 'copy' },
        { label: 'Выделить всё', role: 'selectAll' }
      );
    }

    if (template.length > 0) {
      Menu.buildFromTemplate(template).popup({ window: win });
    }
  });
}

function createWindow() {
  const winState = loadWindowState();

  mainWindow = new BrowserWindow({
    x: winState.x,
    y: winState.y,
    width: winState.width,
    height: winState.height,
    minWidth: 780,
    minHeight: 540,
    frame: false,
    icon: resolveAppIcon(),
    backgroundColor: '#e7ebef',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true,
    },
  });

  // Enable Russian + English native spellchecking
  try {
    mainWindow.webContents.session.setSpellCheckerLanguages(['ru', 'en-US']);
  } catch {
    // ignore unsupported locale error
  }

  // Keep chrome at 1:1 scale so Ctrl+wheel zooms only the document sheet
  mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  mainWindow.webContents.on('zoom-changed', () => {
    mainWindow?.webContents.setZoomLevel(0);
  });

  attachContextMenu(mainWindow);

  mainWindow.once('ready-to-show', () => {
    if (winState.isMaximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('listmd:maximize-change', true);
    saveWindowState(mainWindow);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('listmd:maximize-change', false);
    saveWindowState(mainWindow);
  });

  mainWindow.on('close', () => {
    saveWindowState(mainWindow);
  });

  // Open external links in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:/i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Prevent accidentally navigating the Electron shell away on dropped links/files
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl && url.startsWith(devUrl)) return;
    if (url.startsWith('file://') && url.endsWith('dist/index.html')) return;
    event.preventDefault();
    if (/^https?:|^mailto:/i.test(url)) {
      shell.openExternal(url);
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  // Remove unused default Chromium menu bar for clean native look & shortcuts
  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ============================================================================
// IPC Handlers
// ============================================================================

ipcMain.handle('listmd:get-initial-file', () => {
  if (!pendingFilePath) return null;
  const target = pendingFilePath;
  pendingFilePath = null;
  try {
    return readMarkdownPayload(target);
  } catch {
    return null;
  }
});

ipcMain.handle('listmd:open-file-dialog', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Открыть файл Markdown',
    properties: ['openFile'],
    filters: [
      { name: 'Файлы Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd', 'mdx', 'txt'] },
      { name: 'Все файлы', extensions: ['*'] },
    ],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return readMarkdownPayload(res.filePaths[0]);
});

ipcMain.handle('listmd:open-folder-dialog', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Открыть папку с документами',
    properties: ['openDirectory'],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  const folderPath = res.filePaths[0];
  return {
    folderPath,
    name: path.basename(folderPath),
    tree: scanFolder(folderPath),
  };
});

ipcMain.handle('listmd:refresh-folder', (_event, folderPath) => {
  return scanFolder(folderPath);
});

ipcMain.handle('listmd:read-file', (_event, filePath) => {
  return readMarkdownPayload(filePath);
});

ipcMain.handle('listmd:write-file', (_event, filePath, content) => {
  fs.writeFileSync(filePath, content, 'utf8');
  return { ok: true, filePath };
});

ipcMain.handle('listmd:save-file-dialog', async (_event, defaultName, content) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Сохранить документ',
    defaultPath: defaultName,
    filters: [
      { name: 'Markdown', extensions: ['md', 'markdown'] },
      { name: 'Текстовый файл', extensions: ['txt'] },
    ],
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, content, 'utf8');
  return { filePath: res.filePath, name: path.basename(res.filePath) };
});

ipcMain.handle('listmd:save-binary-dialog', async (_event, defaultName, filters, base64) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Экспорт документа',
    defaultPath: defaultName,
    filters,
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, Buffer.from(base64, 'base64'));
  return res.filePath;
});

ipcMain.handle('listmd:create-file-in-folder', (_event, folderPath, fileName, content) => {
  const safeName = path.basename(fileName);
  const fullPath = path.join(folderPath, safeName);
  if (fs.existsSync(fullPath)) {
    throw new Error(`Файл «${safeName}» уже существует`);
  }
  fs.writeFileSync(fullPath, content, 'utf8');
  return { filePath: fullPath, name: safeName };
});

ipcMain.handle('listmd:delete-file', async (_event, filePath) => {
  await shell.trashItem(filePath);
  return true;
});

ipcMain.handle('listmd:rename-file', (_event, oldPath, newName) => {
  const dir = path.dirname(oldPath);
  const safeName = path.basename(newName);
  const nextPath = path.join(dir, safeName);
  if (oldPath !== nextPath && fs.existsSync(nextPath)) {
    throw new Error(`Файл «${safeName}» уже существует`);
  }
  fs.renameSync(oldPath, nextPath);
  return { filePath: nextPath, name: safeName };
});

ipcMain.handle('listmd:show-in-explorer', (_event, filePath) => {
  shell.showItemInFolder(filePath);
});

ipcMain.on('listmd:win-minimize', () => mainWindow?.minimize());
ipcMain.on('listmd:win-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('listmd:win-close', () => mainWindow?.close());
ipcMain.handle('listmd:win-is-maximized', () => Boolean(mainWindow?.isMaximized()));
