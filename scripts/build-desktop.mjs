/**
 * Packages the static build in dist/ as a Windows desktop app and zips it to
 * dist/download/CookflowStudio-Windows-x64.zip (served next to the website).
 *
 *   npm run build && npm run desktop
 *
 * Options: --platform=win32|linux|darwin  --arch=x64|arm64  (default win32 x64)
 * No Wine needed: @electron/packager writes the .exe icon and metadata itself.
 */
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { packager } from '@electron/packager'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const platform = arg('platform', 'win32')
const arch = arg('arch', 'x64')

const dist = path.join(root, 'dist')
if (!existsSync(path.join(dist, 'index.html'))) throw new Error('dist/index.html not found — run `npm run build` first.')

const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const electronVersion = JSON.parse(await readFile(path.join(root, 'node_modules/electron/package.json'), 'utf8')).version
const version = pkg.version && pkg.version !== '0.0.0' ? pkg.version : '1.0.0'

const work = path.join(root, '.desktop-build')
const stage = path.join(work, 'app')
const out = path.join(work, 'out')
await rm(work, { recursive: true, force: true })
await mkdir(stage, { recursive: true })

// The app package: the shell, its icon and a copy of the website build.
await cp(path.join(root, 'desktop/main.cjs'), path.join(stage, 'main.cjs'))
await cp(path.join(root, 'desktop/icon.png'), path.join(stage, 'icon.png'))
await cp(dist, path.join(stage, 'web'), {
  recursive: true,
  // never pack the downloads themselves into the app
  filter: (src) => !/[\\/]dist[\\/]download$/.test(src),
})
await writeFile(
  path.join(stage, 'package.json'),
  JSON.stringify({ name: 'cookflow-studio', productName: 'Cookflow Studio', version, description: 'Cookflow Studio', main: 'main.cjs', author: 'Cookflow Studio' }, null, 2),
)

const [packedDir] = await packager({
  dir: stage,
  out,
  platform,
  arch,
  electronVersion,
  name: 'Cookflow Studio',
  executableName: 'CookflowStudio',
  appVersion: version,
  appCopyright: `© ${new Date().getFullYear()} Cookflow Studio`,
  icon: path.join(root, 'desktop', platform === 'win32' ? 'icon.ico' : 'icon.png'),
  asar: true,
  overwrite: true,
  prune: false,
  win32metadata: { CompanyName: 'Cookflow Studio', FileDescription: 'Cookflow Studio', ProductName: 'Cookflow Studio', InternalName: 'CookflowStudio' },
})

// Keep only the Chromium UI languages the app speaks (saves ~40 MB).
const locales = path.join(packedDir, 'locales')
if (existsSync(locales)) for (const f of await readdir(locales)) if (!/^(cs|en-US)\.pak$/.test(f)) await rm(path.join(locales, f))
const appDir = path.join(out, 'Cookflow Studio')
await rename(packedDir, appDir)

const label = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' }[platform] ?? platform
await writeFile(
  path.join(appDir, platform === 'win32' ? 'PRECTI-ME.txt' : 'README.txt'),
  [
    `Cookflow Studio ${version} — ${label}`,
    '',
    'CZ',
    '1. Rozbal celou složku (např. do Dokumentů). Nespouštěj aplikaci přímo ze ZIPu.',
    '2. Spusť CookflowStudio.exe. Zástupce si můžeš připnout na hlavní panel.',
    '3. Windows může napoprvé ukázat „Systém Windows ochránil váš počítač“ — aplikace není',
    '   podepsaná certifikátem. Klikni na „Další informace“ → „Přesto spustit“.',
    '',
    'Data se ukládají jen v tomto počítači (%APPDATA%\\Cookflow Studio). Nesynchronizují se',
    's prohlížečem ani s jinými zařízeními — přenos dělej přes Nastavení → Data → Záloha / Obnovit.',
    'Novou verzi nainstaluješ tak, že starou složku nahradíš novou; data zůstanou.',
    '',
    'EN',
    '1. Extract the whole folder first. Do not run the app from inside the ZIP.',
    '2. Run CookflowStudio.exe.',
    '3. Windows SmartScreen may warn on first launch (the app is not code-signed):',
    '   click “More info” → “Run anyway”.',
    '',
    'Your data stays on this computer (%APPDATA%\\Cookflow Studio) and does not sync with the',
    'browser or other devices — use Settings → Data → Backup / Restore to move it.',
    '',
  ].join('\r\n'),
)

const downloads = path.join(dist, 'download')
await mkdir(downloads, { recursive: true })
const zipName = `CookflowStudio-${label}-${arch}.zip`
const zipPath = path.join(downloads, zipName)
await rm(zipPath, { force: true })
execFileSync('zip', ['-r', '-q', '-9', '-y', zipPath, path.basename(appDir)], { cwd: out, stdio: 'inherit' })
await writeFile(path.join(downloads, 'desktop.json'), JSON.stringify({ version, platform, arch, file: zipName, size: (await stat(zipPath)).size, builtAt: new Date().toISOString() }, null, 2))
console.log(`Desktop app → dist/download/${zipName}`)
