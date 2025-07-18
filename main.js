const { app, BrowserWindow } = require('electron');

app.disableHardwareAcceleration();

function createWindow() {
  const win = new BrowserWindow({
    width: 490,
    height: 560,
    webPreferences: {
      nodeIntegration: true, // ⚠️ Warning: nodeIntegration = true is not secure for web apps. 
      contextIsolation: false,
    }
  });

  win.setMenu(null); // Hide default menu bar
  win.loadFile('index.html');
}

app.whenReady().then(createWindow);
