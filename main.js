/**
 * GLBT Viewer - Electron Main Process
 * Cross-platform desktop application for viewing GLB/GLTF 3D models
 */

const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Keep a global reference of the window object
let mainWindow;

function createWindow() {
    // Create the browser window
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        icon: path.join(__dirname, 'icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            webSecurity: true
        },
        backgroundColor: '#0a0a0f',
        titleBarStyle: 'default',
        show: false
    });

    // Prevent navigation when dropping files
    mainWindow.webContents.on('will-navigate', (event, url) => {
        console.log('will-navigate triggered:', url);
        event.preventDefault();
        
        // Check if it's a GLB/GLTF file
        if (url.startsWith('file://') && (url.toLowerCase().endsWith('.glb') || url.toLowerCase().endsWith('.gltf'))) {
            // Extract file path and send to renderer
            let filePath = decodeURIComponent(url.replace('file://', ''));
            // On macOS, path might have extra slash
            if (process.platform === 'darwin' && filePath.startsWith('/')) {
                // Keep as is for macOS
            }
            console.log('Sending file to renderer:', filePath);
            mainWindow.webContents.send('add-file', filePath);
        }
    });

    // Also prevent new window opening
    mainWindow.webContents.setWindowOpenHandler(() => {
        return { action: 'deny' };
    });

    // Load the index.html
    mainWindow.loadFile('index.html');

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Open DevTools in development mode
    if (process.argv.includes('--dev')) {
        mainWindow.webContents.openDevTools();
    }

    // Handle window closed
    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Create application menu
    createMenu();
}

function createMenu() {
    const template = [
        {
            label: 'Dosya',
            submenu: [
                {
                    label: 'GLB/GLTF Aç...',
                    accelerator: 'CmdOrCtrl+O',
                    click: async () => {
                        const result = await dialog.showOpenDialog(mainWindow, {
                            properties: ['openFile'],
                            filters: [
                                { name: '3D Models', extensions: ['glb', 'gltf'] }
                            ]
                        });
                        if (!result.canceled && result.filePaths.length > 0) {
                            mainWindow.webContents.send('open-file', result.filePaths[0]);
                        }
                    }
                },
                {
                    label: 'Model Ekle...',
                    accelerator: 'CmdOrCtrl+Shift+O',
                    click: async () => {
                        const result = await dialog.showOpenDialog(mainWindow, {
                            properties: ['openFile'],
                            filters: [
                                { name: '3D Models', extensions: ['glb', 'gltf'] }
                            ]
                        });
                        if (!result.canceled && result.filePaths.length > 0) {
                            mainWindow.webContents.send('add-file', result.filePaths[0]);
                        }
                    }
                },
                { type: 'separator' },
                {
                    label: 'Sahneyi Temizle',
                    accelerator: 'CmdOrCtrl+Shift+N',
                    click: () => {
                        mainWindow.webContents.send('clear-scene');
                    }
                },
                { type: 'separator' },
                {
                    label: 'Çıkış',
                    accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Alt+F4',
                    click: () => {
                        app.quit();
                    }
                }
            ]
        },
        {
            label: 'Düzen',
            submenu: [
                {
                    label: 'Tümünü Seç',
                    accelerator: 'CmdOrCtrl+A',
                    click: () => {
                        mainWindow.webContents.send('select-all');
                    }
                },
                {
                    label: 'Seçimi Temizle',
                    accelerator: 'Escape',
                    click: () => {
                        mainWindow.webContents.send('clear-selection');
                    }
                },
                { type: 'separator' },
                {
                    label: 'Grupla',
                    accelerator: 'CmdOrCtrl+G',
                    click: () => {
                        mainWindow.webContents.send('group-selected');
                    }
                },
                {
                    label: 'Grubu Çöz',
                    accelerator: 'CmdOrCtrl+Shift+G',
                    click: () => {
                        mainWindow.webContents.send('ungroup-selected');
                    }
                }
            ]
        },
        {
            label: 'Görünüm',
            submenu: [
                {
                    label: 'Kamerayı Sıfırla',
                    accelerator: 'CmdOrCtrl+0',
                    click: () => {
                        mainWindow.webContents.send('reset-camera');
                    }
                },
                { type: 'separator' },
                {
                    label: 'Tam Ekran',
                    accelerator: 'F11',
                    click: () => {
                        mainWindow.setFullScreen(!mainWindow.isFullScreen());
                    }
                },
                { type: 'separator' },
                {
                    label: 'Geliştirici Araçları',
                    accelerator: 'F12',
                    click: () => {
                        mainWindow.webContents.toggleDevTools();
                    }
                }
            ]
        },
        {
            label: 'Yardım',
            submenu: [
                {
                    label: 'Hakkında',
                    click: () => {
                        dialog.showMessageBox(mainWindow, {
                            type: 'info',
                            title: 'GLBT Viewer Hakkında',
                            message: 'GLBT Viewer v1.0.0',
                            detail: 'GLB/GLTF 3D Model Görüntüleyici\n\nÖzellikler:\n- 3D model yükleme ve görüntüleme\n- Animasyon kontrolü\n- Parça seçimi ve dönüşüm\n- Çoklu seçim ve gruplama\n- Mıknatıs/yapışma özelliği\n- Açılı döndürme\n- Işıklandırma ve sahne ayarları'
                        });
                    }
                }
            ]
        }
    ];

    // macOS specific menu adjustments
    if (process.platform === 'darwin') {
        template.unshift({
            label: app.getName(),
            submenu: [
                { role: 'about', label: 'Hakkında' },
                { type: 'separator' },
                { role: 'services', label: 'Servisler' },
                { type: 'separator' },
                { role: 'hide', label: 'Gizle' },
                { role: 'hideOthers', label: 'Diğerlerini Gizle' },
                { role: 'unhide', label: 'Tümünü Göster' },
                { type: 'separator' },
                { role: 'quit', label: 'Çıkış' }
            ]
        });
    }

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

// IPC handler for reading files
ipcMain.handle('read-file', async (event, filePath) => {
    try {
        const data = fs.readFileSync(filePath);
        // Return as Uint8Array which can be transferred
        return { success: true, data: Array.from(data), fileName: path.basename(filePath) };
    } catch (err) {
        return { success: false, error: err.message };
    }
});

// App ready
app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// Quit when all windows are closed
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Handle file open from OS (drag to dock icon, etc.)
app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (mainWindow) {
        mainWindow.webContents.send('open-file', filePath);
    }
});
