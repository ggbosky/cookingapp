/**
 * Cookflow Studio — desktop shell (Windows).
 *
 * Loads the same static build as the website from inside the app package via
 * a private `app://` scheme, so IndexedDB, file pickers and downloads work as
 * in a browser. No Node access for the page, no remote content, external links
 * open in the system browser. Data lives in the user's profile folder
 * (%APPDATA%\Cookflow Studio) and never leaves the computer unless the user
 * exports it or turns on an AI provider.
 */
const { app, BrowserWindow, Menu, net, protocol, session, shell } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const WEB_ROOT = path.join(__dirname, 'web')
const ORIGIN = 'app://cookflow'

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
])

if (!app.requestSingleInstanceLock()) {
  app.quit()
}

const isCs = () => (app.getLocale() || '').toLowerCase().startsWith('cs')

function buildMenu() {
  const cs = isCs()
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: cs ? 'Úpravy' : 'Edit',
        submenu: [
          { role: 'undo', label: cs ? 'Zpět' : 'Undo' },
          { role: 'redo', label: cs ? 'Znovu' : 'Redo' },
          { type: 'separator' },
          { role: 'cut', label: cs ? 'Vyjmout' : 'Cut' },
          { role: 'copy', label: cs ? 'Kopírovat' : 'Copy' },
          { role: 'paste', label: cs ? 'Vložit' : 'Paste' },
          { role: 'selectAll', label: cs ? 'Vybrat vše' : 'Select all' },
        ],
      },
      {
        label: cs ? 'Zobrazení' : 'View',
        submenu: [
          { role: 'reload', label: cs ? 'Obnovit' : 'Reload' },
          { type: 'separator' },
          { role: 'resetZoom', label: cs ? 'Původní velikost' : 'Actual size' },
          { role: 'zoomIn', label: cs ? 'Přiblížit' : 'Zoom in' },
          { role: 'zoomOut', label: cs ? 'Oddálit' : 'Zoom out' },
          { type: 'separator' },
          { role: 'togglefullscreen', label: cs ? 'Celá obrazovka' : 'Full screen' },
        ],
      },
    ]),
  )
}

/** Serve files from the packaged web build; never outside it. */
function registerAppProtocol() {
  protocol.handle('app', (request) => {
    const url = new URL(request.url)
    if (url.host !== 'cookflow') return new Response('Not found', { status: 404 })
    let rel = decodeURIComponent(url.pathname)
    if (rel === '/' || rel === '') rel = '/index.html'
    const file = path.normalize(path.join(WEB_ROOT, rel))
    if (!file.startsWith(WEB_ROOT + path.sep)) return new Response('Forbidden', { status: 403 })
    return net.fetch(pathToFileURL(file).toString())
  })
}

function isExternal(url) {
  return /^(https?:|mailto:)/i.test(url)
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#F7F5F0',
    title: 'Cookflow Studio',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
    },
  })
  win.once('ready-to-show', () => win.show())

  // Links to the web (help pages, published reels…) open in the default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternal(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(ORIGIN + '/')) return
    event.preventDefault()
    if (isExternal(url)) shell.openExternal(url)
  })

  win.loadURL(`${ORIGIN}/index.html`)
  return win
}

app.whenReady().then(() => {
  app.setAppUserModelId('studio.cookflow.desktop')
  // Lets the page know it runs as the desktop app (e.g. to hide “download for PC”).
  session.defaultSession.setUserAgent(`${session.defaultSession.getUserAgent()} CookflowDesktop/${app.getVersion()}`)
  // Only what the studio actually uses: camera/microphone, clipboard, full screen.
  const allowed = new Set(['media', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen'])
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)))
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission))

  registerAppProtocol()
  buildMenu()
  const win = createWindow()

  app.on('second-instance', () => {
    if (win.isMinimized()) win.restore()
    win.focus()
  })
})

app.on('window-all-closed', () => app.quit())
