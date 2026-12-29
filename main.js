const { app, BrowserWindow, Menu, dialog, ipcMain, session } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const PICTURES = ['png', 'jpg', 'jpeg', 'jfif', 'webp', 'avif', 'gif', 'bmp', 'svg'];
const configFile = () => path.join(app.getPath('userData'), 'config.json');
const isFile = (p) => fs.stat(p).then((s) => s.isFile(), () => false);
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 900, minWidth: 820, minHeight: 560,
    backgroundColor: '#1d1f21', title: 'Point Mapper',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
}

ipcMain.handle('open-picture', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Open picture', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: PICTURES }] });
  if (r.canceled) return null;
  return { name: path.basename(r.filePaths[0]), bytes: await fs.readFile(r.filePaths[0]) };
});

ipcMain.handle('save', async (_e, kind, name, data) => {
  if (!['png', 'svg', 'mp4', 'webm'].includes(kind)) throw new Error('Unknown export type');
  const r = await dialog.showSaveDialog(win, {
    title: `Save ${kind.toUpperCase()}`,
    defaultPath: path.join(app.getPath(kind === 'png' || kind === 'svg' ? 'pictures' : 'videos'), `${path.basename(name)}.${kind}`),
    filters: [{ name: `${kind.toUpperCase()} file`, extensions: [kind] }],
  });
  if (r.canceled) return null;
  await fs.writeFile(r.filePath, data);
  return path.basename(r.filePath);
});

const looksFile = () => path.join(app.getPath('userData'), 'looks.json');

ipcMain.handle('read-looks', async () => {
  const text = await fs.readFile(looksFile(), 'utf8').catch((e) => { if (e.code === 'ENOENT') return '{}'; throw e; });
  try {
    return JSON.parse(text);
  } catch { // Keep a damaged file for rescue instead of overwriting it with the next save.
    await fs.rename(looksFile(), path.join(app.getPath('userData'), `looks-damaged-${Date.now()}.json`));
    return {};
  }
});

ipcMain.handle('write-looks', async (_e, looks) => {
  const temp = `${looksFile()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(looks, null, 2));
  await fs.rename(temp, looksFile());
});

async function findPhotoCraft() {
  const saved = await fs.readFile(configFile(), 'utf8').then((t) => JSON.parse(t).photocraft, () => null);
  const places = [saved, ...[path.join(process.env.LOCALAPPDATA || '', 'Programs'), process.env.ProgramFiles || '']
    .flatMap((d) => [path.join(d, 'ArtCraft', 'PhotoCraft', 'photocraft.exe'), path.join(d, 'PhotoCraft', 'photocraft.exe')])];
  for (const p of places) if (p && path.isAbsolute(p) && await isFile(p)) return p;
  const r = await dialog.showOpenDialog(win, { title: 'Find photocraft.exe', properties: ['openFile'], filters: [{ name: 'PhotoCraft', extensions: ['exe'] }] });
  if (r.canceled) return null;
  await fs.writeFile(configFile(), JSON.stringify({ photocraft: r.filePaths[0] }));
  return r.filePaths[0];
}

ipcMain.handle('open-in-photocraft', async (_e, name, svg) => {
  const exe = await findPhotoCraft();
  if (!exe) return false;
  const dir = path.join(app.getPath('temp'), 'point-mapper');
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${path.basename(name)}-${Date.now()}.svg`);
  await fs.writeFile(file, svg);
  await new Promise((resolve, reject) => {
    const child = spawn(exe, ['--', file], { detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
  return true;
});

app.whenReady().then(() => {
  // Nothing in this app needs the network, so nothing gets it.
  session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(file|blob|data|devtools|chrome-extension):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'Open Picture…', accelerator: 'Ctrl+O', click: () => win.webContents.send('menu', 'open') },
      { type: 'separator' },
      { label: 'Save PNG…', accelerator: 'Ctrl+S', click: () => win.webContents.send('menu', 'png') },
      { label: 'Save SVG…', accelerator: 'Ctrl+Shift+S', click: () => win.webContents.send('menu', 'svg') },
      { label: 'Save Video…', accelerator: 'Ctrl+Shift+V', click: () => win.webContents.send('menu', 'video') },
      { label: 'Open in PhotoCraft', accelerator: 'Ctrl+E', click: () => win.webContents.send('menu', 'photocraft') },
      { type: 'separator' }, { role: 'quit' },
    ] },
    { label: 'Edit', submenu: [
      { label: 'Undo', accelerator: 'Ctrl+Z', click: () => win.webContents.send('menu', 'undo') },
      { label: 'Redo', accelerator: 'Ctrl+Y', click: () => win.webContents.send('menu', 'redo') },
      { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
    ] },
    { label: 'View', submenu: [{ label: 'Play or Stop Animation', accelerator: 'Ctrl+P', click: () => win.webContents.send('menu', 'play') }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] },
  ]));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
