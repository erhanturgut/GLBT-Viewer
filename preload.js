/**
 * GLBT Viewer - Electron Preload Script
 * Securely exposes IPC functionality to the renderer process
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
    // Receive messages from main process
    onOpenFile: (callback) => {
        ipcRenderer.on('open-file', (event, filePath) => callback(filePath));
    },
    onAddFile: (callback) => {
        ipcRenderer.on('add-file', (event, filePath) => callback(filePath));
    },
    onClearScene: (callback) => {
        ipcRenderer.on('clear-scene', () => callback());
    },
    onSelectAll: (callback) => {
        ipcRenderer.on('select-all', () => callback());
    },
    onClearSelection: (callback) => {
        ipcRenderer.on('clear-selection', () => callback());
    },
    onGroupSelected: (callback) => {
        ipcRenderer.on('group-selected', () => callback());
    },
    onUngroupSelected: (callback) => {
        ipcRenderer.on('ungroup-selected', () => callback());
    },
    onResetCamera: (callback) => {
        ipcRenderer.on('reset-camera', () => callback());
    },

    // Read file via IPC (main process will read it)
    readFile: (filePath) => {
        return ipcRenderer.invoke('read-file', filePath);
    },

    // Check if running in Electron
    isElectron: true
});

console.log('GLBT Viewer: Preload script loaded');
