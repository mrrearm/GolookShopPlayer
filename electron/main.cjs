const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isAlwaysOnTop = true;

const COMPACT_SIZE = { width: 660, height: 528 };
const EXPANDED_SIZE = { width: 660, height: 528 };

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

function getIconPath() {
  return path.join(__dirname, 'assets', 'icon.png');
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  const startX = Math.round(workArea.x + (workArea.width - COMPACT_SIZE.width) / 2);
  const startY = Math.round(workArea.y + (workArea.height - COMPACT_SIZE.height) / 2);

  mainWindow = new BrowserWindow({
    width: COMPACT_SIZE.width,
    height: COMPACT_SIZE.height,
    x: startX,
    y: startY,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: isAlwaysOnTop,
    skipTaskbar: false,
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const isDev = !app.isPackaged && process.env.ELECTRON_DEV_URL;
  if (isDev) {
    mainWindow.loadURL(process.env.ELECTRON_DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createFromPath(getIconPath());
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('G-AMP CyberDeck');

  const updateTrayMenu = () => {
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Mostra / Nascondi Player',
        click: () => {
          if (!mainWindow) return;
          if (mainWindow.isVisible()) mainWindow.hide();
          else mainWindow.show();
        },
      },
      {
        label: isAlwaysOnTop ? 'Sempre in primo piano: ON' : 'Sempre in primo piano: OFF',
        click: () => {
          if (!mainWindow) return;
          isAlwaysOnTop = !isAlwaysOnTop;
          mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
          mainWindow.webContents.send('window:always-on-top-changed', isAlwaysOnTop);
          updateTrayMenu();
        },
      },
      { type: 'separator' },
      {
        label: 'Visita GolookShop.it',
        click: () => shell.openExternal('https://golookshop.it'),
      },
      { type: 'separator' },
      {
        label: 'Esci',
        click: () => app.quit(),
      },
    ]);
    tray.setContextMenu(contextMenu);
  };

  updateTrayMenu();
  tray.on('double-click', () => {
    if (!mainWindow) return;
    mainWindow.show();
    mainWindow.focus();
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (!mainWindow.isVisible()) mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('window:set-size', (_event, { width, height }) => {
  if (!mainWindow) return;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const workArea = display.workArea;

  const targetW = Math.max(240, Math.min(900, Math.round(width)));
  const targetH = Math.max(240, Math.min(800, Math.round(height)));

  // Keep centered around current center while clamping inside monitor work area
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  let nextX = Math.round(centerX - targetW / 2);
  let nextY = Math.round(centerY - targetH / 2);

  nextX = Math.max(workArea.x, Math.min(nextX, workArea.x + workArea.width - targetW));
  nextY = Math.max(workArea.y, Math.min(nextY, workArea.y + workArea.height - targetH));

  mainWindow.setBounds({ x: nextX, y: nextY, width: targetW, height: targetH }, false);
});

ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:toggle-always-on-top', () => {
  if (!mainWindow) return isAlwaysOnTop;
  isAlwaysOnTop = !isAlwaysOnTop;
  mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
  return isAlwaysOnTop;
});

ipcMain.handle('window:get-always-on-top', () => isAlwaysOnTop);

ipcMain.handle('shell:open-external', (_event, url) => {
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
    return shell.openExternal(url);
  }
  return Promise.resolve();
});
