const { app, BrowserWindow, ipcMain, net, protocol, shell, Menu } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_DIR = path.join(__dirname, '..', 'app');
const APP_ORIGIN = 'app://orion';
const CAIXA_BASE = 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const LOTTERIES = new Set(['megasena', 'lotofacil']);

// Origem fixa para o IndexedDB/localStorage sobreviverem a atualizações do app.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

ipcMain.handle('caixa:fetch', async (event, lottery, contest) => {
  if (!event.senderFrame?.url.startsWith(APP_ORIGIN)) throw new Error('Origem não permitida');
  if (!LOTTERIES.has(lottery)) throw new Error('Loteria inválida');
  if (contest !== null && !(Number.isInteger(contest) && contest > 0)) throw new Error('Concurso inválido');
  const url = `${CAIXA_BASE}/${lottery}${contest ? `/${contest}` : ''}`;
  const response = await net.fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 420,
    minHeight: 600,
    icon: path.join(APP_DIR, 'logo.png'),
    backgroundColor: '#0d0b1e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.loadURL(`${APP_ORIGIN}/index.html`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const { pathname } = new URL(request.url);
      const file = path.join(APP_DIR, decodeURIComponent(pathname));
      if (!file.startsWith(APP_DIR + path.sep)) return new Response(null, { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
