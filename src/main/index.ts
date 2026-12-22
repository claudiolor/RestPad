import { app, BrowserWindow, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BodyHistoryService } from './history/bodyHistoryService';
import { registerIpc } from './ipc';
import { RequestController } from './requests/requestController';
import { OnePasswordSdkProvider } from './secrets/onePasswordSdkProvider';
import { SecretProviderRegistry } from './secrets/registry';
import { WorkspaceStore } from './store/workspaceStore';

if (process.env.RESTCLIENTUI_TEST_MODE === '1' && process.env.RESTCLIENTUI_USER_DATA_DIR) {
  app.setPath('userData', process.env.RESTCLIENTUI_USER_DATA_DIR);
}
if (!app.requestSingleInstanceLock()) app.quit();

function createWindow(store: WorkspaceStore): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#111318',
    title: 'RestClientUI',
    webPreferences: {
      preload: fileURLToPath(new URL('../preload/index.cjs', import.meta.url)),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });
  const history = new BodyHistoryService(store);
  const registry = new SecretProviderRegistry();
  registry.register(
    new OnePasswordSdkProvider(async () => (await store.settings.read()).onePasswordAccount),
  );
  if (process.env.RESTCLIENTUI_TEST_SECRETS === '1') {
    registry.register({
      id: 'test',
      label: 'Test provider',
      isAvailable: async () => ({ available: true, configured: true, message: 'Test provider' }),
      resolve: async (reference) => `resolved:${reference}`,
    });
  }
  const requests = new RequestController(store, registry);
  registerIpc(window, store, history, registry, requests);
  window.once('ready-to-show', () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    const current = window.webContents.getURL();
    if (url !== current) event.preventDefault();
  });
  if (process.env.ELECTRON_RENDERER_URL) void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void window.loadFile(path.join(app.getAppPath(), 'out/renderer/index.html'));
  return window;
}

app.whenReady().then(() => {
  if (!app.isPackaged && process.platform === 'darwin') {
    app.dock?.setIcon(path.join(app.getAppPath(), 'build/icon.png'));
  }
  const dataDirectory = path.join(app.getPath('userData'), 'workspace');
  createWindow(new WorkspaceStore(dataDirectory));
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(new WorkspaceStore(dataDirectory));
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
