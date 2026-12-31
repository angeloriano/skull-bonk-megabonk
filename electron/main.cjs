const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const APP_ROOT = path.resolve(__dirname, '..');
const SAVE_PATH = () => path.join(app.getPath('userData'), 'skullbonk-save.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
};

function startLocalServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      const target = path.resolve(APP_ROOT, rel);
      if (!target.startsWith(APP_ROOT)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(target, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

let mainWindow = null;
let serverRef = null;

async function createWindow() {
  const { server, port } = await startLocalServer();
  serverRef = server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 960,
    minHeight: 540,
    fullscreen: process.env.SB_SMOKE !== '1',
    title: 'SKULL BONK — Edição Megabonk',
    backgroundColor: '#0E0A42',
    icon: path.join(APP_ROOT, 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  const errors = [];
  if (process.env.SB_SMOKE === '1') {
    mainWindow.webContents.on('console-message', (_e, level, msg) => {
      if (level >= 3) errors.push(msg);
    });
    mainWindow.webContents.on('did-finish-load', async () => {
      setTimeout(async () => {
        try {
          const info = await mainWindow.webContents.executeJavaScript(`(async () => {
            const out = {
              booted: !!window.__sbBooted,
              ready: document.body.classList.contains('ready'),
              lang: document.documentElement.lang,
              playText: document.getElementById('playBtn')?.textContent?.trim(),
              stalled: document.body.classList.contains('stalled'),
              errorVisible: !document.getElementById('bootError')?.classList.contains('hidden'),
            };
            // Open prepare modal & check characters/maps/tiers rendered
            document.getElementById('playBtn')?.click();
            const tutOk = document.getElementById('tutorialOk');
            if (tutOk && !document.getElementById('tutorial')?.classList.contains('hidden')) tutOk.click();
            await new Promise(r => setTimeout(r, 150));
            out.chars = document.querySelectorAll('#charList .charcard').length;
            out.maps = document.querySelectorAll('#mapList .mapcard').length;
            out.tiers = document.querySelectorAll('#tierList .tiercard').length;
            // Test switching to desert map + ignis and launching run
            document.querySelector('[data-map="desert"]')?.click();
            document.querySelector('[data-char="ignis"]')?.click();
            document.getElementById('prepareGo')?.click();
            await new Promise(r => setTimeout(r, 1200));
            out.onTitleAfterGo = document.body.classList.contains('on-title');
            out.hudRegion = document.getElementById('mmName')?.textContent?.trim();
            return out;
          })()`);
          if (process.env.SB_SMOKE_OUT) fs.writeFileSync(process.env.SB_SMOKE_OUT, JSON.stringify({ info, errors }, null, 2));
        } catch (err) {
          if (process.env.SB_SMOKE_OUT) fs.writeFileSync(process.env.SB_SMOKE_OUT, JSON.stringify({ err: String(err), errors }, null, 2));
        } finally {
          serverRef?.close();
          app.exit(0);
        }
      }, 5000);
    });
  }
  mainWindow.loadURL(`http://127.0.0.1:${port}/index.html`);
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('save:load', () => {
  try {
    const file = SAVE_PATH();
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return null;
  }
});

ipcMain.handle('save:write', (_event, data) => {
  try {
    fs.mkdirSync(path.dirname(SAVE_PATH()), { recursive: true });
    fs.writeFileSync(SAVE_PATH(), JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('window:toggleFullscreen', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('app:quit', () => {
  app.quit();
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  serverRef?.close();
  app.quit();
});
