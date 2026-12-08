const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file) || undefined;
      }
    } catch {
      // ignore
    }
    return file && typeof file.path === 'string' ? file.path : undefined;
  },
  openFileDialog: () => ipcRenderer.invoke('listmd:open-file-dialog'),
  openFolderDialog: () => ipcRenderer.invoke('listmd:open-folder-dialog'),
  refreshFolder: (folderPath) => ipcRenderer.invoke('listmd:refresh-folder', folderPath),
  readFile: (filePath) => ipcRenderer.invoke('listmd:read-file', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('listmd:write-file', filePath, content),
  saveFileDialog: (defaultName, content) =>
    ipcRenderer.invoke('listmd:save-file-dialog', defaultName, content),
  saveBinaryDialog: (defaultName, filters, base64) =>
    ipcRenderer.invoke('listmd:save-binary-dialog', defaultName, filters, base64),
  createFileInFolder: (folderPath, fileName, content) =>
    ipcRenderer.invoke('listmd:create-file-in-folder', folderPath, fileName, content),
  deleteFile: (filePath) => ipcRenderer.invoke('listmd:delete-file', filePath),
  renameFile: (oldPath, newName) => ipcRenderer.invoke('listmd:rename-file', oldPath, newName),
  showInExplorer: (filePath) => ipcRenderer.invoke('listmd:show-in-explorer', filePath),
  getInitialFile: () => ipcRenderer.invoke('listmd:get-initial-file'),
  onOpenExternalFile: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('listmd:open-file', handler);
    return () => ipcRenderer.removeListener('listmd:open-file', handler);
  },
  windowMinimize: () => ipcRenderer.send('listmd:win-minimize'),
  windowMaximize: () => ipcRenderer.send('listmd:win-maximize'),
  windowClose: () => ipcRenderer.send('listmd:win-close'),
  isMaximized: () => ipcRenderer.invoke('listmd:win-is-maximized'),
  onMaximizeChange: (callback) => {
    const handler = (_event, isMax) => callback(isMax);
    ipcRenderer.on('listmd:maximize-change', handler);
    return () => ipcRenderer.removeListener('listmd:maximize-change', handler);
  },
});
