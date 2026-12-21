const { app, BrowserWindow, ipcMain, clipboard } = require('electron');
const path = require('path');

app.disableHardwareAcceleration();

// Windows: group the taskbar button under our own app ID so it shows the Qatar Scales icon, not Electron's.
if (process.platform === 'win32') app.setAppUserModelId('com.qatarscales.unitconverter');

// One window only: opening the app again brings the existing window forward.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 360,
    height: 600,
    minWidth: 340,
    minHeight: 600,
    show: false,
    backgroundColor: '#eaf5fd',
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.setMenu(null); // Hide default menu bar
  win.once('ready-to-show', () => win.show());

  // The app never opens other pages or windows.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile('index.html');
  win.on('closed', () => { win = null; });
}

const fromOurWindow = (event) => win && event.sender === win.webContents;

ipcMain.handle('window:set-pinned', (event, on) => {
  if (!fromOurWindow(event)) return false;
  win.setAlwaysOnTop(on === true, 'floating');
  return win.isAlwaysOnTop();
});

ipcMain.handle('clipboard:write', (event, text) => {
  if (!fromOurWindow(event) || typeof text !== 'string' || text.length > 200) return false;
  clipboard.writeText(text);
  return true;
});

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
